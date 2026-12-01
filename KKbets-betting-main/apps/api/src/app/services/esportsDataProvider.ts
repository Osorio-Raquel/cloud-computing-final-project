import axios from 'axios';

export interface ExternalMatchSummary {
  externalId: string;
  league: string;
  tournamentName: string;
  homeTeamName: string;
  homeShortName: string;
  awayTeamName: string;
  awayShortName: string;
  scheduledAt: Date;
  bestOf: 1 | 3 | 5;
  status: 'upcoming' | 'live' | 'finished';
  homeScore: number;
  awayScore: number;
  source: 'demo_seed' | 'riot_api' | 'pandascore' | 'manual';
  isSimulated: boolean;
}

export interface IEsportsDataProvider {
  readonly providerName: string;
  readonly isConfigured: boolean;
  fetchUpcomingMatches(): Promise<ExternalMatchSummary[]>;
  healthCheck(): Promise<{ ok: boolean; provider: string; mode: string; detail: string }>;
}

/**
 * PandaScore Official REST API Provider (supports League of Legends professional tournaments).
 * Activates automatically when PANDASCORE_API_KEY is configured in environment variables.
 */
class PandaScoreProvider implements IEsportsDataProvider {
  readonly providerName = 'pandascore';
  private readonly apiKey = process.env.PANDASCORE_API_KEY || '';
  private readonly baseUrl = 'https://api.pandascore.co/lol';

  get isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey.trim().length > 10);
  }

  async fetchUpcomingMatches(): Promise<ExternalMatchSummary[]> {
    if (!this.isConfigured) return [];
    const response = await axios.get(`${this.baseUrl}/matches/upcoming`, {
      headers: { Authorization: `Bearer ${this.apiKey}` },
      params: { per_page: 15 },
      timeout: 8000
    });
    const items = Array.isArray(response.data) ? response.data : [];
    return items
      .filter((m: any) => m.opponents && m.opponents.length >= 2)
      .map((m: any) => ({
        externalId: `ps_${m.id}`,
        league: m.league?.name || 'Other',
        tournamentName: m.tournament?.name || m.serie?.full_name || 'Pro Tournament',
        homeTeamName: m.opponents[0]?.opponent?.name || 'TBD Home',
        homeShortName: m.opponents[0]?.opponent?.acronym || 'HOM',
        awayTeamName: m.opponents[1]?.opponent?.name || 'TBD Away',
        awayShortName: m.opponents[1]?.opponent?.acronym || 'AWY',
        scheduledAt: new Date(m.scheduled_at || Date.now() + 3600000),
        bestOf: (m.number_of_games === 5 ? 5 : m.number_of_games === 1 ? 1 : 3) as 1 | 3 | 5,
        status: m.status === 'running' ? 'live' : m.status === 'finished' ? 'finished' : 'upcoming',
        homeScore: m.results?.[0]?.score || 0,
        awayScore: m.results?.[1]?.score || 0,
        source: 'pandascore' as const,
        isSimulated: false
      }));
  }

  async healthCheck() {
    if (!this.isConfigured) {
      return {
        ok: false,
        provider: this.providerName,
        mode: 'unconfigured',
        detail: 'Set PANDASCORE_API_KEY in environment variables to enable live PandaScore feed.'
      };
    }
    try {
      await axios.get(`${this.baseUrl}/leagues`, {
        headers: { Authorization: `Bearer ${this.apiKey}` },
        params: { per_page: 1 },
        timeout: 5000
      });
      return { ok: true, provider: this.providerName, mode: 'live', detail: 'Connected to PandaScore LoL API.' };
    } catch (err: any) {
      return { ok: false, provider: this.providerName, mode: 'error', detail: err?.message || 'Connection failed' };
    }
  }
}

/**
 * Riot Games Developer API Adapter.
 * Note: Standard Riot Developer keys provide Summoner/Match-v5/League-v4 player endpoints;
 * official esports schedule feeds require Riot Esports partnership or PandaScore.
 */
class RiotApiProvider implements IEsportsDataProvider {
  readonly providerName = 'riot_api';
  private readonly apiKey = process.env.RIOT_API_KEY || '';
  private readonly region = process.env.RIOT_REGION || 'euw1';

  get isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey.trim().length > 10);
  }

  async fetchUpcomingMatches(): Promise<ExternalMatchSummary[]> {
    // Public Riot Developer API does not expose pro tournament schedules directly;
    // returns empty list so the service falls back safely to Demo/Manual mode.
    return [];
  }

  async healthCheck() {
    if (!this.isConfigured) {
      return {
        ok: false,
        provider: this.providerName,
        mode: 'unconfigured',
        detail: 'Set RIOT_API_KEY in environment variables to query Riot Games Developer API.'
      };
    }
    try {
      await axios.get(`https://${this.region}.api.riotgames.com/lol/status/v4/platform-data`, {
        headers: { 'X-Riot-Token': this.apiKey },
        timeout: 5000
      });
      return { ok: true, provider: this.providerName, mode: 'live', detail: `Riot API (${this.region}) reachable.` };
    } catch (err: any) {
      return { ok: false, provider: this.providerName, mode: 'error', detail: err?.message || 'Riot API unreachable' };
    }
  }
}

/**
 * Demo Seed Provider (Default when no external API keys are configured).
 * Ensures the entire KKbets E-Sports platform runs 100% offline/locally with clearly marked simulated data.
 */
class DemoSeedProvider implements IEsportsDataProvider {
  readonly providerName = 'demo_seed';
  readonly isConfigured = true;

  async fetchUpcomingMatches(): Promise<ExternalMatchSummary[]> {
    return [];
  }

  async healthCheck() {
    return {
      ok: true,
      provider: this.providerName,
      mode: 'demo',
      detail: 'Running in DEMO mode with realistic simulated LoL Esports tournament data (isSimulated: true).'
    };
  }
}

export class EsportsDataService {
  private readonly provider: IEsportsDataProvider;

  constructor() {
    const requested = (process.env.ESPORTS_DATA_PROVIDER || 'auto').toLowerCase();
    const panda = new PandaScoreProvider();
    const riot = new RiotApiProvider();
    const demo = new DemoSeedProvider();

    if (requested === 'pandascore' && panda.isConfigured) {
      this.provider = panda;
    } else if (requested === 'riot' && riot.isConfigured) {
      this.provider = riot;
    } else if (requested === 'auto' && panda.isConfigured) {
      this.provider = panda;
    } else {
      this.provider = demo;
    }
  }

  getActiveProvider(): IEsportsDataProvider {
    return this.provider;
  }

  async getStatus() {
    return this.provider.healthCheck();
  }
}

export const esportsDataService = new EsportsDataService();
