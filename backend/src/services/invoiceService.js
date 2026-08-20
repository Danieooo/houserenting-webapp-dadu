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
  const start = new Date(periodStart);
  const end = new Date(periodEnd);

  // Số ngày trong kỳ tính tiền
  const daysInPeriod = Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1;

  // Số ngày trong tháng của periodStart
  const daysInMonth = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();

  // Tiền phòng pro-rata
  const proRataRent = Math.round(baseRent * daysInPeriod / daysInMonth);

  // Tiền điện, nước
  const electricCost = (electricityNow - electricityPrev) * electricityPrice;
  const waterCost = (waterNow - waterPrev) * waterPrice;

  const total = proRataRent + electricCost + waterCost + garbageFee + Number(otherFees);
  return Math.max(0, total);
};

/**
 * Tính toán nợ cũ hoặc trừ tiền thừa từ hóa đơn trước
 */
const calculateCarryoverBalance = (lastInvoice, otherFees = 0, otherNote = '') => {
  let unpaidBalance = 0;
  if (lastInvoice) {
    if (lastInvoice.paidAmount !== null && lastInvoice.paidAmount !== undefined) {
      unpaidBalance = lastInvoice.totalAmount - Number(lastInvoice.paidAmount);
    } else if (!lastInvoice.paid) {
      unpaidBalance = lastInvoice.totalAmount;
    } else {
      unpaidBalance = 0;
    }
  }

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

module.exports = { calculateTotal, calculateCarryoverBalance };

