// Requires an explicitly provisioned disposable local database. No dotenv or migrations here.
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const express = require('express');
const qr = require('qrcode');
const { PDFDocument } = require('pdf-lib');
const url = process.env.DADU_TEST_DATABASE_URL || '';
if (!/^postgresql:\/\/(?:[\w.%:-]+@)?127\.0\.0\.1:\d+\/dadu_test\d*$/.test(url)) {
  throw Error('Set DADU_TEST_DATABASE_URL to an isolated PostgreSQL at 127.0.0.1:PORT/dadu_test');
}
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = url;
process.env.JWT_SECRET = randomUUID();
process.env.JWT_REFRESH_SECRET = randomUUID();
const prisma = require('../src/config/db');
const uploads = require('../src/services/cloudinaryService');
uploads.uploadToCloudinary = async buffer => {
  assert.equal(buffer.toString(), 'fixture');
  return { secure_url: 'https://example.invalid/mock.pdf' };
};
let server, origin, auth, credentials;
const now = new Date();
const current = { month: now.getMonth() + 1, year: now.getFullYear() };
const next = { month: current.month % 12 + 1, year: current.year + Number(current.month === 12) };
before(async () => {
  const app = express();
  app.use(express.json());
  for (const route of ['auth', 'room', 'tenant', 'invoice', 'dashboard', 'settings', 'export']) {
    const suffix = ['room', 'tenant', 'invoice'].includes(route) ? 's' : '';
    app.use('/api/' + route + suffix, require(`../src/routes/${route}Routes`));
  }
  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  if (process.env.DADU_BROWSER_DIST) {
    const dist = require('node:path').resolve(process.env.DADU_BROWSER_DIST);
    app.use(express.static(dist));
    app.get('/dashboard', (req, res) => res.sendFile('index.html', { root: dist }));
  }
  app.use(require('../src/middlewares/errorHandler').errorHandler);
  await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
  origin = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  server?.close();
  await prisma.$disconnect();
});
async function request(path, method = 'GET', body, status = 200) {
  const multipart = body instanceof FormData;
  const response = await fetch(origin + '/api' + path, { method, headers: {
    authorization: `Bearer ${auth?.accessToken}`,
    ...(!multipart && { 'content-type': 'application/json' }),
  }, body: multipart ? body : JSON.stringify(body) });
  assert.equal(response.status, status, `${method} ${path}: ${response.status}`);
  if (response.headers.get('content-type').includes('application/pdf')) return Buffer.from(await response.arrayBuffer());
  if (path.startsWith('/export')) return response.text();
  const json = await response.json();
  return json.data ?? json;
}
beforeEach(async t => {
  credentials = { name: 'Test', email: `${randomUUID()}@example.invalid`, password: randomUUID() };
  auth = await request('/auth/register', 'POST', credentials, 201);
  const userId = auth.user.id;
  t.after(() => prisma.$transaction([
    prisma.payment.deleteMany({ where: { invoice: { userId } } }),
    prisma.invoice.deleteMany({ where: { userId } }),
    prisma.tenant.deleteMany({ where: { room: { userId } } }),
    prisma.room.deleteMany({ where: { userId } }),
    prisma.settings.deleteMany({ where: { userId } }),
    prisma.user.delete({ where: { id: userId } }),
  ]));
});
const tenant = roomId => request('/tenants', 'POST', { name: 'Lan', roomId, moveInDate: '2025-01-01' }, 201);
async function rental(overrides = {}) {
  const room = await request('/rooms', 'POST', { name: 'Phòng 1', baseRent: 980000, ...overrides }, 201);
  const guest = await tenant(room.id);
  return { roomId: room.id, tenantId: guest.id, electricityPrev: 8, electricityNow: 8, waterPrev: 4, waterNow: 4 };
}
const bill = data => request('/invoices', 'POST', { ...current, ...data }, 201);
const pay = (id, paidAmount) => request(`/invoices/${id}/pay`, 'PUT', { paidAmount });
const bulk = (period, readings = {}, status = 201) => request('/invoices/bulk-create', 'POST', { ...period, readings }, status);

test('partial payments count in both revenue views and carry once', async () => {
  const booking = await rental();
  const invoice = await bill(booking);
  assert.equal(invoice.totalAmount, 1000000);
  await pay(invoice.id, 400000);
  assert.equal((await request('/dashboard/summary')).revenue, 400000);
  assert.equal((await request('/dashboard/revenue-chart')).at(-1).revenue, 400000);
  assert.equal((await request('/dashboard/unpaid')).length, 1);
  assert.equal((await bulk(next)).created, 1);
  assert.equal((await bulk(next)).skipped, 1);
  assert.equal((await request('/invoices'))[0].totalAmount, 1600000);
});
test('excess, cancellation and individual rollover', async () => {
  const booking = await rental();
  const invoice = await bill(booking);
  await pay(invoice.id, 1000000);
  assert.equal((await pay(invoice.id, 0)).paid, false);
  await pay(invoice.id, 1045000);
  assert.equal((await bill({ ...booking, ...next, otherFees: 5000 })).totalAmount, 960000);
});
test('new occupant inherits readings but not previous debt', async () => {
  const old = await rental();
  await bill(old);
  await request(`/tenants/${old.tenantId}/move-out`, 'PUT');
  assert.equal((await request(`/rooms/${old.roomId}`)).status, 'AVAILABLE');
  const guest = await tenant(old.roomId);
  await bulk(next);
  const [fresh] = await request('/invoices');
  assert.equal(fresh.tenantId, guest.id);
  assert.equal(fresh.electricityPrev, 8);
  assert.equal(fresh.waterPrev, 4);
  assert.equal(fresh.otherFees, 0);
});
test('backdated single and bulk invoices never import future readings or balances', async () => {
  const booking = await rental();
  await bill({ ...booking, ...next });
  assert.equal((await bill(booking)).otherFees, 0);
  await bulk({ month: 1, year: current.year - 1 });
  const oldest = (await request('/invoices')).at(-1);
  assert.equal(oldest.electricityPrev, 0);
  assert.equal(oldest.otherFees, 0);
});
test('representative change excludes departed occupants and checkout promotes roommate', async () => {
  const old = await rental();
  const original = await bill(old);
  await request(`/tenants/${old.tenantId}/move-out`, 'PUT');
  const a = await tenant(old.roomId);
  const b = await tenant(old.roomId);
  await request(`/tenants/${b.id}/representative`, 'PUT');
  assert.equal((await request(`/invoices/${original.id}`)).tenantId, old.tenantId);
  await request(`/tenants/${b.id}/move-out`, 'PUT');
  assert.equal((await request(`/tenants/${a.id}`)).isRepresentative, true);
});
test('reject invalid readings, dates and amounts without partial writes', async () => {
  const a = await rental();
  const b = await rental();
  await bulk(current, { [b.roomId]: { electricityPrev: 4, electricityNow: 3 } }, 400);
  assert.equal((await request('/invoices')).length, 0);
  await request('/invoices', 'POST', { ...current, ...a, month: 13 }, 400);
  await request('/invoices', 'POST', { ...current, ...a, waterNow: 2 }, 400);
  await request('/invoices', 'POST', { ...current, ...a, periodStart: '2026-04-20', periodEnd: '2026-04-12' }, 400);
  const invoice = await bill(a);
  await pay(invoice.id, 400000);
  await request(`/invoices/${invoice.id}/pay`, 'PUT', { paidAmount: -1 }, 400);
  await request(`/invoices/${invoice.id}`, 'PUT', { waterNow: 1 }, 400);
  const edited = await request(`/invoices/${invoice.id}`, 'PUT', { otherFees: -600000 });
  assert.equal(edited.paid, true);
  assert.equal(edited.paidAmount, 400000);
});
test('zero rates are intentional; rent is prorated and CSV quotes names', async () => {
  const booking = await rental({ name: 'P, "A"', baseRent: 3000000, electricPrice: 0, garbageFee: 0 });
  await request(`/rooms/${booking.roomId}`, 'PUT', { waterPrice: 0 });
  const invoice = await bill({ ...booking, month: 4, year: 2026, electricityNow: 11, waterNow: 7,
    periodStart: '2026-04-16', periodEnd: '2026-04-30' });
  assert.equal(invoice.totalAmount, 1500000);
  await pay(invoice.id, 400000);
  const csv = await request('/export/invoices?year=2026');
  assert.match(csv, /"P, ""A""".*1500000,3,3,0,0,1500000,.*400000/);
});
test('VietQR requests only outstanding balance and disappears when settled', async () => {
  const invoice = await bill(await rental());
  await request('/settings', 'PUT', { paymentInfo: 'VCB 1234567890' });
  await pay(invoice.id, 400000);
  const details = await request(`/invoices/${invoice.id}`);
  const { buildVietQRString } = require('../src/controllers/pdfController');
  const expected = buildVietQRString('970436', '1234567890', 600000, `PHONG PHÒNG 1 TT TIEN NHA T${current.month}`, 'Nhà trọ');
  assert.ok(details.qrCodeDataUrl === await qr.toDataURL(expected, { margin: 1, width: 250 }), 'Wrong QR amount');
  await pay(invoice.id, 1000000);
  assert.equal((await request(`/invoices/${invoice.id}`)).qrCodeDataUrl, null);
});
test('PDF supports Vietnamese names; no false delivery without configured webhook', async () => {
  const invoice = await bill(await rental({ name: 'Phòng Đỏ' }));
  const pdf = await PDFDocument.load(await request(`/invoices/${invoice.id}/pdf`));
  assert.equal(pdf.getPageCount(), 1);
  await request(`/invoices/${invoice.id}/notify`, 'POST', {}, 400);
});
test('multipart metadata, deletion and invalid file response (provider stub)', async () => {
  const { tenantId } = await rental();
  const path = `/tenants/${tenantId}/files`;
  const form = new FormData();
  form.set('file', new Blob(['fixture'], { type: 'application/pdf' }), 'fixture.pdf');
  const file = await request(path, 'POST', form, 201);
  assert.equal((await request(`/tenants/${tenantId}`)).files.length, 1);
  await request(`${path}/${file.id}`, 'DELETE');
  assert.equal((await request(`/tenants/${tenantId}`)).files.length, 0);
  form.set('file', new Blob(['fixture'], { type: 'text/plain' }), 'fixture.txt');
  await request(path, 'POST', form, 400);
});
test('two sessions are independent even within one second', async t => {
  const instant = Date.now();
  t.mock.method(Date, 'now', () => instant);
  const session1 = await request('/auth/login', 'POST', credentials);
  const session2 = await request('/auth/login', 'POST', credentials);
  assert.ok(session1.refreshToken !== session2.refreshToken);
  await request('/auth/logout', 'POST', { refreshToken: session1.refreshToken });
  await request('/auth/refresh', 'POST', { refreshToken: session1.refreshToken }, 401);
  await request('/auth/refresh', 'POST', { refreshToken: session2.refreshToken });
});

if (process.env.DADU_BROWSER_DIST) {
  test('Chromium → Express → PostgreSQL: create room, check in, bill utilities, collect, export, check out', async t => {
    const { chromium, expect } = require('node:module').createRequire(require.resolve('../../frontend/package.json'))('@playwright/test');
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    page.setDefaultTimeout(5000);
    await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const field = id => page.getByTestId(id);
    const go = path => page.locator(`aside a[href="/${path}"]`).click();
    await page.goto(origin);
    await field('login-email').fill(credentials.email);
    await field('login-password').fill(credentials.password);
    await field('login-submit').click();
    await expect(page.locator('.metric.pink')).toContainText('0 / 0');
    await page.reload();
    await expect(page.locator('.metric.pink')).toContainText('0 / 0');
    await go('rooms');
    await field('add-room-btn').click();
    await field('room-form-name').fill('A101');
    await field('room-form-baseRent').fill('980000');
    await field('room-form-submit').click();
    await expect(field('room-card-A101')).toContainText('Trống');
    await go('tenants');
    await field('add-tenant-btn').click();
    await field('tenant-form-name').fill('Lan');
    await field('tenant-form-roomId').selectOption({ label: 'A101 (Trống)' });
    await field('tenant-form-moveInDate').fill('2025-01-01');
    await field('tenant-form-submit').click();
    await expect(page.locator('article.directory')).toContainText('Lan');
    await go('dashboard');
    await expect(page.locator('.metric.pink')).toContainText('1 / 1');
    await go('invoices');
    await field('bulk-create-btn').click();
    await field(/^bulk-electricity-now-/).fill('10');
    await field(/^bulk-water-now-/).fill('2');
    await field('bulk-preview-btn').click();
    await expect(page.getByRole('dialog')).toContainText('1.065.000');
    await field('bulk-confirm-btn').click();
    await field(/^invoice-view-detail-/).click();
    await expect(field('invoice-total-amount')).toContainText('1.065.000');
    await field('invoice-pay-btn').click();
    await page.getByLabel('Số tiền thu lần này (đ)').fill('400000');
    await page.getByRole('button', { name: 'Xác nhận thu' }).click();
    await expect(page.locator('#invoice-card-print')).toContainText('665.000');
    await expect(page.getByTestId('receipt-history')).toContainText('400.000');
    await field('invoice-pay-btn').click();
    await expect(page.getByLabel('Số tiền thu lần này (đ)')).toHaveValue('665000');
    await page.keyboard.press('Escape');
    await go('dashboard');
    await expect(page.locator('.metric.blue')).toContainText('400.000');
    await go('settings');
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: /Xuất CSV/ }).click();
    const csv = require('node:fs').readFileSync(await (await download).path(), 'utf8');
    assert.match(csv, /1065000,Một phần,400000/);
    await go('tenants');
    page.once('dialog', dialog => dialog.accept());
    await field(/^tenant-checkout-/).click();
    await expect(page.locator('article.directory')).toHaveCount(0);
    await go('rooms');
    await expect(field('room-card-A101')).toContainText('Trống');
    await go('dashboard');
    await expect(page.locator('.metric.pink')).toContainText('0 / 1');
    await go('rooms');
    page.once('dialog', dialog => dialog.accept());
    await page.getByTitle('Lưu trữ phòng').click();
    await expect(field('room-card-A101')).toHaveCount(0);
    await go('settings');
    await page.getByRole('button', { name: 'Mở kho lưu trữ' }).click();
    await expect(page.getByRole('dialog')).toContainText('A101');
    await page.getByRole('button', { name: 'Khôi phục' }).click();
    await expect(page.getByRole('dialog')).toContainText('Kho lưu trữ trống');
    await page.keyboard.press('Escape');
    await go('rooms');
    await expect(field('room-card-A101')).toContainText('Trống');
    await page.getByRole('button', { name: 'Đăng xuất' }).click();
    await expect(field('login-email')).toBeVisible();
  });
}

test('room preview uses the same period as billing; concurrent batches cannot duplicate bills', async () => {
  const booking = await rental();
  await bill(booking);
  const preview = period => request(`/rooms?month=${period.month}&year=${period.year}`);
  assert.equal((await preview(current))[0].invoices.length, 0);
  assert.equal((await preview(next))[0].invoices[0].tenantId, booking.tenantId);
  const batches = await Promise.all([bulk(next), bulk(next)]);
  assert.equal(batches[0].created + batches[1].created, 1);
  assert.equal(batches[0].skipped + batches[1].skipped, 1);
});

test('a local webhook receives the amount due and an invoice ID', async t => {
  const receiver = express();
  receiver.use(express.json());
  let payload;
  receiver.post('/', (req, res) => { payload = req.body; res.sendStatus(204); });
  const listener = receiver.listen(0, '127.0.0.1');
  t.after(() => listener.close());
  await require('node:events').once(listener, 'listening');
  const invoice = await bill(await rental());
  await pay(invoice.id, 400000);
  await request('/settings', 'PUT', { webhookUrl: `http://127.0.0.1:${listener.address().port}/` });
  await request(`/invoices/${invoice.id}/notify`, 'POST', {});
  assert.equal(payload.data.invoiceId, invoice.id);
  assert.equal(payload.data.outstanding, 600000);
});

const detail = id => request(`/invoices/${id}`);
const restore = (type, id, status = 200) => request(`/settings/archive/${type}/${id}`, 'PUT', {}, status);
const remove = (path, status = 200) => request(path, 'DELETE', {}, status);
const receipt = (id, amount, key = randomUUID(), expected = {}, status = 200) =>
  request(`/invoices/${id}/pay`, 'PUT', { amount, key, ...expected }, status);

test('late settlements, corrections and edits update later balances without changing fees', async () => {
  const a = await rental();
  const first = await bill(a);
  await receipt(first.id, 500000);
  const second = await bill({ ...a, ...next, otherFees: 50000, otherNote: 'Wifi' });
  assert.equal(second.totalAmount, 1550000);
  await receipt(first.id, 500000);
  const fresh = await detail(second.id);
  assert.deepEqual([fresh.totalAmount, fresh.otherFees, fresh.otherNote, fresh.carry], [1050000, 50000, 'Wifi', 0]);
  await pay(first.id, 0);
  assert.equal((await detail(second.id)).totalAmount, 2050000);
  assert.deepEqual((await detail(first.id)).payments.map(p => p.amount), [500000, 500000, -1000000]);
  await request(`/invoices/${first.id}`, 'PUT', { otherFees: 10000 });
  assert.equal((await detail(second.id)).totalAmount, 2060000);
});
test('remaining advance survives multiple zero-value bills including backfill', async () => {
  const a = await rental({ baseRent: 1980000 });
  const make = month => bill({ ...a, month, year: 2027 });
  const first = await make(1);
  await receipt(first.id, 7000000);
  const fourth = await make(4);
  await make(2);
  await make(3);
  const list = (await request('/invoices')).reverse();
  assert.deepEqual(list.map(i => i.totalAmount), [2000000, 0, 0, 1000000]);
  assert.deepEqual(list.map(i => i.closing), [-5000000, -3000000, -1000000, 1000000]);
  assert.equal((await detail(fourth.id)).dueAmount, 1000000);
  assert.equal(list.reduce((n, i) => n + i.paidAmount, 0), 7000000);
});
test('later receipts reduce historical payable and QR without double counting cash', async () => {
  const a = await rental();
  const first = await bill(a);
  const second = await bill({ ...a, ...next });
  await request('/settings', 'PUT', { paymentInfo: 'VCB 1234567890' });
  await receipt(second.id, 400000);
  assert.equal((await detail(first.id)).dueAmount, 600000);
  await receipt(second.id, 1600000);
  const old = await detail(first.id);
  assert.equal(old.paid, true);
  assert.equal(old.qrCodeDataUrl, null);
  assert.equal((await request('/dashboard/summary')).revenue, 0);
  await pay(second.id, 0);
  assert.equal((await detail(first.id)).dueAmount, 1000000);
});
test('duplicate submissions, concurrent receipts, stale amounts and tampered keys', async () => {
  const { id } = await bill(await rental());
  const key = randomUUID();
  await Promise.all([receipt(id, 100000, key), receipt(id, 100000, key), receipt(id, 200000)]);
  await receipt(id, 300000, key, {}, 409);
  await receipt(id, 300000, randomUUID(), { expectedDue: 1000000 }, 409);
  await receipt(id, -1, randomUUID(), {}, 400);
  const inv = await detail(id);
  assert.equal(inv.paidAmount, 300000);
  assert.equal(inv.payments.length, 2);
  await remove(`/invoices/${id}`, 400);
});
test('archive and restore preserve attachments, occupancy, ownership and cash history', async () => {
  const { roomId, tenantId } = await rental();
  const first = await bill({ roomId, tenantId });
  await pay(first.id, 400000);
  const file = await prisma.tenantFile.create({data: { tenantId, label: 'contract', url: 'https://example.invalid' }});
  await remove(`/tenants/${tenantId}/files/${file.id}`);
  await remove(`/rooms/${roomId}`, 400);
  await remove(`/tenants/${tenantId}`);
  await remove(`/rooms/${roomId}`);
  assert.equal((await request('/rooms')).length, 0);
  assert.equal((await request('/tenants')).length, 0);
  assert.equal((await request('/dashboard/summary')).revenue, 400000);
  assert.equal((await request('/settings/archive')).length, 3);
  const owner = auth;
  auth = await request('/auth/register', 'POST', { ...credentials, email: randomUUID()+'@example.invalid' }, 201);
  try {
    assert.equal((await request('/settings/archive')).length, 0);
    await restore('room', roomId, 404);
  } finally {
    await prisma.settings.deleteMany({where:{userId:auth.user.id}});
    await prisma.user.delete({where:{id:auth.user.id}});
    auth = owner;
  }
  await restore('tenant', tenantId, 400);
  await restore('room', roomId);
  await restore('tenant', tenantId);
  await restore('file', file.id);
  const guest = await request(`/tenants/${tenantId}`);
  assert.equal(guest.files.length, 1);
  assert.equal(guest.isRepresentative, true);
  assert.equal((await detail(first.id)).paidAmount, 400000);
});
test('archive and restore a zero-cash bill recalculate the chain', async () => {
  const a = await rental();
  const first = await bill(a);
  const second = await bill({ ...a, ...next });
  await remove(`/invoices/${first.id}`);
  assert.equal((await detail(second.id)).totalAmount, 1000000);
  await request(`/invoices/${first.id}`, 'GET', undefined, 404);
  await restore('invoice', first.id);
  assert.equal((await detail(second.id)).totalAmount, 2000000);
});

test('switching representative never reassigns a partial payment or bills roommates twice', async () => {
  const a = await rental();
  const b = await tenant(a.roomId);
  const original = await bill(a);
  await receipt(original.id, 400000);
  await request(`/tenants/${b.id}/representative`, 'PUT');
  assert.equal((await detail(original.id)).tenantId, a.tenantId);
  assert.equal((await bulk(current)).created, 0);
  await request('/invoices', 'POST', { ...current, ...a, tenantId: b.id }, 400);
  await bulk(next);
  const [following] = await request('/invoices');
  assert.equal(following.tenantId, b.id);
  assert.equal(following.totalAmount, 1000000);
  assert.equal((await detail(original.id)).dueAmount, 600000);
});
test('restore after room reuse must not silently check in the previous tenant', async () => {
  const a = await rental();
  await remove(`/tenants/${a.tenantId}`);
  const b = await tenant(a.roomId);
  await restore('tenant', a.tenantId, 409);
  await request(`/settings/archive/tenant/${a.tenantId}`, 'PUT', { asDeparted: true });
  assert.equal((await request(`/tenants/${a.tenantId}`)).active, false);
  assert.equal((await request(`/rooms/${a.roomId}`)).tenants[0].id, b.id);
});

const preview = (body, status = 200) => request('/invoices/bulk-preview', 'POST', body, status);
const batchFor = (booking, period = next, entry = {}) => ({ ...period, roomIds: [booking.roomId],
  readings: { [booking.roomId]: { electricityNow: 18, waterNow: 6, ...entry } } });
const commitBatch = (body, version, status = 201) => request('/invoices/bulk-create', 'POST', { ...body, version }, status);

test('preview is read-only, scoped to selected rooms, and agrees with ledger after credit', async () => {
  const a = await rental();
  await rental({ name: 'Phòng 2' });
  const old = await bill(a);
  await pay(old.id, 1150000);
  const body = batchFor(a, next, { otherFees: 50000, otherNote: 'Wifi' });
  const plan = await preview(body);
  assert.equal((await request('/invoices')).length, 1);
  assert.equal(plan.rows.length, 1);
  assert.equal(plan.rows[0].carry, -150000);
  assert.equal(plan.rows[0].dueAmount, 965000);
  assert.equal((await commitBatch(body, plan.version)).created, 1);
  const list = await request('/invoices');
  assert.equal(list.length, 2);
  assert.equal(list[0].dueAmount, plan.rows[0].dueAmount);
  await commitBatch(body, plan.version, 409);
});
test('preview blocks missing readings, unknown rooms and stale confirmation after a payment', async () => {
  const a = await rental();
  const old = await bill(a);
  const body = batchFor(a);
  await preview(batchFor(a, next, { waterNow: '' }), 400);
  await preview({ ...body, roomIds: [] }, 400);
  await preview({ ...body, roomIds: [2147483647] }, 409);
  const plan = await preview(body);
  assert.equal(plan.rows[0].dueAmount, 2065000);
  await pay(old.id, 100000);
  await commitBatch(body, plan.version, 409);
  assert.equal((await request('/invoices')).length, 1);
  assert.equal((await preview(body)).rows[0].dueAmount, 1965000);
});
test('backdated preview includes later receipts and highlights usage spikes only for comparable periods', async () => {
  const a = await rental();
  await bill({ ...a, ...next });
  await pay((await request('/invoices'))[0].id, 400000);
  const body = batchFor(a, current, { electricityPrev: 0, waterPrev: 0 });
  const plan = await preview(body);
  assert.equal(plan.rows[0].dueAmount, 753000);
  assert.equal(plan.rows[0].warnings.length, 0);
  await commitBatch(body, plan.version);
  assert.equal((await request('/invoices'))[1].dueAmount, 753000);
  const b = await rental({ name: 'Phòng 2' });
  await bill({ ...b, electricityNow: 18, waterNow: 6 });
  const high = await preview(batchFor(b, next, { electricityNow: 40, waterNow: 10 }));
  assert.equal(high.rows[0].warnings.length, 2);
});

test('bulk plan invalidates the entire selection on price change and skips issued and archived rooms in picker', async () => {
  const a = await rental(), b = await rental({ name: 'Phòng 2' });
  const body = batchFor(a, current);
  body.roomIds.push(b.roomId);
  Object.assign(body.readings, batchFor(b, current).readings);
  const first = await preview(body);
  await request(`/rooms/${b.roomId}`, 'PUT', { baseRent: 1250000 });
  await commitBatch(body, first.version, 409);
  assert.equal((await request('/invoices')).length, 0);
  const second = await preview(body);
  assert.equal((await commitBatch(body, second.version)).created, 2);
  const list = await request('/invoices');
  await request(`/invoices/${list.find(i => i.roomId === b.roomId).id}`, 'DELETE');
  const picker = await request(`/rooms?month=${current.month}&year=${current.year}`);
  assert.equal(picker.find(r => r.id === b.roomId).billingStatus, 'ARCHIVED');
  assert.equal(picker.find(r => r.id === a.roomId).billingStatus, 'ISSUED');
});

if (process.env.DADU_BROWSER_DIST) {
  test('mobile: select one room, preview spike, revise draft, refresh stale plan, collect from search and add roommate', async t => {
    const { chromium, expect } = require('node:module').createRequire(require.resolve('../../frontend/package.json'))('@playwright/test');
    const a = await rental({name:'Phòng 101'}), b = await rental({name:'Phòng 202'});
    const prior = await bill({ ...a, electricityNow: 18, waterNow: 6 });
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    page.setDefaultTimeout(5000);
    await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const field = id => page.getByTestId(id);
    const click = name => page.getByRole('button', {name, exact:true}).click();
    const open = async path => { await click('Menu'); await page.locator(`aside a[href="/${path}"]`).click(); };
    const modal = page.getByRole('dialog');
    const fits = async () => assert.equal(await page.evaluate(() => [...document.querySelectorAll('html,dialog')].every(e => e.scrollWidth <= e.clientWidth)), true);
    await page.goto(origin);
    await field('login-email').fill(credentials.email);
    await field('login-password').fill(credentials.password);
    await field('login-submit').click();
    await open('invoices');
    await field('bulk-create-btn').click();
    await expect(modal).toContainText('Đã có hóa đơn: Phòng 101');
    await modal.getByLabel('Năm').fill(String(next.year));
    await modal.getByRole('combobox', {name:'Tháng'}).selectOption(String(next.month));
    await modal.getByRole('checkbox', {name:/202/}).uncheck();
    const power = field(`bulk-electricity-now-${a.roomId}`);
    await power.fill('40');
    await field('bulk-preview-btn').click();
    await expect(field('bulk-confirm-btn')).toHaveCount(0);
    await click('Giữ chỉ số cũ cho ô trống');
    await expect(field(`bulk-water-now-${a.roomId}`)).toHaveValue('6');
    await fits();
    await field('bulk-preview-btn').click();
    await expect(modal).toContainText('Điện tăng từ 10 lên 22');
    await fits();
    await click('Sửa lại');
    await expect(power).toHaveValue('40');
    await power.fill('28');
    await field('bulk-preview-btn').click();
    await expect(modal).toContainText('2.100.000');
    await pay(prior.id, 100000);
    await field('bulk-confirm-btn').click();
    await expect(modal.getByRole('alert')).toContainText('đã thay đổi');
    await expect(power).toHaveValue('28');
    await field('bulk-preview-btn').click();
    await expect(modal).toContainText('2.000.000');
    await field('bulk-confirm-btn').click();
    await expect(modal).toBeHidden();
    const bills = await request('/invoices');
    assert.equal(bills.length, 2);
    assert.ok(!bills.some(i => i.roomId === b.roomId));
    await page.getByRole('searchbox').fill('phong 101');
    const quick = field(`quick-pay-${bills[0].id}`);
    await quick.click();
    await page.getByLabel('Số tiền thu lần này (đ)').fill('400000');
    await expect(modal).toContainText('1.600.000');
    await fits();
    await click('Xác nhận thu');
    await expect(modal).toBeHidden();
    await expect(quick).toContainText('Thu thêm');
    await expect(page.getByRole('searchbox')).toHaveValue('phong 101');
    await fits();
    assert.equal((await request(`/invoices/${bills[0].id}`)).payments.length, 1);
    await open('rooms');
    await field(`room-view-detail-${a.roomId}`).click();
    await click('Thêm khách ở ghép');
    await expect(field('tenant-form-roomId')).toHaveValue(String(a.roomId));
    await field('tenant-form-name').fill('Nguyễn Linh');
    await field('tenant-form-moveInDate').fill('2025-02-01');
    await field('tenant-form-submit').click();
    await expect(modal).toBeHidden();
    await expect(page.locator('.desk-contact')).toHaveCount(2);
    assert.equal((await request(`/rooms/${a.roomId}`)).tenants.find(t => t.isRepresentative).id, a.tenantId);
  });
}

const returnGuest = (id, occupantIds = [], status = 200) =>
  request(`/tenants/${id}/move-back`, 'PUT', { occupantIds }, status);

test('undo checkout reuses exactly the same profile, lease, deposit, files, bills and payments', async () => {
  const a = await rental();
  const path = `/tenants/${a.tenantId}`;
  await request(path, 'PUT', { deposit: 800000, moveOutDate: '2028-08-31' });
  await prisma.tenantFile.create({data: { tenantId: a.tenantId, label: 'contract', url: 'https://example.invalid' }});
  const invoice = await bill(a);
  await receipt(invoice.id, 350000);
  const before = await request(path);
  await request(`${path}/move-out`, 'PUT');
  assert.equal((await request(`/rooms/${a.roomId}`)).status, 'AVAILABLE');
  await returnGuest(a.tenantId);
  await returnGuest(a.tenantId);
  assert.deepEqual(await request(path), before);
  assert.equal((await request('/tenants?active=false')).length, 0);
  assert.equal((await request('/tenants?active=true')).length, 1);
  assert.equal((await request(`/rooms/${a.roomId}`)).status, 'OCCUPIED');
  assert.equal((await detail(invoice.id)).payments.length, 1);
  assert.equal((await detail(invoice.id)).dueAmount, 650000);
});
test('returning roommate requires confirmation for exactly the current occupants and keeps the representative', async () => {
  const a = await rental();
  const b = await tenant(a.roomId);
  await request(`/tenants/${a.tenantId}/move-out`, 'PUT');
  await returnGuest(a.tenantId, [], 409);
  const c = await tenant(a.roomId);
  await returnGuest(a.tenantId, [b.id], 409);
  assert.equal((await request(`/tenants/${a.tenantId}`)).active, false);
  await returnGuest(a.tenantId, [b.id,c.id]);
  const room = await request(`/rooms/${a.roomId}`);
  assert.equal(room.tenants.length, 3);
  assert.deepEqual(room.tenants.filter(t => t.isRepresentative).map(t => t.id), [b.id]);
});
test('cannot reactivate an archived tenant or room, a tenant of another owner, or a room under maintenance', async () => {
  const a = await rental();
  const path = `/tenants/${a.tenantId}`;
  await request(`${path}/move-out`, 'PUT');
  const owner = auth;
  auth = await request('/auth/register', 'POST', { ...credentials, email: randomUUID()+'@example.invalid' }, 201);
  try { await returnGuest(a.tenantId, [], 404); }
  finally {
    await prisma.settings.deleteMany({where:{userId:auth.user.id}});
    await prisma.user.delete({where:{id:auth.user.id}});
    auth = owner;
  }
  await request(`/rooms/${a.roomId}`, 'PUT', {status:'MAINTENANCE'});
  await returnGuest(a.tenantId, [], 400);
  assert.equal((await request(path)).active, false);
  await remove(`/rooms/${a.roomId}`);
  await returnGuest(a.tenantId, [], 404);
  await restore('room', a.roomId);
  await remove(path);
  await returnGuest(a.tenantId, [], 404);
});

if (process.env.DADU_BROWSER_DIST) {
  test('Chromium: cancel and undo from departed tab, then return to a shared room via detail', async t => {
    const { chromium, expect } = require('node:module').createRequire(require.resolve('../../frontend/package.json'))('@playwright/test');
    const a = await rental({ name: 'Phòng 101' });
    const path = `/tenants/${a.tenantId}`;
    await request(`${path}/move-out`, 'PUT');
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.setDefaultTimeout(5000);
    await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const field = id => page.getByTestId(id);
    const click = name => page.getByRole('button', {name, exact:true}).click();
    const modal = page.getByRole('dialog');
    await page.goto(origin);
    await field('login-email').fill(credentials.email);
    await field('login-password').fill(credentials.password);
    await field('login-submit').click();
    await page.locator('aside a[href="/tenants"]').click();
    await click('Đã rời đi');
    const undo = field(`tenant-move-back-${a.tenantId}`);
    await undo.click();
    await expect(modal).toContainText('Phòng đang trống');
    await click('Hủy');
    assert.equal((await request(path)).active, false);
    await page.setViewportSize({width:390,height:844});
    await undo.click();
    await expect(modal).toContainText('Phòng đang trống');
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('html,dialog')].every(e=>e.clientWidth>=e.scrollWidth)));
    await field('move-back-confirm').click();
    await expect(field(`tenant-checkout-${a.tenantId}`)).toBeVisible();
    await field(`tenant-view-detail-${a.tenantId}`).click();
    page.once('dialog', d=>d.accept());
    await click('Chuyển ra');
    await expect(undo).toBeVisible();
    await request('/tenants','POST',{name:'Nguyễn Minh',roomId:a.roomId,moveInDate:'2025-01-02'},201);
    await undo.click();
    await expect(modal).toContainText('Nguyễn Minh');
    await click('Xác nhận ở ghép');
    await expect(page.getByRole('button',{name:'Chuyển ra'})).toBeVisible();
    assert.equal((await request(path)).active,true);
    assert.equal((await request(path)).isRepresentative,false);
  });
}
