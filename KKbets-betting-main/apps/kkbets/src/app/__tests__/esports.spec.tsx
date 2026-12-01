import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore, combineReducers } from 'redux';
import { MemoryRouter } from 'react-router-dom';
import { BetCategory, MarketType } from '@kkbets/api-interfaces';

import {
  betSlipReducer,
  clearBetSlip,
  removeBetSelection,
  setBetStake,
  toggleBetSelection
} from '../store/betSlipSlice';
import BetSlipPanel from '../features/betSlip/BetSlipPanel';
import { LoginPage, RegisterPage } from '../pages/esports/AuthPages';
import { AuthContext } from '../context/AuthContext';

const sampleSelection1 = {
  matchId: 'm1',
  matchTitle: 'T1 vs GEN',
  tournamentName: 'LCK 2026',
  marketId: 'mk1',
  marketType: MarketType.MATCH_WINNER,
  marketName: 'Ganador de la Partida',
  selectionId: 'sel1',
  selectionKey: 'HOME',
  selectionLabel: 'T1 (T1)',
  odds: 1.85
};

const sampleSelection2 = {
  matchId: 'm2',
  matchTitle: 'G2 vs FNC',
  tournamentName: 'LEC 2026',
  marketId: 'mk2',
  marketType: MarketType.FIRST_BLOOD,
  marketName: 'First Blood (Mapa 1)',
  selectionId: 'sel2',
  selectionKey: 'HOME',
  selectionLabel: 'G2 First Blood',
  odds: 1.9
};

describe('KKbets E-Sports Frontend — Redux BetSlip & UI Tests', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  test('betSlipReducer computes single, multiple, and combined odds accurately', () => {
    let state = betSlipReducer(undefined, clearBetSlip());
    expect(state.items).toHaveLength(0);

    state = betSlipReducer(state, toggleBetSelection(sampleSelection1));
    expect(state.items).toHaveLength(1);
    expect(state.betType).toBe(BetCategory.SINGLE);
    expect(state.totalOdds).toBe(1.85);

    state = betSlipReducer(state, setBetStake(500));
    expect(state.potentialPayout).toBe(925);

    state = betSlipReducer(state, toggleBetSelection(sampleSelection2));
    expect(state.items).toHaveLength(2);
    expect(state.betType).toBe(BetCategory.MULTIPLE);
    expect(state.totalOdds).toBe(+(1.85 * 1.9).toFixed(2));

    state = betSlipReducer(state, removeBetSelection('sel1'));
    expect(state.items).toHaveLength(1);
    expect(state.betType).toBe(BetCategory.SINGLE);
  });

  test('BetSlipPanel renders selected pick, stake input, and potential payout', () => {
    const store = createStore(combineReducers({ betSlip: betSlipReducer }));
    store.dispatch(toggleBetSelection(sampleSelection1));
    store.dispatch(setBetStake(500));

    render(
      <Provider store={store}>
        <AuthContext.Provider
          value={
            {
              isLogged: true,
              userData: { _id: 'u1', username: 'ProPlayer', points: 10000 } as any,
              updateBalanceLocal: jest.fn(),
              refreshUser: jest.fn()
            } as any
          }
        >
          <MemoryRouter>
            <BetSlipPanel />
          </MemoryRouter>
        </AuthContext.Provider>
      </Provider>
    );

    expect(screen.getByText('Bet Slip')).toBeTruthy();
    expect(screen.getByText('T1 (T1)')).toBeTruthy();
    expect(screen.getByText('1.85x')).toBeTruthy();
    expect(screen.getByText(/925 KKB/)).toBeTruthy();
  });

  test('LoginPage and RegisterPage render interactive credential inputs', () => {
    const mockAuth = {
      isLogged: false,
      loginWithCredentials: jest.fn(),
      registerAccount: jest.fn()
    } as any;

    const { unmount } = render(
      <AuthContext.Provider value={mockAuth}>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(screen.getByText('Iniciar Sesión')).toBeTruthy();
    const emailInput = screen.getByPlaceholderText('jugador@ejemplo.com') as HTMLInputElement;
    fireEvent.change(emailInput, { target: { value: 'demo@kkbets.esports' } });
    expect(emailInput.value).toBe('demo@kkbets.esports');
    unmount();

    render(
      <AuthContext.Provider value={mockAuth}>
        <MemoryRouter>
          <RegisterPage />
        </MemoryRouter>
      </AuthContext.Provider>
    );
    expect(screen.getByText('Crear Cuenta')).toBeTruthy();
    expect(screen.getByPlaceholderText('Ej: MidDiffPro')).toBeTruthy();
  });
});
