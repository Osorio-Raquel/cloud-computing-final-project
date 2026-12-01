import * as mongoose from 'mongoose';
import { config as dotenvConfig } from 'dotenv';
import { RoleName } from '@kkbets/api-interfaces';
import { connectDatabase } from './connectDb';

import { Role } from '../models/Role';
import { User } from '../models/User';
import { Game } from '../models/Game';
import { Team } from '../models/Team';
import { Player } from '../models/Player';
import { Tournament } from '../models/Tournament';
import { Match } from '../models/Match';
import { MatchMap } from '../models/MatchMap';
import { BettingMarket } from '../models/BettingMarket';
import { MarketSelection } from '../models/MarketSelection';
import { Bet } from '../models/Bet';
import { BetSelection } from '../models/BetSelection';
import { Wallet } from '../models/Wallet';
import { WalletTransaction } from '../models/WalletTransaction';
import { Reward } from '../models/Reward';
import { UserAchievement } from '../models/UserAchievement';
import { Notification } from '../models/Notification';
import { ChatRoom } from '../models/ChatRoom';
import { ChatMessage } from '../models/ChatMessage';
import { Leaderboard } from '../models/Leaderboard';
import { AuditLog } from '../models/AuditLog';

dotenvConfig();

export const DEFAULT_ROLES: { name: RoleName; permissions: string[]; description: string }[] = [
  {
    name: RoleName.USER,
    permissions: ['bet:place', 'bet:read_own', 'chat:send', 'reward:claim', 'profile:edit'],
    description: 'Standard E-Sports bettor with virtual KKB wallet.'
  },
  {
    name: RoleName.MODERATOR,
    permissions: [
      'bet:place',
      'bet:read_own',
      'chat:send',
      'chat:delete',
      'user:ban',
      'reward:claim',
      'profile:edit'
    ],
    description: 'Community moderator with chat and user moderation privileges.'
  },
  {
    name: RoleName.ADMIN,
    permissions: [
      'bet:place',
      'bet:read_all',
      'bet:settle',
      'match:manage',
      'tournament:manage',
      'team:manage',
      'market:manage',
      'user:manage',
      'chat:moderate',
      'audit:read'
    ],
    description: 'Platform administrator managing tournaments, odds, settlement, and users.'
  },
  {
    name: RoleName.SUPER_ADMIN,
    permissions: ['*'],
    description: 'Full unrestricted platform access.'
  }
];

export async function runMigrations(): Promise<void> {
  const models = [
    Role,
    User,
    Game,
    Team,
    Player,
    Tournament,
    Match,
    MatchMap,
    BettingMarket,
    MarketSelection,
    Bet,
    BetSelection,
    Wallet,
    WalletTransaction,
    Reward,
    UserAchievement,
    Notification,
    ChatRoom,
    ChatMessage,
    Leaderboard,
    AuditLog
  ];

  for (const model of models) {
    await model.createIndexes();
  }

  for (const roleDef of DEFAULT_ROLES) {
    await Role.findOneAndUpdate(
      { name: roleDef.name },
      { $set: roleDef },
      { upsert: true, new: true }
    );
  }

  // Ensure every existing user has a Wallet & Role
  const defaultRole = await Role.findOne({ name: RoleName.USER });
  const adminRole = await Role.findOne({ name: RoleName.ADMIN });
  const users = await User.find({});

  for (const user of users) {
    let changed = false;
    if (!user.role) {
      user.role = user.admin && adminRole ? adminRole._id : defaultRole!._id;
      user.roleName = user.admin ? RoleName.ADMIN : RoleName.USER;
      changed = true;
    }
    if (changed) await user.save();

    const existingWallet = await Wallet.findOne({ user: user._id });
    if (!existingWallet) {
      await Wallet.create({
        user: user._id,
        balance: typeof user.points === 'number' ? user.points : Number(process.env.INITIAL_VIRTUAL_POINTS || 10000),
        currency: 'KKB'
      });
    }
  }
}

if (require.main === module) {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/KKBetsEsports';
  connectDatabase(uri)
    .then(async () => {
      console.log('[MIGRATE] Connected to MongoDB:', uri);
      await runMigrations();
      console.log('[MIGRATE] All 21 collections indexed and default roles synced.');
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch((err) => {
      console.error('[MIGRATE] Failed:', err);
      process.exit(1);
    });
}
