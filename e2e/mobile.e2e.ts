import { expect, test } from '@playwright/test';

import { hasCredentials, missingCredentials, signIn } from './helpers';

test.describe('small screens', () => {
  test('login shows the brand band and the form without horizontal scroll', async ({ page }) => {
    await page.goto('/login');

    await expect(page.getByRole('heading', { name: 'Bem-vindo de volta' })).toBeVisible();
    await expect(
      page.getByText('Encomendas, reservas, visitantes e avisos num só lugar.'),
    ).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('tables turn into cards and nothing is cut off', async ({ page }) => {
    test.skip(!hasCredentials, missingCredentials);
    await signIn(page, 'resident');
    await page.goto('/reservas');

    await expect(page.getByRole('heading', { name: 'Reservas' })).toBeVisible();
    await expect(page.locator('thead')).toBeHidden();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  const pages: Record<'admin' | 'porter' | 'resident', string[]> = {
    resident: [
      '/',
      '/reservas',
      '/encomendas',
      '/veiculos',
      '/avisos',
      '/notificacoes',
      '/estrutura/espacos',
      '/conta',
    ],
    porter: [
      '/',
      '/visitantes',
      '/encomendas',
      '/manutencao',
      '/moradores',
      '/estrutura/unidades',
      '/reservas',
    ],
    admin: [
      '/',
      '/moradores',
      '/funcionarios',
      '/estrutura/blocos',
      '/administradores',
      '/auditoria',
      '/manutencao',
    ],
  };

  for (const who of ['resident', 'porter', 'admin'] as const) {
    test(`no page scrolls sideways for ${who}`, async ({ page }) => {
      test.skip(!hasCredentials, missingCredentials);
      await signIn(page, who);
      for (const path of pages[who]) {
        await page.goto(path);
        await page.waitForLoadState('networkidle');
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, `${path} overflows by ${overflow}px`).toBeLessThanOrEqual(0);
      }
    });
  }

  test('the bottom bar and the menu reach every page of the profile', async ({ page }) => {
    test.skip(!hasCredentials, missingCredentials);
    await signIn(page, 'resident');

    const bar = page.getByRole('navigation', { name: 'Navegação principal' });
    await expect(bar.getByRole('link')).toHaveCount(3);
    await bar.getByRole('button', { name: 'Menu' }).click();

    const sheet = page.getByRole('dialog', { name: 'Menu' });
    await expect(sheet.getByRole('link', { name: 'Veículos' })).toBeVisible();
    await expect(sheet.getByRole('button', { name: 'Minha conta' })).toBeVisible();
    await expect(sheet.getByRole('button', { name: 'Sair' })).toBeVisible();

    await sheet.getByRole('link', { name: 'Veículos' }).click();
    await expect(page).toHaveURL(/\/veiculos$/);
    await expect(sheet).toBeHidden();
  });
});
