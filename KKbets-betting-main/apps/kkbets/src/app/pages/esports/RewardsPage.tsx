import React, { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Gift, Trophy, Flame, CheckCircle2, AlertCircle, Sparkles } from 'lucide-react';
import { IRewardDTO } from '@kkbets/api-interfaces';
import { AuthContext } from '../../context/AuthContext';
import axiosConfig from '../../utilities/axiosConfig';
import {
  Badge,
  Card,
  Grid,
  NoticeBanner,
  PageHeader,
  PageSubtitle,
  PageTitle,
  PrimaryButton
} from '../../components/EsportsUI/EsportsStyles';

export default function RewardsPage() {
  const { isLogged, userData, updateBalanceLocal, refreshUser } = useContext(AuthContext);
  const [rewards, setRewards] = useState<IRewardDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadRewards = async () => {
    if (!isLogged) {
      setLoading(false);
      return;
    }
    try {
      const res = await axiosConfig.get<IRewardDTO[]>('/rewards');
      setRewards(res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRewards();
  }, [isLogged]);

  const handleClaim = async (code: string) => {
    setClaiming(code);
    setFeedback(null);
    try {
      const res = await axiosConfig.post(`/rewards/${code}/claim`);
      if (typeof res.data.walletBalance === 'number') {
        updateBalanceLocal(res.data.walletBalance);
      } else {
        await refreshUser();
      }
      setFeedback({
        type: 'success',
        text: `¡${res.data.title} reclamado! +${res.data.pointsAwarded.toLocaleString()} KKB Points añadidos.`
      });
      await loadRewards();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.response?.data?.error || 'No se pudo reclamar.' });
    } finally {
      setClaiming(null);
    }
  };

  if (!isLogged) {
    return (
      <Card style={{ textAlign: 'center', padding: 40 }}>
        <h2>Inicia sesión para reclamar recompensas y bonos diarios</h2>
        <p style={{ color: '#94a3b8', margin: '10px 0 20px' }}>
          Completa misiones, desbloquea logros y gana puntos virtuales extra cada día.
        </p>
        <Link to="/login">
          <PrimaryButton>Iniciar Sesión</PrimaryButton>
        </Link>
      </Card>
    );
  }

  return (
    <div>
      <PageHeader>
        <div>
          <PageTitle>
            <Gift size={26} /> Recompensas, Misiones y Logros
          </PageTitle>
          <PageSubtitle>
            Racha diaria actual: <strong style={{ color: '#00d4ff' }}>{userData?.bonusStreak || 0} días</strong> · Protegido contra reclamos duplicados.
          </PageSubtitle>
        </div>
      </PageHeader>

      {feedback && (
        <NoticeBanner $variant={feedback.type}>
          {feedback.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{feedback.text}</span>
        </NoticeBanner>
      )}

      {loading ? (
        <Card>Cargando recompensas...</Card>
      ) : (
        <Grid $cols="repeat(auto-fit, minmax(300px, 1fr))">
          {rewards.map((r) => {
            const pct = Math.min(100, Math.round(((r.progress || 0) / Math.max(1, r.requirementTarget)) * 100));
            return (
              <Card key={r._id} $glow={Boolean(r.canClaim)}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <Badge $variant={r.type === 'daily_bonus' ? 'cyan' : r.type === 'mission' ? 'blue' : 'purple'}>
                    {r.type.replace('_', ' ')}
                  </Badge>
                  <span style={{ fontFamily: 'JetBrains Mono', fontWeight: 700, color: '#34d399' }}>
                    +{r.pointsReward.toLocaleString()} KKB
                  </span>
                </div>

                <h3 style={{ fontSize: '1.05rem', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                  {r.type === 'daily_bonus' ? (
                    <Sparkles size={17} color="#00d4ff" />
                  ) : r.type === 'streak' ? (
                    <Flame size={17} color="#f59e0b" />
                  ) : (
                    <Trophy size={17} color="#a78bfa" />
                  )}
                  {r.title}
                </h3>
                <p style={{ fontSize: '0.84rem', color: '#94a3b8', margin: '0 0 14px', minHeight: 38 }}>
                  {r.description}
                </p>

                <div style={{ marginBottom: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#94a3b8', marginBottom: 5 }}>
                    <span>Progreso</span>
                    <span>
                      {r.progress || 0} / {r.requirementTarget} ({pct}%)
                    </span>
                  </div>
                  <div style={{ height: 7, borderRadius: 999, background: '#0a0f1e', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${pct}%`,
                        height: '100%',
                        background: r.claimed ? '#10b981' : 'linear-gradient(90deg, #2563eb, #00d4ff)'
                      }}
                    />
                  </div>
                </div>

                <PrimaryButton
                  $full
                  disabled={!r.canClaim || claiming === r.code}
                  onClick={() => handleClaim(r.code)}
                >
                  {r.claimed
                    ? '✓ Reclamado'
                    : claiming === r.code
                    ? 'Procesando...'
                    : r.canClaim
                    ? `Reclamar +${r.pointsReward.toLocaleString()} KKB`
                    : 'En progreso'}
                </PrimaryButton>
              </Card>
            );
          })}
        </Grid>
      )}
    </div>
  );
}
