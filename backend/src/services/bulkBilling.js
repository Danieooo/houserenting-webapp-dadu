const { createHash } = require('node:crypto');
const { billingPeriod, beforePeriod, latestFirst, integer, invalid } = require('../utils/billing');
const { prepareInvoice, rentBreakdown } = require('./invoiceService');
const { reconcile } = require('./ledger');

function existingStatus(room, tenant, existing) {
  const same = existing.filter(i => i.roomId === room.id);
  if (same.some(i => i.tenantId === tenant.id && i.archivedAt)) return 'ARCHIVED';
  if (same.some(i => !i.archivedAt && room.tenants.some(t => t.id === i.tenantId))) return 'ISSUED';
  return null;
}
function stale() {
  throw Object.assign(new Error('Phòng, chỉ số hoặc số tiền đã thay đổi. Hãy kiểm tra và xem trước lại.'),
    { status: 409, code: 'BATCH_CHANGED' });
}
function usageWarnings(bill, prior) {
  if (!prior || prior.tenantId !== bill.tenantId ||
      (bill.year - prior.year) * 12 + bill.month - prior.month !== 1) return [];
  const { daysInPeriod, daysInMonth } = rentBreakdown(prior);
  if (daysInPeriod !== daysInMonth) return [];
  const warnings = [];
  for (const [key, label, unit, threshold] of [['electricity', 'Điện', 'kWh', 10], ['water', 'Nước', 'm³', 2]]) {
    const old = prior[key+'Now'] - prior[key+'Prev'];
    const used = bill[key+'Now'] - bill[key+'Prev'];
    if (old > 0 && used >= old * 2 && used - old >= threshold) {
      warnings.push(`${label} tăng từ ${old} lên ${used} ${unit} so với tháng trước.`);
    }
  }
  return warnings;
}

// Both endpoints use the same plan under the existing owner lock. Preview never writes invoices.
async function bulkBilling(tx, userId, body, preview) {
  const period = billingPeriod(body);
  const { roomIds, readings = {}, version } = body;
  const scoped = preview || roomIds !== undefined || version !== undefined;
  if (scoped && (!Array.isArray(roomIds) || !roomIds.length || new Set(roomIds).size !== roomIds.length ||
      !roomIds.every(id => Number.isSafeInteger(id) && id > 0 && id <= 2147483647))) invalid('Hãy chọn phòng hợp lệ');
  if (!readings || typeof readings !== 'object' || Array.isArray(readings)) invalid('Dữ liệu chỉ số không hợp lệ');
  const rooms = await tx.room.findMany({
    where: { userId, archivedAt: null, status: 'OCCUPIED', ...(scoped && { id: { in: roomIds } }) },
    orderBy: { id: 'asc' },
    include: {
      tenants: { where: { active: true, archivedAt: null }, orderBy: [{ isRepresentative: 'desc' }, { id: 'asc' }], select: { id: true, name: true } },
      invoices: { where: { archivedAt: null, ...beforePeriod(period) }, orderBy: latestFirst, take: 1 },
    },
  });
  if (scoped && rooms.length !== roomIds.length) stale();
  const existing = await tx.invoice.findMany({ where: { userId, ...period }, select: { roomId: true, tenantId: true, archivedAt: true } });
  const pending = [], skipped = [], rows = [];
  // Match dadu_reconcile: previous closing belongs to the guest, not the meter.
  const guestIds = rooms.map(r => r.tenants[0]?.id).filter(Boolean);
  const scope = { userId, archivedAt: null, roomId: { in: roomIds }, tenantId: { in: guestIds } };
  const openings = new Map(), receipts = new Map();
  if (scoped) {
    const balances = await tx.invoice.findMany({
      where: { ...scope, ...beforePeriod(period) }, orderBy: latestFirst,
      distinct: ['roomId', 'tenantId'], select: { roomId: true, tenantId: true, closing: true },
    });
    const later = await tx.invoice.groupBy({
      by: ['roomId', 'tenantId'], _sum: { paidAmount: true },
      where: { ...scope, OR: [{ year: { gt: period.year } }, { year: period.year, month: { gt: period.month } }] },
    });
    for (const b of balances) openings.set(`${b.roomId}:${b.tenantId}`, b.closing);
    for (const b of later) receipts.set(`${b.roomId}:${b.tenantId}`, b._sum.paidAmount);
  }
  for (const room of rooms) {
    const [tenant] = room.tenants;
    if (!tenant) { if (scoped) stale(); continue; }
    const status = existingStatus(room, tenant, existing);
    if (status) {
      if (scoped) stale();
      if (status === 'ARCHIVED') invalid(`Hãy khôi phục hóa đơn ${room.name} trong Kho lưu trữ`);
      skipped.push(room.name);
      continue;
    }
    const entry = readings[room.id] ?? {};
    if (typeof entry !== 'object' || Array.isArray(entry)) invalid(`Chỉ số ${room.name} không hợp lệ`);
    const { electricityPrev, electricityNow, waterPrev, waterNow, otherFees, otherNote } = entry;
    if (otherNote != null && typeof otherNote !== 'string') invalid('Tên dịch vụ không hợp lệ');
    if (scoped) {
      integer(electricityNow, `Chỉ số điện mới ${room.name}`);
      integer(waterNow, `Chỉ số nước mới ${room.name}`);
    }
    const prior = room.invoices[0];
    const bill = prepareInvoice(room, tenant.id, period, {
      electricityPrev, electricityNow, waterPrev, waterNow, otherFees, otherNote,
    }, prior);
    pending.push(bill);
    if (!scoped) continue;
    const key = `${room.id}:${tenant.id}`;
    const carry = openings.get(key) ?? 0;
    const later = receipts.get(key) ?? 0;
    const totalAmount = integer(Math.max(0, carry + bill.chargeAmount), 'Tổng tiền');
    rows.push({ roomId: room.id, name: room.name, tenant: tenant.name, chargeAmount: bill.chargeAmount,
      carry, totalAmount, dueAmount: Math.max(0, totalAmount - later), warnings: usageWarnings(bill, prior),
      electricity: bill.electricityNow - bill.electricityPrev, water: bill.waterNow - bill.waterPrev,
      previousElectricity: prior?.electricityNow ?? 0, previousWater: prior?.waterNow ?? 0 });
  }
  if (scoped) {
    const digest = createHash('sha256').update(JSON.stringify({ pending, rows })).digest('hex');
    if (preview) return { rows, version: digest };
    if (version !== digest) stale();
  }
  const created = pending.length ? await tx.invoice.createManyAndReturn({ data: pending, skipDuplicates: true, select: { roomId: true } }) : [];
  if (scoped && created.length !== pending.length) stale();
  for (const invoice of pending) {
    if (!created.some(row => row.roomId === invoice.roomId)) skipped.push(rooms.find(room => room.id === invoice.roomId).name);
  }
  if (created.length) await reconcile(tx, userId);
  return { created: created.length, skipped: skipped.length, skippedRooms: skipped };
}
module.exports = { bulkBilling, existingStatus };
