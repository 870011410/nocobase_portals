import { DEFAULT_ADMIN_CREDENTIALS } from '@nocobase/app-plugin-authentication/testing';
import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';

const base = process.env.SALES_TEST_APP_URL;
test.skip(!base, 'Set SALES_TEST_APP_URL to a disposable local application.');

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
  test(`sales saves and recovers failed reads at ${viewport.width}px`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize(viewport);
    const url = new URL(base!);
    expect(['localhost', '127.0.0.1']).toContain(url.hostname);
    await page.goto(base!.replace(/\/$/, '') + '/portals/sales');
    await page
      .getByLabel('Username or email')
      .fill(DEFAULT_ADMIN_CREDENTIALS.username);
    await page
      .getByLabel('Password', { exact: true })
      .fill(DEFAULT_ADMIN_CREDENTIALS.password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();

    const workspace = '**/api/portals/sales/workspace';
    const retry = page.getByRole('button', { name: 'Retry', exact: true });
    const addCustomer = page.getByRole('button', { name: 'Add customer' });
    await expect(addCustomer).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Sales workspace' }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Refresh', exact: true }),
    ).toHaveCount(0);
    await expect(retry).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath('workspace.png') });

    await page.route(workspace, (route) => route.fulfill({ status: 503 }));
    await page.reload();
    await expect(retry).toBeVisible({ timeout: 20000 });
    await page.unroute(workspace);
    await retry.click();
    await expect(addCustomer).toBeVisible();

    const customer = 'Example ' + randomUUID().slice(0, 8);
    await page.getByLabel('Name', { exact: true }).fill(customer);
    await page.getByLabel('Company', { exact: true }).fill('Example studio');
    await addCustomer.click();
    await expect(
      page.getByRole('button', { name: customer + ' Example studio' }),
    ).toBeVisible();

    const notes = '**/api/portals/sales/opportunities/*/followUps';
    await page.route(notes, (route) => route.fulfill({ status: 503 }));
    await page.getByLabel('Opportunity title').fill('Sample opportunity');
    await page.getByLabel('Amount').fill('100');
    await page.getByRole('button', { name: 'Add opportunity' }).click();
    await expect(retry).toBeVisible({ timeout: 20000 });
    await page.unroute(notes);
    await retry.click();
    await expect(page.getByText('No follow-ups yet.')).toBeVisible();
    await expect(retry).toHaveCount(0);
    await page.getByLabel('Record a follow-up note').fill('Sample note');
    await page.getByRole('button', { name: 'Add follow-up' }).click();
    await expect(page.getByText('Sample note', { exact: true })).toBeVisible();
  });
}
