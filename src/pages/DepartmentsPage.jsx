import React, { useEffect, useState, useContext } from 'react';
import { useSearchParams } from 'react-router-dom';
import { XLSX, applyNumFmt, styleSheet, writeExcel } from '../utils/excelStyles';
import api from '../api/axios';
import { N, UC } from '../utils/formatters';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import { useAuth } from '../auth/AuthContext';
import { PanelContext } from '../components/layout/Layout';
import DeptDonutChart from '../components/departments/DeptDonutChart';
import ManagerBarChart from '../components/departments/ManagerBarChart';
import EmpFilterChips from '../components/shared/EmpFilterChips';
import StatusFilterDropdown from '../components/shared/StatusFilterDropdown';
import { useFilter } from '../context/FilterContext';

const C_SUITE_ROLE = 'm_o_s_c_suite';
const RESTRICTED_MANAGERS = ['zahran', 'warino'];

function getVisibleManagers(managers, roleLabel) {
  if (!managers) return [];
  if (roleLabel === C_SUITE_ROLE) return managers;
  return managers.filter(
    (m) => !RESTRICTED_MANAGERS.some((name) => m.manager?.toLowerCase().includes(name))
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

// Compute DeptDonutChart-compatible stats from a flat resources array
function computeStats(resources) {
  const total    = resources.reduce((s, r) => s + Number(r.total),     0);
  const billable = resources.reduce((s, r) => s + Number(r.billable),  0);
  const overhead = resources.reduce((s, r) => s + Number(r.overhead),  0);
  const leave_hrs= resources.reduce((s, r) => s + Number(r.leave_hrs), 0);
  const others   = resources.reduce((s, r) => s + Number(r.others),    0);
  const util     = total > 0 ? parseFloat(((billable / total) * 100).toFixed(1)) : 0;
  const headcount = new Set(resources.map((r) => r.emp_id)).size;
  return { total, billable, overhead, leave_hrs, others, util, headcount };
}

// Compute ManagerBarChart-compatible managers array from resources
// Limit to top 12 by headcount so the chart stays readable across large groups
function computeManagers(resources) {
  const map = {};
  resources.forEach((r) => {
    const m = r.manager || 'Unknown';
    if (!map[m]) map[m] = { manager: m, total: 0, billable: 0, headcount: 0 };
    map[m].total    += Number(r.total);
    map[m].billable += Number(r.billable);
    map[m].headcount++;
  });
  return Object.values(map)
    .sort((a, b) => b.headcount - a.headcount)  // top managers by team size first
    .slice(0, 12)
    .map((m) => ({
      manager: m.manager,
      util: m.total > 0 ? parseFloat(((m.billable / m.total) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.util - a.util);  // then sort by utilization for the chart
}

export default function DepartmentsPage() {
  const { user } = useAuth();
  const { openPanel } = useContext(PanelContext);
  const [searchParams] = useSearchParams();
  const [depts, setDepts] = useState([]);
  const [activeDept, setActiveDept] = useState(null);
  const [activeEmpType, setActiveEmpType] = useState(null); // { apiType, displayLabel }
  const [deptStats, setDeptStats] = useState(null);
  const [deptResources, setDeptResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [viewDetail, setViewDetail] = useState(false);
  const [utilFilter, setUtilFilter] = useState('ALL');
  const [highPct, setHighPct] = useState(80);
  const [lowPct, setLowPct] = useState(65);

  const isDepUser = user?.role === 'dept';
  const { empFilter, statusFilter, periodParams } = useFilter();

  const buildQS = (extra = {}) => {
    const p = new URLSearchParams();
    if (empFilter    !== 'ALL') p.set('empFilter',    empFilter);
    if (statusFilter !== 'ALL') p.set('statusFilter', statusFilter);
    Object.entries(periodParams).forEach(([k, v]) => p.set(k, v));
    Object.entries(extra).forEach(([k, v]) => p.set(k, v));
    return p.toString() ? `?${p}` : '';
  };

  useEffect(() => {
    setLoading(true);
    const efq = buildQS();
    api.get(`/departments${efq}`).then((r) => {
      setDepts(r.data);

      const empTypeParam  = searchParams.get('empType');
      const empLabelParam = searchParams.get('empLabel');

      if (empTypeParam && empTypeParam !== 'ALL') {
        loadEmpTypeDetail(empTypeParam, empLabelParam || empTypeParam);
      } else {
        const initialDept = searchParams.get('dept') || (isDepUser ? user.deptCode : null);
        if (initialDept) {
          const found = r.data.find((d) => d.code === initialDept);
          if (found) loadDeptDetail(initialDept);
        }
      }
    }).finally(() => setLoading(false));
  }, [empFilter, statusFilter, periodParams, searchParams.get('dept'), searchParams.get('empType')]); // eslint-disable-line react-hooks/exhaustive-deps

  // When filters change while already viewing a detail, re-fetch the detail data
  useEffect(() => {
    if (!viewDetail) return;
    if (activeDept) loadDeptDetail(activeDept);
    else if (activeEmpType) loadEmpTypeDetail(activeEmpType.apiType, activeEmpType.displayLabel);
  }, [empFilter, statusFilter, periodParams]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── Load a specific department ── */
  const loadDeptDetail = async (code) => {
    setActiveDept(code);
    setActiveEmpType(null);
    setViewDetail(true);
    setDetailLoading(true);
    try {
      const efq = buildQS();
      const [stats, resources] = await Promise.all([
        api.get(`/departments/${encodeURIComponent(code)}/stats${efq}`),
        api.get(`/departments/${encodeURIComponent(code)}/resources${efq}`),
      ]);
      setDeptStats(stats.data);
      setDeptResources(resources.data);
    } finally {
      setDetailLoading(false);
    }
  };

  /* ── Load all resources of a given employment type ── */
  const loadEmpTypeDetail = async (apiType, displayLabel) => {
    setActiveEmpType({ apiType, displayLabel });
    setActiveDept(null);
    setViewDetail(true);
    setDetailLoading(true);
    try {
      const efq = buildQS({ type: apiType, limit: 5000 });
      const r = await api.get(`/resources${efq}`);
      const resources = r.data.data || [];
      setDeptResources(resources);
      setDeptStats({
        stats:    computeStats(resources),
        managers: computeManagers(resources),
      });
    } finally {
      setDetailLoading(false);
    }
  };

  const handleBack = () => {
    setViewDetail(false);
    setActiveDept(null);
    setActiveEmpType(null);
    setDeptStats(null);
    setDeptResources([]);
    setUtilFilter('ALL');
  };

  const hi = Math.max(1, Math.min(99, highPct));
  const lo = Math.max(1, Math.min(hi - 1, lowPct));
  const filteredResources = deptResources.filter((r) => {
    if (utilFilter === 'HIGH') return r.util >= hi;
    if (utilFilter === 'MED')  return r.util >= lo && r.util < hi;
    if (utilFilter === 'LOW')  return r.util < lo;
    return true;
  });

  const detailTitle = activeEmpType
    ? `${activeEmpType.displayLabel} — Employment Type Detail`
    : `${activeDept} — Department Detail`;

  if (loading) return <LoadingSpinner />;

  /* ── Department cards grid view ── */
  if (!viewDetail && !isDepUser) {
    return (
      <>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
          <EmpFilterChips />
          <div style={{ marginLeft: 'auto' }}>
            <StatusFilterDropdown />
          </div>
        </div>
      <div className="dept-cards">
        {depts.map((d) => (
          <div key={d.code} className="dept-card" onClick={() => loadDeptDetail(d.code)}>
            <div className="dc-label">Department</div>
            <div className="dc-name">{d.code}</div>
            <div className="dc-util" style={{ color: UC(d.util, hi, lo) }}>{d.util}%</div>
            <div className="dc-sub">{d.headcount} resources · {N(d.total)} hrs</div>
            <div className="dc-bar">
              <div className="dc-fill" style={{ width: `${Math.min(d.util, 100)}%`, background: UC(d.util, hi, lo) }} />
            </div>
          </div>
        ))}
      </div>
      </>
    );
  }

  /* ── Full-page detail view (dept OR emp-type) ── */
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
        <EmpFilterChips />
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 32 }}>
          <StatusFilterDropdown />
          {!isDepUser && (
            <button className="btn-back" onClick={handleBack}>← Back to Departments</button>
          )}
        </div>
      </div>

      {detailLoading ? <LoadingSpinner /> : (
        <>
          {deptStats && (
            <>
              <div className="sh">
                <span className="sh-t">{detailTitle}</span>
                <div className="sh-l" />
                <span className="sh-r">{deptStats.stats?.headcount} resources</span>
              </div>
              <div className="chart-grid-2">
                <div className="card">
                  <div className="card-t">Hours Mix</div>
                  <div className="card-s">{N(deptStats.stats?.total)} total hours</div>
                  <DeptDonutChart stats={deptStats.stats} />
                </div>
                <div className="card">
                  <div className="card-t">Manager Breakdown</div>
                  <div className="card-s">Utilization by reporting manager</div>
                  <ManagerBarChart managers={getVisibleManagers(deptStats.managers, user?.role_label)} />
                </div>
              </div>
            </>
          )}

          <div className="filter-row" style={{ marginTop: 8 }}>
            <span className="fl">Benchmark:</span>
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
            <span className="fl" style={{ marginLeft: 8 }}>{filteredResources.length} resources</span>
            <button
              className="btn-dl"
              style={{ marginLeft: 'auto' }}
              title="Download filtered table as Excel"
              onClick={() => {
                const label = activeEmpType?.displayLabel || activeDept || 'Detail';
                const safeName = label.replace(/[^a-z0-9]/gi, '_');
                const DEPT_COLS = [4, 32, 32, 12, 28, 12, 12, 12, 12, 28, 13];
                const headers = ['#', 'Name', 'Type', 'Status', 'Manager', 'Total Hrs', 'Billable', 'Overhead', 'Others', 'VAC/SIC/HOL/FMLA/BREV/MIL', 'Utilization %'];
                const rows = filteredResources.map((r, i) => [i + 1, r.name, r.emp_type, r.emp_status || 'Active', r.manager, Number(r.total), Number(r.billable), Number(r.overhead), Number(r.others), Number(r.leave_hrs), Number(r.util)]);
                const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
                applyNumFmt(ws, [5, 6, 7, 8, 9], '#,##0.00');
                applyNumFmt(ws, [10], '0.00');
                styleSheet(ws, DEPT_COLS);
                const wb = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(wb, ws, label.slice(0, 31));
                writeExcel(wb, `${safeName}-resources.xlsx`);
              }}
            >
              ⬇ Download Excel
            </button>
          </div>

          <div className="card" style={{ padding: 0 }}>
            <div className="tbl-scroll">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Name</th>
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
                  {filteredResources.length === 0 && (
                    <tr>
                      <td colSpan={11} style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--dim)', fontStyle: 'italic' }}>
                        No resources match the selected benchmark filter.
                      </td>
                    </tr>
                  )}
                  {filteredResources.map((r, i) => {
                    const color = UC(r.util, hi, lo);
                    return (
                      <tr key={r.emp_id} onClick={() => openPanel(r.emp_id)}>
                        <td className="mono">{i + 1}</td>
                        <td style={{ fontWeight: 600 }}>{r.name}</td>
                        <td><span className="tp">{getTypeLabel(r.emp_type)}</span></td>
                        <td><span className={`emp-status ${(r.emp_status || 'Active').toLowerCase().replace(/[^a-z]/g, '')}`}>{(r.emp_status || 'Active').toLowerCase().replace(/[^a-z]/g,'').replace('inactive','Inactive').replace('active','Active')}</span></td>
                        <td className="mono">{r.manager}</td>
                        <td className="r mono">{N(r.total)}</td>
                        <td className="r mono" style={{ color: 'var(--green)' }}>{N(r.billable)}</td>
                        <td className="r mono" style={{ color: 'var(--red)' }}>{N(r.overhead)}</td>
                        <td className="r mono" style={{ color: 'var(--amber)' }}>{N(r.others)}</td>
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
              </table>
            </div>
          </div>
        </>
      )}
    </>
  );
}
