import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { invalidateWorkspace } from '../../lib/invalidateWorkspace';
import { formatCurrency } from '../../lib/utils';
import { markInvoicePaidApi } from '../../services/api';
import { Dialog, FormActions } from './Kit';

// Keep the invoice snapshot and idempotency key stable during network retries.
export default function PaymentDialog({ invoice, onClose, quick = false }) {
  const qc = useQueryClient();
  const [payment] = useState(() => ({ key: crypto.randomUUID(), expectedPaid: invoice.paidAmount || 0,
    expectedDue: invoice.dueAmount ?? Math.max(0, invoice.totalAmount - (invoice.paidAmount || 0)) }));
  const [payAmountInput, setPayAmountInput] = useState(String(payment.expectedDue || ''));
  const [error, setError] = useState('');
  const difference = Number(payAmountInput || 0) - payment.expectedDue;
  const { mutate: markPaid, isPending: paying } = useMutation({
    mutationFn: (payload) => markInvoicePaidApi(invoice.id, payload),
    onSuccess: async () => {
      toast.success('Đã cập nhật tiền thu!');
      await invalidateWorkspace(qc);
      onClose();
    },
    onError: e => {
      if (e.response?.status === 409) {
        onClose();
        invalidateWorkspace(qc);
        return toast.error(e.response.data?.message || 'Số dư đã thay đổi.');
      }
      setError(e.response?.data?.message || 'Chưa xác nhận được tiền thu. Kiểm tra lịch sử trước khi thử lại.');
    },
  });

  return (
    <Dialog title="Thu tiền hóa đơn" onClose={onClose} busy={paying}>
      <form onSubmit={event => {
        event.preventDefault();
        if (!paying) markPaid({ ...payment, amount: Number(payAmountInput) });
      }}>
        <div className="desk-form">
          <div className="full-row">
            <h3>{invoice.room?.name} · {invoice.month}/{invoice.year}</h3>
            <p className="desk-note">{invoice.tenant?.name}</p>
            {error && <p role="alert" className="batch-error">{error}</p>}
            <div className="receipt-line">Còn phải thu<strong>{formatCurrency(payment.expectedDue)}</strong></div>
            {invoice.paidAmount > 0 && <div className="receipt-line">Đã trả trước đó<strong>{formatCurrency(invoice.paidAmount)}</strong></div>}
          </div>
          <label className="desk-field full-row">Số tiền thu lần này (đ)
            <input type="number" inputMode="numeric" disabled={paying} min="1" step="1" required value={payAmountInput} onChange={e => setPayAmountInput(e.target.value)} />
          </label>
          {payAmountInput !== '' && <div className={`balance-box full-row ${difference === 0 ? 'sage' : difference < 0 ? 'gold' : 'blue'}`}>
            {difference === 0 ? <strong>Thanh toán đầy đủ</strong> : <>
              <strong>Khách trả {difference < 0 ? 'thiếu' : 'thừa'}: {formatCurrency(Math.abs(difference))}</strong>
              <p>Số dư sẽ được đối soát tự động với các kỳ liên quan.</p>
            </>}
          </div>}
          {!quick && invoice.paidAmount > 0 && (
            <button type="button" disabled={paying} className="remove full-row" onClick={() => {
              if (confirm('Ghi điều chỉnh giảm toàn bộ số thu trên hóa đơn này và đối soát lại các kỳ? Lịch sử vẫn được giữ.')) {
                markPaid({ ...payment, paidAmount: 0 });
              }
            }}>Điều chỉnh số thu về 0</button>
          )}
        </div>
        <FormActions onClose={onClose} busy={paying} disabled={payAmountInput === ''}>Xác nhận thu</FormActions>
      </form>
    </Dialog>
  );
}
