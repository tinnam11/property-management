import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { buildSnapshotIndex } from '../utils/kpi';

const RentRollDataContext = createContext(null);

export function RentRollDataProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', error: null, data: null });

  useEffect(() => {
    let cancelled = false;
    fetch('/api/rent-roll')
      .then((res) => {
        if (!res.ok) throw new Error(`API returned ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        setState({ status: 'ready', error: null, data });
      })
      .catch((err) => {
        if (cancelled) return;
        setState({ status: 'error', error: err.message, data: null });
      });
    return () => { cancelled = true; };
  }, []);

  const value = useMemo(() => {
    if (state.status !== 'ready') return { ...state };
    const index = buildSnapshotIndex(state.data.rows);
    return {
      status: state.status,
      error: state.error,
      rows: state.data.rows,
      properties: state.data.properties,
      asOfDate: state.data.asOfDate,
      earliestDate: index.datesSorted[0],
      index,
    };
  }, [state]);

  return <RentRollDataContext.Provider value={value}>{children}</RentRollDataContext.Provider>;
}

export function useRentRollData() {
  const ctx = useContext(RentRollDataContext);
  if (!ctx) throw new Error('useRentRollData must be used within RentRollDataProvider');
  return ctx;
}
