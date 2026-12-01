import { Server, Socket } from 'socket.io';
import * as jwt from 'jsonwebtoken';

interface OnlineUser {
  socketId: string;
  userId: string;
  username: string;
  role: string;
  room: string;
}

let io: Server | null = null;
const onlineUsers = new Map<string, OnlineUser>();

function getUniqueOnlineList(room?: string) {
  const seen = new Map<string, { userId: string; username: string; role: string }>();
  onlineUsers.forEach((u) => {
    if (!room || u.room === room) {
      seen.set(u.userId, { userId: u.userId, username: u.username, role: u.role });
    }
  });
  return Array.from(seen.values());
}

export default {
  init: (httpServer: any, allowedOrigins: string[] = ['http://localhost:4200']) => {
    io = new Server(httpServer, {
      cors: {
        origin: (origin, callback) => {
          if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
            callback(null, true);
          } else {
            callback(null, true);
          }
        },
        credentials: true
      }
    });

    io.on('connection', (socket: Socket) => {
      // Optionally authenticate socket via cookie or auth handshake
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers.cookie || '')
          .split(';')
          .map((c) => c.trim())
          .find((c) => c.startsWith('jwt='))
          ?.split('=')[1];

      let userId = socket.handshake.auth?.userId || '';
      let username = socket.handshake.auth?.username || '';
      let role = socket.handshake.auth?.role || 'USER';

      if (token) {
        try {
          const decoded = jwt.verify(
            token,
            process.env.JWT_PRIVATE_KEY || 'kkbets_esports_dev_jwt_secret_change_in_prod'
          ) as any;
          if (decoded?._id) {
            userId = decoded._id.toString();
            role = decoded.role || 'USER';
            socket.join(`user:${userId}`);
          }
        } catch {
          // Guest connection allowed for reading live updates
        }
      }

      socket.on('register_presence', (payload: { userId?: string; username?: string; role?: string; room?: string }) => {
        const uid = payload.userId || userId || socket.id;
        const uname = payload.username || username || 'Espectador';
        const r = payload.role || role || 'USER';
        const room = payload.room || 'general';

        socket.join(`room:${room}`);
        if (payload.userId) {
          socket.join(`user:${payload.userId}`);
        }

        onlineUsers.set(socket.id, { socketId: socket.id, userId: uid, username: uname, role: r, room });
        io?.to(`room:${room}`).emit('online_users', { room, users: getUniqueOnlineList(room) });
        io?.emit('global_online_count', { count: getUniqueOnlineList().length });
      });

      socket.on('join_room', (roomSlug: string) => {
        const existing = onlineUsers.get(socket.id);
        if (existing?.room && existing.room !== roomSlug) {
          socket.leave(`room:${existing.room}`);
          const prevRoom = existing.room;
          existing.room = roomSlug;
          io?.to(`room:${prevRoom}`).emit('online_users', { room: prevRoom, users: getUniqueOnlineList(prevRoom) });
        }
        socket.join(`room:${roomSlug}`);
        if (existing) {
          existing.room = roomSlug;
        }
        io?.to(`room:${roomSlug}`).emit('online_users', { room: roomSlug, users: getUniqueOnlineList(roomSlug) });
      });

      socket.on('leave_room', (roomSlug: string) => {
        socket.leave(`room:${roomSlug}`);
        const existing = onlineUsers.get(socket.id);
        if (existing && existing.room === roomSlug) {
          existing.room = 'general';
        }
        io?.to(`room:${roomSlug}`).emit('online_users', { room: roomSlug, users: getUniqueOnlineList(roomSlug) });
      });

      socket.on('disconnect', () => {
        const existing = onlineUsers.get(socket.id);
        onlineUsers.delete(socket.id);
        if (existing?.room) {
          io?.to(`room:${existing.room}`).emit('online_users', {
            room: existing.room,
            users: getUniqueOnlineList(existing.room)
          });
        }
        io?.emit('global_online_count', { count: getUniqueOnlineList().length });
      });
    });

    return io;
  },
  getIO: () => io,
  emitToUser: (userId: string, event: string, payload: unknown) => {
    if (io) {
      io.to(`user:${userId}`).emit(event, payload);
    }
  },
  emitToRoom: (roomSlug: string, event: string, payload: unknown) => {
    if (io) {
      io.to(`room:${roomSlug}`).emit(event, payload);
    }
  },
  getOnlineUsers: (room?: string) => getUniqueOnlineList(room)
};
