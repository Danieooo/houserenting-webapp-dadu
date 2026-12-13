const prisma = require('../config/db');
const { calculateTotal, prepareInvoice, rentBreakdown } = require('../services/invoiceService');
const { billingPeriod, beforePeriod, latestFirst, integer, invalid } = require('../utils/billing');
const { invoiceQrPayload } = require('./pdfController');
const { withOwner, reconcile, recordPayment, missing } = require('../services/ledger');
const QRCode = require('qrcode');

async function getInvoiceQrCodeUrl(invoice, settings) {
  const payload = invoiceQrPayload(invoice, settings);
  if (!payload) return null;
  try {
    return await QRCode.toDataURL(payload, { margin: 1, width: 250 });
  } catch {
    return null;
  }
}

exports.getInvoices = async (req, res, next) => {
  try {
    const { month, year, roomId, paid } = req.query;
    const invoices = await prisma.invoice.findMany({
      where: {
        userId: req.user.id, archivedAt: null,
        ...(month && { month: Number(month) }),
        ...(year && { year: Number(year) }),
        ...(roomId && { roomId: Number(roomId) }),
        ...(paid !== undefined && { paid: paid === 'true' }),
      },
      include: {
        room: { select: { id: true, name: true } },
        tenant: { select: { id: true, name: true, phone: true } },
      },
      orderBy: [{ year: 'desc' }, { month: 'desc' }, { createdAt: 'desc' }],
    });
    res.json({ success: true, data: invoices });
  } catch (err) { next(err); }
};

exports.getInvoice = async (req, res, next) => {
  try {
    const invoice = await prisma.invoice.findFirst({
      where: { id: Number(req.params.id), userId: req.user.id, archivedAt: null },
      include: {
        room: true,
        tenant: { include: { files: { where: { archivedAt: null } } } },
        payments: { orderBy: { id: 'asc' } },
        user: { select: { id: true, name: true, settings: true } },
      },
    });
    if (!invoice) return res.status(404).json({ success: false, message: 'Hóa đơn không tồn tại', code: 'NOT_FOUND' });

    const qrCodeDataUrl = await getInvoiceQrCodeUrl(invoice, invoice.user.settings);
    res.json({ success: true, data: { ...invoice, ...rentBreakdown(invoice), qrCodeDataUrl } });
  } catch (err) { next(err); }
};

exports.createInvoice = async (req, res, next) => {
  try {
    const { roomId, tenantId } = req.body;
    const period = billingPeriod(req.body);
    const invoice = await withOwner(req.user.id, async tx => {
      const room = await tx.room.findFirst({ where: { id: Number(roomId), userId: req.user.id, archivedAt: null } });
      if (!room) missing('Phòng không tồn tại');

      const tenant = await tx.tenant.findFirst({ where: { id: Number(tenantId), roomId: room.id, active: true, archivedAt: null } });
      if (!tenant) missing('Khách thuê không tồn tại');

      const roommateBill = await tx.invoice.findFirst({
        where: { userId: req.user.id, roomId: room.id, ...period, archivedAt: null,
          tenantId: { not: tenant.id }, tenant: { active: true, archivedAt: null } },
      });
      if (roommateBill) invalid('Phòng đã có hóa đơn của khách đang ở trong kỳ này');
      const previous = await tx.invoice.findFirst({
        where: { roomId: room.id, archivedAt: null, ...beforePeriod(period) }, orderBy: latestFirst,
      });
      const invoice = await tx.invoice.create({
        data: prepareInvoice(room, tenant.id, period, req.body, previous),
      });
      await reconcile(tx, req.user.id, tenant.id);
      return tx.invoice.findUnique({ where: { id: invoice.id } });
    });
    res.status(201).json({ success: true, data: invoice });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(400).json({ success: false, message: 'Hóa đơn tháng này đã tồn tại. Kiểm tra cả Kho lưu trữ.', code: 'INVOICE_DUPLICATE' });
    }
    next(err);
  }
};

const { bulkBilling } = require('../services/bulkBilling');
function batchEndpoint(preview) {
  return async (req, res, next) => {
    try {
      const data = await withOwner(req.user.id, tx => bulkBilling(tx, req.user.id, req.body, preview));
      const message = preview ? 'Xem trước' : `Đã tạo ${data.created} hóa đơn.` +
        (data.skipped ? ` Bỏ qua: ${data.skippedRooms.join(', ')}` : '');
      res.status(preview ? 200 : 201).json({ success: true, message, data });
    } catch (err) { next(err); }
  };
}
exports.previewInvoices = batchEndpoint(true);
exports.bulkCreateInvoices = batchEndpoint(false);

// A mutation and every dependent balance commit together before responding.
function changeInvoice(change) {
  return async (req, res, next) => {
    try {
      const userId = req.user.id;
      const id = integer(req.params.id, 'Mã hóa đơn', 1);
      const data = await withOwner(userId, async tx => {
        const invoice = await tx.invoice.findFirst({ where: { id, userId, archivedAt: null } });
        if (!invoice) missing('Hóa đơn không tồn tại');
        await change(tx, invoice, req.body || {});
        await reconcile(tx, userId, invoice.tenantId);
        return tx.invoice.findUnique({ where: { id } });
      });
      res.json({ success: true, data });
    } catch (err) { next(err); }
  };
}

exports.updateInvoice = changeInvoice(async (tx, invoice, body) => {
  const {
    electricityPrev, electricityNow, waterPrev, waterNow,
    otherFees, otherNote, note, periodStart, periodEnd,
  } = body;
  const updatedData = {
    ...(electricityPrev !== undefined && { electricityPrev: integer(electricityPrev, 'Chỉ số điện nước') }),
    ...(electricityNow !== undefined && { electricityNow: integer(electricityNow, 'Chỉ số điện nước') }),
    ...(waterPrev !== undefined && { waterPrev: integer(waterPrev, 'Chỉ số điện nước') }),
    ...(waterNow !== undefined && { waterNow: integer(waterNow, 'Chỉ số điện nước') }),
    ...(otherFees !== undefined && { otherFees: integer(otherFees === '' ? 0 : otherFees, 'Phí khác', -2147483648) }),
    ...(otherNote !== undefined && { otherNote }),
    ...(note !== undefined && { note }),
    ...(periodStart && { periodStart: new Date(periodStart) }),
    ...(periodEnd && { periodEnd: new Date(periodEnd) }),
  };
  const chargeAmount = calculateTotal({ ...invoice, ...updatedData });
  await tx.invoice.update({ where: { id: invoice.id }, data: { ...updatedData, chargeAmount } });
});

exports.deleteInvoice = changeInvoice(async (tx, invoice) => {
  if (invoice.paidAmount) invalid('Không thể lưu trữ hóa đơn đã ghi nhận tiền thu.');
  await tx.invoice.update({ where: { id: invoice.id }, data: { archivedAt: new Date() } });
});

exports.markPaid = changeInvoice(recordPayment);

exports.notifyInvoice = async (req, res, next) => {
  try {
    const invoiceId = Number(req.params.id);
    const invoice = await prisma.invoice.findFirst({ where: { id: invoiceId, userId: req.user.id, archivedAt: null } });
    if (!invoice) return res.status(404).json({ success: false, message: 'Hóa đơn không tồn tại', code: 'NOT_FOUND' });

    const { sendInvoiceWebhook } = require('../services/notificationService');
    const origin = req.headers.origin || 'http://localhost:5173';

    const result = await sendInvoiceWebhook(invoiceId, origin);
    if (!result.success) return res.status(400).json({ success: false, message: result.message || 'Chưa cấu hình webhook' });
    res.json({ success: true, message: result.message });
  } catch (err) { next(err); }
};
