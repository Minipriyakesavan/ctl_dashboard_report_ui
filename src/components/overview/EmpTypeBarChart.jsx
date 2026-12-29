import React from 'react';
import { Bar } from 'react-chartjs-2';
import { useNavigate } from 'react-router-dom';

export default function EmpTypeBarChart({ typeRows }) {
  const navigate = useNavigate();

  const data = {
    labels: typeRows.map((r) => `${r.type_label} (${r.count})`),
    datasets: [{
      label: 'Utilization %',
      data: typeRows.map((r) => r.utilization),
      backgroundColor: ['#f0a020', '#4d9fff', '#a78bfa'],
      borderWidth: 0,
    }],
  };

  const options = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { max: 100, grid: { color: 'rgba(44,58,82,0.4)' }, ticks: { color: '#6b7fa0', callback: (v) => `${v}%` } },
      y: { grid: { display: false }, ticks: { color: '#6b7fa0' } },
    },
    onClick: (_, elements) => {
      if (!elements.length) return navigate('/departments');
      const row = typeRows[elements[0].index];
      if (!row) return navigate('/departments');
      const PARAM_MAP = {
        'Temp PT': 'Temp', 'FT Hourly': 'Hourly',
        'FT Salary': 'Salary', 'PT Hourly': 'PartTime', 'Sub Contractor': 'PartTime',
      };
      const apiType = PARAM_MAP[row.type_label] || 'ALL';
      navigate(`/departments?empType=${apiType}&empLabel=${encodeURIComponent(row.type_label)}`);
    },
    onHover: (event, elements) => {
      event.native.target.style.cursor = elements.length ? 'pointer' : 'default';
    },
  };

  return (
    <div className="ch" style={{ height: 340 }}>
      <Bar data={data} options={options} />
    </div>
  );
}
