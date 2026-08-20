import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  getInvoiceApi,
  updateInvoiceApi,
  markInvoicePaidApi,
  getInvoicePdfApi,
  getSettingsApi,
  notifyInvoiceApi,
} from '../services/api';
import { formatCurrency, formatDate } from '../lib/utils';
import {
  ArrowLeft,
  Download,
  CheckCircle2,
  Edit2,
  Save,
  X,
  Send,
  MessageSquare,
  Share2,
  Copy,
  Check,
  Bell,
  Camera,
} from 'lucide-react';
import { SkeletonDetail } from '../components/Skeleton';
import { toBlob } from 'html-to-image';

export default function InvoiceDetailPage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({});
  const [showNotifyModal, setShowNotifyModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showPayModal, setShowPayModal] = useState(false);
  const [payAmountInput, setPayAmountInput] = useState('');

  const { data: settingsData } = useQuery({
    queryKey: ['settings'],
    queryFn: getSettingsApi,
  });
  const settings = settingsData?.data?.data;

  const { mutate: triggerWebhook, isPending: notifying } = useMutation({
    mutationFn: () => notifyInvoiceApi(id),
    onSuccess: () => toast.success('Đã gửi thông báo qua Webhook!'),
    onError: (e) => toast.error(e.response?.data?.message || 'Lỗi gửi webhook'),
  });

  const { data, isLoading } = useQuery({
    queryKey: ['invoice', id],
    queryFn: () => getInvoiceApi(id),
    onSuccess: (res) => {
      const inv = res.data.data;
      setForm({
        electricityNow: inv.electricityNow,
        waterNow: inv.waterNow,
        otherFees: inv.otherFees,
        otherNote: inv.otherNote || '',
        note: inv.note || '',
      });
    },
  });

  const invoice = data?.data?.data;
  const tenantPhone = invoice?.tenant?.phone?.trim() || '';
  const tenantZaloContact = invoice?.tenant?.zaloContact?.trim() || '';
  const hasTenantPhone = Boolean(tenantPhone);
  const hasTenantZaloContact = Boolean(tenantZaloContact);
  const disableZaloAction = !hasTenantPhone && !hasTenantZaloContact;

  const buildMessageText = () => {
    if (!invoice) return '';
    const elecUsed = invoice.electricityNow - invoice.electricityPrev;
    const waterUsed = invoice.waterNow - invoice.waterPrev;
    const shopName = settings?.shopName || 'Nhà trọ';
    const paymentInfo = settings?.paymentInfo || 'Thông tin ngân hàng cấu hình trong Cài đặt';

    return `🔔 *THÔNG BÁO TIỀN PHÒNG - ${invoice.room?.name?.toUpperCase()}* 🔔

Kính gửi *${invoice.tenant?.name}*,
Nhà trọ *${shopName}* thông báo tiền phòng tháng ${invoice.month}/${invoice.year} như sau:

- *Tiền phòng:* ${formatCurrency(invoice.baseRent)}
- *Tiền điện:* ${elecUsed} kWh (${invoice.electricityPrev} → ${invoice.electricityNow}) × ${formatCurrency(invoice.electricityPrice)} = ${formatCurrency(elecUsed * invoice.electricityPrice)}
- *Tiền nước:* ${waterUsed} m³ (${invoice.waterPrev} → ${invoice.waterNow}) × ${formatCurrency(invoice.waterPrice)} = ${formatCurrency(waterUsed * invoice.waterPrice)}
- *Phí vệ sinh/rác:* ${formatCurrency(invoice.garbageFee)}
${invoice.otherFees > 0 ? `- *Phí khác (${invoice.otherNote || 'Không có'}):* ${formatCurrency(invoice.otherFees)}\n` : ''}----------------------------------
💰 *TỔNG CỘNG:* *${formatCurrency(invoice.totalAmount)}*

*Quý khách vui lòng thanh toán bằng cách quét mã QR trên file PDF đính kèm hoặc chuyển khoản theo thông tin:*
🏦 ${paymentInfo}`;
  };

  const markCopied = () => {
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(buildMessageText());
      markCopied();
      toast.success('Đã sao chép nội dung tin nhắn!');
    } catch {
      toast.error('Lỗi sao chép');
    }
  };

  const handleSendZalo = async () => {
    try {
      await navigator.clipboard.writeText(buildMessageText());
      markCopied();

      if (hasTenantPhone) {
        toast.success('Đã sao chép nội dung, đang mở chat Zalo...');
        window.open(`https://zalo.me/${tenantPhone}`, '_blank');
        return;
      }

      if (hasTenantZaloContact) {
        toast.success('Đã sao chép nội dung. Hãy dùng thông tin Liên hệ Zalo để mở đúng cuộc trò chuyện.');
        return;
      }

      toast.success('Đã sao chép nội dung tin nhắn.');
    } catch {
      toast.error('Lỗi sao chép');
    }
  };

  const handleSendSMS = () => {
    if (!hasTenantPhone) {
      toast.error('Khách thuê chưa có số điện thoại để mở SMS.');
      return;
    }

    const text = buildMessageText().replace(/\*/g, '');
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const smsUrl = `sms:${tenantPhone}${isIOS ? '&' : '?'}body=${encodeURIComponent(text)}`;
    window.open(smsUrl, '_blank');
  };

  const handleWebShare = async () => {
    const text = buildMessageText();
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Hóa đơn phòng ${invoice?.room?.name}`,
          text,
        });
        toast.success('Đã chia sẻ thành công!');
      } catch (err) {
        if (err.name !== 'AbortError') {
          toast.error('Lỗi chia sẻ');
        }
      }
    } else {
      handleCopyText();
    }
  };

  const { mutate: updateInv, isPending: updating } = useMutation({
    mutationFn: (payload) => updateInvoiceApi(id, payload),
    onSuccess: () => {
      toast.success('Cập nhật thành công!');
      qc.invalidateQueries({ queryKey: ['invoice', id] });
      qc.invalidateQueries({ queryKey: ['invoices'] });
      setEditing(false);
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Lỗi cập nhật'),
  });

  const { mutate: markPaid, isPending: paying } = useMutation({
    mutationFn: (payload) => markInvoicePaidApi(id, payload),
    onSuccess: () => {
      toast.success('Đã đánh dấu thu tiền!');
      qc.invalidateQueries({ queryKey: ['invoice', id] });
      qc.invalidateQueries({ queryKey: ['invoices'] });
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Lỗi'),
  });

  const downloadPdf = async () => {
    try {
      const res = await getInvoicePdfApi(id);
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hoadon-${invoice?.room?.name}-${invoice?.month}-${invoice?.year}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Lỗi tải PDF');
    }
  };

  const handleCapture = async () => {
    const element = document.getElementById('invoice-card-print');
    if (!element) {
      toast.error('Không tìm thấy vùng hóa đơn để chụp');
      return;
    }
    try {
      const blob = await toBlob(element, { backgroundColor: '#FDFBF7' });
      let copiedToClipboard = false;

      if (navigator.clipboard && navigator.clipboard.write) {
        try {
          await navigator.clipboard.write([
            new ClipboardItem({ [blob.type]: blob })
          ]);
          copiedToClipboard = true;
          toast.success('Đã chụp và sao chép ảnh hóa đơn vào clipboard!');
        } catch (clipErr) {
          console.warn('[Capture] Clipboard write failed, falling back to download:', clipErr);
        }
      }

      if (!copiedToClipboard) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `hoadon-${invoice.room?.name || 'phong'}-${invoice.month}-${invoice.year}.png`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success('Đã tải xuống ảnh hóa đơn (trình duyệt không hỗ trợ copy ảnh)!');
      }
    } catch (err) {
      toast.error('Lỗi khi chụp hóa đơn');
      console.error(err);
    }
  };

  if (isLoading) return <SkeletonDetail />;
  if (!invoice) return <p className="text-muted-foreground">Không tìm thấy hóa đơn.</p>;

  const elecUsed = invoice.electricityNow - invoice.electricityPrev;
  const waterUsed = invoice.waterNow - invoice.waterPrev;

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <Link to="/invoices" className="text-slate-400 hover:text-slate-600 active:scale-[0.98] transition-all duration-200">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Hóa đơn tháng {invoice.month}/{invoice.year}</h1>
            <p className="text-sm text-slate-500 mt-1">{invoice.room?.name} · {invoice.tenant?.name}</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_8px_30px_rgba(0,0,0,0.01)] overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex flex-wrap gap-4 items-center justify-between">
          <div>
            <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">Kỳ tính toán</span>
            <p className="text-sm font-semibold text-slate-600 mt-0.5">{formatDate(invoice.periodStart)} – {formatDate(invoice.periodEnd)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {/* Tạm tắt PDF và Gửi thông báo theo phản hồi UAT */}
            {/*
            <button onClick={downloadPdf} data-testid="invoice-download-pdf-btn" className="flex items-center gap-1.5 px-4 py-2 border border-slate-100 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 active:scale-[0.98] transition-all duration-200">
              <Download size={13} /> PDF
            </button>
            <button onClick={() => setShowNotifyModal(true)} data-testid="invoice-notify-btn" className="flex items-center gap-1.5 px-4 py-2 bg-[#E8F5E9] border border-emerald-100/50 text-[#2E7D32] rounded-xl text-xs font-bold hover:bg-[#E8F5E9]/80 active:scale-[0.98] transition-all duration-200">
              <Bell size={13} /> Gửi thông báo
            </button>
            */}
            <button onClick={handleCapture} className="flex items-center gap-1.5 px-4 py-2 bg-[#E8F5E9] border border-emerald-200/50 text-[#2E7D32] rounded-xl text-xs font-bold hover:bg-emerald-100/50 active:scale-[0.98] transition-all duration-200">
              <Camera size={13} /> Chụp hóa đơn
            </button>
            {!invoice.paid && (
              <button onClick={() => setEditing(!editing)} className="flex items-center gap-1.5 px-4 py-2 border border-slate-100 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 active:scale-[0.98] transition-all duration-200">
                {editing ? <><X size={13} /> Hủy</> : <><Edit2 size={13} /> Sửa</>}
              </button>
            )}
            <button
              onClick={() => {
                setPayAmountInput(String(invoice.paidAmount || invoice.totalAmount));
                setShowPayModal(true);
              }}
              data-testid="invoice-pay-btn"
              disabled={paying}
              className="flex items-center gap-1.5 px-4 py-2 bg-[#E8F5E9] border border-emerald-200/50 text-[#2E7D32] rounded-xl text-xs font-bold hover:bg-emerald-100/50 active:scale-[0.98] transition-all duration-200"
            >
              <CheckCircle2 size={13} /> {invoice.paid || invoice.paidAmount > 0 ? 'Cập nhật thu tiền' : 'Thu tiền'}
            </button>
          </div>
        </div>

        <div id="invoice-card-print" className="p-6 space-y-4 bg-[#FDFBF7]">
          {/* Tùy chỉnh tiêu đề biên nhận hiển thị trong ảnh chụp */}
          <div className="border-b border-dashed border-emerald-100/60 pb-4 space-y-1">
            <div className="flex justify-between items-start">
              <div>
                <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block">Hóa đơn dịch vụ</span>
                <h2 className="text-xl font-black text-slate-800">Phòng {invoice.room?.name}</h2>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block">Tháng năm</span>
                <span className="text-sm font-extrabold text-[#2E7D32]">Tháng {invoice.month}/{invoice.year}</span>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center text-xs font-semibold text-slate-500 pt-1 gap-1">
              <span>Khách thuê: <strong className="text-slate-700">{invoice.tenant?.name}</strong></span>
              <span>Kỳ tính: {formatDate(invoice.periodStart)} – {formatDate(invoice.periodEnd)}</span>
            </div>
          </div>

          {[
            ['Tiền phòng cơ bản', '-', formatCurrency(invoice.baseRent)],
            [`Tiền điện (Chỉ số: ${invoice.electricityPrev} → ${editing ? '?' : invoice.electricityNow})`, `${elecUsed} kWh × ${formatCurrency(invoice.electricityPrice)}`, formatCurrency(elecUsed * invoice.electricityPrice)],
            [`Tiền nước (Chỉ số: ${invoice.waterPrev} → ${editing ? '?' : invoice.waterNow})`, `${waterUsed} m³ × ${formatCurrency(invoice.waterPrice)}`, formatCurrency(waterUsed * invoice.waterPrice)],
            ['Phí rác / vệ sinh', '-', formatCurrency(invoice.garbageFee)],
            [`Phí dịch vụ khác${invoice.otherNote ? ` (${invoice.otherNote})` : ''}`, '-', formatCurrency(invoice.otherFees)],
          ].map(([label, sub, value], index) => (
            <div key={index} className="flex justify-between items-center py-3.5 border-b border-dashed border-emerald-100/50 last:border-0 text-sm">
              <div className="flex flex-col">
                <span className="font-bold text-slate-800">{label}</span>
                {sub && sub !== '-' && <span className="text-[10px] text-slate-400 font-semibold mt-0.5">{sub}</span>}
              </div>
              <span className="font-extrabold text-slate-800">{value}</span>
            </div>
          ))}

          <div className="flex justify-between items-center text-base font-black pt-4 border-t border-slate-100">
            <span className="text-slate-800">TỔNG CỘNG HÓA ĐƠN</span>
            <span className="text-2xl font-black text-[#0052CC]" data-testid="invoice-total-amount">{formatCurrency(invoice.totalAmount)}</span>
          </div>

          <div className="pt-4 space-y-2">
            {invoice.paid ? (
              invoice.paidAmount && invoice.paidAmount > invoice.totalAmount ? (
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 text-xs px-3.5 py-2 rounded-full font-bold border bg-blue-50 text-blue-700 border-blue-200">
                    <CheckCircle2 size={14} className="text-blue-600" /> Đã thu (Thừa +{formatCurrency(invoice.paidAmount - invoice.totalAmount)}) ({formatDate(invoice.paidDate)})
                  </span>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold px-1">
                    <span className="text-slate-500">Đã thu: <strong className="text-slate-700">{formatCurrency(invoice.paidAmount)}</strong></span>
                    <span className="text-blue-600">Khách trả thừa: <strong className="text-blue-700">+{formatCurrency(invoice.paidAmount - invoice.totalAmount)}</strong> (sẽ tự trừ vào tháng sau)</span>
                  </div>
                </div>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs px-3.5 py-2 rounded-full font-bold border bg-emerald-50 text-emerald-700 border-emerald-100">
                  <CheckCircle2 size={14} className="text-emerald-600" /> Đã thu đủ {formatCurrency(invoice.paidAmount || invoice.totalAmount)} ({formatDate(invoice.paidDate)})
                </span>
              )
            ) : invoice.paidAmount > 0 ? (
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 text-xs px-3.5 py-2 rounded-full font-bold border bg-amber-50 text-amber-700 border-amber-200">
                  <CheckCircle2 size={14} className="text-amber-600" /> Thu một phần (Chưa thu đủ)
                </span>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold px-1">
                  <span className="text-slate-500">Đã thu: <strong className="text-slate-700">{formatCurrency(invoice.paidAmount)}</strong> ({formatDate(invoice.paidDate)})</span>
                  <span className="text-rose-600">Còn thiếu: <strong className="text-rose-700">{formatCurrency(invoice.totalAmount - invoice.paidAmount)}</strong> (sẽ tự cộng vào nợ cũ tháng sau)</span>
                </div>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs px-3.5 py-2 rounded-full font-bold border bg-[#FFF3E0] text-[#E65100] border-orange-200/50">
                ⏳ Chưa thu tiền (Còn thiếu: {formatCurrency(invoice.totalAmount)})
              </span>
            )}
          </div>

          {/* QR Code & Payment Info Section */}
          {invoice.qrCodeDataUrl ? (
            <div className="pt-6 border-t border-dashed border-emerald-100 flex flex-col items-center justify-center space-y-3 bg-[#F5F2EB]/30 rounded-2xl p-4 mt-4">
              <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">Quét mã QR để thanh toán</span>
              <img src={invoice.qrCodeDataUrl} alt="Payment QR Code" className="w-48 h-48 rounded-xl border border-slate-100 shadow-sm" />
              {settings?.paymentInfo && (
                <div className="text-center text-xs text-slate-500 font-medium max-w-md leading-relaxed whitespace-pre-line">
                  {settings.paymentInfo}
                </div>
              )}
            </div>
          ) : (
            <div className="pt-6 border-t border-dashed border-red-100 flex flex-col items-center justify-center space-y-2 bg-red-50/30 rounded-2xl p-4 mt-4 text-center">
              <span className="text-xs text-red-500 font-bold uppercase tracking-wider">⚠️ Chưa cấu hình thanh toán</span>
              <p className="text-xs text-slate-500 max-w-md">Vui lòng truy cập trang Cài đặt và nhập Thông tin thanh toán để hệ thống tự động sinh mã QR chuyển khoản VietQR.</p>
            </div>
          )}
        </div>

        {editing && (
          <div className="p-6 border-t border-slate-100 bg-[#FCFAF6]">
            <h3 className="font-bold text-sm mb-4 text-slate-800">Cập nhật chỉ số</h3>
            <div className="grid grid-cols-2 gap-4">
              {[
                { label: `Chỉ số điện hiện tại (kỳ trước: ${invoice.electricityPrev})`, key: 'electricityNow', type: 'number' },
                { label: `Chỉ số nước hiện tại (kỳ trước: ${invoice.waterPrev})`, key: 'waterNow', type: 'number' },
                { label: 'Phí khác (đ)', key: 'otherFees', type: 'number' },
                { label: 'Ghi chú phí khác', key: 'otherNote', type: 'text' },
              ].map(({ label, key, type }) => (
                <div key={key} className={key === 'otherNote' ? 'col-span-2' : ''}>
                  <label className="block text-xs font-bold mb-1.5 text-slate-400 uppercase tracking-wider">{label}</label>
                  <input
                    type={type}
                    value={form[key] || ''}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                    className="w-full px-3.5 py-2 border border-slate-100 bg-white rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-50 focus:border-[#2E7D32] outline-none transition-all duration-200"
                  />
                </div>
              ))}
            </div>
            <button
              onClick={() => updateInv(form)}
              disabled={updating}
              className="mt-4 flex items-center gap-2 px-5 py-2.5 bg-[#2E7D32] hover:bg-[#2E7D32]/95 hover:shadow-[0_8px_20px_rgba(46,125,50,0.15)] text-white rounded-xl text-xs font-bold hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-200 shadow-md disabled:opacity-60"
            >
              <Save size={14} /> {updating ? 'Đang lưu...' : 'Lưu cập nhật'}
            </button>
          </div>
        )}
      </div>

      {showNotifyModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white/75 border border-white/30 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.05)] max-w-lg w-full overflow-hidden transform transition-all duration-300 animate-in fade-in zoom-in-95 backdrop-blur-md">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-white/50">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <Bell size={18} className="text-[#2E7D32]" />
                Gửi thông báo hóa đơn
              </h3>
              <button onClick={() => setShowNotifyModal(false)} data-testid="close-notify-modal-btn" className="text-slate-400 hover:text-slate-600 transition-colors p-1.5 hover:bg-slate-100 rounded-full">
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Xem trước nội dung thông báo</label>
                <pre className="w-full bg-slate-950 text-slate-100 text-xs p-4 rounded-xl font-mono overflow-y-auto max-h-64 whitespace-pre-wrap leading-relaxed border border-slate-800 shadow-inner">
                  {buildMessageText()}
                </pre>
              </div>

              <div className="bg-[#E8F5E9]/50 border border-emerald-100 text-[#2E7D32] rounded-xl p-3.5 text-xs flex gap-2">
                <span className="font-bold">Lưu ý Zalo:</span>
                <span>Nội dung tin nhắn sẽ được sao chép vào bộ nhớ tạm. Nếu khách thuê có số điện thoại, ứng dụng sẽ mở chat Zalo để bạn dán tin nhắn. Nếu chỉ có Liên hệ Zalo, hệ thống sẽ hiển thị thông tin đó để bạn tự tìm đúng cuộc trò chuyện.</span>
              </div>

              {(hasTenantPhone || hasTenantZaloContact) && (
                <div className="grid gap-2 text-xs">
                  {hasTenantPhone && (
                    <div data-testid="notify-phone" className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-slate-600">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Số điện thoại</span>
                      <span className="mt-1 block font-semibold text-slate-700">{tenantPhone}</span>
                    </div>
                  )}
                  {hasTenantZaloContact && (
                    <div data-testid="notify-zalo-contact" className="rounded-xl border border-emerald-100 bg-[#F6FBF6] px-3.5 py-3 text-[#2E7D32]">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-600/70">Liên hệ Zalo</span>
                      <span className="mt-1 block font-semibold break-all">{tenantZaloContact}</span>
                    </div>
                  )}
                </div>
              )}

              {!hasTenantPhone && (
                <div data-testid="notify-missing-phone-note" className="rounded-xl border border-orange-200/70 bg-[#FFF7ED] px-3.5 py-3 text-xs text-[#B45309]">
                  {hasTenantZaloContact
                    ? 'Chưa lưu số điện thoại của khách thuê, vì vậy hệ thống không thể mở sẵn chat Zalo hoặc SMS. Bạn vẫn có thể sao chép nội dung và tự tìm đúng cuộc trò chuyện bằng thông tin Liên hệ Zalo.'
                    : 'Chưa lưu số điện thoại hoặc thông tin Liên hệ Zalo của khách thuê. Bạn vẫn có thể sao chép nội dung để gửi thủ công qua kênh khác.'}
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-100 bg-white/50 flex flex-wrap gap-2 justify-end">
              <button onClick={handleCopyText} data-testid="notify-copy-btn" className="flex items-center gap-1.5 px-4 py-2 border border-slate-100 bg-white rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 active:scale-[0.98] transition-all duration-200">
                {copied ? <Check size={13} className="text-green-600" /> : <Copy size={13} />}
                {copied ? 'Đã copy!' : 'Copy tin nhắn'}
              </button>

              <button onClick={handleSendSMS} data-testid="notify-sms-btn" disabled={!hasTenantPhone} className="flex items-center gap-1.5 px-4 py-2 border border-slate-100 bg-white rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 active:scale-[0.98] transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white">
                <MessageSquare size={13} className="text-slate-500" />
                Gửi SMS
              </button>

              <button onClick={handleSendZalo} data-testid="notify-zalo-btn" disabled={disableZaloAction} className="flex items-center gap-1.5 px-4 py-2 border border-emerald-200/50 rounded-xl text-xs font-bold bg-[#E8F5E9] hover:bg-[#E8F5E9]/80 text-[#2E7D32] transition-all duration-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-[#E8F5E9]">
                <Send size={13} />
                {hasTenantPhone ? 'Mở chat Zalo' : 'Sao chép cho Zalo'}
              </button>

              <button onClick={handleWebShare} className="flex items-center gap-1.5 px-4 py-2 border border-orange-200/50 rounded-xl text-xs font-bold bg-[#FFF3E0] hover:bg-[#FFE0B2] text-[#E65100] transition-all duration-200 active:scale-[0.98]">
                <Share2 size={13} />
                Chia sẻ nhanh
              </button>

              {settings?.webhookUrl && (
                <button onClick={() => triggerWebhook()} disabled={notifying} className="flex items-center gap-1.5 px-4 py-2 bg-[#0052CC] hover:bg-[#0052CC]/90 text-white rounded-xl text-xs font-bold hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-200 shadow-[0_4px_12px_rgba(0,82,204,0.15)] disabled:opacity-60">
                  <Bell size={13} className={notifying ? 'animate-pulse' : ''} />
                  {notifying ? 'Đang gửi Webhook...' : 'Đẩy Webhook'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {showPayModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-100 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.05)] max-w-md w-full overflow-hidden transform transition-all duration-300 animate-in fade-in zoom-in-95 backdrop-blur-md">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-white/50">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <CheckCircle2 size={18} className="text-[#2E7D32]" />
                Thu tiền hóa đơn
              </h3>
              <button onClick={() => setShowPayModal(false)} className="text-slate-400 hover:text-slate-600 transition-colors p-1.5 hover:bg-slate-100 rounded-full">
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex justify-between items-start">
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Tổng cộng hóa đơn</span>
                  <span className="text-2xl font-black text-slate-800">{formatCurrency(invoice.totalAmount)}</span>
                </div>
                {invoice.paidAmount > 0 && (
                  <div className="text-right">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Đã trả trước đó</span>
                    <span className="text-sm font-extrabold text-[#2E7D32]">{formatCurrency(invoice.paidAmount)}</span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5 text-slate-500 uppercase tracking-wider">Tổng số tiền khách trả (đ)</label>
                <input
                  type="number"
                  value={payAmountInput}
                  onChange={(e) => setPayAmountInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-100 bg-white rounded-xl text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-50 focus:border-[#2E7D32] outline-none transition-all duration-200"
                />
              </div>

              {Number(payAmountInput || 0) < invoice.totalAmount ? (
                <div className="bg-[#FFF3E0] border border-orange-200/50 text-[#E65100] rounded-xl p-3.5 text-xs space-y-1.5">
                  <span className="font-bold block">⚠️ Khách trả thiếu: {formatCurrency(invoice.totalAmount - Number(payAmountInput || 0))}</span>
                  <p>Số tiền còn thiếu này sẽ được tự động ghi nhận làm **Nợ cũ** cộng vào hóa đơn của tháng tiếp theo khi bạn khởi tạo hóa đơn mới cho phòng này.</p>
                </div>
              ) : Number(payAmountInput || 0) > invoice.totalAmount ? (
                <div className="bg-blue-50 border border-blue-100 text-blue-700 rounded-xl p-3.5 text-xs space-y-1.5">
                  <span className="font-bold block">✨ Khách trả thừa: +{formatCurrency(Number(payAmountInput || 0) - invoice.totalAmount)}</span>
                  <p>Số tiền thừa này sẽ được tự động ghi nhận và **trừ trực tiếp** vào hóa đơn của tháng tiếp theo khi bạn khởi tạo hóa đơn mới cho phòng này.</p>
                </div>
              ) : (
                <div className="bg-[#E8F5E9]/50 border border-emerald-100 text-[#2E7D32] rounded-xl p-3.5 text-xs">
                  <span className="font-bold block">✅ Thanh toán đầy đủ</span>
                  <p>Hóa đơn sẽ được đánh dấu là đã hoàn thành thanh toán.</p>
                </div>
              )}

              {(invoice.paidAmount > 0 || invoice.paid) && (
                <button
                  type="button"
                  onClick={() => {
                    if (confirm('Xác nhận hủy thanh toán của hóa đơn này? (Số tiền đã thu sẽ trả về 0 và hóa đơn chuyển về Chưa thanh toán)')) {
                      markPaid({ paidAmount: 0 });
                      setShowPayModal(false);
                    }
                  }}
                  className="w-full py-2 bg-rose-50 hover:bg-rose-100 border border-rose-100 text-rose-700 rounded-xl text-xs font-bold active:scale-[0.98] transition-all duration-200 mt-2"
                >
                  Reset thanh toán (Hủy tất cả tiền đã thu)
                </button>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-100 bg-white/50 flex gap-3">
              <button onClick={() => setShowPayModal(false)} className="flex-1 px-4 py-2.5 bg-white border border-slate-100 rounded-xl text-sm font-bold text-slate-500 hover:bg-slate-50 active:scale-[0.98] transition-all">Hủy</button>
              <button
                onClick={() => {
                  markPaid({ paidAmount: Number(payAmountInput || 0) });
                  setShowPayModal(false);
                }}
                disabled={paying || payAmountInput === ''}
                className="flex-1 px-4 py-2.5 bg-[#2E7D32] hover:bg-[#2E7D32]/95 hover:shadow-[0_8px_20px_rgba(46,125,50,0.15)] text-white rounded-xl text-sm font-bold active:scale-[0.98] transition-all duration-200 shadow-md disabled:opacity-60"
              >
                Xác nhận thu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

