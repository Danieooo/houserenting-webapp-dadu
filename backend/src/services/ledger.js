const db = require('../config/db');
const { integer, invalid } = require('../utils/billing');

// Serialize dependent reads and writes per landlord, even across API instances.
function withOwner(userId, work) {
  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    return work(tx);
  }, { timeout: 15000 });
}
function reconcile(tx, userId, tenantId = null) {
  return tx.$executeRaw`SELECT dadu_reconcile(${userId}::int, ${tenantId}::int)`;
}
function missing(message = 'Không tìm thấy dữ liệu') {
  throw Object.assign(new Error(message), { status: 404, code: 'NOT_FOUND' });
}
function conflict() {
  throw Object.assign(new Error('Số thu hoặc công nợ đã thay đổi. Vui lòng kiểm tra lại hóa đơn.'),
    { status: 409, code: 'PAYMENT_CONFLICT' });
}
async function recordPayment(tx, invoice, body) {
  const { id: invoiceId, paidAmount, dueAmount } = invoice;
  const received = paidAmount ?? 0;
  const additive = body.amount !== undefined;
  const key = body.key ?? null;
  if (additive && body.paidAmount !== undefined) invalid('Chỉ gửi một loại số tiền');
  if ((additive || key !== null) && (typeof key !== 'string' || !/^[\w-]{8,100}$/.test(key))) invalid('Thiếu mã lần thu hợp lệ');
  // Existing PUT clients send a target cumulative total. Record only the delta.
  if (key && !additive && body.paidAmount !== 0) invalid('Mã lần thu chỉ dùng cho thu mới hoặc hủy');
  const amount = additive ? integer(body.amount, 'Số tiền thu', 1)
    : body.paidAmount === undefined ? dueAmount : integer(body.paidAmount, 'Tổng số tiền thu') - received;
  const kind = additive ? 'RECEIPT' : amount < 0 ? 'CORRECTION' : 'ADJUSTMENT';
  if (key) {
    const existing = await tx.payment.findUnique({ where: { invoiceId_key: { invoiceId, key } } });
    if (existing) {
      if (additive ? existing.kind !== kind || existing.amount !== amount : existing.kind !== 'CORRECTION' || body.paidAmount !== 0) conflict();
      return;
    }
  }
  if ((body.expectedDue !== undefined && body.expectedDue !== dueAmount) ||
      (body.expectedPaid !== undefined && body.expectedPaid !== received)) conflict();
  integer(received + amount, 'Tổng số tiền thu');
  if (amount) await tx.payment.create({ data: { invoiceId, key, amount, kind } });
}
module.exports = { withOwner, reconcile, recordPayment, missing };
