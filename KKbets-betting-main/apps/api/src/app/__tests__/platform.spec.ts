import * as mongoose from 'mongoose';
import * as request from 'supertest';
import { MatchStatus, RoleName } from '@kkbets/api-interfaces';
import { createApp } from '../createApp';
import { runSeed } from '../database/seed';
import { User } from '../models/User';
import { Wallet } from '../models/Wallet';

const TEST_DB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/KKBetsEsports_Test';

describe('KKbets E-Sports Platform — Backend Integration & Security Suite', () => {
  const app = createApp();
  let userToken = '';
  let adminToken = '';
  let upcomingMatch: any;
  let secondUpcomingMatch: any;
  let finishedMatch: any;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.INITIAL_VIRTUAL_POINTS = '10000';
    process.env.ADMIN_EMAIL = 'testadmin@kkbets.esports';
    process.env.ADMIN_PASSWORD = 'AdminTestPassword123!';

    await mongoose.connect(TEST_DB_URI);
    await mongoose.connection.db.dropDatabase();
    await runSeed();

    // Log in seeded admin
    const adminLogin = await request(app).post('/api/auth/login').send({
      identifier: 'testadmin@kkbets.esports',
      password: 'AdminTestPassword123!'
    });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.token;
  }, 30000);

  afterAll(async () => {
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  });

  test('GET /api/health returns connected status and active provider', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
    expect(res.body.esportsProvider).toBeDefined();
  });

  test('POST /api/auth/register creates user with 10,000 KKB virtual points and rejects duplicates', async () => {
    const res = await request(app).post('/api/auth/register').send({
      username: 'TestSummoner',
      email: 'summoner@kkbets.test',
      password: 'Password123!'
    });
    expect(res.status).toBe(201);
    expect(res.body.user.points).toBe(10000);
    expect(res.body.user.role).toBe(RoleName.USER);
    expect(res.body.token).toBeTruthy();
    userToken = res.body.token;

    const dup = await request(app).post('/api/auth/register').send({
      username: 'AnotherName',
      email: 'summoner@kkbets.test',
      password: 'Password123!'
    });
    expect(dup.status).toBe(409);
  });

  test('POST /api/auth/login validates password and GET /api/auth/me returns profile', async () => {
    const bad = await request(app).post('/api/auth/login').send({
      identifier: 'summoner@kkbets.test',
      password: 'WrongPassword'
    });
    expect(bad.status).toBe(401);

    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${userToken}`);
    expect(me.status).toBe(200);
    expect(me.body.username).toBe('TestSummoner');
  });

  test('RBAC: normal user is blocked (403) from admin routes while admin succeeds (200)', async () => {
    const forbidden = await request(app).get('/api/admin/overview').set('Authorization', `Bearer ${userToken}`);
    expect(forbidden.status).toBe(403);

    const ok = await request(app).get('/api/admin/overview').set('Authorization', `Bearer ${adminToken}`);
    expect(ok.status).toBe(200);
    expect(ok.body.totalTeams).toBeGreaterThanOrEqual(8);
  });

  test('E-Sports API serves LoL teams, tournaments, and matches with all 12 betting markets', async () => {
    const [teamsRes, toursRes, matchesRes] = await Promise.all([
      request(app).get('/api/esports/teams'),
      request(app).get('/api/esports/tournaments'),
      request(app).get('/api/esports/matches')
    ]);

    expect(teamsRes.status).toBe(200);
    expect(teamsRes.body.length).toBeGreaterThanOrEqual(8);
    expect(teamsRes.body.some((t: any) => t.name === 'T1')).toBe(true);

    expect(toursRes.status).toBe(200);
    expect(toursRes.body.length).toBeGreaterThanOrEqual(6);

    expect(matchesRes.status).toBe(200);
    const upcoming = matchesRes.body.filter((m: any) => m.status === MatchStatus.UPCOMING);
    expect(upcoming.length).toBeGreaterThanOrEqual(2);
    upcomingMatch = upcoming[0];
    secondUpcomingMatch = upcoming[1];
    finishedMatch = matchesRes.body.find((m: any) => m.status === MatchStatus.FINISHED);

    expect(upcomingMatch.markets.length).toBe(12);
  });

  test('Betting Engine: places single bet, computes odds server-side, prevents overspend & double-submit', async () => {
    const winnerMarket = upcomingMatch.markets.find((m: any) => m.type === 'MATCH_WINNER');
    const homeSel = winnerMarket.selections.find((s: any) => s.key === 'HOME');

    // 1. Overspend rejected (balance is 10,000)
    const overspend = await request(app)
      .post('/api/bets')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ stake: 50000, selections: [{ selectionId: homeSel._id }] });
    expect(overspend.status).toBe(400);

    // 2. Closed/finished match bet rejected
    const finSel = finishedMatch.markets[0].selections[0];
    const closedBet = await request(app)
      .post('/api/bets')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ stake: 100, selections: [{ selectionId: finSel._id }] });
    expect(closedBet.status).toBe(400);

    // 3. Valid bet with idempotencyKey
    const idemp = 'test-idempotency-key-001';
    const betRes = await request(app)
      .post('/api/bets')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        stake: 500,
        idempotencyKey: idemp,
        selections: [{ selectionId: homeSel._id }]
      });
    expect(betRes.status).toBe(201);
    expect(betRes.body.bet.totalOdds).toBe(homeSel.odds);
    expect(betRes.body.bet.potentialPayout).toBe(Math.round(500 * homeSel.odds));
    expect(betRes.body.walletBalance).toBe(9500);

    // 4. Duplicate idempotencyKey does NOT charge twice
    const dupRes = await request(app)
      .post('/api/bets')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        stake: 500,
        idempotencyKey: idemp,
        selections: [{ selectionId: homeSel._id }]
      });
    expect(dupRes.status).toBe(200);
    expect(dupRes.body.deduplicated).toBe(true);

    const walletRes = await request(app).get('/api/wallet').set('Authorization', `Bearer ${userToken}`);
    expect(walletRes.body.balance).toBe(9500);
  });

  test('Settlement Engine: settles match, pays winner once (idempotent), and refunds voided match', async () => {
    const winnerMarket = upcomingMatch.markets.find((m: any) => m.type === 'MATCH_WINNER');
    const homeSel = winnerMarket.selections.find((s: any) => s.key === 'HOME');
    const expectedPayout = Math.round(500 * homeSel.odds);

    // Admin records HOME victory (2-0)
    const settleRes = await request(app)
      .post(`/api/admin/matches/${upcomingMatch._id}/result`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ homeScore: 2, awayScore: 0 });
    expect(settleRes.status).toBe(200);
    expect(settleRes.body.totalSettledBets).toBeGreaterThanOrEqual(1);

    const walletAfterWin = await request(app).get('/api/wallet').set('Authorization', `Bearer ${userToken}`);
    expect(walletAfterWin.body.balance).toBe(9500 + expectedPayout);

    // Calling settle again must NOT double-pay!
    const repeatSettle = await request(app)
      .post(`/api/admin/matches/${upcomingMatch._id}/result`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ homeScore: 2, awayScore: 0 });
    expect(repeatSettle.status).toBe(200);
    expect(repeatSettle.body.totalSettledBets).toBe(0);

    const walletStillSame = await request(app).get('/api/wallet').set('Authorization', `Bearer ${userToken}`);
    expect(walletStillSame.body.balance).toBe(9500 + expectedPayout);

    // Place a bet on second match and VOID/CANCEL it -> exact stake refunded!
    const m2Sel = secondUpcomingMatch.markets[0].selections[0];
    const bet2 = await request(app)
      .post('/api/bets')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ stake: 300, selections: [{ selectionId: m2Sel._id }] });
    expect(bet2.status).toBe(201);

    const voidRes = await request(app)
      .post(`/api/admin/matches/${secondUpcomingMatch._id}/void`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(voidRes.status).toBe(200);

    const walletAfterRefund = await request(app).get('/api/wallet').set('Authorization', `Bearer ${userToken}`);
    expect(walletAfterRefund.body.balance).toBe(9500 + expectedPayout);
  });

  test('Rewards & Ranking: claims daily bonus once, blocks duplicate claim, and computes leaderboard', async () => {
    const claim1 = await request(app)
      .post('/api/rewards/DAILY_CHECKIN/claim')
      .set('Authorization', `Bearer ${userToken}`);
    expect(claim1.status).toBe(200);
    expect(claim1.body.pointsAwarded).toBeGreaterThanOrEqual(500);

    // Second claim same day must fail!
    const claim2 = await request(app)
      .post('/api/rewards/DAILY_CHECKIN/claim')
      .set('Authorization', `Bearer ${userToken}`);
    expect(claim2.status).toBe(400);

    const lb = await request(app).get('/api/leaderboard?period=global');
    expect(lb.status).toBe(200);
    expect(lb.body.entries.length).toBeGreaterThan(0);
  });

  test('Chat: sends message under authenticated user, enforces anti-spam, allows admin deletion', async () => {
    const msgRes = await request(app)
      .post('/api/chat/rooms/general/messages')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ content: 'Vamos T1 en el Mapa 3!' });
    expect(msgRes.status).toBe(201);
    expect(msgRes.body.user.username).toBe('TestSummoner');

    // Immediate second message blocked by anti-spam (429)
    const spamRes = await request(app)
      .post('/api/chat/rooms/general/messages')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ content: 'Spam!' });
    expect(spamRes.status).toBe(429);

    // Admin can moderate/delete the message
    const delRes = await request(app)
      .delete(`/api/chat/messages/${msgRes.body._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
  });
});
