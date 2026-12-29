import React, { useEffect, useState, useRef } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { useFilter } from '../../context/FilterContext';
import api from '../../api/axios';
import { N, fmtDate } from '../../utils/formatters';

const ROLE_LABELS = {
  t_principal:             'Principal',
  t_service_line_manager:  'Service Line Manager',
  t_associates:            'Associates',
  m_o_s_c_suite:           'C Suite',
};

const REPORT_TITLES = {
  t_principal:             'Principal Report',
  t_service_line_manager:  'Service Line Manager Report',
  t_associates:            'Associates Report',
  m_o_s_c_suite:           'C Suite Report',
};

const fmtMon = (d) => d ? fmtDate(d) : null;

const CalIcon = () => (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ flexShrink: 0 }}>
    <rect x="1" y="3" width="14" height="12" rx="2" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M1 7h14" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M5 1v3M11 1v3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    <circle cx="5" cy="10.5" r="1" fill="currentColor"/>
    <circle cx="8" cy="10.5" r="1" fill="currentColor"/>
    <circle cx="11" cy="10.5" r="1" fill="currentColor"/>
  </svg>
);

// Build YYYY-MM-DD from a Date object using LOCAL timezone (avoids UTC -1 day bug)
const localISO = (d) => {
  const y   = d.getFullYear();
  const m   = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const MONTH_NAMES = ['January','February','March','April','May','June',
                     'July','August','September','October','November','December'];
const DAY_HEADS   = ['Su','Mo','Tu','We','Th','Fr','Sa'];

/**
 * Custom calendar popup.
 * allowedDay: 0 = Sundays only, 6 = Saturdays only
 * defaultISO: ISO date to open to when value is empty (fixes the "always January" bug)
 */
function WeekCalendar({ value, onChange, allowedDay, minISO, defaultISO, onClose }) {
  const pick = value || defaultISO || '2026-01-04';
  const initDate = new Date(pick + 'T00:00:00');
  const [yr, setYr] = useState(initDate.getFullYear());
  const [mo, setMo] = useState(initDate.getMonth());

  const prev = () => { if (mo === 0) { setMo(11); setYr(y => y-1); } else setMo(m => m-1); };
  const next = () => { if (mo === 11) { setMo(0); setYr(y => y+1); } else setMo(m => m+1); };

  const cells = [];
  const firstDow = new Date(yr, mo, 1).getDay();
  for (let i = 0; i < firstDow; i++) cells.push(null);
  const daysInMonth = new Date(yr, mo + 1, 0).getDate();
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${yr}-${String(mo+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const dow = new Date(iso + 'T00:00:00').getDay();
    const allowed = dow === allowedDay;
    const tooEarly = minISO && iso < minISO;
    cells.push({ d, iso, allowed: allowed && !tooEarly, disabled: !allowed || tooEarly, selected: iso === value });
  }

  return (
    <div className="wcal-popup">
      <div className="wcal-head">
        <button className="wcal-nav" onClick={prev}>‹</button>
        <span className="wcal-title">{MONTH_NAMES[mo]} {yr}</span>
        <button className="wcal-nav" onClick={next}>›</button>
      </div>
      <div className="wcal-hint">
        {allowedDay === 0 ? '⬤ Sundays only' : '⬤ Saturdays only'}
      </div>
      <div className="wcal-grid">
        {DAY_HEADS.map(h => <div key={h} className="wcal-dh">{h}</div>)}
        {cells.map((c, i) =>
          c === null
            ? <div key={`b${i}`} />
            : <div
                key={c.iso}
                className={`wcal-day${c.selected ? ' wcal-sel' : c.disabled ? ' wcal-dis' : ' wcal-ok'}`}
                onClick={() => { if (c.allowed) { onChange(c.iso); onClose(); } }}
                title={c.disabled ? (c.iso < (minISO||'') ? 'Before minimum date' : `Only ${allowedDay===0?'Sundays':'Saturdays'} allowed`) : fmtDate(c.iso)}
              >
                {c.d}
              </div>
        )}
      </div>
      <div className="wcal-footer">
        <button className="wcal-close" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}

export default function TopBar() {
  const { user } = useAuth();
  const [summary, setSummary]       = useState(null);
  const [allPeriods, setAllPeriods] = useState([]);
  const [fromDate, setFromDate]     = useState('');
  const [toDate, setToDate]         = useState('');
  const [showFromCal, setShowFromCal] = useState(false);
  const [showToCal,   setShowToCal]   = useState(false);
  const [noDataMsg,   setNoDataMsg]   = useState('');

  const fromRef = useRef(null);
  const toRef   = useRef(null);

  const MIN_WEEKLY_DATE = '2026-01-04';

  const isAdmin = user?.role === 'admin';
  const { periodMode, setPeriodMode, setWeekDateFrom, setWeekDateTo, periodParams, empFilter } = useFilter();

  // Close calendars on outside click
  useEffect(() => {
    const handler = (e) => {
      if (fromRef.current && !fromRef.current.contains(e.target)) setShowFromCal(false);
      if (toRef.current   && !toRef.current.contains(e.target))   setShowToCal(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Fetch summary chips whenever period or empFilter changes
  useEffect(() => {
    const p = new URLSearchParams(periodParams);
    if (empFilter && empFilter !== 'ALL') p.set('empFilter', empFilter);
    const qs = p.toString() ? `?${p}` : '';
    api.get(`/kpi/summary${qs}`).then((r) => setSummary(r.data)).catch(() => {});
  }, [periodParams, empFilter]);

  // Load all periods (admin only); pre-fill date pickers with the latest weekly period
  useEffect(() => {
    if (!isAdmin) return;
    api.get('/kpi/periods').then((r) => {
      const periods = r.data || [];
      setAllPeriods(periods);
      if (!periods.length) return;

      const latestW = periods
        .filter(p => {
          if (!p.start_date || !p.end_date) return false;
          return (new Date(p.end_date) - new Date(p.start_date)) / 86400000 <= 14;
        })
        .sort((a, b) => new Date(b.end_date) - new Date(a.end_date))[0];

      if (latestW) {
        const wFrom = String(latestW.start_date).split('T')[0];
        const wTo   = String(latestW.end_date).split('T')[0];
        setFromDate(wFrom);
        setToDate(wTo);
        setWeekDateFrom(wFrom);
        setWeekDateTo(wTo);
      }
    }).catch(() => {});
  }, [isAdmin]); // eslint-disable-line react-hooks/exhaustive-deps

  const snapToSunday = (iso) => {
    if (!iso) return '';
    const d = new Date(iso + 'T00:00:00');
    if (d.getDay() !== 0) d.setDate(d.getDate() - d.getDay());
    if (d < new Date(MIN_WEEKLY_DATE + 'T00:00:00'))
      d.setTime(new Date(MIN_WEEKLY_DATE + 'T00:00:00').getTime());
    return localISO(d);
  };

  // Compute annual period (span > 300 days) and latest weekly period from loaded data
  const annualPeriodObj = allPeriods.find(p => {
    if (!p.start_date || !p.end_date) return false;
    return (new Date(p.end_date) - new Date(p.start_date)) / 86400000 > 300;
  }) || null;

  const weeklyPeriods = allPeriods.filter(p => {
    if (!p.start_date || !p.end_date) return false;
    return (new Date(p.end_date) - new Date(p.start_date)) / 86400000 <= 14;
  }).sort((a, b) => new Date(b.end_date) - new Date(a.end_date));

  const latestWeeklyPeriod = weeklyPeriods[0] || null;

  const annualStart = annualPeriodObj?.start_date ? String(annualPeriodObj.start_date).split('T')[0] : '2024-12-29';
  const annualEnd   = annualPeriodObj?.end_date   ? String(annualPeriodObj.end_date).split('T')[0]   : '2026-01-03';
  const latestWFrom = latestWeeklyPeriod?.start_date ? String(latestWeeklyPeriod.start_date).split('T')[0] : null;
  const latestWTo   = latestWeeklyPeriod?.end_date   ? String(latestWeeklyPeriod.end_date).split('T')[0]   : null;

  const handleModeChange = (newMode) => {
    setPeriodMode(newMode);
    setNoDataMsg('');
    if (newMode !== 'weekly') {
      // Clear week dates when leaving weekly mode
      setWeekDateFrom(null);
      setWeekDateTo(null);
      setFromDate('');
      setToDate('');
    } else if (latestWFrom) {
      // Default to latest available week when entering weekly mode
      setFromDate(latestWFrom);
      setToDate(latestWTo || '');
      setWeekDateFrom(latestWFrom);
      setWeekDateTo(latestWTo || null);
    }
  };

  // User picks a Sunday (From) — clear To so user picks it next
  const handleFromPick = (iso) => {
    setFromDate(snapToSunday(iso));
    setToDate('');
    setNoDataMsg('');
    setShowFromCal(false);
  };

  // User picks a Saturday (To) — validate overlap, then apply date range
  const handleToPick = (iso) => {
    setToDate(iso);
    setShowToCal(false);
    setNoDataMsg('');
    if (!fromDate) return;

    const hasMatch = weeklyPeriods.some(p => {
      const pS = String(p.start_date).split('T')[0];
      const pE = String(p.end_date).split('T')[0];
      return pS <= iso && pE >= fromDate;
    });

    if (!hasMatch) {
      setNoDataMsg(`No data uploaded for ${fmtDate(fromDate)} – ${fmtDate(iso)}. Please upload the Excel for this week.`);
      return;
    }

    setWeekDateFrom(fromDate);
    setWeekDateTo(iso);
  };

  const rawLabel    = user?.role_label;
  const roleDisplay = ROLE_LABELS[rawLabel] || rawLabel || (user?.role === 'admin' ? 'Admin' : user?.emp_id || 'Dept');
  const reportTitle = REPORT_TITLES[rawLabel] || 'Principal Report';

  const getPeriodText = () => {
    if (periodMode === 'all') {
      const withData = allPeriods.filter(p => (p.resource_count || 0) > 0);
      const starts = withData.map(p => p.start_date).filter(Boolean).sort();
      const ends   = withData.map(p => p.end_date).filter(Boolean).sort().reverse();
      if (!starts.length) {
        const sp = summary?.periods || [];
        if (!sp.length) return null;
        const s = fmtMon(sp[0].start_date), e = fmtMon(sp[sp.length - 1].end_date);
        return s && e ? `${s} to ${e}` : s || e;
      }
      return `${fmtMon(starts[0])} to ${fmtMon(ends[0])}`;
    }
    if (periodMode === 'annual') {
      return `${fmtDate(annualStart)} to ${fmtDate(annualEnd)}`;
    }
    // weekly
    const wFrom = fromDate || latestWFrom;
    const wTo   = toDate   || latestWTo;
    return wFrom && wTo ? `${fmtDate(wFrom)} to ${fmtDate(wTo)}` : null;
  };

  const periodText = getPeriodText();
  const showPeriodSelector = isAdmin && allPeriods.length > 0;

  return (
    <div className="topbar">
      <div className="logo-area">
        <div className="logo-eye">{reportTitle}</div>
        <div className="logo-title">Enterprise Value <span>Utilization</span></div>
        <div className="logo-sub">
          {periodText ? `${periodText} · ` : ''}Multi-Department View
        </div>
      </div>

      <div className="topbar-right">
        {showPeriodSelector && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginRight: 24 }}>
            <span style={{ fontFamily: 'var(--mono)', fontSize: 11, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '.08em', whiteSpace: 'nowrap' }}>
              Report Period
            </span>

            {/* 3-button toggle */}
            <div className="period-toggle">
              <button
                className={`period-btn${periodMode === 'annual' ? ' active' : ''}`}
                onClick={() => handleModeChange('annual')}
                title={`Annual consolidated: ${fmtDate(annualStart)} – ${fmtDate(annualEnd)}`}
              >
                {fmtDate(annualStart)} – {fmtDate(annualEnd)}
              </button>
              <button
                className={`period-btn${periodMode === 'weekly' ? ' active' : ''}`}
                onClick={() => handleModeChange('weekly')}
                title="View a specific week's data"
              >
                Weekly
              </button>
              <button
                className={`period-btn${periodMode === 'all' ? ' active' : ''}`}
                onClick={() => handleModeChange('all')}
                title="View all periods combined"
              >
                View All
              </button>
            </div>

            {/* Date pickers — visible only in weekly mode */}
            {periodMode === 'weekly' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {/* From — Sundays only */}
                  <div ref={fromRef} style={{ position: 'relative' }}>
                    <button
                      className="status-select wcal-trigger"
                      onClick={() => { setShowFromCal(v => !v); setShowToCal(false); }}
                      style={{ width: 148, cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}
                    >
                      <span style={{ flex: 1, textAlign: 'left' }}>{fromDate ? fmtDate(fromDate) : 'From (Sun)'}</span>
                      <CalIcon />
                    </button>
                    {showFromCal && (
                      <WeekCalendar
                        value={fromDate}
                        onChange={handleFromPick}
                        allowedDay={0}
                        minISO={MIN_WEEKLY_DATE}
                        defaultISO={latestWFrom}
                        onClose={() => setShowFromCal(false)}
                      />
                    )}
                  </div>

                  <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--muted)', fontWeight: 700, width: 16, textAlign: 'center', flexShrink: 0 }}>to</span>

                  {/* To — Saturdays only */}
                  <div ref={toRef} style={{ position: 'relative' }}>
                    <button
                      className="status-select wcal-trigger"
                      onClick={() => { setShowToCal(v => !v); setShowFromCal(false); }}
                      disabled={!fromDate}
                      style={{ width: 148, cursor: fromDate ? 'pointer' : 'not-allowed', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, opacity: fromDate ? 1 : 0.6 }}
                      title={!fromDate ? 'Select From date first' : 'Select To date (Saturdays only)'}
                    >
                      <span style={{ flex: 1, textAlign: 'left' }}>{toDate ? fmtDate(toDate) : 'Select Sat'}</span>
                      <CalIcon />
                    </button>
                    {showToCal && fromDate && (
                      <WeekCalendar
                        value={toDate}
                        onChange={handleToPick}
                        allowedDay={6}
                        minISO={(() => { const d = new Date(fromDate + 'T00:00:00'); d.setDate(d.getDate()+6); return localISO(d); })()}
                        defaultISO={latestWTo}
                        onClose={() => setShowToCal(false)}
                      />
                    )}
                  </div>
                </div>
                {noDataMsg && (
                  <div style={{ fontFamily: 'var(--mono)', fontSize: 11, fontWeight: 700, color: 'var(--red)', background: 'var(--redBg)', border: '1px solid var(--red)', borderRadius: 4, padding: '5px 10px', maxWidth: 340, lineHeight: 1.5 }}>
                    ⚠ {noDataMsg}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {summary && summary.workforce ? (
          <>
            <div className="tb-chip hi">{summary.workforce} Resources</div>
            <div className="tb-chip">{summary.dept_count} Depts</div>
            <div className="tb-chip">{N(summary.hours_logged)} hrs</div>
            <div className="tb-chip">{summary.utilization}% Util</div>
          </>
        ) : (
          <div className="tb-chip" style={{ color: 'var(--muted)' }}>No data — upload a report</div>
        )}
        <div className="tb-chip hi" style={{ cursor: 'default' }}>{roleDisplay}</div>
        <div className="tb-chip" style={{ color: 'var(--muted)' }}>{user?.emp_name}</div>
      </div>
    </div>
  );
}
