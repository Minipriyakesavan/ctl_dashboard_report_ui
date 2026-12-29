import React from 'react';
import { Bar } from 'react-chartjs-2';

export default function ManagerBarChart({ managers }) {
  if (!managers?.length) return null;
  const data = {
    labels: managers.map((m) => m.manager.split(' ').slice(-1)[0]),
    datasets: [{
      label: 'Utilization %',
      data: managers.map((m) => m.util),
      backgroundColor: '#4d9fff',
      borderWidth: 0,
    }],
  };
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          title: (items) => managers[items[0].dataIndex]?.manager || '',
          label: (ctx) => ` ${parseFloat(ctx.parsed.y).toFixed(1)}% utilization`,
        },
      },
    },
    scales: {
      x: { grid: { color: 'rgba(44,58,82,0.4)' }, ticks: { color: '#6b7fa0' } },
      y: { max: 100, grid: { color: 'rgba(44,58,82,0.4)' }, ticks: { color: '#6b7fa0', callback: (v) => `${v}%` } },
    },
  };
  return (
    <div style={{ height: 200 }}>
      <Bar data={data} options={options} />
    </div>
  );
}
