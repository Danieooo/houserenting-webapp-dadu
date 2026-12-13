import { test, expect } from '@playwright/test';

const room = { id: 1, name: 'Phòng 101', status: 'OCCUPIED', floor: 1, area: 22, baseRent: 3000000 };
const tenant = { id: 2, name: 'Nguyễn Mai', roomId: 1, room, active: true, moveInDate: '2026-01-01', files: [] };
const invoice = { payments: [], id: 3, room, tenant, month: 6, year: 2026, totalAmount: 3300000, baseRent: 3000000,
  electricityNow: 80, electricityPrev: 0, electricityPrice: 3000, waterNow: 4, waterPrev: 0, waterPrice: 15000,
  periodStart: '2026-06-01', periodEnd: '2026-06-30', paid: false, paidAmount: 1000000 };
const rooms = [{ ...room, tenants: [tenant], invoices: [invoice] }, { ...room, id: 4, name: 'Phòng 102', status: 'AVAILABLE' }];
const responses = { rooms, 'rooms/1': rooms[0], tenants: [tenant], 'tenants/2': { ...tenant, invoices: [invoice] },
  invoices: [invoice], 'invoices/3': invoice, settings: { shopName: 'Dadu' } };

for (const width of [390, 1440]) {
  test(`rental screens, filters and dialogs at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 });
    const writes = [];
    await page.route('**/api/**', route => {
      const req = route.request();
      const key = new URL(req.url()).pathname.split('/api/')[1];
      if (req.method() !== 'GET' && key !== 'auth/login') writes.push(key);
      return route.fulfill({ json: key === 'auth/login' ? { accessToken: 'test', refreshToken: 'test' } : { data: responses[key] } });
    });
    const open = async path => {
      if (width < 980) await page.getByRole('button', { name: 'Menu' }).click();
      await page.locator(`aside a[href="/${path}"]`).click();
    };
    const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.goto('/login');
    await page.getByTestId('login-email').fill('test@example.org');
    await page.getByTestId('login-password').fill('example');
    await page.getByTestId('login-submit').click();
    await open('rooms');
    await page.getByRole('searchbox').fill('101');
    await expect(page.getByText('Phòng 102')).toHaveCount(0);
    await page.getByTestId('add-room-btn').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByTestId('room-view-detail-1').click();
    await expect(page.getByText('Lịch sử hóa đơn')).toBeVisible();
    await fits();
    await open('tenants');
    await page.getByTestId('add-tenant-btn').click();
    await expect(page.getByLabel('Liên hệ Zalo')).toBeVisible();
    await page.getByRole('button', { name: 'Hủy' }).click();
    await page.getByTestId('tenant-view-detail-2').click();
    await expect(page.getByRole('heading', { name: 'Tài liệu đính kèm' })).toBeVisible();
    await fits();
    await open('invoices');
    await expect(page.getByText('Thu một phần', { exact: true })).toBeVisible();
    await fits();
    await page.getByTestId('bulk-create-btn').click();
    await page.getByTestId('bulk-water-now-1').fill('6');
    await page.keyboard.press('Escape');
    await page.getByTestId('invoice-view-detail-3').click();
    await expect(page.getByTestId('invoice-total-amount')).toContainText('3.300.000');
    await fits();
    await page.getByTestId('invoice-pay-btn').click();
    await page.getByLabel('Số tiền thu lần này (đ)').fill('2500000');
    await expect(page.getByRole('dialog')).toContainText('200.000');
    await page.keyboard.press('Escape');
    await open('settings');
    await expect(page.getByLabel('Tên nhà trọ')).toHaveValue('Dadu');
    await fits();
    expect(writes).toEqual([]);
  });
}
