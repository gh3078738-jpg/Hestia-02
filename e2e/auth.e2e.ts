import { expect, test } from '@playwright/test';

import { accounts, hasCredentials, missingCredentials, signIn } from './helpers';

test.describe('login page', () => {
  test('shows the form and the animated demo of the system', async ({ page }) => {
    await page.goto('/login');

    await expect(page.getByRole('heading', { name: 'Bem-vindo de volta' })).toBeVisible();
    await expect(page.getByText('Fale com a administração do condomínio')).toBeVisible();
    // Accounts are created by the condominium: there is no sign-up.
    await expect(page.getByText(/criar conta|cadastre-se/i)).toHaveCount(0);

    const tabs = page.getByRole('tab');
    await expect(tabs).toHaveText(['Encomendas', 'Reservas', 'Visitantes', 'Avisos']);
    await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
    // The fake app is on screen and a few seconds later the cursor has opened a dialog.
    await expect(page.getByText('Receber encomenda').first()).toBeVisible({ timeout: 15_000 });
  });

  test('tabs switch between the flows', async ({ page }) => {
    await page.goto('/login');
    for (const name of ['Reservas', 'Visitantes', 'Avisos', 'Encomendas']) {
      await page.getByRole('tab', { name }).click();
      await expect(page.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');
    }
  });

  test('validates empty fields before calling the server', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: /entrar/i }).click();

    await expect(page.getByText('Informe seu e-mail.')).toBeVisible();
    await expect(page.getByText('Informe sua senha.')).toBeVisible();
  });

  test('toggles password visibility', async ({ page }) => {
    await page.goto('/login');
    const password = page.getByLabel('Senha', { exact: true });
    await password.fill('segredo');

    await expect(password).toHaveAttribute('type', 'password');
    await page.getByRole('button', { name: 'Mostrar senha' }).click();
    await expect(password).toHaveAttribute('type', 'text');
  });

  test('refuses wrong credentials without revealing which part is wrong', async ({ page }) => {
    await page.goto('/login');
    // A unique address keeps this test out of the real accounts' throttle counter.
    await page.getByLabel('E-mail', { exact: true }).fill(`ninguem+${Date.now()}@hestia.local`);
    await page.getByLabel('Senha', { exact: true }).fill('senha-errada');
    await page.getByRole('button', { name: /entrar/i }).click();

    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('sends visitors without a session to the login and back to the page they wanted', async ({
    page,
  }) => {
    test.skip(!hasCredentials, missingCredentials);
    await page.goto('/reservas');
    await expect(page).toHaveURL(/\/login$/);

    await page.getByLabel('E-mail', { exact: true }).fill(accounts.resident.email);
    await page.getByLabel('Senha', { exact: true }).fill(accounts.resident.password ?? '');
    await page.getByRole('button', { name: /entrar/i }).click();

    await expect(page).toHaveURL(/\/reservas$/);
  });
});

test.describe('sessions', () => {
  test.skip(!hasCredentials, missingCredentials);

  for (const who of ['admin', 'porter', 'resident'] as const) {
    test(`${who} signs in and lands on the painel`, async ({ page }) => {
      await signIn(page, who);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(accounts[who].greeting);
    });
  }

  test('signing out ends the session', async ({ page }) => {
    await signIn(page, 'resident');
    await page.getByRole('button', { name: /Ana Beatriz/ }).click();
    await page.getByRole('menuitem', { name: 'Sair' }).click();

    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/reservas');
    await expect(page).toHaveURL(/\/login$/);
  });
});
