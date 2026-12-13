import PaymentDialog from '../components/workspace/PaymentDialog';
import BulkCreateDialog from '../components/workspace/BulkCreateDialog';
import { invalidateWorkspace } from '../lib/invalidateWorkspace';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { getInvoicesApi, deleteInvoiceApi } from '../services/api';
import { formatCurrency } from '../lib/utils';
import { ArrowUpRight, FileText, ReceiptText, RotateCcw, Archive, Zap } from 'lucide-react';
import { Empty, Heading, SearchBox } from '../components/workspace/Kit';
import { SkeletonTable } from '../components/Skeleton';

function Collection({ invoice }) {
  const { paid, paidAmount, totalAmount } = invoice;
  const difference = invoice.closing == null ? Number(paidAmount) - Number(totalAmount) : -invoice.closing;
  const over = paid && difference > 0;
  const partial = !paid && paidAmount > 0;
  return (
    <div className="collection">
      <span className={`tag ${over ? 'blue' : paid ? 'sage' : partial ? 'pink' : 'gold'}`}>
        {over ? 'Dư cuối kỳ' : paid ? 'Đã tất toán' : partial ? 'Thu một phần' : 'Chưa thu'}
      </span>
      {paidAmount > 0 && <small>Đã thu: {formatCurrency(paidAmount)}</small>}
      {!paid && <small>Còn thu: {formatCurrency(invoice.dueAmount ?? -difference)}</small>}
      {over && <small>Dư: {formatCurrency(difference)}</small>}
    </div>
  );
}

export default function InvoicesPage() {
  const [payment, setPayment] = useState(null);
  const [search, setSearch] = useState('');
  const [showBulk, setShowBulk] = useState(false);
  const [filterMonth, setFilterMonth] = useState('');
  const [filterYear, setFilterYear] = useState('');
  const [filterPaid, setFilterPaid] = useState('');

  const params = {};
  if (filterMonth) params.month = filterMonth;
  if (filterYear) params.year = filterYear;
  if (filterPaid !== '') params.paid = filterPaid;

  const { data, isLoading } = useQuery({ queryKey: ['invoices', params], queryFn: () => getInvoicesApi(params) });
  const qc = useQueryClient();
  const { mutate: deleteInv } = useMutation({
    mutationFn: deleteInvoiceApi,
    onSuccess: () => { toast.success('Đã lưu trữ hóa đơn'); invalidateWorkspace(qc); },
    onError: (e) => toast.error(e.response?.data?.message || 'Lỗi lưu trữ hóa đơn'),
  });
  const normalize = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd');
  const needle = normalize(search.trim());
  const invoices = (data?.data?.data || []).filter(i => !needle || normalize(`${i.room.name} ${i.tenant.name}`).includes(needle));
  const now = new Date();

  // Nhóm hóa đơn theo Tháng/Năm giảm dần
  const groups = new Map();
  for (const inv of invoices) {
    const key = `${inv.year}-${inv.month}`;
    let group = groups.get(key);
    if (!group) {
      group = { key, month: inv.month, year: inv.year, invoices: [] };
      groups.set(key, group);
    }
    group.invoices.push(inv);
  }
  const groupedInvoices = [...groups.values()];

  groupedInvoices.sort((a, b) => {
    if (b.year !== a.year) return b.year - a.year;
    return b.month - a.month;
  });

  groupedInvoices.forEach(group => {
    group.invoices.sort((a, b) => (a.room?.name || '').localeCompare(b.room?.name || '', undefined, { numeric: true }));
  });

  return (
    <div className="desk">
      <Heading title="Hóa đơn" count={invoices.length}>
        <button className="dadu-pill dark" onClick={() => setShowBulk(true)} data-testid="bulk-create-btn"><Zap size={16} />Tạo hàng loạt</button>
      </Heading>
      <div className="bill-filters">
        <select aria-label="Tháng" value={filterMonth} onChange={e => setFilterMonth(e.target.value)}>
          <option value="">Tất cả tháng</option>
          {Array.from({ length: 12 }, (_, i) => <option key={i} value={i+1}>Tháng {i+1}</option>)}
        </select>
        <select aria-label="Năm" value={filterYear} onChange={e => setFilterYear(e.target.value)}>
          <option value="">Tất cả năm</option>
          {[-1, 0, 1].map(offset => <option key={offset}>{now.getFullYear() + offset}</option>)}
        </select>
        <select aria-label="Trạng thái" value={filterPaid} onChange={e => setFilterPaid(e.target.value)}>
          <option value="">Tất cả trạng thái</option>
          <option value="true">Đã thanh toán</option>
          <option value="false">Chưa thanh toán</option>
        </select>
        <button className="round-action" title="Đặt lại bộ lọc" onClick={() => { setFilterMonth(''); setFilterYear(''); setFilterPaid(''); setSearch(''); }}><RotateCcw size={17} /></button>
        <SearchBox value={search} onChange={setSearch} label="Tìm phòng hoặc tên khách" />
      </div>
      <p className="desk-hint">Số còn thu đã gồm nợ cũ. Xem kỳ mới nhất của từng khách, không cộng các kỳ với nhau.</p>
      {isLoading ? <SkeletonTable /> : !invoices.length ? (
        <Empty icon={FileText} title="Chưa có hóa đơn nào">{needle ? 'Thử tìm theo tên khách hoặc số phòng khác.' : Object.keys(params).length ? 'Thử đổi tháng hoặc trạng thái thanh toán.' : 'Chọn “Tạo hàng loạt” để lập hóa đơn cho các phòng đang thuê.'}</Empty>
      ) : groupedInvoices.map(group => (
        <section className="desk-table" key={group.key}>
          <h2>Tháng {group.month}/{group.year}<span className="desk-count">{group.invoices.length}</span></h2>
          <div className="bill-list list-heading"><span>Phòng</span><span>Khách thuê</span><span>Tổng tiền</span><span>Trạng thái</span><span>Thao tác</span></div>
          {group.invoices.map((inv, i) => (
            <article key={inv.id} className="bill-list" data-testid={`invoice-row-${inv.month}-${inv.year}-${inv.room.name.replace(/\s+/g, '-')}`}>
              <Link to={`/invoices/${inv.id}`} className="list-person">
                <span className={`bubble ${['blue','pink','sage','gold'][i % 4]}`}><ReceiptText size={17} /></span>
                <div><strong>{inv.room.name}</strong><span className="sr-only"> {inv.month}/{inv.year}</span><small className="compact-label">{inv.tenant.name}</small></div>
              </Link>
              <span className="bill-tenant">{inv.tenant.name}</span>
              <div className="bill-amount"><strong>{formatCurrency(inv.totalAmount)}</strong>{inv.otherNote && <small>{inv.otherNote}</small>}</div>
              <Collection invoice={inv} />
              <div className="row-actions">
                {inv.dueAmount > 0 && <button className="quick-collect" data-testid={`quick-pay-${inv.id}`}
                  onClick={() => setPayment(inv)} aria-label={`Thu tiền ${inv.room.name} tháng ${inv.month}/${inv.year}`}>
                  {inv.paidAmount > 0 ? 'Thu thêm' : 'Thu tiền'}
                </button>}
                <Link to={`/invoices/${inv.id}`} className="round-action" title="Xem hóa đơn" data-testid={`invoice-view-detail-${inv.id}`}><ArrowUpRight size={18} /></Link>
                <button className="round-action remove" disabled={inv.paidAmount > 0} title={inv.paidAmount > 0 ? "Không thể lưu trữ hóa đơn đã thu tiền" : "Lưu trữ hóa đơn"} onClick={() => { if (confirm('Lưu trữ hóa đơn này và tính lại số dư các kỳ liên quan?')) deleteInv(inv.id); }}><Archive size={16} /></button>
              </div>
            </article>
          ))}
        </section>
      ))}
      {payment && <PaymentDialog quick invoice={payment} onClose={() => setPayment(null)} />}
      {showBulk && <BulkCreateDialog initialMonth={filterMonth} initialYear={filterYear} onClose={() => setShowBulk(false)} />}
    </div>
  );
}
