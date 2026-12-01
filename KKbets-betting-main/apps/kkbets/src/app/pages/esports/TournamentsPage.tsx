import React, { useEffect, useState } from 'react';
import { Trophy, Calendar, Globe2 } from 'lucide-react';
import { ITournamentDTO } from '@kkbets/api-interfaces';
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

export default function TournamentsPage() {
  const [tournaments, setTournaments] = useState<ITournamentDTO[]>([]);
  const [selectedLeague, setSelectedLeague] = useState('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axiosConfig
      .get<ITournamentDTO[]>('/esports/tournaments')
      .then((r) => setTournaments(r.data))
      .finally(() => setLoading(false));
  }, []);

  const filtered =
    selectedLeague === 'ALL' ? tournaments : tournaments.filter((t) => t.league === selectedLeague);

  return (
    <div>
      <PageHeader>
        <div>
          <PageTitle>
            <Trophy size={26} /> Torneos y Ligas Oficiales
          </PageTitle>
          <PageSubtitle>
            Clasificaciones, fases y participantes de LCK, LPL, LEC, LCS, MSI y Worlds.
          </PageSubtitle>
        </div>
      </PageHeader>

      <TabBar>
        {['ALL', 'LCK', 'LPL', 'LEC', 'LCS', 'MSI', 'Worlds'].map((lg) => (
          <SecondaryButton key={lg} $active={selectedLeague === lg} onClick={() => setSelectedLeague(lg)}>
            {lg === 'ALL' ? 'Todos los Torneos' : lg}
          </SecondaryButton>
        ))}
      </TabBar>

      {loading ? (
        <Card>Cargando torneos...</Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {filtered.map((tour) => (
            <Card key={tour._id} $glow={tour.status === 'live'}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Badge $variant="blue">{tour.league}</Badge>
                    <Badge $variant={tour.status === 'live' ? 'red' : tour.status === 'finished' ? 'green' : 'cyan'}>
                      {tour.status.toUpperCase()}
                    </Badge>
                    {tour.isSimulated && <Badge $variant="slate">SIMULADO</Badge>}
                  </div>
                  <h2 style={{ marginTop: 8, fontSize: '1.3rem' }}>{tour.name}</h2>
                  <div style={{ color: '#94a3b8', fontSize: '0.84rem', marginTop: 4, display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                    <span>
                      <Globe2 size={14} style={{ verticalAlign: 'middle' }} /> {tour.region}
                    </span>
                    <span>Fase: {tour.phase}</span>
                    <span>
                      <Calendar size={14} style={{ verticalAlign: 'middle' }} />{' '}
                      {new Date(tour.startDate).toLocaleDateString('es-ES')} –{' '}
                      {new Date(tour.endDate).toLocaleDateString('es-ES')}
                    </span>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.72rem', color: '#94a3b8', textTransform: 'uppercase' }}>Pool Virtual</div>
                  <div style={{ fontFamily: 'JetBrains Mono', color: '#00d4ff', fontWeight: 700 }}>{tour.prizePool}</div>
                </div>
              </div>

              {tour.standings && tour.standings.length > 0 && (
                <TableWrapper>
                  <Table>
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Equipo</th>
                        <th>PJ</th>
                        <th>V</th>
                        <th>D</th>
                        <th>Dif. Mapas</th>
                        <th>Puntos</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tour.standings.map((st, idx) => {
                        const teamObj = typeof st.team === 'object' ? st.team : null;
                        return (
                          <tr key={idx}>
                            <td style={{ fontWeight: 700, color: idx < 2 ? '#00d4ff' : '#94a3b8' }}>#{idx + 1}</td>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                {teamObj?.logoUrl && (
                                  <img src={teamObj.logoUrl} alt={teamObj.name} style={{ width: 26, height: 26, borderRadius: 6 }} />
                                )}
                                <strong>{teamObj?.name || 'Equipo'}</strong>
                                <Badge $variant="slate">{teamObj?.shortName}</Badge>
                              </div>
                            </td>
                            <td>{st.played}</td>
                            <td style={{ color: '#34d399', fontWeight: 600 }}>{st.wins}</td>
                            <td style={{ color: '#fb7185' }}>{st.losses}</td>
                            <td style={{ fontFamily: 'JetBrains Mono' }}>{st.mapDiff >= 0 ? `+${st.mapDiff}` : st.mapDiff}</td>
                            <td style={{ fontFamily: 'JetBrains Mono', fontWeight: 700, color: '#00d4ff' }}>{st.points}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </Table>
                </TableWrapper>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
