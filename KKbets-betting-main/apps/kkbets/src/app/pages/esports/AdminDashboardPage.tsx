import React, { useContext, useEffect, useState } from 'react';
import {
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
  PlusCircle,
  Gavel,
  Ban,
  Sliders,
  Users,
  FileText,
  Trophy
} from 'lucide-react';
import {
  IAuditLogDTO,
  IMatchDTO,
  ITeamDTO,
  ITournamentDTO,
  MarketStatus,
  MatchStatus,
  RoleName
} from '@kkbets/api-interfaces';

import { AuthContext } from '../../context/AuthContext';
import axiosConfig from '../../utilities/axiosConfig';
import {
  Badge,
  Card,
  Grid,
  Input,
  NoticeBanner,
  PageHeader,
  PageSubtitle,
  PageTitle,
  PrimaryButton,
  SecondaryButton,
  Select,
  StatCard,
  StatLabel,
  StatValue,
  TabBar,
  Table,
  TableWrapper
} from '../../components/EsportsUI/EsportsStyles';

export default function AdminDashboardPage() {
  const { isLogged, userData } = useContext(AuthContext);
  const [tab, setTab] = useState<'matches' | 'markets' | 'teams' | 'users' | 'audit'>('matches');
  const [overview, setOverview] = useState<any>(null);
  const [matches, setMatches] = useState<IMatchDTO[]>([]);
  const [teams, setTeams] = useState<ITeamDTO[]>([]);
  const [tournaments, setTournaments] = useState<ITournamentDTO[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<IAuditLogDTO[]>([]);
  const [selectedMatchId, setSelectedMatchId] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Create Match form
  const [newMatch, setNewMatch] = useState({ tournament: '', teamHome: '', teamAway: '', bestOf: 3, scheduledAt: '' });
  // Settle Match form
  const [settleScores, setSettleScores] = useState<Record<string, { home: number; away: number }>>({});
  // Create Team form
  const [newTeam, setNewTeam] = useState({ name: '', shortName: '', region: 'Korea', country: 'South Korea', league: 'LCK' });
  // Create Tournament form
  const [newTour, setNewTour] = useState({ name: '', shortName: '', league: 'LCK', region: 'Korea', phase: 'Playoffs' });
  // Odds edit buffer
  const [oddsDraft, setOddsDraft] = useState<Record<string, string>>({});

  const loadAll = async () => {
    try {
      const [ov, m, t, tr, u, tx, al] = await Promise.all([
        axiosConfig.get('/admin/overview'),
        axiosConfig.get<IMatchDTO[]>('/esports/matches'),
        axiosConfig.get<ITeamDTO[]>('/esports/teams'),
        axiosConfig.get<ITournamentDTO[]>('/esports/tournaments'),
        axiosConfig.get('/admin/users'),
        axiosConfig.get('/admin/transactions'),
        axiosConfig.get<IAuditLogDTO[]>('/admin/audit-logs')
      ]);
      setOverview(ov.data);
      setMatches(m.data);
      setTeams(t.data);
      setTournaments(tr.data);
      setUsers(u.data);
      setTransactions(tx.data);
      setAuditLogs(al.data);

      if (!selectedMatchId && m.data[0]) setSelectedMatchId(m.data[0]._id);
      if (!newMatch.tournament && tr.data[0]) {
        setNewMatch((prev) => ({
          ...prev,
          tournament: tr.data[0]._id,
          teamHome: t.data[0]?._id || '',
          teamAway: t.data[1]?._id || ''
        }));
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.response?.data?.error || 'Error al cargar datos administrativos.' });
    }
  };

  useEffect(() => {
    if (isLogged && userData?.admin) {
      loadAll();
    }
  }, [isLogged, userData?.admin]);

  if (!isLogged || !userData?.admin) {
    return (
      <Card style={{ textAlign: 'center', padding: 40 }}>
        <ShieldAlert size={40} color="#ef4444" style={{ marginBottom: 10 }} />
        <h2>Acceso Denegado (403 Forbidden)</h2>
        <p style={{ color: '#94a3b8' }}>Esta área está protegida por control de roles (RBAC) solo para administradores.</p>
      </Card>
    );
  }

  const notify = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 6000);
  };

  const handleCreateMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await axiosConfig.post('/admin/matches', {
        ...newMatch,
        scheduledAt: newMatch.scheduledAt || new Date(Date.now() + 6 * 3600000).toISOString()
      });
      notify('success', 'Partida creada con sus 12 mercados LoL y sala de chat automáticamente.');
      await loadAll();
    } catch (err: any) {
      notify('error', err?.response?.data?.error || 'Error al crear partida.');
    }
  };

  const handleStatusChange = async (matchId: string, status: MatchStatus) => {
    try {
      await axiosConfig.patch(`/admin/matches/${matchId}/status`, { status });
      notify('success', `Estado actualizado a ${status.toUpperCase()}.`);
      await loadAll();
    } catch (err: any) {
      notify('error', err?.response?.data?.error || 'Error al cambiar estado.');
    }
  };

  const handleSettleMatch = async (matchId: string) => {
    const scores = settleScores[matchId] || { home: 2, away: 1 };
    try {
      const res = await axiosConfig.post(`/admin/matches/${matchId}/result`, {
        homeScore: scores.home,
        awayScore: scores.away
      });
      notify('success', `Resultado registrado (${scores.home}-${scores.away}) · Boletos liquidados: ${res.data.totalSettledBets}`);
      await loadAll();
    } catch (err: any) {
      notify('error', err?.response?.data?.error || 'Error al liquidar partida.');
    }
  };

  const handleVoidMatch = async (matchId: string) => {
    if (!window.confirm('¿Anular partida y devolver puntos a todos los apostadores?')) return;
    try {
      const res = await axiosConfig.post(`/admin/matches/${matchId}/void`);
      notify('success', `Partida cancelada y boletos devueltos: ${res.data.totalRefundedBets}`);
      await loadAll();
    } catch (err: any) {
      notify('error', err?.response?.data?.error || 'Error al anular partida.');
    }
  };

  const handleUpdateOdds = async (selectionId: string) => {
    const val = Number(oddsDraft[selectionId]);
    if (!val || val < 1.01) return notify('error', 'Cuota debe ser >= 1.01');
    try {
      await axiosConfig.patch(`/admin/selections/${selectionId}/odds`, { odds: val });
      notify('success', `Cuota actualizada a ${val.toFixed(2)}x.`);
      await loadAll();
    } catch (err: any) {
      notify('error', err?.response?.data?.error || 'Error al actualizar cuota.');
    }
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await axiosConfig.post('/admin/teams', newTeam);
      notify('success', `Equipo ${newTeam.name} creado.`);
      setNewTeam({ name: '', shortName: '', region: 'Korea', country: 'South Korea', league: 'LCK' });
      await loadAll();
    } catch (err: any) {
      notify('error', err?.response?.data?.error || 'Error al crear equipo.');
    }
  };

  const handleCreateTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await axiosConfig.post('/admin/tournaments', newTour);
      notify('success', `Torneo ${newTour.name} creado.`);
      setNewTour({ name: '', shortName: '', league: 'LCK', region: 'Korea', phase: 'Playoffs' });
      await loadAll();
    } catch (err: any) {
      notify('error', err?.response?.data?.error || 'Error al crear torneo.');
    }
  };

  const handleRoleChange = async (userId: string, role: RoleName) => {
    try {
      await axiosConfig.patch(`/admin/users/${userId}/role`, { role });
      notify('success', `Rol actualizado a ${role}.`);
      await loadAll();
    } catch (err: any) {
      notify('error', err?.response?.data?.error || 'Error al cambiar rol.');
    }
  };

  const handleToggleBan = async (userId: string, currentlyBanned: boolean) => {
    try {
      await axiosConfig.patch(`/admin/users/${userId}/ban`, {
        isBanned: !currentlyBanned,
        banReason: !currentlyBanned ? 'Suspensión administrativa' : ''
      });
      notify('success', !currentlyBanned ? 'Usuario bloqueado.' : 'Usuario desbloqueado.');
      await loadAll();
    } catch (err: any) {
      notify('error', err?.response?.data?.error || 'Error al cambiar bloqueo.');
    }
  };

  const handleGrantPoints = async (userId: string) => {
    const raw = window.prompt('Cantidad de KKB Points a añadir (o negativo para restar):', '1000');
    if (!raw) return;
    try {
      await axiosConfig.post(`/admin/users/${userId}/wallet-adjust`, {
        amount: Number(raw),
        description: 'Ajuste manual por administrador'
      });
      notify('success', 'Monedero actualizado correctamente.');
      await loadAll();
    } catch (err: any) {
      notify('error', err?.response?.data?.error || 'Error al ajustar monedero.');
    }
  };

  const activeMatch = matches.find((m) => m._id === selectedMatchId);

  return (
    <div>
      <PageHeader>
        <div>
          <PageTitle>
            <ShieldAlert size={26} color="#f59e0b" /> Panel de Administración RBAC
          </PageTitle>
          <PageSubtitle>Gestión de torneos, equipos, partidas, cuotas, liquidación automática y auditoría.</PageSubtitle>
        </div>
      </PageHeader>

      {feedback && (
        <NoticeBanner $variant={feedback.type}>
          {feedback.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{feedback.text}</span>
        </NoticeBanner>
      )}

      {overview && (
        <Grid $cols="repeat(auto-fit, minmax(160px, 1fr))" style={{ marginBottom: 22 }}>
          <StatCard>
            <StatLabel>Usuarios</StatLabel>
            <StatValue>{overview.totalUsers}</StatValue>
          </StatCard>
          <StatCard>
            <StatLabel>Partidas (Live)</StatLabel>
            <StatValue $color="#fb7185">
              {overview.totalMatches} ({overview.liveMatches})
            </StatValue>
          </StatCard>
          <StatCard>
            <StatLabel>Boletos (Pend.)</StatLabel>
            <StatValue $color="#a78bfa">
              {overview.totalBets} ({overview.pendingBets})
            </StatValue>
          </StatCard>
          <StatCard>
            <StatLabel>Volumen KKB</StatLabel>
            <StatValue $color="#00d4ff">{overview.totalVirtualVolume.toLocaleString()}</StatValue>
          </StatCard>
        </Grid>
      )}

      <TabBar>
        <SecondaryButton $active={tab === 'matches'} onClick={() => setTab('matches')}>
          <Gavel size={15} /> Partidas y Liquidación
        </SecondaryButton>
        <SecondaryButton $active={tab === 'markets'} onClick={() => setTab('markets')}>
          <Sliders size={15} /> Mercados y Cuotas
        </SecondaryButton>
        <SecondaryButton $active={tab === 'teams'} onClick={() => setTab('teams')}>
          <Trophy size={15} /> Equipos y Torneos
        </SecondaryButton>
        <SecondaryButton $active={tab === 'users'} onClick={() => setTab('users')}>
          <Users size={15} /> Usuarios y Roles
        </SecondaryButton>
        <SecondaryButton $active={tab === 'audit'} onClick={() => setTab('audit')}>
          <FileText size={15} /> Movimientos y Auditoría
        </SecondaryButton>
      </TabBar>

      {tab === 'matches' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <Card>
            <h3 style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
              <PlusCircle size={18} color="#00d4ff" /> Programar Nueva Partida (Genera 12 Mercados LoL)
            </h3>
            <form onSubmit={handleCreateMatch}>
              <Grid $cols="repeat(auto-fit, minmax(180px, 1fr))">
                <Select
                  value={newMatch.tournament}
                  onChange={(e) => setNewMatch({ ...newMatch, tournament: e.target.value })}
                  required
                >
                  {tournaments.map((tr) => (
                    <option key={tr._id} value={tr._id}>
                      {tr.name}
                    </option>
                  ))}
                </Select>
                <Select
                  value={newMatch.teamHome}
                  onChange={(e) => setNewMatch({ ...newMatch, teamHome: e.target.value })}
                  required
                >
                  {teams.map((t) => (
                    <option key={t._id} value={t._id}>
                      Local: {t.name}
                    </option>
                  ))}
                </Select>
                <Select
                  value={newMatch.teamAway}
                  onChange={(e) => setNewMatch({ ...newMatch, teamAway: e.target.value })}
                  required
                >
                  {teams.map((t) => (
                    <option key={t._id} value={t._id}>
                      Visitante: {t.name}
                    </option>
                  ))}
                </Select>
                <Select
                  value={newMatch.bestOf}
                  onChange={(e) => setNewMatch({ ...newMatch, bestOf: Number(e.target.value) })}
                >
                  <option value={1}>Best of 1</option>
                  <option value={3}>Best of 3</option>
                  <option value={5}>Best of 5</option>
                </Select>
                <Input
                  type="datetime-local"
                  value={newMatch.scheduledAt}
                  onChange={(e) => setNewMatch({ ...newMatch, scheduledAt: e.target.value })}
                />
                <PrimaryButton type="submit">Crear Partida</PrimaryButton>
              </Grid>
            </form>
          </Card>

          <Card>
            <h3 style={{ marginBottom: 14 }}>Gestionar Resultados y Liquidar Apuestas</h3>
            <TableWrapper>
              <Table>
                <thead>
                  <tr>
                    <th>Partida</th>
                    <th>Estado</th>
                    <th>Marcador Final</th>
                    <th>Acciones de Liquidación</th>
                  </tr>
                </thead>
                <tbody>
                  {matches.map((m) => {
                    const sc = settleScores[m._id] || { home: m.homeScore || 2, away: m.awayScore || 1 };
                    return (
                      <tr key={m._id}>
                        <td>
                          <strong>
                            {m.teamHome?.shortName} vs {m.teamAway?.shortName}
                          </strong>
                          <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                            {m.tournament?.shortName} · BO{m.bestOf}
                          </div>
                        </td>
                        <td>
                          <Badge
                            $variant={
                              m.status === MatchStatus.LIVE
                                ? 'red'
                                : m.status === MatchStatus.FINISHED
                                ? 'green'
                                : m.status === MatchStatus.CANCELLED
                                ? 'amber'
                                : 'blue'
                            }
                          >
                            {m.status}
                          </Badge>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6, alignItems: 'center', width: 130 }}>
                            <Input
                              type="number"
                              min={0}
                              max={5}
                              value={sc.home}
                              onChange={(e) =>
                                setSettleScores({ ...settleScores, [m._id]: { ...sc, home: Number(e.target.value) } })
                              }
                              style={{ padding: '6px 8px' }}
                            />
                            <span>-</span>
                            <Input
                              type="number"
                              min={0}
                              max={5}
                              value={sc.away}
                              onChange={(e) =>
                                setSettleScores({ ...settleScores, [m._id]: { ...sc, away: Number(e.target.value) } })
                              }
                              style={{ padding: '6px 8px' }}
                            />
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {m.status === MatchStatus.UPCOMING && (
                              <SecondaryButton $size="sm" onClick={() => handleStatusChange(m._id, MatchStatus.LIVE)}>
                                Poner LIVE
                              </SecondaryButton>
                            )}
                            {m.status !== MatchStatus.FINISHED && m.status !== MatchStatus.CANCELLED && (
                              <>
                                <PrimaryButton $size="sm" onClick={() => handleSettleMatch(m._id)}>
                                  Registrar y Liquidar
                                </PrimaryButton>
                                <SecondaryButton $size="sm" onClick={() => handleVoidMatch(m._id)}>
                                  Anular (Void)
                                </SecondaryButton>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            </TableWrapper>
          </Card>
        </div>
      )}

      {tab === 'markets' && (
        <Card>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 16, flexWrap: 'wrap' }}>
            <strong>Seleccionar Partida:</strong>
            <Select
              value={selectedMatchId}
              onChange={(e) => setSelectedMatchId(e.target.value)}
              style={{ maxWidth: 360 }}
            >
              {matches.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.teamHome?.shortName} vs {m.teamAway?.shortName} ({m.status})
                </option>
              ))}
            </Select>
          </div>

          {activeMatch && (
            <Grid $cols="repeat(auto-fit, minmax(320px, 1fr))">
              {(activeMatch.markets || []).map((mk) => (
                <Card key={mk._id} $padding="14px">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <strong style={{ fontSize: '0.9rem' }}>{mk.name}</strong>
                    <Select
                      value={mk.status}
                      style={{ width: 130, padding: '5px 8px', fontSize: '0.78rem' }}
                      onChange={async (e) => {
                        await axiosConfig.patch(`/admin/markets/${mk._id}/status`, { status: e.target.value });
                        notify('success', `Mercado ${mk.name} actualizado.`);
                        await loadAll();
                      }}
                    >
                      {Object.values(MarketStatus).map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </Select>
                  </div>

                  {mk.selections.map((sel) => (
                    <div key={sel._id} style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                      <span style={{ flex: 1, fontSize: '0.82rem' }}>{sel.label}</span>
                      <Input
                        type="number"
                        step="0.01"
                        min="1.01"
                        style={{ width: 85, padding: '6px 8px' }}
                        value={oddsDraft[sel._id] ?? String(sel.odds)}
                        onChange={(e) => setOddsDraft({ ...oddsDraft, [sel._id]: e.target.value })}
                      />
                      <SecondaryButton $size="sm" onClick={() => handleUpdateOdds(sel._id)}>
                        Guardar
                      </SecondaryButton>
                    </div>
                  ))}
                </Card>
              ))}
            </Grid>
          )}
        </Card>
      )}

      {tab === 'teams' && (
        <Grid $cols="repeat(auto-fit, minmax(320px, 1fr))">
          <Card>
            <h3 style={{ marginBottom: 14 }}>Nuevo Equipo E-Sports</h3>
            <form onSubmit={handleCreateTeam} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <Input
                required
                placeholder="Nombre (ej: Dplus KIA)"
                value={newTeam.name}
                onChange={(e) => setNewTeam({ ...newTeam, name: e.target.value })}
              />
              <Input
                required
                placeholder="Siglas (ej: DK)"
                value={newTeam.shortName}
                onChange={(e) => setNewTeam({ ...newTeam, shortName: e.target.value })}
              />
              <Input
                placeholder="País"
                value={newTeam.country}
                onChange={(e) => setNewTeam({ ...newTeam, country: e.target.value })}
              />
              <Select value={newTeam.league} onChange={(e) => setNewTeam({ ...newTeam, league: e.target.value })}>
                {['LCK', 'LPL', 'LEC', 'LCS', 'Worlds', 'MSI'].map((lg) => (
                  <option key={lg} value={lg}>
                    {lg}
                  </option>
                ))}
              </Select>
              <PrimaryButton type="submit">Crear Equipo</PrimaryButton>
            </form>
          </Card>

          <Card>
            <h3 style={{ marginBottom: 14 }}>Nuevo Torneo</h3>
            <form onSubmit={handleCreateTournament} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <Input
                required
                placeholder="Nombre (ej: LCK Summer Playoffs 2026)"
                value={newTour.name}
                onChange={(e) => setNewTour({ ...newTour, name: e.target.value })}
              />
              <Input
                required
                placeholder="Nombre corto"
                value={newTour.shortName}
                onChange={(e) => setNewTour({ ...newTour, shortName: e.target.value })}
              />
              <Select value={newTour.league} onChange={(e) => setNewTour({ ...newTour, league: e.target.value })}>
                {['LCK', 'LPL', 'LEC', 'LCS', 'MSI', 'Worlds', 'Other'].map((lg) => (
                  <option key={lg} value={lg}>
                    {lg}
                  </option>
                ))}
              </Select>
              <Input
                placeholder="Fase (ej: Semifinales)"
                value={newTour.phase}
                onChange={(e) => setNewTour({ ...newTour, phase: e.target.value })}
              />
              <PrimaryButton type="submit">Crear Torneo</PrimaryButton>
            </form>
          </Card>
        </Grid>
      )}

      {tab === 'users' && (
        <Card>
          <TableWrapper>
            <Table>
              <thead>
                <tr>
                  <th>Usuario</th>
                  <th>Saldo KKB</th>
                  <th>Rol</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u._id}>
                    <td>
                      <strong>{u.username}</strong>
                      <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>{u.email}</div>
                    </td>
                    <td style={{ fontFamily: 'JetBrains Mono', color: '#00d4ff', fontWeight: 700 }}>
                      {(u.points || 0).toLocaleString()}
                    </td>
                    <td>
                      <Select
                        value={u.roleName || RoleName.USER}
                        style={{ width: 145, padding: '5px 8px', fontSize: '0.8rem' }}
                        onChange={(e) => handleRoleChange(u._id, e.target.value as RoleName)}
                      >
                        {Object.values(RoleName).map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td>
                      <Badge $variant={u.isBanned ? 'red' : 'green'}>{u.isBanned ? 'BLOQUEADO' : 'ACTIVO'}</Badge>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <SecondaryButton $size="sm" onClick={() => handleGrantPoints(u._id)}>
                          Ajustar KKB
                        </SecondaryButton>
                        <SecondaryButton $size="sm" onClick={() => handleToggleBan(u._id, Boolean(u.isBanned))}>
                          <Ban size={13} /> {u.isBanned ? 'Desbloquear' : 'Bloquear'}
                        </SecondaryButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrapper>
        </Card>
      )}

      {tab === 'audit' && (
        <Grid $cols="1fr" $gap="18px">
          <Card>
            <h3 style={{ marginBottom: 12 }}>Logs de Auditoría del Sistema ({auditLogs.length})</h3>
            <TableWrapper>
              <Table>
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Actor</th>
                    <th>Acción</th>
                    <th>Entidad</th>
                    <th>ID Objetivo</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.slice(0, 30).map((log) => (
                    <tr key={log._id}>
                      <td style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                        {new Date(log.createdAt).toLocaleString('es-ES')}
                      </td>
                      <td>{log.actorUsername}</td>
                      <td>
                        <Badge $variant="purple">{log.action}</Badge>
                      </td>
                      <td>{log.targetType}</td>
                      <td style={{ fontFamily: 'JetBrains Mono', fontSize: '0.76rem' }}>{log.targetId || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </TableWrapper>
          </Card>

          <Card>
            <h3 style={{ marginBottom: 12 }}>Últimos Movimientos Globales del Monedero ({transactions.length})</h3>
            <TableWrapper>
              <Table>
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Usuario</th>
                    <th>Tipo</th>
                    <th>Monto</th>
                    <th>Descripción</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.slice(0, 25).map((tx: any) => (
                    <tr key={tx._id}>
                      <td style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                        {new Date(tx.createdAt).toLocaleString('es-ES')}
                      </td>
                      <td>{tx.user?.username || '-'}</td>
                      <td>
                        <Badge $variant={tx.amount >= 0 ? 'green' : 'blue'}>{tx.type}</Badge>
                      </td>
                      <td style={{ fontFamily: 'JetBrains Mono', color: tx.amount >= 0 ? '#34d399' : '#fb7185' }}>
                        {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} KKB
                      </td>
                      <td>{tx.description}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </TableWrapper>
          </Card>
        </Grid>
      )}
    </div>
  );
}
