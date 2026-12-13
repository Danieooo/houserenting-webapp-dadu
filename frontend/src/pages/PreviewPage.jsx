import { Link } from 'react-router-dom';
import { ArrowRight, ChartColumn, Files, LayoutGrid, LogIn, PanelsTopLeft } from 'lucide-react';
import Brand from '../components/Brand';
import Dashboard from '../components/dashboard/Dashboard';

// Standalone example, never read from or written to the authenticated query cache.
const example = {
  summary: { month: 6, year: 2026, occupied: 16, totalRooms: 20, available: 4, revenue: 48500000 },
  revenue: [32, 38.5, 35, 44, 41, 48.5].map((n, i) => ({ month: `${i + 1}/2026`, revenue: n * 1e6 })),
  occupancy: [65, 70, 65, 75, 75, 80].map((rate, i) => ({ month: `${i + 1}/2026`, rate })),
  unpaid: [
    ['101', 'Nguyễn Minh Anh', 3650000], ['204', 'Trần Hoàng Nam', 4200000],
    ['302', 'Lê Thanh Hà', 3820000], ['405', 'Phạm Quốc Bảo', 3100000],
  ].map(([room, name, totalAmount]) => ({ id: room, room: { name: `Phòng ${room}` }, tenant: { name }, totalAmount })),
  expiring: [
    { id: 1, name: 'Đỗ Mai Chi', room: { name: 'Phòng 203' }, moveOutDate: '2026-06-22' },
    { id: 2, name: 'Phan Tấn Phát', room: { name: 'Phòng 305' }, moveOutDate: '2026-06-30' },
  ],
};

export default function PreviewPage() {
  return (
    <div className="dadu" id="overview">
      <div className="dadu-frame">
        <header className="dadu-header">
          <Link to="/login"><Brand /></Link>
          <span className="sample-label"><PanelsTopLeft size={17} />Dữ liệu mẫu</span>
          <Link className="dadu-pill dark" to="/login">Đăng nhập<ArrowRight size={16} /></Link>
        </header>
        <nav className="dadu-nav" aria-label="Xem trước">
          <a className="active" href="#overview"><LayoutGrid size={20} /><span>Tổng quan</span></a>
          <a href="#charts"><ChartColumn size={20} /><span>Biểu đồ</span></a>
          <a href="#attention"><Files size={20} /><span>Việc cần làm</span></a>
          <Link to="/login"><LogIn size={20} /><span>Về trang đăng nhập</span></Link>
        </nav>
        <main className="dadu-main"><Dashboard {...example} preview /></main>
      </div>
    </div>
  );
}
