import * as express from 'express';
import { Request, Response } from 'express';
import { isAuthenticated } from '../middleware/isAuthenticated';
import { User } from '../models/User';
import { serializeUser } from './auth';

const router = express.Router();

router.get('/', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    return res.json(serializeUser(user));
  } catch {
    return res.status(500).json({ error: 'Something went wrong.' });
  }
});

export default router;
