import MoveBackButton from '../components/workspace/MoveBackButton';
import { SkeletonTable } from "../components/Skeleton";
import { invalidateWorkspace } from '../lib/invalidateWorkspace';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  getTenantsApi,
  deleteTenantApi,
  moveOutTenantApi,
  setTenantRepresentativeApi,
} from '../services/api';
import { formatDate, formatCurrency } from '../lib/utils';
import { ArrowUpRight, Edit2, Plus, Archive, Users, UserX } from 'lucide-react';
import { Empty, Heading, Representative, SearchBox } from '../components/workspace/Kit';
import TenantForm from '../components/workspace/TenantForm';

export default function TenantsPage() {
  const [editingTenant, setEditingTenant] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState('true');
  const { data, isLoading } = useQuery({
    queryKey: ['tenants', filter],
    queryFn: () => getTenantsApi({ active: filter }),
  });
  const qc = useQueryClient();
  const { mutate: moveOut } = useMutation({
    mutationFn: (id) => moveOutTenantApi(id),
    onSuccess: async () => {
      toast.success('Khách đã được chuyển sang phần đã rời đi');
      await invalidateWorkspace(qc);
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Lỗi chuyển khách ra'),
  });
  const { mutate: deleteTenant } = useMutation({
    mutationFn: (id) => deleteTenantApi(id),
    onSuccess: async () => {
      toast.success('Đã lưu trữ khách thuê');
      await invalidateWorkspace(qc);
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Lỗi lưu trữ khách'),
  });
  const tenants = data?.data?.data || [];

  const { mutate: setRepresentative } = useMutation({
    mutationFn: setTenantRepresentativeApi,
    onSuccess: async () => {
      toast.success('Đã cập nhật người đại diện phòng');
      await invalidateWorkspace(qc);
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Lỗi thiết lập người đại diện'),
  });

  const sortedTenants = [...tenants].sort((a, b) => {
    const roomA = a.room?.name || '';
    const roomB = b.room?.name || '';
    return roomA.localeCompare(roomB, undefined, { numeric: true, sensitivity: 'base' });
  });

  const handleEdit = (tenant) => {
    setEditingTenant(tenant);
    setShowForm(true);
  };

  const handleCloseForm = () => {
    setEditingTenant(null);
    setShowForm(false);
  };

  const [query, setQuery] = useState('');
  const matches = sortedTenants.filter(t => [t.name, t.phone, t.zaloContact, t.room?.name]
    .some(value => value?.toLowerCase().includes(query.trim().toLowerCase())));

  return (
    <div className="desk">
      <Heading title="Khách thuê" count={tenants.length}>
        <button className="dadu-pill dark" onClick={() => setShowForm(true)} data-testid="add-tenant-btn"><Plus size={17} />Thêm khách</button>
      </Heading>
      <div className="desk-toolbar">
        <div className="desk-tabs">
          <button aria-pressed={filter === 'true'} onClick={() => setFilter('true')}>Đang thuê</button>
          <button aria-pressed={filter === 'false'} onClick={() => setFilter('false')}>Đã rời đi</button>
        </div>
        <SearchBox value={query} onChange={setQuery} label="Tìm tên, phòng, SĐT, Zalo" />
      </div>
      {isLoading ? <SkeletonTable /> : !matches.length ? (
        <Empty icon={Users} title={query ? 'Không tìm thấy khách phù hợp' : filter === 'true' ? 'Chưa có khách thuê nào' : 'Chưa có khách rời đi'} />
      ) : (
        <section className={filter === 'false' ? 'desk-table departed-list' : 'desk-table'}>
          <div className="directory list-heading"><span>Khách thuê</span><span>Liên hệ</span><span>Ngày vào ở</span><span>Tiền cọc</span><span>Thao tác</span></div>
          {matches.map((tenant, i) => (
            <article key={tenant.id} className="directory" data-testid={`tenant-card-${tenant.id}`}>
              <div className="list-person">
                <span className={`bubble ${['blue','pink','gold','sage'][i % 4]}`}>{tenant.name.trim().split(' ').pop().slice(0, 1)}</span>
                <div>
                  <Link to={`/tenants/${tenant.id}`}><strong>{tenant.name}</strong></Link>
                  {tenant.room && <Link to={`/rooms/${tenant.room.id}`}><small>{tenant.room.name}</small></Link>}
                </div>
                {tenant.active && <Representative tenant={tenant} onSelect={setRepresentative} />}
              </div>
              <div>{tenant.phone || 'Chưa lưu số điện thoại'}<small>Zalo: {tenant.zaloContact || 'Chưa lưu'}</small></div>
              <div><small className="compact-label">Ngày vào ở</small>{formatDate(tenant.moveInDate)}</div>
              <div><small className="compact-label">Tiền cọc</small>{formatCurrency(tenant.deposit)}</div>
              <div className="row-actions">
                {!tenant.active && tenant.room && <MoveBackButton tenant={tenant} onReturned={() => setFilter('true')} />}
                <Link className="round-action" title="Chi tiết" to={`/tenants/${tenant.id}`} data-testid={`tenant-view-detail-${tenant.id}`}><ArrowUpRight size={18} /></Link>
                <button className="round-action" title="Sửa khách thuê" onClick={() => handleEdit(tenant)}><Edit2 size={16} /></button>
                {tenant.active && <button className="round-action" title="Chuyển ra" data-testid={`tenant-checkout-${tenant.id}`} onClick={() => {
                  if (confirm(`Xác nhận chuyển ${tenant.name} rời khỏi phòng ${tenant.room?.name || ''}?`)) moveOut(tenant.id);
                }}><UserX size={17} /></button>}
                <button className="round-action remove" title="Lưu trữ khách" data-testid={`tenant-delete-${tenant.id}`} onClick={() => {
                  if (confirm(`Lưu trữ ${tenant.name}? Hồ sơ sẽ ẩn khỏi danh sách. Hóa đơn và tài liệu vẫn được giữ.`)) deleteTenant(tenant.id);
                }}><Archive size={16} /></button>
              </div>
            </article>
          ))}
        </section>
      )}
      {showForm && <TenantForm initialData={editingTenant} onClose={handleCloseForm} />}
    </div>
  );
}
