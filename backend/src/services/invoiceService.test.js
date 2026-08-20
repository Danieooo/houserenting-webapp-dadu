const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateTotal, calculateCarryoverBalance } = require('./invoiceService');

test('calculateCarryoverBalance - should carry over deficit (nợ cũ) when tenant underpaid', () => {
  const lastInvoice = {
    totalAmount: 1000000,
    paidAmount: 800000,
    paid: false,
  };

  const result = calculateCarryoverBalance(lastInvoice, 50000, 'Vệ sinh');
  assert.equal(result.unpaidBalance, 200000);
  assert.equal(result.finalOtherFees, 250000);
  assert.equal(result.finalOtherNote, 'Vệ sinh (Nợ cũ: +200000)');
});

test('calculateCarryoverBalance - should carry over excess (trừ tiền thừa) when tenant overpaid', () => {
  const lastInvoice = {
    totalAmount: 1000000,
    paidAmount: 1045000,
    paid: true,
  };

  const result = calculateCarryoverBalance(lastInvoice, 0, '');
  assert.equal(result.unpaidBalance, -45000);
  assert.equal(result.finalOtherFees, -45000);
  assert.equal(result.finalOtherNote, 'Trừ tiền thừa: -45000');
});

test('calculateCarryoverBalance - should handle unpaid full amount when paid is false and paidAmount is null', () => {
  const lastInvoice = {
    totalAmount: 2500000,
    paidAmount: null,
    paid: false,
  };

  const result = calculateCarryoverBalance(lastInvoice, 0, '');
  assert.equal(result.unpaidBalance, 2500000);
  assert.equal(result.finalOtherFees, 2500000);
  assert.equal(result.finalOtherNote, 'Nợ cũ: +2500000');
});

test('calculateCarryoverBalance - should handle exact payment (zero balance)', () => {
  const lastInvoice = {
    totalAmount: 2000000,
    paidAmount: 2000000,
    paid: true,
  };

  const result = calculateCarryoverBalance(lastInvoice, 100000, 'Internet');
  assert.equal(result.unpaidBalance, 0);
  assert.equal(result.finalOtherFees, 100000);
  assert.equal(result.finalOtherNote, 'Internet');
});

test('calculateCarryoverBalance - should handle no previous invoice', () => {
  const result = calculateCarryoverBalance(null, 0, '');
  assert.equal(result.unpaidBalance, 0);
  assert.equal(result.finalOtherFees, 0);
  assert.equal(result.finalOtherNote, null);
});

test('calculateTotal - should correctly deduct excess from totalAmount', () => {
  const total = calculateTotal({
    baseRent: 2000000,
    electricityPrev: 100,
    electricityNow: 150, // 50 * 3500 = 175,000
    electricityPrice: 3500,
    waterPrev: 10,
    waterNow: 15, // 5 * 15000 = 75,000
    waterPrice: 15000,
    garbageFee: 20000,
    otherFees: -45000, // Tiền thừa tháng trước
    periodStart: new Date('2026-08-01'),
    periodEnd: new Date('2026-08-31'),
  });

  // 2000000 + 175000 + 75000 + 20000 - 45000 = 2225000
  assert.equal(total, 2225000);
});
