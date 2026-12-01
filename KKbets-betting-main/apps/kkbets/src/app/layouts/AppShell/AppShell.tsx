import React, { useContext, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import styled from 'styled-components';
import {
  LayoutDashboard,
  Swords,
  Trophy,
  Gamepad2,
  Ticket,
  ClipboardList,
  BarChart3,
  Crown,
  Gift,
  MessageSquare,
  User,
  ShieldAlert,
  Bell,
  Coins,
  LogOut,
  Menu,
  X,
  CheckCheck
} from 'lucide-react';

import { AuthContext } from '../../context/AuthContext';
import { BetSlipState } from '../../store/betSlipSlice';
import BetSlipPanel from '../../features/betSlip/BetSlipPanel';
import { Badge, PrimaryButton, SecondaryButton } from '../../components/EsportsUI/EsportsStyles';

const Shell = styled.div`
  min-height: 100vh;
  display: flex;
  flex-direction: column;
`;

const TopBar = styled.header`
  position: sticky;
  top: 0;
  z-index: 40;
  height: 66px;
  padding: 0 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: rgba(6, 9, 19, 0.92);
  backdrop-filter: blur(14px);
  border-bottom: 1px solid rgba(59, 130, 246, 0.2);
`;

const Brand = styled(Link)`
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: 'Space Grotesk', sans-serif;
  font-weight: 700;
  font-size: 1.2rem;
  color: #ffffff;

  .logo-mark {
    width: 36px;
    height: 36px;
    border-radius: 10px;
    background: linear-gradient(135deg, #2563eb 0%, #00d4ff 50%, #8b5cf6 100%);
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 800;
    color: #060913;
    box-shadow: 0 0 18px rgba(0, 212, 255, 0.35);
  }

  .tag {
    font-size: 0.68rem;
    padding: 2px 7px;
    border-radius: 6px;
    background: rgba(0, 212, 255, 0.14);
    color: #00d4ff;
    border: 1px solid rgba(0, 212, 255, 0.35);
    letter-spacing: 0.08em;
  }
`;

const BodyLayout = styled.div`
  flex: 1;
  display: grid;
  grid-template-columns: 235px minmax(0, 1fr) 330px;

  @media (max-width: 1220px) {
    grid-template-columns: 220px minmax(0, 1fr);
  }

  @media (max-width: 900px) {
    grid-template-columns: 1fr;
  }
`;

const Sidebar = styled.aside<{ $openMobile: boolean }>`
  background: rgba(10, 15, 30, 0.95);
  border-right: 1px solid rgba(59, 130, 246, 0.16);
  padding: 16px 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  position: sticky;
  top: 66px;
  height: calc(100vh - 66px);
  overflow-y: auto;

  @media (max-width: 900px) {
    position: fixed;
    left: 0;
    top: 66px;
    bottom: 0;
    width: 250px;
    z-index: 50;
    transform: translateX(${(p) => (p.$openMobile ? '0' : '-100%')});
    transition: transform 0.22s ease;
  }
`;

const SideLink = styled(NavLink)`
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 10px 13px;
  border-radius: 10px;
  font-size: 0.88rem;
  font-weight: 600;
  color: #94a3b8;
  transition: all 0.18s ease;
  border: 1px solid transparent;

  &:hover {
    color: #f8fafc;
    background: rgba(37, 99, 235, 0.12);
  }

  &.active {
    color: #ffffff;
    background: linear-gradient(90deg, rgba(37, 99, 235, 0.28), rgba(139, 92, 246, 0.16));
    border-color: rgba(0, 212, 255, 0.35);

    svg {
      color: #00d4ff;
    }
  }
`;

const MainContent = styled.main`
  padding: 24px;
  min-width: 0;

  @media (max-width: 640px) {
    padding: 16px 14px 80px;
  }
`;

const RightDesktopSlip = styled.aside`
  position: sticky;
  top: 66px;
  height: calc(100vh - 66px);

  @media (max-width: 1220px) {
    display: none;
  }
`;

const WalletChip = styled(Link)`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 13px;
  border-radius: 10px;
  background: linear-gradient(135deg, rgba(37, 99, 235, 0.22), rgba(0, 212, 255, 0.12));
  border: 1px solid rgba(0, 212, 255, 0.35);
  font-family: 'JetBrains Mono', monospace;
  font-weight: 700;
  font-size: 0.88rem;
  color: #00d4ff;
`;

const NotifPopover = styled.div`
  position: absolute;
  right: 0;
  top: 48px;
  width: 340px;
  max-height: 420px;
  overflow-y: auto;
  background: #0d1528;
  border: 1px solid rgba(59, 130, 246, 0.35);
  border-radius: 14px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.65);
  z-index: 60;
`;

const MobileSlipFab = styled.button`
  display: none;
  @media (max-width: 1220px) {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    position: fixed;
    right: 18px;
    bottom: 18px;
    z-index: 45;
    padding: 12px 18px;
    border-radius: 999px;
    border: 1px solid #00d4ff;
    background: linear-gradient(135deg, #2563eb, #7c3aed);
    color: #fff;
    font-weight: 700;
    box-shadow: 0 10px 28px rgba(37, 99, 235, 0.5);
    cursor: pointer;
  }
`;

const MobileSlipDrawer = styled.div`
  position: fixed;
  inset: 0;
  z-index: 70;
  background: rgba(0, 0, 0, 0.72);
  display: flex;
  justify-content: flex-end;

  > div {
    width: 360px;
    max-width: 92vw;
    height: 100%;
  }
`;

const MobileMenuBtn = styled.button`
  display: none;
  @media (max-width: 900px) {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: rgba(15, 23, 42, 0.9);
    border: 1px solid rgba(59, 130, 246, 0.25);
    color: #f8fafc;
    border-radius: 8px;
    padding: 7px;
    cursor: pointer;
  }
`;

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { isLogged, userData, notifications, unreadCount, markNotificationRead, markAllNotificationsRead, logout } =
    useContext(AuthContext);
  const betSlipCount = useSelector<{ betSlip: BetSlipState }, number>((s) => s.betSlip.items.length);
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSlipOpen, setMobileSlipOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const navItems = [
    { to: '/', label: 'Dashboard', icon: <LayoutDashboard size={18} />, end: true },
    { to: '/matches', label: 'Partidos', icon: <Swords size={18} /> },
    { to: '/tournaments', label: 'Torneos', icon: <Trophy size={18} /> },
    { to: '/lol', label: 'League of Legends', icon: <Gamepad2 size={18} /> },
    { to: '/betting', label: 'Apuestas', icon: <Ticket size={18} /> },
    { to: '/my-bets', label: 'Mis Apuestas', icon: <ClipboardList size={18} /> },
    { to: '/stats', label: 'Estadísticas', icon: <BarChart3 size={18} /> },
    { to: '/ranking', label: 'Ranking', icon: <Crown size={18} /> },
    { to: '/rewards', label: 'Recompensas', icon: <Gift size={18} /> },
    { to: '/chat', label: 'Chat en Vivo', icon: <MessageSquare size={18} /> },
    { to: '/profile', label: 'Perfil', icon: <User size={18} /> }
  ];

  return (
    <Shell>
      <TopBar>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <MobileMenuBtn onClick={() => setMobileMenuOpen((v) => !v)} aria-label="Menú">
            {mobileMenuOpen ? <X size={19} /> : <Menu size={19} />}
          </MobileMenuBtn>
          <Brand to="/">
            <span className="logo-mark">KK</span>
            <span>KKbets</span>
            <span className="tag">E-SPORTS</span>
          </Brand>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {isLogged && userData ? (
            <>
              <WalletChip to="/my-bets" title="Saldo virtual (sin valor monetario)">
                <Coins size={16} />
                <span>{userData.points.toLocaleString()} KKB</span>
              </WalletChip>

              <div style={{ position: 'relative' }}>
                <SecondaryButton
                  $size="sm"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label="Notificaciones"
                  style={{ position: 'relative' }}
                >
                  <Bell size={16} />
                  {unreadCount > 0 && (
                    <span
                      style={{
                        position: 'absolute',
                        top: -5,
                        right: -5,
                        background: '#f43f5e',
                        color: '#fff',
                        fontSize: '0.65rem',
                        fontWeight: 700,
                        borderRadius: 999,
                        padding: '1px 5px'
                      }}
                    >
                      {unreadCount}
                    </span>
                  )}
                </SecondaryButton>

                {notifOpen && (
                  <NotifPopover>
                    <div
                      style={{
                        padding: '12px 14px',
                        borderBottom: '1px solid rgba(59,130,246,0.18)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                      }}
                    >
                      <strong style={{ fontSize: '0.9rem' }}>Notificaciones ({unreadCount})</strong>
                      {unreadCount > 0 && (
                        <button
                          onClick={markAllNotificationsRead}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: '#00d4ff',
                            cursor: 'pointer',
                            fontSize: '0.76rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4
                          }}
                        >
                          <CheckCheck size={14} /> Marcar leídas
                        </button>
                      )}
                    </div>
                    {notifications.length === 0 ? (
                      <div style={{ padding: 20, textAlign: 'center', color: '#64748b', fontSize: '0.84rem' }}>
                        Sin notificaciones todavía.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n._id}
                          onClick={() => {
                            if (!n.read) markNotificationRead(n._id);
                            if (n.link) navigate(n.link);
                            setNotifOpen(false);
                          }}
                          style={{
                            padding: '11px 14px',
                            borderBottom: '1px solid rgba(30,41,59,0.7)',
                            background: n.read ? 'transparent' : 'rgba(37, 99, 235, 0.12)',
                            cursor: 'pointer'
                          }}
                        >
                          <div style={{ fontWeight: 600, fontSize: '0.83rem', color: '#f8fafc' }}>{n.title}</div>
                          <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: 2 }}>{n.message}</div>
                        </div>
                      ))
                    )}
                  </NotifPopover>
                )}
              </div>

              <Link
                to="/profile"
                style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 8px', borderRadius: 10 }}
              >
                <img
                  src={
                    userData.showAvatar && userData.avatarUrl
                      ? userData.avatarUrl
                      : `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(userData.username)}`
                  }
                  alt={userData.username}
                  style={{ width: 32, height: 32, borderRadius: '50%', border: '1px solid #00d4ff' }}
                />
                <span style={{ fontSize: '0.86rem', fontWeight: 600 }}>{userData.username}</span>
              </Link>

              <SecondaryButton
                $size="sm"
                onClick={async () => {
                  await logout();
                  navigate('/');
                }}
                title="Cerrar sesión"
              >
                <LogOut size={15} />
              </SecondaryButton>
            </>
          ) : (
            <>
              <SecondaryButton $size="sm" onClick={() => navigate('/login')}>
                Iniciar sesión
              </SecondaryButton>
              <PrimaryButton $size="sm" onClick={() => navigate('/register')}>
                Crear cuenta (+10K KKB)
              </PrimaryButton>
            </>
          )}
        </div>
      </TopBar>

      <BodyLayout>
        <Sidebar $openMobile={mobileMenuOpen}>
          <div style={{ fontSize: '0.7rem', color: '#64748b', padding: '4px 12px 8px', fontWeight: 700, letterSpacing: '0.08em' }}>
            NAVEGACIÓN E-SPORTS
          </div>
          {navItems.map((item) => (
            <SideLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileMenuOpen(false)}
            >
              {item.icon}
              <span>{item.label}</span>
            </SideLink>
          ))}

          {userData?.admin && (
            <>
              <div style={{ height: 1, background: 'rgba(59,130,246,0.18)', margin: '10px 6px' }} />
              <SideLink to="/admin" onClick={() => setMobileMenuOpen(false)}>
                <ShieldAlert size={18} color="#f59e0b" />
                <span>Administración</span>
                <Badge $variant="amber" style={{ marginLeft: 'auto', fontSize: '0.62rem' }}>
                  RBAC
                </Badge>
              </SideLink>
            </>
          )}

          <div
            style={{
              marginTop: 'auto',
              padding: 12,
              borderRadius: 10,
              background: 'rgba(37, 99, 235, 0.08)',
              border: '1px solid rgba(59, 130, 246, 0.16)',
              fontSize: '0.72rem',
              color: '#94a3b8'
            }}
          >
            <strong style={{ color: '#00d4ff', display: 'block', marginBottom: 4 }}>Juego Responsable</strong>
            Plataforma educativa y recreativa con moneda 100% virtual (KKB Points). Sin apuestas con dinero real.
          </div>
        </Sidebar>

        <MainContent>{children}</MainContent>

        <RightDesktopSlip>
          <BetSlipPanel />
        </RightDesktopSlip>
      </BodyLayout>

      <MobileSlipFab onClick={() => setMobileSlipOpen(true)}>
        <Ticket size={18} />
        Bet Slip ({betSlipCount})
      </MobileSlipFab>

      {mobileSlipOpen && (
        <MobileSlipDrawer onClick={() => setMobileSlipOpen(false)}>
          <div onClick={(e) => e.stopPropagation()}>
            <BetSlipPanel onCloseMobile={() => setMobileSlipOpen(false)} />
          </div>
        </MobileSlipDrawer>
      )}
    </Shell>
  );
}
