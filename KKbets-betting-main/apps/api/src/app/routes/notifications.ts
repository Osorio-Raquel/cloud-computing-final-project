import * as express from 'express';
import { Request, Response } from 'express';
import { isAuthenticated } from '../middleware/isAuthenticated';
import { Notification } from '../models/Notification';

const router = express.Router();

router.get('/', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const notifications = await Notification.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    const unreadCount = await Notification.countDocuments({ user: req.user._id, read: false });
    res.json({ notifications, unreadCount });
  } catch {
    res.status(500).json({ error: 'Error al cargar notificaciones.' });
  }
});

router.patch('/read-all', isAuthenticated, async (req: Request, res: Response) => {
  try {
    await Notification.updateMany({ user: req.user._id, read: false }, { $set: { read: true } });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Error al marcar notificaciones.' });
  }
});

router.patch('/:id/read', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const updated = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { $set: { read: true } },
      { new: true }
    );
    if (!updated) return res.status(404).json({ error: 'Notificación no encontrada.' });
    res.json(updated);
  } catch {
    res.status(500).json({ error: 'Error al actualizar notificación.' });
  }
});

export default router;
