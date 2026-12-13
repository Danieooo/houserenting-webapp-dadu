import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { bulkCreateInvoicesApi, getRoomsApi, previewInvoicesApi } from '../../services/api';
import { formatCurrency as money } from '../../lib/utils';
import { invalidateWorkspace } from '../../lib/invalidateWorkspace';
import { Dialog } from './Kit';

const meters = [['electricity', 'Điện', 'kWh'], ['water', 'Nước', 'm³']];
function scrollToTop(form) { if (form) form.parentElement.scrollTop = 0; }
const order = (a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true });

function MeterRoom({ room, value, patch, busy }) {
  const last = room.invoices?.[0];
  const tenant = room.tenants.find(t => t.isRepresentative) || room.tenants[0];
  const prior = tenant.invoices?.[0] ?? (last?.tenantId === tenant.id ? last : null);
  const carry = prior ? prior.closing ?? prior.totalAmount - (prior.paidAmount ?? (prior.paid ? prior.totalAmount : 0)) : 0;
  const old = key => value[key + 'Prev'] ?? last?.[key + 'Now'] ?? 0;
  const missing = meters.filter(([key]) => !value[key + 'Now']);
  const selected = !value.excluded;
  return <section className="meter-room full-row">
    <div className="meter-head">
      <label><input type="checkbox" checked={selected} disabled={busy} onChange={() => patch({ excluded: selected })} />
        <strong>{room.name}</strong> · {tenant.name}</label>
      {selected && <span className={`tag ${missing.length ? 'gold' : 'sage'}`}>{missing.length ? `Thiếu ${missing.length} chỉ số` : 'Đã nhập'}</span>}
    </div>
    {selected && <>
      {carry !== 0 && <p className="desk-hint">Tháng {prior.month}/{prior.year} {carry > 0 ? 'còn nợ' : 'trả thừa'} {money(Math.abs(carry))}.</p>}
      <div className="meter-grid">
        {meters.map(([key, label, unit]) => {
          const current = value[key+'Now'];
          const used = current && old(key) !== '' ? Number(current) - Number(old(key)) : null;
          return <fieldset key={key} disabled={busy}>
            <legend>{label} ({unit}){used != null && used >= 0 && <span> · +{used}</span>}</legend>
            <label className="desk-field">Chỉ số cũ
              <input type="number" inputMode="numeric" min="0" required value={old(key)} onChange={e => patch({ [key+'Prev']: e.target.value })} />
            </label>
            <label className="desk-field">Chỉ số mới
              <input type="number" inputMode="numeric" required min={old(key)} value={current ?? ''} placeholder="Số mới"
                data-testid={`bulk-${key}-now-${room.id}`} onChange={e => patch({ [key+'Now']: e.target.value })} />
            </label>
            {used < 0 && <small className="full-row batch-error">Chỉ số mới thấp hơn chỉ số cũ.</small>}
          </fieldset>;
        })}
        <fieldset disabled={busy}>
          <legend>Phí khác</legend>
          <label className="desk-field">Tên dịch vụ<input placeholder="Vệ sinh" value={value.otherNote ?? ''} onChange={e => patch({ otherNote: e.target.value })} /></label>
          <label className="desk-field">Số tiền (đ)<input type="number" placeholder="0" value={value.otherFees ?? ''} onChange={e => patch({ otherFees: e.target.value })} /></label>
        </fieldset>
      </div>
      {!!missing.length && <button className="batch-link" type="button" disabled={busy} onClick={() => patch(Object.fromEntries(missing.map(([key]) => [key+'Now', String(old(key))])))}>
        Giữ chỉ số cũ cho ô trống
      </button>}
    </>}
  </section>;
}

function Preview({ plan }) {
  const rows = [...plan.rows].sort(order);
  const sum = key => money(rows.reduce((total, row) => total + row[key], 0));
  const count = rows.filter(row => row.warnings.length).length;
  return <div className="desk-form batch-preview">
    <div className="batch-summary full-row">
      <div>Phát sinh · {rows.length} phòng<strong>{sum('chargeAmount')}</strong></div>
      <div>Còn phải thu · {plan.input.month}/{plan.input.year}<strong>{sum('dueAmount')}</strong></div>
    </div>
    <p className="desk-note full-row">Số còn thu đã đối soát nợ, tiền dư và khoản thu ở các kỳ sau. Chưa tạo hóa đơn.</p>
    {!!count && <p className="batch-alert full-row" role="status">{count} phòng có mức dùng tăng cao. Kiểm tra các dòng màu vàng trước khi tạo.</p>}
    {rows.map(row => <section key={row.roomId} className="batch-line full-row">
      <div className="receipt-line"><strong>{row.name} · {row.tenant}</strong><strong>{money(row.dueAmount)}</strong></div>
      <small>{row.electricity} kWh · {row.water} m³ · Phát sinh {money(row.chargeAmount)}
        {row.carry !== 0 && ` · ${row.carry > 0 ? 'Nợ' : 'Dư'} kỳ trước ${money(Math.abs(row.carry))}`}
        {row.totalAmount > row.dueAmount && ` · Đã bù từ kỳ sau ${money(row.totalAmount - row.dueAmount)}`}
        {row.carry + row.chargeAmount < 0 && ` · Dư chuyển tiếp ${money(-row.carry - row.chargeAmount)}`}
      </small>
      {row.warnings.map(text => <p className="batch-alert" key={text}>{text}</p>)}
    </section>)}
  </div>;
}

export default function BulkCreateDialog({ onClose, initialMonth, initialYear }) {
  const qc = useQueryClient();
  const [month, setMonth] = useState(Number(initialMonth) || new Date().getMonth() + 1);
  const [year, setYear] = useState(Number(initialYear) || new Date().getFullYear());
  const [drafts, setDrafts] = useState({});
  const [plan, setPlan] = useState(null);
  const [error, setError] = useState('');
  const period = `${year}-${month}`;
  const readings = drafts[period] || {};
  const update = changes => setDrafts(prev => ({ ...prev, [period]: { ...prev[period], ...changes } }));
  const validYear = Number.isInteger(year) && year >= 1900 && year <= 9999;
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['rooms', 'billing', month, year], queryFn: () => getRoomsApi({ month, year }),
    enabled: validYear, refetchOnWindowFocus: false,
  });
  const rooms = (data?.data?.data || []).filter(r => r.status === 'OCCUPIED' && r.tenants?.length).sort(order);
  const available = rooms.filter(r => !r.billingStatus);
  const selected = available.filter(r => !readings[r.id]?.excluded);
  const all = available.length === selected.length;
  const { mutate, isPending: busy } = useMutation({
    mutationFn: async ({ input, version }) => {
      if (version) return { result: await bulkCreateInvoicesApi({ ...input, version }) };
      const { data } = await previewInvoicesApi(input);
      if (!data.data?.version || !data.data?.rows?.length) throw new Error('Missing billing plan');
      return { next: { input, ...data.data } };
    },
    onSuccess: ({ next, result }) => {
      if (next) return setPlan(next);
      toast.success(result.data.message);
      invalidateWorkspace(qc);
      onClose();
    },
    onError: e => {
      if (e.response?.status === 409) { setPlan(null); refetch(); }
      setError(e.response?.data?.message || 'Chưa xác nhận được kết quả. Kiểm tra kết nối và danh sách hóa đơn.');
    },
  });
  const submit = event => {
    event.preventDefault();
    if (busy) return;
    setError('');
    if (plan) return mutate(plan);
    if (!selected.length || isError) return;
    const roomIds = selected.map(r => r.id);
    mutate({ input: { month, year, roomIds, readings: Object.fromEntries(roomIds.map(id => [id, readings[id]])) } });
  };
  return <Dialog wide title={plan ? 'Xem trước hóa đơn' : 'Tạo hóa đơn hàng loạt'} onClose={onClose} busy={busy}>
    <form onSubmit={submit} key={plan ? 'preview' : 'entry'} ref={scrollToTop}>
      {plan ? <Preview plan={plan} /> : <div className="desk-form">
        <label className="desk-field">Tháng
          <select aria-label="Tháng" value={month} disabled={busy} onChange={e => { setMonth(Number(e.target.value)); setError(''); }}>
            {Array.from({ length: 12 }, (_, i) => <option key={i} value={i+1}>Tháng {i+1}</option>)}
          </select>
        </label>
        <label className="desk-field">Năm
          <input type="number" min="1900" max="9999" required disabled={busy} value={year || ''} onChange={e => { setYear(Number(e.target.value)); setError(''); }} />
        </label>
        {isLoading && <p className="desk-note full-row">Đang tải chỉ số…</p>}
        {isError && <p role="alert" className="desk-note full-row">Không tải được chỉ số phòng. <button type="button" onClick={() => refetch()}>Thử lại</button></p>}
        {validYear && !isLoading && !isError && !rooms.length && <p className="desk-note full-row">Không có phòng nào đang thuê</p>}
        {['ARCHIVED','ISSUED'].map(status => {
          const names = rooms.filter(r => r.billingStatus === status).map(r => r.name);
          return !!names.length && <p className="desk-note full-row" key={status}>{status === 'ARCHIVED' ? 'Cần khôi phục từ Kho lưu trữ' : 'Đã có hóa đơn'}: {names.join(', ')}.</p>;
        })}
        {!!available.length && <div className="meter-head full-row">
          <strong>Đã chọn {selected.length}/{available.length} phòng</strong>
          <button type="button" className="batch-link" disabled={busy} onClick={() => update(Object.fromEntries(available.map(r => [r.id, { ...readings[r.id], excluded: all }])))}>
            {all ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
          </button>
        </div>}
        {available.map(room => <MeterRoom key={`${period}-${room.id}`} room={room} busy={busy} value={readings[room.id] || {}}
          patch={fields => update({ [room.id]: { ...readings[room.id], ...fields } })} />)}
      </div>}
      <footer className="desk-actions batch-actions">
        {error && <p role="alert" className="batch-error">{error}</p>}
        <button type="button" className="dadu-pill" disabled={busy} onClick={() => { if (!plan) return onClose(); setPlan(null); setError(''); }}>{plan ? 'Sửa lại' : 'Hủy'}</button>
        <button type="submit" className="dadu-pill dark" disabled={busy || (!plan && (!selected.length || isError))} data-testid={plan ? 'bulk-confirm-btn' : 'bulk-preview-btn'}>
          {busy ? 'Đang xử lý…' : plan ? `Tạo ${plan.rows.length} hóa đơn` : 'Xem trước'}
        </button>
      </footer>
    </form>
  </Dialog>;
}
