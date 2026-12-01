import React, { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, TrendingUp, Flame, Shield } from 'lucide-react';
import { AuthContext } from '../../context/AuthContext';
import axiosConfig from '../../utilities/axiosConfig';
import {
  Badge,
  Card,
  Grid,
  PageHeader,
  PageSubtitle,
  PageTitle,
  PrimaryButton,
  StatCard,
  StatLabel,
  StatValue
} from '../../components/EsportsUI/EsportsStyles';

export default function StatsPage() {
  const { isLogged } = useContext(AuthContext);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isLogged) {
      setLoading(false);
      return;
    }
    axiosConfig
      .get('/bets/stats/me')
      .then((r) => setStats(r.data))
      .finally(() => setLoading(false));
  }, [isLogged]);

  if (!isLogged) {
    return (
      <Card style={{ textAlign: 'center', padding: 40 }}>
        <h2>Inicia sesión para consultar tus estadísticas</h2>
        <p style={{ color: '#94a3b8', margin: '10px 0 20px' }}>
          Mide tu tasa de acierto, cuotas promedio, equipos favoritos y evolución histórica.
        </p>
        <Link to="/login">
          <PrimaryButton>Iniciar Sesión</PrimaryButton>
        </Link>
      </Card>
    );
  }

  if (loading || !stats) return <Card>Calculando analíticas...</Card>;

  const history: any[] = stats.performanceHistory || [];
  const maxAbs = Math.max(100, ...history.map((h) => Math.abs(h.cumulativeProfit || 0)));

  return (
    <div>
      <PageHeader>
        <div>
          <PageTitle>
            <BarChart3 size={26} /> Estadísticas y Rendimiento
          </PageTitle>
          <PageSubtitle>Analítica detallada de tus predicciones virtuales en League of Legends.</PageSubtitle>
        </div>
      </PageHeader>

      <Grid $cols="repeat(auto-fit, minmax(180px, 1fr))" style={{ marginBottom: 24 }}>
        <StatCard>
          <StatLabel>Tasa de Acierto</StatLabel>
          <StatValue $color="#00d4ff">{stats.winRate}%</StatValue>
          <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
            {stats.betsWon}G / {stats.betsLost}P / {stats.betsVoid}V
          </span>
        </StatCard>
        <StatCard>
          <StatLabel>Ganancias Acumuladas</StatLabel>
          <StatValue $color="#34d399">+{stats.totalWon.toLocaleString()}</StatValue>
        </StatCard>
        <StatCard>
          <StatLabel>Pérdidas Acumuladas</StatLabel>
          <StatValue $color="#fb7185">-{stats.totalLost.toLocaleString()}</StatValue>
        </StatCard>
        <StatCard>
          <StatLabel>Cuota Promedio</StatLabel>
          <StatValue $color="#a78bfa">{stats.averageOdds}x</StatValue>
        </StatCard>
        <StatCard>
          <StatLabel>Racha Actual / Mejor</StatLabel>
          <StatValue $color="#fbbf24">
            {stats.winStreak} / {stats.bestWinStreak}
          </StatValue>
        </StatCard>
      </Grid>

      <Grid $cols="repeat(auto-fit, minmax(320px, 1fr))">
        <Card>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <TrendingUp size={18} color="#00d4ff" /> Rendimiento Histórico (Últimos 20 boletos)
          </h3>
          {history.length === 0 ? (
            <p style={{ color: '#94a3b8', fontSize: '0.86rem' }}>
              Realiza y liquida tus primeras apuestas para visualizar tu curva de rendimiento.
            </p>
          ) : (
            <svg viewBox="0 0 420 170" style={{ width: '100%', height: 180 }}>
              <line x1="10" y1="85" x2="410" y2="85" stroke="rgba(148,163,184,0.28)" strokeDasharray="4" />
              <polyline
                fill="none"
                stroke="#00d4ff"
                strokeWidth="3"
                points={history
                  .map((h, i) => {
                    const x = 15 + (i / Math.max(1, history.length - 1)) * 390;
                    const y = 85 - (h.cumulativeProfit / maxAbs) * 65;
                    return `${x},${y}`;
                  })
                  .join(' ')}
              />
              {history.map((h, i) => {
                const x = 15 + (i / Math.max(1, history.length - 1)) * 390;
                const y = 85 - (h.cumulativeProfit / maxAbs) * 65;
                return (
                  <circle
                    key={i}
                    cx={x}
                    cy={y}
                    r="4"
                    fill={h.status === 'won' ? '#34d399' : h.status === 'lost' ? '#fb7185' : '#60a5fa'}
                  />
                );
              })}
            </svg>
          )}
        </Card>

        <Card>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <Shield size={18} color="#8b5cf6" /> Equipos Más Apostados
          </h3>
          {(stats.favoriteTeams || []).length === 0 ? (
            <p style={{ color: '#94a3b8', fontSize: '0.86rem' }}>
              Tus equipos favoritos aparecerán aquí conforme realices predicciones.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {stats.favoriteTeams.map((ft: any) => (
                <div
                  key={ft.name}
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
                  <strong>{ft.name}</strong>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <Badge $variant="blue">{ft.count} apuestas</Badge>
                    <Badge $variant="green">
                      <Flame size={12} /> {ft.wins} ganadas
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </Grid>
    </div>
  );
}
