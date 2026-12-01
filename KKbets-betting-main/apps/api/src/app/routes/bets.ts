import * as express from 'express';
import { Request, Response } from 'express';
import { BetStatus, RoleName } from '@kkbets/api-interfaces';
import { isAuthenticated } from '../middleware/isAuthenticated';
import { placeBet } from '../services/bettingService';
import { Bet } from '../models/Bet';
import { BetSelection } from '../models/BetSelection';
import { User } from '../models/User';
import { ensureWallet } from '../services/walletService';

const router = express.Router();

router.post('/', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const { stake, betType, idempotencyKey, selections } = req.body;
    const result = await placeBet({
      userId: req.user._id.toString(),
      stake,
      betType,
      idempotencyKey: idempotencyKey || (req.headers['x-idempotency-key'] as string),
      selections,
      req
    });
    return res.status(result.deduplicated ? 200 : 201).json(result);
  } catch (err: any) {
    return res.status(400).json({ error: err.message || 'No se pudo procesar la apuesta.' });
  }
});

router.get('/my', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const filter: Record<string, unknown> = { user: req.user._id };
    if (req.query.status && Object.values(BetStatus).includes(req.query.status as BetStatus)) {
      filter.status = req.query.status;
    }

    const bets = await Bet.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    const betIds = bets.map((b) => b._id);
    const selections = await BetSelection.find({ bet: { $in: betIds } }).lean();

    const byBet = new Map<string, any[]>();
    for (const s of selections) {
      const k = s.bet.toString();
      if (!byBet.has(k)) byBet.set(k, []);
      byBet.get(k)!.push(s);
    }

    const enriched = bets.map((b) => ({
      ...b,
      selections: byBet.get(b._id.toString()) || []
    }));

    return res.json(enriched);
  } catch {
    return res.status(500).json({ error: 'Error al consultar tus apuestas.' });
  }
});

router.get('/stats/me', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const userId = req.user._id.toString();
    const [user, wallet, bets, selections] = await Promise.all([
      User.findById(userId).lean(),
      ensureWallet(userId),
      Bet.find({ user: userId }).sort({ createdAt: 1 }).lean(),
      BetSelection.find({})
        .populate({ path: 'bet', match: { user: userId }, select: '_id status stake actualPayout' })
        .populate({
          path: 'match',
          select: 'teamHome teamAway',
          populate: [
            { path: 'teamHome', select: 'name shortName' },
            { path: 'teamAway', select: 'name shortName' }
          ]
        })
        .lean()
    ]);

    const userSelections = selections.filter((s: any) => s.bet);
    const teamCounts = new Map<string, { name: string; count: number; wins: number }>();

    for (const sel of userSelections) {
      const m: any = sel.match;
      const teamName =
        sel.selectionKey === 'HOME'
          ? m?.teamHome?.name
          : sel.selectionKey === 'AWAY'
          ? m?.teamAway?.name
          : m?.teamHome?.name;
      if (teamName) {
        const cur = teamCounts.get(teamName) || { name: teamName, count: 0, wins: 0 };
        cur.count += 1;
        if (sel.status === BetStatus.WON) cur.wins += 1;
        teamCounts.set(teamName, cur);
      }
    }

    let runningProfit = 0;
    const performanceHistory = bets.slice(-20).map((b: any, idx: number) => {
      if (b.status === BetStatus.WON) runningProfit += (b.actualPayout || 0) - b.stake;
      else if (b.status === BetStatus.LOST) runningProfit -= b.stake;
      return {
        index: idx + 1,
        date: new Date(b.createdAt).toISOString().slice(0, 10),
        stake: b.stake,
        payout: b.actualPayout || 0,
        status: b.status,
        cumulativeProfit: runningProfit
      };
    });

    const stats = user?.stats || ({} as any);
    const totalSettled = (stats.betsWon || 0) + (stats.betsLost || 0);
    const winRate = totalSettled > 0 ? +(((stats.betsWon || 0) / totalSettled) * 100).toFixed(1) : 0;
    const averageOdds =
      (stats.betsPlaced || 0) > 0 ? +((stats.sumOdds || 0) / stats.betsPlaced).toFixed(2) : 0;

    return res.json({
      balance: wallet.balance,
      betsPlaced: stats.betsPlaced || 0,
      betsWon: stats.betsWon || 0,
      betsLost: stats.betsLost || 0,
      betsVoid: stats.betsVoid || 0,
      pendingCount: bets.filter((b: any) => b.status === BetStatus.PENDING).length,
      totalStaked: wallet.totalStaked,
      totalWon: wallet.totalWon,
      totalLost: wallet.totalLost,
      netProfit: wallet.totalWon - wallet.totalStaked,
      winRate,
      averageOdds,
      winStreak: stats.winStreak || 0,
      bestWinStreak: stats.bestWinStreak || 0,
      favoriteTeams: Array.from(teamCounts.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, 5),
      performanceHistory
    });
  } catch {
    return res.status(500).json({ error: 'Error al calcular estadísticas.' });
  }
});

router.get('/:id', isAuthenticated, async (req: Request, res: Response) => {
  try {
    const bet = await Bet.findById(req.params.id).lean();
    if (!bet) return res.status(404).json({ error: 'Apuesta no encontrada.' });

    const isAdmin =
      req.user.admin ||
      req.user.roleName === RoleName.ADMIN ||
      req.user.roleName === RoleName.SUPER_ADMIN;

    if (bet.user.toString() !== req.user._id.toString() && !isAdmin) {
      return res.status(403).json({ error: 'No tienes permiso para ver este boleto.' });
    }

    const selections = await BetSelection.find({ bet: bet._id }).lean();
    return res.json({ ...bet, selections });
  } catch {
    return res.status(500).json({ error: 'Error al consultar apuesta.' });
  }
});

export default router;
