import { MarketStatus, MarketType, SelectionStatus } from '@kkbets/api-interfaces';
import { BettingMarket } from '../models/BettingMarket';
import { MarketSelection } from '../models/MarketSelection';
import { IMatchDocument } from '../models/Match';
import { ITeamDocument } from '../models/Team';

export interface GeneratedMarketDef {
  type: MarketType;
  name: string;
  description: string;
  selections: { key: string; label: string; odds: number }[];
}

/**
 * Computes realistic decimal odds from team win rates using an Elo-like strength ratio
 * with a standard virtual house margin (overround ~1.05). All odds are computed strictly on the backend.
 */
export function computeDecimalOdds(homeWinRate: number, awayWinRate: number): { homeOdds: number; awayOdds: number } {
  const h = Math.max(25, Math.min(85, homeWinRate || 55));
  const a = Math.max(25, Math.min(85, awayWinRate || 55));
  const pHomeRaw = h / (h + a);
  // Dampen extremes so odds remain realistic (1.20 to 4.50)
  const pHome = Math.max(0.22, Math.min(0.78, pHomeRaw));
  const pAway = 1 - pHome;
  const margin = 1.05;

  const homeOdds = +(1 / (pHome * margin)).toFixed(2);
  const awayOdds = +(1 / (pAway * margin)).toFixed(2);
  return {
    homeOdds: Math.max(1.15, homeOdds),
    awayOdds: Math.max(1.15, awayOdds)
  };
}

/**
 * Builds all 12 required League of Legends betting markets for a given match.
 */
export function buildAllTwelveLoLMarkets(
  homeTeam: Pick<ITeamDocument, 'name' | 'shortName' | 'winRate'>,
  awayTeam: Pick<ITeamDocument, 'name' | 'shortName' | 'winRate'>,
  bestOf: 1 | 3 | 5
): GeneratedMarketDef[] {
  const { homeOdds, awayOdds } = computeDecimalOdds(homeTeam.winRate, awayTeam.winRate);
  const mapHomeOdds = +(Math.max(1.2, homeOdds * 0.98 + 0.04)).toFixed(2);
  const mapAwayOdds = +(Math.max(1.2, awayOdds * 0.98 + 0.04)).toFixed(2);

  const exactScoreSelections =
    bestOf === 5
      ? [
          { key: '3-0', label: `${homeTeam.shortName} 3 - 0`, odds: +(homeOdds * 2.1).toFixed(2) },
          { key: '3-1', label: `${homeTeam.shortName} 3 - 1`, odds: +(homeOdds * 1.9).toFixed(2) },
          { key: '3-2', label: `${homeTeam.shortName} 3 - 2`, odds: +(homeOdds * 2.4).toFixed(2) },
          { key: '0-3', label: `${awayTeam.shortName} 3 - 0`, odds: +(awayOdds * 2.2).toFixed(2) },
          { key: '1-3', label: `${awayTeam.shortName} 3 - 1`, odds: +(awayOdds * 2.0).toFixed(2) },
          { key: '2-3', label: `${awayTeam.shortName} 3 - 2`, odds: +(awayOdds * 2.5).toFixed(2) }
        ]
      : bestOf === 3
      ? [
          { key: '2-0', label: `${homeTeam.shortName} 2 - 0`, odds: +(homeOdds * 1.65).toFixed(2) },
          { key: '2-1', label: `${homeTeam.shortName} 2 - 1`, odds: +(homeOdds * 1.85).toFixed(2) },
          { key: '0-2', label: `${awayTeam.shortName} 2 - 0`, odds: +(awayOdds * 1.75).toFixed(2) },
          { key: '1-2', label: `${awayTeam.shortName} 2 - 1`, odds: +(awayOdds * 1.95).toFixed(2) }
        ]
      : [
          { key: '1-0', label: `${homeTeam.shortName} 1 - 0`, odds: homeOdds },
          { key: '0-1', label: `${awayTeam.shortName} 1 - 0`, odds: awayOdds }
        ];

  const totalMapsLine = bestOf === 5 ? '3.5' : bestOf === 3 ? '2.5' : '1.5';

  return [
    {
      type: MarketType.MATCH_WINNER,
      name: 'Ganador de la Partida',
      description: 'Predice qué equipo ganará la serie completa.',
      selections: [
        { key: 'HOME', label: `${homeTeam.name} (${homeTeam.shortName})`, odds: homeOdds },
        { key: 'AWAY', label: `${awayTeam.name} (${awayTeam.shortName})`, odds: awayOdds }
      ]
    },
    {
      type: MarketType.MAP_1_WINNER,
      name: 'Ganador del Mapa 1',
      description: 'Equipo vencedor del primer mapa de la serie.',
      selections: [
        { key: 'HOME', label: `${homeTeam.shortName} gana Mapa 1`, odds: mapHomeOdds },
        { key: 'AWAY', label: `${awayTeam.shortName} gana Mapa 1`, odds: mapAwayOdds }
      ]
    },
    {
      type: MarketType.MAP_2_WINNER,
      name: 'Ganador del Mapa 2',
      description: 'Equipo vencedor del segundo mapa de la serie.',
      selections: [
        { key: 'HOME', label: `${homeTeam.shortName} gana Mapa 2`, odds: +(mapHomeOdds + 0.03).toFixed(2) },
        { key: 'AWAY', label: `${awayTeam.shortName} gana Mapa 2`, odds: +(Math.max(1.2, mapAwayOdds - 0.02)).toFixed(2) }
      ]
    },
    {
      type: MarketType.EXACT_SCORE,
      name: 'Resultado Exacto',
      description: `Marcador final exacto en serie Bo${bestOf}.`,
      selections: exactScoreSelections
    },
    {
      type: MarketType.TOTAL_MAPS,
      name: `Total de Mapas (Más/Menos ${totalMapsLine})`,
      description: 'Cantidad total de mapas jugados en la serie.',
      selections: [
        { key: `OVER_${totalMapsLine.replace('.', '_')}`, label: `Más de ${totalMapsLine} mapas`, odds: 1.92 },
        { key: `UNDER_${totalMapsLine.replace('.', '_')}`, label: `Menos de ${totalMapsLine} mapas`, odds: 1.84 }
      ]
    },
    {
      type: MarketType.FIRST_BLOOD,
      name: 'First Blood (Mapa 1)',
      description: 'Equipo que consigue la primera sangre del mapa inicial.',
      selections: [
        { key: 'HOME', label: `${homeTeam.shortName} First Blood`, odds: 1.86 },
        { key: 'AWAY', label: `${awayTeam.shortName} First Blood`, odds: 1.91 }
      ]
    },
    {
      type: MarketType.FIRST_TOWER,
      name: 'Primera Torre (Mapa 1)',
      description: 'Equipo que destruye la primera torreta.',
      selections: [
        { key: 'HOME', label: `${homeTeam.shortName} 1ª Torre`, odds: +(Math.max(1.25, homeOdds * 0.96)).toFixed(2) },
        { key: 'AWAY', label: `${awayTeam.shortName} 1ª Torre`, odds: +(Math.max(1.25, awayOdds * 0.96)).toFixed(2) }
      ]
    },
    {
      type: MarketType.FIRST_DRAGON,
      name: 'Primer Dragón (Mapa 1)',
      description: 'Equipo que asegura el primer dragón elemental.',
      selections: [
        { key: 'HOME', label: `${homeTeam.shortName} 1er Dragón`, odds: 1.83 },
        { key: 'AWAY', label: `${awayTeam.shortName} 1er Dragón`, odds: 1.94 }
      ]
    },
    {
      type: MarketType.FIRST_BARON,
      name: 'Primer Barón Nashor (Mapa 1)',
      description: 'Equipo que elimina al primer Barón Nashor.',
      selections: [
        { key: 'HOME', label: `${homeTeam.shortName} 1er Barón`, odds: +(Math.max(1.3, homeOdds * 0.94)).toFixed(2) },
        { key: 'AWAY', label: `${awayTeam.shortName} 1er Barón`, odds: +(Math.max(1.3, awayOdds * 0.94)).toFixed(2) }
      ]
    },
    {
      type: MarketType.MOST_KILLS,
      name: 'Mayor Número de Asesinatos',
      description: 'Equipo con más kills totales en el Mapa 1.',
      selections: [
        { key: 'HOME', label: `${homeTeam.shortName} más Kills`, odds: mapHomeOdds },
        { key: 'AWAY', label: `${awayTeam.shortName} más Kills`, odds: mapAwayOdds }
      ]
    },
    {
      type: MarketType.KILL_HANDICAP,
      name: 'Diferencia de Asesinatos (Hándicap ±4.5)',
      description: 'Diferencia neta de kills en el Mapa 1.',
      selections: [
        { key: 'HOME_MINUS_4_5', label: `${homeTeam.shortName} -4.5 Kills`, odds: +(homeOdds * 1.25).toFixed(2) },
        { key: 'AWAY_PLUS_4_5', label: `${awayTeam.shortName} +4.5 Kills`, odds: +(Math.max(1.35, awayOdds * 0.85)).toFixed(2) }
      ]
    },
    {
      type: MarketType.MATCH_DURATION,
      name: 'Duración de la Partida (Mapa 1)',
      description: 'Tiempo total de duración del mapa inicial (31.5 min).',
      selections: [
        { key: 'UNDER_31_5', label: 'Menos de 31.5 min', odds: 1.95 },
        { key: 'OVER_31_5', label: 'Más de 31.5 min', odds: 1.82 }
      ]
    }
  ];
}

export async function createMarketsForMatch(
  match: IMatchDocument,
  homeTeam: ITeamDocument,
  awayTeam: ITeamDocument,
  status: MarketStatus = MarketStatus.OPEN
): Promise<void> {
  const defs = buildAllTwelveLoLMarkets(homeTeam, awayTeam, match.bestOf);
  const closesAt = new Date(match.scheduledAt);

  for (const def of defs) {
    const existingMarket = await BettingMarket.findOne({ match: match._id, type: def.type });
    if (existingMarket) continue;

    const market = await BettingMarket.create({
      match: match._id,
      type: def.type,
      name: def.name,
      description: def.description,
      status,
      closesAt,
      isSimulated: match.isSimulated
    });

    const selectionStatus =
      status === MarketStatus.OPEN
        ? SelectionStatus.ACTIVE
        : status === MarketStatus.VOID
        ? SelectionStatus.VOID
        : SelectionStatus.SUSPENDED;

    await MarketSelection.insertMany(
      def.selections.map((s) => ({
        market: market._id,
        match: match._id,
        key: s.key,
        label: s.label,
        odds: s.odds,
        impliedProbability: +(1 / s.odds).toFixed(4),
        status: selectionStatus
      }))
    );
  }
}
