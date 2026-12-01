import * as express from 'express';
import { Request, Response } from 'express';
import { isAuthenticated } from '../middleware/isAuthenticated';
import { checkModeratorPermissions } from '../middleware/checkAdminPermissions';
import { ChatRoom } from '../models/ChatRoom';
import { ChatMessage } from '../models/ChatMessage';
import { User } from '../models/User';
import { recordAuditLog } from '../middleware/audit';
import socketUtil from '../util/socket';

const router = express.Router();

// Basic spam / repeated message guard in memory (keyed by userId)
const lastMessageTimestamps = new Map<string, number>();

router.get('/rooms', async (_req: Request, res: Response) => {
  try {
    const rooms = await ChatRoom.find({ active: true })
      .populate({
        path: 'match',
        select: 'status scheduledAt teamHome teamAway',
        populate: [
          { path: 'teamHome', select: 'shortName name' },
          { path: 'teamAway', select: 'shortName name' }
        ]
      })
      .sort({ type: 1, createdAt: -1 });
    res.json(rooms);
  } catch {
    res.status(500).json({ error: 'Error al cargar salas de chat.' });
  }
});

router.get('/rooms/:slug/messages', async (req: Request, res: Response) => {
  try {
    const room = await ChatRoom.findOne({ slug: req.params.slug.toLowerCase() });
    if (!room) return res.status(404).json({ error: 'Sala de chat no encontrada.' });

    const messages = await ChatMessage.find({ room: room._id, isDeleted: false })
      .sort({ createdAt: -1 })
      .limit(80)
      .populate('user', 'username avatarUrl showAvatar roleName admin')
      .lean();

    const sanitized = messages.reverse().map((m: any) => ({
      _id: m._id,
      room: room.slug,
      content: m.content,
      isDeleted: m.isDeleted,
      createdAt: m.createdAt,
      user: {
        _id: m.user?._id,
        username: m.user?.username || 'Usuario',
        avatarUrl: m.user?.showAvatar === false ? '' : m.user?.avatarUrl || '',
        role: m.user?.roleName || (m.user?.admin ? 'ADMIN' : 'USER'),
        admin: Boolean(m.user?.admin)
      }
    }));

    return res.json({
      room,
      messages: sanitized,
      onlineUsers: socketUtil.getOnlineUsers(room.slug)
    });
  } catch {
    return res.status(500).json({ error: 'Error al cargar mensajes.' });
  }
});

router.post('/rooms/:slug/messages', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const room = await ChatRoom.findOne({ slug: req.params.slug.toLowerCase(), active: true });
    if (!room) return res.status(404).json({ error: 'Sala de chat no encontrada.' });

    const content = String(req.body.content || req.body.chatMessage || '').trim();
    if (!content) return res.status(400).json({ error: 'El mensaje no puede estar vacío.' });
    if (content.length > 500) return res.status(400).json({ error: 'El mensaje supera el límite de 500 caracteres.' });

    // Anti-spam slow mode check using authoritative req.user._id (fixes legacy impersonation & missing return bugs!)
    const userId = req.user._id.toString();
    const cooldownMs = Math.max(2000, (room.slowModeSeconds || 3) * 1000);
    const lastTs = lastMessageTimestamps.get(userId) || 0;
    if (Date.now() - lastTs < cooldownMs) {
      return res.status(429).json({
        error: `Modo lento activo. Espera ${Math.ceil((cooldownMs - (Date.now() - lastTs)) / 1000)}s antes de enviar otro mensaje.`
      });
    }

    lastMessageTimestamps.set(userId, Date.now());

    const msg = await ChatMessage.create({
      room: room._id,
      user: req.user._id,
      content
    });

    const populated: any = await ChatMessage.findById(msg._id)
      .populate('user', 'username avatarUrl showAvatar roleName admin')
      .lean();

    const payload = {
      _id: populated._id,
      room: room.slug,
      content: populated.content,
      isDeleted: false,
      createdAt: populated.createdAt,
      user: {
        _id: populated.user._id,
        username: populated.user.username,
        avatarUrl: populated.user.showAvatar === false ? '' : populated.user.avatarUrl || '',
        role: populated.user.roleName || (populated.user.admin ? 'ADMIN' : 'USER'),
        admin: Boolean(populated.user.admin)
      }
    };

    socketUtil.emitToRoom(room.slug, 'chat_message', payload);
    return res.status(201).json(payload);
  } catch {
    return res.status(500).json({ error: 'Error al enviar mensaje.' });
  }
});

router.delete('/messages/:id', isAuthenticated, checkModeratorPermissions, async (req: Request, res: Response) => {
  try {
    const msg = await ChatMessage.findById(req.params.id).populate('room', 'slug');
    if (!msg) return res.status(404).json({ error: 'Mensaje no encontrado.' });

    msg.isDeleted = true;
    msg.deletedBy = req.user._id;
    msg.deletedReason = req.body.reason || 'Moderación de chat';
    await msg.save();

    const roomSlug = (msg.room as any)?.slug || 'general';
    socketUtil.emitToRoom(roomSlug, 'chat_message_deleted', { messageId: msg._id.toString(), room: roomSlug });

    await recordAuditLog({
      req,
      action: 'CHAT_MESSAGE_DELETED',
      targetType: 'ChatMessage',
      targetId: msg._id.toString(),
      afterState: { reason: msg.deletedReason }
    });

    return res.json({ ok: true, messageId: msg._id });
  } catch {
    return res.status(500).json({ error: 'Error al eliminar mensaje.' });
  }
});

router.post('/ban/:userId', isAuthenticated, checkModeratorPermissions, async (req: Request, res: Response) => {
  try {
    const target = await User.findById(req.params.userId);
    if (!target) return res.status(404).json({ error: 'Usuario no encontrado.' });
    if (target.admin) return res.status(403).json({ error: 'No puedes bloquear a un administrador.' });

    target.isBanned = true;
    target.banReason = req.body.reason || 'Incumplimiento de normas del chat';
    if (req.body.hours) {
      target.bannedUntil = new Date(Date.now() + Number(req.body.hours) * 3600000);
    }
    await target.save();

    await recordAuditLog({
      req,
      action: 'USER_BANNED',
      targetType: 'User',
      targetId: target._id.toString(),
      afterState: { isBanned: true, banReason: target.banReason }
    });

    return res.json({ ok: true, userId: target._id, isBanned: true });
  } catch {
    return res.status(500).json({ error: 'Error al bloquear usuario.' });
  }
});

export default router;
