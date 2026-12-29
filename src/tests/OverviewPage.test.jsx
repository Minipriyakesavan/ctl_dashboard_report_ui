import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

// ── Mocks ─────────────────────────────────────────────────────────────────────

vi.mock('../api/axios', () => ({
  default: { get: vi.fn() },
}));

// Provide a real React context so useContext(PanelContext) returns a value
vi.mock('../components/layout/Layout', async () => {
  const React = await import('react');
  const PanelContext = React.createContext({ openPanel: () => {} });
  return { PanelContext };
});

// Silence chart.js canvas errors in jsdom
vi.mock('../components/overview/HoursDonutChart',    () => ({ default: () => <div data-testid="donut-chart" /> }));
vi.mock('../components/overview/DeptStackedBarChart', () => ({ default: () => <div data-testid="bar-chart" /> }));
vi.mock('../components/overview/EmpTypeBarChart',     () => ({ default: () => <div data-testid="emptype-chart" /> }));

import api from '../api/axios';
import OverviewPage from '../pages/OverviewPage';

const SUMMARY = {
  workforce: 121, dept_count: 10,
  hours_logged: 170000, revenue_hours: 110000,
  overhead_hours: 35000, leave_hours: 17000,
  other_hours: 8000, utilization: 64.7,
  period_label: '2024–2026',
};
const CHARTS   = { deptRows: [], typeRows: [] };
const INSIGHTS = [];
const PERFORMERS = { top: [], bottom: [] };

const renderOverview = () =>
  render(
    <MemoryRouter>
      <OverviewPage />
    </MemoryRouter>
  );

describe('OverviewPage', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  test('shows loading spinner initially', () => {
    api.get.mockResolvedValue({ data: SUMMARY });
    renderOverview();
    expect(screen.getByText(/loading/i)).toBeInTheDocument();
  });

  test('renders KPI cards after data loads', async () => {
    api.get
      .mockResolvedValueOnce({ data: SUMMARY })
      .mockResolvedValueOnce({ data: CHARTS })
      .mockResolvedValueOnce({ data: INSIGHTS })
      .mockResolvedValueOnce({ data: PERFORMERS });

    renderOverview();
    await waitFor(() => {
      expect(screen.getByText('Total Workforce')).toBeInTheDocument();
    });
    expect(screen.getByText('Utilization')).toBeInTheDocument();
    expect(screen.getByText('Hours Logged')).toBeInTheDocument();
  });

  test('shows workforce value from API', async () => {
    api.get
      .mockResolvedValueOnce({ data: SUMMARY })
      .mockResolvedValueOnce({ data: CHARTS })
      .mockResolvedValueOnce({ data: INSIGHTS })
      .mockResolvedValueOnce({ data: PERFORMERS });

    renderOverview();
    await waitFor(() => {
      expect(screen.getByText('121')).toBeInTheDocument();
    });
  });

  test('shows utilization percentage', async () => {
    api.get
      .mockResolvedValueOnce({ data: SUMMARY })
      .mockResolvedValueOnce({ data: CHARTS })
      .mockResolvedValueOnce({ data: INSIGHTS })
      .mockResolvedValueOnce({ data: PERFORMERS });

    renderOverview();
    await waitFor(() => {
      expect(screen.getByText('64.7%')).toBeInTheDocument();
    });
  });

  test('shows no-data message when workforce is 0', async () => {
    const empty = { ...SUMMARY, workforce: 0 };
    api.get
      .mockResolvedValueOnce({ data: empty })
      .mockResolvedValueOnce({ data: CHARTS })
      .mockResolvedValueOnce({ data: INSIGHTS })
      .mockResolvedValueOnce({ data: PERFORMERS });

    renderOverview();
    await waitFor(() => {
      expect(screen.getByText(/no data available/i)).toBeInTheDocument();
    });
  });

  test('shows no-data message when API returns null summary', async () => {
    api.get
      .mockResolvedValueOnce({ data: null })
      .mockResolvedValueOnce({ data: CHARTS })
      .mockResolvedValueOnce({ data: INSIGHTS })
      .mockResolvedValueOnce({ data: PERFORMERS });

    renderOverview();
    await waitFor(() => {
      expect(screen.getByText(/no data available/i)).toBeInTheDocument();
    });
  });

  test('renders chart placeholders', async () => {
    api.get
      .mockResolvedValueOnce({ data: SUMMARY })
      .mockResolvedValueOnce({ data: CHARTS })
      .mockResolvedValueOnce({ data: INSIGHTS })
      .mockResolvedValueOnce({ data: PERFORMERS });

    renderOverview();
    await waitFor(() => screen.getByText('Total Workforce'));
    expect(screen.getByTestId('donut-chart')).toBeInTheDocument();
    expect(screen.getByTestId('bar-chart')).toBeInTheDocument();
  });
});
