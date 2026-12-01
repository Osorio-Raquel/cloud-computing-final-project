// Shared E-Sports Betting Platform Enums & Types (@kkbets/api-interfaces)

export enum RoleName {
  USER = 'USER',
  MODERATOR = 'MODERATOR',
  ADMIN = 'ADMIN',
  SUPER_ADMIN = 'SUPER_ADMIN'
}

export enum MatchStatus {
  UPCOMING = 'upcoming',
  LIVE = 'live',
  FINISHED = 'finished',
  CANCELLED = 'cancelled'
}

export enum MarketType {
  MATCH_WINNER = 'MATCH_WINNER',
  MAP_1_WINNER = 'MAP_1_WINNER',
  MAP_2_WINNER = 'MAP_2_WINNER',
  EXACT_SCORE = 'EXACT_SCORE',
  TOTAL_MAPS = 'TOTAL_MAPS',
  FIRST_BLOOD = 'FIRST_BLOOD',
  FIRST_TOWER = 'FIRST_TOWER',
  FIRST_DRAGON = 'FIRST_DRAGON',
  FIRST_BARON = 'FIRST_BARON',
  MOST_KILLS = 'MOST_KILLS',
  KILL_HANDICAP = 'KILL_HANDICAP',
  MATCH_DURATION = 'MATCH_DURATION'
}

export enum MarketStatus {
  OPEN = 'open',
  SUSPENDED = 'suspended',
  CLOSED = 'closed',
  SETTLED = 'settled',
  VOID = 'void'
}

export enum SelectionStatus {
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
  WON = 'won',
  LOST = 'lost',
  VOID = 'void'
}

export enum BetCategory {
  SINGLE = 'single',
  MULTIPLE = 'multiple',
  ACCUMULATOR = 'accumulator'
}

export enum BetStatus {
  PENDING = 'pending',
  WON = 'won',
  LOST = 'lost',
  VOID = 'void'
}

export enum WalletTransactionType {
  INITIAL_GRANT = 'INITIAL_GRANT',
  BET_STAKE = 'BET_STAKE',
  BET_WIN = 'BET_WIN',
  BET_VOID_REFUND = 'BET_VOID_REFUND',
  DAILY_BONUS = 'DAILY_BONUS',
  MISSION_REWARD = 'MISSION_REWARD',
  ACHIEVEMENT_REWARD = 'ACHIEVEMENT_REWARD',
  ADMIN_ADJUSTMENT = 'ADMIN_ADJUSTMENT'
}

export enum RewardType {
  DAILY_BONUS = 'daily_bonus',
  MISSION = 'mission',
  ACHIEVEMENT = 'achievement',
  MEDAL = 'medal',
  STREAK = 'streak',
  ACTIVITY = 'activity'
}

export enum NotificationType {
  BET_CONFIRMED = 'BET_CONFIRMED',
  MATCH_STARTED = 'MATCH_STARTED',
  BET_SETTLED = 'BET_SETTLED',
  POINTS_RECEIVED = 'POINTS_RECEIVED',
  BONUS_AVAILABLE = 'BONUS_AVAILABLE',
  ACHIEVEMENT_UNLOCKED = 'ACHIEVEMENT_UNLOCKED',
  MATCH_STATUS_CHANGED = 'MATCH_STATUS_CHANGED',
  SYSTEM = 'SYSTEM'
}

export enum LeaderboardPeriod {
  GLOBAL = 'global',
  WEEKLY = 'weekly',
  MONTHLY = 'monthly',
  SEASON = 'season'
}

// Legacy Enums preserved for backwards compatibility
export enum BetTypes {
  WINNER = 'winner'
}

export enum UserBets {
  HOME = 'home',
  DRAW = 'draw',
  AWAY = 'away'
}

export enum EventsStates {
  PENDING = 'pending',
  LOST = 'lost',
  WINNING = 'winning'
}
