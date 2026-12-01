import React, { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { User, Save, CheckCircle2, AlertCircle } from 'lucide-react';
import { ITeamDTO } from '@kkbets/api-interfaces';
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
  Select
} from '../../components/EsportsUI/EsportsStyles';

const AVATAR_PRESETS = [
  'https://api.dicebear.com/7.x/avataaars/svg?seed=FakerMid',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=ChovyCarry',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=CapsSamurai',
  'https://api.dicebear.com/7.x/bottts-neutral/svg?seed=CyberBaron&backgroundColor=0f172a',
  'https://api.dicebear.com/7.x/bottts-neutral/svg?seed=RiftBot&backgroundColor=1e1b4b'
];

export default function ProfilePage() {
  const { isLogged, userData, setUserData } = useContext(AuthContext);
  const [teams, setTeams] = useState<ITeamDTO[]>([]);
  const [username, setUsername] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [bio, setBio] = useState('');
  const [showAvatar, setShowAvatar] = useState(true);
  const [favoriteTeamId, setFavoriteTeamId] = useState('');
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    axiosConfig.get<ITeamDTO[]>('/esports/teams').then((r) => setTeams(r.data));
  }, []);

  useEffect(() => {
    if (userData) {
      setUsername(userData.username || '');
      setAvatarUrl(userData.avatarUrl || '');
      setBio(userData.bio || '');
      setShowAvatar(userData.showAvatar !== false);
      setFavoriteTeamId(userData.preferences?.favoriteTeamId || '');
      setNotificationsEnabled(userData.preferences?.notificationsEnabled !== false);
    }
  }, [userData]);

  if (!isLogged || !userData) {
    return (
      <Card style={{ textAlign: 'center', padding: 40 }}>
        <h2>Inicia sesión para administrar tu perfil</h2>
        <p style={{ color: '#94a3b8', margin: '10px 0 20px' }}>Personaliza tu avatar, equipo favorito y preferencias.</p>
        <Link to="/login">
          <PrimaryButton>Iniciar Sesión</PrimaryButton>
        </Link>
      </Card>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    setErr('');
    try {
      const res = await axiosConfig.patch('/auth/profile', {
        username,
        avatarUrl,
        bio,
        showAvatar,
        preferences: {
          favoriteTeamId: favoriteTeamId || null,
          favoriteGameSlug: 'lol',
          notificationsEnabled
        }
      });
      setUserData(res.data);
      setMsg('Perfil actualizado correctamente.');
    } catch (error: any) {
      setErr(error?.response?.data?.error || 'Error al guardar perfil.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader>
        <div>
          <PageTitle>
            <User size={26} /> Mi Perfil de Invocador
          </PageTitle>
          <PageSubtitle>Administra tu identidad, avatar y preferencias competitivas.</PageSubtitle>
        </div>
        <Badge $variant={userData.admin ? 'amber' : 'cyan'}>Rol: {userData.role}</Badge>
      </PageHeader>

      {msg && (
        <NoticeBanner $variant="success">
          <CheckCircle2 size={16} /> <span>{msg}</span>
        </NoticeBanner>
      )}
      {err && (
        <NoticeBanner $variant="error">
          <AlertCircle size={16} /> <span>{err}</span>
        </NoticeBanner>
      )}

      <Grid $cols="repeat(auto-fit, minmax(320px, 1fr))">
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
            <img
              src={avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(username)}`}
              alt={username}
              style={{ width: 72, height: 72, borderRadius: '50%', border: '2px solid #00d4ff' }}
            />
            <div>
              <h2 style={{ fontSize: '1.25rem' }}>{userData.username}</h2>
              <div style={{ color: '#94a3b8', fontSize: '0.84rem' }}>{userData.email}</div>
              <div style={{ color: '#00d4ff', fontFamily: 'JetBrains Mono', fontWeight: 700, marginTop: 4 }}>
                {userData.points.toLocaleString()} KKB Points
              </div>
            </div>
          </div>

          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginBottom: 8 }}>Avatares rápidos</div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {AVATAR_PRESETS.map((url) => (
                <img
                  key={url}
                  src={url}
                  alt="preset"
                  onClick={() => setAvatarUrl(url)}
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: '50%',
                    cursor: 'pointer',
                    border: avatarUrl === url ? '2px solid #00d4ff' : '1px solid rgba(59,130,246,0.25)'
                  }}
                />
              ))}
            </div>
          </div>

          <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginBottom: 5 }}>
                Nombre de usuario
              </label>
              <Input value={username} onChange={(e) => setUsername(e.target.value)} minLength={2} maxLength={25} required />
            </div>

            <div>
              <label style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginBottom: 5 }}>
                URL de Avatar
              </label>
              <Input value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} placeholder="https://..." />
            </div>

            <div>
              <label style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginBottom: 5 }}>Biografía</label>
              <Input value={bio} onChange={(e) => setBio(e.target.value)} maxLength={240} placeholder="Tu estilo de juego..." />
            </div>

            <div>
              <label style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginBottom: 5 }}>
                Equipo favorito de League of Legends
              </label>
              <Select value={favoriteTeamId} onChange={(e) => setFavoriteTeamId(e.target.value)}>
                <option value="">Sin equipo favorito</option>
                {teams.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.name} ({t.league})
                  </option>
                ))}
              </Select>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.86rem', cursor: 'pointer' }}>
              <input type="checkbox" checked={showAvatar} onChange={(e) => setShowAvatar(e.target.checked)} />
              Mostrar mi avatar en el ranking y chat
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.86rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={notificationsEnabled}
                onChange={(e) => setNotificationsEnabled(e.target.checked)}
              />
              Activar notificaciones en tiempo real
            </label>

            <PrimaryButton type="submit" disabled={saving}>
              <Save size={16} /> {saving ? 'Guardando...' : 'Guardar Cambios'}
            </PrimaryButton>
          </form>
        </Card>
      </Grid>
    </div>
  );
}
