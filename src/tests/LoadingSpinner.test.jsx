import { describe, test, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import LoadingSpinner from '../components/shared/LoadingSpinner';

describe('LoadingSpinner', () => {
  test('renders default text', () => {
    render(<LoadingSpinner />);
    expect(screen.getByText('Loading...')).toBeInTheDocument();
  });

  test('renders custom text', () => {
    render(<LoadingSpinner text="Please wait" />);
    expect(screen.getByText('Please wait')).toBeInTheDocument();
  });

  test('has a .spinner element', () => {
    const { container } = render(<LoadingSpinner />);
    expect(container.querySelector('.spinner')).toBeInTheDocument();
  });

  test('wraps in .loading container', () => {
    const { container } = render(<LoadingSpinner />);
    expect(container.querySelector('.loading')).toBeInTheDocument();
  });
});
