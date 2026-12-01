import React, { useEffect, useState } from 'react';
import { Swords, Filter } from 'lucide-react';
import { IMatchDTO, MatchStatus } from '@kkbets/api-interfaces';
import axiosConfig from '../../utilities/axiosConfig';
import MatchCard from '../../features/esports/MatchCard';
import {
  Card,
  Grid,
  PageHeader,
  PageSubtitle,
  PageTitle,
  SecondaryButton,
  TabBar
} from '../../components/EsportsUI/EsportsStyles';

export default function MatchesPage() {
  const [matches, setMatches] = useState<IMatchDTO[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [leagueFilter, setLeagueFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const params: Record<string, string> = {};
        if (statusFilter !== 'all') params.status = statusFilter;
        if (leagueFilter !== 'ALL') params.league = leagueFilter;
        const res = await axiosConfig.get<IMatchDTO[]>('/esports/matches', { params });
        setMatches(res.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [statusFilter, leagueFilter]);

  return (
    <div>
      <PageHeader>
        <div>
          <PageTitle>
            <Swords size={26} /> Partidas de League of Legends
          </PageTitle>
          <PageSubtitle>
            Selecciona cualquier cuota para añadirla a tu Bet Slip o abre una partida para ver sus 12 mercados completos.
          </PageSubtitle>
        </div>
      </PageHeader>

      <TabBar>
        {[
          { key: 'all', label: 'Todas' },
          { key: MatchStatus.LIVE, label: 'En Directo' },
          { key: MatchStatus.UPCOMING, label: 'Próximas' },
          { key: MatchStatus.FINISHED, label: 'Finalizadas' }
        ].map((t) => (
          <SecondaryButton key={t.key} $active={statusFilter === t.key} onClick={() => setStatusFilter(t.key)}>
            {t.label}
          </SecondaryButton>
        ))}

        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <Filter size={15} color="#94a3b8" />
          {['ALL', 'LCK', 'LPL', 'LEC', 'LCS', 'MSI', 'Worlds'].map((lg) => (
            <SecondaryButton key={lg} $size="sm" $active={leagueFilter === lg} onClick={() => setLeagueFilter(lg)}>
              {lg === 'ALL' ? 'Todas Ligas' : lg}
            </SecondaryButton>
          ))}
        </div>
      </TabBar>

      {loading ? (
        <Card>Cargando partidas...</Card>
      ) : matches.length === 0 ? (
        <Card>No hay partidas que coincidan con los filtros seleccionados.</Card>
      ) : (
        <Grid $cols="repeat(auto-fit, minmax(340px, 1fr))">
          {matches.map((m) => (
            <MatchCard key={m._id} match={m} />
          ))}
        </Grid>
      )}
    </div>
  );
}
