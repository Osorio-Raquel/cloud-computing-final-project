import { BetStatus, LeaderboardPeriod } from '@kkbets/api-interfaces';
import { User } from '../models/User';
import { Bet } from '../models/Bet';
import { Leaderboard } from '../models/Leaderboard';

function getPeriodKey(period: LeaderboardPeriod): string {
  const now = new Date();
  if (period === LeaderboardPeriod.GLOBAL) return 'all-time';
  if (period === LeaderboardPeriod.SEASON) return `S${now.getUTCFullYear()}`;
  if (period === LeaderboardPeriod.MONTHLY) {
    return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  }
  // ISO week approximation
  const startOfYear = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((now.getTime() - startOfYear.getTime()) / 86400000 + startOfYear.getUTCDay() + 1) / 7);
  return `${now.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

export async function getLeaderboard(period: LeaderboardPeriod = LeaderboardPeriod.GLOBAL, limit = 25) {
  const users = await User.find({ isBanned: { $ne: true } })
    .sort({ points: -1 })
    .limit(limit)
    .lean();

  let sinceDate: Date | null = null;
  if (period === LeaderboardPeriod.WEEKLY) {
    sinceDate = new Date(Date.now() - 7 * 86400000);
  } else if (period === LeaderboardPeriod.MONTHLY) {
    sinceDate = new Date(Date.now() - 30 * 86400000);
  } else if (period === LeaderboardPeriod.SEASON) {
    sinceDate = new Date(Date.UTC(new Date().getUTCFullYear(), 0, 1));
  }

  let periodBetStats = new Map<string, { won: number; total: number; profit: number }>();

  if (sinceDate) {
    const bets = await Bet.find({ createdAt: { $gte: sinceDate } }).lean();
    for (const b of bets) {
      const uid = b.user.toString();
      const cur = periodBetStats.get(uid) || { won: 0, total: 0, profit: 0 };
      cur.total += 1;
      if (b.status === BetStatus.WON) {
        cur.won += 1;
        cur.profit += (b.actualPayout || 0) - b.stake;
      } else if (b.status === BetStatus.LOST) {
        cur.profit -= b.stake;
      }
      periodBetStats.set(uid, cur);
    }
  }

  const entries = users.map((u: any) => {
    const periodData = periodBetStats.get(u._id.toString());
    const betsWon = sinceDate && periodData ? periodData.won : u.stats?.betsWon || 0;
    const betsTotal = sinceDate && periodData ? periodData.total : u.stats?.betsPlaced || 0;
    const winRate = betsTotal > 0 ? +((betsWon / betsTotal) * 100).toFixed(1) : 0;
    const profit =
      sinceDate && periodData
        ? periodData.profit
        : (u.stats?.totalWon || 0) - (u.stats?.totalStaked || 0);

    return {
      user: u._id,
      userId: u._id.toString(),
      username: u.username,
      avatarUrl: u.showAvatar ? u.avatarUrl : '',
      points: u.points || 0,
      betsWon,
      betsTotal,
      winRate,
      winStreak: u.stats?.winStreak || 0,
      profit,
      period
    };
  });

  if (sinceDate) {
    entries.sort((a, b) => b.profit - a.profit || b.points - a.points);
  } else {
    entries.sort((a, b) => b.points - a.points || b.betsWon - a.betsWon);
  }

  const ranked = entries.map((e, idx) => ({ ...e, rank: idx + 1 }));

  // Persist snapshot in Leaderboards collection
  const periodKey = getPeriodKey(period);
  await Leaderboard.findOneAndUpdate(
    { period, periodKey },
    {
      $set: {
        period,
        periodKey,
        entries: ranked.map(({ rank, user, username, avatarUrl, points, betsWon, betsTotal, winRate, winStreak, profit }) => ({
          rank,
          user,
          username,
          avatarUrl,
          points,
          betsWon,
          betsTotal,
          winRate,
          winStreak,
          profit
        })),
        generatedAt: new Date()
      }
    },
    { upsert: true }
  );

  return ranked;
}
