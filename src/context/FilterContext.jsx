import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import api from '../api/axios';

const FilterContext = createContext(null);

const ANNUAL_FROM = '2024-12-29';
const ANNUAL_TO   = '2026-01-03';

export function FilterProvider({ children }) {
  const [empFilter,    setEmpFilter]    = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [periodMode,   setPeriodMode]   = useState('weekly'); // 'weekly' | 'annual' | 'all'
  const [weekDateFrom, setWeekDateFrom] = useState(null);     // YYYY-MM-DD
  const [weekDateTo,   setWeekDateTo]   = useState(null);     // YYYY-MM-DD
  const [counts, setCounts] = useState({ workforce_all: null, workforce_ctl: null, workforce_temp: null });

  // Computed params object — stable identity changes only when mode/dates change
  const periodParams = useMemo(() => {
    if (periodMode === 'all')    return { allPeriods: 'true' };
    if (periodMode === 'annual') return { dateFrom: ANNUAL_FROM, dateTo: ANNUAL_TO };
    const p = {};
    if (weekDateFrom) p.dateFrom = weekDateFrom;
    if (weekDateTo)   p.dateTo   = weekDateTo;
    return p;
  }, [periodMode, weekDateFrom, weekDateTo]);

  useEffect(() => {
    const p = new URLSearchParams(periodParams);
    const qs = p.toString() ? `?${p}` : '';
    api.get(`/kpi/summary${qs}`).then((r) => {
      const d = r.data;
      setCounts({
        workforce_all:  d.workforce_all  ?? d.workforce ?? null,
        workforce_ctl:  d.workforce_ctl  ?? null,
        workforce_temp: d.workforce_temp ?? null,
      });
    }).catch(() => {});
  }, [periodParams]);

  return (
    <FilterContext.Provider value={{
      empFilter, setEmpFilter,
      statusFilter, setStatusFilter,
      periodMode, setPeriodMode,
      weekDateFrom, setWeekDateFrom,
      weekDateTo, setWeekDateTo,
      periodParams,
      counts,
    }}>
      {children}
    </FilterContext.Provider>
  );
}

export const useFilter = () => useContext(FilterContext);
