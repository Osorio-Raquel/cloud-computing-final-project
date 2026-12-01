import React, { createContext, useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { INotificationDTO, IUserProfileDTO } from '@kkbets/api-interfaces';
import axiosConfig, { getApiBaseUrl } from '../utilities/axiosConfig';

export interface IAuthContext {
  isLogged: boolean;
  isUserDataLoaded: boolean;
  userData: IUserProfileDTO;
  notifications: INotificationDTO[];
  unreadCount: number;
  refreshUser: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  setUserData: (u: any) => void;
  setIsLogged: (v: boolean) => void;
  loginWithCredentials: (identifier: string, password: string) => Promise<IUserProfileDTO>;
  registerAccount: (username: string, email: string, password: string) => Promise<IUserProfileDTO>;
  logout: () => Promise<void>;
  updateBalanceLocal: (newPoints: number) => void;
}

export const AuthContext = createContext<IAuthContext>({} as IAuthContext);

export const AuthContextProvider = ({ children }: { children: React.ReactNode }) => {
  const [isLogged, setIsLogged] = useState(false);
  const [isUserDataLoaded, setIsUserDataLoaded] = useState(false);
  const [userData, setUserData] = useState<IUserProfileDTO>({} as IUserProfileDTO);
  const [notifications, setNotifications] = useState<INotificationDTO[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshNotifications = useCallback(async () => {
    try {
      const res = await axiosConfig.get('/notifications');
      setNotifications(res.data.notifications || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch {
      // Ignore if unauthenticated
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await axiosConfig.get<IUserProfileDTO>('/auth/me', {
        headers: { 'Cache-Control': 'no-cache' }
      });
      setUserData(res.data);
      setIsLogged(true);
      await refreshNotifications();
    } catch {
      setUserData({} as IUserProfileDTO);
      setIsLogged(false);
      setNotifications([]);
      setUnreadCount(0);
    } finally {
      setIsUserDataLoaded(true);
    }
  }, [refreshNotifications]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  // Real-time notifications over Socket.io when logged in
  useEffect(() => {
    if (!isLogged || !userData?._id) return;
    const token = localStorage.getItem('kkbets_token');
    const socket = io(getApiBaseUrl(), {
      withCredentials: true,
      auth: { token, userId: userData._id, username: userData.username, role: userData.role }
    });

    socket.on('connect', () => {
      socket.emit('register_presence', {
        userId: userData._id,
        username: userData.username,
        role: userData.role,
        room: 'general'
      });
    });

    socket.on('notification', (notif: INotificationDTO) => {
      setNotifications((prev) => [notif, ...prev].slice(0, 50));
      setUnreadCount((c) => c + 1);
      refreshUser();
    });

    return () => {
      socket.disconnect();
    };
  }, [isLogged, userData?._id, userData?.username, userData?.role, refreshUser]);

  const loginWithCredentials = async (identifier: string, password: string) => {
    const res = await axiosConfig.post('/auth/login', { identifier, password });
    if (res.data.token) {
      localStorage.setItem('kkbets_token', res.data.token);
    }
    setUserData(res.data.user);
    setIsLogged(true);
    await refreshNotifications();
    return res.data.user;
  };

  const registerAccount = async (username: string, email: string, password: string) => {
    const res = await axiosConfig.post('/auth/register', { username, email, password });
    if (res.data.token) {
      localStorage.setItem('kkbets_token', res.data.token);
    }
    setUserData(res.data.user);
    setIsLogged(true);
    await refreshNotifications();
    return res.data.user;
  };

  const logout = async () => {
    try {
      await axiosConfig.post('/auth/logout');
    } catch {
      // ignore
    }
    localStorage.removeItem('kkbets_token');
    setUserData({} as IUserProfileDTO);
    setIsLogged(false);
    setNotifications([]);
    setUnreadCount(0);
  };

  const markNotificationRead = async (id: string) => {
    await axiosConfig.patch(`/notifications/${id}/read`);
    setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, read: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const markAllNotificationsRead = async () => {
    await axiosConfig.patch('/notifications/read-all');
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
  };

  const updateBalanceLocal = (newPoints: number) => {
    setUserData((prev) => (prev ? { ...prev, points: newPoints } : prev));
  };

  return (
    <AuthContext.Provider
      value={{
        isLogged,
        isUserDataLoaded,
        userData,
        notifications,
        unreadCount,
        refreshUser,
        refreshNotifications,
        markNotificationRead,
        markAllNotificationsRead,
        setUserData,
        setIsLogged,
        loginWithCredentials,
        registerAccount,
        logout,
        updateBalanceLocal
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
