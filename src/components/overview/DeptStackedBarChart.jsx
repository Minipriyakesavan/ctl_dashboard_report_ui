import React from 'react';
import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip, Legend } from 'chart.js';
import { useNavigate } from 'react-router-dom';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

export default function DeptStackedBarChart({ deptRows }) {
  const navigate = useNavigate();

  const labels = deptRows.map((r) => r.dept_code);
  const data = {
    labels,
    datasets: [
      { label: 'Revenue', data: deptRows.map((r) => r.billable), backgroundColor: '#28c76f' },
      { label: 'Overhead', data: deptRows.map((r) => r.overhead), backgroundColor: '#ea5455' },
      { label: 'Others', data: deptRows.map((r) => r.others), backgroundColor: '#f0a020' },
      { label: 'VAC/SIC/HOL/FMLA/BREV/MIL', data: deptRows.map((r) => r.leave_hrs), backgroundColor: '#6b7fa0' },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { stacked: true, grid: { color: 'rgba(44,58,82,0.4)' }, ticks: { color: '#6b7fa0' } },
      y: { stacked: true, grid: { color: 'rgba(44,58,82,0.4)' }, ticks: { color: '#6b7fa0' } },
    },
    onClick: (_, elements) => {
      if (elements.length) {
        const dept = labels[elements[0].index];
        navigate(`/departments?dept=${encodeURIComponent(dept)}`);
      }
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
