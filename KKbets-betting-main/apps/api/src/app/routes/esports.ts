import * as express from 'express';
import { Request, Response } from 'express';
import { MatchStatus } from '@kkbets/api-interfaces';

import { Game } from '../models/Game';
import { Team } from '../models/Team';
import { Player } from '../models/Player';
import { Tournament } from '../models/Tournament';
import { Match } from '../models/Match';
import { MatchMap } from '../models/MatchMap';
import { BettingMarket } from '../models/BettingMarket';
import { MarketSelection } from '../models/MarketSelection';
import { esportsDataService } from '../services/esportsDataProvider';

const router = express.Router();

router.get('/provider-status', async (_req: Request, res: Response) => {
  const status = await esportsDataService.getStatus();
  res.json(status);
});

router.get('/games', async (_req: Request, res: Response) => {
  try {
    const games = await Game.find({}).sort({ active: -1, name: 1 });
    res.json(games);
  } catch {
    res.status(500).json({ error: 'Error al obtener juegos.' });
  }
});

router.get('/teams', async (req: Request, res: Response) => {
  try {
    const filter: Record<string, unknown> = {};
    if (req.query.league) filter.league = req.query.league;
    if (req.query.region) filter.region = req.query.region;

    const teams = await Team.find(filter).populate('game', 'slug name shortName').sort({ winRate: -1 });
    const teamIds = teams.map((t) => t._id);
    const players = await Player.find({ team: { $in: teamIds } }).sort({ role: 1 });

    const playersByTeam = new Map<string, any[]>();
    for (const p of players) {
      const k = p.team.toString();
      if (!playersByTeam.has(k)) playersByTeam.set(k, []);
      playersByTeam.get(k)!.push(p);
    }

    const enriched = teams.map((t) => ({
      ...t.toObject(),
      players: playersByTeam.get(t._id.toString()) || []
    }));

    res.json(enriched);
  } catch {
    res.status(500).json({ error: 'Error al obtener equipos.' });
  }
});

router.get('/teams/:idOrSlug', async (req: Request, res: Response) => {
  try {
    const key = req.params.idOrSlug;
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(key);
    const team = await Team.findOne(isObjectId ? { _id: key } : { slug: key.toLowerCase() }).populate(
      'game',
      'slug name shortName'
    );
    if (!team) return res.status(404).json({ error: 'Equipo no encontrado.' });

    const [players, matches] = await Promise.all([
      Player.find({ team: team._id }).sort({ role: 1 }),
      Match.find({ $or: [{ teamHome: team._id }, { teamAway: team._id }] })
        .populate('teamHome', 'name shortName logoUrl primaryColor')
        .populate('teamAway', 'name shortName logoUrl primaryColor')
        .populate('tournament', 'name shortName league')
        .sort({ scheduledAt: -1 })
        .limit(10)
    ]);

    return res.json({ ...team.toObject(), players, recentMatches: matches });
  } catch {
    return res.status(500).json({ error: 'Error al obtener equipo.' });
  }
});

router.get('/tournaments', async (req: Request, res: Response) => {
  try {
    const filter: Record<string, unknown> = {};
    if (req.query.league) filter.league = req.query.league;
    if (req.query.status) filter.status = req.query.status;

    const tournaments = await Tournament.find(filter)
      .populate('game', 'slug name shortName')
      .populate('teams', 'name shortName slug logoUrl region league winRate primaryColor')
      .populate('standings.team', 'name shortName slug logoUrl primaryColor')
      .sort({ status: 1, startDate: 1 });

    res.json(tournaments);
  } catch {
    res.status(500).json({ error: 'Error al obtener torneos.' });
  }
});

router.get('/tournaments/:idOrSlug', async (req: Request, res: Response) => {
  try {
    const key = req.params.idOrSlug;
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(key);
    const tournament = await Tournament.findOne(isObjectId ? { _id: key } : { slug: key.toLowerCase() })
      .populate('game', 'slug name shortName')
      .populate('teams', 'name shortName slug logoUrl region league winRate primaryColor')
      .populate('standings.team', 'name shortName slug logoUrl primaryColor');

    if (!tournament) return res.status(404).json({ error: 'Torneo no encontrado.' });

    const matches = await Match.find({ tournament: tournament._id })
      .populate('teamHome', 'name shortName slug logoUrl primaryColor winRate')
      .populate('teamAway', 'name shortName slug logoUrl primaryColor winRate')
      .populate('tournament', 'name shortName league phase')
      .sort({ scheduledAt: 1 });

    return res.json({ ...tournament.toObject(), matches });
  } catch {
    return res.status(500).json({ error: 'Error al obtener torneo.' });
  }
});

async function attachMarketsAndMaps(matches: any[]) {
  if (matches.length === 0) return [];
  const matchIds = matches.map((m) => m._id);

  const [markets, selections, maps] = await Promise.all([
    BettingMarket.find({ match: { $in: matchIds } }).sort({ createdAt: 1 }).lean(),
    MarketSelection.find({ match: { $in: matchIds } }).sort({ createdAt: 1 }).lean(),
    MatchMap.find({ match: { $in: matchIds } }).sort({ mapNumber: 1 }).lean()
  ]);

  const selectionsByMarket = new Map<string, any[]>();
  for (const s of selections) {
    const mk = s.market.toString();
    if (!selectionsByMarket.has(mk)) selectionsByMarket.set(mk, []);
    selectionsByMarket.get(mk)!.push(s);
  }

  const marketsByMatch = new Map<string, any[]>();
  for (const mkt of markets) {
    const mid = mkt.match.toString();
    if (!marketsByMatch.has(mid)) marketsByMatch.set(mid, []);
    marketsByMatch.get(mid)!.push({
      ...mkt,
      selections: selectionsByMarket.get(mkt._id.toString()) || []
    });
  }

  const mapsByMatch = new Map<string, any[]>();
  for (const mp of maps) {
    const mid = mp.match.toString();
    if (!mapsByMatch.has(mid)) mapsByMatch.set(mid, []);
    mapsByMatch.get(mid)!.push(mp);
  }

  return matches.map((m) => {
    const obj = typeof m.toObject === 'function' ? m.toObject() : m;
    return {
      ...obj,
      markets: marketsByMatch.get(obj._id.toString()) || [],
      maps: mapsByMatch.get(obj._id.toString()) || []
    };
  });
}

router.get('/matches', async (req: Request, res: Response) => {
  try {
    const filter: Record<string, unknown> = {};
    if (req.query.status && Object.values(MatchStatus).includes(req.query.status as MatchStatus)) {
      filter.status = req.query.status;
    }
    if (req.query.featured === 'true') {
      filter.featured = true;
    }
    if (req.query.tournamentId) {
      filter.tournament = req.query.tournamentId;
    }
    if (req.query.league) {
      const tours = await Tournament.find({ league: req.query.league }).select('_id');
      filter.tournament = { $in: tours.map((t) => t._id) };
    }

    const matches = await Match.find(filter)
      .populate('game', 'slug name shortName')
      .populate('tournament', 'name shortName slug league region phase')
      .populate('teamHome', 'name shortName slug logoUrl region league winRate primaryColor recentForm')
      .populate('teamAway', 'name shortName slug logoUrl region league winRate primaryColor recentForm')
      .sort({ status: 1, scheduledAt: 1 });

    const enriched = await attachMarketsAndMaps(matches);
    res.json(enriched);
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener partidas.' });
  }
});

router.get('/matches/:id', async (req: Request, res: Response) => {
  try {
    const match = await Match.findById(req.params.id)
      .populate('game', 'slug name shortName')
      .populate('tournament', 'name shortName slug league region phase')
      .populate('teamHome', 'name shortName slug logoUrl region league winRate primaryColor recentForm')
      .populate('teamAway', 'name shortName slug logoUrl region league winRate primaryColor recentForm');

    if (!match) return res.status(404).json({ error: 'Partida no encontrada.' });

    const [enriched] = await attachMarketsAndMaps([match]);
    return res.json(enriched);
  } catch {
    return res.status(500).json({ error: 'Error al obtener detalle de la partida.' });
  }
});

export default router;
