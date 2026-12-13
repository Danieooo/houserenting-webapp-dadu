import { useState } from 'react';
import TenantForm from '../components/workspace/TenantForm';
import { invalidateWorkspace } from '../lib/invalidateWorkspace';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getRoomApi, setTenantRepresentativeApi } from '../services/api';
import { formatCurrency } from '../lib/utils';
import { DoorOpen, Users } from 'lucide-react';
import { DetailList, Heading, InvoiceHistory, Panel, Representative, RoomBadge } from '../components/workspace/Kit';
import { toast } from 'sonner';

import { SkeletonDetail } from '../components/Skeleton';

export default function RoomDetailPage() {
  const { id } = useParams();
  const [adding, setAdding] = useState(false);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['room', id], queryFn: () => getRoomApi(id) });
  const room = data?.data?.data;

  const { mutate: setRepresentative } = useMutation({
    mutationFn: setTenantRepresentativeApi,
    onSuccess: async () => {
      toast.success('Đã cập nhật người đại diện phòng');
      await invalidateWorkspace(qc);
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Lỗi thiết lập người đại diện'),
  });

  if (isLoading) return <SkeletonDetail />;
  if (!room) return <p className="text-muted-foreground">Không tìm thấy phòng.</p>;

  return (
    <div className="desk">
      <Heading title={room.name} back="/rooms"><RoomBadge status={room.status} /></Heading>
      <div className="desk-columns">
        <Panel title="Thông tin phòng" icon={DoorOpen}>
          <DetailList items={[
            ['Tầng', room.floor ?? '–'], ['Diện tích', room.area ? `${room.area} m²` : '–'],
            ['Giá thuê', formatCurrency(room.baseRent) + '/tháng'],
            ['Giá điện', formatCurrency(room.electricPrice) + '/kWh'],
            ['Giá nước', formatCurrency(room.waterPrice) + '/m³'],
            ['Phí rác', formatCurrency(room.garbageFee) + '/tháng'],
          ]} />
        </Panel>
        <Panel title="Khách thuê hiện tại" icon={Users} tone="pink">
          {!room.tenants?.length && <p className="desk-note">Chưa có khách thuê</p>}
          {room.tenants?.map(t => (
            <div className="desk-contact" key={t.id}>
              <Link to={`/tenants/${t.id}`}>
                <strong>{t.name}</strong>
                <small>{t.phone || 'Chưa có số điện thoại'}</small>
                <small>Zalo: {t.zaloContact || 'Chưa có liên hệ Zalo'}</small>
              </Link>
              <Representative tenant={t} onSelect={setRepresentative} />
            </div>
          ))}
          {!!room.tenants?.length && <p className="desk-hint">Chọn ngôi sao để đặt người đại diện phòng.</p>}
          {['AVAILABLE', 'OCCUPIED'].includes(room.status) && <button type="button" className="dadu-pill room-add" onClick={() => setAdding(true)}>
            {room.tenants?.length ? 'Thêm khách ở ghép' : 'Thêm khách vào phòng'}
          </button>}
        </Panel>
      </div>
      {adding && <TenantForm room={room} onClose={() => setAdding(false)} />}
      <InvoiceHistory invoices={room.invoices} />
    </div>
  );
}
