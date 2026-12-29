import React, { useState, useEffect, useRef, useCallback } from 'react';
import api from '../api/axios';

export default function ExcelChatPanel({ logId, filename, periodLabel, onClose }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const messagesAreaRef = useRef(null);

  useEffect(() => {
    if (!logId) return;
    setHistoryLoading(true);
    setMessages([]);
    api.get(`/upload/chat/${logId}`)
      .then(({ data }) => {
        if (data.length > 0) {
          setMessages(data.map(m => ({ role: m.role, content: m.content, ts: m.created_at })));
        } else {
          setMessages([]);
        }
      })
      .catch(() => {
        setMessages([]);
      })
      .finally(() => setHistoryLoading(false));
  }, [logId, filename, periodLabel]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    if (!historyLoading) setTimeout(() => inputRef.current?.focus(), 100);
  }, [historyLoading]);

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || loading) return;

    const userMsg = { role: 'user', content: text, ts: new Date().toISOString() };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);

    const history = nextMessages
      .slice(messages[0]?.role === 'assistant' && messages.length === 1 ? 1 : 0)
      .slice(-10)
      .map(m => ({ role: m.role, content: m.content }));

    try {
      const { data } = await api.post(`/upload/chat/${logId}`, {
        message: text,
        history: history.slice(0, -1),
      });
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: data.answer,
        ts: new Date().toISOString(),
      }]);
    } catch (err) {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: `⚠️ ${err.response?.data?.error || 'Something went wrong. Please try again.'}`,
        ts: new Date().toISOString(),
      }]);
    } finally {
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [input, loading, logId, messages]);

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const clearChat = useCallback(async () => {
    setClearing(true);
    try {
      await api.delete(`/upload/chat/${logId}`);
      setMessages([]);
      setConfirmClear(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    } catch {
      setConfirmClear(false);
    } finally {
      setClearing(false);
    }
  }, [logId]);

  const suggestedQuestions = [
    { icon: '🏆', text: 'Who are the top 5 performers?' },
    { icon: '🏢', text: 'Which department has the highest utilisation?' },
    { icon: '👥', text: 'How many employees are in the data?' },
    { icon: '📊', text: 'What is the overall average utilisation?' },
    { icon: '📉', text: 'Who are the bottom 5 performers?' },
    { icon: '💼', text: 'List all departments and their employee counts' },
  ];

  const showCount = messages.filter(m => m.role === 'user').length;

  return (
    <div className="cp-wrap">
      {/* ── Header ── */}
      <div className="cp-header">
        <div className="cp-header-glow" />
        <div className="cp-header-left">
        <div className="cp-ai-orb">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <rect x="5" y="8" width="14" height="10" rx="2.5"/>
              <circle cx="9" cy="12" r="1.5" fill="#1a1916"/>
              <circle cx="15" cy="12" r="1.5" fill="#1a1916"/>
              <rect x="9.25" y="15" width="5.5" height="1.5" rx="0.75" fill="#1a1916" opacity="0.7"/>
              <line x1="12" y1="8" x2="12" y2="5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
              <circle cx="12" cy="4.5" r="1.2" fill="currentColor"/>
              <rect x="3" y="10" width="2" height="4" rx="1"/>
              <rect x="19" y="10" width="2" height="4" rx="1"/>
            </svg>
          </div>
          <div>
            <div className="cp-title">AI Data Chat</div>
            <div className="cp-subtitle">
              <span className="cp-rag-badge">⚡ RAG</span>
              <span className="cp-fname">{filename || 'Uploaded file'}</span>
              {periodLabel && <span className="cp-period">{periodLabel}</span>}
            </div>
          </div>
        </div>
        <div className="cp-header-right">
          {showCount > 0 && !confirmClear && (
            <span className="cp-msg-count">{showCount} question{showCount !== 1 ? 's' : ''}</span>
          )}

          {/* Clear chat button / inline confirm — always visible */}
          {confirmClear ? (
            <div className="cp-clear-confirm">
              <span className="cp-clear-label">Clear all?</span>
              <button
                className="cp-clear-yes"
                onClick={clearChat}
                disabled={clearing}
              >
                {clearing ? '…' : 'Yes'}
              </button>
              <button
                className="cp-clear-cancel"
                onClick={() => setConfirmClear(false)}
                disabled={clearing}
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              className="cp-clear-btn-text"
              onClick={() => setConfirmClear(true)}
              title="Clear conversation"
              disabled={loading}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                <path d="M10 11v6M14 11v6"/>
                <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
              </svg>
              Clear Chat
            </button>
          )}

          <button className="cp-close" onClick={onClose} title="Close">
            <svg width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="1" y1="1" x2="13" y2="13"/><line x1="13" y1="1" x2="1" y2="13"/>
            </svg>
          </button>
        </div>
      </div>

      {/* ── Messages ── */}
      <div className="cp-messages" ref={messagesAreaRef}>
        {historyLoading ? (
          <div className="cp-loading">
            <div className="cp-loading-orb" />
            <span>Loading conversation…</span>
          </div>
        ) : (
          <>
            {messages.map((msg, i) => (
              <div key={i} className={`cp-msg-row ${msg.role}`}>
                {msg.role === 'assistant' && (
                  <div className="cp-avatar ai-avatar">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                      <rect x="5" y="8" width="14" height="10" rx="2.5"/>
                      <circle cx="9" cy="12" r="1.4" fill="#1a1916"/>
                      <circle cx="15" cy="12" r="1.4" fill="#1a1916"/>
                      <rect x="9.5" y="15" width="5" height="1.4" rx="0.7" fill="#1a1916" opacity="0.7"/>
                      <line x1="12" y1="8" x2="12" y2="5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                      <circle cx="12" cy="4.5" r="1.1" fill="currentColor"/>
                      <rect x="3" y="10" width="2" height="4" rx="1"/>
                      <rect x="19" y="10" width="2" height="4" rx="1"/>
                    </svg>
                  </div>
                )}
                <div className={`cp-bubble ${msg.role}`}>
                  <MarkdownContent content={msg.content} />
                  {msg.ts && (
                    <div className="cp-ts">{formatTime(msg.ts)}</div>
                  )}
                </div>
                {msg.role === 'user' && (
                  <div className="cp-avatar user-avatar">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                      <circle cx="12" cy="8" r="4"/>
                      <path d="M4 20c0-3.87 3.58-7 8-7s8 3.13 8 7"/>
                    </svg>
                  </div>
                )}
              </div>
            ))}

            {/* Typing indicator */}
            {loading && (
              <div className="cp-msg-row assistant">
                <div className="cp-avatar ai-avatar">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                    <rect x="5" y="8" width="14" height="10" rx="2.5"/>
                    <circle cx="9" cy="12" r="1.4" fill="#1a1916"/>
                    <circle cx="15" cy="12" r="1.4" fill="#1a1916"/>
                    <rect x="9.5" y="15" width="5" height="1.4" rx="0.7" fill="#1a1916" opacity="0.7"/>
                    <line x1="12" y1="8" x2="12" y2="5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                    <circle cx="12" cy="4.5" r="1.1" fill="currentColor"/>
                    <rect x="3" y="10" width="2" height="4" rx="1"/>
                    <rect x="19" y="10" width="2" height="4" rx="1"/>
                  </svg>
                </div>
                <div className="cp-bubble assistant cp-typing">
                  <span className="cp-dot" /><span className="cp-dot" /><span className="cp-dot" />
                </div>
              </div>
            )}

            {/* Suggestions */}
            {messages.length === 0 && !loading && (
              <div className="cp-suggestions">
                <div className="cp-suggestions-hdr">
                  <span className="cp-suggestions-line" />
                  <span className="cp-suggestions-label">Suggested questions</span>
                  <span className="cp-suggestions-line" />
                </div>
                <div className="cp-suggestions-grid">
                  {suggestedQuestions.map((q, i) => (
                    <button
                      key={i}
                      className="cp-suggestion"
                      onClick={() => { setInput(q.text); setTimeout(() => inputRef.current?.focus(), 50); }}
                    >
                      <span className="cp-suggestion-icon">{q.icon}</span>
                      <span>{q.text}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div ref={bottomRef} style={{ height: 4 }} />
          </>
        )}
      </div>

      {/* ── Input ── */}
      <div className="cp-input-wrap">
        <div className="cp-input-box">
          <textarea
            ref={inputRef}
            className="cp-textarea"
            placeholder="Ask anything about your data…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKey}
            rows={1}
            disabled={loading || historyLoading}
          />
          <button
            className="cp-send"
            onClick={sendMessage}
            disabled={!input.trim() || loading || historyLoading}
            title="Send (Enter)"
          >
            {loading ? (
              <span className="cp-send-spin" />
            ) : (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" fill="currentColor" stroke="none"/>
              </svg>
            )}
          </button>
        </div>
        <div className="cp-input-footer">
          <span className="cp-kb-hint">Enter ↵ to send · Shift+Enter for new line</span>
          <span className="cp-powered">Powered by Claude AI · RAG</span>
        </div>
      </div>
    </div>
  );
}

/* ── Markdown renderer ──────────────────────────────────────────── */
function MarkdownContent({ content }) {
  const lines = content.split('\n');
  const elements = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // H1
    if (line.startsWith('# ')) {
      elements.push(<div key={i} className="md-h1">{inlineFormat(line.slice(2))}</div>);
    }
    // H2
    else if (line.startsWith('## ')) {
      elements.push(<div key={i} className="md-h2">{inlineFormat(line.slice(3))}</div>);
    }
    // H3
    else if (line.startsWith('### ')) {
      elements.push(<div key={i} className="md-h3">{inlineFormat(line.slice(4))}</div>);
    }
    // Numbered list
    else if (/^\d+\.\s/.test(line)) {
      elements.push(
        <div key={i} className="md-li-num">
          <span className="md-li-n">{line.match(/^(\d+)\./)[1]}.</span>
          <span>{inlineFormat(line.replace(/^\d+\.\s/, ''))}</span>
        </div>
      );
    }
    // Bullet list (- or *)
    else if (/^[-*]\s/.test(line)) {
      elements.push(
        <div key={i} className="md-li-bul">
          <span className="md-dot">•</span>
          <span>{inlineFormat(line.slice(2))}</span>
        </div>
      );
    }
    // Horizontal rule
    else if (/^---+$/.test(line.trim())) {
      elements.push(<hr key={i} className="md-hr" />);
    }
    // Empty line → small spacer
    else if (line.trim() === '') {
      elements.push(<div key={i} style={{ height: 6 }} />);
    }
    // Normal paragraph
    else {
      elements.push(<div key={i} className="md-p">{inlineFormat(line)}</div>);
    }
    i++;
  }

  return <div className="md-body">{elements}</div>;
}

function inlineFormat(text) {
  // Split on bold (**...**) and inline code (`...`)
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={i} className="md-code">{part.slice(1, -1)}</code>;
    }
    return part;
  });
}

function formatTime(ts) {
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch { return ''; }
}
