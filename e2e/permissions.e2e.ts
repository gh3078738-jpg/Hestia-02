import { expect, test } from '@playwright/test';

import { hasCredentials, missingCredentials, signIn } from './helpers';

test.skip(!hasCredentials, missingCredentials);

test.describe('what each role can open', () => {
  test('resident is sent back to the painel from staff-only pages', async ({ page }) => {
    await signIn(page, 'resident');
    for (const path of [
      '/manutencao',
      '/visitantes',
      '/administradores',
      '/moradores',
      '/auditoria',
    ]) {
      await page.goto(path);
      await expect(page, `resident opened ${path}`).toHaveURL(/\/$/);
    }
  });

  test('resident sees packages but cannot register them', async ({ page }) => {
    await signIn(page, 'resident');
    await page.goto('/encomendas');

    await expect(page.getByRole('heading', { name: 'Encomendas' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Receber encomenda' })).toHaveCount(0);
  });

  test('porter registers visitors and packages but cannot manage administrators', async ({
    page,
  }) => {
    await signIn(page, 'porter');
    await page.goto('/encomendas');
    await expect(page.getByRole('button', { name: 'Receber encomenda' })).toBeVisible();
    await page.goto('/visitantes');
    await expect(page.getByRole('button', { name: 'Registrar entrada' })).toBeVisible();

    await page.goto('/administradores');
    await expect(page).toHaveURL(/\/$/);
  });

  test('only the administration can write notices', async ({ page }) => {
    await signIn(page, 'resident');
    await page.goto('/avisos');
    await expect(page.getByRole('button', { name: 'Novo aviso' })).toHaveCount(0);
  });

  test('the side menu matches the role', async ({ page }) => {
    await signIn(page, 'resident');
    const nav = page.getByRole('navigation');
    await expect(nav.getByRole('link', { name: 'Reservas' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Visitantes' })).toHaveCount(0);
    await expect(nav.getByRole('link', { name: 'Administradores' })).toHaveCount(0);
  });
});
