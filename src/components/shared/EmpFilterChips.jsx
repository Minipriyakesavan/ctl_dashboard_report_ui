import React from 'react';
import { useFilter } from '../../context/FilterContext';

const FILTERS = [
  { id: 'ALL',  label: 'All Resources',  countKey: 'workforce_all',  fallbackKey: 'workforce_all' },
  { id: 'CTL',  label: 'CTL Employees',  countKey: 'workforce_ctl' },
  { id: 'TEMP', label: 'Temp Employees', countKey: 'workforce_temp' },
];

export default function EmpFilterChips() {
  const { empFilter, setEmpFilter, counts } = useFilter();
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      {FILTERS.map((f) => (
        <button
          key={f.id}
          className={`emp-fc${empFilter === f.id ? ' efc-on' : ''}`}
          onClick={() => setEmpFilter(f.id)}
        >
          {f.label}
          <span className="efc-count">{counts[f.countKey] ?? '–'}</span>
        </button>
      ))}
    </div>
  );
}
