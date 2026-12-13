import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, FormActions } from './Kit';
import { invalidateWorkspace } from '../../lib/invalidateWorkspace';
import { getRoomApi, moveBackTenantApi } from '../../services/api';
import './move-back.css';

function MoveBackDialog({ tenant, close, onReturned }) {
  const qc = useQueryClient();
  const roomId = tenant.room.id;
  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ['room', String(roomId)], queryFn: () => getRoomApi(roomId),
    refetchOnMount: 'always', refetchOnWindowFocus: false, retry: false,
  });
  const room = data?.data?.data;
  const occupants = room?.tenants || [];
  const shared = occupants.length > 0;
  const { mutate, isPending, error } = useMutation({
    mutationFn: ids => moveBackTenantApi(tenant.id, ids),
    onSuccess: async () => {
      close();
      toast.success(`Đã chuyển ${tenant.name} vào lại ${room.name}`);
      onReturned?.();
      await invalidateWorkspace(qc);
    },
    onError: e => { if (e.response?.status === 409) refetch(); },
  });
  const blocked = isFetching || isError || !room || room.status === 'MAINTENANCE';
  return <Dialog title="Chuyển vào lại" busy={isPending} onClose={close}>
    <form onSubmit={event => {
      event.preventDefault();
      if (!blocked && !isPending) mutate(occupants.map(t => t.id));
    }}>
      <div className="desk-form">
        <h3 className="full-row">{tenant.name} · {room?.name || tenant.room.name}</h3>
        {isFetching ? <p className="full-row">Đang kiểm tra phòng…</p> : isError || !room ? (
          <p role="alert" className="full-row">Không tải được phòng cũ. <button type="button" className="batch-link" onClick={() => refetch()}>Thử lại</button></p>
        ) : room.status === 'MAINTENANCE' ? (
          <p role="alert" className="desk-hint gold full-row">Phòng đang bảo trì. Hãy kết thúc bảo trì trước khi chuyển khách vào lại.</p>
        ) : <>
          {shared ? <p className="desk-hint gold full-row">Phòng đang có <strong>{occupants.map(t => t.name).join(', ')}</strong>. Chỉ xác nhận nếu khách ở ghép với những người này. Người đại diện hiện tại không thay đổi.</p>
            : <p className="desk-hint sage full-row">Phòng đang trống. Khách sẽ trở lại danh sách Đang thuê và là người đại diện phòng.</p>}
          <p className="desk-note full-row">Giữ nguyên hồ sơ, ngày hợp đồng, tiền cọc, tài liệu và lịch sử hóa đơn. Không tạo lượt thuê mới.</p>
        </>}
        {error && <p role="alert" className="full-row batch-error">{error.response?.data?.message || 'Chưa thể chuyển khách vào lại. Hãy thử lại.'}</p>}
      </div>
      <FormActions onClose={close} busy={isPending} disabled={blocked} testId="move-back-confirm">
        {isPending ? 'Đang chuyển…' : shared && !blocked ? 'Xác nhận ở ghép' : 'Xác nhận chuyển vào'}
      </FormActions>
    </form>
  </Dialog>;
}

export default function MoveBackButton({ tenant, onReturned, disabled }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="dadu-pill dark move-back" data-testid={`tenant-move-back-${tenant.id}`}
      disabled={disabled} onClick={() => setOpen(true)}><Undo2 size={16} />Chuyển vào lại</button>
    {open && <MoveBackDialog tenant={tenant} close={() => setOpen(false)} onReturned={onReturned} />}
  </>;
}
