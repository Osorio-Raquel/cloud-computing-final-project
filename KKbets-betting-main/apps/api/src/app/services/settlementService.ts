import {
  BetStatus,
  MarketStatus,
  MarketType,
  MatchStatus,
  NotificationType,
  SelectionStatus,
  WalletTransactionType
} from '@kkbets/api-interfaces';
import { Request } from 'express';
import { Match } from '../models/Match';
import { MatchMap } from '../models/MatchMap';
import { BettingMarket } from '../models/BettingMarket';
import { MarketSelection } from '../models/MarketSelection';
import { Bet } from '../models/Bet';
import { BetSelection } from '../models/BetSelection';
import { User } from '../models/User';
import { Wallet } from '../models/Wallet';
import { creditWallet } from './walletService';
import { createNotification } from './notificationService';
import { recordAuditLog } from '../middleware/audit';
import socketUtil from '../util/socket';

/**
 * Re-evaluates a single parent Bet safely & idempotently.
 * Uses atomic `findOneAndUpdate({ _id, status: PENDING })` so duplicate payouts are impossible.
 */
export async function evaluateAndSettleBet(betId: string): Promise<{ settled: boolean; status: BetStatus; payout: number }> {
  const selections = await BetSelection.find({ bet: betId });
  if (selections.length === 0) {
    return { settled: false, status: BetStatus.PENDING, payout: 0 };
  }

  const anyLost = selections.some((s) => s.status === BetStatus.LOST);
  const anyPending = selections.some((s) => s.status === BetStatus.PENDING);
  const allVoid = selections.every((s) => s.status === BetStatus.VOID);

  let finalStatus: BetStatus = BetStatus.PENDING;
  if (anyLost) {
    finalStatus = BetStatus.LOST;
  } else if (allVoid) {
    finalStatus = BetStatus.VOID;
  } else if (!anyPending) {
    // All legs are WON or VOID (at least one WON)
    finalStatus = BetStatus.WON;
  }

  if (finalStatus === BetStatus.PENDING) {
    return { settled: false, status: BetStatus.PENDING, payout: 0 };
  }

  const currentBet = await Bet.findById(betId);
  if (!currentBet || currentBet.status !== BetStatus.PENDING) {
    return { settled: false, status: currentBet?.status || BetStatus.PENDING, payout: 0 };
  }

  let payout = 0;
  if (finalStatus === BetStatus.VOID) {
    payout = currentBet.stake;
  } else if (finalStatus === BetStatus.WON) {
    // Multiply odds of WON legs only (VOID legs count as 1.00x)
    const effectiveOdds = selections.reduce((acc, sel) => {
      return sel.status === BetStatus.WON ? acc * sel.oddsAtPlacement : acc;
    }, 1);
    payout = Math.round(currentBet.stake * +effectiveOdds.toFixed(2));
  }

  // Atomic lock: only transition from PENDING -> finalStatus ONCE
  const settledBet = await Bet.findOneAndUpdate(
    { _id: betId, status: BetStatus.PENDING },
    {
      $set: {
        status: finalStatus,
        actualPayout: payout,
        settledAt: new Date()
      },
      $inc: { settlementVersion: 1 }
    },
    { new: true }
  );

  if (!settledBet) {
    // Already settled by another concurrent worker
    return { settled: false, status: finalStatus, payout: 0 };
  }

  const userId = settledBet.user.toString();

  if (finalStatus === BetStatus.WON && payout > 0) {
    await creditWallet({
      userId,
      amount: payout,
      type: WalletTransactionType.BET_WIN,
      referenceType: 'bet',
      referenceId: settledBet._id.toString(),
      description: `Apuesta ganada (+${payout.toLocaleString()} KKB)`
    });

    const user = await User.findById(userId);
    if (user) {
      const nextStreak = (user.stats?.winStreak || 0) + 1;
      const bestStreak = Math.max(user.stats?.bestWinStreak || 0, nextStreak);
      await User.findByIdAndUpdate(userId, {
        $inc: { 'stats.betsWon': 1, 'stats.totalWon': payout },
        $set: { 'stats.winStreak': nextStreak, 'stats.bestWinStreak': bestStreak }
      });
    }

    await createNotification({
      userId,
      type: NotificationType.BET_SETTLED,
      title: '¡Apuesta Ganada!',
      message: `Has ganado ${payout.toLocaleString()} KKB Points en tu boleto.`,
      link: '/my-bets',
      metadata: { betId: settledBet._id.toString(), status: finalStatus, payout }
    });
  } else if (finalStatus === BetStatus.VOID && payout > 0) {
    await creditWallet({
      userId,
      amount: payout,
      type: WalletTransactionType.BET_VOID_REFUND,
      referenceType: 'bet',
      referenceId: settledBet._id.toString(),
      description: `Devolución por mercado anulado (+${payout.toLocaleString()} KKB)`
    });

    await User.findByIdAndUpdate(userId, { $inc: { 'stats.betsVoid': 1 } });

    await createNotification({
      userId,
      type: NotificationType.POINTS_RECEIVED,
      title: 'Apuesta anulada — Puntos devueltos',
      message: `Se han devuelto ${payout.toLocaleString()} KKB Points a tu monedero.`,
      link: '/my-bets',
      metadata: { betId: settledBet._id.toString(), status: finalStatus, payout }
    });
  } else if (finalStatus === BetStatus.LOST) {
    await Wallet.findOneAndUpdate({ user: userId }, { $inc: { totalLost: settledBet.stake } });
    await User.findByIdAndUpdate(userId, {
      $inc: { 'stats.betsLost': 1, 'stats.totalLost': settledBet.stake },
      $set: { 'stats.winStreak': 0 }
    });

    await createNotification({
      userId,
      type: NotificationType.BET_SETTLED,
      title: 'Apuesta liquidada',
      message: `Tu boleto de ${settledBet.stake.toLocaleString()} KKB no resultó ganador esta vez.`,
      link: '/my-bets',
      metadata: { betId: settledBet._id.toString(), status: finalStatus, payout: 0 }
    });
  }

  return { settled: true, status: finalStatus, payout };
}

/**
 * Settles a single BettingMarket (either with a winningSelectionKey or as VOID) and cascades to all BetSelections & Bets.
 */
export async function settleMarket(params: {
  marketId: string;
  winningSelectionKey?: string;
  voidMarket?: boolean;
  req?: Request;
}) {
  const market = await BettingMarket.findById(params.marketId);
  if (!market) throw new Error('Mercado no encontrado');

  if (market.status === MarketStatus.SETTLED || market.status === MarketStatus.VOID) {
    return { alreadySettled: true, settledBets: 0 };
  }

  const newMarketStatus = params.voidMarket ? MarketStatus.VOID : MarketStatus.SETTLED;

  market.status = newMarketStatus;
  market.winningSelectionKey = params.voidMarket ? undefined : params.winningSelectionKey;
  market.settledAt = new Date();
  await market.save();

  const selections = await MarketSelection.find({ market: market._id });
  for (const sel of selections) {
    if (params.voidMarket) {
      sel.status = SelectionStatus.VOID;
    } else if (sel.key === params.winningSelectionKey) {
      sel.status = SelectionStatus.WON;
    } else {
      sel.status = SelectionStatus.LOST;
    }
    await sel.save();
  }

  const betSelections = await BetSelection.find({ market: market._id, status: BetStatus.PENDING });
  const impactedBetIds = new Set<string>();

  for (const bs of betSelections) {
    if (params.voidMarket) {
      bs.status = BetStatus.VOID;
    } else if (bs.selectionKey === params.winningSelectionKey) {
      bs.status = BetStatus.WON;
    } else {
      bs.status = BetStatus.LOST;
    }
    bs.settledAt = new Date();
    await bs.save();
    impactedBetIds.add(bs.bet.toString());
  }

  let settledBets = 0;
  for (const betId of impactedBetIds) {
    const res = await evaluateAndSettleBet(betId);
    if (res.settled) settledBets += 1;
  }

  await recordAuditLog({
    req: params.req,
    action: params.voidMarket ? 'MARKET_VOIDED' : 'MARKET_SETTLED',
    targetType: 'BettingMarket',
    targetId: market._id.toString(),
    afterState: { status: newMarketStatus, winningSelectionKey: params.winningSelectionKey, settledBets }
  });

  return { alreadySettled: false, settledBets };
}

export interface RecordMatchResultInput {
  matchId: string;
  homeScore: number;
  awayScore: number;
  map1Winner?: 'home' | 'away';
  map2Winner?: 'home' | 'away';
  firstBlood?: 'home' | 'away';
  firstTower?: 'home' | 'away';
  firstDragon?: 'home' | 'away';
  firstBaron?: 'home' | 'away';
  homeKillsMap1?: number;
  awayKillsMap1?: number;
  durationMinutesMap1?: number;
  req?: Request;
}

/**
 * Records official/admin match results and automatically settles all 12 markets & pending bets.
 */
export async function recordMatchResultAndSettle(input: RecordMatchResultInput) {
  const match = await Match.findById(input.matchId);
  if (!match) throw new Error('Partida no encontrada');

  const winner: 'home' | 'away' = input.homeScore >= input.awayScore ? 'home' : 'away';
  const totalMaps = input.homeScore + input.awayScore;
  const map1Winner = input.map1Winner || winner;
  const map2Winner = input.map2Winner || (input.awayScore > 0 && map1Winner === 'home' ? 'away' : winner);
  const firstBlood = input.firstBlood || map1Winner;
  const firstTower = input.firstTower || map1Winner;
  const firstDragon = input.firstDragon || map1Winner;
  const firstBaron = input.firstBaron || map1Winner;
  const homeKills = input.homeKillsMap1 ?? (map1Winner === 'home' ? 18 : 10);
  const awayKills = input.awayKillsMap1 ?? (map1Winner === 'away' ? 18 : 10);
  const duration = input.durationMinutesMap1 ?? 30;

  const beforeState = { status: match.status, homeScore: match.homeScore, awayScore: match.awayScore };

  match.homeScore = input.homeScore;
  match.awayScore = input.awayScore;
  match.winner = winner;
  match.status = MatchStatus.FINISHED;
  match.finishedAt = new Date();
  await match.save();

  // Upsert Map 1 summary
  await MatchMap.findOneAndUpdate(
    { match: match._id, mapNumber: 1 },
    {
      $set: {
        status: MatchStatus.FINISHED,
        winnerSide: map1Winner,
        winnerTeam: map1Winner === 'home' ? match.teamHome : match.teamAway,
        homeKills,
        awayKills,
        durationMinutes: duration,
        firstBloodSide: firstBlood,
        firstTowerSide: firstTower,
        firstDragonSide: firstDragon,
        firstBaronSide: firstBaron
      }
    },
    { upsert: true, new: true }
  );

  // Map market types to winning selection keys
  const totalMapsLine = match.bestOf === 5 ? 3.5 : match.bestOf === 3 ? 2.5 : 1.5;
  const lineKey = String(totalMapsLine).replace('.', '_');
  const killDiff = homeKills - awayKills;

  const winningKeys: Record<MarketType, string> = {
    [MarketType.MATCH_WINNER]: winner === 'home' ? 'HOME' : 'AWAY',
    [MarketType.MAP_1_WINNER]: map1Winner === 'home' ? 'HOME' : 'AWAY',
    [MarketType.MAP_2_WINNER]: map2Winner === 'home' ? 'HOME' : 'AWAY',
    [MarketType.EXACT_SCORE]: `${input.homeScore}-${input.awayScore}`,
    [MarketType.TOTAL_MAPS]: totalMaps > totalMapsLine ? `OVER_${lineKey}` : `UNDER_${lineKey}`,
    [MarketType.FIRST_BLOOD]: firstBlood === 'home' ? 'HOME' : 'AWAY',
    [MarketType.FIRST_TOWER]: firstTower === 'home' ? 'HOME' : 'AWAY',
    [MarketType.FIRST_DRAGON]: firstDragon === 'home' ? 'HOME' : 'AWAY',
    [MarketType.FIRST_BARON]: firstBaron === 'home' ? 'HOME' : 'AWAY',
    [MarketType.MOST_KILLS]: homeKills >= awayKills ? 'HOME' : 'AWAY',
    [MarketType.KILL_HANDICAP]: killDiff > 4.5 ? 'HOME_MINUS_4_5' : 'AWAY_PLUS_4_5',
    [MarketType.MATCH_DURATION]: duration < 31.5 ? 'UNDER_31_5' : 'OVER_31_5'
  };

  const markets = await BettingMarket.find({ match: match._id });
  let totalSettledBets = 0;

  for (const mkt of markets) {
    // If Bo1, Map 2 market is voided and refunded
    const shouldVoid = mkt.type === MarketType.MAP_2_WINNER && totalMaps < 2;
    const res = await settleMarket({
      marketId: mkt._id.toString(),
      winningSelectionKey: winningKeys[mkt.type],
      voidMarket: shouldVoid,
      req: input.req
    });
    totalSettledBets += res.settledBets;
  }

  await recordAuditLog({
    req: input.req,
    action: 'MATCH_RESULT_RECORDED',
    targetType: 'Match',
    targetId: match._id.toString(),
    beforeState,
    afterState: {
      status: MatchStatus.FINISHED,
      homeScore: input.homeScore,
      awayScore: input.awayScore,
      winner,
      totalSettledBets
    }
  });

  socketUtil.getIO()?.emit('match_updated', {
    matchId: match._id.toString(),
    status: MatchStatus.FINISHED,
    homeScore: input.homeScore,
    awayScore: input.awayScore
  });

  return { match, totalSettledBets };
}

/**
 * Cancels a match and voids/refunds all associated markets and bets.
 */
export async function cancelMatchAndVoidBets(matchId: string, req?: Request) {
  const match = await Match.findById(matchId);
  if (!match) throw new Error('Partida no encontrada');

  match.status = MatchStatus.CANCELLED;
  await match.save();

  const markets = await BettingMarket.find({ match: match._id });
  let totalRefundedBets = 0;
  for (const mkt of markets) {
    const res = await settleMarket({ marketId: mkt._id.toString(), voidMarket: true, req });
    totalRefundedBets += res.settledBets;
  }

  await recordAuditLog({
    req,
    action: 'MATCH_CANCELLED',
    targetType: 'Match',
    targetId: match._id.toString(),
    afterState: { status: MatchStatus.CANCELLED, totalRefundedBets }
  });

  socketUtil.getIO()?.emit('match_updated', { matchId: match._id.toString(), status: MatchStatus.CANCELLED });
  return { match, totalRefundedBets };
}
