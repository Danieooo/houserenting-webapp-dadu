import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { getInvoicesApi, bulkCreateInvoicesApi, deleteInvoiceApi, getRoomsApi } from '../services/api';
import { formatCurrency, formatDate } from '../lib/utils';
import { Plus, Trash2, Eye, FileText, Zap } from 'lucide-react';
import { SkeletonTable } from '../components/Skeleton';

function BulkCreateDialog({ onClose }) {
  const qc = useQueryClient();
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [readings, setReadings] = useState({});

  const { data: roomsRes } = useQuery({ queryKey: ['rooms'], queryFn: getRoomsApi });
  const occupiedRooms = (roomsRes?.data?.data || []).filter(r => r.status === 'OCCUPIED' && r.tenants?.length > 0);

  const { mutate, isPending } = useMutation({
    mutationFn: bulkCreateInvoicesApi,
    onSuccess: (res) => {
      toast.success(res.data.message);
      qc.invalidateQueries({ queryKey: ['invoices'] });
      onClose();
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Lỗi tạo hóa đơn'),
  });

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-[24px] shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-100">
        <div className="p-6 border-b shrink-0 bg-[#FCFAF6]">
          <h2 className="text-lg font-bold flex items-center gap-2 text-slate-800">🌿 Tạo hóa đơn hàng loạt</h2>
          <p className="text-xs text-slate-400 font-semibold mt-1">Cập nhật chỉ số điện/nước mới cho tháng này</p>
        </div>
        <div className="p-6 space-y-4 overflow-y-auto flex-1">
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1.5">Tháng</label>
              <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="w-full px-4 py-2.5 border border-slate-100 bg-slate-50/50 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-50 focus:border-[#2E7D32] transition-all duration-200 outline-none font-medium text-slate-700">
                {Array.from({length: 12}, (_, i) => <option key={i+1} value={i+1}>Tháng {i+1}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1.5">Năm</label>
              <input type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} className="w-full px-4 py-2.5 border border-slate-100 bg-slate-50/50 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-50 focus:border-[#2E7D32] transition-all duration-200 outline-none font-medium text-slate-700" />
            </div>
          </div>
          
          <div className="space-y-4">
            {occupiedRooms.length === 0 ? (
              <p className="text-sm text-center text-slate-400 py-6 bg-slate-50 rounded-2xl border border-slate-100/50 font-medium">Không có phòng nào đang thuê</p>
            ) : occupiedRooms.map(r => {
              const prevE = r.invoices?.[0]?.electricityNow || 0;
              const prevW = r.invoices?.[0]?.waterNow || 0;
              return (
                <div key={r.id} className="border border-slate-100 p-5 rounded-2xl text-sm bg-slate-50/20 hover:bg-emerald-50/10 hover:border-emerald-100/50 transition-all duration-200 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center border-b border-slate-100 pb-2 gap-1.5">
                    <div className="font-extrabold text-[#2E7D32] text-base">{r.name}</div>
                    {(() => {
                      const lastInv = r.invoices?.[0];
                      let prevBalance = 0;
                      if (lastInv) {
                        if (lastInv.paidAmount !== null && lastInv.paidAmount !== undefined) {
                          prevBalance = (lastInv.totalAmount || 0) - Number(lastInv.paidAmount);
                        } else if (!lastInv.paid) {
                          prevBalance = lastInv.totalAmount || 0;
                        }
                      }
                      if (prevBalance > 0) {
                        return (
                          <div className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200/70 rounded-lg px-2.5 py-1 inline-flex items-center gap-1">
                            ⚠️ Tháng {lastInv.month} còn nợ: +{formatCurrency(prevBalance)} (tự cộng vào hóa đơn)
                          </div>
                        );
                      }
                      if (prevBalance < 0) {
                        return (
                          <div className="text-[11px] font-bold text-blue-700 bg-blue-50 border border-blue-200/70 rounded-lg px-2.5 py-1 inline-flex items-center gap-1">
                            ✨ Tháng {lastInv.month} trả thừa: -{formatCurrency(Math.abs(prevBalance))} (tự trừ vào hóa đơn)
                          </div>
                        );
                      }
                      return <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">Chỉ số tháng này</span>;
                    })()}
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Điện (Electricity) */}
                    <div className="space-y-2 p-3 bg-white rounded-xl border border-slate-100">
                      <span className="text-xs font-black text-amber-600 block uppercase tracking-wider border-b border-slate-50 pb-1">⚡ Điện (kWh)</span>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 block mb-1">Chỉ số cũ</label>
                          <input type="number" defaultValue={prevE} 
                             className="w-full border border-slate-100 bg-slate-50 px-2.5 py-1.5 rounded-lg text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-50 focus:border-[#2E7D32]"
                             onChange={e => {
                               const current = readings[r.id] || {};
                               setReadings({...readings, [r.id]: {...current, electricityPrev: e.target.value}});
                             }} />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 block mb-1">Chỉ số mới</label>
                          <input type="number" placeholder="Số mới" 
                             data-testid={`bulk-electricity-now-${r.id}`}
                             className="w-full border border-slate-100 bg-slate-50 px-2.5 py-1.5 rounded-lg text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-50 focus:border-[#2E7D32]"
                             onChange={e => {
                               const current = readings[r.id] || {};
                               setReadings({...readings, [r.id]: {...current, electricityNow: e.target.value}});
                             }} />
                        </div>
                      </div>
                    </div>

                    {/* Nước (Water) */}
                    <div className="space-y-2 p-3 bg-white rounded-xl border border-slate-100">
                      <span className="text-xs font-black text-blue-600 block uppercase tracking-wider border-b border-slate-50 pb-1">💧 Nước (m³)</span>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 block mb-1">Chỉ số cũ</label>
                          <input type="number" defaultValue={prevW} 
                             className="w-full border border-slate-100 bg-slate-50 px-2.5 py-1.5 rounded-lg text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-50 focus:border-[#2E7D32]"
                             onChange={e => {
                               const current = readings[r.id] || {};
                               setReadings({...readings, [r.id]: {...current, waterPrev: e.target.value}});
                             }} />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 block mb-1">Chỉ số mới</label>
                          <input type="number" placeholder="Số mới" 
                             data-testid={`bulk-water-now-${r.id}`}
                             className="w-full border border-slate-100 bg-slate-50 px-2.5 py-1.5 rounded-lg text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-50 focus:border-[#2E7D32]"
                             onChange={e => {
                               const current = readings[r.id] || {};
                               setReadings({...readings, [r.id]: {...current, waterNow: e.target.value}});
                             }} />
                        </div>
                      </div>
                    </div>

                    {/* Phí khác (Other Fees) */}
                    <div className="space-y-2 p-3 bg-white rounded-xl border border-slate-100">
                      <span className="text-xs font-black text-emerald-600 block uppercase tracking-wider border-b border-slate-50 pb-1">⚙️ Phí dịch vụ khác</span>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 block mb-1">Tên dịch vụ khác</label>
                          <input type="text" placeholder="Ví dụ: Vệ sinh máy lạnh" 
                             className="w-full border border-slate-100 bg-slate-50 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-50 focus:border-[#2E7D32]"
                             onChange={e => {
                               const current = readings[r.id] || {};
                               setReadings({...readings, [r.id]: {...current, otherNote: e.target.value}});
                             }} />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 block mb-1">Số tiền (đ)</label>
                          <input type="number" placeholder="0" 
                             className="w-full border border-slate-100 bg-slate-50 px-2.5 py-1.5 rounded-lg text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-50 focus:border-[#2E7D32]"
                             onChange={e => {
                               const current = readings[r.id] || {};
                               setReadings({...readings, [r.id]: {...current, otherFees: e.target.value}});
                             }} />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="p-6 border-t shrink-0 flex gap-3 bg-[#FCFAF6]">
          <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 bg-white border border-slate-100 rounded-xl text-sm font-bold text-slate-500 hover:bg-slate-50 active:scale-[0.98] transition-all">Hủy</button>
          <button onClick={() => mutate({ month, year, readings })} disabled={isPending || occupiedRooms.length === 0}
            data-testid="bulk-confirm-btn"
            className="flex-1 px-4 py-2.5 bg-[#2E7D32] hover:bg-[#2E7D32]/95 hover:shadow-[0_8px_20px_rgba(46,125,50,0.15)] text-white rounded-xl text-sm font-bold disabled:opacity-60 active:scale-[0.98] transition-all shadow-md">
            {isPending ? 'Đang tạo...' : 'Xác nhận tạo'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function InvoicesPage() {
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
    onSuccess: () => { toast.success('Đã xóa hóa đơn'); qc.invalidateQueries({ queryKey: ['invoices'] }); },
    onError: (e) => toast.error(e.response?.data?.message || 'Lỗi xóa hóa đơn'),
  });
  const invoices = data?.data?.data || [];
  const now = new Date();

  // Nhóm hóa đơn theo Tháng/Năm giảm dần
  const groupedInvoices = invoices.reduce((acc, inv) => {
    const key = `${inv.year}-${inv.month}`;
    let group = acc.find(g => g.key === key);
    if (!group) {
      group = { key, month: inv.month, year: inv.year, invoices: [] };
      acc.push(group);
    }
    group.invoices.push(inv);
    return acc;
  }, []);

  groupedInvoices.sort((a, b) => {
    if (b.year !== a.year) return b.year - a.year;
    return b.month - a.month;
  });

  groupedInvoices.forEach(group => {
    group.invoices.sort((a, b) => (a.room?.name || '').localeCompare(b.room?.name || '', undefined, { numeric: true }));
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-800 tracking-tight">Hóa đơn 🌿</h1>
          <p className="text-xs text-slate-400 font-semibold mt-1">Quản lý và lập hóa đơn thu tiền phòng hàng tháng</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowBulk(true)} data-testid="bulk-create-btn"
            className="flex items-center gap-1.5 px-4 py-2.5 bg-[#2E7D32] hover:bg-[#2E7D32]/95 hover:shadow-[0_8px_20px_rgba(46,125,50,0.15)] text-white rounded-xl text-sm font-bold active:scale-[0.98] transition-all duration-200 shadow-md">
            <Zap size={15} /> Tạo hàng loạt
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-[24px] border border-slate-100 shadow-[0_8px_30px_rgba(0,0,0,0.01)] flex flex-wrap gap-3 items-center">
        <select value={filterMonth} onChange={(e) => setFilterMonth(e.target.value)}
          className="px-3.5 py-2 border border-slate-100 bg-slate-50/50 rounded-xl text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-50 focus:border-[#2E7D32] transition-all duration-200 outline-none">
          <option value="">Tất cả các tháng</option>
          {Array.from({length: 12}, (_, i) => <option key={i+1} value={i+1}>Tháng {i+1}</option>)}
        </select>
        <select value={filterYear} onChange={(e) => setFilterYear(e.target.value)}
          className="px-3.5 py-2 border border-slate-100 bg-slate-50/50 rounded-xl text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-50 focus:border-[#2E7D32] transition-all duration-200 outline-none">
          <option value="">Tất cả các năm</option>
          <option value={now.getFullYear() - 1}>{now.getFullYear() - 1}</option>
          <option value={now.getFullYear()}>{now.getFullYear()}</option>
          <option value={now.getFullYear() + 1}>{now.getFullYear() + 1}</option>
        </select>
        <select value={filterPaid} onChange={(e) => setFilterPaid(e.target.value)}
          className="px-3.5 py-2 border border-slate-100 bg-slate-50/50 rounded-xl text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-50 focus:border-[#2E7D32] transition-all duration-200 outline-none">
          <option value="">Tất cả trạng thái</option>
          <option value="true">Đã thanh toán</option>
          <option value="false">Chưa thanh toán</option>
        </select>
        <button onClick={() => { setFilterMonth(''); setFilterYear(''); setFilterPaid(''); }}
          className="px-4 py-2 border border-slate-100 rounded-xl text-sm font-bold text-slate-500 hover:bg-slate-50 active:scale-[0.98] transition-all duration-200">
          Reset bộ lọc
        </button>
      </div>

      {isLoading ? (
        <SkeletonTable />
      ) : invoices.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-[24px] border border-emerald-100/20 p-8 shadow-[0_8px_30px_rgba(0,0,0,0.01)] flex flex-col items-center justify-center">
          <div className="w-16 h-16 bg-[#E8F5E9] text-[#2E7D32] rounded-full flex items-center justify-center mb-4 border border-emerald-100/50">
            <FileText size={32} />
          </div>
          <p className="font-bold text-slate-800 text-base leading-tight">Chưa có hóa đơn nào 🌿</p>
          <p className="text-xs text-slate-400 font-semibold mt-1.5 max-w-xs text-center leading-relaxed">Hãy bấm nút "Tạo hàng loạt" ở góc trên để khởi tạo hóa đơn hàng tháng cho các phòng đang thuê.</p>
        </div>
      ) : (
        <div className="space-y-8">
          {groupedInvoices.map((group) => (
            <div key={`${group.year}-${group.month}`} className="space-y-3">
              <h2 className="text-base font-extrabold text-[#2E7D32] bg-[#E8F5E9]/50 border border-emerald-100/30 px-4 py-2 rounded-xl inline-block">
                🌿 Tháng {group.month}/{group.year}
              </h2>
              <div className="bg-white rounded-[24px] border border-slate-100 shadow-[0_8px_30px_rgba(0,0,0,0.01)] overflow-x-auto overflow-hidden">
                <table className="w-full min-w-full text-sm">
                  <thead className="bg-[#FCFAF6] border-b border-slate-100">
                    <tr>
                      <th className="text-left px-2.5 py-3 sm:px-4 sm:py-4 font-bold text-slate-500 uppercase tracking-wider text-[11px] sm:text-xs">Phòng</th>
                      <th className="text-left px-2.5 py-3 sm:px-4 sm:py-4 font-bold text-slate-500 uppercase tracking-wider text-[11px] sm:text-xs hidden sm:table-cell">Khách thuê</th>
                      <th className="text-left px-2.5 py-3 sm:px-4 sm:py-4 font-bold text-slate-500 uppercase tracking-wider text-[11px] sm:text-xs">Tổng tiền</th>
                      <th className="text-left px-2.5 py-3 sm:px-4 sm:py-4 font-bold text-slate-500 uppercase tracking-wider text-[11px] sm:text-xs">Trạng thái</th>
                      <th className="text-left px-2.5 py-3 sm:px-4 sm:py-4 font-bold text-slate-500 uppercase tracking-wider text-[11px] sm:text-xs">Hành động</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100/80">
                    {group.invoices.map((inv) => (
                      <tr key={inv.id} data-testid={`invoice-row-${inv.month}-${inv.year}-${inv.room.name.replace(/\s+/g, '-')}`} className="hover:bg-emerald-50/10 transition-colors">
                        <td className="px-2.5 py-3 sm:px-4 sm:py-4 font-semibold text-slate-700">
                          <div>{inv.room.name}</div>
                          <div className="text-[10px] text-slate-400 sm:hidden mt-0.5">{inv.tenant.name}</div>
                        </td>
                        <td className="px-2.5 py-3 sm:px-4 sm:py-4 font-medium text-slate-500 hidden sm:table-cell">{inv.tenant.name}</td>
                        <td className="px-2.5 py-3 sm:px-4 sm:py-4">
                          <div className="font-extrabold text-[#2E7D32]">{formatCurrency(inv.totalAmount)}</div>
                          {inv.otherNote && (
                            <div className="mt-1">
                              {inv.otherNote.includes('Nợ cũ') ? (
                                <span className="inline-block text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200/70 px-1.5 py-0.5 rounded">
                                  {inv.otherNote}
                                </span>
                              ) : inv.otherNote.includes('tiền thừa') || inv.otherNote.includes('Trừ tiền thừa') ? (
                                <span className="inline-block text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-200/70 px-1.5 py-0.5 rounded">
                                  {inv.otherNote}
                                </span>
                              ) : (
                                <span className="inline-block text-[10px] font-medium text-slate-500 bg-slate-50 border border-slate-200/70 px-1.5 py-0.5 rounded truncate max-w-[160px]" title={inv.otherNote}>
                                  {inv.otherNote}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-2.5 py-3 sm:px-4 sm:py-4">
                          {inv.paid ? (
                            inv.paidAmount && inv.paidAmount > inv.totalAmount ? (
                              <div className="space-y-0.5">
                                <span className="inline-block text-[9px] px-2 py-0.5 rounded-full font-bold border bg-blue-50 text-blue-700 border-blue-200">
                                  Thu thừa
                                </span>
                                <div className="text-[9px] text-slate-500 font-semibold">
                                  Đã thu: {formatCurrency(inv.paidAmount)}
                                </div>
                                <div className="text-[9px] text-blue-600 font-bold">
                                  Thừa: +{formatCurrency(inv.paidAmount - inv.totalAmount)}
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-0.5">
                                <span className="inline-block text-[9px] px-2 py-0.5 rounded-full font-bold border bg-emerald-50 text-emerald-700 border-emerald-100">
                                  Đã thu đủ
                                </span>
                                {inv.paidAmount > 0 && (
                                  <div className="text-[9px] text-slate-400 font-semibold">
                                    Đã thu: {formatCurrency(inv.paidAmount)}
                                  </div>
                                )}
                              </div>
                            )
                          ) : inv.paidAmount > 0 ? (
                            <div className="space-y-0.5">
                              <span className="inline-block text-[9px] px-2 py-0.5 rounded-full font-bold border bg-amber-50 text-amber-700 border-amber-200">
                                Thu một phần
                              </span>
                              <div className="text-[9px] text-slate-400 font-semibold">
                                Đã thu: {formatCurrency(inv.paidAmount)}
                              </div>
                              <div className="text-[9px] text-rose-600 font-bold">
                                Còn thiếu: {formatCurrency(inv.totalAmount - inv.paidAmount)}
                              </div>
                            </div>
                          ) : (
                            <span className="inline-block text-[9px] px-2 py-0.5 rounded-full font-bold border bg-rose-50 text-rose-700 border-rose-100">
                              Chưa thu
                            </span>
                          )}
                        </td>
                        <td className="px-2.5 py-3 sm:px-4 sm:py-4">
                          <div className="flex gap-1">
                            <Link to={`/invoices/${inv.id}`} data-testid={`invoice-view-detail-${inv.id}`} className="flex items-center gap-1 px-2 py-1.5 sm:px-2.5 sm:py-1.5 border border-slate-100 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 hover:text-slate-800 active:scale-[0.98] transition-all duration-200">
                              <Eye size={13} /> <span className="hidden sm:inline">Xem</span>
                            </Link>
                            <button onClick={() => { if (confirm('Xóa hóa đơn này?')) deleteInv(inv.id); }}
                              className="px-2 py-1.5 sm:px-2.5 sm:py-1.5 border border-red-100 rounded-xl text-xs font-bold text-red-600 hover:bg-rose-50/50 active:scale-[0.98] transition-all duration-200 flex items-center gap-1">
                              <Trash2 size={13} /> <span className="hidden sm:inline">Xóa</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {showBulk && <BulkCreateDialog onClose={() => setShowBulk(false)} />}
    </div>
  );
}
