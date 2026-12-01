import * as express from 'express';
import * as mongoose from 'mongoose';
import { IUserDocument } from '../models/User';

import authRoutes from './auth';
import googleRoutes from './google';
import esportsRoutes from './esports';
import betsRoutes from './bets';
import walletRoutes from './wallet';
import leaderboardRoutes from './leaderboard';
import rewardsRoutes from './rewards';
import notificationsRoutes from './notifications';
import chatRoutes from './chat';
import adminRoutes from './admin';

// Legacy compatibility routes
import meRoutes from './me';
import usersRoutes from './users';
import teamsRoutes from './teams';
import { esportsDataService } from '../services/esportsDataProvider';

declare module 'express' {
  export interface Request {
    user: IUserDocument;
  }
}

const router = express.Router();

router.get('/api/health', async (_req, res) => {
  const dbState = mongoose.connection.readyState; // 1 = connected
  const provider = await esportsDataService.getStatus();
  res.status(dbState === 1 ? 200 : 503).json({
    status: dbState === 1 ? 'ok' : 'degraded',
    service: 'kkbets-esports-api',
    database: dbState === 1 ? 'connected' : 'disconnected',
    esportsProvider: provider,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString()
  });
});

// New KKbets E-Sports API v2 Routes
router.use('/api/auth', authRoutes);
router.use('/api/google', googleRoutes);
router.use('/api/esports', esportsRoutes);
router.use('/api/bets', betsRoutes);
router.use('/api/wallet', walletRoutes);
router.use('/api/leaderboard', leaderboardRoutes);
router.use('/api/rewards', rewardsRoutes);
router.use('/api/notifications', notificationsRoutes);
router.use('/api/chat', chatRoutes);
router.use('/api/admin', adminRoutes);

// Legacy compat routes
router.use('/api/me', meRoutes);
router.use('/api/users', usersRoutes);
router.use('/api/teams', teamsRoutes);

export default router;
