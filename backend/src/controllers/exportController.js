const { rentBreakdown, collected } = require('../services/invoiceService');
const csvText = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
const prisma = require('../config/db');

exports.exportInvoicesCsv = async (req, res, next) => {
  try {
    const { year } = req.query;
    const invoices = await prisma.invoice.findMany({
      where: {
        userId: req.user.id, archivedAt: null,
        ...(year && { year: Number(year) }),
      },
      include: {
        room: { select: { name: true } },
        tenant: { select: { name: true, phone: true } },
      },
      orderBy: [{ year: 'asc' }, { month: 'asc' }, { room: { name: 'asc' } }],
    });

    const headers = [
      'Tháng', 'Năm', 'Phòng', 'Khách thuê', 'SĐT',
      'Tiền phòng', 'Điện (kWh)', 'Nước (m³)',
      'Rác', 'Phí khác', 'Tổng', 'Đã thu', 'Số tiền thu', 'Phát sinh kỳ', 'Chuyển từ kỳ trước', 'Số dư cuối kỳ', 'Còn thu lũy kế',
    ].join(',');

    const rows = invoices.map(i => [
      i.month, i.year,
      csvText(i.room.name),
      csvText(i.tenant.name),
      csvText(i.tenant.phone),
      rentBreakdown(i).proRataRent,
      i.electricityNow - i.electricityPrev,
      i.waterNow - i.waterPrev,
      i.garbageFee,
      i.otherFees,
      i.totalAmount,
      i.paid ? 'Có' : collected(i) ? 'Một phần' : 'Không',
      collected(i), i.chargeAmount, i.carry, i.closing, i.dueAmount,
    ].join(',')).join('\n');

    const bom = '\uFEFF'; // UTF-8 BOM for Excel Vietnamese support
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename=hoadon-${year || 'all'}.csv`);
    res.send(bom + headers + '\n' + rows);
  } catch (err) { next(err); }
};
