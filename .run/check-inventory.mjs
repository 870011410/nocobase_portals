import { chromium } from '@playwright/test';
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' });
const login = await context.request.post('http://127.0.0.1:13002/main/api/auth/sign-in/email', {
  data: { email: 'admin@nocobase.com', password: 'admin123' },
  headers: { Origin: 'http://127.0.0.1:13002' },
});
if (!login.ok()) throw new Error(`login ${login.status()}`);
const page = await context.newPage();
await page.goto('http://127.0.0.1:13002/main/portals', { waitUntil: 'networkidle' });
await page.getByText('库存', { exact: true }).first().waitFor();
await page.screenshot({ path: '/Volumes/DataSync/code/future/nocobase_portals/.run/portal-center.png' });
await page.getByText('库存', { exact: true }).first().click();
await page.waitForURL('**/portals/inventory');
await page.getByText('管理物料和库存', { exact: true }).waitFor();
await page.screenshot({ path: '/Volumes/DataSync/code/future/nocobase_portals/.run/inventory-home.png' });
console.log(JSON.stringify({ url: page.url(), text: (await page.locator('body').innerText()).slice(0, 500) }));
await browser.close();
