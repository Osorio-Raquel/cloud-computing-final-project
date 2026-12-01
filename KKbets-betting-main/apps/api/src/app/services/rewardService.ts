import {
  BetCategory,
  NotificationType,
  RewardType,
  WalletTransactionType
} from '@kkbets/api-interfaces';
import { Reward } from '../models/Reward';
import { UserAchievement } from '../models/UserAchievement';
import { User } from '../models/User';
import { Bet } from '../models/Bet';
import { ChatMessage } from '../models/ChatMessage';
import { creditWallet } from './walletService';
import { createNotification } from './notificationService';
import { recordAuditLog } from '../middleware/audit';

function getDailyClaimKey(): string {
  const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD (UTC)
  return `DAILY:${today}`;
}

export async function getUserRewardsWithProgress(userId: string) {
  const [user, rewards, achievements, comboCount, chatCount] = await Promise.all([
    User.findById(userId),
    Reward.find({ active: true }).sort({ type: 1, pointsReward: 1 }),
    UserAchievement.find({ user: userId }),
    Bet.countDocuments({ user: userId, betType: { $in: [BetCategory.MULTIPLE, BetCategory.ACCUMULATOR] } }),
    ChatMessage.countDocuments({ user: userId, isDeleted: false })
  ]);

  if (!user) throw new Error('Usuario no encontrado');

  const todayKey = getDailyClaimKey();

  return rewards.map((r) => {
    const claimKey = r.repeatable ? todayKey : 'ONCE';
    const existingClaim = achievements.find(
      (a) => a.reward.toString() === r._id.toString() && a.claimKey === claimKey
    );

    let progress = 0;
    switch (r.requirementType) {
      case 'daily':
        progress = 1;
        break;
      case 'bets_count':
        progress = user.stats?.betsPlaced || 0;
        break;
      case 'wins_count':
        progress = user.stats?.betsWon || 0;
        break;
      case 'win_streak':
        progress = user.stats?.bestWinStreak || 0;
        break;
      case 'streak_days':
        progress = user.bonusStreak || 0;
        break;
      case 'combo_bet':
        progress = comboCount;
        break;
      case 'chat_messages':
        progress = chatCount;
        break;
    }

    const completed = progress >= r.requirementTarget;
    const claimed = Boolean(existingClaim?.claimed);
    const canClaim = completed && !claimed;

    return {
      _id: r._id,
      code: r.code,
      title: r.title,
      description: r.description,
      type: r.type,
      pointsReward: r.pointsReward,
      icon: r.icon,
      badgeColor: r.badgeColor,
      requirementType: r.requirementType,
      requirementTarget: r.requirementTarget,
      repeatable: r.repeatable,
      cooldownHours: r.cooldownHours,
      progress: Math.min(progress, r.requirementTarget),
      completed,
      claimed,
      canClaim
    };
  });
}

export async function claimUserReward(userId: string, rewardCode: string) {
  const code = rewardCode.toUpperCase();
  const reward = await Reward.findOne({ code, active: true });
  if (!reward) {
    throw new Error('Recompensa no encontrada.');
  }

  const all = await getUserRewardsWithProgress(userId);
  const status = all.find((r) => r.code === code);
  if (!status) throw new Error('Recompensa no disponible.');
  if (status.claimed) throw new Error('Ya has reclamado esta recompensa.');
  if (!status.completed) {
    throw new Error(`Aún no cumples el requisito (${status.progress}/${status.requirementTarget}).`);
  }

  const claimKey = reward.repeatable ? getDailyClaimKey() : 'ONCE';

  // Atomic duplicate protection via unique compound index (user, reward, claimKey)
  try {
    await UserAchievement.create({
      user: userId,
      reward: reward._id,
      claimKey,
      progress: reward.requirementTarget,
      completed: true,
      claimed: true,
      claimedAt: new Date()
    });
  } catch (err: any) {
    if (err.code === 11000) {
      throw new Error('Ya has reclamado esta recompensa.');
    }
    throw err;
  }

  let bonusPoints = reward.pointsReward;
  let newStreak: number | undefined;

  if (reward.type === RewardType.DAILY_BONUS) {
    const user = await User.findById(userId);
    const lastBonus = user?.bonusDate ? new Date(user.bonusDate).getTime() : 0;
    const hoursSinceLast = (Date.now() - lastBonus) / 3600000;
    const streak = hoursSinceLast <= 48 ? (user?.bonusStreak || 0) + 1 : 1;
    // Streak bonus: +50 KKB per consecutive day up to +350 extra
    bonusPoints = reward.pointsReward + Math.min(7, streak - 1) * 50;
    newStreak = streak;
    await User.findByIdAndUpdate(userId, {
      $set: { bonusDate: new Date(), bonusStreak: streak }
    });
  }

  const txType =
    reward.type === RewardType.DAILY_BONUS
      ? WalletTransactionType.DAILY_BONUS
      : reward.type === RewardType.MISSION
      ? WalletTransactionType.MISSION_REWARD
      : WalletTransactionType.ACHIEVEMENT_REWARD;

  const { wallet } = await creditWallet({
    userId,
    amount: bonusPoints,
    type: txType,
    referenceType: 'reward',
    referenceId: reward.code,
    description: `Recompensa reclamada: ${reward.title} (+${bonusPoints} KKB)`
  });

  await createNotification({
    userId,
    type: NotificationType.ACHIEVEMENT_UNLOCKED,
    title: `Recompensa obtenida: ${reward.title}`,
    message: `Has recibido +${bonusPoints.toLocaleString()} KKB Points virtuales.`,
    link: '/rewards',
    metadata: { rewardCode: reward.code, bonusPoints }
  });

  await recordAuditLog({
    actorId: userId,
    action: 'REWARD_CLAIMED',
    targetType: 'Reward',
    targetId: reward.code,
    afterState: { bonusPoints, claimKey, newStreak }
  });

  return {
    rewardCode: reward.code,
    title: reward.title,
    pointsAwarded: bonusPoints,
    walletBalance: wallet.balance,
    bonusStreak: newStreak
  };
}
