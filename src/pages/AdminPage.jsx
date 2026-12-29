import React, { useEffect, useState } from 'react';
import api from '../api/axios';
import LoadingSpinner from '../components/shared/LoadingSpinner';

const COLORS = ['#4d9fff', '#28c76f', '#f0a020', '#ea5455', '#a78bfa', '#0dcaf0', '#fd7e14'];

export default function AdminPage() {
  const [tab, setTab] = useState('depts');

  return (
    <>
      <div className="filter-row" style={{ marginBottom: 12 }}>
        <button className={`fb${tab === 'depts' ? ' on' : ''}`} onClick={() => setTab('depts')}>Departments</button>
        <button className={`fb${tab === 'users' ? ' on' : ''}`} onClick={() => setTab('users')}>Users</button>
      </div>
      {tab === 'depts' ? <DeptManager /> : <UserManager />}
    </>
  );
}

/* ──────────── DEPARTMENT MANAGER ──────────── */
function DeptManager() {
  const [depts, setDepts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ code: '', name: '', color: COLORS[0] });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [success, setSuccess] = useState('');

  const load = () => {
    setLoading(true);
    api.get('/admin/departments').then(r => setDepts(r.data)).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr(''); setSuccess('');
    if (!form.code.trim() || !form.name.trim()) { setErr('Code and name are required.'); return; }
    setSaving(true);
    try {
      await api.post('/admin/departments', form);
      setSuccess(`Department "${form.code}" saved.`);
      setForm({ code: '', name: '', color: COLORS[0] });
      load();
    } catch (ex) {
      setErr(ex.response?.data?.error || 'Failed to save department.');
    } finally { setSaving(false); }
  };

  const handleDelete = async (code) => {
    if (!confirm(`Delete department "${code}"? This cannot be undone.`)) return;
    try {
      await api.delete(`/admin/departments/${encodeURIComponent(code)}`);
      load();
    } catch (ex) {
      alert(ex.response?.data?.error || 'Cannot delete — department may have resources.');
    }
  };

  return (
    <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
      {/* Form */}
      <div className="card" style={{ minWidth: 320, flex: '0 0 320px' }}>
        <div className="card-t">Register Department</div>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
          <label style={{ fontSize: 11, color: 'var(--muted)' }}>Department Code *</label>
          <input className="inp" placeholder="e.g. LIM 01" value={form.code}
            onChange={e => setForm(f => ({ ...f, code: e.target.value }))} />
          <label style={{ fontSize: 11, color: 'var(--muted)' }}>Department Name *</label>
          <input className="inp" placeholder="e.g. Field Operations" value={form.name}
            onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
          <label style={{ fontSize: 11, color: 'var(--muted)' }}>Color</label>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {COLORS.map(c => (
              <div key={c} onClick={() => setForm(f => ({ ...f, color: c }))}
                style={{ width: 24, height: 24, borderRadius: 4, background: c, cursor: 'pointer',
                  outline: form.color === c ? '2px solid #fff' : 'none', outlineOffset: 1 }} />
            ))}
          </div>
          {err && <div style={{ color: 'var(--red)', fontSize: 12 }}>{err}</div>}
          {success && <div style={{ color: 'var(--green)', fontSize: 12 }}>{success}</div>}
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save Department'}
          </button>
        </form>
      </div>

      {/* List */}
      <div className="card" style={{ flex: 1, padding: 0 }}>
        <div style={{ padding: '14px 16px 10px', borderBottom: '1px solid var(--bdr)' }}>
          <span className="card-t">All Departments</span>
          <span style={{ fontSize: 11, color: 'var(--muted)', marginLeft: 8 }}>{depts.length} registered</span>
        </div>
        {loading ? <LoadingSpinner /> : (
          <table>
            <thead><tr><th>Code</th><th>Name</th><th>Color</th><th></th></tr></thead>
            <tbody>
              {depts.map(d => (
                <tr key={d.code}>
                  <td><span className="dp">{d.code}</span></td>
                  <td style={{ fontSize: 12 }}>{d.name}</td>
                  <td><div style={{ width: 20, height: 20, borderRadius: 3, background: d.color || '#4d9fff' }} /></td>
                  <td>
                    <button onClick={() => handleDelete(d.code)}
                      style={{ background: 'none', border: '1px solid var(--red)', color: 'var(--red)',
                        borderRadius: 4, padding: '2px 8px', cursor: 'pointer', fontSize: 11 }}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

/* ──────────── USER MANAGER ──────────── */
function UserManager() {
  const [users, setUsers] = useState([]);
  const [allDepts, setAllDepts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ username: '', password: '', role: 'user', deptCodes: [] });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [success, setSuccess] = useState('');
  const [editingUser, setEditingUser] = useState(null); // { id, deptCodes[] }

  const load = () => {
    setLoading(true);
    Promise.all([api.get('/admin/users'), api.get('/admin/departments')])
      .then(([u, d]) => { setUsers(u.data); setAllDepts(d.data); })
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const toggleDept = (code, arr, setArr) => {
    setArr(prev => prev.includes(code) ? prev.filter(c => c !== code) : [...prev, code]);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setErr(''); setSuccess('');
    if (!form.username.trim() || !form.password.trim()) { setErr('Username and password required.'); return; }
    setSaving(true);
    try {
      await api.post('/admin/users', form);
      setSuccess(`User "${form.username}" created.`);
      setForm({ username: '', password: '', role: 'user', deptCodes: [] });
      load();
    } catch (ex) {
      setErr(ex.response?.data?.error || 'Failed to create user.');
    } finally { setSaving(false); }
  };

  const handleUpdateDepts = async (userId, deptCodes) => {
    try {
      await api.put(`/admin/users/${userId}/departments`, { departments: deptCodes });
      setEditingUser(null);
      load();
    } catch (ex) {
      alert(ex.response?.data?.error || 'Failed to update departments.');
    }
  };

  const handleDeleteUser = async (userId, username) => {
    if (!confirm(`Delete user "${username}"?`)) return;
    try {
      await api.delete(`/admin/users/${userId}`);
      load();
    } catch (ex) {
      alert(ex.response?.data?.error || 'Cannot delete user.');
    }
  };

  return (
    <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
      {/* Create User Form */}
      <div className="card" style={{ minWidth: 320, flex: '0 0 320px' }}>
        <div className="card-t">Create User</div>
        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
          <label style={{ fontSize: 11, color: 'var(--muted)' }}>Username *</label>
          <input className="inp" placeholder="username" value={form.username}
            onChange={e => setForm(f => ({ ...f, username: e.target.value }))} />
          <label style={{ fontSize: 11, color: 'var(--muted)' }}>Password *</label>
          <input className="inp" type="password" placeholder="password" value={form.password}
            onChange={e => setForm(f => ({ ...f, password: e.target.value }))} />
          <label style={{ fontSize: 11, color: 'var(--muted)' }}>Role</label>
          <select className="inp" value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}>
            <option value="user">Department User</option>
            <option value="admin">Admin</option>
          </select>
          {form.role === 'user' && (
            <>
              <label style={{ fontSize: 11, color: 'var(--muted)' }}>Assign Departments</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {allDepts.map(d => (
                  <button key={d.code} type="button"
                    className={`fb${form.deptCodes.includes(d.code) ? ' dept-on' : ''}`}
                    onClick={() => toggleDept(d.code, form.deptCodes, (fn) => setForm(f => ({ ...f, deptCodes: fn(f.deptCodes) })))}>
                    {d.code}
                  </button>
                ))}
              </div>
            </>
          )}
          {err && <div style={{ color: 'var(--red)', fontSize: 12 }}>{err}</div>}
          {success && <div style={{ color: 'var(--green)', fontSize: 12 }}>{success}</div>}
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? 'Creating…' : 'Create User'}
          </button>
        </form>
      </div>

      {/* Users List */}
      <div className="card" style={{ flex: 1, padding: 0 }}>
        <div style={{ padding: '14px 16px 10px', borderBottom: '1px solid var(--bdr)' }}>
          <span className="card-t">All Users</span>
          <span style={{ fontSize: 11, color: 'var(--muted)', marginLeft: 8 }}>{users.length} registered</span>
        </div>
        {loading ? <LoadingSpinner /> : (
          <table>
            <thead>
              <tr>
                <th>Username</th><th>Role</th><th>Departments</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id}>
                  <td style={{ fontWeight: 600 }}>{u.username}</td>
                  <td><span className="tp">{u.role}</span></td>
                  <td>
                    {editingUser?.id === u.id ? (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        {allDepts.map(d => (
                          <button key={d.code} type="button"
                            className={`fb${editingUser.deptCodes.includes(d.code) ? ' dept-on' : ''}`}
                            onClick={() => setEditingUser(ev => ({
                              ...ev,
                              deptCodes: ev.deptCodes.includes(d.code)
                                ? ev.deptCodes.filter(c => c !== d.code)
                                : [...ev.deptCodes, d.code]
                            }))}>
                            {d.code}
                          </button>
                        ))}
                        <button type="button" onClick={() => handleUpdateDepts(u.id, editingUser.deptCodes)}
                          style={{ background: 'var(--green)', color: '#fff', border: 'none', borderRadius: 4,
                            padding: '2px 8px', cursor: 'pointer', fontSize: 11 }}>Save</button>
                        <button type="button" onClick={() => setEditingUser(null)}
                          style={{ background: 'none', border: '1px solid var(--bdr)', color: 'var(--muted)',
                            borderRadius: 4, padding: '2px 8px', cursor: 'pointer', fontSize: 11 }}>Cancel</button>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        {(u.departments || []).length === 0
                          ? <span style={{ color: 'var(--muted)', fontSize: 11 }}>All (Admin)</span>
                          : u.departments.map(c => <span key={c} className="dp">{c}</span>)
                        }
                      </div>
                    )}
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    {u.role !== 'admin' && (
                      <>
                        <button onClick={() => setEditingUser({ id: u.id, deptCodes: u.departments || [] })}
                          style={{ background: 'none', border: '1px solid var(--blue)', color: 'var(--blue)',
                            borderRadius: 4, padding: '2px 8px', cursor: 'pointer', fontSize: 11, marginRight: 4 }}>
                          Edit Depts
                        </button>
                        <button onClick={() => handleDeleteUser(u.id, u.username)}
                          style={{ background: 'none', border: '1px solid var(--red)', color: 'var(--red)',
                            borderRadius: 4, padding: '2px 8px', cursor: 'pointer', fontSize: 11 }}>
                          Delete
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
