import { type Locator, type Page, expect } from '@playwright/test';

export type Who = 'admin' | 'porter' | 'resident';

export const accounts: Record<
  Who,
  { email: string; password: string | undefined; greeting: RegExp; role: RegExp }
> = {
  admin: {
    email: process.env.E2E_ADMIN_EMAIL ?? 'admin@hestia.local',
    password: process.env.E2E_ADMIN_PASSWORD,
    greeting: /Olá, Administração\./,
    role: /Síndico/i,
  },
  porter: {
    email: process.env.E2E_PORTER_EMAIL ?? 'portaria@hestia.local',
    password: process.env.E2E_DEMO_PASSWORD,
    greeting: /Olá, /,
    role: /Porteiro/i,
  },
  resident: {
    email: process.env.E2E_RESIDENT_EMAIL ?? 'ana@hestia.local',
    password: process.env.E2E_DEMO_PASSWORD,
    greeting: /Olá, Ana\./,
    role: /Morador/i,
  },
};

/** True when the passwords for the demo accounts were provided. */
export const hasCredentials = Boolean(
  process.env.E2E_ADMIN_PASSWORD && process.env.E2E_DEMO_PASSWORD,
);
export const missingCredentials =
  'Defina E2E_ADMIN_PASSWORD e E2E_DEMO_PASSWORD (veja e2e/README.md).';

export async function signIn(page: Page, who: Who) {
  const account = accounts[who];
  await page.goto('/login');
  await page.getByLabel('E-mail', { exact: true }).fill(account.email);
  await page.getByLabel('Senha', { exact: true }).fill(account.password ?? '');
  await page.getByRole('button', { name: /entrar/i }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

/** The control that follows a field label inside a dialog (labels are not linked by id in the app). */
export function field(scope: Locator, label: string) {
  return scope.locator(`xpath=.//label[normalize-space(.)="${label}"]/following-sibling::*[1]`);
}

/** Short unique suffix so repeated runs never collide on names. */
export function uniqueId() {
  return `${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
}

/** A date far enough ahead (yyyy-mm-dd) and different on every run, to avoid reservation conflicts. */
export function futureIsoDate() {
  const date = new Date(Date.now() + (45 + Math.floor(Math.random() * 600)) * 86_400_000);
  return date.toISOString().slice(0, 10);
}

export function dialogOf(page: Page, title: string | RegExp) {
  return page.getByRole('dialog').filter({ hasText: title });
}

/** Full text of the first <option> that contains `text`, for selects whose options carry extra detail. */
export async function optionText(select: Locator, text: string) {
  const option = select.locator('option', { hasText: text }).first();
  return (await option.textContent())?.trim() ?? text;
}
