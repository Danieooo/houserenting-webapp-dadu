import { invalidateWorkspace } from '../lib/invalidateWorkspace';
import RoomDoor from '../components/workspace/RoomDoor';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { getRoomsApi, createRoomApi, updateRoomApi, deleteRoomApi } from '../services/api';
import { formatCurrency, ROOM_STATUS_LABELS } from '../lib/utils';
import { ArrowUpRight, DoorOpen, Edit2, Plus, Archive, Users } from 'lucide-react';
import { Dialog, Empty, FormActions, FormField, Heading, RoomBadge, SearchBox } from '../components/workspace/Kit';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { SkeletonCard } from '../components/Skeleton';

const schema = z.object({
  name: z.string().min(1, 'Tên phòng không được để trống'),
  floor: z.string().optional(),
  area: z.string().optional(),
  baseRent: z.string().min(1, 'Vui lòng nhập giá thuê'),
  electricPrice: z.string().optional(),
  waterPrice: z.string().optional(),
  garbageFee: z.string().optional(),
});

function RoomForm({ onClose, onSuccess, initialData }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: initialData
      ? {
          name: initialData.name,
          floor: initialData.floor?.toString() || '',
          area: initialData.area?.toString() || '',
          baseRent: initialData.baseRent?.toString(),
          electricPrice: initialData.electricPrice?.toString() || '3500',
          waterPrice: initialData.waterPrice?.toString() || '15000',
          garbageFee: initialData.garbageFee?.toString() || '20000',
        }
      : {
          electricPrice: '3500',
          waterPrice: '15000',
          garbageFee: '20000',
        },
  });

  const qc = useQueryClient();
  const { mutate, isPending } = useMutation({
    mutationFn: (data) => (initialData ? updateRoomApi(initialData.id, data) : createRoomApi(data)),
    onSuccess: async () => {
      toast.success(initialData ? 'Cập nhật phòng thành công!' : 'Thêm phòng thành công!');
      await invalidateWorkspace(qc);
      onSuccess?.();
    },
    onError: (e) => {
      console.error('Mutate room error:', e.response?.data || e);
      toast.error(e.response?.data?.message || 'Lỗi lưu phòng');
    },
  });

  const onSubmit = (data) =>
    mutate({
      name: data.name,
      floor: data.floor ? Number(data.floor) : undefined,
      area: data.area ? Number(data.area) : undefined,
      baseRent: Number(data.baseRent),
      electricPrice: data.electricPrice ? Number(data.electricPrice) : undefined,
      waterPrice: data.waterPrice ? Number(data.waterPrice) : undefined,
      garbageFee: data.garbageFee ? Number(data.garbageFee) : undefined,
    });

  const field = { register, errors, prefix: 'room-form' };
  return (
    <Dialog title={initialData ? 'Cập nhật phòng' : 'Thêm phòng mới'} onClose={onClose} busy={isPending}>
      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="desk-form">
          <FormField {...field} label="Tên phòng *" name="name" placeholder="Phòng 101" />
          <FormField {...field} label="Giá thuê (đ/tháng) *" name="baseRent" placeholder="2500000" type="number" />
          <FormField {...field} label="Tầng" name="floor" placeholder="1" type="number" />
          <FormField {...field} label="Diện tích (m²)" name="area" placeholder="20" type="number" />
          <FormField {...field} label="Giá điện (đ/kWh)" name="electricPrice" type="number" />
          <FormField {...field} label="Giá nước (đ/m³)" name="waterPrice" type="number" />
          <FormField {...field} label="Phí rác (đ/tháng)" name="garbageFee" type="number" />
        </div>
        <FormActions onClose={onClose} busy={isPending} testId="room-form-submit">
          {isPending ? 'Đang lưu…' : initialData ? 'Cập nhật' : 'Thêm phòng'}
        </FormActions>
      </form>
    </Dialog>
  );
}

export default function RoomsPage() {
  const [editingRoom, setEditingRoom] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [deletingRoomId, setDeletingRoomId] = useState(null);
  const { data, isLoading } = useQuery({ queryKey: ['rooms'], queryFn: getRoomsApi });
  const qc = useQueryClient();
  const { mutate: deleteRoom } = useMutation({
    mutationFn: deleteRoomApi,
    onMutate: (roomId) => {
      setDeletingRoomId(roomId);
    },
    onSuccess: async () => {
      toast.success('Đã lưu trữ phòng');
      await invalidateWorkspace(qc);
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Không thể lưu trữ phòng'),
    onSettled: () => {
      setDeletingRoomId(null);
    },
  });
  const rooms = data?.data?.data || [];

  const handleEdit = (room) => {
    setEditingRoom(room);
    setShowForm(true);
  };

  const handleCloseForm = () => {
    setEditingRoom(null);
    setShowForm(false);
  };

  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const matches = rooms.filter(room => (!status || room.status === status) &&
    [room.name, ...(room.tenants || []).map(t => t.name)].some(text => text.toLowerCase().includes(query.trim().toLowerCase())));

  return (
    <div className="desk">
      <Heading title="Phòng trọ" count={rooms.length}>
        <button className="dadu-pill dark" onClick={() => setShowForm(true)} data-testid="add-room-btn"><Plus size={17} />Thêm phòng</button>
      </Heading>
      <div className="desk-toolbar">
        <div className="desk-tabs">
          {Object.entries({ '': 'Tất cả', ...ROOM_STATUS_LABELS }).map(([key, text]) => (
            <button key={key} aria-pressed={status === key} onClick={() => setStatus(key)}>{text}</button>
          ))}
        </div>
        <SearchBox value={query} onChange={setQuery} label="Tìm phòng, khách thuê" />
      </div>
      {isLoading ? <div className="room-grid">{Array.from({ length: 6 }, (_, i) => <SkeletonCard key={i} />)}</div>
        : !matches.length ? <Empty icon={DoorOpen} title={rooms.length ? 'Không tìm thấy phòng phù hợp' : 'Chưa có phòng trọ nào'}>
          {rooms.length ? 'Thử đổi trạng thái hoặc từ khóa.' : 'Chọn “Thêm phòng” để tạo phòng đầu tiên.'}
        </Empty> : (
          <div className="room-grid">
            {matches.map(room => {
              const isDeleting = deletingRoomId === room.id;
              return (
                <article key={room.id} data-testid={`room-card-${room.name.replace(/\s+/g, '-')}`} className="room-card">
                  <div className="room-top">
                    <div>
                      <RoomBadge status={room.status} />
                      <h2>{room.name}</h2>
                      <p>{[room.floor != null && `Tầng ${room.floor}`, room.area && `${room.area} m²`].filter(Boolean).join(' · ')}</p>
                    </div>
                    <RoomDoor status={room.status} />
                  </div>
                  <p className="room-rent"><strong>{formatCurrency(room.baseRent)}</strong> / tháng</p>
                  <p className="room-people"><Users size={16} />{room.tenants?.map(t => t.name).join(', ') || 'Chưa có khách thuê'}</p>
                  <footer className="row-actions">
                    <Link className="dadu-pill" to={`/rooms/${room.id}`} data-testid={`room-view-detail-${room.id}`}>Chi tiết <ArrowUpRight size={16} /></Link>
                    <button className="round-action" onClick={() => handleEdit(room)} disabled={isDeleting} title="Sửa phòng"><Edit2 size={16} /></button>
                    <button className="round-action remove" onClick={() => {
                      if (!isDeleting && confirm(`Lưu trữ ${room.name}? Lịch sử vẫn được giữ. Bạn có thể khôi phục trong Cài đặt.`)) deleteRoom(room.id);
                    }} disabled={isDeleting} title="Lưu trữ phòng"><Archive size={16} /></button>
                  </footer>
                </article>
              );
            })}
          </div>
        )}
      {showForm && <RoomForm initialData={editingRoom} onClose={handleCloseForm} onSuccess={handleCloseForm} />}
    </div>
  );
}
