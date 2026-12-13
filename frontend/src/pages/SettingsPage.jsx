import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { getSettingsApi, updateSettingsApi, exportInvoicesCsvApi } from '../services/api';
import { ArchivePanel } from '../components/workspace/ArchivePanel';
import { Database, Download, House, QrCode, Save } from 'lucide-react';
import { Heading, Panel } from '../components/workspace/Kit';
import { SkeletonDetail } from '../components/Skeleton';

export default function SettingsPage() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['settings'], queryFn: getSettingsApi });
  const settings = data?.data?.data;
  const [form, setForm] = useState(null);
  const [exportYear, setExportYear] = useState(new Date().getFullYear());

  if (settings && !form) {
    setForm({
      shopName: settings.shopName,
      address: settings.address,
      phone: settings.phone,
      paymentInfo: settings.paymentInfo || '',
      webhookUrl: settings.webhookUrl || '',
    });
  }

  const { mutate, isPending } = useMutation({
    mutationFn: updateSettingsApi,
    onSuccess: () => {
      toast.success('Đã lưu cài đặt!');
      qc.invalidateQueries({ queryKey: ['settings'] });
      qc.invalidateQueries({ queryKey: ['invoice'] }); // Includes the generated payment QR.
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Lỗi lưu cài đặt'),
  });

  const handleExport = async () => {
    try {
      const res = await exportInvoicesCsvApi(exportYear);
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hoadon-${exportYear}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Đã xuất CSV!');
    } catch { toast.error('Lỗi xuất dữ liệu'); }
  };

  if (isLoading) return <SkeletonDetail />;

  const update = key => event => setForm({ ...form, [key]: event.target.value });
  return (
    <div className="desk">
      <Heading title="Cài đặt" />
      <div className="desk-columns settings-columns">
        <div className="desk-stack">
          <Panel title="Thông tin nhà trọ" icon={House}>
            <div className="settings-fields">
              {[
                ['Tên nhà trọ', 'shopName', 'Nhà trọ Hoa Hồng'],
                ['Số điện thoại', 'phone', '0901234567'],
                ['Địa chỉ', 'address', '123 Đường ABC, Quận 1, TP.HCM'],
              ].map(([label, key, placeholder]) => (
                <label key={key} className={`desk-field ${key === 'address' ? 'full-row' : ''}`}>{label}
                  <input value={form?.[key] || ''} onChange={update(key)} placeholder={placeholder} data-testid={`settings-${key}`} />
                </label>
              ))}
            </div>
          </Panel>
          <Panel title="Thanh toán và thông báo" icon={QrCode} tone="pink">
            <label className="desk-field">Thông tin thanh toán / QR code
              <textarea value={form?.paymentInfo || ''} onChange={update('paymentInfo')} placeholder="Tên ngân hàng, số tài khoản và tên người nhận" rows={3} data-testid="settings-paymentInfo" />
            </label>
            <p className="desk-note">Thông tin này xuất hiện trên hóa đơn và được dùng để tạo mã QR.</p>
            <label className="desk-field">Webhook URL (Thông báo hóa đơn)
              <input value={form?.webhookUrl || ''} onChange={update('webhookUrl')} placeholder="https://discord.com/api/webhooks/…" data-testid="settings-webhookUrl" />
            </label>
            <p className="desk-note">Địa chỉ nhận thông báo trên Discord, n8n hoặc Make.</p>
            <button className="dadu-pill dark" onClick={() => mutate(form)} disabled={isPending} data-testid="settings-save-btn">
              <Save size={16} />{isPending ? 'Đang lưu…' : 'Lưu thay đổi'}
            </button>
          </Panel>
        </div>
        <div className="desk-stack">
          <Panel title="Xuất dữ liệu" icon={Download} tone="gold" className="sand-panel">
            <p>Tải toàn bộ hóa đơn của năm đã chọn dưới dạng tệp CSV để lưu trữ hoặc phân tích.</p>
            <label className="desk-field">Năm xuất hóa đơn
              <input type="number" value={exportYear} onChange={e => setExportYear(Number(e.target.value))} />
            </label>
            <button className="dadu-pill" onClick={handleExport}><Download size={16} />Xuất CSV năm {exportYear}</button>
          </Panel>
          <ArchivePanel />
          <Panel title="Thông tin ứng dụng" icon={Database} tone="sage">
            <p>Kho lưu trữ cho phép khôi phục các mục đã ẩn. Tệp CSV không thay thế bản sao lưu cơ sở dữ liệu.</p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
