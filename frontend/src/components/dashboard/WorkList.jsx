import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, DoorOpen, Search } from 'lucide-react';
import { formatCurrency, formatDate } from '../../lib/utils';

export default function WorkList({ unpaid, expiring, preview }) {
  const [contracts, setContracts] = useState(false);
  const [search, setSearch] = useState('');
  const query = search.trim().toLocaleLowerCase('vi');
  const items = contracts ? expiring : [...unpaid].sort((a, b) =>
    a.room.name.localeCompare(b.room.name, 'vi', { numeric: true }));
  const results = items.filter(item => `${item.room?.name} ${contracts ? item.name : item.tenant.name}`.toLocaleLowerCase('vi').includes(query));
  const base = contracts ? '/tenants' : '/invoices';
  const Row = preview ? 'div' : Link;
  return (
    <section className="worklist" id="attention" aria-label="Việc cần làm">
      <div className="panel-heading">
        <div className="list-options">
          <button aria-pressed={!contracts} onClick={() => setContracts(false)}>Hóa đơn chưa thu <b>{unpaid.length}</b></button>
          <button aria-pressed={contracts} onClick={() => setContracts(true)}>Hợp đồng sắp hết hạn <b>{expiring.length}</b></button>
        </div>
        <label className="work-search">
          <span><Search size={16} /></span>
          <input type="search" placeholder="Tìm phòng, khách thuê…" aria-label="Tìm phòng, khách thuê" value={search} onChange={e => setSearch(e.target.value)} />
        </label>
      </div>
      {!results.length ? (
        <p className="no-work" role="status">{query ? 'Không tìm thấy kết quả' : contracts ? 'Không có hợp đồng sắp hết hạn' : 'Không có hóa đơn chưa thu'}</p>
      ) : <>
        <div className="work-row labels"><span>Phòng trọ</span><span>Khách thuê</span><span>Trạng thái</span><span>{contracts ? 'Ngày hết hạn' : 'Còn phải thu'}</span></div>
        {results.map(item => {
          const tenant = contracts ? item.name : item.tenant.name;
          return (
            <Row key={item.id} className="work-row" to={preview ? undefined : `${base}/${item.id}`}>
              <div><i><DoorOpen size={17} /></i><span>{item.room?.name}<small>{tenant}</small></span></div>
              <span>{tenant}</span>
              <span><em>{contracts ? 'Sắp hết hạn' : 'Chưa thu'}</em></span>
              <strong>{contracts ? formatDate(item.moveOutDate) : formatCurrency(item.dueAmount ?? item.totalAmount - (item.paidAmount || 0))}
                {!preview && <ArrowUpRight size={17} />}
              </strong>
            </Row>
          );
        })}
      </>}
    </section>
  );
}
