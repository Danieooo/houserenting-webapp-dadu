import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { invalidateWorkspace } from '../../lib/invalidateWorkspace';
import { createTenantApi, updateTenantApi, getRoomsApi } from '../../services/api';
import { Dialog, FormActions, FormField } from './Kit';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

const PHONE_ALLOWED_PATTERN = /^[+\d\s().-]+$/;

const looksLikePhoneNumber = (value) => {
  const trimmed = value.trim();
  if (trimmed === '') return true;
  if (!PHONE_ALLOWED_PATTERN.test(trimmed)) return false;

  const digitCount = trimmed.replace(/\D/g, '').length;
  return digitCount >= 9 && digitCount <= 15;
};

const schema = z.object({
  name: z.string().min(1, 'Tên không được để trống'),
  phone: z.string().trim().refine(looksLikePhoneNumber, 'Số điện thoại không hợp lệ'),
  zaloContact: z.string().trim().max(120, 'Thông tin Zalo quá dài').optional(),
  idCard: z.string().optional(),
  roomId: z.string().min(1, 'Vui lòng chọn phòng'),
  moveInDate: z.string().min(1, 'Vui lòng chọn ngày vào ở'),
  moveOutDate: z.string().optional(),
  deposit: z.string().optional(),
});

export default function TenantForm({ onClose, initialData, room }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: initialData
      ? {
          name: initialData.name,
          phone: initialData.phone || '',
          zaloContact: initialData.zaloContact || '',
          idCard: initialData.idCard || '',
          roomId: initialData.roomId?.toString(),
          moveInDate: initialData.moveInDate ? initialData.moveInDate.split('T')[0] : '',
          moveOutDate: initialData.moveOutDate ? initialData.moveOutDate.split('T')[0] : '',
          deposit: initialData.deposit?.toString() || '',
        }
      : {
          name: '',
          phone: '',
          zaloContact: '',
          idCard: '',
          roomId: room ? String(room.id) : '',
          moveInDate: '',
          moveOutDate: '',
          deposit: '',
        },
  });

  const qc = useQueryClient();
  const { data: roomsRes } = useQuery({ queryKey: ['rooms'], queryFn: getRoomsApi, enabled: !room });
  const availableRooms = room ? [room] : (roomsRes?.data?.data || []).filter(
    (room) => room.status === 'AVAILABLE' || room.status === 'OCCUPIED' || (initialData && room.id === initialData.roomId)
  );

  const { mutate, isPending } = useMutation({
    mutationFn: (data) => (initialData ? updateTenantApi(initialData.id, data) : createTenantApi(data)),
    onSuccess: async () => {
      toast.success(initialData ? 'Cập nhật khách thuê thành công!' : 'Thêm khách thuê thành công!');
      await invalidateWorkspace(qc);
      onClose();
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Lỗi lưu khách'),
  });

  const contactFields = [
    { label: 'Họ tên *', name: 'name', placeholder: 'Nguyễn Văn A' },
    { label: 'Số điện thoại', name: 'phone', placeholder: '0901234567' },
    {
      label: 'Liên hệ Zalo',
      name: 'zaloContact',
      placeholder: 'Số Zalo, username, link profile hoặc ghi chú',
    },
    { label: 'CCCD/CMND', name: 'idCard', placeholder: '012345678901' },
  ];

  const field = { register, errors, prefix: 'tenant-form' };
  const submit = data => mutate({
    ...data, roomId: Number(data.roomId), deposit: data.deposit ? Number(data.deposit) : 0,
    moveOutDate: data.moveOutDate || null,
  });
  return (
    <Dialog title={room ? `Thêm khách · ${room.name}` : initialData ? 'Cập nhật khách thuê' : 'Thêm khách thuê'} onClose={onClose} busy={isPending}>
      <form onSubmit={handleSubmit(submit)}>
        <div className="desk-form">
          {room?.tenants?.length > 0 && <p className="desk-hint full-row">Ở ghép với {room.tenants.map(t => t.name).join(', ')}. Người đại diện hiện tại không thay đổi.</p>}
          {contactFields.slice(0, 2).map(item => <FormField key={item.name} {...field} {...item} />)}
          <p className="desk-hint full-row">Không có số điện thoại? Hãy lưu tài khoản hoặc ghi chú Zalo ở ô bên dưới để còn tìm đúng khách khi gửi hóa đơn.</p>
          {contactFields.slice(2).map(item => <FormField key={item.name} {...field} {...item} />)}
          <FormField {...field} label="Phòng *" name="roomId" disabled={Boolean(initialData || room)}>
            <option value="">Chọn phòng</option>
            {availableRooms.map(room => <option key={room.id} value={room.id}>
              {room.name} {room.status === 'OCCUPIED' ? '(Đang ở - Ghép phòng)' : '(Trống)'}
            </option>)}
          </FormField>
          <FormField {...field} label="Tiền cọc (đ)" name="deposit" type="number" placeholder="0" />
          <FormField {...field} label="Ngày vào ở *" name="moveInDate" type="date" />
          <FormField {...field} label="Ngày kết thúc" name="moveOutDate" type="date" />
        </div>
        <FormActions onClose={onClose} busy={isPending} testId="tenant-form-submit">
          {isPending ? 'Đang lưu…' : initialData ? 'Cập nhật' : 'Thêm khách'}
        </FormActions>
      </form>
    </Dialog>
  );
}
