import MoveBackButton from '../components/workspace/MoveBackButton';
import { invalidateWorkspace } from '../lib/invalidateWorkspace';
import { SkeletonDetail } from '../components/Skeleton';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, useRef } from 'react';
import { toast } from 'sonner';
import { getTenantApi, uploadTenantFileApi, deleteTenantFileApi, deleteTenantApi, moveOutTenantApi } from '../services/api';
import { formatDate, formatCurrency } from '../lib/utils';
import { ArrowUpRight, Files, Archive, Upload, User, UserX } from 'lucide-react';
import { DetailList, Heading, InvoiceHistory, Panel } from '../components/workspace/Kit';

export default function TenantDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [label, setLabel] = useState('');
  const fileRef = useRef();

  const { data, isLoading } = useQuery({ queryKey: ['tenant', id], queryFn: () => getTenantApi(id) });
  const tenant = data?.data?.data;

  const { mutate: moveOutTenant, isPending: movingOut } = useMutation({
    mutationFn: () => moveOutTenantApi(id),
    onSuccess: () => {
      toast.success('Khách đã được chuyển sang phần đã rời đi');
      invalidateWorkspace(qc);
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Lỗi chuyển khách ra'),
  });

  const { mutate: deleteTenant, isPending: deletingTenant } = useMutation({
    mutationFn: () => deleteTenantApi(id),
    onSuccess: () => {
      toast.success('Đã lưu trữ khách thuê');
      qc.removeQueries({ queryKey: ['tenant', id] });
      navigate('/tenants', { replace: true });
      invalidateWorkspace(qc);
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Lỗi lưu trữ khách'),
  });

  const { mutate: uploadFile, isPending: uploading } = useMutation({
    mutationFn: ({ formData }) => uploadTenantFileApi(id, formData),
    onSuccess: () => { toast.success('Upload thành công!'); invalidateWorkspace(qc); setLabel(''); },
    onError: (e) => toast.error(e.response?.data?.message || 'Lỗi upload'),
  });

  const { mutate: deleteFile } = useMutation({
    mutationFn: (fileId) => deleteTenantFileApi(id, fileId),
    onSuccess: () => { toast.success('Đã lưu trữ tệp'); invalidateWorkspace(qc); },
    onError: (e) => toast.error(e.response?.data?.message || 'Không thể lưu trữ file'),
  });

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('label', label || file.name);
    uploadFile({ formData });
    fileRef.current.value = '';
  };

  const handleMoveOut = () => {
    if (!tenant?.room?.name) return;
    if (confirm(`Xác nhận chuyển ${tenant.name} rời khỏi phòng ${tenant.room.name}?`)) {
      moveOutTenant(tenant.id);
    }
  };

  if (isLoading) return <SkeletonDetail />;
  if (!tenant) return <p>Không tìm thấy khách thuê.</p>;

  return (
    <div className="desk">
      <Heading title={tenant.name} back="/tenants">
        {tenant.room && <>
          {!tenant.active && <MoveBackButton tenant={tenant} disabled={deletingTenant} />}
          {tenant.active && <button className="dadu-pill" onClick={handleMoveOut} disabled={movingOut || deletingTenant}>
            <UserX size={16} />{movingOut ? 'Đang chuyển…' : 'Chuyển ra'}
          </button>}
          <button className="dadu-pill remove" onClick={() => { if (confirm(`Lưu trữ ${tenant.name}? Hồ sơ sẽ ẩn khỏi danh sách. Hóa đơn và tài liệu vẫn được giữ.`)) deleteTenant(); }} disabled={movingOut || deletingTenant}>
            <Archive size={16} />{deletingTenant ? 'Đang lưu…' : 'Lưu trữ'}
          </button>
        </>}
      </Heading>
      <div className="desk-columns">
        <Panel title="Thông tin cá nhân" icon={User} tone="pink">
          <DetailList items={[
            ['Trạng thái', <span className={`tag ${tenant.active ? 'sage' : ''}`}>{tenant.active ? 'Đang thuê' : 'Đã rời đi'}</span>],
            ['Phòng', tenant.room ? <Link to={`/rooms/${tenant.room.id}`}>{tenant.room.name} <ArrowUpRight size={15} className="inline" /></Link> : '–'],
            ['Số điện thoại', tenant.phone || 'Chưa cập nhật'],
            ['Liên hệ Zalo', tenant.zaloContact || 'Chưa cập nhật'],
            ['CCCD/CMND', tenant.idCard || 'Chưa cập nhật'],
            ['Ngày vào ở', formatDate(tenant.moveInDate)],
            ['Ngày kết thúc', tenant.moveOutDate ? formatDate(tenant.moveOutDate) : 'Chưa xác định'],
            ['Tiền cọc', formatCurrency(tenant.deposit)],
          ]} />
        </Panel>
        <Panel title="Tài liệu đính kèm" icon={Files}>
          <label className="desk-field">Nhãn tài liệu
            <input value={label} onChange={e => setLabel(e.target.value)} placeholder="Ví dụ: CCCD mặt trước" />
          </label>
          <input ref={fileRef} type="file" hidden accept="image/*,application/pdf" onChange={handleFileSelect} />
          <button className="desk-upload" onClick={() => fileRef.current.click()} disabled={uploading}>
            <span className="bubble sage"><Upload size={19} /></span>
            {uploading ? 'Đang tải lên…' : 'Chọn tệp từ thiết bị'}<small>Hình ảnh hoặc PDF, tối đa 5 MB</small>
          </button>
          {!tenant.files?.length && <p className="desk-note">Chưa có tài liệu đính kèm</p>}
          {tenant.files?.map(f => (
            <div key={f.id} className="desk-contact">
              <a href={f.url} target="_blank" rel="noopener noreferrer">{f.label} <ArrowUpRight size={15} className="inline" /></a>
              <button className="round-action remove" title="Lưu trữ tệp" onClick={() => { if (confirm(`Lưu trữ ${f.label}?`)) deleteFile(f.id); }}><Archive size={16} /></button>
            </div>
          ))}
        </Panel>
      </div>
      <InvoiceHistory invoices={tenant.invoices} />
    </div>
  );
}
