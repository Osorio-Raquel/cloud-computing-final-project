import * as express from 'express';
import { Request, Response } from 'express';
import { LeaderboardPeriod } from '@kkbets/api-interfaces';
import { getLeaderboard } from '../services/leaderboardService';

const router = express.Router();

router.get('/', async (req: Request, res: Response) => {
  try {
    const rawPeriod = String(req.query.period || LeaderboardPeriod.GLOBAL).toLowerCase();
    const period = Object.values(LeaderboardPeriod).includes(rawPeriod as LeaderboardPeriod)
      ? (rawPeriod as LeaderboardPeriod)
      : LeaderboardPeriod.GLOBAL;

    const limit = Math.min(100, Math.max(5, Number(req.query.limit) || 25));
    const entries = await getLeaderboard(period, limit);
    res.json({ period, entries });
  } catch {
    res.status(500).json({ error: 'Error al obtener ranking.' });
  }
});

export default router;
