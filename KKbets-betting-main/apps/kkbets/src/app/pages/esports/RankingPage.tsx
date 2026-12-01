import React, { useEffect, useState } from 'react';
import { Crown, Flame, Medal } from 'lucide-react';
import { ILeaderboardEntryDTO, LeaderboardPeriod } from '@kkbets/api-interfaces';
import axiosConfig from '../../utilities/axiosConfig';
import {
  Badge,
  Card,
  Grid,
  PageHeader,
  PageSubtitle,
  PageTitle,
  SecondaryButton,
  TabBar,
  Table,
  TableWrapper
} from '../../components/EsportsUI/EsportsStyles';

export default function RankingPage() {
  const [period, setPeriod] = useState<LeaderboardPeriod>(LeaderboardPeriod.GLOBAL);
  const [entries, setEntries] = useState<ILeaderboardEntryDTO[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    axiosConfig
      .get(`/leaderboard?period=${period}&limit=25`)
      .then((r) => setEntries(r.data.entries || []))
      .finally(() => setLoading(false));
  }, [period]);

  const top3 = entries.slice(0, 3);

  return (
    <div>
      <PageHeader>
        <div>
          <PageTitle>
            <Crown size={26} /> Ranking Competitivo KKbets
          </PageTitle>
          <PageSubtitle>Compite con los mejores pronosticadores en clasificaciones globales, semanales, mensuales y de temporada.</PageSubtitle>
        </div>
      </PageHeader>

      <TabBar>
        {[
          { k: LeaderboardPeriod.GLOBAL, l: 'Global' },
          { k: LeaderboardPeriod.WEEKLY, l: 'Semanal' },
          { k: LeaderboardPeriod.MONTHLY, l: 'Mensual' },
          { k: LeaderboardPeriod.SEASON, l: 'Temporada 2026' }
        ].map((t) => (
          <SecondaryButton key={t.k} $active={period === t.k} onClick={() => setPeriod(t.k)}>
            {t.l}
          </SecondaryButton>
        ))}
      </TabBar>

      {loading ? (
        <Card>Cargando clasificación...</Card>
      ) : (
        <>
          {top3.length > 0 && (
            <Grid $cols="repeat(auto-fit, minmax(220px, 1fr))" style={{ marginBottom: 22 }}>
              {top3.map((e, idx) => (
                <Card key={e.userId} $glow={idx === 0} style={{ textAlign: 'center' }}>
                  <Badge $variant={idx === 0 ? 'amber' : idx === 1 ? 'cyan' : 'purple'} style={{ marginBottom: 10 }}>
                    <Medal size={13} /> Puesto #{e.rank}
                  </Badge>
                  <div style={{ margin: '6px 0' }}>
                    <img
                      src={
                        e.avatarUrl ||
                        `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(e.username)}`
                      }
                      alt={e.username}
                      style={{
                        width: 56,
                        height: 56,
                        borderRadius: '50%',
                        border: `2px solid ${idx === 0 ? '#fbbf24' : '#00d4ff'}`
                      }}
                    />
                  </div>
                  <h3 style={{ fontSize: '1.05rem', marginBottom: 4 }}>{e.username}</h3>
                  <div style={{ fontFamily: 'JetBrains Mono', fontSize: '1.2rem', fontWeight: 700, color: '#00d4ff' }}>
                    {e.points.toLocaleString()} KKB
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: 6 }}>
                    {e.betsWon} aciertos · {e.winRate}% WR · Racha {e.winStreak}
                  </div>
                </Card>
              ))}
            </Grid>
          )}

          <Card>
            <TableWrapper>
              <Table>
                <thead>
                  <tr>
                    <th>Posición</th>
                    <th>Jugador</th>
                    <th>Puntos KKB</th>
                    <th>Aciertos</th>
                    <th>% Aciertos</th>
                    <th>Racha</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((e) => (
                    <tr key={e.userId}>
                      <td style={{ fontFamily: 'JetBrains Mono', fontWeight: 700, color: e.rank <= 3 ? '#fbbf24' : '#94a3b8' }}>
                        #{e.rank}
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <img
                            src={
                              e.avatarUrl ||
                              `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(e.username)}`
                            }
                            alt={e.username}
                            style={{ width: 30, height: 30, borderRadius: '50%' }}
                          />
                          <strong>{e.username}</strong>
                        </div>
                      </td>
                      <td style={{ fontFamily: 'JetBrains Mono', fontWeight: 700, color: '#00d4ff' }}>
                        {e.points.toLocaleString()} KKB
                      </td>
                      <td>
                        {e.betsWon} / {e.betsTotal}
                      </td>
                      <td>
                        <Badge $variant={e.winRate >= 55 ? 'green' : 'blue'}>{e.winRate}%</Badge>
                      </td>
                      <td>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#fbbf24', fontWeight: 600 }}>
                          <Flame size={14} /> {e.winStreak}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </TableWrapper>
          </Card>
        </>
      )}
    </div>
  );
}
