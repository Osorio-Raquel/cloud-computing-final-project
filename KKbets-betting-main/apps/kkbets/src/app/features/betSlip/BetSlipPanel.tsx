import React, { useContext, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import { Trash2, X, Ticket, ShieldCheck, AlertCircle, CheckCircle2, Sparkles } from 'lucide-react';
import { BetCategory } from '@kkbets/api-interfaces';

import {
  BetSlipState,
  clearBetSlip,
  removeBetSelection,
  setBetCategory,
  setBetStake
} from '../../store/betSlipSlice';
import { AuthContext } from '../../context/AuthContext';
import axiosConfig from '../../utilities/axiosConfig';
import { Badge, Input, NoticeBanner, PrimaryButton, SecondaryButton } from '../../components/EsportsUI/EsportsStyles';

const SlipContainer = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  background: linear-gradient(180deg, #0d1528 0%, #080d1a 100%);
  border-left: 1px solid rgba(59, 130, 246, 0.18);
`;

const SlipHeader = styled.div`
  padding: 16px 18px;
  border-bottom: 1px solid rgba(59, 130, 246, 0.16);
  display: flex;
  align-items: center;
  justify-content: space-between;

  .title {
    display: flex;
    align-items: center;
    gap: 8px;
    font-family: 'Space Grotesk', sans-serif;
    font-weight: 700;
    font-size: 1rem;
    color: #f8fafc;
  }
`;

const SlipBody = styled.div`
  flex: 1;
  overflow-y: auto;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const SelectionCard = styled.div`
  background: rgba(19, 28, 49, 0.9);
  border: 1px solid rgba(59, 130, 246, 0.22);
  border-radius: 12px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;

  .top-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
  }

  .match-name {
    font-size: 0.76rem;
    color: #94a3b8;
    font-weight: 600;
  }

  .market-name {
    font-size: 0.74rem;
    color: #8b5cf6;
    font-weight: 600;
  }

  .bottom-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 2px;
  }

  .pick {
    font-size: 0.88rem;
    font-weight: 700;
    color: #f8fafc;
  }

  .odds {
    font-family: 'JetBrains Mono', monospace;
    font-weight: 700;
    color: #00d4ff;
    background: rgba(0, 212, 255, 0.12);
    padding: 2px 8px;
    border-radius: 6px;
    font-size: 0.84rem;
  }
`;

const SlipFooter = styled.div`
  padding: 16px;
  border-top: 1px solid rgba(59, 130, 246, 0.18);
  background: rgba(6, 9, 19, 0.92);
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const QuickStakes = styled.div`
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
`;

const SummaryRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.85rem;
  color: #94a3b8;

  strong {
    font-family: 'JetBrains Mono', monospace;
    color: #f8fafc;
  }

  .payout {
    color: #34d399;
    font-size: 1.05rem;
  }
`;

const EmptyBox = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 36px 20px;
  color: #64748b;
  gap: 10px;

  svg {
    color: #3b82f6;
    opacity: 0.55;
  }
`;

export default function BetSlipPanel({ onCloseMobile }: { onCloseMobile?: () => void }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { isLogged, userData, updateBalanceLocal, refreshUser } = useContext(AuthContext);
  const betSlip = useSelector<{ betSlip: BetSlipState }, BetSlipState>((s) => s.betSlip);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handlePlaceBet = async () => {
    setErrorMsg('');
    setSuccessMsg('');

    if (!isLogged) {
      navigate('/login');
      onCloseMobile?.();
      return;
    }

    if (betSlip.items.length === 0) return;
    if (betSlip.stake < 10) {
      setErrorMsg('La apuesta mínima es de 10 KKB Points.');
      return;
    }

    setSubmitting(true);
    try {
      const idempotencyKey = `bet_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      const res = await axiosConfig.post('/bets', {
        stake: betSlip.stake,
        betType: betSlip.betType,
        idempotencyKey,
        selections: betSlip.items.map((i) => ({ selectionId: i.selectionId }))
      });

      if (typeof res.data.walletBalance === 'number') {
        updateBalanceLocal(res.data.walletBalance);
      } else {
        await refreshUser();
      }

      dispatch(clearBetSlip());
      setSuccessMsg(
        `¡Boleto confirmado! Ganancia potencial: ${res.data.bet?.potentialPayout?.toLocaleString() || betSlip.potentialPayout.toLocaleString()} KKB`
      );
      setTimeout(() => setSuccessMsg(''), 5000);
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.error || 'Error al confirmar la apuesta.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SlipContainer>
      <SlipHeader>
        <div className="title">
          <Ticket size={18} color="#00d4ff" />
          <span>Bet Slip</span>
          <Badge $variant="cyan">{betSlip.items.length}</Badge>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {betSlip.items.length > 0 && (
            <SecondaryButton $size="sm" onClick={() => dispatch(clearBetSlip())} title="Limpiar boleto">
              <Trash2 size={14} />
            </SecondaryButton>
          )}
          {onCloseMobile && (
            <SecondaryButton $size="sm" onClick={onCloseMobile}>
              <X size={15} />
            </SecondaryButton>
          )}
        </div>
      </SlipHeader>

      <SlipBody>
        {errorMsg && (
          <NoticeBanner $variant="error" style={{ marginBottom: 4 }}>
            <AlertCircle size={16} />
            <span>{errorMsg}</span>
          </NoticeBanner>
        )}
        {successMsg && (
          <NoticeBanner $variant="success" style={{ marginBottom: 4 }}>
            <CheckCircle2 size={16} />
            <span>{successMsg}</span>
          </NoticeBanner>
        )}

        {betSlip.items.length === 0 ? (
          <EmptyBox>
            <Sparkles size={36} />
            <div style={{ color: '#cbd5e1', fontWeight: 600 }}>Tu boleto está vacío</div>
            <div style={{ fontSize: '0.82rem' }}>
              Haz clic en cualquier cuota de League of Legends para añadir selecciones individuales o combinadas.
            </div>
          </EmptyBox>
        ) : (
          <>
            {betSlip.items.length >= 2 && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 4 }}>
                <SecondaryButton
                  $size="sm"
                  $active={betSlip.betType === BetCategory.MULTIPLE}
                  onClick={() => dispatch(setBetCategory(BetCategory.MULTIPLE))}
                >
                  Multiple
                </SecondaryButton>
                <SecondaryButton
                  $size="sm"
                  $active={betSlip.betType === BetCategory.ACCUMULATOR}
                  onClick={() => dispatch(setBetCategory(BetCategory.ACCUMULATOR))}
                >
                  Accumulator
                </SecondaryButton>
              </div>
            )}

            {betSlip.items.map((item) => (
              <SelectionCard key={item.selectionId}>
                <div className="top-row">
                  <div>
                    <div className="match-name">{item.matchTitle}</div>
                    <div className="market-name">{item.marketName}</div>
                  </div>
                  <button
                    onClick={() => dispatch(removeBetSelection(item.selectionId))}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#64748b',
                      cursor: 'pointer',
                      padding: 2
                    }}
                    aria-label="Eliminar selección"
                  >
                    <X size={15} />
                  </button>
                </div>
                <div className="bottom-row">
                  <span className="pick">{item.selectionLabel}</span>
                  <span className="odds">{item.odds.toFixed(2)}</span>
                </div>
              </SelectionCard>
            ))}
          </>
        )}
      </SlipBody>

      <SlipFooter>
        {betSlip.items.length > 0 && (
          <>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', color: '#94a3b8', marginBottom: 6 }}>
                <span>Puntos a apostar (KKB)</span>
                {isLogged && <span>Disp: {userData?.points?.toLocaleString() || 0}</span>}
              </div>
              <Input
                type="number"
                min={10}
                max={userData?.points || 100000}
                value={betSlip.stake || ''}
                onChange={(e) => dispatch(setBetStake(Number(e.target.value)))}
                placeholder="Cantidad KKB"
              />
            </div>

            <QuickStakes>
              {[50, 100, 500, 1000].map((v) => (
                <SecondaryButton key={v} $size="sm" onClick={() => dispatch(setBetStake(v))}>
                  {v}
                </SecondaryButton>
              ))}
            </QuickStakes>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 4 }}>
              <SummaryRow>
                <span>Tipo de boleto</span>
                <Badge $variant="purple">{betSlip.betType.toUpperCase()}</Badge>
              </SummaryRow>
              <SummaryRow>
                <span>Cuota combinada</span>
                <strong>{betSlip.totalOdds.toFixed(2)}x</strong>
              </SummaryRow>
              <SummaryRow>
                <span>Ganancia potencial</span>
                <strong className="payout">{betSlip.potentialPayout.toLocaleString()} KKB</strong>
              </SummaryRow>
            </div>
          </>
        )}

        <PrimaryButton
          $full
          disabled={betSlip.items.length === 0 || submitting}
          onClick={handlePlaceBet}
        >
          <ShieldCheck size={17} />
          {submitting
            ? 'Validando en servidor...'
            : !isLogged
            ? 'Inicia sesión para apostar'
            : `Confirmar Apuesta (${betSlip.stake.toLocaleString()} KKB)`}
        </PrimaryButton>

        <div style={{ fontSize: '0.7rem', color: '#64748b', textAlign: 'center' }}>
          Moneda 100% virtual (KKB Points) · Sin valor monetario · Cuotas verificadas en backend
        </div>
      </SlipFooter>
    </SlipContainer>
  );
}
