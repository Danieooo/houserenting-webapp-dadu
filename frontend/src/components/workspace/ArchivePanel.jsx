import { useState } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { Archive, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { getArchiveApi, restoreApi } from '../../services/api';
import { invalidateWorkspace } from '../../lib/invalidateWorkspace';
import { formatDate } from '../../lib/utils';
import { Panel, Dialog } from './Kit';

export function ArchivePanel() {
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  const { data, isLoading, isError } = useQuery({ queryKey: ['archive'], queryFn: getArchiveApi, enabled: open });
  const entries = data?.data?.data || [];
  const { mutate, isPending, error: restoreError } = useMutation({
    mutationFn: restoreApi,
    onSuccess: async () => {
      await invalidateWorkspace(client);
      toast.success('Đã khôi phục');
    },
    onError: (err, entry) => {
      const error = err.response?.data;
      if (error?.code === 'ROOM_REUSED') {
        if (confirm(error.message)) mutate({ ...entry, asDeparted: true });
      } else toast.error(error?.message || 'Chưa thể khôi phục');
    },
  });
  return (
    <Panel title="Kho lưu trữ" icon={Archive} tone="blue">
      <p>Khôi phục phòng, hồ sơ khách thuê, tệp hoặc hóa đơn đã lưu trữ.</p>
      <button className="dadu-pill" onClick={() => setOpen(true)}><Archive size={16} />Mở kho lưu trữ</button>
      {open && <Dialog title="Kho lưu trữ" onClose={() => setOpen(false)} busy={isPending}>
        <div className="archive-items">
        {restoreError && <p role="alert" className="desk-note">{restoreError.response?.data?.message || 'Chưa thể khôi phục'}</p>}
        {isLoading ? 'Đang tải…' : isError ? 'Không tải được kho lưu trữ.' : !entries.length ? 'Kho lưu trữ trống.' :
          entries.map(entry => <div className="receipt-line" key={entry.type + entry.id}>
            <div style={{ overflowWrap: 'anywhere' }}>{entry.label}<small>{formatDate(entry.archivedAt)}</small></div>
            <button type="button" className="dadu-pill" disabled={isPending} onClick={() => {
              if (entry.type !== 'invoice' || confirm('Khôi phục hóa đơn và đối soát lại các kỳ liên quan?')) mutate(entry);
            }}><RotateCcw size={15} />Khôi phục</button>
          </div>)}
        </div>
      </Dialog>}
    </Panel>
  );
}
