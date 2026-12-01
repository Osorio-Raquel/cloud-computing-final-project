import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { ArrowLeft, Lock, MessageSquare, Flame, Map, CheckCircle2 } from 'lucide-react';
import { IMatchDTO, MarketStatus, MatchStatus } from '@kkbets/api-interfaces';

import axiosConfig from '../../utilities/axiosConfig';
import { BetSlipState, toggleBetSelection } from '../../store/betSlipSlice';
import {
  Badge,
  Card,
  Grid,
  LiveDot,
  OddsButton,
  SecondaryButton,
  Table,
  TableWrapper
} from '../../components/EsportsUI/EsportsStyles';

export default function MatchDetailPage() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const selectedIds = useSelector<{ betSlip: BetSlipState }, string[]>((s) =>
    s.betSlip.items.map((i) => i.selectionId)
  );

  const [match, setMatch] = useState<IMatchDTO | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await axiosConfig.get<IMatchDTO>(`/esports/matches/${id}`);
        setMatch(res.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  if (loading) return <Card>Cargando partida y mercados...</Card>;
  if (!match) return <Card>Partida no encontrada.</Card>;

  const matchTitle = `${match.teamHome?.shortName} vs ${match.teamAway?.shortName}`;
  const matchOpenForBetting = match.status === MatchStatus.UPCOMING || match.status === MatchStatus.LIVE;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
        <Link to="/matches">
          <SecondaryButton $size="sm">
            <ArrowLeft size={15} /> Volver a partidas
          </SecondaryButton>
        </Link>
        <Link to={`/chat?room=match-${match._id}`}>
          <SecondaryButton $size="sm" $active>
            <MessageSquare size={15} /> Chat de esta partida
          </SecondaryButton>
        </Link>
      </div>

      {/* Match Header Banner */}
      <Card $glow style={{ marginBottom: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 18 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <Badge $variant="blue">{match.tournament?.league}</Badge>
            <span style={{ fontWeight: 600 }}>{match.tournament?.name}</span>
            <Badge $variant="purple">BO{match.bestOf}</Badge>
            {match.isSimulated && <Badge $variant="slate">DATOS SIMULADOS (DEMO)</Badge>}
          </div>
          {match.status === MatchStatus.LIVE ? (
            <Badge $variant="red">
              <LiveDot /> EN DIRECTO
            </Badge>
          ) : match.status === MatchStatus.FINISHED ? (
            <Badge $variant="green">FINALIZADA</Badge>
          ) : match.status === MatchStatus.CANCELLED ? (
            <Badge $variant="amber">CANCELADA</Badge>
          ) : (
            <Badge $variant="cyan">{new Date(match.scheduledAt).toLocaleString('es-ES')}</Badge>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <img src={match.teamHome?.logoUrl} alt={match.teamHome?.name} style={{ width: 58, height: 58, borderRadius: 14 }} />
            <div>
              <h2 style={{ fontSize: '1.35rem' }}>{match.teamHome?.name}</h2>
              <div style={{ color: '#94a3b8', fontSize: '0.84rem' }}>
                {match.teamHome?.region} · Win Rate {match.teamHome?.winRate}%
              </div>
            </div>
          </div>

          <div style={{ textAlign: 'center', padding: '10px 22px', borderRadius: 14, background: 'rgba(6,9,19,0.85)', border: '1px solid rgba(59,130,246,0.25)' }}>
            <div style={{ fontFamily: 'JetBrains Mono', fontSize: '2rem', fontWeight: 700 }}>
              {match.homeScore} : {match.awayScore}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#00d4ff' }}>Mejor de {match.bestOf}</div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 14, textAlign: 'right' }}>
            <div>
              <h2 style={{ fontSize: '1.35rem' }}>{match.teamAway?.name}</h2>
              <div style={{ color: '#94a3b8', fontSize: '0.84rem' }}>
                {match.teamAway?.region} · Win Rate {match.teamAway?.winRate}%
              </div>
            </div>
            <img src={match.teamAway?.logoUrl} alt={match.teamAway?.name} style={{ width: 58, height: 58, borderRadius: 14 }} />
          </div>
        </div>
      </Card>

      {/* Map-by-map breakdown when available */}
      {match.maps && match.maps.length > 0 && (
        <Card style={{ marginBottom: 22 }}>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <Map size={18} color="#00d4ff" /> Resultados por Mapa
          </h3>
          <TableWrapper>
            <Table>
              <thead>
                <tr>
                  <th>Mapa</th>
                  <th>Estado</th>
                  <th>Ganador</th>
                  <th>Kills</th>
                  <th>Duración</th>
                  <th>First Blood</th>
                  <th>1er Dragón</th>
                  <th>1er Barón</th>
                </tr>
              </thead>
              <tbody>
                {match.maps.map((mp) => (
                  <tr key={mp._id}>
                    <td>Mapa {mp.mapNumber}</td>
                    <td>
                      <Badge $variant={mp.status === 'live' ? 'red' : 'green'}>{mp.status}</Badge>
                    </td>
                    <td style={{ fontWeight: 700 }}>
                      {mp.winnerSide === 'home'
                        ? match.teamHome?.shortName
                        : mp.winnerSide === 'away'
                        ? match.teamAway?.shortName
                        : 'En juego'}
                    </td>
                    <td style={{ fontFamily: 'JetBrains Mono' }}>
                      {mp.homeKills} - {mp.awayKills}
                    </td>
                    <td>{mp.durationMinutes} min</td>
                    <td>{mp.firstBloodSide === 'home' ? match.teamHome?.shortName : mp.firstBloodSide === 'away' ? match.teamAway?.shortName : '-'}</td>
                    <td>{mp.firstDragonSide === 'home' ? match.teamHome?.shortName : mp.firstDragonSide === 'away' ? match.teamAway?.shortName : '-'}</td>
                    <td>{mp.firstBaronSide === 'home' ? match.teamHome?.shortName : mp.firstBaronSide === 'away' ? match.teamAway?.shortName : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrapper>
        </Card>
      )}

      {/* All 12 Betting Markets */}
      <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, fontSize: '1.25rem' }}>
        <Flame size={20} color="#8b5cf6" /> Mercados de Predicción ({match.markets?.length || 0})
      </h2>

      <Grid $cols="repeat(auto-fit, minmax(320px, 1fr))">
        {(match.markets || []).map((market) => {
          const isOpen = matchOpenForBetting && market.status === MarketStatus.OPEN;
          return (
            <Card key={market._id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 6 }}>
                <div>
                  <h3 style={{ fontSize: '0.98rem' }}>{market.name}</h3>
                  <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: 2 }}>{market.description}</div>
                </div>
                <Badge
                  $variant={
                    market.status === MarketStatus.OPEN
                      ? 'cyan'
                      : market.status === MarketStatus.SETTLED
                      ? 'green'
                      : market.status === MarketStatus.VOID
                      ? 'amber'
                      : 'slate'
                  }
                >
                  {market.status === MarketStatus.OPEN ? 'ABIERTO' : market.status.toUpperCase()}
                </Badge>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: market.selections.length > 2 ? 'repeat(2, 1fr)' : '1fr 1fr',
                  gap: 8,
                  marginTop: 12
                }}
              >
                {market.selections.map((sel) => {
                  const isSelected = selectedIds.includes(sel._id);
                  const isWinner = market.winningSelectionKey === sel.key;
                  return (
                    <OddsButton
                      key={sel._id}
                      $selected={isSelected || isWinner}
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
                      <span className="sel-label">
                        {isWinner && <CheckCircle2 size={13} style={{ verticalAlign: 'middle', marginRight: 4, color: '#34d399' }} />}
                        {sel.label}
                      </span>
                      <span className="sel-odds">{isOpen ? sel.odds.toFixed(2) : <Lock size={13} />}</span>
                    </OddsButton>
                  );
                })}
              </div>
            </Card>
          );
        })}
      </Grid>
    </div>
  );
}
