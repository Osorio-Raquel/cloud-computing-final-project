import { BetCategory, IBetSlipItem } from '@kkbets/api-interfaces';

export const BETSLIP_TOGGLE_SELECTION = 'BETSLIP_TOGGLE_SELECTION';
export const BETSLIP_REMOVE_SELECTION = 'BETSLIP_REMOVE_SELECTION';
export const BETSLIP_SET_STAKE = 'BETSLIP_SET_STAKE';
export const BETSLIP_SET_TYPE = 'BETSLIP_SET_TYPE';
export const BETSLIP_CLEAR = 'BETSLIP_CLEAR';

export interface BetSlipState {
  items: IBetSlipItem[];
  stake: number;
  betType: BetCategory;
  totalOdds: number;
  potentialPayout: number;
}

function loadSavedItems(): IBetSlipItem[] {
  try {
    const raw = sessionStorage.getItem('kkbets_betslip');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function calcTotals(items: IBetSlipItem[], stake: number) {
  if (items.length === 0) return { totalOdds: 1, potentialPayout: 0 };
  const totalOdds = +items.reduce((acc, i) => acc * i.odds, 1).toFixed(2);
  const potentialPayout = Math.round(totalOdds * stake);
  return { totalOdds, potentialPayout };
}

function inferBetType(count: number, current: BetCategory): BetCategory {
  if (count <= 1) return BetCategory.SINGLE;
  if (count >= 3) return BetCategory.ACCUMULATOR;
  return current === BetCategory.SINGLE ? BetCategory.MULTIPLE : current;
}

const savedItems = loadSavedItems();
const initialStake = 100;
const initialTotals = calcTotals(savedItems, initialStake);

const initialState: BetSlipState = {
  items: savedItems,
  stake: initialStake,
  betType: inferBetType(savedItems.length, BetCategory.SINGLE),
  totalOdds: initialTotals.totalOdds,
  potentialPayout: initialTotals.potentialPayout
};

export type BetSlipAction =
  | { type: typeof BETSLIP_TOGGLE_SELECTION; payload: IBetSlipItem }
  | { type: typeof BETSLIP_REMOVE_SELECTION; payload: string }
  | { type: typeof BETSLIP_SET_STAKE; payload: number }
  | { type: typeof BETSLIP_SET_TYPE; payload: BetCategory }
  | { type: typeof BETSLIP_CLEAR };

export const toggleBetSelection = (item: IBetSlipItem): BetSlipAction => ({
  type: BETSLIP_TOGGLE_SELECTION,
  payload: item
});

export const removeBetSelection = (selectionId: string): BetSlipAction => ({
  type: BETSLIP_REMOVE_SELECTION,
  payload: selectionId
});

export const setBetStake = (stake: number): BetSlipAction => ({
  type: BETSLIP_SET_STAKE,
  payload: stake
});

export const setBetCategory = (betType: BetCategory): BetSlipAction => ({
  type: BETSLIP_SET_TYPE,
  payload: betType
});

export const clearBetSlip = (): BetSlipAction => ({
  type: BETSLIP_CLEAR
});

export function betSlipReducer(state: BetSlipState = initialState, action: BetSlipAction): BetSlipState {
  switch (action.type) {
    case BETSLIP_TOGGLE_SELECTION: {
      const item = action.payload;
      const alreadySelected = state.items.some((i) => i.selectionId === item.selectionId);
      let nextItems: IBetSlipItem[];
      if (alreadySelected) {
        nextItems = state.items.filter((i) => i.selectionId !== item.selectionId);
      } else {
        // Replace any existing selection from the same market (cannot bet two outcomes of same market)
        nextItems = [...state.items.filter((i) => i.marketId !== item.marketId), item];
      }
      sessionStorage.setItem('kkbets_betslip', JSON.stringify(nextItems));
      const { totalOdds, potentialPayout } = calcTotals(nextItems, state.stake);
      return {
        ...state,
        items: nextItems,
        betType: inferBetType(nextItems.length, state.betType),
        totalOdds,
        potentialPayout
      };
    }
    case BETSLIP_REMOVE_SELECTION: {
      const nextItems = state.items.filter((i) => i.selectionId !== action.payload);
      sessionStorage.setItem('kkbets_betslip', JSON.stringify(nextItems));
      const { totalOdds, potentialPayout } = calcTotals(nextItems, state.stake);
      return {
        ...state,
        items: nextItems,
        betType: inferBetType(nextItems.length, state.betType),
        totalOdds,
        potentialPayout
      };
    }
    case BETSLIP_SET_STAKE: {
      const stake = Math.max(0, Math.round(action.payload));
      const { totalOdds, potentialPayout } = calcTotals(state.items, stake);
      return { ...state, stake, totalOdds, potentialPayout };
    }
    case BETSLIP_SET_TYPE: {
      return { ...state, betType: action.payload };
    }
    case BETSLIP_CLEAR: {
      sessionStorage.removeItem('kkbets_betslip');
      return {
        items: [],
        stake: 100,
        betType: BetCategory.SINGLE,
        totalOdds: 1,
        potentialPayout: 0
      };
    }
    default:
      return state;
  }
}
