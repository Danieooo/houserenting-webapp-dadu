const { integer, invalid } = require('../utils/billing');

// A billing period includes both the first and the last day.
function rentBreakdown({ baseRent, periodStart, periodEnd }) {
  const start = new Date(periodStart);
  const end = new Date(periodEnd);
  if (!Number.isFinite(end - start) || end < start) invalid('Kỳ tính tiền không hợp lệ');
  const daysInPeriod = Math.round((end - start) / 86400000) + 1;
  const daysInMonth = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
  return { daysInPeriod, daysInMonth, proRataRent: Math.round(baseRent * daysInPeriod / daysInMonth) };
}

const collected = invoice => invoice.paidAmount ?? (invoice.dueAmount == null && invoice.paid ? invoice.totalAmount : 0);
const outstanding = invoice => invoice.dueAmount ?? Math.max(0, invoice.totalAmount - collected(invoice));

/**
 * Tính totalAmount của một hóa đơn
 * Tiền phòng: pro-rata theo ngày
 * Điện/Nước: theo chỉ số thực tế (không pro-rata)
 */
const calculateTotal = ({
  baseRent,
  electricityPrev,
  electricityNow,
  electricityPrice,
  waterPrev,
  waterNow,
  waterPrice,
  garbageFee,
  otherFees = 0,
  periodStart,
  periodEnd,
}) => {
  const { proRataRent } = rentBreakdown({ baseRent, periodStart, periodEnd });
  for (const value of [electricityPrev, electricityNow, waterPrev, waterNow]) integer(value, 'Chỉ số điện nước');
  if (electricityNow < electricityPrev || waterNow < waterPrev) {
    invalid('Chỉ số điện, nước mới không được thấp hơn chỉ số cũ');
  }
  integer(otherFees, 'Phí khác', -2147483648);

  // Tiền điện, nước
  const electricCost = (electricityNow - electricityPrev) * electricityPrice;
  const waterCost = (waterNow - waterPrev) * waterPrice;

  const total = proRataRent + electricCost + waterCost + garbageFee + Number(otherFees);
  return integer(Math.max(0, total), 'Tổng tiền');
};

/**
 * Legacy format, retained to test recognition of pre-2.1 balance markers.
 * Only dadu_reconcile computes live balances.
 */
const calculateCarryoverBalance = (lastInvoice, otherFees = 0, otherNote = '') => {
  const unpaidBalance = lastInvoice ? lastInvoice.totalAmount - collected(lastInvoice) : 0;
  const finalOtherFees = Number(otherFees || 0) + unpaidBalance;
  let finalOtherNote = otherNote ? String(otherNote).trim() : '';

  if (unpaidBalance > 0) {
    const debtNote = `Nợ cũ: +${unpaidBalance}`;
    finalOtherNote = finalOtherNote ? `${finalOtherNote} (${debtNote})` : debtNote;
  } else if (unpaidBalance < 0) {
    const excess = Math.abs(unpaidBalance);
    const excessNote = `Trừ tiền thừa: -${excess}`;
    finalOtherNote = finalOtherNote ? `${finalOtherNote} (${excessNote})` : excessNote;
  }

  return {
    unpaidBalance,
    finalOtherFees,
    finalOtherNote: finalOtherNote || null,
  };
};

// Meters stay with a room; a financial balance belongs to the billed tenant.
function prepareInvoice(room, tenantId, period, input, previous) {
  const { month, year } = period;
  const read = (field, fallback) => input[field] == null || input[field] === ''
    ? fallback : integer(input[field], 'Chỉ số điện nước');
  const electricityPrev = read('electricityPrev', previous?.electricityNow ?? 0);
  const waterPrev = read('waterPrev', previous?.waterNow ?? 0);
  const data = {
    roomId: room.id, userId: room.userId, tenantId, month, year,
    baseRent: room.baseRent, electricityPrice: room.electricPrice,
    waterPrice: room.waterPrice, garbageFee: room.garbageFee,
    electricityPrev, waterPrev,
    electricityNow: read('electricityNow', electricityPrev), waterNow: read('waterNow', waterPrev),
    otherFees: integer(input.otherFees === '' ? 0 : input.otherFees ?? 0, 'Phí khác', -2147483648),
    otherNote: input.otherNote?.trim() || null, note: input.note || null,
    periodStart: input.periodStart ? new Date(input.periodStart) : new Date(year, month - 1, 1),
    periodEnd: input.periodEnd ? new Date(input.periodEnd) : new Date(year, month, 0),
  };
  const totalAmount = calculateTotal(data);
  return { ...data, chargeAmount: totalAmount, totalAmount, paid: totalAmount === 0 };
}

module.exports = { calculateTotal, calculateCarryoverBalance, collected, outstanding, rentBreakdown, prepareInvoice };
