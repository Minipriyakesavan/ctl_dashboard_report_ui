import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({ isAdmin: false }),
}));

import NavTabs from '../components/layout/NavTabs';

const renderNav = (isAdmin = false) => {
  // Re-mock with desired isAdmin value
  vi.mocked(require('../auth/AuthContext').useAuth).mockReturnValue({ isAdmin });
  return render(
    <MemoryRouter initialEntries={['/']}>
      <NavTabs />
    </MemoryRouter>
  );
};

describe('NavTabs', () => {
  test('renders core tabs for all users', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <NavTabs />
      </MemoryRouter>
    );
    expect(screen.getByText('Overview')).toBeInTheDocument();
    expect(screen.getByText('All Resources')).toBeInTheDocument();
    expect(screen.getByText('Department Summary')).toBeInTheDocument();
  });

  test('does not show Upload Data or Admin for non-admin', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <NavTabs />
      </MemoryRouter>
    );
    expect(screen.queryByText('Upload Data')).not.toBeInTheDocument();
    expect(screen.queryByText('Admin')).not.toBeInTheDocument();
  });

  test('navigates on tab click', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <NavTabs />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByText('All Resources'));
    expect(mockNavigate).toHaveBeenCalledWith('/resources');
  });
});
