import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { getRoomsApi, createRoomApi, updateRoomApi, deleteRoomApi } from '../services/api';
import { formatCurrency, ROOM_STATUS_LABELS } from '../lib/utils';
import { Plus, Trash2, Eye, Edit2 } from 'lucide-react';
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
      await qc.invalidateQueries({ queryKey: ['rooms'] });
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

  const Field = ({ label, name, placeholder, type = 'text', testId }) => (
    <div>
      <label className="mb-1 block text-xs font-medium text-mutedText">{label}</label>
      <input
        type={type}
        placeholder={placeholder}
        {...register(name)}
        data-testid={testId}
        className="w-full rounded-lg border border-hairline bg-white px-3.5 py-2.5 text-sm font-normal text-ink outline-none transition-all duration-200 focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
      />
      {errors[name] && <p className="mt-1 text-xs text-rose-600">{errors[name].message}</p>}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-xl bg-white shadow-airbnb border border-hairline overflow-hidden">
        <div className="border-b border-hairline p-5">
          <h2 className="text-base font-bold text-ink">{initialData ? 'Cập nhật phòng' : 'Thêm phòng mới'}</h2>
        </div>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 p-5">
          <div className="grid grid-cols-2 gap-3.5">
            <div className="col-span-2">
              <Field label="Tên phòng *" name="name" placeholder="Phòng 101" testId="room-form-name" />
            </div>
            <Field label="Tầng" name="floor" placeholder="1" type="number" testId="room-form-floor" />
            <Field label="Diện tích (m²)" name="area" placeholder="20" type="number" testId="room-form-area" />
            <div className="col-span-2">
              <Field label="Giá thuê (đ/tháng) *" name="baseRent" placeholder="2500000" type="number" testId="room-form-baseRent" />
            </div>
            <Field label="Giá điện (đ/kWh)" name="electricPrice" placeholder="3500" type="number" testId="room-form-electricPrice" />
            <Field label="Giá nước (đ/m³)" name="waterPrice" placeholder="15000" type="number" testId="room-form-waterPrice" />
            <div className="col-span-2">
              <Field label="Phí rác (đ/tháng)" name="garbageFee" placeholder="20000" type="number" testId="room-form-garbageFee" />
            </div>
          </div>
          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="flex-1 rounded-lg border border-hairline px-4 py-2.5 text-xs font-semibold text-ink bg-white hover:bg-surface-soft transition-all disabled:opacity-60"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isPending}
              data-testid="room-form-submit"
              className="flex-1 rounded-lg bg-teal-600 hover:bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-all disabled:opacity-60"
            >
              {isPending ? 'Đang lưu...' : initialData ? 'Cập nhật' : 'Thêm phòng'}
            </button>
          </div>
        </form>
      </div>
    </div>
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
      toast.success('Đã xóa phòng');
      await qc.invalidateQueries({ queryKey: ['rooms'] });
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Không thể xóa phòng'),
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

  const STATUS_BADGES = {
    AVAILABLE: 'rounded-full border border-teal-200/60 bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-700',
    OCCUPIED: 'rounded-full border border-hairline bg-surface-soft px-2.5 py-0.5 text-xs font-semibold text-ink',
    MAINTENANCE: 'rounded-full border border-amber-200/60 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800',
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between border-b border-hairline pb-4">
        <div>
          <h1 className="text-xl font-bold text-ink">Phòng trọ</h1>
          <p className="mt-0.5 text-xs text-mutedText">{rooms.length} phòng trong danh sách</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          data-testid="add-room-btn"
          className="flex items-center gap-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-all duration-200"
        >
          <Plus size={15} /> Thêm phòng
        </button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : rooms.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-hairline bg-white p-8 py-16 text-center shadow-xs">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-teal-50 text-teal-600 border border-teal-100">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-6 w-6 text-teal-600">
              <path d="M12 2C6.5 2 2 6.5 2 12c0 2.8 1.1 5.3 3 7.1V22l3-2.2c1.2.6 2.5 1 4 1 5.5 0 10-4.5 10-10S17.5 2 12 2zm0 18c-4.4 0-8-3.6-8-8s3.6-8 8-8 8 3.6 8 8-3.6 8-8 8z" />
              <path d="M12 6c-3.3 0-6 2.7-6 6h12c0-3.3-2.7-6-6-6z" />
            </svg>
          </div>
          <p className="text-sm font-semibold text-ink">Chưa có phòng trọ nào</p>
          <p className="mt-1 max-w-xs text-xs text-mutedText">
            Bấm nút "Thêm phòng" ở trên để khởi tạo phòng trọ đầu tiên.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((room) => {
            const isDeleting = deletingRoomId === room.id;

            return (
              <div
                key={room.id}
                data-testid={`room-card-${room.name.replace(/\s+/g, '-')}`}
                className="flex flex-col justify-between rounded-xl border border-hairline bg-white p-5 transition-all duration-200 hover:shadow-airbnb-hover group"
              >
                <div>
                  <div className="mb-3 flex items-start justify-between">
                    <div>
                      <h3 className="text-base font-bold text-ink">{room.name}</h3>
                      {room.floor && <p className="mt-0.5 text-xs text-mutedText">Tầng {room.floor} {room.area && `· ${room.area} m²`}</p>}
                    </div>
                    <span className={STATUS_BADGES[room.status] || 'rounded-full bg-surface-soft px-2.5 py-0.5 text-xs font-semibold text-ink'}>
                      {ROOM_STATUS_LABELS[room.status]}
                    </span>
                  </div>
                  <div className="mt-3">
                    <span className="block text-[11px] font-medium text-mutedText">Giá thuê cơ bản</span>
                    <p className="mt-0.5 text-lg font-bold text-teal-600">
                      {formatCurrency(room.baseRent)}
                      <span className="text-xs font-normal text-mutedText"> / tháng</span>
                    </p>
                  </div>
                  {room.tenants && room.tenants.length > 0 && (
                    <div className="mt-3.5 flex items-center gap-2 border-t border-hairline-soft pt-3">
                      <span className="rounded-md bg-surface-soft border border-hairline px-2 py-0.5 text-[11px] font-medium text-ink">Khách</span>
                      <span className="max-w-[180px] truncate text-xs font-normal text-body">
                        {room.tenants.map((tenant) => tenant.name).join(', ')}
                      </span>
                    </div>
                  )}
                </div>
                <div className="mt-5 flex gap-2 pt-2 border-t border-hairline-soft">
                  <Link
                    to={`/rooms/${room.id}`}
                    data-testid={`room-view-detail-${room.id}`}
                    className="flex-1 rounded-lg border border-hairline px-3 py-2 text-center text-xs font-semibold text-ink bg-white hover:bg-surface-soft transition-all duration-200"
                  >
                    <span className="flex items-center justify-center gap-1">
                      <Eye size={13} /> Chi tiết
                    </span>
                  </Link>
                  <button
                    onClick={() => handleEdit(room)}
                    disabled={isDeleting}
                    className="rounded-lg border border-hairline px-3 py-2 text-xs font-medium text-mutedText hover:text-ink bg-white hover:bg-surface-soft transition-all duration-200"
                  >
                    <Edit2 size={13} />
                  </button>
                  <button
                    onClick={() => {
                      if (isDeleting) return;
                      if (confirm(`Xóa ${room.name}?`)) deleteRoom(room.id);
                    }}
                    disabled={isDeleting}
                    className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-medium text-rose-600 bg-white hover:bg-rose-50 transition-all duration-200"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showForm && <RoomForm initialData={editingRoom} onClose={handleCloseForm} onSuccess={handleCloseForm} />}
    </div>
  );
}
