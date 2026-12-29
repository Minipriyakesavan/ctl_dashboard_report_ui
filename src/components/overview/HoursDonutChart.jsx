import React from 'react';
import { Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import { useNavigate } from 'react-router-dom';

ChartJS.register(ArcElement, Tooltip, Legend);

export default function HoursDonutChart({ revenue, overhead, leave, others, utilization }) {
  const navigate = useNavigate();

  const data = {
    labels: ['Revenue', 'Overhead', 'Others', 'VAC/SIC/HOL/FMLA/BREV/MIL'],
    datasets: [{
      data: [revenue, overhead, others, leave],
      backgroundColor: ['#28c76f', '#ea5455', '#f0a020', '#6b7fa0'],
      borderWidth: 0,
      hoverOffset: 4,
    }],
  };

  const options = {
    cutout: '70%',
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx) => { const n = Number(ctx.raw); const d = n % 1 !== 0 ? 2 : 0; return ` ${ctx.label}: ${n.toLocaleString('en', { minimumFractionDigits: d, maximumFractionDigits: d })} hrs`; },
        },
      },
    },
    onClick: () => navigate('/departments'),
    onHover: (event, elements) => {
      event.native.target.style.cursor = elements.length ? 'pointer' : 'default';
    },
  };

  return (
    <>
      <div className="donut-w">
        <Doughnut data={data} options={options} />
        <div className="donut-c">
          <div className="donut-cv">{utilization}%</div>
          <div className="donut-cl">Billable</div>
        </div>
      </div>
      <div className="legend">
        {[['#28c76f', 'Revenue'], ['#ea5455', 'Overhead'], ['#f0a020', 'Others'], ['#6b7fa0', 'VAC/SIC/HOL/FMLA/BREV/MIL']].map(([color, label]) => (
          <div key={label} className="li">
            <div className="ld" style={{ background: color }} />
            {label}
          </div>
        ))}
      </div>
    </>
  );
}
