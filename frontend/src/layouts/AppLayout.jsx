import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import useAuthStore from '../store/authStore';
import { logoutApi } from '../services/api';
import WakeUpBanner from '../components/WakeUpBanner';
import {
  LayoutDashboard, Building2, Users, FileText, Settings, LogOut, Menu, X, Home
} from 'lucide-react';

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Tổng quan' },
  { to: '/rooms', icon: Building2, label: 'Phòng trọ' },
  { to: '/tenants', icon: Users, label: 'Khách thuê' },
  { to: '/invoices', icon: FileText, label: 'Hóa đơn' },
  { to: '/settings', icon: Settings, label: 'Cài đặt' },
];

export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout, refreshToken } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try { await logoutApi({ refreshToken }); } catch {}
    logout();
    navigate('/login');
  };

  const NavItems = () => (
    <>
      {navItems.map(({ to, icon: Icon, label }) => (
        <NavLink
          key={to}
          to={to}
          onClick={() => setSidebarOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
              isActive
                ? 'bg-teal-600 text-white shadow-sm font-semibold'
                : 'text-ink hover:bg-surface-soft hover:text-teal-700'
            }`
          }
        >
          <Icon size={18} />
          {label}
        </NavLink>
      ))}
    </>
  );

  return (
    <div className="flex h-screen h-[100dvh] bg-white text-ink overflow-hidden font-sans">
      <WakeUpBanner />

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs z-20 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-30 w-64 bg-white border-r border-hairline flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Logo Header */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-hairline">
          <div className="bg-teal-50 text-teal-600 rounded-lg p-2 flex items-center justify-center border border-teal-100">
            <Home size={20} className="text-teal-600" />
          </div>
          <div>
            <h1 className="font-semibold text-base text-ink leading-tight flex items-center gap-1.5">
              Quản Lý <span className="text-teal-700 text-[10px] font-bold uppercase tracking-wider bg-teal-50 border border-teal-200/60 px-1.5 py-0.5 rounded-full">PRO</span>
            </h1>
            <p className="text-xs text-mutedText font-medium">Nhà Trọ Dadu</p>
          </div>
          <button className="ml-auto lg:hidden text-mutedText hover:text-ink p-1" onClick={() => setSidebarOpen(false)}>
            <X size={20} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          <NavItems />
        </nav>

        {/* User Info & Logout */}
        <div className="p-3 border-t border-hairline bg-surface-soft/50">
          <button
            onClick={handleLogout}
            className="flex items-center justify-center gap-2 w-full px-3 py-2 text-xs font-semibold text-rose-600 bg-white hover:bg-rose-50 border border-hairline hover:border-rose-200 rounded-lg transition-all duration-200 active:scale-[0.98] shadow-xs"
          >
            <LogOut size={14} />
            Đăng xuất
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden bg-white">
        {/* Mobile Header (Hidden on Desktop to maximize screen space) */}
        <header className="lg:hidden flex items-center justify-between px-4 py-3 border-b border-hairline bg-white">
          <div className="flex items-center gap-3">
            <button className="p-1.5 rounded-lg border border-hairline text-ink hover:bg-surface-soft" onClick={() => setSidebarOpen(true)}>
              <Menu size={20} />
            </button>
            <h1 className="font-semibold text-sm text-ink">Quản Lý Nhà Trọ</h1>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 bg-white">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
