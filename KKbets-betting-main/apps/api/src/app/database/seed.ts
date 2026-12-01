import * as mongoose from 'mongoose';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { config as dotenvConfig } from 'dotenv';
import {
  MarketStatus,
  MatchStatus,
  RewardType,
  RoleName,
  WalletTransactionType
} from '@kkbets/api-interfaces';

import { runMigrations } from './migrate';
import { connectDatabase } from './connectDb';
import { Role } from '../models/Role';
import { User } from '../models/User';
import { Wallet } from '../models/Wallet';
import { WalletTransaction } from '../models/WalletTransaction';
import { Game } from '../models/Game';
import { Team } from '../models/Team';
import { Player } from '../models/Player';
import { Tournament } from '../models/Tournament';
import { Match } from '../models/Match';
import { MatchMap } from '../models/MatchMap';
import { Reward } from '../models/Reward';
import { ChatRoom } from '../models/ChatRoom';
import { ChatMessage } from '../models/ChatMessage';
import { AuditLog } from '../models/AuditLog';
import { createMarketsForMatch } from '../services/marketGenerator';

dotenvConfig();

export async function bootstrapAdminUser(): Promise<{ created: boolean; email: string; generatedPassword?: string }> {
  const adminRole = await Role.findOne({ name: RoleName.SUPER_ADMIN });
  const existingAdmin = await User.findOne({ roleName: { $in: [RoleName.ADMIN, RoleName.SUPER_ADMIN] } });
  if (existingAdmin) {
    return { created: false, email: existingAdmin.email };
  }

  const email = (process.env.ADMIN_EMAIL || 'admin@kkbets.esports').toLowerCase();
  const username = process.env.ADMIN_USERNAME || 'KKBetsAdmin';
  let rawPassword = process.env.ADMIN_PASSWORD;
  let generatedPassword: string | undefined;

  if (!rawPassword || rawPassword.trim().length < 8) {
    generatedPassword = crypto.randomBytes(12).toString('base64url');
    rawPassword = generatedPassword;
  }

  const passwordHash = await bcrypt.hash(rawPassword, 12);
  const initialPoints = Number(process.env.INITIAL_VIRTUAL_POINTS || 10000);

  const adminUser = await User.create({
    email,
    username,
    passwordHash,
    role: adminRole?._id,
    roleName: RoleName.SUPER_ADMIN,
    admin: true,
    points: initialPoints,
    avatarUrl: 'https://api.dicebear.com/7.x/bottts-neutral/svg?seed=KKBetsAdmin&backgroundColor=0f172a',
    bio: 'Administrador oficial de KKbets E-Sports'
  });

  const wallet = await Wallet.create({
    user: adminUser._id,
    balance: initialPoints,
    currency: 'KKB'
  });

  await WalletTransaction.create({
    wallet: wallet._id,
    user: adminUser._id,
    type: WalletTransactionType.INITIAL_GRANT,
    amount: initialPoints,
    balanceBefore: 0,
    balanceAfter: initialPoints,
    referenceType: 'system',
    description: 'Saldo inicial virtual de administrador (KKB Points)'
  });

  await AuditLog.create({
    actor: adminUser._id,
    actorUsername: adminUser.username,
    action: 'ADMIN_BOOTSTRAP',
    targetType: 'User',
    targetId: adminUser._id.toString(),
    afterState: { email: adminUser.email, role: RoleName.SUPER_ADMIN }
  });

  return { created: true, email, generatedPassword };
}

export async function runSeed(): Promise<void> {
  await runMigrations();

  // 1. Secure Admin Bootstrap (no hardcoded passwords in source code)
  const adminBoot = await bootstrapAdminUser();
  if (adminBoot.created) {
    console.log(`[SEED] Initial admin created: ${adminBoot.email}`);
    if (adminBoot.generatedPassword) {
      console.log(`[SEED] Generated one-time admin password (save securely!): ${adminBoot.generatedPassword}`);
    }
  }

  // 2. Games (LoL primary + extensible architecture for Valorant, CS2, Dota 2)
  const gamesData = [
    {
      slug: 'lol',
      name: 'League of Legends',
      shortName: 'LoL',
      icon: 'swords',
      active: true,
      description: 'Deporte electrónico principal: LCK, LPL, LEC, LCS, MSI y Worlds.',
      metadata: { mapTerm: 'Mapa', defaultBestOf: 3 }
    },
    {
      slug: 'valorant',
      name: 'VALORANT',
      shortName: 'VAL',
      icon: 'crosshair',
      active: false,
      description: 'Próximamente: VCT Americas, EMEA, Pacific y Champions.',
      metadata: { mapTerm: 'Mapa', defaultBestOf: 3 }
    },
    {
      slug: 'cs2',
      name: 'Counter-Strike 2',
      shortName: 'CS2',
      icon: 'target',
      active: false,
      description: 'Próximamente: ESL Pro League, IEM y Majors.',
      metadata: { mapTerm: 'Mapa', defaultBestOf: 3 }
    },
    {
      slug: 'dota2',
      name: 'Dota 2',
      shortName: 'DOTA2',
      icon: 'shield',
      active: false,
      description: 'Próximamente: ESL One, Riyadh Masters y The International.',
      metadata: { mapTerm: 'Mapa', defaultBestOf: 3 }
    }
  ];

  for (const g of gamesData) {
    await Game.findOneAndUpdate({ slug: g.slug }, { $set: g }, { upsert: true, new: true });
  }
  const lolGame = (await Game.findOne({ slug: 'lol' }))!;

  // 3. Teams (8 flagship LoL teams with simulated stats clearly flagged)
  const teamsData = [
    {
      name: 'T1',
      shortName: 'T1',
      slug: 't1',
      logoUrl: 'https://api.dicebear.com/7.x/identicon/svg?seed=T1Esports&backgroundColor=e11d48',
      region: 'Korea',
      country: 'South Korea',
      league: 'LCK',
      matchesPlayed: 38,
      wins: 30,
      losses: 8,
      winRate: 78.9,
      recentForm: ['W', 'W', 'W', 'L', 'W'] as ('W' | 'L')[],
      primaryColor: '#E11D48',
      description: 'Cinco veces campeón mundial de League of Legends liderado por Faker.',
      players: [
        { ign: 'Doran', realName: 'Choi Hyeon-joon', role: 'TOP', country: 'KR', kda: 3.9, csPerMin: 8.6, killParticipation: 64 },
        { ign: 'Oner', realName: 'Mun Hyeon-jun', role: 'JUNGLE', country: 'KR', kda: 4.5, csPerMin: 6.4, killParticipation: 74 },
        { ign: 'Faker', realName: 'Lee Sang-hyeok', role: 'MID', country: 'KR', kda: 5.1, csPerMin: 9.1, killParticipation: 72 },
        { ign: 'Gumayusi', realName: 'Lee Min-hyeong', role: 'ADC', country: 'KR', kda: 5.8, csPerMin: 9.7, killParticipation: 70 },
        { ign: 'Keria', realName: 'Ryu Min-seok', role: 'SUPPORT', country: 'KR', kda: 4.9, csPerMin: 1.5, killParticipation: 78 }
      ]
    },
    {
      name: 'Gen.G',
      shortName: 'GEN',
      slug: 'geng',
      logoUrl: 'https://api.dicebear.com/7.x/identicon/svg?seed=GenGEsports&backgroundColor=eab308',
      region: 'Korea',
      country: 'South Korea',
      league: 'LCK',
      matchesPlayed: 38,
      wins: 32,
      losses: 6,
      winRate: 84.2,
      recentForm: ['W', 'W', 'W', 'W', 'L'] as ('W' | 'L')[],
      primaryColor: '#EAB308',
      description: 'Potencia dominante de la LCK con macro juego milimétrico y Chovy en el carril central.',
      players: [
        { ign: 'Kiin', realName: 'Kim Gi-in', role: 'TOP', country: 'KR', kda: 4.4, csPerMin: 8.9, killParticipation: 66 },
        { ign: 'Canyon', realName: 'Kim Geon-bu', role: 'JUNGLE', country: 'KR', kda: 5.2, csPerMin: 6.8, killParticipation: 76 },
        { ign: 'Chovy', realName: 'Jeong Ji-hoon', role: 'MID', country: 'KR', kda: 6.4, csPerMin: 10.2, killParticipation: 73 },
        { ign: 'Ruler', realName: 'Park Jae-hyuk', role: 'ADC', country: 'KR', kda: 6.1, csPerMin: 9.9, killParticipation: 71 },
        { ign: 'Duro', realName: 'Joo Min-kyu', role: 'SUPPORT', country: 'KR', kda: 4.6, csPerMin: 1.4, killParticipation: 77 }
      ]
    },
    {
      name: 'Hanwha Life Esports',
      shortName: 'HLE',
      slug: 'hle',
      logoUrl: 'https://api.dicebear.com/7.x/identicon/svg?seed=HanwhaLife&backgroundColor=f97316',
      region: 'Korea',
      country: 'South Korea',
      league: 'LCK',
      matchesPlayed: 36,
      wins: 27,
      losses: 9,
      winRate: 75.0,
      recentForm: ['W', 'L', 'W', 'W', 'W'] as ('W' | 'L')[],
      primaryColor: '#F97316',
      description: 'Campeones recientes de la LCK con estilo agresivo en escaramuzas y peleas por equipos.',
      players: [
        { ign: 'Zeus', realName: 'Choi Woo-je', role: 'TOP', country: 'KR', kda: 4.6, csPerMin: 9.0, killParticipation: 65 },
        { ign: 'Peanut', realName: 'Han Wang-ho', role: 'JUNGLE', country: 'KR', kda: 4.8, csPerMin: 6.3, killParticipation: 75 },
        { ign: 'Zeka', realName: 'Kim Geon-woo', role: 'MID', country: 'KR', kda: 4.9, csPerMin: 9.0, killParticipation: 71 },
        { ign: 'Viper', realName: 'Park Do-hyeon', role: 'ADC', country: 'KR', kda: 5.7, csPerMin: 9.8, killParticipation: 72 },
        { ign: 'Delight', realName: 'Yoo Hwan-joong', role: 'SUPPORT', country: 'KR', kda: 4.5, csPerMin: 1.4, killParticipation: 79 }
      ]
    },
    {
      name: 'G2 Esports',
      shortName: 'G2',
      slug: 'g2',
      logoUrl: 'https://api.dicebear.com/7.x/identicon/svg?seed=G2Esports&backgroundColor=38bdf8',
      region: 'EMEA',
      country: 'Germany',
      league: 'LEC',
      matchesPlayed: 34,
      wins: 26,
      losses: 8,
      winRate: 76.5,
      recentForm: ['W', 'W', 'L', 'W', 'W'] as ('W' | 'L')[],
      primaryColor: '#38BDF8',
      description: 'Reyes de Europa en la LEC, famosos por sus composiciones creativas y flexibilidad.',
      players: [
        { ign: 'BrokenBlade', realName: 'Sergen Çelik', role: 'TOP', country: 'DE', kda: 4.1, csPerMin: 8.5, killParticipation: 64 },
        { ign: 'SkewMond', realName: 'Rudy Semaan', role: 'JUNGLE', country: 'FR', kda: 4.4, csPerMin: 6.5, killParticipation: 73 },
        { ign: 'Caps', realName: 'Rasmus Winther', role: 'MID', country: 'DK', kda: 5.3, csPerMin: 9.2, killParticipation: 74 },
        { ign: 'Hans Sama', realName: 'Steven Liv', role: 'ADC', country: 'FR', kda: 5.4, csPerMin: 9.5, killParticipation: 70 },
        { ign: 'Labrov', realName: 'Labros Papoutsakis', role: 'SUPPORT', country: 'GR', kda: 4.3, csPerMin: 1.3, killParticipation: 76 }
      ]
    },
    {
      name: 'Fnatic',
      shortName: 'FNC',
      slug: 'fnatic',
      logoUrl: 'https://api.dicebear.com/7.x/identicon/svg?seed=FnaticLoL&backgroundColor=fb923c',
      region: 'EMEA',
      country: 'United Kingdom',
      league: 'LEC',
      matchesPlayed: 34,
      wins: 22,
      losses: 12,
      winRate: 64.7,
      recentForm: ['L', 'W', 'W', 'L', 'W'] as ('W' | 'L')[],
      primaryColor: '#FB923C',
      description: 'Organización histórica europea con gran capacidad de snowball en juego temprano.',
      players: [
        { ign: 'Oscarinin', realName: 'Óscar Muñoz', role: 'TOP', country: 'ES', kda: 3.6, csPerMin: 8.3, killParticipation: 61 },
        { ign: 'Razork', realName: 'Iván Martín', role: 'JUNGLE', country: 'ES', kda: 4.2, csPerMin: 6.2, killParticipation: 77 },
        { ign: 'Humanoid', realName: 'Marek Brázda', role: 'MID', country: 'CZ', kda: 4.1, csPerMin: 8.9, killParticipation: 68 },
        { ign: 'Upset', realName: 'Elias Lipp', role: 'ADC', country: 'DE', kda: 5.2, csPerMin: 9.6, killParticipation: 71 },
        { ign: 'Mikyx', realName: 'Mihael Mehle', role: 'SUPPORT', country: 'SI', kda: 4.1, csPerMin: 1.4, killParticipation: 76 }
      ]
    },
    {
      name: 'Bilibili Gaming',
      shortName: 'BLG',
      slug: 'blg',
      logoUrl: 'https://api.dicebear.com/7.x/identicon/svg?seed=BilibiliGaming&backgroundColor=06b6d4',
      region: 'China',
      country: 'China',
      league: 'LPL',
      matchesPlayed: 38,
      wins: 30,
      losses: 8,
      winRate: 78.9,
      recentForm: ['W', 'W', 'W', 'W', 'W'] as ('W' | 'L')[],
      primaryColor: '#06B6D4',
      description: 'Finalistas mundiales y referentes indiscutibles de la LPL con Bin y Knight.',
      players: [
        { ign: 'Bin', realName: 'Chen Zebin', role: 'TOP', country: 'CN', kda: 4.5, csPerMin: 9.1, killParticipation: 66 },
        { ign: 'Wei', realName: 'Yan Yangwei', role: 'JUNGLE', country: 'CN', kda: 4.7, csPerMin: 6.5, killParticipation: 74 },
        { ign: 'Knight', realName: 'Zhuo Ding', role: 'MID', country: 'CN', kda: 5.9, csPerMin: 9.5, killParticipation: 73 },
        { ign: 'Elk', realName: 'Zhao Jiahao', role: 'ADC', country: 'CN', kda: 5.6, csPerMin: 9.7, killParticipation: 72 },
        { ign: 'ON', realName: 'Luo Wenjun', role: 'SUPPORT', country: 'CN', kda: 4.4, csPerMin: 1.4, killParticipation: 79 }
      ]
    },
    {
      name: 'Top Esports',
      shortName: 'TES',
      slug: 'tes',
      logoUrl: 'https://api.dicebear.com/7.x/identicon/svg?seed=TopEsports&backgroundColor=ef4444',
      region: 'China',
      country: 'China',
      league: 'LPL',
      matchesPlayed: 36,
      wins: 25,
      losses: 11,
      winRate: 69.4,
      recentForm: ['W', 'L', 'W', 'W', 'L'] as ('W' | 'L')[],
      primaryColor: '#EF4444',
      description: 'Escuadra china explosiva en mecánicas individuales liderada por JackeyLove.',
      players: [
        { ign: '369', realName: 'Bai Jiahao', role: 'TOP', country: 'CN', kda: 4.0, csPerMin: 8.6, killParticipation: 65 },
        { ign: 'Kanavi', realName: 'Seo Jin-hyeok', role: 'JUNGLE', country: 'KR', kda: 4.6, csPerMin: 6.7, killParticipation: 75 },
        { ign: 'Creme', realName: 'Lin Jian', role: 'MID', country: 'CN', kda: 4.7, csPerMin: 8.9, killParticipation: 70 },
        { ign: 'JackeyLove', realName: 'Yu Wenbo', role: 'ADC', country: 'CN', kda: 5.1, csPerMin: 9.5, killParticipation: 72 },
        { ign: 'Crisp', realName: 'Liu Qingsong', role: 'SUPPORT', country: 'CN', kda: 4.2, csPerMin: 1.3, killParticipation: 77 }
      ]
    },
    {
      name: 'Cloud9',
      shortName: 'C9',
      slug: 'c9',
      logoUrl: 'https://api.dicebear.com/7.x/identicon/svg?seed=Cloud9LoL&backgroundColor=2563eb',
      region: 'North America',
      country: 'United States',
      league: 'LCS',
      matchesPlayed: 32,
      wins: 21,
      losses: 11,
      winRate: 65.6,
      recentForm: ['W', 'W', 'L', 'W', 'L'] as ('W' | 'L')[],
      primaryColor: '#2563EB',
      description: 'Principal representante histórico de Norteamérica en torneos internacionales.',
      players: [
        { ign: 'Thanatos', realName: 'Park Seung-gyu', role: 'TOP', country: 'KR', kda: 4.2, csPerMin: 8.7, killParticipation: 63 },
        { ign: 'Blaber', realName: 'Robert Huang', role: 'JUNGLE', country: 'US', kda: 4.4, csPerMin: 6.6, killParticipation: 76 },
        { ign: 'Loki', realName: 'Lee Sang-min', role: 'MID', country: 'KR', kda: 4.5, csPerMin: 8.8, killParticipation: 69 },
        { ign: 'Zven', realName: 'Jesper Svenningsen', role: 'ADC', country: 'DK', kda: 5.0, csPerMin: 9.3, killParticipation: 70 },
        { ign: 'Vulcan', realName: 'Philippe Laflamme', role: 'SUPPORT', country: 'CA', kda: 4.1, csPerMin: 1.4, killParticipation: 75 }
      ]
    }
  ];

  const teamMap: Record<string, any> = {};
  for (const t of teamsData) {
    const { players, ...teamFields } = t;
    const teamDoc = await Team.findOneAndUpdate(
      { slug: t.slug },
      { $set: { ...teamFields, game: lolGame._id, isSimulated: true } },
      { upsert: true, new: true }
    );
    teamMap[t.slug] = teamDoc;

    for (const p of players) {
      await Player.findOneAndUpdate(
        { team: teamDoc._id, ign: p.ign },
        {
          $set: {
            ...p,
            team: teamDoc._id,
            game: lolGame._id,
            gamesPlayed: 28,
            avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(p.ign)}`,
            isSimulated: true
          }
        },
        { upsert: true, new: true }
      );
    }
  }

  // 4. Tournaments (LCK, LPL, LEC, LCS, MSI, Worlds)
  const now = Date.now();
  const day = 86400000;
  const tournamentsData = [
    {
      name: 'LCK Championship 2026',
      shortName: 'LCK 2026',
      slug: 'lck-2026',
      region: 'Korea',
      league: 'LCK',
      phase: 'Playoffs - Semifinales',
      status: MatchStatus.LIVE,
      startDate: new Date(now - 20 * day),
      endDate: new Date(now + 14 * day),
      prizePool: '250,000 KKB Championship Pool',
      teams: [teamMap.geng._id, teamMap.t1._id, teamMap.hle._id],
      standings: [
        { team: teamMap.geng._id, played: 18, wins: 16, losses: 2, points: 48, mapDiff: 25 },
        { team: teamMap.t1._id, played: 18, wins: 14, losses: 4, points: 42, mapDiff: 18 },
        { team: teamMap.hle._id, played: 18, wins: 13, losses: 5, points: 39, mapDiff: 14 }
      ]
    },
    {
      name: 'LPL Split 2026',
      shortName: 'LPL 2026',
      slug: 'lpl-2026',
      region: 'China',
      league: 'LPL',
      phase: 'Playoffs',
      status: MatchStatus.LIVE,
      startDate: new Date(now - 18 * day),
      endDate: new Date(now + 18 * day),
      prizePool: '220,000 KKB Championship Pool',
      teams: [teamMap.blg._id, teamMap.tes._id],
      standings: [
        { team: teamMap.blg._id, played: 16, wins: 14, losses: 2, points: 42, mapDiff: 21 },
        { team: teamMap.tes._id, played: 16, wins: 12, losses: 4, points: 36, mapDiff: 12 }
      ]
    },
    {
      name: 'LEC Season Finals 2026',
      shortName: 'LEC 2026',
      slug: 'lec-2026',
      region: 'EMEA',
      league: 'LEC',
      phase: 'Upper Bracket Finals',
      status: MatchStatus.LIVE,
      startDate: new Date(now - 15 * day),
      endDate: new Date(now + 12 * day),
      prizePool: '180,000 KKB Championship Pool',
      teams: [teamMap.g2._id, teamMap.fnatic._id],
      standings: [
        { team: teamMap.g2._id, played: 15, wins: 12, losses: 3, points: 36, mapDiff: 16 },
        { team: teamMap.fnatic._id, played: 15, wins: 10, losses: 5, points: 30, mapDiff: 9 }
      ]
    },
    {
      name: 'LCS Championship 2026',
      shortName: 'LCS 2026',
      slug: 'lcs-2026',
      region: 'North America',
      league: 'LCS',
      phase: 'Regular Season',
      status: MatchStatus.UPCOMING,
      startDate: new Date(now + 1 * day),
      endDate: new Date(now + 25 * day),
      prizePool: '150,000 KKB Championship Pool',
      teams: [teamMap.c9._id],
      standings: [{ team: teamMap.c9._id, played: 14, wins: 10, losses: 4, points: 30, mapDiff: 10 }]
    },
    {
      name: 'Mid-Season Invitational 2026',
      shortName: 'MSI 2026',
      slug: 'msi-2026',
      region: 'International',
      league: 'MSI',
      phase: 'Bracket Stage',
      status: MatchStatus.LIVE,
      startDate: new Date(now - 5 * day),
      endDate: new Date(now + 10 * day),
      prizePool: '500,000 KKB Global Pool',
      teams: [teamMap.t1._id, teamMap.geng._id, teamMap.blg._id, teamMap.g2._id, teamMap.c9._id],
      standings: [
        { team: teamMap.geng._id, played: 6, wins: 5, losses: 1, points: 15, mapDiff: 7 },
        { team: teamMap.blg._id, played: 6, wins: 5, losses: 1, points: 15, mapDiff: 6 },
        { team: teamMap.t1._id, played: 6, wins: 4, losses: 2, points: 12, mapDiff: 4 },
        { team: teamMap.g2._id, played: 6, wins: 3, losses: 3, points: 9, mapDiff: 0 },
        { team: teamMap.c9._id, played: 6, wins: 2, losses: 4, points: 6, mapDiff: -4 }
      ]
    },
    {
      name: 'League of Legends Worlds 2026',
      shortName: 'Worlds 2026',
      slug: 'worlds-2026',
      region: 'International',
      league: 'Worlds',
      phase: 'Swiss Stage & Knockouts',
      status: MatchStatus.UPCOMING,
      startDate: new Date(now + 3 * day),
      endDate: new Date(now + 35 * day),
      prizePool: '1,000,000 KKB Worlds Pool',
      teams: Object.values(teamMap).map((t: any) => t._id),
      standings: [
        { team: teamMap.t1._id, played: 4, wins: 4, losses: 0, points: 12, mapDiff: 6 },
        { team: teamMap.geng._id, played: 4, wins: 3, losses: 1, points: 9, mapDiff: 4 },
        { team: teamMap.blg._id, played: 4, wins: 3, losses: 1, points: 9, mapDiff: 3 },
        { team: teamMap.hle._id, played: 4, wins: 3, losses: 1, points: 9, mapDiff: 2 },
        { team: teamMap.g2._id, played: 4, wins: 2, losses: 2, points: 6, mapDiff: 0 },
        { team: teamMap.tes._id, played: 4, wins: 2, losses: 2, points: 6, mapDiff: -1 },
        { team: teamMap.fnatic._id, played: 4, wins: 1, losses: 3, points: 3, mapDiff: -4 },
        { team: teamMap.c9._id, played: 4, wins: 1, losses: 3, points: 3, mapDiff: -5 }
      ]
    }
  ];

  const tournamentMap: Record<string, any> = {};
  for (const tour of tournamentsData) {
    const doc = await Tournament.findOneAndUpdate(
      { slug: tour.slug },
      { $set: { ...tour, game: lolGame._id, season: '2026', isSimulated: true } },
      { upsert: true, new: true }
    );
    tournamentMap[tour.slug] = doc;
  }

  // 5. Matches (Live, Upcoming, Finished) + Maps + all 12 Betting Markets
  const hour = 3600000;
  const matchesSeed = [
    {
      externalId: 'demo_lol_live_t1_geng',
      tournament: tournamentMap['lck-2026']._id,
      teamHome: teamMap.t1,
      teamAway: teamMap.geng,
      scheduledAt: new Date(now - 1 * hour),
      startedAt: new Date(now - 45 * 60000),
      bestOf: 5 as const,
      status: MatchStatus.LIVE,
      homeScore: 1,
      awayScore: 1,
      featured: true,
      liveStats: {
        killsHome: 14,
        killsAway: 12,
        goldDiff: 2400,
        dragonsHome: 3,
        dragonsAway: 2,
        baronsHome: 1,
        baronsAway: 0,
        towersHome: 6,
        towersAway: 4,
        currentMap: 3,
        durationMinutes: 27
      },
      maps: [
        { mapNumber: 1, status: MatchStatus.FINISHED, winnerSide: 'home', homeKills: 18, awayKills: 11, durationMinutes: 31, firstBloodSide: 'home', firstTowerSide: 'home', firstDragonSide: 'away', firstBaronSide: 'home' },
        { mapNumber: 2, status: MatchStatus.FINISHED, winnerSide: 'away', homeKills: 9, awayKills: 16, durationMinutes: 34, firstBloodSide: 'away', firstTowerSide: 'away', firstDragonSide: 'away', firstBaronSide: 'away' },
        { mapNumber: 3, status: MatchStatus.LIVE, winnerSide: null, homeKills: 14, awayKills: 12, durationMinutes: 27, firstBloodSide: 'home', firstTowerSide: 'home', firstDragonSide: 'home', firstBaronSide: 'home' }
      ]
    },
    {
      externalId: 'demo_lol_up_t1_blg',
      tournament: tournamentMap['worlds-2026']._id,
      teamHome: teamMap.t1,
      teamAway: teamMap.blg,
      scheduledAt: new Date(now + 4 * hour),
      bestOf: 5 as const,
      status: MatchStatus.UPCOMING,
      homeScore: 0,
      awayScore: 0,
      featured: true,
      maps: []
    },
    {
      externalId: 'demo_lol_up_g2_fnc',
      tournament: tournamentMap['lec-2026']._id,
      teamHome: teamMap.g2,
      teamAway: teamMap.fnatic,
      scheduledAt: new Date(now + 8 * hour),
      bestOf: 3 as const,
      status: MatchStatus.UPCOMING,
      homeScore: 0,
      awayScore: 0,
      featured: true,
      maps: []
    },
    {
      externalId: 'demo_lol_up_hle_geng',
      tournament: tournamentMap['lck-2026']._id,
      teamHome: teamMap.hle,
      teamAway: teamMap.geng,
      scheduledAt: new Date(now + 18 * hour),
      bestOf: 3 as const,
      status: MatchStatus.UPCOMING,
      homeScore: 0,
      awayScore: 0,
      featured: false,
      maps: []
    },
    {
      externalId: 'demo_lol_up_blg_tes',
      tournament: tournamentMap['lpl-2026']._id,
      teamHome: teamMap.blg,
      teamAway: teamMap.tes,
      scheduledAt: new Date(now + 26 * hour),
      bestOf: 3 as const,
      status: MatchStatus.UPCOMING,
      homeScore: 0,
      awayScore: 0,
      featured: false,
      maps: []
    },
    {
      externalId: 'demo_lol_up_c9_g2',
      tournament: tournamentMap['msi-2026']._id,
      teamHome: teamMap.c9,
      teamAway: teamMap.g2,
      scheduledAt: new Date(now + 36 * hour),
      bestOf: 3 as const,
      status: MatchStatus.UPCOMING,
      homeScore: 0,
      awayScore: 0,
      featured: true,
      maps: []
    },
    {
      externalId: 'demo_lol_up_tes_hle',
      tournament: tournamentMap['worlds-2026']._id,
      teamHome: teamMap.tes,
      teamAway: teamMap.hle,
      scheduledAt: new Date(now + 48 * hour),
      bestOf: 1 as const,
      status: MatchStatus.UPCOMING,
      homeScore: 0,
      awayScore: 0,
      featured: false,
      maps: []
    },
    {
      externalId: 'demo_lol_fin_t1_hle',
      tournament: tournamentMap['lck-2026']._id,
      teamHome: teamMap.t1,
      teamAway: teamMap.hle,
      scheduledAt: new Date(now - 24 * hour),
      startedAt: new Date(now - 24 * hour),
      finishedAt: new Date(now - 21 * hour),
      bestOf: 3 as const,
      status: MatchStatus.FINISHED,
      homeScore: 2,
      awayScore: 1,
      winner: 'home' as const,
      featured: false,
      maps: [
        { mapNumber: 1, status: MatchStatus.FINISHED, winnerSide: 'home', homeKills: 19, awayKills: 10, durationMinutes: 29, firstBloodSide: 'home', firstTowerSide: 'home', firstDragonSide: 'home', firstBaronSide: 'home' },
        { mapNumber: 2, status: MatchStatus.FINISHED, winnerSide: 'away', homeKills: 11, awayKills: 17, durationMinutes: 35, firstBloodSide: 'away', firstTowerSide: 'away', firstDragonSide: 'away', firstBaronSide: 'away' },
        { mapNumber: 3, status: MatchStatus.FINISHED, winnerSide: 'home', homeKills: 22, awayKills: 13, durationMinutes: 33, firstBloodSide: 'home', firstTowerSide: 'home', firstDragonSide: 'home', firstBaronSide: 'home' }
      ]
    },
    {
      externalId: 'demo_lol_fin_g2_c9',
      tournament: tournamentMap['msi-2026']._id,
      teamHome: teamMap.g2,
      teamAway: teamMap.c9,
      scheduledAt: new Date(now - 48 * hour),
      startedAt: new Date(now - 48 * hour),
      finishedAt: new Date(now - 46 * hour),
      bestOf: 3 as const,
      status: MatchStatus.FINISHED,
      homeScore: 2,
      awayScore: 0,
      winner: 'home' as const,
      featured: false,
      maps: [
        { mapNumber: 1, status: MatchStatus.FINISHED, winnerSide: 'home', homeKills: 21, awayKills: 9, durationMinutes: 28, firstBloodSide: 'home', firstTowerSide: 'home', firstDragonSide: 'home', firstBaronSide: 'home' },
        { mapNumber: 2, status: MatchStatus.FINISHED, winnerSide: 'home', homeKills: 16, awayKills: 11, durationMinutes: 31, firstBloodSide: 'away', firstTowerSide: 'home', firstDragonSide: 'home', firstBaronSide: 'home' }
      ]
    }
  ];

  const createdMatches: any[] = [];
  for (const m of matchesSeed) {
    let matchDoc = await Match.findOne({ externalId: m.externalId });
    if (!matchDoc) {
      matchDoc = await Match.create({
        externalId: m.externalId,
        game: lolGame._id,
        tournament: m.tournament,
        teamHome: m.teamHome._id,
        teamAway: m.teamAway._id,
        scheduledAt: m.scheduledAt,
        startedAt: m.startedAt,
        finishedAt: m.finishedAt,
        bestOf: m.bestOf,
        status: m.status,
        homeScore: m.homeScore,
        awayScore: m.awayScore,
        winner: m.winner || null,
        featured: m.featured,
        liveStats: m.liveStats,
        dataSource: 'demo_seed',
        isSimulated: true
      });

      for (const mp of m.maps) {
        await MatchMap.create({
          match: matchDoc._id,
          mapNumber: mp.mapNumber,
          status: mp.status,
          winnerSide: mp.winnerSide as any,
          winnerTeam: mp.winnerSide === 'home' ? m.teamHome._id : mp.winnerSide === 'away' ? m.teamAway._id : undefined,
          homeKills: mp.homeKills,
          awayKills: mp.awayKills,
          durationMinutes: mp.durationMinutes,
          firstBloodSide: mp.firstBloodSide as any,
          firstTowerSide: mp.firstTowerSide as any,
          firstDragonSide: mp.firstDragonSide as any,
          firstBaronSide: mp.firstBaronSide as any
        });
      }

      const marketStatus = m.status === MatchStatus.FINISHED ? MarketStatus.SETTLED : MarketStatus.OPEN;
      await createMarketsForMatch(matchDoc, m.teamHome, m.teamAway, marketStatus);
    }
    createdMatches.push({ match: matchDoc, home: m.teamHome, away: m.teamAway });
  }

  // 6. Rewards (Daily Bonus, Missions, Achievements, Medals, Streaks)
  const rewardsData = [
    {
      code: 'DAILY_CHECKIN',
      title: 'Bono Diario de Invocador',
      description: 'Reclama 500 KKB Points virtuales cada 24 horas y aumenta tu racha diaria.',
      type: RewardType.DAILY_BONUS,
      pointsReward: 500,
      icon: 'gift',
      badgeColor: '#00D4FF',
      requirementType: 'daily',
      requirementTarget: 1,
      repeatable: true,
      cooldownHours: 24
    },
    {
      code: 'FIRST_BET',
      title: 'Primera Sangre en Apuestas',
      description: 'Realiza tu primera apuesta virtual en cualquier partida de League of Legends.',
      type: RewardType.MISSION,
      pointsReward: 750,
      icon: 'swords',
      badgeColor: '#3B82F6',
      requirementType: 'bets_count',
      requirementTarget: 1,
      repeatable: false,
      cooldownHours: 0
    },
    {
      code: 'FIVE_BETS_GRINDER',
      title: 'Analista de la Grieta',
      description: 'Completa 5 apuestas virtuales en torneos profesionales.',
      type: RewardType.MISSION,
      pointsReward: 1500,
      icon: 'target',
      badgeColor: '#8B5CF6',
      requirementType: 'bets_count',
      requirementTarget: 5,
      repeatable: false,
      cooldownHours: 0
    },
    {
      code: 'FIRST_WIN',
      title: 'Victoria Confirmada',
      description: 'Gana tu primera predicción liquidada.',
      type: RewardType.ACHIEVEMENT,
      pointsReward: 1000,
      icon: 'trophy',
      badgeColor: '#10B981',
      requirementType: 'wins_count',
      requirementTarget: 1,
      repeatable: false,
      cooldownHours: 0
    },
    {
      code: 'COMBO_MASTER',
      title: 'Maestro del Acumulador',
      description: 'Realiza una apuesta combinada (Multiple o Accumulator) de 2+ selecciones.',
      type: RewardType.MEDAL,
      pointsReward: 1200,
      icon: 'flame',
      badgeColor: '#F59E0B',
      requirementType: 'combo_bet',
      requirementTarget: 1,
      repeatable: false,
      cooldownHours: 0
    },
    {
      code: 'WIN_STREAK_3',
      title: 'Racha Imparable (x3)',
      description: 'Consigue 3 predicciones ganadoras consecutivas.',
      type: RewardType.STREAK,
      pointsReward: 2500,
      icon: 'zap',
      badgeColor: '#EC4899',
      requirementType: 'win_streak',
      requirementTarget: 3,
      repeatable: false,
      cooldownHours: 0
    },
    {
      code: 'COMMUNITY_VOICE',
      title: 'Voz de la Arena',
      description: 'Participa enviando al menos 3 mensajes en el chat en directo.',
      type: RewardType.ACTIVITY,
      pointsReward: 400,
      icon: 'message',
      badgeColor: '#06B6D4',
      requirementType: 'chat_messages',
      requirementTarget: 3,
      repeatable: false,
      cooldownHours: 0
    }
  ];

  for (const r of rewardsData) {
    await Reward.findOneAndUpdate({ code: r.code }, { $set: { ...r, active: true } }, { upsert: true, new: true });
  }

  // 7. Chat Rooms (General + Per-match rooms)
  const generalRoom = await ChatRoom.findOneAndUpdate(
    { slug: 'general' },
    {
      $set: {
        slug: 'general',
        name: 'Arena General LoL',
        type: 'general',
        description: 'Chat global de la comunidad KKbets E-Sports.',
        slowModeSeconds: 3,
        active: true
      }
    },
    { upsert: true, new: true }
  );

  for (const item of createdMatches) {
    if (item.match.status === MatchStatus.UPCOMING || item.match.status === MatchStatus.LIVE) {
      await ChatRoom.findOneAndUpdate(
        { slug: `match-${item.match._id}` },
        {
          $set: {
            slug: `match-${item.match._id}`,
            name: `${item.home.shortName} vs ${item.away.shortName}`,
            type: 'match',
            match: item.match._id,
            description: `Chat oficial del partido ${item.home.name} vs ${item.away.name}`,
            slowModeSeconds: 3,
            active: true
          }
        },
        { upsert: true, new: true }
      );
    }
  }

  // 8. Demo Community Players for Leaderboard & Initial Chat
  const userRole = (await Role.findOne({ name: RoleName.USER }))!;
  const demoUsers = [
    { username: 'FakerFanKR', email: 'fakerfan@demo.kkbets', points: 24850, betsPlaced: 28, betsWon: 21, betsLost: 7, totalStaked: 18500, totalWon: 33350, totalLost: 4200, winStreak: 5, bestWinStreak: 7 },
    { username: 'ChovyCS10', email: 'chovycs@demo.kkbets', points: 21400, betsPlaced: 24, betsWon: 17, betsLost: 7, totalStaked: 16000, totalWon: 27400, totalLost: 4800, winStreak: 3, bestWinStreak: 5 },
    { username: 'G2SamuraiEU', email: 'g2samurai@demo.kkbets', points: 18920, betsPlaced: 22, betsWon: 14, betsLost: 8, totalStaked: 14200, totalWon: 23120, totalLost: 5100, winStreak: 2, bestWinStreak: 4 },
    { username: 'BaronStealer', email: 'baronsteal@demo.kkbets', points: 15600, betsPlaced: 19, betsWon: 11, betsLost: 8, totalStaked: 11000, totalWon: 16600, totalLost: 4500, winStreak: 1, bestWinStreak: 3 },
    { username: 'RiftOracle', email: 'riftoracle@demo.kkbets', points: 13250, betsPlaced: 15, betsWon: 9, betsLost: 6, totalStaked: 9000, totalWon: 12250, totalLost: 3400, winStreak: 2, bestWinStreak: 3 }
  ];

  const demoPasswordHash = await bcrypt.hash(crypto.randomBytes(16).toString('hex'), 10);
  let sampleDemoUser: any = null;

  for (const du of demoUsers) {
    let u = await User.findOne({ email: du.email });
    if (!u) {
      u = await User.create({
        email: du.email,
        username: du.username,
        passwordHash: demoPasswordHash,
        role: userRole._id,
        roleName: RoleName.USER,
        admin: false,
        points: du.points,
        avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(du.username)}`,
        bio: 'Jugador competitivo de predicciones LoL (Cuenta Demo)',
        stats: {
          betsPlaced: du.betsPlaced,
          betsWon: du.betsWon,
          betsLost: du.betsLost,
          betsVoid: 0,
          totalStaked: du.totalStaked,
          totalWon: du.totalWon,
          totalLost: du.totalLost,
          sumOdds: du.betsPlaced * 1.92,
          winStreak: du.winStreak,
          bestWinStreak: du.bestWinStreak
        }
      });
      await Wallet.create({
        user: u._id,
        balance: du.points,
        totalStaked: du.totalStaked,
        totalWon: du.totalWon,
        totalLost: du.totalLost,
        currency: 'KKB'
      });
    }
    if (!sampleDemoUser) sampleDemoUser = u;
  }

  // Seed initial welcome messages in General Room if empty
  const existingMsgs = await ChatMessage.countDocuments({ room: generalRoom._id });
  if (existingMsgs === 0 && sampleDemoUser) {
    const adminUser = await User.findOne({ roleName: { $in: [RoleName.ADMIN, RoleName.SUPER_ADMIN] } });
    await ChatMessage.insertMany([
      {
        room: generalRoom._id,
        user: (adminUser || sampleDemoUser)._id,
        content: '¡Bienvenidos a KKbets E-Sports! Todos los puntos (KKB) son 100% virtuales sin valor monetario. ¡Suerte en sus predicciones de LoL!'
      },
      {
        room: generalRoom._id,
        user: sampleDemoUser._id,
        content: '¡T1 vs Gen.G está empatado 1-1 en vivo! ¿Quién se lleva el Mapa 3?'
      }
    ]);
  }
}

if (require.main === module) {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/KKBetsEsports';
  connectDatabase(uri)
    .then(async () => {
      console.log('[SEED] Connected to MongoDB:', uri);
      await runSeed();
      console.log('[SEED] KKbets E-Sports database seeded successfully!');
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch((err) => {
      console.error('[SEED] Failed:', err);
      process.exit(1);
    });
}
