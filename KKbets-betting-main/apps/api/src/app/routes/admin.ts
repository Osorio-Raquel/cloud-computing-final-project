import * as express from 'express';
import { Request, Response } from 'express';
import {
  BetStatus,
  MarketStatus,
  MatchStatus,
  NotificationType,
  RoleName,
  WalletTransactionType
} from '@kkbets/api-interfaces';

import { isAuthenticated } from '../middleware/isAuthenticated';
import { checkAdminPermissions } from '../middleware/checkAdminPermissions';
import { recordAuditLog } from '../middleware/audit';
import { User } from '../models/User';
import { Role } from '../models/Role';
import { Game } from '../models/Game';
import { Team } from '../models/Team';
import { Tournament } from '../models/Tournament';
import { Match } from '../models/Match';
import { BettingMarket } from '../models/BettingMarket';
import { MarketSelection } from '../models/MarketSelection';
import { Bet } from '../models/Bet';
import { WalletTransaction } from '../models/WalletTransaction';
import { AuditLog } from '../models/AuditLog';
import { ChatRoom } from '../models/ChatRoom';
import { createMarketsForMatch } from '../services/marketGenerator';
import { cancelMatchAndVoidBets, recordMatchResultAndSettle, settleMarket } from '../services/settlementService';
import { creditWallet, debitWallet } from '../services/walletService';
import { createNotification } from '../services/notificationService';
import socketUtil from '../util/socket';

const router = express.Router();

// Protect ALL admin routes with authentication + RBAC Admin role check
router.use(isAuthenticated, checkAdminPermissions);

router.get('/overview', async (_req: Request, res: Response) => {
  try {
    const [
      totalUsers,
      totalMatches,
      liveMatches,
      upcomingMatches,
      totalBets,
      pendingBets,
      wonBets,
      totalTournaments,
      totalTeams,
      volumeAgg
    ] = await Promise.all([
      User.countDocuments({}),
      Match.countDocuments({}),
      Match.countDocuments({ status: MatchStatus.LIVE }),
      Match.countDocuments({ status: MatchStatus.UPCOMING }),
      Bet.countDocuments({}),
      Bet.countDocuments({ status: BetStatus.PENDING }),
      Bet.countDocuments({ status: BetStatus.WON }),
      Tournament.countDocuments({}),
      Team.countDocuments({}),
      Bet.aggregate([{ $group: { _id: null, totalStaked: { $sum: '$stake' }, totalPaid: { $sum: '$actualPayout' } } }])
    ]);

    res.json({
      totalUsers,
      totalMatches,
      liveMatches,
      upcomingMatches,
      totalBets,
      pendingBets,
      wonBets,
      totalTournaments,
      totalTeams,
      totalVirtualVolume: volumeAgg[0]?.totalStaked || 0,
      totalVirtualPayout: volumeAgg[0]?.totalPaid || 0
    });
  } catch {
    res.status(500).json({ error: 'Error al cargar métricas de administración.' });
  }
});

// --- Users & Roles ---
router.get('/users', async (_req: Request, res: Response) => {
  try {
    const users = await User.find({}).sort({ createdDate: -1 }).limit(200).lean();
    res.json(users);
  } catch {
    res.status(500).json({ error: 'Error al listar usuarios.' });
  }
});

router.patch('/users/:id/role', async (req: Request, res: Response) => {
  try {
    const newRole = req.body.role as RoleName;
    if (!Object.values(RoleName).includes(newRole)) {
      return res.status(400).json({ error: 'Rol inválido.' });
    }
    const roleDoc = await Role.findOne({ name: newRole });
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ error: 'Usuario no encontrado.' });

    const beforeRole = target.roleName;
    target.role = roleDoc?._id || target.role;
    target.roleName = newRole;
    target.admin = newRole === RoleName.ADMIN || newRole === RoleName.SUPER_ADMIN;
    await target.save();

    await recordAuditLog({
      req,
      action: 'USER_ROLE_CHANGED',
      targetType: 'User',
      targetId: target._id.toString(),
      beforeState: { role: beforeRole },
      afterState: { role: newRole }
    });

    return res.json(target);
  } catch {
    return res.status(500).json({ error: 'Error al actualizar rol.' });
  }
});

router.patch('/users/:id/ban', async (req: Request, res: Response) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ error: 'Usuario no encontrado.' });

    target.isBanned = Boolean(req.body.isBanned);
    target.banReason = req.body.banReason || '';
    target.bannedUntil = req.body.isBanned && req.body.hours ? new Date(Date.now() + Number(req.body.hours) * 3600000) : undefined;
    await target.save();

    await recordAuditLog({
      req,
      action: target.isBanned ? 'USER_BANNED' : 'USER_UNBANNED',
      targetType: 'User',
      targetId: target._id.toString(),
      afterState: { isBanned: target.isBanned, banReason: target.banReason }
    });

    return res.json(target);
  } catch {
    return res.status(500).json({ error: 'Error al actualizar estado de bloqueo.' });
  }
});

router.post('/users/:id/wallet-adjust', async (req: Request, res: Response) => {
  try {
    const amount = Math.round(Number(req.body.amount));
    const description = String(req.body.description || 'Ajuste administrativo de puntos virtuales');
    if (!amount) return res.status(400).json({ error: 'Monto inválido.' });

    const result =
      amount > 0
        ? await creditWallet({
            userId: req.params.id,
            amount,
            type: WalletTransactionType.ADMIN_ADJUSTMENT,
            referenceType: 'admin',
            description
          })
        : await debitWallet({
            userId: req.params.id,
            amount: Math.abs(amount),
            type: WalletTransactionType.ADMIN_ADJUSTMENT,
            referenceType: 'admin',
            description
          });

    await createNotification({
      userId: req.params.id,
      type: NotificationType.POINTS_RECEIVED,
      title: 'Ajuste de Monedero Virtual',
      message: `${description} (${amount > 0 ? '+' : ''}${amount.toLocaleString()} KKB)`
    });

    await recordAuditLog({
      req,
      action: 'WALLET_ADJUSTED',
      targetType: 'Wallet',
      targetId: req.params.id,
      afterState: { amount, balanceAfter: result.wallet.balance, description }
    });

    return res.json(result);
  } catch (err: any) {
    return res.status(400).json({ error: err.message || 'Error al ajustar monedero.' });
  }
});

// --- Teams ---
router.post('/teams', async (req: Request, res: Response) => {
  try {
    const lol = await Game.findOne({ slug: 'lol' });
    const slug = (req.body.slug || req.body.name || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const team = await Team.create({
      name: req.body.name,
      shortName: req.body.shortName,
      slug,
      logoUrl:
        req.body.logoUrl ||
        `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(req.body.name)}&backgroundColor=2563eb`,
      region: req.body.region || 'LCK',
      country: req.body.country || 'International',
      league: req.body.league || 'LCK',
      game: req.body.game || lol?._id,
      primaryColor: req.body.primaryColor || '#3B82F6',
      description: req.body.description || '',
      matchesPlayed: Number(req.body.matchesPlayed || 0),
      wins: Number(req.body.wins || 0),
      losses: Number(req.body.losses || 0),
      isSimulated: req.body.isSimulated !== false
    });

    await recordAuditLog({ req, action: 'TEAM_CREATED', targetType: 'Team', targetId: team._id.toString(), afterState: { name: team.name } });
    res.status(201).json(team);
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Error al crear equipo.' });
  }
});

router.patch('/teams/:id', async (req: Request, res: Response) => {
  try {
    const team = await Team.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true });
    if (!team) return res.status(404).json({ error: 'Equipo no encontrado.' });
    await recordAuditLog({ req, action: 'TEAM_UPDATED', targetType: 'Team', targetId: team._id.toString() });
    return res.json(team);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// --- Tournaments ---
router.post('/tournaments', async (req: Request, res: Response) => {
  try {
    const lol = await Game.findOne({ slug: 'lol' });
    const slug = (req.body.slug || req.body.name || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const tournament = await Tournament.create({
      name: req.body.name,
      shortName: req.body.shortName || req.body.name,
      slug,
      region: req.body.region || 'International',
      league: req.body.league || 'Other',
      game: req.body.game || lol?._id,
      season: req.body.season || '2026',
      phase: req.body.phase || 'Group Stage',
      status: req.body.status || MatchStatus.UPCOMING,
      startDate: req.body.startDate ? new Date(req.body.startDate) : new Date(),
      endDate: req.body.endDate ? new Date(req.body.endDate) : new Date(Date.now() + 14 * 86400000),
      prizePool: req.body.prizePool || '100,000 KKB Virtual Pool',
      teams: req.body.teams || [],
      isSimulated: req.body.isSimulated !== false
    });

    await recordAuditLog({ req, action: 'TOURNAMENT_CREATED', targetType: 'Tournament', targetId: tournament._id.toString() });
    res.status(201).json(tournament);
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Error al crear torneo.' });
  }
});

// --- Matches, Markets & Settlement ---
router.post('/matches', async (req: Request, res: Response) => {
  try {
    const lol = await Game.findOne({ slug: 'lol' });
    const [homeTeam, awayTeam] = await Promise.all([
      Team.findById(req.body.teamHome),
      Team.findById(req.body.teamAway)
    ]);
    if (!homeTeam || !awayTeam) return res.status(400).json({ error: 'Equipos inválidos.' });
    if (homeTeam._id.toString() === awayTeam._id.toString()) {
      return res.status(400).json({ error: 'Un equipo no puede jugar contra sí mismo.' });
    }

    const match = await Match.create({
      game: req.body.game || lol?._id,
      tournament: req.body.tournament,
      teamHome: homeTeam._id,
      teamAway: awayTeam._id,
      scheduledAt: req.body.scheduledAt ? new Date(req.body.scheduledAt) : new Date(Date.now() + 3600000 * 6),
      bestOf: [1, 3, 5].includes(Number(req.body.bestOf)) ? Number(req.body.bestOf) : 3,
      status: req.body.status || MatchStatus.UPCOMING,
      featured: Boolean(req.body.featured),
      dataSource: 'manual',
      isSimulated: req.body.isSimulated !== false
    });

    // Automatically generate all 12 League of Legends betting markets with backend odds
    await createMarketsForMatch(match, homeTeam, awayTeam, MarketStatus.OPEN);

    // Create dedicated match chat room
    await ChatRoom.create({
      slug: `match-${match._id}`,
      name: `${homeTeam.shortName} vs ${awayTeam.shortName}`,
      type: 'match',
      match: match._id,
      description: `Chat en vivo: ${homeTeam.name} vs ${awayTeam.name}`,
      slowModeSeconds: 3
    });

    await recordAuditLog({
      req,
      action: 'MATCH_CREATED',
      targetType: 'Match',
      targetId: match._id.toString(),
      afterState: { home: homeTeam.shortName, away: awayTeam.shortName, bestOf: match.bestOf }
    });

    return res.status(201).json(match);
  } catch (err: any) {
    return res.status(400).json({ error: err.message || 'Error al crear partida.' });
  }
});

router.patch('/matches/:id/status', async (req: Request, res: Response) => {
  try {
    const status = req.body.status as MatchStatus;
    if (!Object.values(MatchStatus).includes(status)) {
      return res.status(400).json({ error: 'Estado de partida inválido.' });
    }

    const match = await Match.findById(req.params.id);
    if (!match) return res.status(404).json({ error: 'Partida no encontrada.' });

    const beforeStatus = match.status;
    match.status = status;
    if (status === MatchStatus.LIVE && !match.startedAt) match.startedAt = new Date();
    if (status === MatchStatus.FINISHED && !match.finishedAt) match.finishedAt = new Date();
    await match.save();

    if (status === MatchStatus.FINISHED || status === MatchStatus.CANCELLED) {
      await BettingMarket.updateMany(
        { match: match._id, status: MarketStatus.OPEN },
        { $set: { status: MarketStatus.CLOSED } }
      );
    }

    await recordAuditLog({
      req,
      action: 'MATCH_STATUS_CHANGED',
      targetType: 'Match',
      targetId: match._id.toString(),
      beforeState: { status: beforeStatus },
      afterState: { status }
    });

    socketUtil.getIO()?.emit('match_updated', { matchId: match._id.toString(), status });
    return res.json(match);
  } catch {
    return res.status(500).json({ error: 'Error al cambiar estado de partida.' });
  }
});

router.post('/matches/:id/result', async (req: Request, res: Response) => {
  try {
    const homeScore = Number(req.body.homeScore);
    const awayScore = Number(req.body.awayScore);
    if (Number.isNaN(homeScore) || Number.isNaN(awayScore) || homeScore < 0 || awayScore < 0) {
      return res.status(400).json({ error: 'Marcadores inválidos.' });
    }

    const result = await recordMatchResultAndSettle({
      matchId: req.params.id,
      homeScore,
      awayScore,
      map1Winner: req.body.map1Winner,
      map2Winner: req.body.map2Winner,
      firstBlood: req.body.firstBlood,
      firstTower: req.body.firstTower,
      firstDragon: req.body.firstDragon,
      firstBaron: req.body.firstBaron,
      homeKillsMap1: req.body.homeKillsMap1 !== undefined ? Number(req.body.homeKillsMap1) : undefined,
      awayKillsMap1: req.body.awayKillsMap1 !== undefined ? Number(req.body.awayKillsMap1) : undefined,
      durationMinutesMap1: req.body.durationMinutesMap1 !== undefined ? Number(req.body.durationMinutesMap1) : undefined,
      req
    });

    return res.json(result);
  } catch (err: any) {
    return res.status(400).json({ error: err.message || 'Error al liquidar partida.' });
  }
});

router.post('/matches/:id/void', async (req: Request, res: Response) => {
  try {
    const result = await cancelMatchAndVoidBets(req.params.id, req);
    return res.json(result);
  } catch (err: any) {
    return res.status(400).json({ error: err.message || 'Error al anular partida.' });
  }
});

router.patch('/markets/:marketId/status', async (req: Request, res: Response) => {
  try {
    const status = req.body.status as MarketStatus;
    if (!Object.values(MarketStatus).includes(status)) {
      return res.status(400).json({ error: 'Estado de mercado inválido.' });
    }
    const market = await BettingMarket.findByIdAndUpdate(req.params.marketId, { $set: { status } }, { new: true });
    if (!market) return res.status(404).json({ error: 'Mercado no encontrado.' });
    await recordAuditLog({ req, action: 'MARKET_STATUS_UPDATED', targetType: 'BettingMarket', targetId: market._id.toString(), afterState: { status } });
    return res.json(market);
  } catch {
    return res.status(500).json({ error: 'Error al actualizar estado de mercado.' });
  }
});

router.patch('/selections/:selectionId/odds', async (req: Request, res: Response) => {
  try {
    const odds = Number(req.body.odds);
    if (!Number.isFinite(odds) || odds < 1.01 || odds > 100) {
      return res.status(400).json({ error: 'La cuota decimal debe estar entre 1.01 y 100.' });
    }
    const sel = await MarketSelection.findById(req.params.selectionId);
    if (!sel) return res.status(404).json({ error: 'Selección no encontrada.' });

    const prevOdds = sel.odds;
    sel.odds = +odds.toFixed(2);
    await sel.save();

    await recordAuditLog({
      req,
      action: 'ODDS_UPDATED',
      targetType: 'MarketSelection',
      targetId: sel._id.toString(),
      beforeState: { odds: prevOdds },
      afterState: { odds: sel.odds }
    });

    return res.json(sel);
  } catch {
    return res.status(500).json({ error: 'Error al actualizar cuota.' });
  }
});

router.post('/markets/:marketId/settle', async (req: Request, res: Response) => {
  try {
    const result = await settleMarket({
      marketId: req.params.marketId,
      winningSelectionKey: req.body.winningSelectionKey,
      voidMarket: Boolean(req.body.voidMarket),
      req
    });
    return res.json(result);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// --- Monitoring, Transactions, Bets & Audit Logs ---
router.get('/transactions', async (_req: Request, res: Response) => {
  try {
    const txs = await WalletTransaction.find({})
      .populate('user', 'username email')
      .sort({ createdAt: -1 })
      .limit(150)
      .lean();
    res.json(txs);
  } catch {
    res.status(500).json({ error: 'Error al cargar transacciones.' });
  }
});

router.get('/bets', async (_req: Request, res: Response) => {
  try {
    const bets = await Bet.find({})
      .populate('user', 'username email')
      .sort({ createdAt: -1 })
      .limit(150)
      .lean();
    res.json(bets);
  } catch {
    res.status(500).json({ error: 'Error al cargar apuestas.' });
  }
});

router.get('/audit-logs', async (_req: Request, res: Response) => {
  try {
    const logs = await AuditLog.find({}).sort({ createdAt: -1 }).limit(150).lean();
    res.json(logs);
  } catch {
    res.status(500).json({ error: 'Error al cargar logs de auditoría.' });
  }
});

export default router;
