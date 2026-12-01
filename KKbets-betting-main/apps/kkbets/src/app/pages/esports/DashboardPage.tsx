import React, { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import styled from 'styled-components';
import {
  LayoutDashboard,
  Coins,
  Gift,
  Trophy,
  Flame,
  Swords,
  Crown,
  ClipboardList,
  ArrowRight,
  Sparkles,
  CheckCircle2
} from 'lucide-react';
import { IBetDTO, ILeaderboardEntryDTO, IMatchDTO, ITeamDTO, ITournamentDTO, MatchStatus } from '@kkbets/api-interfaces';

import { AuthContext } from '../../context/AuthContext';
import axiosConfig from '../../utilities/axiosConfig';
import MatchCard from '../../features/esports/MatchCard';
import {
  Badge,
  Card,
  Grid,
  LiveDot,
  NoticeBanner,
  PageHeader,
  PageSubtitle,
  PageTitle,
  PrimaryButton,
  StatCard,
  StatLabel,
  StatValue
} from '../../components/EsportsUI/EsportsStyles';

const HeroBanner = styled(Card)`
  background: linear-gradient(125deg, rgba(37, 99, 235, 0.25) 0%, rgba(19, 28, 49, 0.96) 52%, rgba(139, 92, 246, 0.22) 100%);
  border-color: rgba(0, 212, 255, 0.35);
  margin-bottom: 24px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
`;

export default function DashboardPage() {
  const { isLogged, userData, updateBalanceLocal, refreshUser } = useContext(AuthContext);

  const [matches, setMatches] = useState<IMatchDTO[]>([]);
  const [teams, setTeams] = useState<ITeamDTO[]>([]);
  const [tournaments, setTournaments] = useState<ITournamentDTO[]>([]);
  const [myBets, setMyBets] = useState<IBetDTO[]>([]);
  const [leaderboard, setLeaderboard] = useState<ILeaderboardEntryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [bonusMessage, setBonusMessage] = useState('');
  const [bonusLoading, setBonusLoading] = useState(false);

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [mRes, tRes, tourRes, lbRes] = await Promise.all([
          axiosConfig.get<IMatchDTO[]>('/esports/matches'),
          axiosConfig.get<ITeamDTO[]>('/esports/teams'),
          axiosConfig.get<ITournamentDTO[]>('/esports/tournaments'),
          axiosConfig.get('/leaderboard?period=global&limit=20')
        ]);
        setMatches(mRes.data);
        setTeams(tRes.data);
        setTournaments(tourRes.data);
        setLeaderboard(lbRes.data.entries || []);

        if (isLogged) {
          const bRes = await axiosConfig.get<IBetDTO[]>('/bets/my');
          setMyBets(bRes.data);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, [isLogged]);

  const claimDailyBonus = async () => {
    if (!isLogged) return;
    setBonusLoading(true);
    setBonusMessage('');
    try {
      const res = await axiosConfig.post('/rewards/DAILY_CHECKIN/claim');
      if (typeof res.data.walletBalance === 'number') {
        updateBalanceLocal(res.data.walletBalance);
      } else {
        await refreshUser();
      }
      setBonusMessage(`¡Bono diario reclamado! +${res.data.pointsAwarded} KKB Points añadidos.`);
    } catch (err: any) {
      setBonusMessage(err?.response?.data?.error || 'Bono diario ya reclamado hoy.');
    } finally {
      setBonusLoading(false);
    }
  };

  const liveMatches = matches.filter((m) => m.status === MatchStatus.LIVE);
  const upcomingMatches = matches.filter((m) => m.status === MatchStatus.UPCOMING);
  const finishedMatches = matches.filter((m) => m.status === MatchStatus.FINISHED);
  const activeBets = myBets.filter((b) => b.status === 'pending');
  const myRank = userData ? leaderboard.find((e) => e.userId === userData._id)?.rank : null;

  return (
    <div>
      <PageHeader>
        <div>
          <PageTitle>
            <LayoutDashboard size={26} /> Dashboard E-Sports
          </PageTitle>
          <PageSubtitle>
            Predicciones virtuales en League of Legends · LCK, LPL, LEC, LCS, MSI & Worlds
          </PageSubtitle>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Badge $variant="cyan">
            <Sparkles size={13} /> 100% Puntos Virtuales (KKB)
          </Badge>
          <Badge $variant="slate">Modo DEMO Activo</Badge>
        </div>
      </PageHeader>

      <HeroBanner $glow>
        <div style={{ maxWidth: 560 }}>
          <Badge $variant="purple" style={{ marginBottom: 10 }}>
            Temporada Competitiva 2026
          </Badge>
          <h2 style={{ fontSize: '1.55rem', marginBottom: 8 }}>
            Domina las predicciones de <span style={{ color: '#00d4ff' }}>League of Legends</span>
          </h2>
          <p style={{ margin: 0, color: '#cbd5e1', fontSize: '0.9rem', lineHeight: 1.55 }}>
            Analiza estadísticas de T1, Gen.G, BLG y G2, explora 12 mercados por partida y compite por el #1 del ranking global sin arriesgar dinero real.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {isLogged ? (
            <PrimaryButton onClick={claimDailyBonus} disabled={bonusLoading}>
              <Gift size={17} />
              {bonusLoading ? 'Reclamando...' : 'Reclamar Bono Diario (+500 KKB)'}
            </PrimaryButton>
          ) : (
            <Link to="/register">
              <PrimaryButton>
                <Coins size={17} /> Registrarse con 10,000 KKB
              </PrimaryButton>
            </Link>
          )}
        </div>
      </HeroBanner>

      {bonusMessage && (
        <NoticeBanner $variant={bonusMessage.includes('¡Bono') ? 'success' : 'info'}>
          <CheckCircle2 size={16} />
          <span>{bonusMessage}</span>
        </NoticeBanner>
      )}

      {/* KPI Cards */}
      <Grid $cols="repeat(auto-fit, minmax(190px, 1fr))" style={{ marginBottom: 26 }}>
        <StatCard>
          <StatLabel>Saldo Virtual</StatLabel>
          <StatValue $color="#00d4ff">
            {isLogged ? `${(userData?.points || 0).toLocaleString()} KKB` : '10,000 KKB*'}
          </StatValue>
          <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
            {isLogged ? `Racha bono: ${userData?.bonusStreak || 0} días` : 'Al crear cuenta gratuita'}
          </span>
        </StatCard>

        <StatCard>
          <StatLabel>Apuestas Activas</StatLabel>
          <StatValue $color="#a78bfa">{isLogged ? activeBets.length : 0}</StatValue>
          <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
            Historial total: {myBets.length} boletos
          </span>
        </StatCard>

        <StatCard>
          <StatLabel>Tu Posición Global</StatLabel>
          <StatValue $color="#fbbf24">{myRank ? `#${myRank}` : 'Top 25'}</StatValue>
          <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
            Win Rate: {userData?.stats?.winRate || 0}%
          </span>
        </StatCard>

        <StatCard>
          <StatLabel>Partidas en Directo</StatLabel>
          <StatValue $color="#fb7185">{liveMatches.length}</StatValue>
          <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
            {upcomingMatches.length} próximas disponibles
          </span>
        </StatCard>
      </Grid>

      {loading ? (
        <Card>Cargando arena competitiva...</Card>
      ) : (
        <>
          {/* Live Matches */}
          {liveMatches.length > 0 && (
            <section style={{ marginBottom: 28 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '1.2rem' }}>
                  <LiveDot /> Partidas en Directo
                </h2>
                <Link to="/matches" style={{ color: '#00d4ff', fontSize: '0.84rem', fontWeight: 600 }}>
                  Ver calendario <ArrowRight size={14} style={{ verticalAlign: 'middle' }} />
                </Link>
              </div>
              <Grid $cols="repeat(auto-fit, minmax(340px, 1fr))">
                {liveMatches.map((m) => (
                  <MatchCard key={m._id} match={m} />
                ))}
              </Grid>
            </section>
          )}

          {/* Upcoming Matches */}
          <section style={{ marginBottom: 28 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '1.2rem' }}>
                <Swords size={19} color="#3b82f6" /> Próximas Partidas LoL
              </h2>
              <Link to="/matches" style={{ color: '#00d4ff', fontSize: '0.84rem', fontWeight: 600 }}>
                Ver todas ({upcomingMatches.length}) <ArrowRight size={14} style={{ verticalAlign: 'middle' }} />
              </Link>
            </div>
            <Grid $cols="repeat(auto-fit, minmax(340px, 1fr))">
              {upcomingMatches.slice(0, 4).map((m) => (
                <MatchCard key={m._id} match={m} />
              ))}
            </Grid>
          </section>

          {/* Active & Recent Bets + Latest Results */}
          <Grid $cols="repeat(auto-fit, minmax(320px, 1fr))" style={{ marginBottom: 28 }}>
            <Card>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '1.05rem' }}>
                  <ClipboardList size={18} color="#8b5cf6" /> Mis Últimas Apuestas
                </h3>
                <Link to="/my-bets" style={{ color: '#00d4ff', fontSize: '0.8rem' }}>
                  Ver historial
                </Link>
              </div>
              {!isLogged ? (
                <p style={{ color: '#94a3b8', fontSize: '0.86rem' }}>
                  Inicia sesión para consultar tus apuestas activas y tu historial de ganancias.
                </p>
              ) : myBets.length === 0 ? (
                <p style={{ color: '#94a3b8', fontSize: '0.86rem' }}>
                  Aún no has realizado apuestas. Selecciona una cuota en cualquier partido para comenzar.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {myBets.slice(0, 4).map((b) => (
                    <div
                      key={b._id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 12px',
                        borderRadius: 10,
                        background: 'rgba(6,9,19,0.7)',
                        border: '1px solid rgba(59,130,246,0.16)'
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>
                          {b.selections?.[0]?.matchTitle || 'Ticket'} ({b.selectionsCount} sel.)
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                          Apuesta: {b.stake.toLocaleString()} KKB @ {b.totalOdds}x
                        </div>
                      </div>
                      <Badge
                        $variant={
                          b.status === 'won' ? 'green' : b.status === 'lost' ? 'red' : b.status === 'void' ? 'amber' : 'blue'
                        }
                      >
                        {b.status.toUpperCase()}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '1.05rem' }}>
                  <Flame size={18} color="#34d399" /> Últimos Resultados
                </h3>
                <Link to="/matches" style={{ color: '#00d4ff', fontSize: '0.8rem' }}>
                  Todos
                </Link>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {finishedMatches.slice(0, 4).map((m) => (
                  <Link
                    key={m._id}
                    to={`/matches/${m._id}`}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: 'rgba(6,9,19,0.7)',
                      border: '1px solid rgba(59,130,246,0.16)'
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>
                        {m.teamHome?.shortName} vs {m.teamAway?.shortName}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{m.tournament?.shortName}</div>
                    </div>
                    <Badge $variant="green">
                      {m.homeScore} - {m.awayScore}
                    </Badge>
                  </Link>
                ))}
              </div>
            </Card>
          </Grid>

          {/* Featured Teams & Tournaments */}
          <Grid $cols="repeat(auto-fit, minmax(320px, 1fr))">
            <Card>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '1.05rem' }}>
                  <Crown size={18} color="#fbbf24" /> Equipos Destacados LoL
                </h3>
                <Link to="/lol" style={{ color: '#00d4ff', fontSize: '0.8rem' }}>
                  Explorar rosters
                </Link>
              </div>
              <Grid $cols="repeat(2, 1fr)" $gap="10px">
                {teams.slice(0, 6).map((t) => (
                  <Link
                    key={t._id}
                    to="/lol"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: 10,
                      borderRadius: 10,
                      background: 'rgba(6,9,19,0.72)',
                      border: '1px solid rgba(59,130,246,0.16)'
                    }}
                  >
                    <img src={t.logoUrl} alt={t.name} style={{ width: 32, height: 32, borderRadius: 8 }} />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{t.shortName}</div>
                      <div style={{ fontSize: '0.73rem', color: '#34d399' }}>{t.winRate}% WR</div>
                    </div>
                  </Link>
                ))}
              </Grid>
            </Card>

            <Card>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '1.05rem' }}>
                  <Trophy size={18} color="#00d4ff" /> Torneos Importantes
                </h3>
                <Link to="/tournaments" style={{ color: '#00d4ff', fontSize: '0.8rem' }}>
                  Clasificaciones
                </Link>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {tournaments.slice(0, 4).map((tour) => (
                  <Link
                    key={tour._id}
                    to="/tournaments"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: 'rgba(6,9,19,0.72)',
                      border: '1px solid rgba(59,130,246,0.16)'
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>{tour.name}</div>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                        {tour.region} · {tour.phase}
                      </div>
                    </div>
                    <Badge $variant={tour.status === 'live' ? 'red' : 'blue'}>{tour.league}</Badge>
                  </Link>
                ))}
              </div>
            </Card>
          </Grid>
        </>
      )}
    </div>
  );
}
