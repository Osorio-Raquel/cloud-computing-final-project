import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import styled from 'styled-components';
import { Clock, ChevronRight, Lock, Flame } from 'lucide-react';
import { IMatchDTO, MarketStatus, MarketType, MatchStatus } from '@kkbets/api-interfaces';

import { BetSlipState, toggleBetSelection } from '../../store/betSlipSlice';
import { Badge, Card, LiveDot, OddsButton } from '../../components/EsportsUI/EsportsStyles';

const MatchWrapper = styled(Card)`
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px 18px;
`;

const MetaRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 0.78rem;
  color: #94a3b8;
`;

const TeamsRow = styled.div`
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 12px;
`;

const TeamSide = styled.div<{ $align?: 'left' | 'right' }>`
  display: flex;
  align-items: center;
  gap: 10px;
  flex-direction: ${(p) => (p.$align === 'right' ? 'row-reverse' : 'row')};
  text-align: ${(p) => (p.$align === 'right' ? 'right' : 'left')};

  img {
    width: 40px;
    height: 40px;
    border-radius: 10px;
    border: 1px solid rgba(59, 130, 246, 0.25);
    background: #0a0f1e;
    object-fit: cover;
  }

  .name {
    font-weight: 700;
    font-size: 0.96rem;
    color: #f8fafc;
  }

  .sub {
    font-size: 0.74rem;
    color: #94a3b8;
  }
`;

const ScoreBox = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 6px 12px;
  border-radius: 10px;
  background: rgba(6, 9, 19, 0.75);
  border: 1px solid rgba(59, 130, 246, 0.2);

  .score {
    font-family: 'JetBrains Mono', monospace;
    font-size: 1.15rem;
    font-weight: 700;
    color: #f8fafc;
  }

  .bo {
    font-size: 0.68rem;
    color: #00d4ff;
    font-weight: 700;
  }
`;

const OddsRow = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
`;

export default function MatchCard({ match }: { match: IMatchDTO }) {
  const dispatch = useDispatch();
  const selectedIds = useSelector<{ betSlip: BetSlipState }, string[]>((s) =>
    s.betSlip.items.map((i) => i.selectionId)
  );

  const winnerMarket = match.markets?.find((m) => m.type === MarketType.MATCH_WINNER);
  const isBettable =
    (match.status === MatchStatus.UPCOMING || match.status === MatchStatus.LIVE) &&
    winnerMarket?.status === MarketStatus.OPEN;

  const formattedDate = new Date(match.scheduledAt).toLocaleString('es-ES', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });

  const matchTitle = `${match.teamHome?.shortName || 'HOME'} vs ${match.teamAway?.shortName || 'AWAY'}`;

  return (
    <MatchWrapper $glow={match.status === MatchStatus.LIVE || match.featured}>
      <MetaRow>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Badge $variant="blue">{match.tournament?.league || 'LoL'}</Badge>
          <span style={{ color: '#cbd5e1', fontWeight: 600 }}>{match.tournament?.name}</span>
          {match.isSimulated && <Badge $variant="slate">DEMO</Badge>}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {match.status === MatchStatus.LIVE ? (
            <Badge $variant="red">
              <LiveDot /> EN DIRECTO · Mapa {match.liveStats?.currentMap || 1}
            </Badge>
          ) : match.status === MatchStatus.FINISHED ? (
            <Badge $variant="green">FINALIZADA</Badge>
          ) : match.status === MatchStatus.CANCELLED ? (
            <Badge $variant="amber">CANCELADA</Badge>
          ) : (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Clock size={13} /> {formattedDate}
            </span>
          )}
        </div>
      </MetaRow>

      <TeamsRow>
        <TeamSide>
          <img src={match.teamHome?.logoUrl} alt={match.teamHome?.name} />
          <div>
            <div className="name">{match.teamHome?.name}</div>
            <div className="sub">
              {match.teamHome?.league} · {match.teamHome?.winRate}% WR
            </div>
          </div>
        </TeamSide>

        <ScoreBox>
          {match.status === MatchStatus.UPCOMING ? (
            <span className="score" style={{ color: '#64748b', fontSize: '0.95rem' }}>
              VS
            </span>
          ) : (
            <span className="score">
              {match.homeScore} : {match.awayScore}
            </span>
          )}
          <span className="bo">BO{match.bestOf}</span>
        </ScoreBox>

        <TeamSide $align="right">
          <img src={match.teamAway?.logoUrl} alt={match.teamAway?.name} />
          <div>
            <div className="name">{match.teamAway?.name}</div>
            <div className="sub">
              {match.teamAway?.league} · {match.teamAway?.winRate}% WR
            </div>
          </div>
        </TeamSide>
      </TeamsRow>

      {match.status === MatchStatus.LIVE && match.liveStats && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
            padding: '8px 12px',
            borderRadius: 8,
            background: 'rgba(244, 63, 94, 0.08)',
            border: '1px solid rgba(244, 63, 94, 0.22)',
            fontSize: '0.76rem',
            color: '#fda4af'
          }}
        >
          <span>
            <Flame size={13} style={{ verticalAlign: 'middle' }} /> Kills: {match.liveStats.killsHome} -{' '}
            {match.liveStats.killsAway}
          </span>
          <span>
            Dragones: {match.liveStats.dragonsHome}-{match.liveStats.dragonsAway} · Barones:{' '}
            {match.liveStats.baronsHome}-{match.liveStats.baronsAway}
          </span>
          <span>Duración: {match.liveStats.durationMinutes} min</span>
        </div>
      )}

      {winnerMarket && winnerMarket.selections?.length > 0 && (
        <OddsRow>
          {winnerMarket.selections.map((sel) => {
            const isSelected = selectedIds.includes(sel._id);
            return (
              <OddsButton
                key={sel._id}
                $selected={isSelected}
                disabled={!isBettable}
                onClick={() =>
                  dispatch(
                    toggleBetSelection({
                      matchId: match._id,
                      matchTitle,
                      tournamentName: match.tournament?.name || 'LoL Esports',
                      marketId: winnerMarket._id,
                      marketType: winnerMarket.type,
                      marketName: winnerMarket.name,
                      selectionId: sel._id,
                      selectionKey: sel.key,
                      selectionLabel: sel.label,
                      odds: sel.odds
                    })
                  )
                }
              >
                <span className="sel-label">{sel.label}</span>
                <span className="sel-odds">
                  {isBettable ? sel.odds.toFixed(2) : <Lock size={13} />}
                </span>
              </OddsButton>
            );
          })}
        </OddsRow>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem' }}>
        <span style={{ color: '#64748b' }}>
          {match.markets?.length || 12} mercados disponibles (First Blood, Barón, Mapas...)
        </span>
        <Link
          to={`/matches/${match._id}`}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            color: '#00d4ff',
            fontWeight: 600
          }}
        >
          Ver todos los mercados <ChevronRight size={15} />
        </Link>
      </div>
    </MatchWrapper>
  );
}
