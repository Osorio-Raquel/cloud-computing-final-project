import * as express from 'express';
import { Request, Response } from 'express';
import { isAuthenticated } from '../middleware/isAuthenticated';
import { claimUserReward, getUserRewardsWithProgress } from '../services/rewardService';

const router = express.Router();

router.get('/', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const rewards = await getUserRewardsWithProgress(req.user._id.toString());
    res.json(rewards);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Error al cargar recompensas.' });
  }
});

router.post('/:code/claim', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const result = await claimUserReward(req.user._id.toString(), req.params.code);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'No se pudo reclamar la recompensa.' });
  }
});

export default router;
