import { expect, test, type Page } from '@playwright/test';
import { reset } from './db';

test.beforeEach(async () => {
  await reset();
});

const NAMES = { asha: 'Asha Verma', ravi: 'Ravi Menon', meera: 'Meera Iyer' } as const;
type Who = keyof typeof NAMES;

async function signIn(page: Page, who: Who) {
  await page.goto('/');
  await page.getByTestId(`login-${who}`).click();
  await expect(page.getByTestId('whoami')).toHaveText(NAMES[who]);
}

/** Uses the in-app switcher and waits until the new session is really active. */
async function switchTo(page: Page, who: Who) {
  await page.getByTestId(`switch-${who}`).click();
  await expect(page.getByTestId('whoami')).toHaveText(NAMES[who]);
}

test('Viewer sees published documents only, with no way to create or edit', async ({ page }) => {
  await signIn(page, 'meera');
  await expect(page.getByTestId('my-permissions')).toHaveText('documents.read');
  await expect(page.getByTestId('doc-list')).toContainText('Q1 content plan');
  await expect(page.getByTestId('doc-list')).not.toContainText('Draft: launch announcement');
  await expect(page.getByTestId('no-create')).toBeVisible();

  await page.getByRole('link', { name: /Q1 content plan/ }).click();
  await expect(page).toHaveURL(/\/app\/documents\/\d+$/);
  await expect(page.getByTestId('doc-body')).toBeVisible();
  await expect(page.getByTestId('edit-form')).toHaveCount(0);
  await expect(page.getByTestId('delete')).toHaveCount(0);
});

test('a hidden action called anyway is refused by the server and logged', async ({ page }) => {
  await signIn(page, 'meera');
  await page.getByRole('link', { name: /Q1 content plan/ }).click();
  await page.getByTestId('probe-delete').click();
  await expect(page.getByTestId('probe-delete-result')).toContainText('Refused by the server');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Q1 content plan' })).toBeVisible();

  await switchTo(page, 'asha');
  await page.goto('/app/audit');
  const denied = page.getByTestId('audit-table').locator('tr', { hasText: 'documents.delete' }).filter({ hasText: 'denied' });
  await expect(denied.first()).toContainText('Meera Iyer');
});

test('a locked page refuses on the server even when opened directly', async ({ page }) => {
  await signIn(page, 'ravi');
  await page.goto('/app/roles');
  await expect(page.getByTestId('forbidden')).toContainText('roles.manage');
  await page.goto('/app/audit');
  await expect(page.getByTestId('forbidden')).toContainText('audit.read');
});

test('Admin grants publish to Editor, and it applies on the next click', async ({ page }) => {
  await signIn(page, 'ravi');
  await page.getByRole('link', { name: /Draft: launch announcement/ }).click();
  await expect(page).toHaveURL(/\/app\/documents\/\d+$/);
  await expect(page.getByTestId('doc-status')).toHaveText('draft');
  await expect(page.getByTestId('publish')).toHaveCount(0);
  const draftUrl = page.url();

  await switchTo(page, 'asha');
  await page.goto('/app/roles');
  await page.getByTestId('toggle-editor-documents.publish').click();
  await expect(page.getByTestId('toggle-editor-documents.publish')).toHaveText('✓ Granted');

  await switchTo(page, 'ravi');
  await page.goto(draftUrl);
  await page.getByTestId('publish').click();
  await expect(page.getByTestId('doc-status')).toHaveText('published');
});

test('revoking a permission takes it away immediately, even from a signed-in user', async ({ page, browser }) => {
  const meera = await browser.newPage();
  await signIn(meera, 'meera');
  await expect(meera.getByTestId('doc-list')).toBeVisible();

  await signIn(page, 'asha');
  await page.goto('/app/roles');
  await page.getByTestId('toggle-viewer-documents.read').click();
  await expect(page.getByTestId('toggle-viewer-documents.read')).toHaveText('Grant');

  await meera.reload();
  await expect(meera.getByTestId('forbidden')).toContainText('documents.read');
  await meera.close();
});

test('the last holder of roles.manage cannot be removed', async ({ page }) => {
  await signIn(page, 'asha');
  await page.goto('/app/roles');
  await page.getByTestId('toggle-admin-roles.manage').click();
  await expect(page.locator('.result.bad')).toContainText('At least one role must keep');
  await page.reload();
  await expect(page.getByTestId('toggle-admin-roles.manage')).toHaveText('✓ Granted');
});

test('Editor creates a draft', async ({ page }) => {
  await signIn(page, 'ravi');
  const form = page.getByTestId('create-form');
  await form.getByLabel('Title').fill('Release notes 2.4');
  await form.getByLabel('Body').fill('Faster search and a new export button.');
  await form.getByRole('button', { name: 'Create draft' }).click();
  await expect(page.getByRole('heading', { name: 'Release notes 2.4' })).toBeVisible();
  await expect(page.getByTestId('doc-status')).toHaveText('draft');
});
