import React from 'react';
import { useFilter } from '../../context/FilterContext';

export default function StatusFilterDropdown() {
  const { statusFilter, setStatusFilter } = useFilter();
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <span className="fl">Status:</span>
      <select
        className="status-select"
        value={statusFilter}
        onChange={(e) => setStatusFilter(e.target.value)}
      >
        <option value="ALL">All</option>
        <option value="Active">Active</option>
        <option value="Inactive">Inactive</option>
      </select>
    </div>
  );
}
