import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

// ── Mock AuthContext ──────────────────────────────────────────────────────────
const mockLogin = vi.fn();
vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({ user: null, login: mockLogin }),
}));

// ── Mock react-router navigate ────────────────────────────────────────────────
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useNavigate: () => mockNavigate };
});

import LoginPage from '../pages/LoginPage';

const renderLogin = () =>
  render(
    <MemoryRouter>
      <LoginPage />
    </MemoryRouter>
  );

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('renders username and password fields', () => {
    renderLogin();
    expect(screen.getByPlaceholderText(/username/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/password/i)).toBeInTheDocument();
  });

  test('renders a login button', () => {
    renderLogin();
    expect(screen.getByRole('button', { name: /login|sign in/i })).toBeInTheDocument();
  });

  test('calls login with entered credentials on submit', async () => {
    mockLogin.mockResolvedValueOnce({ role: 'admin' });
    renderLogin();

    fireEvent.change(screen.getByPlaceholderText(/username/i), { target: { value: 'admin' } });
    fireEvent.change(screen.getByPlaceholderText(/password/i), { target: { value: 'Admin@123' } });
    fireEvent.click(screen.getByRole('button', { name: /login|sign in/i }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith('admin', 'Admin@123');
    });
  });

  test('navigates to / on successful login', async () => {
    mockLogin.mockResolvedValueOnce({ role: 'admin' });
    renderLogin();

    fireEvent.change(screen.getByPlaceholderText(/username/i), { target: { value: 'admin' } });
    fireEvent.change(screen.getByPlaceholderText(/password/i), { target: { value: 'Admin@123' } });
    fireEvent.click(screen.getByRole('button', { name: /login|sign in/i }));

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/');
    });
  });

  test('shows error message on login failure', async () => {
    mockLogin.mockRejectedValueOnce(new Error('Invalid credentials'));
    renderLogin();

    fireEvent.change(screen.getByPlaceholderText(/username/i), { target: { value: 'admin' } });
    fireEvent.change(screen.getByPlaceholderText(/password/i), { target: { value: 'wrong' } });
    fireEvent.click(screen.getByRole('button', { name: /login|sign in/i }));

    await waitFor(() => {
      expect(screen.getByText(/invalid|incorrect|failed|error/i)).toBeInTheDocument();
    });
  });
});
