import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Building2, LayoutGrid, LogOut, Menu, ReceiptText, Settings, Users, X } from 'lucide-react';
import useAuthStore from '../store/authStore';
import { logoutApi } from '../services/api';
import Brand from '../components/Brand';
import WakeUpBanner from '../components/WakeUpBanner';

const navItems = [
  { to: '/dashboard', icon: LayoutGrid, label: 'Tổng quan' },
  { to: '/rooms', icon: Building2, label: 'Phòng trọ' },
  { to: '/tenants', icon: Users, label: 'Khách thuê' },
  { to: '/invoices', icon: ReceiptText, label: 'Hóa đơn' },
  { to: '/settings', icon: Settings, label: 'Cài đặt' },
];

export default function AppLayout() {
  const [open, setOpen] = useState(false);
  const { user, logout, refreshToken } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try { await logoutApi({ refreshToken }); } catch { /* End local session even when offline. */ }
    logout();
    navigate('/login');
  };

  return (
    <div className="dadu" onKeyDown={e => { if (e.key === 'Escape') setOpen(false); }}>
      <WakeUpBanner />
      <div className="dadu-frame">
        <header className="dadu-header">
          <Link to="/dashboard" onClick={() => setOpen(false)}><Brand /></Link>
          <Link to="/settings" className="account" onClick={() => setOpen(false)}>
            <span>{user?.name?.slice(0, 1)}</span>{user?.name || 'Tài khoản'}
          </Link>
          <button className="dadu-pill dark sign-out" onClick={handleLogout}><LogOut size={16} />Đăng xuất</button>
          <button className="menu-switch dadu-pill dark" aria-label="Menu" aria-expanded={open} aria-controls="navigation" onClick={() => setOpen(!open)}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </header>
        {open && <div className="nav-backdrop" onClick={() => setOpen(false)} />}
        <aside className="nav-shell">
          <nav className={`dadu-nav ${open ? 'open' : ''}`} id="navigation" aria-label="Điều hướng">
            {navItems.map(({ to, icon: Icon, label }) => (
              <NavLink key={to} to={to} onClick={() => setOpen(false)}>
                <Icon size={20} /><span>{label}</span>
              </NavLink>
            ))}
            <button onClick={handleLogout}><LogOut size={20} />Đăng xuất</button>
          </nav>
        </aside>
        <main className="dadu-main"><Outlet /></main>
      </div>
    </div>
  );
}
