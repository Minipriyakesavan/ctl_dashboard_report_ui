import React, { useEffect, useState, useRef } from 'react';
import api from '../api/axios';
import { N } from '../utils/formatters';
import HoursDonutChart from '../components/overview/HoursDonutChart';
import DeptStackedBarChart from '../components/overview/DeptStackedBarChart';
import EmpTypeBarChart from '../components/overview/EmpTypeBarChart';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import ExportPdfButton from '../components/shared/ExportPdfButton';
import EmpFilterChips from '../components/shared/EmpFilterChips';
import StatusFilterDropdown from '../components/shared/StatusFilterDropdown';
import { useFilter } from '../context/FilterContext';

export default function OverviewPage() {
  const contentRef = useRef(null);
  const { empFilter, statusFilter, periodParams } = useFilter();
  const [summary, setSummary] = useState(null);
  const [charts, setCharts] = useState(null);
  const [insights, setInsights] = useState([]);
  const [initialLoading, setInitialLoading] = useState(true);

  useEffect(() => {
    const p = new URLSearchParams(periodParams);
    if (empFilter !== 'ALL') p.set('empFilter', empFilter);
    if (statusFilter !== 'ALL') p.set('statusFilter', statusFilter);
    const qp = p.toString() ? `?${p}` : '';
    Promise.all([
      api.get(`/kpi/summary${qp}`),
      api.get(`/kpi/charts${qp}`),
      api.get(`/kpi/insights${qp}`),
    ]).then(([s, c, ins]) => {
      setSummary(s.data);
      setCharts(c.data);
      setInsights(ins.data);
    }).finally(() => setInitialLoading(false));
  }, [empFilter, statusFilter, periodParams]);

  if (initialLoading) return <LoadingSpinner />;

  if (!summary || !summary.workforce) {
    return (
      <div style={{ padding: 60, color: 'var(--muted)', textAlign: 'center', fontSize: 14 }}>
        <div style={{ fontSize: 32, marginBottom: 12 }}>📂</div>
        <div style={{ fontWeight: 600, marginBottom: 6 }}>No Data Available</div>
        <div style={{ fontSize: 12 }}>No active report period found. Please upload an Excel report via the <strong>Upload Data</strong> tab.</div>
      </div>
    );
  }

  const ohPct = summary.hours_logged > 0
    ? ((summary.overhead_hours / summary.hours_logged) * 100).toFixed(1)
    : '0.0';

  const allKpis = [
    { label: 'Total Workforce',                  value: summary.workforce ?? 0,        sub: `${summary.dept_count ?? 0} departments`,  cls: 'a' },
    { label: 'Hours Logged',                     value: N(summary.hours_logged),        sub: 'Period total',                            cls: 'b' },
    { label: 'Revenue Hours',                    value: N(summary.revenue_hours),       sub: 'Billable + lumpsum',                      cls: 'g' },
    { label: 'Utilization',                      value: `${summary.utilization ?? 0}%`, sub: 'Revenue / total hrs',                     cls: 'a' },
    { label: 'Overhead Hours',                   value: N(summary.overhead_hours),      sub: `${ohPct}% of total`,                      cls: 'r' },
    { label: 'VAC/SIC/HOL/FMLA/BREV/MIL Hours', value: N(summary.leave_hours),         sub: '',                                        cls: 'p', hideForTemp: true },
    { label: 'Others Hours',                     value: N(summary.other_hours),         sub: 'Non-billable other hrs',                  cls: 'b' },
  ];

  const kpis = allKpis.filter((k) => !(k.hideForTemp && empFilter === 'TEMP'));

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        <EmpFilterChips />
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 32 }}>
          <StatusFilterDropdown />
          <ExportPdfButton targetRef={contentRef} filename="overview-dashboard" label="Download PDF" />
        </div>
      </div>

      <div ref={contentRef}>
        <div className="kpi-row" style={{ gridTemplateColumns: `repeat(${kpis.length}, 1fr)` }}>
          {kpis.map((k) => (
            <div key={k.label} className={`kpi ${k.cls}`}>
              <div className="kpi-l">{k.label}</div>
              <div className="kpi-v">{k.value}</div>
              <div className="kpi-s">{k.sub}</div>
            </div>
          ))}
        </div>

        {insights.length > 0 && (
          <div className="insight-row">
            {insights.map((ins, i) => {
              const barColor = ins.type === 'g' ? 'var(--green)' : ins.type === 'r' ? 'var(--red)' : 'var(--amber)';
              return (
                <div key={i} className={`ins ${ins.type}`}>
                  <div className="ins-t">{ins.title}</div>
                  <div className="ins-d" dangerouslySetInnerHTML={{ __html: ins.detail }} />
                  {ins.chartType === 'bar' && (
                    <div className="ins-graph">
                      <div className="ins-bg">
                        <div className="ins-bf" style={{ width: `${Math.min(ins.value, 100)}%`, background: barColor }} />
                      </div>
                      <div className="ins-gl">
                        <span style={{ color: barColor, fontWeight: 800 }}>{ins.value}%</span>
                        <span>{ins.label.replace(`${ins.value}% `, '')}</span>
                      </div>
                    </div>
                  )}
                  {ins.chartType === 'compare' && (
                    <div className="ins-graph">
                      {[{ label: ins.label1, value: ins.value1, color: 'var(--amber)' }, { label: ins.label2, value: ins.value2, color: 'var(--blue)' }].map((r) => (
                        <div key={r.label} className="ins-cmp-row">
                          <span className="ins-cmp-lbl">{r.label}</span>
                          <div className="ins-bg" style={{ flex: 1 }}>
                            <div className="ins-bf" style={{ width: `${Math.min(r.value, 100)}%`, background: r.color }} />
                          </div>
                          <span className="ins-cmp-val" style={{ color: r.color }}>{r.value}%</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="chart-grid-3">
          <div className="card">
            <div className="card-t">Hours Allocation</div>
            <div className="card-s">Total {N(summary?.hours_logged)} hrs</div>
            <HoursDonutChart
              revenue={summary.revenue_hours}
              overhead={summary.overhead_hours}
              leave={summary.leave_hours}
              others={summary.other_hours}
              utilization={summary.utilization}
            />
          </div>
          <div className="card">
            <div className="card-t">Department Hours — click bar to drilldown</div>
            <div className="card-s">Stacked by category</div>
            {charts && <DeptStackedBarChart deptRows={charts.deptRows} />}
          </div>
          <div className="card">
            <div className="card-t">Utilization by Employment Type</div>
            <div className="card-s">Billable % of total hours</div>
            {charts && <EmpTypeBarChart typeRows={charts.typeRows} />}
          </div>
        </div>
      </div>
    </>
  );
}
