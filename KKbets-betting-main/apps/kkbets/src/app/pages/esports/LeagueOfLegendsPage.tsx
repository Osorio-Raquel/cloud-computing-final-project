import React, { useEffect, useState } from 'react';
import { Gamepad2, Users, ChevronDown, ChevronUp, Shield } from 'lucide-react';
import { IGameDTO, ITeamDTO } from '@kkbets/api-interfaces';
import axiosConfig from '../../utilities/axiosConfig';
import {
  Badge,
  Card,
  Grid,
  PageHeader,
  PageSubtitle,
  PageTitle,
  SecondaryButton,
  Table,
  TableWrapper
} from '../../components/EsportsUI/EsportsStyles';

export default function LeagueOfLegendsPage() {
  const [games, setGames] = useState<IGameDTO[]>([]);
  const [teams, setTeams] = useState<ITeamDTO[]>([]);
  const [expandedTeam, setExpandedTeam] = useState<string | null>(null);
  const [leagueFilter, setLeagueFilter] = useState('ALL');

  useEffect(() => {
    Promise.all([
      axiosConfig.get<IGameDTO[]>('/esports/games'),
      axiosConfig.get<ITeamDTO[]>('/esports/teams')
    ]).then(([gRes, tRes]) => {
      setGames(gRes.data);
      setTeams(tRes.data);
      if (tRes.data[0]) setExpandedTeam(tRes.data[0]._id);
    });
  }, []);

  const filteredTeams = leagueFilter === 'ALL' ? teams : teams.filter((t) => t.league === leagueFilter);

  return (
    <div>
      <PageHeader>
        <div>
          <PageTitle>
            <Gamepad2 size={26} /> League of Legends & Equipos Pro
          </PageTitle>
          <PageSubtitle>
            Ecosistema principal en LoL con arquitectura multi-juego preparada para Valorant, CS2 y Dota 2.
          </PageSubtitle>
        </div>
      </PageHeader>

      {/* Multi-game architecture showcase */}
      <Grid $cols="repeat(auto-fit, minmax(210px, 1fr))" style={{ marginBottom: 24 }}>
        {games.map((g) => (
          <Card key={g._id} $glow={g.active} $padding="14px 16px">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <strong>{g.name}</strong>
              <Badge $variant={g.active ? 'cyan' : 'slate'}>{g.active ? 'ACTIVO' : 'PRÓXIMAMENTE'}</Badge>
            </div>
            <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>{g.description}</div>
          </Card>
        ))}
      </Grid>

      <div style={{ display: 'flex', gap: 8, marginBottom: 18, flexWrap: 'wrap' }}>
        {['ALL', 'LCK', 'LPL', 'LEC', 'LCS'].map((lg) => (
          <SecondaryButton key={lg} $size="sm" $active={leagueFilter === lg} onClick={() => setLeagueFilter(lg)}>
            {lg === 'ALL' ? 'Todas las Ligas' : lg}
          </SecondaryButton>
        ))}
      </div>

      <Grid $cols="repeat(auto-fit, minmax(360px, 1fr))">
        {filteredTeams.map((team) => {
          const isOpen = expandedTeam === team._id;
          return (
            <Card key={team._id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <img
                    src={team.logoUrl}
                    alt={team.name}
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 12,
                      border: `2px solid ${team.primaryColor || '#3b82f6'}`
                    }}
                  />
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <h3 style={{ fontSize: '1.1rem' }}>{team.name}</h3>
                      <Badge $variant="blue">{team.league}</Badge>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: 2 }}>
                      {team.country} · {team.region} {team.isSimulated && '· DEMO'}
                    </div>
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontFamily: 'JetBrains Mono', fontSize: '1.15rem', fontWeight: 700, color: '#34d399' }}>
                    {team.winRate}%
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                    {team.wins}V - {team.losses}D ({team.matchesPlayed} PJ)
                  </div>
                </div>
              </div>

              {team.description && (
                <p style={{ fontSize: '0.83rem', color: '#cbd5e1', margin: '12px 0' }}>{team.description}</p>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
                <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                  <span style={{ fontSize: '0.74rem', color: '#94a3b8', marginRight: 4 }}>Forma:</span>
                  {(team.recentForm || []).map((r, i) => (
                    <Badge key={i} $variant={r === 'W' ? 'green' : 'red'} style={{ padding: '2px 7px' }}>
                      {r}
                    </Badge>
                  ))}
                </div>

                <SecondaryButton
                  $size="sm"
                  onClick={() => setExpandedTeam(isOpen ? null : team._id)}
                >
                  <Users size={14} /> Roster ({team.players?.length || 0}){' '}
                  {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </SecondaryButton>
              </div>

              {isOpen && team.players && team.players.length > 0 && (
                <TableWrapper style={{ marginTop: 14 }}>
                  <Table>
                    <thead>
                      <tr>
                        <th>Rol</th>
                        <th>Jugador</th>
                        <th>KDA</th>
                        <th>CS/m</th>
                        <th>KP%</th>
                      </tr>
                    </thead>
                    <tbody>
                      {team.players.map((p) => (
                        <tr key={p._id}>
                          <td>
                            <Badge $variant="purple">{p.role}</Badge>
                          </td>
                          <td>
                            <strong>{p.ign}</strong>
                            <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                              {p.realName} ({p.country})
                            </div>
                          </td>
                          <td style={{ fontFamily: 'JetBrains Mono', color: '#00d4ff', fontWeight: 700 }}>{p.kda}</td>
                          <td style={{ fontFamily: 'JetBrains Mono' }}>{p.csPerMin}</td>
                          <td style={{ fontFamily: 'JetBrains Mono' }}>{p.killParticipation}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrapper>
              )}
            </Card>
          );
        })}
      </Grid>
    </div>
  );
}
