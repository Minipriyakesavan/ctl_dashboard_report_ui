import React, { useEffect, useState } from 'react';
import api from '../../api/axios';
import { N, UC, INI, TS } from '../../utils/formatters';

export default function EmployeePanel({ empId, onClose }) {
  const [emp, setEmp] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!empId) { setEmp(null); return; }
    setLoading(true);
    api.get(`/resources/${encodeURIComponent(empId)}`)
      .then((r) => setEmp(r.data))
      .catch(() => setEmp(null))
      .finally(() => setLoading(false));
  }, [empId]);

  const utilColor = emp ? UC(emp.util) : 'var(--muted)';
  const alertColor = emp
    ? emp.util >= 80 ? 'var(--green)' : emp.util >= 50 ? 'var(--amber)' : 'var(--red)'
    : 'var(--bdr)';
  const alertMsg = emp
    ? emp.util >= 80 ? `Strong performer. Billable utilization is excellent at ${emp.util}%.`
    : emp.util >= 50 ? `Moderate utilization. ${emp.util}% — review allocation for improvement opportunities.`
    : `Low utilization at ${emp.util}%. Consider reviewing project assignment and overhead allocation.`
    : '';

  return (
    <div className={`panel${empId ? ' open' : ''}`}>
      <div className="panel-hdr">
        <div>
          <div className="panel-t" id="p-title">{emp?.name || 'Loading...'}</div>
          <div className="panel-s">{emp ? `${emp.dept_code} · ${TS(emp.emp_type || '')}` : ''}</div>
        </div>
        <button className="pclose" onClick={onClose}>✕</button>
      </div>

      <div className="panel-body">
        {loading && <div style={{ color: 'var(--muted)', fontFamily: 'var(--mono)', fontSize: 11 }}>Loading...</div>}

        {emp && (
          <>
            <div className="psec">
              <div className="emp-card-top">
                <div className="emp-top-row">
                  <div className="avatar">{INI(emp.name)}</div>
                  <div>
                    <div className="emp-n">{emp.name}</div>
                    <div className="emp-m">{emp.emp_id} · Mgr: {emp.manager}</div>
                  </div>
                </div>
              </div>

              <div className="big-util">
                <div className="bu-v" style={{ color: utilColor }}>{emp.util}%</div>
                <div className="bu-bar"><div className="bu-fill" style={{ width: `${Math.min(emp.util, 100)}%`, background: utilColor }} /></div>
                <div className="bu-l">Billable Utilization</div>
              </div>

              <div className="alert-box" style={{ borderLeftColor: alertColor }}>
                {alertMsg}
              </div>
            </div>

            <div className="psec">
              <div className="psec-t">Hour Breakdown</div>
              <div className="mini-stats">
                <div className="ms"><div className="ms-l">Total</div><div className="ms-v">{N(emp.total)}</div></div>
                <div className="ms"><div className="ms-l">Billable</div><div className="ms-v g">{N(emp.billable)}</div></div>
                <div className="ms"><div className="ms-l">Overhead</div><div className="ms-v r">{N(emp.overhead)}</div></div>
              </div>
              <div className="hb">
                {[
                  ['Bill (no OH)', emp.bill_no_oh],
                  ['Bill (w/ OH)', emp.bill_with_oh],
                  ['Lumpsum', emp.lumpsum],
                  ['Others', emp.others],
                  ['VAC/SIC/HOL/FMLA/BREV/MIL', emp.leave_hrs],
                ].map(([label, val]) => (
                  <div key={label} className="hbi">
                    <span className="hbl">{label}</span>
                    <span className="hbv">{N(val)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="psec">
              <div className="psec-t">Hour Allocation</div>
              {[
                { label: 'Billable', value: emp.billable, total: emp.total, color: 'var(--green)' },
                { label: 'Overhead', value: emp.overhead, total: emp.total, color: 'var(--red)' },
                { label: 'Others', value: emp.others, total: emp.total, color: 'var(--amber)' },
                { label: 'VAC/SIC/HOL/FMLA/BREV/MIL', value: emp.leave_hrs, total: emp.total, color: 'var(--muted)' },
              ].map(({ label, value, total, color }) => (
                <div key={label} className="alloc-bar">
                  <div className="alloc-hdr">
                    <span>{label}</span>
                    <span>{N(value)} hrs ({total > 0 ? ((value / total) * 100).toFixed(1) : 0}%)</span>
                  </div>
                  <div className="alloc-bg">
                    <div className="alloc-fill" style={{ width: `${total > 0 ? (value / total) * 100 : 0}%`, background: color }} />
                  </div>
                </div>
              ))}
            </div>

            {emp.peers?.length > 0 && (
              <div className="psec">
                <div className="psec-t">Dept Peers — {emp.dept_code}</div>
                <table style={{ fontSize: 15 }}>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th className="r">Total</th>
                      <th className="r">Util%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {emp.peers.map((p) => (
                      <tr key={p.emp_id}>
                        <td style={{ fontWeight: p.emp_id === emp.emp_id ? 700 : 400 }}>{p.name}</td>
                        <td className="r mono">{N(p.total)}</td>
                        <td className="r mono" style={{ color: UC(p.util) }}>{p.util}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
