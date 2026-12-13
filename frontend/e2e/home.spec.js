import { test, expect } from '@playwright/test';

for (const width of [390, 1440]) {
  test(`preview stays local and fits ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const requests = [];
    await page.route('**/api/**', route => { requests.push(route.request().url()); return route.abort(); });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible();
    await page.getByRole('button', { name: 'Hiện mật khẩu' }).click();
    await expect(page.getByTestId('login-password')).toHaveAttribute('type', 'text');
    await page.getByRole('link', { name: 'Xem trước trang tổng quan' }).click();
    await expect(page.getByText('Dữ liệu mẫu')).toBeVisible();
    await page.getByRole('button', { name: 'Biểu đồ đường doanh thu' }).click();
    await page.getByRole('button', { name: 'Lịch sử lấp đầy' }).click();
    await expect(page.getByText('Tỷ lệ lấp đầy 6 tháng')).toBeVisible();
    await page.getByRole('searchbox').fill('zzzz');
    await expect(page.getByText('Không tìm thấy kết quả')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    expect(requests).toEqual([]);
    await page.getByRole('link', { name: 'Đăng nhập', exact: true }).click();
    await expect(page.getByTestId('login-email')).toBeVisible();
  });
}

test('dashboard uses API data, opens contract details and handles empty rooms', async ({ page }) => {
  const data = {
    summary: { revenue: 0, month: 8, year: 2026, occupied: 0, totalRooms: 0, available: 0 },
    unpaid: [], expiring: [{ id: 'a', name: 'An', room: { name: 'A2' }, moveOutDate: '2026-08-20' }],
    'revenue-chart': [], 'occupancy-chart': [],
  };
  await page.route('**/api/**', route => {
    const key = route.request().url().split('/').pop();
    const json = key === 'login' ? { accessToken: 'test', refreshToken: 'test', user: { name: 'An' } } : { data: data[key] };
    return route.fulfill({ json });
  });
  await page.goto('/');
  await page.getByTestId('login-email').fill('test@example.org');
  await page.getByTestId('login-password').fill('example');
  await page.getByTestId('login-submit').click();
  await expect(page.getByText('Tháng 8/2026')).toBeVisible();
  await expect(page.getByText('Chưa có phòng trọ')).toBeVisible();
  await expect(page.getByText('Không có hóa đơn chưa thu')).toBeVisible();
  await page.getByRole('button', { name: /Hợp đồng sắp hết/ }).click();
  await expect(page.locator('a[href="/tenants/a"]')).toContainText('A2');
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(page).toHaveURL(/login/);
});

test('mobile dashboard recovers from an error and links to invoices and rooms', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  let offline = true;
  const data = {
    summary: { revenue: 123000000, month: 12, year: 2026, occupied: 10, totalRooms: 10, available: 0 },
    unpaid: [{ id: 'i1', room: { name: 'P12' }, tenant: { name: 'Mai' }, totalAmount: 3900000, paidAmount: 500000 }],
    expiring: [], 'revenue-chart': [{ month: '12/2026', revenue: 123000000 }],
    'occupancy-chart': [{ month: '12/2026', rate: 100 }], rooms: [],
  };
  await page.route('**/api/**', route => {
    const key = route.request().url().split('/').pop();
    if (key === 'summary' && offline) return route.fulfill({ status: 503, json: {} });
    const json = key === 'login' ? { accessToken: 'test', refreshToken: 'test', user: { name: 'Anh' } } : { data: data[key] };
    return route.fulfill({ json });
  });
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/login/);
  await page.getByTestId('login-submit').click();
  await expect(page.getByText('Email không hợp lệ')).toBeVisible();
  await page.getByTestId('login-email').fill('mock@example.org');
  await page.getByTestId('login-password').fill('example');
  await page.getByTestId('login-submit').click();
  await expect(page.getByRole('alert')).toContainText('Không tải được');
  offline = false;
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.locator('a[href="/invoices/i1"]')).toContainText('3.400.000');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.locator('aside a[href="/rooms"]').click();
  await expect(page.locator('main h1')).toContainText('Phòng trọ');
});
