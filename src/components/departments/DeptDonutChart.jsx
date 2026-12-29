import React from 'react';
import { Doughnut } from 'react-chartjs-2';

export default function DeptDonutChart({ stats }) {
  if (!stats) return null;
  const data = {
    labels: ['Billable', 'Overhead', 'Others', 'VAC/SIC/HOL/FMLA/BREV/MIL'],
    datasets: [{
      data: [stats.billable, stats.overhead, stats.others, stats.leave_hrs],
      backgroundColor: ['#28c76f', '#ea5455', '#f0a020', '#6b7fa0'],
      borderWidth: 0,
    }],
  };
  const options = {
    cutout: '65%',
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx) => { const n = Number(ctx.raw); const d = n % 1 !== 0 ? 2 : 0; return ` ${ctx.label}: ${n.toLocaleString('en', { minimumFractionDigits: d, maximumFractionDigits: d })} hrs`; },
        },
      },
    },
  };
  return (
    <div style={{ position: 'relative', height: 200 }}>
      <Doughnut data={data} options={options} />
      <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', textAlign: 'center' }}>
        <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--amber)' }}>{stats.util}%</div>
        <div style={{ fontFamily: 'var(--mono)', fontSize: 8, color: 'var(--muted)', textTransform: 'uppercase' }}>Util</div>
      </div>
    </div>
  );
}
