import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RedirectIfAuthenticated, RequireAuth } from './guards';

const auth = { user: null as null | { status: string }, isLoading: false };
vi.mock('./use-auth', () => ({ useAuth: () => auth }));

function renderAt(entry: string | { pathname: string; state?: unknown }) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route
          path="/login"
          element={
            <RedirectIfAuthenticated>
              <p>Tela de login</p>
            </RedirectIfAuthenticated>
          }
        />
        <Route
          path="/reservas"
          element={
            <RequireAuth>
              <p>Reservas</p>
            </RequireAuth>
          }
        />
        <Route path="/" element={<p>Painel</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('route guards', () => {
  afterEach(() => {
    cleanup();
    auth.user = null;
    auth.isLoading = false;
  });

  it('sends visitors without a session to the login', () => {
    renderAt('/reservas');
    expect(screen.getByText('Tela de login')).toBeInTheDocument();
  });

  it('lets signed-in people open protected pages', () => {
    auth.user = { status: 'ACTIVE' };
    renderAt('/reservas');
    expect(screen.getByText('Reservas')).toBeInTheDocument();
  });

  it('sends inactive accounts back to the login', () => {
    auth.user = { status: 'INACTIVE' };
    renderAt('/reservas');
    expect(screen.getByText('Tela de login')).toBeInTheDocument();
  });

  it('returns to the page the person wanted once signed in', () => {
    auth.user = { status: 'ACTIVE' };
    renderAt({ pathname: '/login', state: { from: '/reservas' } });
    expect(screen.getByText('Reservas')).toBeInTheDocument();
  });

  it('goes to the painel when there was no previous page', () => {
    auth.user = { status: 'ACTIVE' };
    renderAt('/login');
    expect(screen.getByText('Painel')).toBeInTheDocument();
  });
});
