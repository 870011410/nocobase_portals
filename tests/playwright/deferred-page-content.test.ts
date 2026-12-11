import { expect, test, type BrowserContext } from '@playwright/test';

const appUrl = process.env.APP_URL;
const username = process.env.E2E_USERNAME;
const password = process.env.E2E_PASSWORD;

test.skip(
  !appUrl || !username || !password,
  'Set APP_URL, E2E_USERNAME and E2E_PASSWORD for the isolated app.',
);

let cookies: Awaited<ReturnType<BrowserContext['cookies']>>;

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ locale: 'en-US' });
  try {
    const page = await context.newPage();
    await page.goto(new URL('login', appUrl).href);
    await page
      .getByRole('textbox', { name: 'Username or email' })
      .fill(username!);
    await page.getByLabel('Password', { exact: true }).fill(password!);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.getByTestId('agent-header-button')).toBeVisible();
    cookies = await context.cookies();
  } finally {
    await context.close();
  }
});

test.beforeEach(async ({ page, context }) => {
  await context.addCookies(cookies);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(appUrl!);
});

test('opens the Agent panel from the launcher and the keyboard', async ({
  page,
}) => {
  const launcher = page.getByTestId('agent-header-button');
  const panel = page.locator('#agents-chat-panel');
  await launcher.click();
  await expect(launcher).toHaveAttribute('aria-expanded', 'true');
  await expect(panel.getByRole('button').first()).toBeVisible();
  await page.keyboard.press('Control+J');
  await expect(launcher).toHaveAttribute('aria-expanded', 'false');
  await page.keyboard.press('Control+J');
  await expect(panel.getByRole('button').first()).toBeVisible();
});

test('opens the usage calendar and prices on demand', async ({ page }) => {
  await page.goto(new URL('settings/usage', appUrl).href);
  await page.getByRole('button', { name: 'Date range', exact: true }).click();
  await expect(page.getByRole('grid').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByTestId('usage-tab-prices').click();
  await expect(page).toHaveURL(/\?tab=prices$/);
  await expect(
    page
      .getByTestId('usage-prices')
      .getByRole('heading', { name: 'Runtime (coding tools)' }),
  ).toBeVisible();
});

test('renders the skill preview when its tab is opened', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(new URL('settings/skills/new', appUrl).href);
  await page.getByRole('tab', { name: 'Preview', exact: true }).click();
  await expect(
    page.getByRole('tabpanel').getByRole('heading', { name: 'When to use' }),
  ).toBeVisible();
});

test('picks a sync start date while connecting a mail account', async ({
  page,
}) => {
  await page.goto(new URL('me/mail', appUrl).href);
  await page
    .getByRole('button', { name: 'Connect account', exact: true })
    .click();
  const receivedAfter = page.getByRole('button', {
    name: 'Import messages received after',
  });
  await receivedAfter.click();
  const dates = page.getByRole('grid');
  await expect(dates).toBeVisible();
  const before = await receivedAfter.innerText();
  await dates.getByRole('button', { pressed: false }).first().click();
  await expect(dates).toBeHidden();
  await expect(receivedAfter).not.toHaveText(before);
});

test('shows stacked daily usage and lets keyboard users inspect and switch metrics', async ({
  page,
}) => {
  const day = '2026-12-10';
  const groups = [
    { key: 'one', name: 'Agent one', inputTokens: 1200, cost: { USD: 2 } },
    { key: 'two', name: 'Agent two', inputTokens: 800, cost: { USD: 1 } },
  ];
  const counts = {
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    reasoningTokens: 0,
  };
  const totals = {
    ...counts,
    key: 'total',
    inputTokens: 2000,
    cost: { USD: 3 },
    runs: 2,
    pricedRuns: 2,
    durationMs: 0,
  };
  await page.route('**/api/agents/usage?*', (route) =>
    route.fulfill({
      json: {
        data: {
          from: day,
          to: '2026-12-11',
          groupBy: 'agent',
          totals,
          rows: groups.map((group) => ({ ...totals, runs: 1, ...group })),
          daily: [
            {
              ...totals,
              day,
              series: groups.map((group) => ({ ...counts, ...group })),
            },
          ],
        },
      },
    }),
  );
  await page.goto(new URL('settings/usage', appUrl).href);
  const trend = page.getByRole('figure', { name: 'Daily trend' });
  await expect(trend.getByText('Agent one', { exact: true })).toBeVisible();
  await expect(trend.getByText('Agent two', { exact: true })).toBeVisible();
  const firstDay = trend.getByRole('button', {
    name: /Agent one: \$2.*Agent two: \$1/,
  });
  await firstDay.focus();
  await expect(trend.getByRole('tooltip')).toContainText('$2');
  await firstDay.press('ArrowRight');
  await expect(trend.getByRole('button', { name: /^12\/11/ })).toBeFocused();
  await page.getByRole('tab', { name: 'Tokens', exact: true }).click();
  const tokenDay = trend.getByRole('button', {
    name: /Agent one: 1\.2K.*Agent two: 800/,
  });
  await tokenDay.hover();
  await expect(trend.getByRole('tooltip')).toContainText('1.2K');
});
