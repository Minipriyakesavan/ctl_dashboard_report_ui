import React, { useState, useRef, useEffect } from 'react';
import api from '../api/axios';
import { N, fmtDate } from '../utils/formatters';
import { useAuth } from '../auth/AuthContext';

const DB_FIELDS = [
  '', 'emp_id', 'name', 'dept_code', 'emp_type', 'manager',
  'total', 'bill_no_oh', 'bill_with_oh', 'lumpsum',
  'overhead', 'others', 'leave_hrs', 'billable', 'util',
];

export default function UploadPage() {
  const [step, setStep] = useState(1);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [logId, setLogId] = useState(null);
  const [preview, setPreview] = useState(null);
  const [mapping, setMapping] = useState({});
  const [committing, setCommitting] = useState(false);
  const [result, setResult] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [histPage, setHistPage] = useState(1);
  const LOGS_PER_PAGE = 15;
  const [sheets, setSheets] = useState([]);
  const [deletingId, setDeletingId] = useState(null);
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState('');
  const [periodLabel, setPeriodLabel] = useState('');
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const fileRef = useRef();

  const { user } = useAuth();
  const canUpload    = user?.can_upload     ?? false;
  const canDelete    = user?.can_delete     ?? false;
  const canSeeAll    = user?.can_see_all    ?? false;
  const viewAsOptions = user?.view_as_options || null;   // [{emp_id, emp_name}] for TAY-T
  const hasDelegate  = !canSeeAll && viewAsOptions?.length > 0;

  useEffect(() => {
    loadLogs();
    if (canSeeAll) loadUsers();
  }, [canSeeAll, hasDelegate]);

  const loadUsers = () => {
    api.get('/upload/users')
      .then((r) => setUsers(r.data))
      .catch(() => {});
  };

  const loadLogs = (viewAs = selectedUser) => {
    setLoadingLogs(true);
    setHistPage(1);
    const params = (canSeeAll || hasDelegate) && viewAs ? `?viewAs=${viewAs}` : '';
    api.get(`/upload/logs${params}`)
      .then((r) => setLogs(r.data))
      .finally(() => setLoadingLogs(false));
  };

  const handleUserChange = (empId) => {
    setSelectedUser(empId);
    setLoadingLogs(true);
    setHistPage(1);
    const params = empId ? `?viewAs=${empId}` : '';
    api.get(`/upload/logs${params}`)
      .then((r) => setLogs(r.data))
      .finally(() => setLoadingLogs(false));
  };

  const handleFile = async (file) => {
    if (!file) return;
    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    if (canSeeAll && selectedUser) formData.append('uploadFor', selectedUser);
    try {
      const { data } = await api.post('/upload/excel', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setLogId(data.logId);
      setPreview(data);
      setMapping(data.aiMapping || {});
      setSheets(data.sheets || []);
      if (data.excelDateRange) {
        setPeriodStart(data.excelDateRange.startDate);
        setPeriodEnd(data.excelDateRange.endDate);
      }
      setStep(2);
    } catch (err) {
      alert(err.response?.data?.error || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const mappedFields = Object.values(mapping).filter(Boolean);
  const missingRequired = !mappedFields.includes('emp_id') || !mappedFields.includes('name');
  const missingPeriod   = !periodLabel || !periodLabel.trim();

  const handleCommit = async () => {
    if (missingRequired) {
      alert('You must map at least "emp_id" (Employee ID) and "name" (Employee Name) before importing.');
      return;
    }
    if (missingPeriod) {
      alert('Period Label is required.\n\nEnter a period name before importing.\nExamples:\n  • "Annual 2024-2026"\n  • "Week 1 - Jan 2026"\n  • "Week 2 - Jan 2026"');
      return;
    }
    setCommitting(true);
    try {
      const { data } = await api.post(`/upload/commit/${logId}`, {
        mapping,
        ...(periodLabel ? { periodLabel, startDate: periodStart || undefined, endDate: periodEnd || undefined } : {}),
      });
      setResult(data);
      setStep(3);
      loadLogs(selectedUser);
    } catch (err) {
      alert(err.response?.data?.error || 'Commit failed');
    } finally {
      setCommitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this upload and all its data permanently?')) return;
    setDeletingId(id);
    try {
      await api.delete(`/upload/logs/${id}`);
      setLogs((prev) => prev.filter((l) => l.id !== id));
    } catch (err) {
      alert(err.response?.data?.error || 'Delete failed');
    } finally {
      setDeletingId(null);
    }
  };

  const handleDownload = async (id, filename) => {
    try {
      const resp = await api.get(`/upload/logs/${id}/download`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([resp.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = filename || `upload-${id}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      alert('Download failed');
    }
  };

  const reset = () => {
    setStep(1); setLogId(null); setPreview(null); setMapping({});
    setResult(null); setSheets([]);
    setPeriodLabel(''); setPeriodStart(''); setPeriodEnd('');
  };

  return (
    <>
      <div className="sh"><span className="sh-t">{canUpload ? 'Upload Excel Data' : 'Download Excel Data'}</span><div className="sh-l" /></div>

      {/* Admin info card + dropdown for can_see_all users */}
      {canSeeAll && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 12, padding: '4px 0 12px' }}>
            <div className="form-group">
              <label className="form-label" style={{ color: 'var(--muted)', fontSize: '10px' }}>User ID</label>
              <div style={{ fontFamily: 'var(--mono)', fontSize: '13px', fontWeight: 'bold' }}>{user?.emp_id || '—'}</div>
            </div>
            <div className="form-group">
              <label className="form-label" style={{ color: 'var(--muted)', fontSize: '10px' }}>Full Name</label>
              <div style={{ fontFamily: 'var(--mono)', fontSize: '13px', fontWeight: 'bold' }}>{user?.emp_name || '—'}</div>
            </div>
            <div className="form-group">
              <label className="form-label" style={{ color: 'var(--muted)', fontSize: '10px' }}>Role</label>
              <div style={{ fontFamily: 'var(--mono)', fontSize: '13px', fontWeight: 'bold', textTransform: 'uppercase', color: 'var(--amber)' }}>Admin</div>
            </div>
            <div className="form-group">
              <label className="form-label" style={{ color: 'var(--muted)', fontSize: '10px' }}>View history for</label>
              <select
                className="mapping-select"
                value={selectedUser}
                onChange={(e) => handleUserChange(e.target.value)}
                style={{ width: '100%', fontSize: 12 }}
              >
                <option value="">All users</option>
                {users.map((u) => (
                  <option key={u.emp_id} value={u.emp_id}>
                    {u.emp_id} — {u.emp_name || u.emp_id}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Delegate info card + dropdown for TAY-T (has view_as_options, not can_see_all) */}
      {hasDelegate && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 12, padding: '4px 0 12px' }}>
            <div className="form-group">
              <label className="form-label" style={{ color: 'var(--muted)', fontSize: '10px' }}>User ID</label>
              <div style={{ fontFamily: 'var(--mono)', fontSize: '13px', fontWeight: 'bold' }}>{user?.emp_id || '—'}</div>
            </div>
            <div className="form-group">
              <label className="form-label" style={{ color: 'var(--muted)', fontSize: '10px' }}>Full Name</label>
              <div style={{ fontFamily: 'var(--mono)', fontSize: '13px', fontWeight: 'bold' }}>{user?.emp_name || '—'}</div>
            </div>
            <div className="form-group">
              <label className="form-label" style={{ color: 'var(--muted)', fontSize: '10px' }}>Role</label>
              <div style={{ fontFamily: 'var(--mono)', fontSize: '13px', fontWeight: 'bold', textTransform: 'uppercase', color: 'var(--amber)' }}>{user?.role_label || '—'}</div>
            </div>
            <div className="form-group">
              <label className="form-label" style={{ color: 'var(--muted)', fontSize: '10px' }}>View history for</label>
              <select
                className="mapping-select"
                value={selectedUser}
                onChange={(e) => handleUserChange(e.target.value)}
                style={{ width: '100%', fontSize: 12 }}
              >
                <option value="">All ({viewAsOptions.map(u => u.emp_id).join(' + ')})</option>
                {viewAsOptions.map((u) => (
                  <option key={u.emp_id} value={u.emp_id}>
                    {u.emp_id} — {u.emp_name || u.emp_id}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Upload steps — only for CZ (can_upload=true) */}
      {canUpload ? (
        <>
          {step === 1 && (
            <div className="card">
              <div className="card-t">Import New Report Period</div>
              <div className="card-s">Upload an Excel file (.xlsx/.xls) — Claude AI will map columns automatically</div>

              {canSeeAll && (
                <div style={{ marginBottom: 12, padding: '8px 12px', background: 'var(--s1)', border: '1px solid var(--bdr)', borderRadius: 6, fontFamily: 'var(--mono)', fontSize: 11 }}>
                  {selectedUser
                    ? <>Uploading for: <strong style={{ color: 'var(--amber)' }}>{selectedUser}</strong> — {users.find(u => u.emp_id === selectedUser)?.emp_name || ''} <span style={{ color: 'var(--muted)' }}>(data will appear in {selectedUser}'s history)</span></>
                    : <span style={{ color: 'var(--muted)' }}>No user selected — select a user from the dropdown above before uploading</span>
                  }
                </div>
              )}
              <div
                className={`dropzone${dragging ? ' drag-over' : ''}${canSeeAll && !selectedUser ? ' disabled' : ''}`}
                onDragOver={(e) => { if (canSeeAll && !selectedUser) return; e.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => { if (canSeeAll && !selectedUser) return; handleDrop(e); }}
                onClick={() => { if (canSeeAll && !selectedUser) return; fileRef.current.click(); }}
                style={canSeeAll && !selectedUser ? { opacity: 0.45, cursor: 'not-allowed', pointerEvents: 'none' } : {}}
              >
                <div className="dropzone-icon">{uploading ? '⏳' : '📊'}</div>
                <div className="dropzone-label">{uploading ? 'Processing file...' : 'Drop Excel file here or click to browse'}</div>
                <div className="dropzone-sub">.xlsx or .xls · Max 10MB</div>
                {uploading && <div className="progress-bar-bg" style={{ marginTop: 16, width: '60%', margin: '16px auto 0' }}><div className="progress-bar-fill" style={{ width: '60%' }} /></div>}
              </div>
              <input ref={fileRef} type="file" accept=".xlsx,.xls" style={{ display: 'none' }} onChange={(e) => handleFile(e.target.files[0])} />
            </div>
          )}

          {step === 2 && preview && (
            <div className="card">
              <div className="card-t">Review Column Mapping</div>
              <div className="card-s">
                {preview.filename} · {preview.totalRows} total rows · {sheets.length} sheet{sheets.length !== 1 ? 's' : ''} · Claude AI auto-mapped {Object.values(mapping).filter(Boolean).length} of {preview.headers?.length} columns
              </div>
              {sheets.length > 1 && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '8px 0 4px' }}>
                  {sheets.map((s) => (
                    <span key={s.name} style={{ fontFamily: 'var(--mono)', fontSize: 10, background: 'var(--s2)', border: '1px solid var(--bdr)', padding: '2px 8px', borderRadius: 3 }}>
                      📄 {s.name} <span style={{ color: 'var(--amber)' }}>{s.rows} rows</span>
                    </span>
                  ))}
                </div>
              )}

              <table className="mapping-table">
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left', padding: '8px 10px', fontFamily: 'var(--mono)', fontSize: 8, color: 'var(--muted)', textTransform: 'uppercase', borderBottom: '1px solid var(--bdr)' }}>Excel Column</th>
                    <th style={{ textAlign: 'left', padding: '8px 10px', fontFamily: 'var(--mono)', fontSize: 8, color: 'var(--muted)', textTransform: 'uppercase', borderBottom: '1px solid var(--bdr)' }}>Maps To DB Field</th>
                    <th style={{ textAlign: 'left', padding: '8px 10px', fontFamily: 'var(--mono)', fontSize: 8, color: 'var(--muted)', textTransform: 'uppercase', borderBottom: '1px solid var(--bdr)' }}>Sample Value</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.headers?.map((header, i) => (
                    <tr key={header}>
                      <td>{header}</td>
                      <td>
                        <select
                          className="mapping-select"
                          value={mapping[header] || ''}
                          onChange={(e) => setMapping((m) => ({ ...m, [header]: e.target.value || null }))}
                        >
                          {DB_FIELDS.map((f) => (
                            <option key={f} value={f}>{f || '— ignore —'}</option>
                          ))}
                        </select>
                      </td>
                      <td style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--muted)' }}>
                        {preview.sampleRows?.[0]?.[i] ?? '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {missingRequired && (
                <div style={{ marginTop: 12, padding: '8px 12px', background: 'var(--redBg)', border: '1px solid var(--red)', fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--red)' }}>
                  ⚠ Map at least <strong>emp_id</strong> and <strong>name</strong> to enable import. {mappedFields.length} of {preview.headers?.length} columns mapped.
                </div>
              )}

              <div style={{ marginTop: 16, padding: '12px 14px', background: 'var(--s1)', border: '1px solid var(--bdr)', borderRadius: 6 }}>
                <div style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>
                  Report Period — leave blank to update existing active period
                  {periodStart && periodEnd && (
                    <span style={{ color: 'var(--green)', marginLeft: 8, textTransform: 'none', letterSpacing: 0 }}>· dates auto-detected from Excel</span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <label style={{ fontFamily: 'var(--mono)', fontSize: 10, color: missingPeriod ? 'var(--red)' : 'var(--muted)', fontWeight: missingPeriod ? 700 : 600 }}>
                      Period Label <span style={{ color: 'var(--red)' }}>*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Annual 2024-2026 or Week 1 - Jan 2026"
                      value={periodLabel}
                      onChange={(e) => setPeriodLabel(e.target.value)}
                      style={{ width: 260, padding: '5px 8px', background: 'var(--s2)', border: `1.5px solid ${missingPeriod ? 'var(--red)' : 'var(--bdr)'}`, borderRadius: 4, color: 'var(--text)', fontFamily: 'var(--mono)', fontSize: 11 }}
                    />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <label style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--muted)' }}>Start Date</label>
                    <input
                      type="date"
                      value={periodStart}
                      onChange={(e) => setPeriodStart(e.target.value)}
                      style={{ padding: '5px 8px', background: 'var(--s2)', border: '1px solid var(--bdr)', borderRadius: 4, color: 'var(--text)', fontFamily: 'var(--mono)', fontSize: 11 }}
                    />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <label style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--muted)' }}>End Date</label>
                    <input
                      type="date"
                      value={periodEnd}
                      onChange={(e) => setPeriodEnd(e.target.value)}
                      style={{ padding: '5px 8px', background: 'var(--s2)', border: '1px solid var(--bdr)', borderRadius: 4, color: 'var(--text)', fontFamily: 'var(--mono)', fontSize: 11 }}
                    />
                  </div>
                </div>
                {missingPeriod && (
                  <div style={{ marginTop: 8, fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--red)', fontWeight: 700 }}>
                    ⚠ Period Label is required before importing.
                  </div>
                )}
                {periodLabel && !missingPeriod && (
                  <div style={{ marginTop: 8, fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--green)' }}>
                    ✓ Will create new period "{periodLabel.trim()}" (annual period stays active).
                  </div>
                )}
              </div>

              <div className="upload-actions">
                <button className="btn-secondary" onClick={reset}>← Back</button>
                <button className="btn-success" onClick={handleCommit} disabled={committing || missingRequired || missingPeriod}
                  title={missingPeriod ? 'Enter a Period Label before importing' : ''}>
                  {committing ? 'Importing...' : `Confirm & Import ${preview.totalRows} rows (${mappedFields.length} columns mapped)`}
                </button>
              </div>
            </div>
          )}

          {step === 3 && result && (
            <div className="card">
              <div className="card-t" style={{ color: 'var(--green)' }}>✓ Import Successful</div>
              <div className="card-s">Data has been committed to the database</div>
              <div className="mini-stats" style={{ marginTop: 16 }}>
                <div className="ms"><div className="ms-l">Sheets</div><div className="ms-v b">{result.sheets ?? sheets.length}</div></div>
                <div className="ms"><div className="ms-l">Inserted</div><div className="ms-v g">{N(result.inserted)}</div></div>
                <div className="ms"><div className="ms-l">Updated</div><div className="ms-v a">{N(result.updated)}</div></div>
                <div className="ms"><div className="ms-l">Errors</div><div className="ms-v r">{result.errors?.length || 0}</div></div>
              </div>
              {result.errors?.length > 0 && (
                <div style={{ marginTop: 12, fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--red)' }}>
                  {result.errors.map((e, i) => <div key={i}>{e.emp_id}: {e.error}</div>)}
                </div>
              )}
              <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
                <button className="btn-primary" style={{ width: 'auto', padding: '10px 20px' }} onClick={reset}>
                  Upload Another File
                </button>
              </div>
            </div>
          )}
        </>
      ) : !canSeeAll && !hasDelegate ? (
        <div className="card" style={{ padding: '20px 24px' }}>
          <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--muted)' }}>
            You have read-only access. Upload history is shown below.
          </div>
        </div>
      ) : null}

      {/* Upload History */}
      <div style={{ marginTop: 28 }}>
        <div className="sh">
          <span className="sh-t">Upload History</span>
          {(canSeeAll || hasDelegate) && selectedUser && (
            <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--amber)', marginLeft: 10 }}>
              Showing: {
                (canSeeAll ? users : viewAsOptions || []).find((u) => u.emp_id === selectedUser)?.emp_name || selectedUser
              }
            </span>
          )}
          <div className="sh-l" />
        </div>
        <div className="card" style={{ padding: 0 }}>
          <div className="tbl-scroll">
            <table>
              <thead>
                <tr>
                  <th>File</th>
                  <th>Uploaded For</th>
                  <th className="r">Rows</th>
                  <th className="r">Inserted</th>
                  <th className="r">Updated</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th>Accessible To</th>
                  <th>Download</th>
                  {canDelete && <th></th>}
                </tr>
              </thead>
              <tbody>
                {loadingLogs ? (
                  <tr><td colSpan={canDelete ? 10 : 9} style={{ textAlign: 'center', color: 'var(--dim)', padding: 20, fontFamily: 'var(--mono)', fontSize: 10 }}>Loading...</td></tr>
                ) : logs.slice((histPage - 1) * LOGS_PER_PAGE, histPage * LOGS_PER_PAGE).map((log) => (
                  <tr key={log.id} className="log-table">
                    <td style={{ fontFamily: 'var(--mono)', fontSize: 10 }}>{log.filename}</td>
                    <td style={{ fontFamily: 'var(--mono)', fontSize: 10 }}>{log.uploaded_by || '—'}</td>
                    <td className="r" style={{ fontFamily: 'var(--mono)', fontSize: 10 }}>{N(log.rows_processed)}</td>
                    <td className="r" style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--green)' }}>{N(log.rows_inserted)}</td>
                    <td className="r" style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--amber)' }}>{N(log.rows_updated)}</td>
                    <td><span className={`badge ${log.status === 'success' ? 'success' : log.status === 'failed' ? 'failed' : 'pending'}`}>{log.status}</span></td>
                    <td style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--muted)' }}>{fmtDate(log.created_at)}</td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
                        {(log.visible_to || []).map((vid) => (
                          <span key={vid} style={{
                            fontFamily: 'var(--mono)', fontSize: 9, fontWeight: 600,
                            padding: '2px 6px', borderRadius: 3,
                            background: vid === log.uploaded_by ? 'var(--s2)' : 'var(--s1)',
                            border: '1px solid var(--bdr)',
                            color: vid === log.uploaded_by ? 'var(--amber)' : 'var(--muted)',
                          }}>
                            {vid}
                          </span>
                        ))}
                        {(log.visible_to || []).length === 0 && (
                          <span style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--dim)' }}>—</span>
                        )}
                      </div>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <button
                        className="tbl-icon-btn download"
                        onClick={() => handleDownload(log.id, log.filename)}
                        title="Download Excel"
                      >
                        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <path d="M8 2v8M5 7l3 3 3-3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
                          <path d="M3 12h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
                        </svg>
                      </button>
                    </td>
                    {canDelete && (
                      <td style={{ textAlign: 'center' }}>
                        <button
                          className="tbl-icon-btn delete"
                          onClick={() => handleDelete(log.id)}
                          disabled={deletingId === log.id}
                          title="Delete upload"
                        >
                          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M3 4h10M6 4V3h4v1M5 4l.5 8h5L11 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
                {!loadingLogs && logs.length === 0 && (
                  <tr><td colSpan={canDelete ? 10 : 9} style={{ textAlign: 'center', color: 'var(--dim)', padding: 20, fontFamily: 'var(--mono)', fontSize: 10 }}>No uploads yet</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        {logs.length > LOGS_PER_PAGE && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10, padding: '10px 4px 2px' }}>
            <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--muted)' }}>
              {(histPage - 1) * LOGS_PER_PAGE + 1}–{Math.min(histPage * LOGS_PER_PAGE, logs.length)} of {logs.length}
            </span>
            <button
              onClick={() => setHistPage(p => Math.max(1, p - 1))}
              disabled={histPage === 1}
              style={{ fontFamily: 'var(--mono)', fontSize: 11, padding: '4px 12px', border: '1px solid var(--bdr)', borderRadius: 4, background: 'var(--s1)', color: histPage === 1 ? 'var(--dim)' : 'var(--text)', cursor: histPage === 1 ? 'default' : 'pointer' }}
            >
              ← Prev
            </button>
            <span style={{ fontFamily: 'var(--mono)', fontSize: 11, fontWeight: 700, color: 'var(--amber)' }}>
              {histPage} / {Math.ceil(logs.length / LOGS_PER_PAGE)}
            </span>
            <button
              onClick={() => setHistPage(p => Math.min(Math.ceil(logs.length / LOGS_PER_PAGE), p + 1))}
              disabled={histPage === Math.ceil(logs.length / LOGS_PER_PAGE)}
              style={{ fontFamily: 'var(--mono)', fontSize: 11, padding: '4px 12px', border: '1px solid var(--bdr)', borderRadius: 4, background: 'var(--s1)', color: histPage === Math.ceil(logs.length / LOGS_PER_PAGE) ? 'var(--dim)' : 'var(--text)', cursor: histPage === Math.ceil(logs.length / LOGS_PER_PAGE) ? 'default' : 'pointer' }}
            >
              Next →
            </button>
          </div>
        )}
      </div>
    </>
  );
}
