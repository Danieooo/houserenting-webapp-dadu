import { Link } from 'react-router-dom';
import { Building2, CalendarDays, FileClock, ReceiptText, Users } from 'lucide-react';
import { formatCurrency, formatMonth } from '../../lib/utils';
import Charts from './Charts';
import WorkList from './WorkList';
import './dashboard.css';

function Metric({ color, icon: Icon, title, children, note }) {
  return (
    <article className={`metric ${color}`}>
      <h2>{title}{Icon ? <span><Icon size={18} /></span> : <i className="card-chip" />}</h2>
      <strong>{children}</strong>
      <small>{note}</small>
    </article>
  );
}

export default function Dashboard({ summary, revenue, occupancy, unpaid, expiring, preview = false }) {
  const { month, year, occupied, totalRooms, available } = summary;
  const amount = formatCurrency(summary.revenue);
  return (
    <div className="dashboard">
      <div className="dash-title">
        <h1>Tổng quan nhà trọ</h1>
        <div>
          <span><CalendarDays size={17} />{formatMonth(month, year)}</span>
          {!preview && <>
            <Link to="/rooms" className="dadu-pill"><Building2 size={16} />Phòng trọ</Link>
            <Link to="/invoices" className="dadu-pill dark"><ReceiptText size={16} />Hóa đơn</Link>
          </>}
        </div>
      </div>
      <section className="metrics" aria-label="Thống kê tháng này">
        <Metric color="blue" title="Doanh thu tháng" note="Từ hóa đơn đã thu">
          <span className={amount.length > 13 ? 'large-amount' : ''}>{amount}</span>
        </Metric>
        <Metric color="pink" title="Phòng đang thuê" icon={Users} note={`${available} phòng chưa thuê`}>
          {occupied} / {totalRooms}
        </Metric>
        <Metric color="gold" title="Hóa đơn chưa thu" icon={ReceiptText} note="Trong tháng này">{unpaid.length}</Metric>
        <Metric color="sage" title="Sắp hết hạn" icon={FileClock} note="Hợp đồng trong 30 ngày">{expiring.length}</Metric>
      </section>
      <Charts summary={summary} revenue={revenue} occupancy={occupancy} />
      <WorkList unpaid={unpaid} expiring={expiring} preview={preview} />
    </div>
  );
}
