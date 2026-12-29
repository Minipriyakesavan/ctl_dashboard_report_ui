import { useState, useEffect, useRef, useCallback } from 'react';
import api from '../api/axios';

function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/-+$/, '');
}

// Only show PDF card when user explicitly asks for a report/download/pdf
const REPORT_KEYWORDS = /\b(report|generate|pdf|download|export|summarize|summary|summarise|print|document)\b/i;
function isReportRequest(text) {
  return text ? REPORT_KEYWORDS.test(text) : false;
}

const SUGGESTIONS = [
  { icon: '🏆', label: 'Top 5 Performers',      text: 'Who are the top 5 performers?',                  color: '#f0a020' },
  { icon: '📉', label: 'Bottom Performers',      text: 'Who are the bottom 5 performers?',               color: '#e05555' },
  { icon: '🏢', label: 'Best Department',        text: 'Which department has the highest utilisation?',  color: '#4f9cf9' },
  { icon: '📊', label: 'Overall Average',        text: 'What is the overall average utilisation?',       color: '#22c55e' },
  { icon: '👥', label: 'Total Employees',        text: 'How many employees are in the database?',        color: '#a78bfa' },
  { icon: '🗓️', label: 'Past Week Top 5',       text: 'Give top 5 for the past week',                   color: '#f0a020' },
  { icon: '💼', label: 'Dept Breakdown',         text: 'List all departments and their employee counts', color: '#4f9cf9' },
  { icon: '📈', label: 'Compare Periods',        text: 'Compare utilisation across all periods',         color: '#22c55e' },
];

const fmtDate = (d) => {
  if (!d) return '';
  try {
    const dateStr = String(d).split('T')[0];
    const [y, m, day] = dateStr.split('-');
    return new Date(+y, +m - 1, +day).toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' });
  } catch { return ''; }
};
const fmtTime = (ts) => {
  try { return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }
  catch { return ''; }
};

function BotIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <rect x="5" y="8" width="14" height="10" rx="2.5"/>
      <circle cx="9"  cy="12" r="1.5" fill="#0d1117"/>
      <circle cx="15" cy="12" r="1.5" fill="#0d1117"/>
      <rect x="9.25" y="15" width="5.5" height="1.5" rx="0.75" fill="#0d1117" opacity="0.7"/>
      <line x1="12" y1="8" x2="12" y2="5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
      <circle cx="12" cy="4.5" r="1.2" fill="currentColor"/>
      <rect x="3" y="10" width="2" height="4" rx="1"/>
      <rect x="19" y="10" width="2" height="4" rx="1"/>
    </svg>
  );
}

function SendIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="22" y1="2" x2="11" y2="13"/>
      <polygon points="22 2 15 22 11 13 2 9 22 2" fill="currentColor" stroke="none"/>
    </svg>
  );
}

/* ── Markdown renderer ── */
function MD({ content }) {
  const lines = content.split('\n');
  const els = [];
  lines.forEach((line, i) => {
    if      (line.startsWith('# '))       els.push(<div key={i} className="xmd-h1">{fmt(line.slice(2))}</div>);
    else if (line.startsWith('## '))      els.push(<div key={i} className="xmd-h2">{fmt(line.slice(3))}</div>);
    else if (line.startsWith('### '))     els.push(<div key={i} className="xmd-h3">{fmt(line.slice(4))}</div>);
    else if (/^\d+\.\s/.test(line))       els.push(
      <div key={i} className="xmd-num">
        <span className="xmd-n">{line.match(/^(\d+)\./)[1]}.</span>
        <span>{fmt(line.replace(/^\d+\.\s/, ''))}</span>
      </div>
    );
    else if (/^[-*]\s/.test(line))        els.push(
      <div key={i} className="xmd-bul">
        <span className="xmd-dot">›</span>
        <span>{fmt(line.slice(2))}</span>
      </div>
    );
    else if (/^---+$/.test(line.trim()))  els.push(<hr key={i} className="xmd-hr" />);
    else if (line.trim() === '')          els.push(<div key={i} style={{ height: 7 }} />);
    else                                  els.push(<div key={i} className="xmd-p">{fmt(line)}</div>);
  });
  return <div className="xmd">{els}</div>;
}

function fmt(text) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**')) return <strong key={i}>{p.slice(2,-2)}</strong>;
    if (p.startsWith('`')  && p.endsWith('`'))  return <code key={i} className="xmd-code">{p.slice(1,-1)}</code>;
    return p;
  });
}

/* ── PDF download card (auto-generates on mount: generating → ready / error) ── */
function PdfCard({ content, label }) {
  const [status, setStatus] = useState('generating');
  const [dlInfo, setDlInfo] = useState(null);

  const generate = useCallback(async () => {
    setStatus('generating');
    try {
      const filename = label ? slugify(label) : `report-${new Date().toISOString().slice(0, 10)}`;
      const { data } = await api.post('/chat/pdf', { content, filename }, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([data], { type: 'application/pdf' }));
      setDlInfo({ url, filename: `${filename}.pdf` });
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, [content, label]);

  useEffect(() => { generate(); }, [generate]);

  const download = () => {
    if (!dlInfo) return;
    const a = document.createElement('a');
    a.href = dlInfo.url; a.download = dlInfo.filename;
    document.body.appendChild(a); a.click(); a.remove();
  };

  if (status === 'generating') {
    return (
      <div className="xc-pdf-area">
        <div className="xc-pdf-generating">
          <span className="xc-spin" style={{ width: 13, height: 13 }} />
          Generating PDF…
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="xc-pdf-area">
        <span style={{ color: 'var(--red)', fontSize: 11, fontFamily: 'var(--mono)' }}>PDF generation failed.</span>
        <button className="xc-copy" onClick={generate} style={{ marginLeft: 6 }}>Retry</button>
      </div>
    );
  }

  // ready
  return (
    <div className="xc-pdf-area">
      <div className="xc-pdf-ready-note">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <polyline points="20 6 9 17 4 12"/>
        </svg>
        PDF document ready! Download it using the button below.
      </div>
      <div className="xc-pdf-dl-card">
        <div className="xc-pdf-dl-icon">PDF</div>
        <div className="xc-pdf-dl-info">
          <div className="xc-pdf-dl-title">Document ready</div>
          <div className="xc-pdf-dl-sub">PDF document</div>
        </div>
        <button className="xc-pdf-dl-btn" onClick={download}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
          Download
        </button>
      </div>
    </div>
  );
}

/* ── Copy button ── */
function CopyBtn({ text }) {
  const [ok, setOk] = useState(false);
  const go = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(text).then(() => { setOk(true); setTimeout(() => setOk(false), 2000); });
  };
  return (
    <button className={`xc-copy${ok ? ' xc-copy-ok' : ''}`} onClick={go}>
      {ok
        ? <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>
        : <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
      }
      {ok ? 'Copied!' : 'Copy'}
    </button>
  );
}

/* ══════════════════════════════════ MAIN PAGE ══════════════════════════════════ */
export default function ChatPage() {
  const [messages,       setMessages]       = useState([]);
  const [input,          setInput]          = useState('');
  const [loading,        setLoading]        = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [files,          setFiles]          = useState([]);
  const [filesLoading,   setFilesLoading]   = useState(true);
  const [confirmClear,   setConfirmClear]   = useState(false);
  const [clearing,       setClearing]       = useState(false);
  const [showFiles,      setShowFiles]      = useState(false);

  const bottomRef = useRef(null);
  const inputRef  = useRef(null);

  useEffect(() => {
    api.get('/chat/files').then(({ data }) => setFiles(data)).catch(() => {}).finally(() => setFilesLoading(false));
    api.get('/chat').then(({ data }) => setMessages(data.length ? data.map(m => ({ role: m.role, content: m.content, ts: m.created_at })) : [])).catch(() => setMessages([])).finally(() => setHistoryLoading(false));
  }, []);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, loading]);
  useEffect(() => { if (!historyLoading) setTimeout(() => inputRef.current?.focus(), 100); }, [historyLoading]);

  const send = useCallback(async () => {
    const text = input.trim();
    if (!text || loading) return;
    const userMsg = { role: 'user', content: text, ts: new Date().toISOString() };
    const next = [...messages, userMsg];
    setMessages(next);
    setInput('');
    setLoading(true);
    try {
      const { data } = await api.post('/chat', { message: text });
      setMessages(prev => [...prev, { role: 'assistant', content: data.answer, ts: new Date().toISOString() }]);
    } catch (err) {
      setMessages(prev => [...prev, { role: 'assistant', content: `⚠️ ${err.response?.data?.error || 'Something went wrong. Please try again.'}`, ts: new Date().toISOString() }]);
    } finally {
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [input, loading, messages]);

  const handleKey = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };

  const clearChat = useCallback(async () => {
    setClearing(true);
    try { await api.delete('/chat'); setMessages([]); setConfirmClear(false); setTimeout(() => inputRef.current?.focus(), 100); }
    catch { setConfirmClear(false); }
    finally { setClearing(false); }
  }, []);

  const isEmpty = !historyLoading && messages.length === 0 && !loading;

  return (
    <div className="xc-page">

      {/* ── Animated grid background ── */}
      <div className="xc-grid-bg" aria-hidden />

      {/* ══ HEADER ══ */}
      <header className="xc-header">
        <div className="xc-hdr-left">
          <div className="xc-hdr-orb">
            <div className="xc-hdr-orb-sweep" />
            <BotIcon size={22} />
          </div>
          <div>
            <div className="xc-hdr-title">
              AI Data Chat
              <span className="xc-live"><span className="xc-live-dot" />LIVE</span>
            </div>
            <div className="xc-hdr-sub">
              <span className="xc-global-pill">⚡ GLOBAL</span>
              <span>{filesLoading ? 'Loading…' : `${files.length} file${files.length !== 1 ? 's' : ''} indexed · Your data`}</span>
            </div>
          </div>
        </div>

        <div className="xc-hdr-right">
          <button className={`xc-hdr-btn${showFiles ? ' xc-hdr-btn-on' : ''}`} onClick={() => setShowFiles(v => !v)}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
            </svg>
            Files
            {!filesLoading && <span className="xc-hdr-badge">{files.length}</span>}
          </button>

          {confirmClear ? (
            <div className="xc-confirm">
              <span>Clear all?</span>
              <button className="xc-confirm-yes" onClick={clearChat} disabled={clearing}>{clearing ? '…' : 'Yes'}</button>
              <button className="xc-confirm-no"  onClick={() => setConfirmClear(false)}>Cancel</button>
            </div>
          ) : (
            <button className="xc-hdr-btn xc-hdr-btn-clear" onClick={() => setConfirmClear(true)} disabled={loading}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                <path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
              </svg>
              Clear
            </button>
          )}
        </div>
      </header>

      {/* ══ FILES DRAWER ══ */}
      {showFiles && (
        <div className="xc-drawer">
          <div className="xc-drawer-hdr">
            <span>Indexed Excel Files</span>
            <button className="xc-drawer-close" onClick={() => setShowFiles(false)}>✕</button>
          </div>
          <div className="xc-drawer-list">
            {filesLoading ? <div className="xc-drawer-empty">Loading…</div>
              : files.length === 0 ? <div className="xc-drawer-empty">No files yet — upload an Excel file first.</div>
              : files.map((f, idx) => (
                <div key={f.id} className="xc-file" style={{ '--i': idx }}>
                  <div className="xc-file-icon">📊</div>
                  <div className="xc-file-text">
                    <div className="xc-file-name">{f.filename}</div>
                    <div className="xc-file-meta">
                      {f.period_label && <span className="xc-file-tag">{f.period_label}</span>}
                      {f.start_date && <span>{fmtDate(f.start_date)} → {fmtDate(f.end_date)}</span>}
                      <span>{(f.rows_inserted || 0) + (f.rows_updated || 0)} employees</span>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* ══ CANVAS ══ */}
      <div className="xc-canvas">
        <div className="xc-scroll">

          {historyLoading ? (
            <div className="xc-center">
              <div className="xc-spinner" />
              <span className="xc-center-txt">Loading conversation…</span>
            </div>

          ) : isEmpty ? (
            /* ── WELCOME STATE ── */
            <div className="xc-welcome">
              <div className="xc-welcome-orb">
                <div className="xc-orb-ring xc-r1" />
                <div className="xc-orb-ring xc-r2" />
                <div className="xc-orb-ring xc-r3" />
                <div className="xc-orb-core">
                  <div className="xc-orb-sweep" />
                  <BotIcon size={44} />
                </div>
              </div>

              <h1 className="xc-welcome-h1">
                Ask anything about<br />
                <span className="xc-shine-text">your workforce data</span>
              </h1>
              <p className="xc-welcome-p">
                {files.length > 0
                  ? `${files.length} Excel file${files.length !== 1 ? 's' : ''} from your uploads indexed. Ask me anything.`
                  : 'Upload Excel files to get started with AI-powered analysis.'}
              </p>

              <div className="xc-sug-grid">
                {SUGGESTIONS.map((s, i) => (
                  <button key={i} className="xc-sug" style={{ '--c': s.color }} onClick={() => { setInput(s.text); setTimeout(() => inputRef.current?.focus(), 50); }}>
                    <div className="xc-sug-left">
                      <div className="xc-sug-ico">{s.icon}</div>
                      <div>
                        <div className="xc-sug-lbl">{s.label}</div>
                        <div className="xc-sug-txt">{s.text}</div>
                      </div>
                    </div>
                    <svg className="xc-sug-arr" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
                    </svg>
                  </button>
                ))}
              </div>
            </div>

          ) : (
            /* ── MESSAGE LIST ── */
            <div className="xc-msgs">
              {messages.map((msg, i) => {
                const prevUserMsg = msg.role === 'assistant'
                  ? messages.slice(0, i).reverse().find(m => m.role === 'user')?.content
                  : null;
                return (
                <div key={i} className={`xc-msg xc-msg-${msg.role}`}>
                  <div className={`xc-av xc-av-${msg.role}`}>
                    {msg.role === 'assistant'
                      ? <BotIcon size={15} />
                      : <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-3.87 3.58-7 8-7s8 3.13 8 7"/></svg>
                    }
                  </div>
                  <div className="xc-msg-col">
                    {msg.role === 'assistant' && <div className="xc-msg-who">AI Assistant</div>}
                    <div className={`xc-bubble xc-bubble-${msg.role}`}>
                      <MD content={msg.content} />
                    </div>
                    <div className={`xc-meta xc-meta-${msg.role}`}>
                      <span className="xc-ts">{fmtTime(msg.ts)}</span>
                      <CopyBtn text={msg.content} />
                    </div>
                    {msg.role === 'assistant' && isReportRequest(prevUserMsg) && (
                      <PdfCard content={msg.content} label={prevUserMsg} />
                    )}
                  </div>
                </div>
                );
              })}
            </div>
          )}

          {/* ── TYPING ── */}
          {loading && (
            <div className="xc-msgs" style={{ paddingTop: messages.length ? 0 : 24 }}>
              <div className="xc-msg xc-msg-assistant">
                <div className="xc-av xc-av-assistant"><BotIcon size={15} /></div>
                <div className="xc-msg-col">
                  <div className="xc-msg-who">AI Assistant</div>
                  <div className="xc-bubble xc-bubble-assistant xc-typing">
                    <span className="xc-dot" /><span className="xc-dot" /><span className="xc-dot" />
                  </div>
                </div>
              </div>
            </div>
          )}

          <div ref={bottomRef} style={{ height: 8 }} />
        </div>
      </div>

      {/* ══ INPUT ══ */}
      <div className="xc-input-zone">
        <div className="xc-input-inner">
          <div className="xc-input-pill">
            <textarea
              ref={inputRef}
              className="xc-ta"
              placeholder="Ask anything about your Excel data…"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKey}
              rows={1}
              disabled={loading || historyLoading}
            />
            <button className="xc-send" onClick={send} disabled={!input.trim() || loading || historyLoading} title="Send (Enter)">
              {loading ? <span className="xc-spin" /> : <SendIcon />}
            </button>
          </div>
          <div className="xc-input-foot">
            <span>Enter ↵ to send · Shift+Enter for new line</span>
            <span>Powered by Claude AI · Your Data Only</span>
          </div>
        </div>
      </div>

    </div>
  );
}
