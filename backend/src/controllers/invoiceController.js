const prisma = require('../config/db');
const { calculateTotal } = require('../services/invoiceService');
const { parsePaymentInfo, buildVietQRString } = require('./pdfController');
const QRCode = require('qrcode');
const fs = require('fs');
const path = require('path');

const getInvoiceQrCodeUrl = async (invoice, settings) => {

  const qrPayload = settings?.paymentInfo?.trim();
  if (qrPayload) {
    let finalQrPayload = qrPayload;
    try {
      const parsed = parsePaymentInfo(qrPayload);
      if (parsed) {
        if (parsed.isRawVietQR) {
          finalQrPayload = parsed.rawString;
        } else {
          const memo = `PHONG ${invoice.room.name.toUpperCase()} TT TIEN NHA T${invoice.month}`;
          const merchantName = settings.shopName || 'HOUSE RENTING';
          finalQrPayload = buildVietQRString(parsed.bankBin, parsed.accountNumber, invoice.totalAmount, memo, merchantName);
        }
      }
    } catch (err) {
      console.error('[QR URL] Error parsing dynamic QR payload:', err);
    }

    try {
      const dataUrl = await QRCode.toDataURL(finalQrPayload, { margin: 1, width: 250 });
      return dataUrl;
    } catch (err) {
      console.error('[QR URL] Error generating dynamic QR image:', err);
    }
  }

  return null;
};

exports.getInvoices = async (req, res, next) => {
  try {
    const { month, year, roomId, paid } = req.query;
    const invoices = await prisma.invoice.findMany({
      where: {
        userId: req.user.id,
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
      where: { id: Number(req.params.id), userId: req.user.id },
      include: {
        room: true,
        tenant: { include: { files: true } },
        user: { select: { id: true, name: true, settings: true } },
      },
    });
    if (!invoice) return res.status(404).json({ success: false, message: 'Hóa đơn không tồn tại', code: 'NOT_FOUND' });
    
    const qrCodeDataUrl = await getInvoiceQrCodeUrl(invoice, invoice.user.settings);
    res.json({ success: true, data: { ...invoice, qrCodeDataUrl } });
  } catch (err) { next(err); }
};

exports.createInvoice = async (req, res, next) => {
  try {
    const {
      roomId, tenantId, month, year,
      electricityPrev, electricityNow,
      waterPrev, waterNow,
      otherFees = 0, otherNote,
      periodStart, periodEnd, note,
    } = req.body;

    const room = await prisma.room.findFirst({ where: { id: Number(roomId), userId: req.user.id } });
    if (!room) return res.status(404).json({ success: false, message: 'Phòng không tồn tại', code: 'ROOM_NOT_FOUND' });

    const tenant = await prisma.tenant.findFirst({ where: { id: Number(tenantId), roomId: room.id } });
    if (!tenant) return res.status(404).json({ success: false, message: 'Khách thuê không tồn tại', code: 'TENANT_NOT_FOUND' });

    const start = periodStart ? new Date(periodStart) : new Date(year, month - 1, 1);
    const end = periodEnd ? new Date(periodEnd) : new Date(year, month, 0);

    // Tính toán nợ cũ gối đầu từ tháng trước (nếu có)
    const lastInvoice = await prisma.invoice.findFirst({
      where: { roomId: room.id },
      orderBy: [{ year: 'desc' }, { month: 'desc' }],
    });
    const unpaidBalance = lastInvoice && !lastInvoice.paid
      ? (lastInvoice.totalAmount - (lastInvoice.paidAmount || 0))
      : 0;

    const finalOtherFees = Number(otherFees || 0) + unpaidBalance;
    const finalOtherNote = unpaidBalance > 0
      ? (otherNote ? `${otherNote} (Nợ cũ: +${unpaidBalance})` : `Nợ cũ: +${unpaidBalance}`)
      : (otherNote || null);

    const totalAmount = calculateTotal({
      baseRent: room.baseRent,
      electricityPrev: Number(electricityPrev),
      electricityNow: Number(electricityNow),
      electricityPrice: room.electricPrice,
      waterPrev: Number(waterPrev),
      waterNow: Number(waterNow),
      waterPrice: room.waterPrice,
      garbageFee: room.garbageFee,
      otherFees: finalOtherFees,
      periodStart: start,
      periodEnd: end,
    });

    const invoice = await prisma.invoice.create({
      data: {
        roomId: room.id,
        tenantId: tenant.id,
        userId: req.user.id,
        month: Number(month),
        year: Number(year),
        baseRent: room.baseRent,
        electricityPrev: Number(electricityPrev),
        electricityNow: Number(electricityNow),
        electricityPrice: room.electricPrice,
        waterPrev: Number(waterPrev),
        waterNow: Number(waterNow),
        waterPrice: room.waterPrice,
        garbageFee: room.garbageFee,
        otherFees: finalOtherFees,
        otherNote: finalOtherNote,
        periodStart: start,
        periodEnd: end,
        totalAmount,
        note: note || null,
      },
    });
    res.status(201).json({ success: true, data: invoice });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(400).json({ success: false, message: 'Hóa đơn tháng này đã tồn tại', code: 'INVOICE_DUPLICATE' });
    }
    next(err);
  }
};

exports.bulkCreateInvoices = async (req, res, next) => {
  try {
    const { month, year, readings = {} } = req.body;
    if (!month || !year) {
      return res.status(400).json({ success: false, message: 'Thiếu tháng/năm', code: 'VALIDATION_ERROR' });
    }

    // Lấy tất cả phòng đang có người (OCCUPIED) của user
    const rooms = await prisma.room.findMany({
      where: { userId: req.user.id, status: 'OCCUPIED' },
      include: { tenants: { where: { active: true } } },
    });

    const periodStart = new Date(year, month - 1, 1);
    const periodEnd = new Date(year, month, 0);
    const created = [];
    const skipped = [];

    for (const room of rooms) {
      const tenant = room.tenants.find(t => t.isRepresentative) || room.tenants[0];
      if (!tenant) continue;

      // Tự động điền electricityPrev từ hóa đơn tháng trước
      const lastInvoice = await prisma.invoice.findFirst({
        where: { roomId: room.id },
        orderBy: [{ year: 'desc' }, { month: 'desc' }],
      });
      const dbElectricityPrev = lastInvoice?.electricityNow ?? 0;
      const dbWaterPrev = lastInvoice?.waterNow ?? 0;

      // Kiểm tra đã tồn tại chưa
      const existing = await prisma.invoice.findFirst({
        where: { roomId: room.id, tenantId: tenant.id, month: Number(month), year: Number(year) },
      });
      if (existing) { skipped.push(room.name); continue; }

      const roomReadings = readings[room.id] || {};
      const eNowStr = roomReadings.electricityNow;
      const wNowStr = roomReadings.waterNow;
      const ePrevStr = roomReadings.electricityPrev;
      const wPrevStr = roomReadings.waterPrev;
      const otherFeesVal = roomReadings.otherFees;
      const otherNoteVal = roomReadings.otherNote;

      const electricityPrev = (ePrevStr !== undefined && ePrevStr !== '') ? Number(ePrevStr) : dbElectricityPrev;
      const waterPrev = (wPrevStr !== undefined && wPrevStr !== '') ? Number(wPrevStr) : dbWaterPrev;

      const electricityNow = (eNowStr !== undefined && eNowStr !== '') ? Number(eNowStr) : electricityPrev;
      const waterNow = (wNowStr !== undefined && wNowStr !== '') ? Number(wNowStr) : waterPrev;

      // Tính toán nợ cũ gối đầu (nếu có)
      const unpaidBalance = lastInvoice && !lastInvoice.paid
        ? (lastInvoice.totalAmount - (lastInvoice.paidAmount || 0))
        : 0;

      const inputOtherFees = (otherFeesVal !== undefined && otherFeesVal !== '') ? Number(otherFeesVal) : 0;
      const otherFees = inputOtherFees + unpaidBalance;
      const otherNote = unpaidBalance > 0
        ? (otherNoteVal ? `${otherNoteVal} (Nợ cũ: +${unpaidBalance})` : `Nợ cũ: +${unpaidBalance}`)
        : (otherNoteVal || null);

      const totalAmount = calculateTotal({
        baseRent: room.baseRent,
        electricityPrev,
        electricityNow,
        electricityPrice: room.electricPrice,
        waterPrev,
        waterNow,
        waterPrice: room.waterPrice,
        garbageFee: room.garbageFee,
        otherFees,
        periodStart,
        periodEnd,
      });

      const invoice = await prisma.invoice.create({
        data: {
          roomId: room.id,
          tenantId: tenant.id,
          userId: req.user.id,
          month: Number(month),
          year: Number(year),
          baseRent: room.baseRent,
          electricityPrev,
          electricityNow,
          electricityPrice: room.electricPrice,
          waterPrev,
          waterNow,
          waterPrice: room.waterPrice,
          garbageFee: room.garbageFee,
          otherFees,
          otherNote,
          periodStart,
          periodEnd,
          totalAmount,
        },
      });
      created.push(invoice);
    }

    res.status(201).json({
      success: true,
      message: `Đã tạo ${created.length} hóa đơn. Bỏ qua: ${skipped.join(', ') || 'không có'}`,
      data: { created: created.length, skipped: skipped.length, skippedRooms: skipped },
    });
  } catch (err) { next(err); }
};

exports.updateInvoice = async (req, res, next) => {
  try {
    const invoice = await prisma.invoice.findFirst({ where: { id: Number(req.params.id), userId: req.user.id } });
    if (!invoice) return res.status(404).json({ success: false, message: 'Hóa đơn không tồn tại', code: 'NOT_FOUND' });

    const {
      electricityPrev, electricityNow, waterPrev, waterNow,
      otherFees, otherNote, note, periodStart, periodEnd,
    } = req.body;

    const updatedData = {
      ...(electricityPrev !== undefined && { electricityPrev: Number(electricityPrev) }),
      ...(electricityNow !== undefined && { electricityNow: Number(electricityNow) }),
      ...(waterPrev !== undefined && { waterPrev: Number(waterPrev) }),
      ...(waterNow !== undefined && { waterNow: Number(waterNow) }),
      ...(otherFees !== undefined && { otherFees: Number(otherFees) }),
      ...(otherNote !== undefined && { otherNote }),
      ...(note !== undefined && { note }),
      ...(periodStart && { periodStart: new Date(periodStart) }),
      ...(periodEnd && { periodEnd: new Date(periodEnd) }),
    };

    // Tính lại totalAmount
    const merged = { ...invoice, ...updatedData };
    const totalAmount = calculateTotal({
      baseRent: merged.baseRent,
      electricityPrev: merged.electricityPrev,
      electricityNow: merged.electricityNow,
      electricityPrice: merged.electricityPrice,
      waterPrev: merged.waterPrev,
      waterNow: merged.waterNow,
      waterPrice: merged.waterPrice,
      garbageFee: merged.garbageFee,
      otherFees: merged.otherFees,
      periodStart: merged.periodStart,
      periodEnd: merged.periodEnd,
    });

    const updated = await prisma.invoice.update({
      where: { id: invoice.id },
      data: { ...updatedData, totalAmount },
    });
    res.json({ success: true, data: updated });
  } catch (err) { next(err); }
};

exports.deleteInvoice = async (req, res, next) => {
  try {
    const invoice = await prisma.invoice.findFirst({ where: { id: Number(req.params.id), userId: req.user.id } });
    if (!invoice) return res.status(404).json({ success: false, message: 'Hóa đơn không tồn tại', code: 'NOT_FOUND' });
    await prisma.invoice.delete({ where: { id: invoice.id } });
    res.json({ success: true, message: 'Đã xóa hóa đơn' });
  } catch (err) { next(err); }
};

exports.markPaid = async (req, res, next) => {
  try {
    const invoice = await prisma.invoice.findFirst({ where: { id: Number(req.params.id), userId: req.user.id } });
    if (!invoice) return res.status(404).json({ success: false, message: 'Hóa đơn không tồn tại', code: 'NOT_FOUND' });
    
    const { paidAmount } = req.body;
    const amount = paidAmount !== undefined ? Number(paidAmount) : invoice.totalAmount;
    
    const updated = await prisma.invoice.update({
      where: { id: invoice.id },
      data: {
        paid: amount >= invoice.totalAmount,
        paidDate: amount > 0 ? new Date() : null,
        paidAmount: amount > 0 ? amount : null,
      },
    });
    res.json({ success: true, data: updated });
  } catch (err) { next(err); }
};

exports.notifyInvoice = async (req, res, next) => {
  try {
    const invoiceId = Number(req.params.id);
    const invoice = await prisma.invoice.findFirst({ where: { id: invoiceId, userId: req.user.id } });
    if (!invoice) return res.status(404).json({ success: false, message: 'Hóa đơn không tồn tại', code: 'NOT_FOUND' });

    const { sendInvoiceWebhook } = require('../services/notificationService');
    const origin = req.headers.origin || 'http://localhost:5173';

    const result = await sendInvoiceWebhook(invoiceId, origin);
    res.json({ success: true, message: result.message });
  } catch (err) { next(err); }
};
