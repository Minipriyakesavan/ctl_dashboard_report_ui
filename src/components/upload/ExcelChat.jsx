import { useState, useRef, useEffect } from 'react';
import api from '../../api/axios';

const SUGGESTIONS = [
  'Who has the highest utilization?',
  'Show department summary',
  'List employees below 50% utilization',
  'What is the overall average utilization?',
  'Who are the top 5 performers?',
  'Which department has the most employees?',
];

export default function ExcelChat({ logId, label, onClose }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const bottomRef = useRef();
  const inputRef = useRef();

  useEffect(() => {
    if (!logId) return;
    setMessages([]);
    setLoadingHistory(true);
    api.get(`/upload/chat/${logId}`)
      .then(r => setMessages(r.data))
      .catch(() => setMessages([]))
      .finally(() => setLoadingHistory(false));
  }, [logId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const send = async (text) => {
    const q = (text || input).trim();
    if (!q || sending) return;
    setInput('');
    const userMsg = { role: 'user', content: q, created_at: new Date().toISOString() };
    setMessages(prev => [...prev, userMsg]);
    setSending(true);
    try {
      const history = messages.slice(-10);
      const { data } = await api.post(`/upload/chat/${logId}`, { message: q, history });
      setMessages(prev => [...prev, {
        role: 'assistant', content: data.answer, created_at: new Date().toISOString(),
      }]);
    } catch (err) {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: '⚠ ' + (err.response?.data?.error || 'Request failed. Please try again.'),
        created_at: new Date().toISOString(),
        isError: true,
      }]);
    } finally {
      setSending(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  };

  return (
    <div className="ec-wrap">
      <div className="ec-header">
        <div className="ec-header-left">
          <span className="ec-icon">✦</span>
          <div>
            <div className="ec-title">Ask about this data</div>
            {label && <div className="ec-label">{label}</div>}
          </div>
        </div>
        {onClose && (
          <button className="ec-close" onClick={onClose}>✕</button>
        )}
      </div>

      <div className="ec-body">
        {loadingHistory ? (
          <div className="ec-empty">
            <div className="spinner" style={{ margin: '0 auto 8px' }} />
            Loading conversation…
          </div>
        ) : messages.length === 0 ? (
          <div className="ec-empty-state">
            <div className="ec-empty-icon">✦</div>
            <div className="ec-empty-title">Ask anything about the uploaded data</div>
            <div className="ec-suggestions">
              {SUGGESTIONS.map(s => (
                <button key={s} className="ec-suggest" onClick={() => send(s)}>{s}</button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m, i) => (
            <div key={i} className={`ec-msg ec-msg-${m.role}`}>
              <div className={`ec-bubble${m.isError ? ' ec-bubble-error' : ''}`}>
                {m.content}
              </div>
              <div className="ec-time">
                {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          ))
        )}

        {sending && (
          <div className="ec-msg ec-msg-assistant">
            <div className="ec-bubble ec-typing">
              <span /><span /><span />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="ec-footer">
        <textarea
          ref={inputRef}
          className="ec-input"
          placeholder="Ask a question about the data…"
          value={input}
          rows={1}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKey}
          disabled={sending || loadingHistory}
        />
        <button
          className="ec-send"
          onClick={() => send()}
          disabled={sending || !input.trim() || loadingHistory}
          title="Send (Enter)"
        >
          ↑
        </button>
      </div>
    </div>
  );
}
