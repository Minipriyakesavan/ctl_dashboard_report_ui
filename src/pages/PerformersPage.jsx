import React, { useEffect, useState, useContext } from 'react';
import { XLSX, applyNumFmt, styleSheet, writeExcel } from '../utils/excelStyles';
import api from '../api/axios';
import { N, UC } from '../utils/formatters';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import { useAuth } from '../auth/AuthContext';
import { PanelContext } from '../components/layout/Layout';
import EmpFilterChips from '../components/shared/EmpFilterChips';
import StatusFilterDropdown from '../components/shared/StatusFilterDropdown';
import { useFilter } from '../context/FilterContext';

const MIN_HRS = [
  { label: 'All', value: 0 }, { label: '200+', value: 200 },
  { label: '500+', value: 500 }, { label: '1000+', value: 1000 }, { label: '2000+', value: 2000 },
];

const CTL_THRESHOLD = 65;

export default function PerformersPage() {
  const { user } = useAuth();
  const { openPanel } = useContext(PanelContext);
  const [depts, setDepts] = useState([]);
  const [dept, setDept] = useState('ALL');
  const [minHrs, setMinHrs] = useState(0);
  const [activeTab, setActiveTab] = useState('top');
  const [data, setData] = useState({ top: [], bottom: [] });
  const [loading, setLoading] = useState(true);

  const isAdmin = user?.role === 'admin';
  const { empFilter, statusFilter, periodParams } = useFilter();

  useEffect(() => {
    api.get('/departments').then((r) => setDepts(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const p = new URLSearchParams({ top: 20, bottom: 20, minHrs, threshold: CTL_THRESHOLD, ...periodParams });
    if (dept !== 'ALL')        p.set('dept',         dept);
    if (empFilter !== 'ALL')   p.set('empFilter',    empFilter);
    if (statusFilter !== 'ALL') p.set('statusFilter', statusFilter);
    api.get(`/resources/performers?${p}`)
      .then((r) => setData(r.data))
      .finally(() => setLoading(false));
  }, [dept, minHrs, empFilter, statusFilter, periodParams]);

  // Name, Dept, Type, Status, Manager, Total Hrs, Billable Hrs, Util%
  const PERF_COLS = [32, 12, 32, 12, 28, 12, 12, 13];

  const handleExcelExport = () => {
    const headers = ['Name', 'Dept', 'Type', 'Status', 'Manager', 'Total Hrs', 'Billable Hrs', 'Utilization %'];
    const wb = XLSX.utils.book_new();

    const topSheet = XLSX.utils.aoa_to_sheet([
      headers,
      ...data.top.map((r) => [r.name, r.dept_code, r.emp_type, r.emp_status || 'Active', r.manager, Number(r.total), Number(r.billable), Number(r.util)]),
    ]);
    applyNumFmt(topSheet, [5, 6], '#,##0.00');
    applyNumFmt(topSheet, [7], '0.00');
    styleSheet(topSheet, PERF_COLS);
    XLSX.utils.book_append_sheet(wb, topSheet, 'Top Performers');

    const botSheet = XLSX.utils.aoa_to_sheet([
      headers,
      ...data.bottom.map((r) => [r.name, r.dept_code, r.emp_type, r.emp_status || 'Active', r.manager, Number(r.total), Number(r.billable), Number(r.util)]),
    ]);
    applyNumFmt(botSheet, [5, 6], '#,##0.00');
    applyNumFmt(botSheet, [7], '0.00');
    styleSheet(botSheet, PERF_COLS);
    XLSX.utils.book_append_sheet(wb, botSheet, 'Non Top Performer');

    writeExcel(wb, 'performers.xlsx');
  };

  const activeList = activeTab === 'top' ? data.top : data.bottom;

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
        <EmpFilterChips />
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 32 }}>
          <StatusFilterDropdown />
          <button className="btn-dl" onClick={handleExcelExport} title="Download performers as Excel">
            ⬇ Download Excel
          </button>
        </div>
      </div>
      <div className="filter-row">
        <span className="fl">Dept:</span>
        <button className={`fb${dept === 'ALL' ? ' dept-on' : ''}`} onClick={() => setDept('ALL')}>All</button>
        {depts.map((d) => (
          <button key={d.code} className={`fb${dept === d.code ? ' dept-on' : ''}`} onClick={() => setDept(d.code)}>
            {d.code}
          </button>
        ))}
        <span className="fl" style={{ marginLeft: 10 }}>Min hrs:</span>
        {MIN_HRS.map((m) => (
          <button key={m.value} className={`fb${minHrs === m.value ? ' on' : ''}`} onClick={() => setMinHrs(m.value)}>
            {m.label}
          </button>
        ))}
      </div>

      <div className="tab-row" style={{ display: 'flex', gap: 4, marginBottom: 12 }}>
        <button
          className={`tab-btn${activeTab === 'top' ? ' tab-on' : ''}`}
          onClick={() => setActiveTab('top')}
        >
          Top Performers
          {!loading && <span className="tab-cnt" style={{ marginLeft: 6, opacity: 0.7 }}>({data.top.length})</span>}
        </button>
        <button
          className={`tab-btn${activeTab === 'bottom' ? ' tab-on' : ''}`}
          onClick={() => setActiveTab('bottom')}
        >
          Non Top Performer
          {!loading && <span className="tab-cnt" style={{ marginLeft: 6, opacity: 0.7 }}>({data.bottom.length})</span>}
        </button>
      </div>

      {loading ? <LoadingSpinner /> : (
        <>
          {activeList.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '48px 16px', color: 'var(--dim)', fontStyle: 'italic' }}>
              {activeTab === 'top'
                ? `No employees meet the ${CTL_THRESHOLD}% utilization benchmark for the selected filters.`
                : `No employees fall below the ${CTL_THRESHOLD}% utilization benchmark for the selected filters.`}
            </div>
          ) : (
            <div key={activeTab} className="perf-grid" style={{ gridTemplateColumns: 'repeat(5,1fr)' }}>
              {activeList.map((r, i) => (
                <PerfCard
                  key={r.emp_id}
                  resource={r}
                  rank={i + 1}
                  isTop={activeTab === 'top'}
                  onClick={() => openPanel(r.emp_id)}
                />
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}

function getTypeLabel(empType) {
  if (!empType) return 'Unknown';
  const t = empType.toLowerCase();
  if (t.includes('temporary')) return 'Temp PT';
  if (t.includes('sub contractor') || t.includes('subcontractor')) return 'Sub Con';
  if (t.includes('salary')) return 'FT Sal';
  if (t.includes('part time') || t.includes('part-time')) return 'PT Hrly';
  return 'FT Hrly';
}

function PerfCard({ resource, rank, isTop, onClick }) {
  const color = UC(resource.util, 80, CTL_THRESHOLD);
  const typeLabel = getTypeLabel(resource.emp_type);
  return (
    <div className={`perf-card ${isTop ? 'top-card' : 'bot-card'}`} onClick={onClick}>
      <div className="perf-rank">{resource.dept_code}</div>
      <div className="perf-name">{resource.name}</div>
      <div className="perf-dept">{typeLabel}</div>
      <div className="perf-util" style={{ color }}>{resource.util}%</div>
      <div className="perf-sub">{N(resource.total)} hrs · {N(resource.billable)} billable</div>
      <div className="perf-bar">
        <div className="perf-bar-fill" style={{ width: `${Math.min(resource.util, 100)}%`, background: color }} />
      </div>
    </div>
  );
}
