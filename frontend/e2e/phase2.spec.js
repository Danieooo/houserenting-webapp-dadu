import { test, expect } from '@playwright/test';

async function login(page) {
  await page.goto('/login');
  await page.getByTestId('login-email').fill('test@example.invalid');
  await page.getByTestId('login-password').fill('example');
  await page.getByTestId('login-submit').click();
}
const summary = { totalRooms: 1, occupied: 1, available: 0, month: 8, year: 2026 };
const session = { accessToken: 'access', refreshToken: 'session' };

test('login rejection stays on the form without a refresh request', async ({ page }) => {
  const paths = [];
  await page.route('**/api/**', route => {
    paths.push(new URL(route.request().url()).pathname);
    return route.fulfill({ status: 401, json: { message: 'Thông tin không đúng' } });
  });
  await login(page);
  await expect(page.getByText('Thông tin không đúng')).toBeVisible({ timeout: 3000 });
  expect(paths).toEqual(['/api/auth/login']);
});

test('one refresh restores all dashboard queries after reload', async ({ page }) => {
  let refreshes = 0;
  await page.route('**/api/**', async route => {
    const request = route.request();
    const key = request.url().split('/').pop();
    if (key === 'login') return route.fulfill({ json: session });
    if (key === 'refresh') {
      refreshes++;
      return route.fulfill({ json: { accessToken: 'new' } });
    }
    if (!request.headers().authorization) return route.fulfill({ status: 401, json: {} });
    return route.fulfill({ json: { data: key === 'summary' ? summary : [] } });
  });
  await login(page);
  await expect(page.getByText('Tháng 8/2026')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Tháng 8/2026')).toBeVisible();
  expect(refreshes).toBe(1);
});

test('collection refreshes dashboard, receipt and room balances without a reload', async ({ page }) => {
  const invoice = { payments: [], id: 3, room: { name: 'A1' }, tenant: { name: 'Lan' }, month: 8, year: 2026,
    tenantId: 2, totalAmount: 1000000, baseRent: 2000000, proRataRent: 1000000, paidAmount: 0,
    electricityPrev: 0, electricityNow: 0, waterPrev: 0, waterNow: 0, paid: false };
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await page.route('**/api/**', route => {
    const request = route.request();
    const key = new URL(request.url()).pathname.split('/api/')[1];
    if (key === 'auth/login') return route.fulfill({ json: session });
    if (key === 'invoices/3/pay') invoice.paidAmount += request.postDataJSON().amount;
    const data = { 'dashboard/summary': { ...summary, revenue: invoice.paidAmount }, 'dashboard/unpaid': [invoice],
      'invoices/3': invoice, 'invoices/3/pay': invoice, settings: { shopName: 'Test' }, invoices: [invoice],
      rooms: [{ id: 1, name: 'A1', status: 'OCCUPIED', tenants: [{ id: 2 }], invoices: [invoice] }] };
    return route.fulfill({ json: { data: data[key] || [] } });
  });
  await login(page);
  await expect(page.locator('a[href="/invoices/3"]')).toBeVisible();
  await page.locator('aside a[href="/rooms"]').click();
  await expect(page.getByTestId('room-view-detail-1')).toBeVisible();
  await page.locator('aside a[href="/dashboard"]').click();
  await page.locator('a[href="/invoices/3"]').click();
  await page.getByTestId('invoice-pay-btn').click();
  await page.getByLabel('Số tiền thu lần này (đ)').fill('400000');
  await page.getByRole('button', { name: 'Xác nhận thu' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.locator('#invoice-card-print .balance-box')).toContainText('600.000');
  await expect(page.locator('.receipt-line').first()).toContainText('1.000.000');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Chụp hóa đơn' }).click();
  expect((await download).suggestedFilename()).toMatch(/\.png$/);
  await page.locator('aside a[href="/dashboard"]').click();
  await expect(page.locator('.metric.blue')).toContainText('400.000');
  await expect(page.locator('a[href="/invoices/3"]')).toContainText('600.000');
  await page.locator('aside a[href="/invoices"]').click();
  await page.getByTestId('bulk-create-btn').click();
  await page.getByRole('dialog').getByLabel('Năm').fill('2027');
  await expect(page.locator('.meter-room')).toContainText('600.000');
});

test('expired refresh ends the session without a retry loop', async ({ page }) => {
  let refreshes = 0;
  await page.route('**/api/**', route => {
    const key = route.request().url().split('/').pop();
    if (key === 'login') return route.fulfill({ json: session });
    if (key === 'health') return route.fulfill({ json: {} });
    if (key === 'refresh') refreshes++;
    return route.fulfill({ status: 401, json: { message: 'Hết phiên' } });
  });
  await login(page);
  await expect.poll(() => refreshes).toBe(1);
  await expect(page.getByTestId('login-email')).toBeVisible();
  await expect(page).toHaveURL(/login$/);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('auth-storage')).state.refreshToken)).toBeNull();
});
