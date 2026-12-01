import React, { useContext, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, UserPlus, KeyRound, ShieldCheck, AlertCircle, CheckCircle2 } from 'lucide-react';
import { AuthContext } from '../../context/AuthContext';
import axiosConfig, { getApiBaseUrl } from '../../utilities/axiosConfig';
import {
  Badge,
  Card,
  Input,
  NoticeBanner,
  PrimaryButton,
  SecondaryButton
} from '../../components/EsportsUI/EsportsStyles';

export function LoginPage() {
  const { loginWithCredentials } = useContext(AuthContext);
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    axiosConfig
      .get('/auth/google-status')
      .then((r) => setGoogleEnabled(Boolean(r.data.enabled)))
      .catch(() => setGoogleEnabled(false));
  }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await loginWithCredentials(identifier, password);
      navigate('/');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Credenciales inválidas.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 440, margin: '24px auto' }}>
      <Card $glow>
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <Badge $variant="cyan" style={{ marginBottom: 8 }}>
            KKbets E-Sports Auth
          </Badge>
          <h1 style={{ fontSize: '1.5rem' }}>Iniciar Sesión</h1>
          <p style={{ color: '#94a3b8', fontSize: '0.86rem', marginTop: 4 }}>
            Accede a tu monedero virtual KKB y tus predicciones de LoL.
          </p>
        </div>

        {error && (
          <NoticeBanner $variant="error">
            <AlertCircle size={16} /> <span>{error}</span>
          </NoticeBanner>
        )}

        <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginBottom: 5 }}>
              Correo electrónico o Usuario
            </label>
            <Input
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="jugador@ejemplo.com"
            />
          </div>
          <div>
            <label style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginBottom: 5 }}>
              Contraseña
            </label>
            <Input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          <PrimaryButton $full type="submit" disabled={loading}>
            <LogIn size={17} /> {loading ? 'Verificando...' : 'Entrar a la Arena'}
          </PrimaryButton>
        </form>

        {googleEnabled && (
          <div style={{ marginTop: 14 }}>
            <SecondaryButton
              style={{ width: '100%' }}
              onClick={() => window.open(`${getApiBaseUrl()}/api/google`, '_self')}
            >
              Continuar con Google OAuth
            </SecondaryButton>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 18, fontSize: '0.82rem', color: '#94a3b8' }}>
          <Link to="/forgot-password" style={{ color: '#00d4ff' }}>
            ¿Olvidaste tu contraseña?
          </Link>
          <Link to="/register" style={{ color: '#a78bfa', fontWeight: 600 }}>
            Crear cuenta gratis
          </Link>
        </div>
      </Card>
    </div>
  );
}

export function RegisterPage() {
  const { registerAccount } = useContext(AuthContext);
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await registerAccount(username, email, password);
      navigate('/');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Error al registrar cuenta.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 440, margin: '24px auto' }}>
      <Card $glow>
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <Badge $variant="green" style={{ marginBottom: 8 }}>
            Bono de Bienvenida: +10,000 KKB Points
          </Badge>
          <h1 style={{ fontSize: '1.5rem' }}>Crear Cuenta</h1>
          <p style={{ color: '#94a3b8', fontSize: '0.86rem', marginTop: 4 }}>
            100% gratuito · Moneda virtual sin valor monetario.
          </p>
        </div>

        {error && (
          <NoticeBanner $variant="error">
            <AlertCircle size={16} /> <span>{error}</span>
          </NoticeBanner>
        )}

        <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginBottom: 5 }}>
              Nombre de Invocador (Usuario)
            </label>
            <Input
              required
              minLength={2}
              maxLength={25}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Ej: MidDiffPro"
            />
          </div>
          <div>
            <label style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginBottom: 5 }}>
              Correo electrónico
            </label>
            <Input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="jugador@ejemplo.com"
            />
          </div>
          <div>
            <label style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginBottom: 5 }}>
              Contraseña (mín. 6 caracteres)
            </label>
            <Input
              required
              minLength={6}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          <PrimaryButton $full type="submit" disabled={loading}>
            <UserPlus size={17} /> {loading ? 'Creando cuenta...' : 'Registrarme y Recibir 10,000 KKB'}
          </PrimaryButton>
        </form>

        <div style={{ textAlign: 'center', marginTop: 18, fontSize: '0.82rem', color: '#94a3b8' }}>
          ¿Ya tienes cuenta?{' '}
          <Link to="/login" style={{ color: '#00d4ff', fontWeight: 600 }}>
            Inicia sesión
          </Link>
        </div>
      </Card>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const requestToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const res = await axiosConfig.post('/auth/forgot-password', { email });
      setMsg(res.data.message);
      if (res.data.demoResetToken) {
        setToken(res.data.demoResetToken);
      }
      setStep('reset');
    } catch (e: any) {
      setErr(e?.response?.data?.error || 'Error al solicitar recuperación.');
    }
  };

  const resetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const res = await axiosConfig.post('/auth/reset-password', { token, newPassword });
      setMsg(res.data.message);
    } catch (e: any) {
      setErr(e?.response?.data?.error || 'Token inválido o expirado.');
    }
  };

  return (
    <div style={{ maxWidth: 440, margin: '24px auto' }}>
      <Card>
        <h1 style={{ fontSize: '1.4rem', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
          <KeyRound size={20} color="#00d4ff" /> Recuperar Contraseña
        </h1>

        {err && (
          <NoticeBanner $variant="error">
            <AlertCircle size={16} /> <span>{err}</span>
          </NoticeBanner>
        )}
        {msg && (
          <NoticeBanner $variant="success">
            <CheckCircle2 size={16} /> <span>{msg}</span>
          </NoticeBanner>
        )}

        {step === 'request' ? (
          <form onSubmit={requestToken} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Tu correo registrado"
            />
            <PrimaryButton $full type="submit">
              Generar Token de Recuperación
            </PrimaryButton>
          </form>
        ) : (
          <form onSubmit={resetPassword} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Input required value={token} onChange={(e) => setToken(e.target.value)} placeholder="Token de recuperación" />
            <Input
              required
              minLength={6}
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Nueva contraseña (mín. 6 caracteres)"
            />
            <PrimaryButton $full type="submit">
              <ShieldCheck size={16} /> Actualizar Contraseña
            </PrimaryButton>
          </form>
        )}

        <div style={{ marginTop: 16, textAlign: 'center', fontSize: '0.82rem' }}>
          <Link to="/login" style={{ color: '#00d4ff' }}>
            Volver al inicio de sesión
          </Link>
        </div>
      </Card>
    </div>
  );
}
