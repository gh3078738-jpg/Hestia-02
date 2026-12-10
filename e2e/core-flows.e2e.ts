import { type Page, expect, test } from '@playwright/test';

import {
  dialogOf,
  field,
  futureIsoDate,
  hasCredentials,
  missingCredentials,
  optionText,
  signIn,
  uniqueId,
} from './helpers';

/**
 * The everyday flows the login animations show (scripts/login-animations), done for real:
 * receive and pick up a package, book a space, register a visitor, publish a notice.
 * If one fails because a label changed, update scripts/login-animations/scenes.js too
 * and render the clips again (pnpm animations:login).
 */
test.skip(!hasCredentials, missingCredentials);

const L = {
  packages: {
    nav: 'Encomendas',
    open: 'Receber encomenda',
    dialog: 'Receber encomenda',
    description: 'Caixa grande — Loggi',
    descriptionField: 'Descrição',
    unitField: 'Unidade',
    unit: 'Bloco A · 101',
    submit: 'Registrar recebimento',
    waiting: 'Aguardando retirada',
    pickedUp: 'Retirada',
    rowAction: 'Ações da encomenda',
    pickUpAction: 'Marcar como retirada',
    confirmTitle: 'Confirmar retirada?',
    confirm: 'Registrar retirada',
  },
  reservations: {
    nav: 'Reservas',
    open: 'Nova reserva',
    dialog: 'Nova reserva',
    spaceField: 'Espaço',
    space: 'Salão de festas',
    dateField: 'Data',
    startField: 'Início',
    endField: 'Término',
    start: '18:00',
    end: '22:00',
    submit: 'Confirmar reserva',
    confirmed: 'Confirmada',
    conflict: 'Este horário já está reservado para o espaço.',
  },
  visitors: {
    nav: 'Visitantes',
    open: 'Registrar entrada',
    dialog: 'Registrar entrada',
    nameField: 'Nome',
    name: 'Cláudia Menezes',
    unitField: 'Unidade visitada',
    unit: 'Bloco B · 102',
    submit: 'Registrar entrada',
    inside: 'No condomínio',
    rowAction: 'Ações do visitante',
    exitAction: 'Registrar saída',
    exitTitle: 'Registrar saída?',
    closed: 'Encerrada',
  },
  notices: {
    nav: 'Avisos',
    open: 'Novo aviso',
    dialog: 'Novo aviso',
    titleField: 'Título',
    title: 'Assembleia ordinária',
    categoryField: 'Categoria',
    category: 'Assembleia',
    statusField: 'Situação',
    status: 'Publicado',
    bodyField: 'Conteúdo',
    body: 'Pauta: orçamento anual e taxa condominial. Sábado, 19h, no salão de festas.',
    submit: 'Salvar aviso',
  },
} as const;

async function openAs(page: Page, who: 'admin' | 'porter' | 'resident', path: string) {
  await signIn(page, who);
  await page.goto(path);
}

test('packages: the porter receives, the resident sees it waiting, the porter registers the pickup', async ({
  browser,
}) => {
  const description = `${L.packages.description} ${uniqueId()}`;

  const porterContext = await browser.newContext();
  const porter = await porterContext.newPage();
  await openAs(porter, 'porter', '/encomendas');
  await porter.getByRole('button', { name: L.packages.open }).click();
  const dialog = dialogOf(porter, L.packages.dialog);
  await field(dialog, L.packages.descriptionField).fill(description);
  // Unit pickers always require a block first.
  await field(dialog, 'Bloco').selectOption({ label: 'Bloco A' });
  await field(dialog, L.packages.unitField).selectOption({
    label: await optionText(field(dialog, L.packages.unitField), '101'),
  });
  await dialog.getByRole('button', { name: L.packages.submit }).click();

  const row = porter.getByRole('row').filter({ hasText: description });
  await expect(row).toContainText(L.packages.waiting);

  // The resident of that unit sees it under Encomendas, waiting for pickup.
  const residentContext = await browser.newContext();
  const resident = await residentContext.newPage();
  await signIn(resident, 'resident');
  await resident.getByRole('navigation').getByRole('link', { name: L.packages.nav }).click();
  await expect(resident.getByRole('row').filter({ hasText: description })).toContainText(
    L.packages.waiting,
  );

  await row.getByRole('button', { name: L.packages.rowAction }).click();
  await porter.getByRole('menuitem', { name: L.packages.pickUpAction }).click();
  const confirm = dialogOf(porter, L.packages.confirmTitle);
  await confirm.getByRole('button', { name: L.packages.confirm }).click();
  await expect(row).toContainText(L.packages.pickedUp);

  await resident.reload();
  await expect(resident.getByRole('row').filter({ hasText: description })).toContainText(
    L.packages.pickedUp,
  );
  await porterContext.close();
  await residentContext.close();
});

test('reservations: the resident books the hall and a second booking at the same time is refused', async ({
  page,
}) => {
  const date = futureIsoDate();
  await openAs(page, 'resident', '/reservas');

  const book = async (start: string, end: string) => {
    await page.getByRole('button', { name: L.reservations.open }).click();
    const dialog = dialogOf(page, L.reservations.dialog);
    await field(dialog, L.reservations.spaceField).selectOption({
      label: await optionText(field(dialog, L.reservations.spaceField), L.reservations.space),
    });
    await field(dialog, L.reservations.dateField).fill(date);
    await field(dialog, L.reservations.startField).fill(start);
    await field(dialog, L.reservations.endField).fill(end);
    await dialog.getByRole('button', { name: L.reservations.submit }).click();
    return dialog;
  };

  await book(L.reservations.start, L.reservations.end);
  await expect(dialogOf(page, L.reservations.dialog)).toHaveCount(0);
  // A resident's request waits for the front desk to confirm it.
  await expect(
    page.getByRole('row').filter({ hasText: L.reservations.space }).first(),
  ).toContainText('Pendente');

  const dialog = await book('20:00', '23:00');
  await expect(dialog.getByText(L.reservations.conflict)).toBeVisible();
});

test('visitors: the porter registers entry and exit', async ({ page }) => {
  const name = `${L.visitors.name} ${uniqueId()}`;
  await openAs(page, 'porter', '/visitantes');

  await page.getByRole('button', { name: L.visitors.open }).first().click();
  const dialog = dialogOf(page, L.visitors.dialog);
  await field(dialog, L.visitors.nameField).fill(name);
  await field(dialog, 'Bloco').selectOption({ index: 1 });
  await field(dialog, L.visitors.unitField).selectOption({ index: 1 });
  await dialog.getByRole('button', { name: L.visitors.submit }).click();

  const row = page.getByRole('row').filter({ hasText: name });
  await expect(row).toContainText(L.visitors.inside);

  await row.getByRole('button', { name: L.visitors.rowAction }).click();
  await page.getByRole('menuitem', { name: L.visitors.exitAction }).click();
  await dialogOf(page, L.visitors.exitTitle)
    .getByRole('button', { name: L.visitors.exitAction })
    .click();

  await expect(row).toContainText(L.visitors.closed);
});

test('notices: the administration publishes and the resident reads it on the painel', async ({
  browser,
}) => {
  const title = `${L.notices.title} ${uniqueId()}`;

  const adminContext = await browser.newContext();
  const admin = await adminContext.newPage();
  await openAs(admin, 'admin', '/avisos');
  await admin.getByRole('button', { name: L.notices.open }).click();
  const dialog = dialogOf(admin, L.notices.dialog);
  await field(dialog, L.notices.titleField).fill(title);
  await field(dialog, L.notices.categoryField).fill(L.notices.category);
  await field(dialog, L.notices.statusField).selectOption({ label: L.notices.status });
  await field(dialog, L.notices.bodyField).fill(L.notices.body);
  await dialog.getByRole('button', { name: L.notices.submit }).click();
  await expect(admin.getByText(title)).toBeVisible();

  const residentContext = await browser.newContext();
  const resident = await residentContext.newPage();
  await signIn(resident, 'resident');
  await expect(resident.getByText(title)).toBeVisible();

  await adminContext.close();
  await residentContext.close();
});
