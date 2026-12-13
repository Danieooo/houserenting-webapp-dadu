function invalid(message) {
  throw Object.assign(new Error(message), { status: 400, code: 'VALIDATION_ERROR' });
}

function integer(value, label, min = 0, max = 2147483647) {
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) value = Number(value);
  if (!Number.isInteger(value) || value < min || value > max) invalid(`${label} không hợp lệ`);
  return value;
}

function billingPeriod({ month, year }) {
  return { month: integer(month, 'Tháng', 1, 12), year: integer(year, 'Năm', 1900, 9999) };
}

function beforePeriod({ month, year }) {
  return { OR: [{ year: { lt: year } }, { year, month: { lt: month } }] };
}

const latestFirst = [{ year: 'desc' }, { month: 'desc' }, { periodEnd: 'desc' }, { id: 'desc' }];
module.exports = { invalid, integer, billingPeriod, beforePeriod, latestFirst };
