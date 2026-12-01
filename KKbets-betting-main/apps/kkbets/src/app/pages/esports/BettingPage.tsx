import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Ticket, Lock, Sparkles } from 'lucide-react';
import { IMatchDTO, MarketStatus, MarketType, MatchStatus } from '@kkbets/api-interfaces';

import axiosConfig from '../../utilities/axiosConfig';
import { BetSlipState, toggleBetSelection } from '../../store/betSlipSlice';
import {
  Badge,
  Card,
  Grid,
  OddsButton,
  PageHeader,
  PageSubtitle,
  PageTitle,
  SecondaryButton,
  TabBar
} from '../../components/EsportsUI/EsportsStyles';

const MARKET_FILTERS: { key: string; label: string }[] = [
  { key: MarketType.MATCH_WINNER, label: 'Ganador' },
  { key: MarketType.MAP_1_WINNER, label: 'Mapa 1' },
  { key: MarketType.EXACT_SCORE, label: 'Resultado Exacto' },
  { key: MarketType.TOTAL_MAPS, label: 'Total Mapas' },
  { key: MarketType.FIRST_BLOOD, label: 'First Blood' },
  { key: MarketType.FIRST_DRAGON, label: '1er Dragón' },
  { key: MarketType.FIRST_BARON, label: '1er Barón' },
  { key: MarketType.KILL_HANDICAP, label: 'Hándicap Kills' },
  { key: MarketType.MATCH_DURATION, label: 'Duración' }
];

export default function BettingPage() {
  const dispatch = useDispatch();
  const selectedIds = useSelector<{ betSlip: BetSlipState }, string[]>((s) =>
    s.betSlip.items.map((i) => i.selectionId)
  );
  const [matches, setMatches] = useState<IMatchDTO[]>([]);
  const [marketType, setMarketType] = useState<string>(MarketType.MATCH_WINNER);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axiosConfig
      .get<IMatchDTO[]>('/esports/matches')
      .then((r) => setMatches(r.data.filter((m) => m.status === MatchStatus.UPCOMING || m.status === MatchStatus.LIVE)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <PageHeader>
        <div>
          <PageTitle>
            <Ticket size={26} /> Centro de Apuestas Rápidas
          </PageTitle>
          <PageSubtitle>
            Combina selecciones de distintos partidos y mercados para crear boletos Single, Multiple o Accumulator.
          </PageSubtitle>
        </div>
        <Badge $variant="cyan">
          <Sparkles size={13} /> Cuotas calculadas en backend
        </Badge>
      </PageHeader>

      <TabBar>
        {MARKET_FILTERS.map((f) => (
          <SecondaryButton key={f.key} $size="sm" $active={marketType === f.key} onClick={() => setMarketType(f.key)}>
            {f.label}
          </SecondaryButton>
        ))}
      </TabBar>

      {loading ? (
        <Card>Cargando mercados abiertos...</Card>
      ) : matches.length === 0 ? (
        <Card>No hay partidos abiertos para apostar en este momento.</Card>
      ) : (
        <Grid $cols="repeat(auto-fit, minmax(340px, 1fr))">
          {matches.map((match) => {
            const market = match.markets?.find((mk) => mk.type === marketType);
            if (!market) return null;
            const isOpen = market.status === MarketStatus.OPEN;
            const matchTitle = `${match.teamHome?.shortName} vs ${match.teamAway?.shortName}`;

            return (
              <Card key={match._id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <Badge $variant="blue">{match.tournament?.league}</Badge>
                    <strong style={{ fontSize: '0.92rem' }}>{matchTitle}</strong>
                  </div>
                  <Badge $variant={match.status === MatchStatus.LIVE ? 'red' : 'cyan'}>
                    {match.status === MatchStatus.LIVE ? 'LIVE' : `BO${match.bestOf}`}
                  </Badge>
                </div>

                <div style={{ fontSize: '0.78rem', color: '#a78bfa', fontWeight: 600, marginBottom: 10 }}>
                  {market.name}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {market.selections.map((sel) => (
                    <OddsButton
                      key={sel._id}
                      $selected={selectedIds.includes(sel._id)}
                      disabled={!isOpen}
                      onClick={() =>
                        dispatch(
                          toggleBetSelection({
                            matchId: match._id,
                            matchTitle,
                            tournamentName: match.tournament?.name || 'LoL',
                            marketId: market._id,
                            marketType: market.type,
                            marketName: market.name,
                            selectionId: sel._id,
                            selectionKey: sel.key,
                            selectionLabel: sel.label,
                            odds: sel.odds
                          })
                        )
                      }
                    >
                      <span className="sel-label">{sel.label}</span>
                      <span className="sel-odds">{isOpen ? sel.odds.toFixed(2) : <Lock size={13} />}</span>
                    </OddsButton>
                  ))}
                </div>
              </Card>
            );
          })}
        </Grid>
      )}
    </div>
  );
}
