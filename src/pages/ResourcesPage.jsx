import React, { useEffect, useState, useContext, useCallback } from 'react';
import { XLSX, applyNumFmt, styleSheet, writeExcel } from '../utils/excelStyles';
import api from '../api/axios';
import { N, UC, highlight } from '../utils/formatters';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import { useAuth } from '../auth/AuthContext';
import { PanelContext } from '../components/layout/Layout';
import EmpFilterChips from '../components/shared/EmpFilterChips';
import StatusFilterDropdown from '../components/shared/StatusFilterDropdown';
import { useFilter } from '../context/FilterContext';

function getTypeLabel(empType) {
  if (!empType) return 'Unknown';
  const t = empType.toLowerCase();
  if (t.includes('temporary')) return 'Temp PT';
  if (t.includes('sub contractor') || t.includes('subcontractor')) return 'Sub Con';
  if (t.includes('salary')) return 'FT Sal';
  if (t.includes('part time') || t.includes('part-time')) return 'PT Hrly';
  return 'FT Hrly';
}

const TYPES = [
  { id: 'ALL', label: 'All' },
  { id: 'Hourly', label: 'FT Hourly' },
  { id: 'Salary', label: 'FT Salary' },
  { id: 'PartTime', label: 'PT Hourly' },
  { id: 'Temp', label: 'Temp PT' },
];

export default function ResourcesPage() {
  const { user } = useAuth();
  const { openPanel } = useContext(PanelContext);
  const [availDepts, setAvailDepts] = useState([]);
  const [dept, setDept] = useState('ALL');
  const [empType, setEmpType] = useState('ALL');
  const [utilFilter, setUtilFilter] = useState('ALL');
  const [highPct, setHighPct] = useState(80);
  const [lowPct, setLowPct] = useState(65);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('name');
  const [sortDir, setSortDir] = useState('ASC');
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selRow, setSelRow] = useState(null);

  const isAdmin = user?.role === 'admin';
  const { empFilter, statusFilter, periodParams } = useFilter();

  useEffect(() => {
    api.get('/departments').then((r) => setAvailDepts(r.data)).catch(() => {});
  }, []);

  const fetchData = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams({
      ...(dept !== 'ALL' ? { dept } : {}),
      ...(empType !== 'ALL' ? { type: empType } : {}),
      ...(search ? { search } : {}),
      ...(empFilter    !== 'ALL' ? { empFilter }    : {}),
      ...(statusFilter !== 'ALL' ? { statusFilter } : {}),
      ...periodParams,
      sort, dir: sortDir, limit: 5000,
    });
    api.get(`/resources?${params}`).then((r) => {
      setData(r.data.data);
    }).finally(() => setLoading(false));
  }, [dept, empType, search, sort, sortDir, empFilter, statusFilter, periodParams]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const toggleSort = (key) => {
    if (sort === key) setSortDir((d) => d === 'DESC' ? 'ASC' : 'DESC');
    else { setSort(key); setSortDir('DESC'); }
  };
  const thCls = (key) => sort === key ? `sort-${sortDir.toLowerCase()}` : '';
  const SortArrow = ({ col }) => (
    <span style={{ marginLeft: 4, fontSize: 12, verticalAlign: 'middle', fontStyle: 'normal',
      color: sort === col ? 'var(--amber)' : 'var(--muted)', opacity: sort === col ? 1 : 0.45 }}>
      {sort === col ? (sortDir === 'ASC' ? '↑' : '↓') : '↕'}
    </span>
  );

  const hi = Math.max(1, Math.min(99, highPct));
  const lo = Math.max(1, Math.min(hi - 1, lowPct));
  const filteredData = data.filter((r) => {
    if (utilFilter === 'HIGH') return r.util >= hi;
    if (utilFilter === 'MED') return r.util >= lo && r.util < hi;
    if (utilFilter === 'LOW') return r.util < lo;
    return true;
  });

  const avg = filteredData.length > 0 ? {
    total:     filteredData.reduce((s, r) => s + Number(r.total),     0) / filteredData.length,
    billable:  filteredData.reduce((s, r) => s + Number(r.billable),  0) / filteredData.length,
    overhead:  filteredData.reduce((s, r) => s + Number(r.overhead),  0) / filteredData.length,
    others:    filteredData.reduce((s, r) => s + Number(r.others),    0) / filteredData.length,
    leave_hrs: filteredData.reduce((s, r) => s + Number(r.leave_hrs), 0) / filteredData.length,
    util:      filteredData.reduce((s, r) => s + Number(r.util),      0) / filteredData.length,
  } : null;

  // #, Name, ID, Dept, Type, Status, Manager, Total, Billable, Overhead, Others, VAC/SIC..., Util%
  const RES_COLS = [4, 32, 10, 10, 32, 12, 28, 12, 12, 12, 12, 28, 13];

  const handleExcelExport = () => {
    const headers = ['#', 'Name', 'ID', 'Dept', 'Type', 'Status', 'Manager', 'Total Hrs', 'Billable', 'Overhead', 'Others', 'VAC/SIC/HOL/FMLA/BREV/MIL', 'Utilization %'];
    const rows = filteredData.map((r, i) => [
      i + 1, r.name, r.emp_id, r.dept_code, r.emp_type, r.emp_status || 'Active', r.manager,
      Number(r.total), Number(r.billable), Number(r.overhead), Number(r.others), Number(r.leave_hrs), Number(r.util),
    ]);
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    applyNumFmt(ws, [7, 8, 9, 10, 11], '#,##0.00');
    applyNumFmt(ws, [12], '0.00');
    styleSheet(ws, RES_COLS);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'All Resources');
    writeExcel(wb, 'resources.xlsx');
  };

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
        <EmpFilterChips />
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 32 }}>
          <StatusFilterDropdown />
        </div>
      </div>
      <div className="filter-row" style={{ marginBottom: 8 }}>
        <span className="fl">Type:</span>
        {TYPES.map((t) => (
          <button key={t.id} className={`fb${empType === t.id ? ' on' : ''}`} onClick={() => setEmpType(t.id)}>{t.label}</button>
        ))}
        <span className="fl" style={{ marginLeft: 90 }}>Benchmark:</span>
        <button className={`fb${utilFilter === 'ALL' ? ' on' : ''}`} onClick={() => setUtilFilter('ALL')}>All</button>
        <button className={`fb${utilFilter === 'HIGH' ? ' on' : ''}`} onClick={() => setUtilFilter('HIGH')}>≥{hi}%</button>
        <button className={`fb${utilFilter === 'MED' ? ' on' : ''}`} onClick={() => setUtilFilter('MED')}>{lo}–{hi}%</button>
        <button className={`fb${utilFilter === 'LOW' ? ' on' : ''}`} onClick={() => setUtilFilter('LOW')}>&lt;{lo}%</button>
        <span className="fl" style={{ marginLeft: 6 }}>Thresholds:</span>
        <input
          type="number" min="2" max="99" value={highPct}
          onChange={(e) => setHighPct(Number(e.target.value))}
          title="High threshold %"
          style={{ width: 44, padding: '3px 5px', borderRadius: 4, border: '1px solid var(--bdr)', background: 'var(--s1)', color: 'var(--text)', fontFamily: 'var(--mono)', fontSize: 11 }}
        />
        <span className="fl">%  low:</span>
        <input
          type="number" min="1" max="98" value={lowPct}
          onChange={(e) => setLowPct(Number(e.target.value))}
          title="Low threshold %"
          style={{ width: 44, padding: '3px 5px', borderRadius: 4, border: '1px solid var(--bdr)', background: 'var(--s1)', color: 'var(--text)', fontFamily: 'var(--mono)', fontSize: 11 }}
        />
        <span className="fl">%</span>
        <button className="btn-dl" onClick={handleExcelExport} title="Download filtered table as Excel" style={{ marginLeft: 'auto' }}>
          ⬇ Download Excel
        </button>
      </div>
      <div className="search-bar">
        <span className="search-icon">🔍</span>
        <input type="text" placeholder="Search by name..."
          value={search} onChange={(e) => setSearch(e.target.value)} />
        <span className="search-stats">{filteredData.length} results</span>
        {search && <button className="search-clear" onClick={() => setSearch('')}>✕</button>}
      </div>

      <div className="filter-row">
        <span className="fl">Dept:</span>
        <button className={`fb${dept === 'ALL' ? ' dept-on' : ''}`} onClick={() => setDept('ALL')}>All</button>
        {availDepts.map((d) => (
          <button key={d.code} className={`fb${dept === d.code ? ' dept-on' : ''}`} onClick={() => setDept(d.code)}>
            {d.code}
          </button>
        ))}
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div className="tbl-scroll">
          {loading ? <LoadingSpinner /> : (
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th onClick={() => toggleSort('name')} className={thCls('name')}>Name<SortArrow col="name" /></th>
                  <th>ID</th>
                  <th>Dept</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Manager</th>
                  <th className="r">Total Hrs</th>
                  <th className="r">Billable</th>
                  <th className="r">Overhead</th>
                  <th className="r">Others</th>
                  <th className="r">VAC/SIC/HOL/FMLA/BREV/MIL</th>
                  <th>Utilization</th>
                </tr>
              </thead>
              <tbody>
                {filteredData.length === 0 && (
                  <tr>
                    <td colSpan={13} style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--dim)', fontStyle: 'italic' }}>
                      No resources match the selected filters. Try adjusting the department, type, or benchmark range.
                    </td>
                  </tr>
                )}
                {filteredData.map((r, i) => {
                  const color = UC(r.util, hi, lo);
                  const hlName = search ? { __html: highlight(String(r.name ?? ''), search) } : null;
                  const typeLabel = getTypeLabel(r.emp_type);
                  return (
                    <tr key={r.emp_id} className={selRow === r.emp_id ? 'sel' : ''}
                      onClick={() => { setSelRow(r.emp_id); openPanel(r.emp_id); }}>
                      <td className="mono">{i + 1}</td>
                      {hlName
                        ? <td style={{ fontWeight: 600 }} dangerouslySetInnerHTML={hlName} />
                        : <td style={{ fontWeight: 600 }}>{r.name}</td>}
                      <td className="mono">{r.emp_id}</td>
                      <td><span className="dp">{r.dept_code}</span></td>
                      <td><span className="tp">{typeLabel}</span></td>
                      <td><span className={`emp-status ${(r.emp_status || 'Active').toLowerCase().replace(/[^a-z]/g, '')}`}>{(r.emp_status || 'Active').toLowerCase().replace(/[^a-z]/g,'').replace('inactive','Inactive').replace('active','Active')}</span></td>
                      <td className="mono">{r.manager}</td>
                      <td className="r mono">{N(r.total)}</td>
                      <td className="r mono" style={{ color: 'var(--green)' }}>{N(r.billable)}</td>
                      <td className="r mono" style={{ color: r.overhead > 0 ? 'var(--red)' : 'var(--dim)' }}>{N(r.overhead)}</td>
                      <td className="r mono">{N(r.others)}</td>
                      <td className="r mono">{N(r.leave_hrs)}</td>
                      <td>
                        <div className="ub">
                          <div className="ubr"><div className="ubf" style={{ width: `${Math.min(r.util, 100)}%`, background: color }} /></div>
                          <div className="un" style={{ color }}>{r.util}%</div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              {avg && (
                <tfoot>
                  <tr style={{ background: 'var(--s2)', borderTop: '2px solid var(--bdr2)' }}>
                    <td colSpan={7} style={{ fontFamily: 'var(--mono)', fontSize: 11, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '.08em', padding: '10px 12px', whiteSpace: 'nowrap' }}>
                      Average — {filteredData.length} resources
                    </td>
                    <td className="r mono" style={{ fontWeight: 700, padding: '10px 10px' }}>{N(avg.total, 1)}</td>
                    <td className="r mono" style={{ color: 'var(--green)', fontWeight: 700, padding: '10px 10px' }}>{N(avg.billable, 1)}</td>
                    <td className="r mono" style={{ color: avg.overhead > 0 ? 'var(--red)' : 'var(--dim)', fontWeight: 700, padding: '10px 10px' }}>{N(avg.overhead, 1)}</td>
                    <td className="r mono" style={{ fontWeight: 700, padding: '10px 10px' }}>{N(avg.others, 1)}</td>
                    <td className="r mono" style={{ fontWeight: 700, padding: '10px 10px' }}>{N(avg.leave_hrs, 1)}</td>
                    <td style={{ padding: '10px 10px' }}>
                      <div className="ub">
                        <div className="ubr"><div className="ubf" style={{ width: `${Math.min(avg.util, 100)}%`, background: UC(avg.util, hi, lo) }} /></div>
                        <div className="un" style={{ color: UC(avg.util, hi, lo), fontWeight: 800 }}>{avg.util.toFixed(1)}%</div>
                      </div>
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          )}
        </div>
      </div>
    </>
  );
}
