import * as express from 'express';
import { Request, Response } from 'express';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import * as Joi from 'joi';
import { RoleName, WalletTransactionType } from '@kkbets/api-interfaces';

import { User } from '../models/User';
import { Role } from '../models/Role';
import { Wallet } from '../models/Wallet';
import { WalletTransaction } from '../models/WalletTransaction';
import { isAuthenticated } from '../middleware/isAuthenticated';
import { isGoogleOAuthConfigured } from '../middleware/passport';
import { recordAuditLog } from '../middleware/audit';
import { ensureWallet } from '../services/walletService';

const router = express.Router();

function serializeUser(user: any) {
  const stats = user.stats || {};
  const betsPlaced = stats.betsPlaced || 0;
  const betsWon = stats.betsWon || 0;
  return {
    _id: user._id.toString(),
    username: user.username,
    email: user.email,
    points: user.points,
    role: user.roleName || (user.admin ? RoleName.ADMIN : RoleName.USER),
    admin: Boolean(user.admin || user.roleName === RoleName.ADMIN || user.roleName === RoleName.SUPER_ADMIN),
    avatarUrl: user.avatarUrl || '',
    showAvatar: user.showAvatar !== false,
    bio: user.bio || '',
    isBanned: Boolean(user.isBanned),
    bonusDate: user.bonusDate,
    bonusStreak: user.bonusStreak || 0,
    preferences: user.preferences || {
      favoriteGameSlug: 'lol',
      notificationsEnabled: true,
      compactOdds: false
    },
    stats: {
      betsPlaced,
      betsWon,
      betsLost: stats.betsLost || 0,
      betsVoid: stats.betsVoid || 0,
      totalStaked: stats.totalStaked || 0,
      totalWon: stats.totalWon || 0,
      totalLost: stats.totalLost || 0,
      averageOdds: betsPlaced > 0 ? +((stats.sumOdds || 0) / betsPlaced).toFixed(2) : 0,
      winRate: betsPlaced > 0 ? +((betsWon / betsPlaced) * 100).toFixed(1) : 0,
      winStreak: stats.winStreak || 0,
      bestWinStreak: stats.bestWinStreak || 0
    },
    createdDate: user.createdDate || user.createdAt
  };
}

function setAuthCookie(res: Response, token: string) {
  const isProd = process.env.NODE_ENV === 'production';
  res.cookie('jwt', token, {
    httpOnly: true,
    sameSite: isProd ? 'lax' : 'lax',
    secure: isProd && process.env.COOKIE_SECURE === 'true',
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
}

router.get('/google-status', (_req: Request, res: Response) => {
  res.json({ enabled: isGoogleOAuthConfigured() });
});

router.post('/register', async (req: Request, res: Response) => {
  try {
    const schema = Joi.object({
      username: Joi.string()
        .trim()
        .min(2)
        .max(25)
        .pattern(/^[a-zA-Z0-9_ -]+$/)
        .required(),
      email: Joi.string().trim().email({ tlds: { allow: false } }).required(),
      password: Joi.string().min(6).max(128).required()
    });
    const { error, value } = schema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const email = value.email.toLowerCase();
    const username = value.username.trim();

    const existing = await User.findOne({ $or: [{ email }, { username }] });
    if (existing) {
      return res.status(409).json({
        error: existing.email === email ? 'Ya existe una cuenta con ese correo electrónico.' : 'Ese nombre de usuario ya está en uso.'
      });
    }

    const passwordHash = await bcrypt.hash(value.password, 10);
    const userRole = await Role.findOne({ name: RoleName.USER });
    const initialPoints = Number(process.env.INITIAL_VIRTUAL_POINTS || 10000);

    const user = await User.create({
      email,
      username,
      passwordHash,
      role: userRole?._id,
      roleName: RoleName.USER,
      admin: false,
      points: initialPoints,
      avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(username)}`
    });

    const wallet = await Wallet.create({
      user: user._id,
      balance: initialPoints,
      currency: 'KKB'
    });

    await WalletTransaction.create({
      wallet: wallet._id,
      user: user._id,
      type: WalletTransactionType.INITIAL_GRANT,
      amount: initialPoints,
      balanceBefore: 0,
      balanceAfter: initialPoints,
      referenceType: 'system',
      description: 'Saldo inicial de bienvenida (KKB Points virtuales sin valor monetario)'
    });

    const token = user.generateAuthToken();
    setAuthCookie(res, token);

    await recordAuditLog({
      req,
      actorId: user._id.toString(),
      actorUsername: user.username,
      action: 'USER_REGISTERED',
      targetType: 'User',
      targetId: user._id.toString()
    });

    return res.status(201).json({ user: serializeUser(user), token });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Error al registrar usuario.' });
  }
});

router.post('/login', async (req: Request, res: Response) => {
  try {
    const schema = Joi.object({
      identifier: Joi.string().trim().required(), // email or username
      password: Joi.string().required()
    });
    const { error, value } = schema.validate({
      identifier: req.body.identifier || req.body.email,
      password: req.body.password
    });
    if (error) {
      return res.status(400).json({ error: 'Introduce tu correo/usuario y contraseña.' });
    }

    const idLower = value.identifier.toLowerCase();
    const user = await User.findOne({
      $or: [{ email: idLower }, { username: value.identifier }]
    }).select('+passwordHash');

    if (!user || !user.passwordHash) {
      return res.status(401).json({ error: 'Credenciales inválidas.' });
    }

    if (user.isBanned && (!user.bannedUntil || user.bannedUntil > new Date())) {
      return res.status(403).json({ error: `Cuenta suspendida: ${user.banReason || 'Incumplimiento de normas'}` });
    }

    const valid = await bcrypt.compare(value.password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Credenciales inválidas.' });
    }

    const wallet = await ensureWallet(user._id.toString());
    if (user.points !== wallet.balance) {
      user.points = wallet.balance;
      await user.save();
    }

    const token = user.generateAuthToken();
    setAuthCookie(res, token);

    return res.json({ user: serializeUser(user), token });
  } catch (err) {
    return res.status(500).json({ error: 'Error al iniciar sesión.' });
  }
});

router.post('/logout', (_req: Request, res: Response) => {
  res.clearCookie('jwt');
  res.json({ message: 'Sesión cerrada correctamente.' });
});

router.post('/forgot-password', async (req: Request, res: Response) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!email) return res.status(400).json({ error: 'Ingresa un correo válido.' });

    const user = await User.findOne({ email });
    if (!user) {
      // Do not leak user existence
      return res.json({
        message: 'Si el correo está registrado, se ha generado un token de recuperación.'
      });
    }

    const resetToken = crypto.randomBytes(20).toString('hex');
    user.passwordResetToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    user.passwordResetExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    // In DEMO/dev mode without SMTP configured, return demoResetToken so user can test password reset end-to-end
    const includeDemoToken = process.env.NODE_ENV !== 'production' || process.env.DEMO_MODE === 'true';
    return res.json({
      message: 'Token de recuperación generado (válido 30 minutos).',
      ...(includeDemoToken ? { demoResetToken: resetToken } : {})
    });
  } catch {
    return res.status(500).json({ error: 'Error al solicitar recuperación.' });
  }
});

router.post('/reset-password', async (req: Request, res: Response) => {
  try {
    const schema = Joi.object({
      token: Joi.string().required(),
      newPassword: Joi.string().min(6).max(128).required()
    });
    const { error, value } = schema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const hashed = crypto.createHash('sha256').update(value.token).digest('hex');
    const user = await User.findOne({
      passwordResetToken: hashed,
      passwordResetExpires: { $gt: new Date() }
    }).select('+passwordResetToken +passwordResetExpires');

    if (!user) {
      return res.status(400).json({ error: 'Token inválido o expirado.' });
    }

    user.passwordHash = await bcrypt.hash(value.newPassword, 10);
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save();

    return res.json({ message: 'Contraseña actualizada correctamente. Ya puedes iniciar sesión.' });
  } catch {
    return res.status(500).json({ error: 'Error al restablecer contraseña.' });
  }
});

router.get('/me', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });
    const wallet = await ensureWallet(user._id.toString());
    if (user.points !== wallet.balance) {
      user.points = wallet.balance;
      await user.save();
    }
    return res.json(serializeUser(user));
  } catch {
    return res.status(500).json({ error: 'Error al cargar perfil.' });
  }
});

router.patch('/profile', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const schema = Joi.object({
      username: Joi.string().trim().min(2).max(25),
      avatarUrl: Joi.string().allow('').max(500),
      showAvatar: Joi.boolean(),
      bio: Joi.string().allow('').max(240),
      preferences: Joi.object({
        favoriteTeamId: Joi.string().allow('', null),
        favoriteGameSlug: Joi.string().valid('lol', 'valorant', 'cs2', 'dota2'),
        notificationsEnabled: Joi.boolean(),
        compactOdds: Joi.boolean()
      })
    });
    const { error, value } = schema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

    if (value.username && value.username !== user.username) {
      const taken = await User.findOne({ username: value.username, _id: { $ne: user._id } });
      if (taken) return res.status(409).json({ error: 'Ese nombre de usuario ya existe.' });
      user.username = value.username;
    }

    if (value.avatarUrl !== undefined) user.avatarUrl = value.avatarUrl;
    if (value.showAvatar !== undefined) user.showAvatar = value.showAvatar;
    if (value.bio !== undefined) user.bio = value.bio;
    if (value.preferences) {
      user.preferences = {
        ...user.preferences,
        ...value.preferences,
        favoriteTeamId: value.preferences.favoriteTeamId || undefined
      };
    }

    await user.save();
    return res.json(serializeUser(user));
  } catch {
    return res.status(500).json({ error: 'Error al actualizar perfil.' });
  }
});

export { serializeUser };
export default router;
