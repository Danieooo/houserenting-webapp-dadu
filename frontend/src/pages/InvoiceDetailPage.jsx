import PaymentDialog from '../components/workspace/PaymentDialog';
import { invalidateWorkspace } from '../lib/invalidateWorkspace';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  getInvoiceApi,
  updateInvoiceApi,
  getInvoicePdfApi,
  getSettingsApi,
  notifyInvoiceApi,
} from '../services/api';
import { formatCurrency, formatDate } from '../lib/utils';
import {
  ArrowRight,
  SlidersHorizontal, History,
  CheckCircle2,
  Edit2,
  X,
  Send,
  MessageSquare,
  Share2,
  Copy,
  Check,
  Bell,
  Camera,
} from 'lucide-react';
import { Dialog, FormActions, Heading, Panel } from '../components/workspace/Kit';
import { SkeletonDetail } from '../components/Skeleton';
import { toBlob } from 'html-to-image';

export default function InvoiceDetailPage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({});
  const [showNotifyModal, setShowNotifyModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [payment, setPayment] = useState(null);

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

- *Tiền phòng:* ${formatCurrency(invoice.proRataRent ?? invoice.baseRent)}
- *Tiền điện:* ${elecUsed} kWh (${invoice.electricityPrev} → ${invoice.electricityNow}) × ${formatCurrency(invoice.electricityPrice)} = ${formatCurrency(elecUsed * invoice.electricityPrice)}
- *Tiền nước:* ${waterUsed} m³ (${invoice.waterPrev} → ${invoice.waterNow}) × ${formatCurrency(invoice.waterPrice)} = ${formatCurrency(waterUsed * invoice.waterPrice)}
- *Phí vệ sinh/rác:* ${formatCurrency(invoice.garbageFee)}
${invoice.otherFees !== 0 ? `- *Phí khác (${invoice.otherNote || 'Không có'}):* ${formatCurrency(invoice.otherFees)}\n` : ''}----------------------------------
💰 *CÒN PHẢI THU:* *${formatCurrency(due)}*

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
      invalidateWorkspace(qc);
      setEditing(false);
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Lỗi cập nhật'),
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

  const due = invoice.dueAmount ?? Math.max(0, invoice.totalAmount - (invoice.paidAmount || 0));
  const closing = invoice.closing ?? invoice.totalAmount - (invoice.paidAmount || 0);
  const openEditor = () => {
    setForm({
      electricityNow: invoice.electricityNow, waterNow: invoice.waterNow,
      otherFees: invoice.otherFees, otherNote: invoice.otherNote || '', note: invoice.note || '',
    });
    setEditing(true);
  };

  return (
    <div className="desk">
      <Heading title={`Hóa đơn tháng ${invoice.month}/${invoice.year}`} back="/invoices" />
      <div className="receipt-layout">
        <section id="invoice-card-print" className="receipt">
          <header>
            <div className="receipt-title">
              <div><p>{settings?.shopName || 'Hóa đơn dịch vụ'}</p><h2>{invoice.room?.name}</h2></div>
              <span className="tag">Tháng {invoice.month}/{invoice.year}</span>
            </div>
            <div>Khách thuê: <strong>{invoice.tenant?.name}</strong></div>
            <div>Kỳ tính: {formatDate(invoice.periodStart)} – {formatDate(invoice.periodEnd)}</div>
          </header>
          <div className="receipt-content">
            {[
              ['Tiền phòng', invoice.daysInPeriod ? `${invoice.daysInPeriod}/${invoice.daysInMonth} ngày` : '', invoice.proRataRent ?? invoice.baseRent],
              ['Tiền điện', `${elecUsed} kWh × ${formatCurrency(invoice.electricityPrice)}`, elecUsed * invoice.electricityPrice, invoice.electricityPrev, invoice.electricityNow],
              ['Tiền nước', `${waterUsed} m³ × ${formatCurrency(invoice.waterPrice)}`, waterUsed * invoice.waterPrice, invoice.waterPrev, invoice.waterNow],
              ['Phí rác / vệ sinh', '', invoice.garbageFee],
              ['Phí dịch vụ khác', invoice.otherNote, invoice.otherFees],
              ...(invoice.carry ? [[invoice.carry > 0 ? 'Nợ kỳ trước' : 'Trả trước còn lại', '', invoice.carry]] : []),
            ].map(([label, sub, value, previous, current]) => (
              <div key={label} className="receipt-line">
                <div>
                  {label} {previous != null && <span className="whitespace-nowrap">({previous} <ArrowRight size={13} className="inline" /> {current})</span>}
                  {sub && <small>{sub}</small>}
                </div>
                <strong>{formatCurrency(value)}</strong>
              </div>
            ))}
            <div className="receipt-line receipt-total">Tổng cộng<strong data-testid="invoice-total-amount">{formatCurrency(invoice.totalAmount)}</strong></div>
            <div className={`balance-box ${invoice.paid ? 'sage' : 'gold'}`}>
              {invoice.paidAmount > 0 && <p>Đã thu trên hóa đơn: {formatCurrency(invoice.paidAmount)}</p>}
              {closing > due && <p>Đã bù từ kỳ sau: {formatCurrency(closing - due)}</p>}
              <strong>{due > 0 ? `Còn thiếu ${formatCurrency(due)}` : 'Đã tất toán'}</strong>
              {closing < 0 && <p>Dư cuối kỳ: {formatCurrency(-closing)} · Tự động trừ vào các kỳ sau.</p>}
            </div>
            {invoice.qrCodeDataUrl && <div className="receipt-qr">
              <img src={invoice.qrCodeDataUrl} alt="Mã QR thanh toán" />
              <div><strong>Quét mã QR để thanh toán</strong><p>{settings?.paymentInfo}</p></div>
            </div>}
          </div>
        </section>
        <div className="desk-stack">
          <Panel title="Thao tác hóa đơn" icon={SlidersHorizontal} tone="pink" className="receipt-tools sand-panel">
            <button className="dadu-pill dark" onClick={() => {
              if (!Array.isArray(invoice.payments)) {
                toast.error('Máy chủ chưa cập nhật sổ thu. Vui lòng kiểm tra phiên bản trước khi thu tiền.');
                return;
              }
              setPayment(invoice);
            }} data-testid="invoice-pay-btn">
              <CheckCircle2 size={17} />{invoice.paid ? 'Thu trước / điều chỉnh' : invoice.paidAmount > 0 ? 'Thu thêm' : 'Thu tiền'}
            </button>
            <button className="dadu-pill" onClick={handleCapture}><Camera size={17} />Chụp hóa đơn</button>
            <button className="dadu-pill" onClick={openEditor}><Edit2 size={16} />Sửa chỉ số</button>
            {/* PDF and notify remain disabled per UAT. */}
          </Panel>
          <Panel title="Lịch sử thu tiền" icon={History} tone="sage">
            <div data-testid="receipt-history">
              {!invoice.payments?.length && <p className="desk-note">Chưa có lần thu trên hóa đơn này.</p>}
              {invoice.payments?.map(p => <div key={p.id} className="receipt-line">
                <div>{p.kind === 'OPENING' ? 'Số thu chuyển đổi' : p.amount < 0 ? 'Điều chỉnh giảm' : 'Thu tiền'}
                  <small>{p.recordedAt ? new Date(p.recordedAt).toLocaleString('vi-VN') : 'Không rõ ngày thu'}</small>
                </div>
                <strong>{formatCurrency(p.amount)}</strong>
              </div>)}
            </div>
            <p className="desk-note">Khoản thu bù nợ cũ trước. Số còn thiếu đã gồm các kỳ trước, không thu lại từng kỳ.</p>
          </Panel>
          {!invoice.paid && !invoice.qrCodeDataUrl && <p className="desk-hint">Chưa có mã QR. Kiểm tra thông tin thanh toán trong <Link to="/settings"><strong>Cài đặt</strong></Link>.</p>}
        </div>
      </div>
      {editing && (
        <Dialog title="Cập nhật chỉ số" busy={updating} onClose={() => setEditing(false)}>
          <form onSubmit={event => { event.preventDefault(); if (!invoice.paid || confirm('Thay đổi hóa đơn đã tất toán và tính lại số dư các kỳ liên quan?')) updateInv(form); }}>
            <div className="desk-form">
              {[
                [`Điện (kỳ trước: ${invoice.electricityPrev})`, 'electricityNow'],
                [`Nước (kỳ trước: ${invoice.waterPrev})`, 'waterNow'],
                ['Phí khác (đ)', 'otherFees'], ['Ghi chú phí khác', 'otherNote'],
              ].map(([label, key]) => (
                <label key={key} className="desk-field">{label}
                  <input type={key === 'otherNote' ? 'text' : 'number'} value={form[key] ?? ''}
                    onChange={e => setForm({ ...form, [key]: e.target.value })} />
                </label>
              ))}
            </div>
            <FormActions onClose={() => setEditing(false)} busy={updating}>{updating ? 'Đang lưu…' : 'Lưu cập nhật'}</FormActions>
          </form>
        </Dialog>
      )}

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

      {payment && <PaymentDialog invoice={payment} onClose={() => setPayment(null)} />}
    </div>
  );
}
