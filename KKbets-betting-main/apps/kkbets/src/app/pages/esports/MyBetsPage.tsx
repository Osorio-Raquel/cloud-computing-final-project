import React, { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, Wallet, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { BetStatus, IBetDTO, IWalletDTO, IWalletTransactionDTO } from '@kkbets/api-interfaces';

import { AuthContext } from '../../context/AuthContext';
import axiosConfig from '../../utilities/axiosConfig';
import {
  Badge,
  Card,
  Grid,
  PageHeader,
  PageSubtitle,
  PageTitle,
  PrimaryButton,
  SecondaryButton,
  StatCard,
  StatLabel,
  StatValue,
  TabBar,
  Table,
  TableWrapper
} from '../../components/EsportsUI/EsportsStyles';

export default function MyBetsPage() {
  const { isLogged } = useContext(AuthContext);
  const [view, setView] = useState<'bets' | 'wallet'>('bets');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [bets, setBets] = useState<IBetDTO[]>([]);
  const [wallet, setWallet] = useState<IWalletDTO | null>(null);
  const [transactions, setTransactions] = useState<IWalletTransactionDTO[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isLogged) {
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all([
      axiosConfig.get<IBetDTO[]>('/bets/my'),
      axiosConfig.get<IWalletDTO>('/wallet'),
      axiosConfig.get<IWalletTransactionDTO[]>('/wallet/transactions')
    ])
      .then(([bRes, wRes, txRes]) => {
        setBets(bRes.data);
        setWallet(wRes.data);
        setTransactions(txRes.data);
      })
      .finally(() => setLoading(false));
  }, [isLogged]);

  if (!isLogged) {
    return (
      <Card style={{ textAlign: 'center', padding: 40 }}>
        <h2>Inicia sesión para ver tus apuestas y monedero</h2>
        <p style={{ color: '#94a3b8', margin: '10px 0 20px' }}>
          Consulta tus boletos pendientes, resultados liquidados y cada movimiento de KKB Points.
        </p>
        <Link to="/login">
          <PrimaryButton>Iniciar Sesión</PrimaryButton>
        </Link>
      </Card>
    );
  }

  const filteredBets = statusFilter === 'all' ? bets : bets.filter((b) => b.status === statusFilter);

  return (
    <div>
      <PageHeader>
        <div>
          <PageTitle>
            <ClipboardList size={26} /> Mis Apuestas y Monedero Virtual
          </PageTitle>
          <PageSubtitle>Historial completo de boletos, cuotas bloqueadas y movimientos auditables de KKB Points.</PageSubtitle>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <SecondaryButton $active={view === 'bets'} onClick={() => setView('bets')}>
            <ClipboardList size={15} /> Boletos ({bets.length})
          </SecondaryButton>
          <SecondaryButton $active={view === 'wallet'} onClick={() => setView('wallet')}>
            <Wallet size={15} /> Movimientos ({transactions.length})
          </SecondaryButton>
        </div>
      </PageHeader>

      {wallet && (
        <Grid $cols="repeat(auto-fit, minmax(180px, 1fr))" style={{ marginBottom: 22 }}>
          <StatCard>
            <StatLabel>Saldo Disponible</StatLabel>
            <StatValue $color="#00d4ff">{wallet.balance.toLocaleString()} KKB</StatValue>
          </StatCard>
          <StatCard>
            <StatLabel>Total Apostado</StatLabel>
            <StatValue>{wallet.totalStaked.toLocaleString()} KKB</StatValue>
          </StatCard>
          <StatCard>
            <StatLabel>Total Ganado</StatLabel>
            <StatValue $color="#34d399">{wallet.totalWon.toLocaleString()} KKB</StatValue>
          </StatCard>
          <StatCard>
            <StatLabel>Bonos Obtenidos</StatLabel>
            <StatValue $color="#a78bfa">{wallet.totalBonusEarned.toLocaleString()} KKB</StatValue>
          </StatCard>
        </Grid>
      )}

      {loading ? (
        <Card>Cargando historial...</Card>
      ) : view === 'bets' ? (
        <>
          <TabBar>
            {[
              { k: 'all', l: 'Todas' },
              { k: BetStatus.PENDING, l: 'Pendientes' },
              { k: BetStatus.WON, l: 'Ganadas' },
              { k: BetStatus.LOST, l: 'Perdidas' },
              { k: BetStatus.VOID, l: 'Anuladas (Void)' }
            ].map((t) => (
              <SecondaryButton key={t.k} $size="sm" $active={statusFilter === t.k} onClick={() => setStatusFilter(t.k)}>
                {t.l}
              </SecondaryButton>
            ))}
          </TabBar>

          {filteredBets.length === 0 ? (
            <Card>No tienes apuestas en esta categoría todavía.</Card>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {filteredBets.map((bet) => (
                <Card key={bet._id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <Badge $variant="purple">{bet.betType.toUpperCase()}</Badge>
                      <Badge
                        $variant={
                          bet.status === BetStatus.WON
                            ? 'green'
                            : bet.status === BetStatus.LOST
                            ? 'red'
                            : bet.status === BetStatus.VOID
                            ? 'amber'
                            : 'blue'
                        }
                      >
                        {bet.status.toUpperCase()}
                      </Badge>
                      <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                        {new Date(bet.createdAt).toLocaleString('es-ES')}
                      </span>
                    </div>

                    <div style={{ fontFamily: 'JetBrains Mono', fontSize: '0.88rem', display: 'flex', gap: 14 }}>
                      <span>Stake: {bet.stake.toLocaleString()} KKB</span>
                      <span style={{ color: '#00d4ff' }}>Cuota: {bet.totalOdds.toFixed(2)}x</span>
                      <span style={{ color: bet.status === BetStatus.WON ? '#34d399' : '#cbd5e1', fontWeight: 700 }}>
                        {bet.status === BetStatus.PENDING
                          ? `Potencial: ${bet.potentialPayout.toLocaleString()} KKB`
                          : `Pago: ${bet.actualPayout.toLocaleString()} KKB`}
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {(bet.selections || []).map((sel) => (
                      <div
                        key={sel._id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '9px 12px',
                          borderRadius: 8,
                          background: 'rgba(6,9,19,0.75)',
                          border: '1px solid rgba(59,130,246,0.14)',
                          fontSize: '0.84rem'
                        }}
                      >
                        <div>
                          <strong>{sel.matchTitle}</strong> · <span style={{ color: '#a78bfa' }}>{sel.marketName}</span>
                          <div style={{ color: '#e2e8f0', marginTop: 2 }}>Selección: {sel.selectionLabel}</div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span style={{ fontFamily: 'JetBrains Mono', color: '#00d4ff', fontWeight: 700 }}>
                            {sel.oddsAtPlacement.toFixed(2)}
                          </span>
                          <Badge
                            $variant={
                              sel.status === BetStatus.WON
                                ? 'green'
                                : sel.status === BetStatus.LOST
                                ? 'red'
                                : sel.status === BetStatus.VOID
                                ? 'amber'
                                : 'slate'
                            }
                          >
                            {sel.status}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      ) : (
        <Card>
          <TableWrapper>
            <Table>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Tipo</th>
                  <th>Descripción</th>
                  <th>Monto</th>
                  <th>Saldo Posterior</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr key={tx._id}>
                    <td style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                      {new Date(tx.createdAt).toLocaleString('es-ES')}
                    </td>
                    <td>
                      <Badge $variant={tx.amount >= 0 ? 'green' : 'blue'}>{tx.type}</Badge>
                    </td>
                    <td>{tx.description}</td>
                    <td
                      style={{
                        fontFamily: 'JetBrains Mono',
                        fontWeight: 700,
                        color: tx.amount >= 0 ? '#34d399' : '#fb7185'
                      }}
                    >
                      {tx.amount >= 0 ? <ArrowUpRight size={14} style={{ verticalAlign: 'middle' }} /> : <ArrowDownRight size={14} style={{ verticalAlign: 'middle' }} />}
                      {tx.amount >= 0 ? `+${tx.amount.toLocaleString()}` : tx.amount.toLocaleString()} KKB
                    </td>
                    <td style={{ fontFamily: 'JetBrains Mono' }}>{tx.balanceAfter.toLocaleString()} KKB</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrapper>
        </Card>
      )}
    </div>
  );
}
