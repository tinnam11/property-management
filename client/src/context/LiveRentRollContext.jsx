import { createContext, useContext, useEffect, useMemo, useReducer } from 'react';
import { addDays } from '../utils/dates';

const LiveRentRollContext = createContext(null);
const STORAGE_KEY = 'rentRollOps.liveState.v1';

function unitsFromRows(rows) {
  const map = new Map();
  for (const row of rows) map.set(row.unitId, { ...row });
  return map;
}

function reducer(state, action) {
  switch (action.type) {
    case 'RESET': {
      return { units: unitsFromRows(action.rows), version: state.version + 1 };
    }
    case 'MOVE_IN': {
      const { unitId, residentName, moveInDate, monthlyRent } = action.payload;
      const units = new Map(state.units);
      const unit = units.get(unitId);
      if (!unit || unit.status === 'occupied') return state;
      units.set(unitId, {
        ...unit,
        status: 'occupied',
        residentName,
        monthlyRent: Number(monthlyRent),
        moveInDate,
        leaseStartDate: moveInDate,
        leaseEndDate: addDays(moveInDate, 365),
        moveOutDate: null,
      });
      return { units, version: state.version + 1 };
    }
    case 'MOVE_OUT': {
      const { unitId, moveOutDate } = action.payload;
      const units = new Map(state.units);
      const unit = units.get(unitId);
      if (!unit || unit.status === 'vacant') return state;
      units.set(unitId, {
        ...unit,
        status: 'vacant',
        residentName: null,
        monthlyRent: null,
        leaseStartDate: null,
        leaseEndDate: null,
        moveInDate: null,
        moveOutDate,
      });
      return { units, version: state.version + 1 };
    }
    case 'INCREASE_RENT': {
      const { unitIds, newRent } = action.payload;
      const units = new Map(state.units);
      for (const unitId of unitIds) {
        const unit = units.get(unitId);
        if (!unit || unit.status !== 'occupied') continue;
        units.set(unitId, { ...unit, monthlyRent: Math.round(newRent(unit)) });
      }
      return { units, version: state.version + 1 };
    }
    default:
      return state;
  }
}

function loadPersisted(asOfDate) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed.asOfDate !== asOfDate) return null;
    return parsed.units;
  } catch {
    return null;
  }
}

export function LiveRentRollProvider({ children, asOfDate, rows }) {
  const [state, dispatch] = useReducer(reducer, null, () => {
    const persisted = loadPersisted(asOfDate);
    return { units: unitsFromRows(persisted || rows), version: 0 };
  });

  useEffect(() => {
    try {
      const unitList = Array.from(state.units.values());
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ asOfDate, units: unitList }));
    } catch {
      // localStorage unavailable (private mode, quota) — session actions still
      // work in-memory, they just won't survive a refresh.
    }
  }, [state, asOfDate]);

  const value = useMemo(() => ({
    units: state.units,
    unitList: Array.from(state.units.values()),
    moveIn: (payload) => dispatch({ type: 'MOVE_IN', payload }),
    moveOut: (payload) => dispatch({ type: 'MOVE_OUT', payload }),
    increaseRent: (payload) => dispatch({ type: 'INCREASE_RENT', payload }),
    resetDemo: () => dispatch({ type: 'RESET', rows }),
  }), [state, rows]);

  return <LiveRentRollContext.Provider value={value}>{children}</LiveRentRollContext.Provider>;
}

export function useLiveRentRoll() {
  const ctx = useContext(LiveRentRollContext);
  if (!ctx) throw new Error('useLiveRentRoll must be used within LiveRentRollProvider');
  return ctx;
}
