import {
  BetCategory,
  BetStatus,
  LeaderboardPeriod,
  MarketStatus,
  MarketType,
  MatchStatus,
  NotificationType,
  RewardType,
  RoleName,
  SelectionStatus,
  WalletTransactionType
} from './Enums';

export interface IRoleDTO {
  _id: string;
  name: RoleName;
  permissions: string[];
  description?: string;
}

export interface IUserPreferences {
  favoriteTeamId?: string;
  favoriteGameSlug?: string;
  notificationsEnabled: boolean;
  compactOdds: boolean;
}

export interface IUserStats {
  betsPlaced: number;
  betsWon: number;
  betsLost: number;
  betsVoid: number;
  totalStaked: number;
  totalWon: number;
  totalLost: number;
  averageOdds: number;
  winRate: number;
  winStreak: number;
  bestWinStreak: number;
}

export interface IUserProfileDTO {
  _id: string;
  username: string;
  email: string;
  points: number;
  role: RoleName;
  admin: boolean;
  avatarUrl?: string;
  showAvatar: boolean;
  bio?: string;
  isBanned?: boolean;
  banReason?: string;
  bonusDate?: string | Date;
  bonusStreak: number;
  preferences: IUserPreferences;
  stats: IUserStats;
  createdDate: string;
}

export interface IGameDTO {
  _id: string;
  slug: string;
  name: string;
  shortName: string;
  icon: string;
  active: boolean;
  description: string;
}

export interface IPlayerDTO {
  _id: string;
  ign: string;
  realName: string;
  role: 'TOP' | 'JUNGLE' | 'MID' | 'ADC' | 'SUPPORT' | 'COACH';
  country: string;
  avatarUrl?: string;
  team: string;
  kda: number;
  csPerMin: number;
  killParticipation: number;
  gamesPlayed: number;
  isSimulated: boolean;
}

export interface ITeamDTO {
  _id: string;
  name: string;
  shortName: string;
  slug: string;
  logoUrl: string;
  region: string;
  country: string;
  league: string;
  game: string | IGameDTO;
  matchesPlayed: number;
  wins: number;
  losses: number;
  winRate: number;
  recentForm: ('W' | 'L')[];
  primaryColor: string;
  description?: string;
  players?: IPlayerDTO[];
  isSimulated: boolean;
}

export interface ITournamentStandingDTO {
  team: ITeamDTO | string;
  played: number;
  wins: number;
  losses: number;
  points: number;
  mapDiff: number;
}

export interface ITournamentDTO {
  _id: string;
  name: string;
  shortName: string;
  slug: string;
  region: string;
  league: string;
  game: string | IGameDTO;
  season: string;
  phase: string;
  status: MatchStatus;
  startDate: string;
  endDate: string;
  prizePool?: string;
  logoUrl?: string;
  teams: ITeamDTO[];
  standings: ITournamentStandingDTO[];
  isSimulated: boolean;
}

export interface IMatchMapDTO {
  _id: string;
  match: string;
  mapNumber: number;
  status: MatchStatus;
  winnerSide?: 'home' | 'away' | null;
  homeKills: number;
  awayKills: number;
  durationMinutes: number;
  firstBloodSide?: 'home' | 'away' | null;
  firstTowerSide?: 'home' | 'away' | null;
  firstDragonSide?: 'home' | 'away' | null;
  firstBaronSide?: 'home' | 'away' | null;
}

export interface IMarketSelectionDTO {
  _id: string;
  market: string;
  match: string;
  key: string;
  label: string;
  odds: number;
  status: SelectionStatus;
}

export interface IBettingMarketDTO {
  _id: string;
  match: string;
  type: MarketType;
  name: string;
  description?: string;
  status: MarketStatus;
  closesAt: string;
  winningSelectionKey?: string;
  selections: IMarketSelectionDTO[];
}

export interface IMatchLiveStats {
  killsHome: number;
  killsAway: number;
  goldDiff: number;
  dragonsHome: number;
  dragonsAway: number;
  baronsHome: number;
  baronsAway: number;
  towersHome: number;
  towersAway: number;
  currentMap: number;
  durationMinutes: number;
}

export interface IMatchDTO {
  _id: string;
  externalId?: string;
  game: IGameDTO;
  tournament: ITournamentDTO;
  teamHome: ITeamDTO;
  teamAway: ITeamDTO;
  scheduledAt: string;
  bestOf: 1 | 3 | 5;
  status: MatchStatus;
  homeScore: number;
  awayScore: number;
  winner?: 'home' | 'away' | null;
  featured: boolean;
  liveStats?: IMatchLiveStats;
  maps?: IMatchMapDTO[];
  markets?: IBettingMarketDTO[];
  dataSource: 'demo_seed' | 'riot_api' | 'pandascore' | 'manual';
  isSimulated: boolean;
}

export interface IBetSlipItem {
  matchId: string;
  matchTitle: string;
  tournamentName: string;
  marketId: string;
  marketType: MarketType;
  marketName: string;
  selectionId: string;
  selectionKey: string;
  selectionLabel: string;
  odds: number;
}

export interface IBetSelectionDTO {
  _id: string;
  bet: string;
  match: IMatchDTO | string;
  market: string;
  selection: string;
  marketType: MarketType;
  marketName: string;
  selectionKey: string;
  selectionLabel: string;
  matchTitle: string;
  oddsAtPlacement: number;
  status: BetStatus;
}

export interface IBetDTO {
  _id: string;
  user: string | { _id: string; username: string };
  betType: BetCategory;
  stake: number;
  totalOdds: number;
  potentialPayout: number;
  actualPayout: number;
  status: BetStatus;
  selectionsCount?: number;
  settledAt?: string;
  createdAt: string;
  selections: IBetSelectionDTO[];
}

export interface IWalletDTO {
  _id: string;
  user: string;
  balance: number;
  totalStaked: number;
  totalWon: number;
  totalLost: number;
  totalBonusEarned: number;
  currency: 'KKB';
  updatedAt: string;
}

export interface IWalletTransactionDTO {
  _id: string;
  wallet: string;
  user: string;
  type: WalletTransactionType;
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  referenceType: string;
  referenceId?: string;
  description: string;
  createdAt: string;
}

export interface IRewardDTO {
  _id: string;
  code: string;
  title: string;
  description: string;
  type: RewardType;
  pointsReward: number;
  icon: string;
  badgeColor: string;
  requirementType: string;
  requirementTarget: number;
  repeatable: boolean;
  cooldownHours: number;
  progress?: number;
  completed?: boolean;
  claimed?: boolean;
  canClaim?: boolean;
  nextClaimAt?: string;
}

export interface INotificationDTO {
  _id: string;
  user: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  read: boolean;
  createdAt: string;
}

export interface IChatRoomDTO {
  _id: string;
  slug: string;
  name: string;
  type: 'general' | 'match';
  match?: string;
  description?: string;
  slowModeSeconds: number;
}

export interface IChatMessageDTO {
  _id: string;
  room: string;
  user: {
    _id: string;
    username: string;
    avatarUrl?: string;
    role: RoleName;
    admin?: boolean;
  };
  content: string;
  isDeleted: boolean;
  createdAt: string;
}

export interface ILeaderboardEntryDTO {
  rank: number;
  userId: string;
  username: string;
  avatarUrl?: string;
  points: number;
  betsWon: number;
  betsTotal: number;
  winRate: number;
  winStreak: number;
  profit: number;
  period: LeaderboardPeriod;
}

export interface IAuditLogDTO {
  _id: string;
  actor?: { _id: string; username: string; role: RoleName } | string;
  actorUsername: string;
  action: string;
  targetType: string;
  targetId?: string;
  beforeState?: unknown;
  afterState?: unknown;
  ipAddress?: string;
  createdAt: string;
}
