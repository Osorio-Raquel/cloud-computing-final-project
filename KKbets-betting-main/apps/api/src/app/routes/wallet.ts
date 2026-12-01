import * as express from 'express';
import { Request, Response } from 'express';
import { isAuthenticated } from '../middleware/isAuthenticated';
import { ensureWallet } from '../services/walletService';
import { WalletTransaction } from '../models/WalletTransaction';

const router = express.Router();

router.get('/', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const wallet = await ensureWallet(req.user._id.toString());
    res.json(wallet);
  } catch {
    res.status(500).json({ error: 'Error al cargar monedero.' });
  }
});

router.get('/transactions', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
    const transactions = await WalletTransaction.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    res.json(transactions);
  } catch {
    res.status(500).json({ error: 'Error al cargar movimientos del monedero.' });
  }
});

export default router;
