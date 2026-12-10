import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api';

import { LoginPage } from './login-page';

const mutateAsync = vi.fn();

vi.mock('@/app/use-auth', () => ({
  useAuth: () => ({ login: { mutateAsync, isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
// The animated panel has its own tests; keep this one about the form.
vi.mock('./login-video', () => ({ LoginVideo: () => <div data-testid="login-video" /> }));

function renderLogin(initial: string | { pathname: string; state: unknown } = '/login') {
  return render(
    <MemoryRouter initialEntries={[initial]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<p>Painel</p>} />
        <Route path="/reservas" element={<p>Reservas</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('LoginPage', () => {
  beforeEach(() => {
    mutateAsync.mockReset();
  });
  afterEach(cleanup);

  it('shows the animated panel and tells people who to ask for access', () => {
    renderLogin();

    expect(screen.getByTestId('login-video')).toBeInTheDocument();
    expect(screen.getByText(/Fale com a administração do condomínio/)).toBeInTheDocument();
    // Accounts are created by the condominium, never from this screen.
    expect(screen.queryByText(/criar conta|cadastre-se/i)).not.toBeInTheDocument();
  });

  it('offers the tour on small screens, with no account creation', () => {
    renderLogin();
    expect(screen.getByRole('button', { name: /ver como funciona/i })).toBeInTheDocument();
  });

  it('validates empty and malformed input before calling the API', async () => {
    const user = userEvent.setup();
    renderLogin();

    await user.click(screen.getByRole('button', { name: /entrar/i }));
    expect(await screen.findByText('Informe seu e-mail.')).toBeInTheDocument();
    expect(screen.getByText('Informe sua senha.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('E-mail'), 'sem-arroba');
    await user.type(screen.getByLabelText('Senha'), 'x');
    await user.click(screen.getByRole('button', { name: /entrar/i }));
    expect(await screen.findByText('Informe um e-mail válido.')).toBeInTheDocument();
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('toggles password visibility', async () => {
    const user = userEvent.setup();
    renderLogin();
    const password = screen.getByLabelText('Senha');

    expect(password).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Mostrar senha' }));
    expect(password).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Ocultar senha' }));
    expect(password).toHaveAttribute('type', 'password');
  });

  it('signs in and goes to the painel', async () => {
    mutateAsync.mockResolvedValue({ user: { role: 'PORTER' } });
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText('E-mail'), 'ana@hestia.local');
    await user.type(screen.getByLabelText('Senha'), 'segredo');
    await user.click(screen.getByRole('button', { name: /entrar/i }));

    await waitFor(() =>
      expect(mutateAsync).toHaveBeenCalledWith({ email: 'ana@hestia.local', password: 'segredo' }),
    );
    expect(await screen.findByText('Painel')).toBeInTheDocument();
  });

  it('returns to the page the person tried to open', async () => {
    mutateAsync.mockResolvedValue({ user: { role: 'PORTER' } });
    const user = userEvent.setup();
    renderLogin({ pathname: '/login', state: { from: '/reservas' } });

    await user.type(screen.getByLabelText('E-mail'), 'ana@hestia.local');
    await user.type(screen.getByLabelText('Senha'), 'segredo');
    await user.click(screen.getByRole('button', { name: /entrar/i }));

    expect(await screen.findByText('Reservas')).toBeInTheDocument();
  });

  it('shows the server message when the login is refused', async () => {
    mutateAsync.mockRejectedValue(
      new ApiError(401, {
        error: { code: 'invalid_credentials', message: 'E-mail ou senha incorretos.' },
      }),
    );
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText('E-mail'), 'ana@hestia.local');
    await user.type(screen.getByLabelText('Senha'), 'errada');
    await user.click(screen.getByRole('button', { name: /entrar/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.');
  });
});
