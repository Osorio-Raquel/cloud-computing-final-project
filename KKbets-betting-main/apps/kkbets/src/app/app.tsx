import GlobalStyles from '../index.css';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import { AuthContextProvider } from './context/AuthContext';
import AppShell from './layouts/AppShell/AppShell';
import DashboardPage from './pages/esports/DashboardPage';
import MatchesPage from './pages/esports/MatchesPage';
import MatchDetailPage from './pages/esports/MatchDetailPage';
import TournamentsPage from './pages/esports/TournamentsPage';
import LeagueOfLegendsPage from './pages/esports/LeagueOfLegendsPage';
import BettingPage from './pages/esports/BettingPage';
import MyBetsPage from './pages/esports/MyBetsPage';
import StatsPage from './pages/esports/StatsPage';
import RankingPage from './pages/esports/RankingPage';
import RewardsPage from './pages/esports/RewardsPage';
import ChatPage from './pages/esports/ChatPage';
import ProfilePage from './pages/esports/ProfilePage';
import AdminDashboardPage from './pages/esports/AdminDashboardPage';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/esports/AuthPages';

export const App = () => {
  return (
    <AuthContextProvider>
      <BrowserRouter>
        <GlobalStyles />
        <AppShell>
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/matches" element={<MatchesPage />} />
            <Route path="/matches/:id" element={<MatchDetailPage />} />
            <Route path="/tournaments" element={<TournamentsPage />} />
            <Route path="/lol" element={<LeagueOfLegendsPage />} />
            <Route path="/betting" element={<BettingPage />} />
            <Route path="/my-bets" element={<MyBetsPage />} />
            <Route path="/coupons" element={<Navigate to="/my-bets" replace />} />
            <Route path="/stats" element={<StatsPage />} />
            <Route path="/ranking" element={<RankingPage />} />
            <Route path="/rewards" element={<RewardsPage />} />
            <Route path="/chat" element={<ChatPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/edit-profile" element={<Navigate to="/profile" replace />} />
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </BrowserRouter>
    </AuthContextProvider>
  );
};

export default App;
