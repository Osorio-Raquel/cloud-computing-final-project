import React, { useContext, useEffect, useRef, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { io, Socket } from 'socket.io-client';
import styled from 'styled-components';
import { MessageSquare, Send, Users, Trash2, Ban, Hash, AlertCircle } from 'lucide-react';
import { IChatMessageDTO, IChatRoomDTO, RoleName } from '@kkbets/api-interfaces';

import { AuthContext } from '../../context/AuthContext';
import axiosConfig, { getApiBaseUrl } from '../../utilities/axiosConfig';
import {
  Badge,
  Card,
  Input,
  NoticeBanner,
  PageHeader,
  PageSubtitle,
  PageTitle,
  PrimaryButton
} from '../../components/EsportsUI/EsportsStyles';

const ChatGrid = styled.div`
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr) 210px;
  gap: 16px;
  height: calc(100vh - 210px);
  min-height: 480px;

  @media (max-width: 1100px) {
    grid-template-columns: 190px minmax(0, 1fr);
  }

  @media (max-width: 720px) {
    grid-template-columns: 1fr;
    height: auto;
  }
`;

const Panel = styled(Card)`
  display: flex;
  flex-direction: column;
  padding: 14px;
  overflow: hidden;
`;

const RoomItem = styled.button<{ $active: boolean }>`
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 9px 10px;
  border-radius: 9px;
  border: 1px solid ${(p) => (p.$active ? 'rgba(0,212,255,0.45)' : 'transparent')};
  background: ${(p) => (p.$active ? 'rgba(37,99,235,0.22)' : 'transparent')};
  color: ${(p) => (p.$active ? '#00d4ff' : '#cbd5e1')};
  font-size: 0.84rem;
  font-weight: 600;
  cursor: pointer;
  text-align: left;

  &:hover {
    background: rgba(37, 99, 235, 0.14);
  }
`;

const MessagesList = styled.div`
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-right: 4px;
  min-height: 280px;
`;

const OnlineCol = styled(Panel)`
  @media (max-width: 1100px) {
    display: none;
  }
`;

export default function ChatPage() {
  const { isLogged, userData } = useContext(AuthContext);
  const [searchParams, setSearchParams] = useSearchParams();
  const activeSlug = searchParams.get('room') || 'general';

  const [rooms, setRooms] = useState<IChatRoomDTO[]>([]);
  const [messages, setMessages] = useState<IChatMessageDTO[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<{ userId: string; username: string; role: string }[]>([]);
  const [content, setContent] = useState('');
  const [cooldown, setCooldown] = useState(false);
  const [error, setError] = useState('');

  const socketRef = useRef<Socket | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const canModerate =
    userData?.admin ||
    userData?.role === RoleName.MODERATOR ||
    userData?.role === RoleName.ADMIN ||
    userData?.role === RoleName.SUPER_ADMIN;

  useEffect(() => {
    axiosConfig.get<IChatRoomDTO[]>('/chat/rooms').then((r) => setRooms(r.data));
  }, []);

  useEffect(() => {
    setError('');
    axiosConfig
      .get(`/chat/rooms/${activeSlug}/messages`)
      .then((res) => {
        setMessages(res.data.messages || []);
        setOnlineUsers(res.data.onlineUsers || []);
      })
      .catch(() => setError('No se pudo cargar la sala seleccionada.'));

    const token = localStorage.getItem('kkbets_token');
    const socket = io(getApiBaseUrl(), {
      withCredentials: true,
      auth: { token, userId: userData?._id, username: userData?.username, role: userData?.role }
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('register_presence', {
        userId: userData?._id,
        username: userData?.username || 'Invitado',
        role: userData?.role || 'USER',
        room: activeSlug
      });
      socket.emit('join_room', activeSlug);
    });

    socket.on('chat_message', (msg: IChatMessageDTO) => {
      if (msg.room === activeSlug) {
        setMessages((prev) => (prev.some((m) => m._id === msg._id) ? prev : [...prev, msg]));
      }
    });

    socket.on('chat_message_deleted', ({ messageId }: { messageId: string }) => {
      setMessages((prev) => prev.filter((m) => m._id !== messageId));
    });

    socket.on('online_users', (payload: { room: string; users: any[] }) => {
      if (payload.room === activeSlug) {
        setOnlineUsers(payload.users || []);
      }
    });

    return () => {
      socket.emit('leave_room', activeSlug);
      socket.disconnect();
    };
  }, [activeSlug, userData?._id, userData?.username, userData?.role]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLogged || !content.trim() || cooldown) return;
    setError('');
    setCooldown(true);
    try {
      await axiosConfig.post(`/chat/rooms/${activeSlug}/messages`, { content: content.trim() });
      setContent('');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Error al enviar mensaje.');
    } finally {
      setTimeout(() => setCooldown(false), 3000);
    }
  };

  const deleteMessage = async (id: string) => {
    try {
      await axiosConfig.delete(`/chat/messages/${id}`, { data: { reason: 'Moderado por staff' } });
    } catch (err: any) {
      setError(err?.response?.data?.error || 'No se pudo eliminar el mensaje.');
    }
  };

  const banUser = async (userId: string, username: string) => {
    if (!window.confirm(`¿Bloquear al usuario ${username}?`)) return;
    try {
      await axiosConfig.post(`/chat/ban/${userId}`, { reason: 'Bloqueado desde moderación de chat', hours: 24 });
      setError(`Usuario ${username} bloqueado por 24h.`);
    } catch (err: any) {
      setError(err?.response?.data?.error || 'No se pudo bloquear al usuario.');
    }
  };

  const currentRoom = rooms.find((r) => r.slug === activeSlug);

  return (
    <div>
      <PageHeader>
        <div>
          <PageTitle>
            <MessageSquare size={26} /> Chat en Tiempo Real (Socket.io)
          </PageTitle>
          <PageSubtitle>
            Comenta jugadas en directo en la sala general o en salas dedicadas por partida · Anti-spam activo.
          </PageSubtitle>
        </div>
      </PageHeader>

      {error && (
        <NoticeBanner $variant="error">
          <AlertCircle size={16} /> <span>{error}</span>
        </NoticeBanner>
      )}

      <ChatGrid>
        {/* Rooms List */}
        <Panel>
          <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#94a3b8', marginBottom: 10 }}>SALAS DISPONIBLES</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, overflowY: 'auto' }}>
            {rooms.map((r) => (
              <RoomItem
                key={r._id}
                $active={r.slug === activeSlug}
                onClick={() => setSearchParams({ room: r.slug })}
              >
                <Hash size={14} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</span>
              </RoomItem>
            ))}
          </div>
        </Panel>

        {/* Messages Feed */}
        <Panel>
          <div
            style={{
              paddingBottom: 10,
              marginBottom: 10,
              borderBottom: '1px solid rgba(59,130,246,0.16)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}
          >
            <div>
              <strong>#{currentRoom?.name || activeSlug}</strong>
              <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{currentRoom?.description}</div>
            </div>
            <Badge $variant="cyan">Modo lento {currentRoom?.slowModeSeconds || 3}s</Badge>
          </div>

          <MessagesList>
            {messages.length === 0 ? (
              <div style={{ color: '#64748b', textAlign: 'center', marginTop: 40, fontSize: '0.86rem' }}>
                Sé el primero en escribir en esta sala.
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m._id}
                  style={{
                    display: 'flex',
                    gap: 10,
                    padding: '9px 11px',
                    borderRadius: 10,
                    background: 'rgba(6,9,19,0.72)',
                    border: '1px solid rgba(59,130,246,0.12)'
                  }}
                >
                  <img
                    src={
                      m.user?.avatarUrl ||
                      `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(m.user?.username || 'u')}`
                    }
                    alt={m.user?.username}
                    style={{ width: 32, height: 32, borderRadius: '50%', flexShrink: 0 }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '0.85rem', color: m.user?.admin ? '#fbbf24' : '#f8fafc' }}>
                        {m.user?.username}
                      </strong>
                      {m.user?.admin && (
                        <Badge $variant="amber" style={{ fontSize: '0.62rem', padding: '1px 6px' }}>
                          STAFF
                        </Badge>
                      )}
                      <span style={{ fontSize: '0.7rem', color: '#64748b' }}>
                        {new Date(m.createdAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
                      </span>

                      {canModerate && (
                        <div style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
                          <button
                            onClick={() => deleteMessage(m._id)}
                            title="Eliminar mensaje"
                            style={{ background: 'transparent', border: 'none', color: '#fb7185', cursor: 'pointer' }}
                          >
                            <Trash2 size={14} />
                          </button>
                          {!m.user?.admin && m.user?._id && (
                            <button
                              onClick={() => banUser(m.user._id, m.user.username)}
                              title="Bloquear usuario 24h"
                              style={{ background: 'transparent', border: 'none', color: '#f59e0b', cursor: 'pointer' }}
                            >
                              <Ban size={14} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    <div style={{ fontSize: '0.86rem', color: '#e2e8f0', marginTop: 3, wordBreak: 'break-word' }}>
                      {m.content}
                    </div>
                  </div>
                </div>
              ))
            )}
            <div ref={bottomRef} />
          </MessagesList>

          {isLogged ? (
            <form onSubmit={sendMessage} style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <Input
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={cooldown ? 'Espera unos segundos...' : 'Escribe un mensaje en la arena...'}
                maxLength={500}
              />
              <PrimaryButton type="submit" disabled={cooldown || !content.trim()}>
                <Send size={15} /> Enviar
              </PrimaryButton>
            </form>
          ) : (
            <div style={{ marginTop: 12, textAlign: 'center', fontSize: '0.84rem', color: '#94a3b8' }}>
              <Link to="/login" style={{ color: '#00d4ff', fontWeight: 600 }}>
                Inicia sesión
              </Link>{' '}
              para participar en el chat en directo.
            </div>
          )}
        </Panel>

        {/* Online Users */}
        <OnlineCol>
          <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#94a3b8', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Users size={14} color="#34d399" /> CONECTADOS ({onlineUsers.length})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, overflowY: 'auto' }}>
            {onlineUsers.map((u) => (
              <div key={u.userId} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem' }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981' }} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.username}</span>
              </div>
            ))}
          </div>
        </OnlineCol>
      </ChatGrid>
    </div>
  );
}
