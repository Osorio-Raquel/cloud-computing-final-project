import {
  BetCategory,
  BetStatus,
  MarketStatus,
  MatchStatus,
  NotificationType,
  SelectionStatus,
  WalletTransactionType
} from '@kkbets/api-interfaces';
import { Request } from 'express';
import { Match } from '../models/Match';
import { BettingMarket } from '../models/BettingMarket';
import { MarketSelection } from '../models/MarketSelection';
import { Bet } from '../models/Bet';
import { BetSelection } from '../models/BetSelection';
import { User } from '../models/User';
import { creditWallet, debitWallet } from './walletService';
import { createNotification } from './notificationService';
import { recordAuditLog } from '../middleware/audit';

export interface PlaceBetInput {
  userId: string;
  stake: number;
  betType?: BetCategory;
  idempotencyKey?: string;
  selections: {
    selectionId: string;
  }[];
  req?: Request;
}

export async function placeBet(input: PlaceBetInput) {
  const stake = Math.round(Number(input.stake));
  if (!Number.isFinite(stake) || stake < 10) {
    throw new Error('La apuesta mínima es de 10 KKB Points.');
  }
  if (stake > 500000) {
    throw new Error('La apuesta máxima por ticket es de 500,000 KKB Points.');
  }
  if (!Array.isArray(input.selections) || input.selections.length === 0) {
    throw new Error('Debes añadir al menos una selección al boleto.');
  }
  if (input.selections.length > 10) {
    throw new Error('Máximo 10 selecciones por boleto.');
  }

  // Idempotency protection against double submission
  if (input.idempotencyKey) {
    const existingBet = await Bet.findOne({ idempotencyKey: input.idempotencyKey });
    if (existingBet) {
      const existingSelections = await BetSelection.find({ bet: existingBet._id });
      return { bet: existingBet, selections: existingSelections, deduplicated: true };
    }
  }

  const selectionIds = input.selections.map((s) => s.selectionId);
  if (new Set(selectionIds).size !== selectionIds.length) {
    throw new Error('No puedes repetir la misma selección en un boleto.');
  }

  // Fetch all authoritative selections, markets, and matches from DB (never trust client odds!)
  const dbSelections = await MarketSelection.find({ _id: { $in: selectionIds } });
  if (dbSelections.length !== selectionIds.length) {
    throw new Error('Una o más selecciones no existen.');
  }

  const marketIds = dbSelections.map((s) => s.market.toString());
  if (new Set(marketIds).size !== marketIds.length) {
    throw new Error('No puedes combinar dos selecciones del mismo mercado.');
  }

  const dbMarkets = await BettingMarket.find({ _id: { $in: marketIds } });
  const marketById = new Map(dbMarkets.map((m) => [m._id.toString(), m]));

  const matchIds = Array.from(new Set(dbSelections.map((s) => s.match.toString())));
  const dbMatches = await Match.find({ _id: { $in: matchIds } })
    .populate('teamHome', 'name shortName')
    .populate('teamAway', 'name shortName');
  const matchById = new Map(dbMatches.map((m) => [m._id.toString(), m]));

  // Validate match & market openness
  let totalOdds = 1;
  const preparedSelections: Array<{
    match: any;
    market: any;
    selection: any;
    matchTitle: string;
  }> = [];

  for (const sel of dbSelections) {
    if (sel.status !== SelectionStatus.ACTIVE) {
      throw new Error(`La selección "${sel.label}" no está activa.`);
    }
    const market = marketById.get(sel.market.toString());
    if (!market || market.status !== MarketStatus.OPEN) {
      throw new Error(`El mercado "${market?.name || 'desconocido'}" está cerrado para apuestas.`);
    }
    const match = matchById.get(sel.match.toString()) as any;
    if (!match) {
      throw new Error('Partida no encontrada.');
    }
    if (match.status === MatchStatus.FINISHED || match.status === MatchStatus.CANCELLED) {
      throw new Error('No se permiten apuestas en partidas finalizadas o canceladas.');
    }
    if (match.status === MatchStatus.UPCOMING && new Date() > new Date(market.closesAt)) {
      // Allow live matches only if market explicitly OPEN; closed upcoming markets are rejected
      throw new Error(`El mercado "${market.name}" ya cerró.`);
    }

    totalOdds *= sel.odds;
    preparedSelections.push({
      match,
      market,
      selection: sel,
      matchTitle: `${match.teamHome?.shortName || 'HOME'} vs ${match.teamAway?.shortName || 'AWAY'}`
    });
  }

  totalOdds = +totalOdds.toFixed(2);
  const potentialPayout = Math.round(stake * totalOdds);

  const computedBetType: BetCategory =
    preparedSelections.length === 1
      ? BetCategory.SINGLE
      : input.betType === BetCategory.ACCUMULATOR || preparedSelections.length >= 3
      ? BetCategory.ACCUMULATOR
      : BetCategory.MULTIPLE;

  // Step 1: Atomically debit wallet (guarantees no negative balance even under concurrency)
  let debitResult;
  try {
    debitResult = await debitWallet({
      userId: input.userId,
      amount: stake,
      type: WalletTransactionType.BET_STAKE,
      referenceType: 'bet',
      description: `Apuesta ${computedBetType.toUpperCase()} (${preparedSelections.length} sel.) @ ${totalOdds}x`
    });
  } catch (err: any) {
    if (err.message === 'INSUFFICIENT_BALANCE') {
      throw new Error('Saldo insuficiente de KKB Points para realizar esta apuesta.');
    }
    throw err;
  }

  // Step 2: Persist Bet + BetSelections with rollback compensation on failure
  try {
    const bet = await Bet.create({
      user: input.userId,
      idempotencyKey: input.idempotencyKey || undefined,
      betType: computedBetType,
      stake,
      totalOdds,
      potentialPayout,
      actualPayout: 0,
      status: BetStatus.PENDING,
      selectionsCount: preparedSelections.length
    });

    const betSelections = await BetSelection.insertMany(
      preparedSelections.map((ps) => ({
        bet: bet._id,
        match: ps.match._id,
        market: ps.market._id,
        selection: ps.selection._id,
        marketType: ps.market.type,
        marketName: ps.market.name,
        selectionKey: ps.selection.key,
        selectionLabel: ps.selection.label,
        matchTitle: ps.matchTitle,
        oddsAtPlacement: ps.selection.odds,
        status: BetStatus.PENDING
      }))
    );

    // Update WalletTransaction referenceId & User stats
    debitResult.transaction.referenceId = bet._id.toString();
    await debitResult.transaction.save();

    await User.findByIdAndUpdate(input.userId, {
      $inc: {
        'stats.betsPlaced': 1,
        'stats.totalStaked': stake,
        'stats.sumOdds': totalOdds
      }
    });

    await createNotification({
      userId: input.userId,
      type: NotificationType.BET_CONFIRMED,
      title: 'Apuesta confirmada',
      message: `Apostaste ${stake.toLocaleString()} KKB (${computedBetType}) a cuota ${totalOdds}x. Ganancia potencial: ${potentialPayout.toLocaleString()} KKB.`,
      link: '/my-bets',
      metadata: { betId: bet._id.toString(), stake, totalOdds, potentialPayout }
    });

    await recordAuditLog({
      req: input.req,
      actorId: input.userId,
      action: 'BET_PLACED',
      targetType: 'Bet',
      targetId: bet._id.toString(),
      afterState: { stake, totalOdds, potentialPayout, betType: computedBetType, selectionsCount: preparedSelections.length }
    });

    return {
      bet,
      selections: betSelections,
      walletBalance: debitResult.wallet.balance,
      deduplicated: false
    };
  } catch (err) {
    // Compensating refund if bet creation fails after wallet debit
    await creditWallet({
      userId: input.userId,
      amount: stake,
      type: WalletTransactionType.BET_VOID_REFUND,
      referenceType: 'bet',
      description: 'Reembolso automático por error al registrar ticket de apuesta'
    });
    throw err;
  }
}
