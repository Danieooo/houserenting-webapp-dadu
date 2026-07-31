import { useQuery } from '@tanstack/react-query';
import { getDashboardSummaryApi, getUnpaidInvoicesApi, getExpiringTenantsApi, getRevenueChartApi, getOccupancyChartApi } from '../services/api';
import { formatCurrency, formatDate } from '../lib/utils';
import { Link } from 'react-router-dom';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Building2, Users, TrendingUp, AlertCircle, Calendar, ArrowRight } from 'lucide-react';
import { SkeletonDashboard } from '../components/Skeleton';
import floriaBanner from '../assets/floria_banner.png';

function StatCard({ title, value, subtitle, icon: Icon, bgLight, iconColor, accentColor }) {
  return (
    <div className="bg-white rounded-xl border border-hairline p-5 shadow-xs hover:shadow-airbnb-hover hover:-translate-y-0.5 transition-all duration-200 cursor-pointer flex flex-col justify-between min-h-[130px] group">
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-xs font-medium text-mutedText">{title}</p>
          <p className="text-2xl font-bold tracking-tight text-ink mt-1">{value}</p>
        </div>
        <div className={`p-3 rounded-lg ${bgLight} border border-hairline/60`}>
          <Icon size={20} className={iconColor} />
        </div>
      </div>
      
      {subtitle && (
        <div className="mt-3 pt-2.5 border-t border-hairline-soft flex items-center gap-1.5">
          <span className={`w-1.5 h-1.5 rounded-full ${accentColor}`} />
          <p className="text-xs text-mutedText font-normal">{subtitle}</p>
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  const { data: summaryRes, isLoading: loadingSummary } = useQuery({ queryKey: ['dashboard-summary'], queryFn: getDashboardSummaryApi });
  const { data: unpaidRes, isLoading: loadingUnpaid } = useQuery({ queryKey: ['dashboard-unpaid'], queryFn: getUnpaidInvoicesApi });
  const { data: expiringRes, isLoading: loadingExpiring } = useQuery({ queryKey: ['dashboard-expiring'], queryFn: getExpiringTenantsApi });
  const { data: revenueRes, isLoading: loadingRevenue } = useQuery({ queryKey: ['dashboard-revenue'], queryFn: getRevenueChartApi });
  const { data: occupancyRes, isLoading: loadingOccupancy } = useQuery({ queryKey: ['dashboard-occupancy'], queryFn: getOccupancyChartApi });

  const summary = summaryRes?.data?.data || {};
  const unpaid = (unpaidRes?.data?.data || []).sort((a, b) => {
    return a.room.name.localeCompare(b.room.name, undefined, { numeric: true, sensitivity: 'base' });
  });
  const expiring = expiringRes?.data?.data || [];
  const revenueData = revenueRes?.data?.data || [];
  const occupancyData = occupancyRes?.data?.data || [];

  const isLoading = loadingSummary || loadingUnpaid || loadingExpiring || loadingRevenue || loadingOccupancy;

  if (isLoading) return <SkeletonDashboard />;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Airbnb Style Welcome Hero Card */}
      <div className="relative overflow-hidden rounded-xl bg-white border border-hairline p-6 sm:p-8 shadow-xs">
        <div className="relative z-10 space-y-4 max-w-xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-teal-50 text-teal-700 rounded-full text-xs font-semibold border border-teal-200/60">
            <span>🌿</span> Hệ Thống Quản Lý Nhà Trọ Dadu
          </div>
          
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight">
              Tổng quan <span className="text-teal-600">Tháng {summary.month} / {summary.year}</span>
            </h1>
            <p className="text-xs sm:text-sm text-body leading-relaxed">
              Hệ thống vận hành minh bạch và hiệu quả. Quản lý phòng trọ, chốt chỉ số điện nước và theo dõi doanh thu thuận tiện.
            </p>
          </div>

          <div className="pt-1 flex flex-wrap items-center gap-3">
            <Link to="/rooms" className="px-5 py-2.5 bg-teal-600 text-white hover:bg-teal-700 active:scale-[0.98] transition-all duration-200 rounded-lg text-xs font-semibold tracking-wide">
              Quản lý phòng trọ
            </Link>
            <Link to="/invoices" className="px-5 py-2.5 border border-hairline hover:border-teal-600 text-ink hover:text-teal-700 bg-white hover:bg-teal-50/50 active:scale-[0.98] transition-all duration-200 rounded-lg text-xs font-semibold">
              Hóa đơn tháng này
            </Link>
          </div>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Doanh thu tháng này"
          value={formatCurrency(summary.revenue || 0)}
          subtitle="Từ hóa đơn đã thu"
          icon={TrendingUp}
          bgLight="bg-teal-50 text-teal-600"
          iconColor="text-teal-600"
          accentColor="bg-teal-600"
        />
        <StatCard
          title="Phòng có người"
          value={`${summary.occupied || 0} / ${summary.totalRooms || 0}`}
          subtitle={`${summary.available || 0} phòng còn trống`}
          icon={Building2}
          bgLight="bg-surface-soft text-ink"
          iconColor="text-teal-700"
          accentColor="bg-teal-700"
        />
        <StatCard
          title="Chưa thu tiền"
          value={unpaid.length}
          subtitle="Hóa đơn chưa hoàn tất"
          icon={AlertCircle}
          bgLight="bg-rose-50 text-rose-600"
          iconColor="text-rose-600"
          accentColor="bg-rose-600"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-hairline p-5 shadow-xs">
          <div className="flex items-center gap-2 mb-4 border-b border-hairline pb-3">
            <span className="w-2 h-2 rounded-full bg-teal-600" />
            <h2 className="text-xs font-bold text-ink uppercase tracking-wider">Doanh thu 6 tháng gần nhất</h2>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={revenueData} margin={{ top: 10, right: 5, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F0F0F0" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#6A6A6A', fontWeight: 500 }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={(v) => `${(v/1000000).toFixed(1)}M`} tick={{ fontSize: 10, fill: '#6A6A6A', fontWeight: 500 }} axisLine={false} tickLine={false} />
              <Tooltip 
                contentStyle={{ backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #DDDDDD', boxShadow: '0 4px 12px rgba(0,0,0,0.08)' }}
                formatter={(v) => [formatCurrency(v), "Doanh thu"]} 
              />
              <Bar dataKey="revenue" fill="#0D9488" radius={[4,4,0,0]} maxBarSize={32} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-xl border border-hairline p-5 shadow-xs">
          <div className="flex items-center gap-2 mb-4 border-b border-hairline pb-3">
            <span className="w-2 h-2 rounded-full bg-teal-700" />
            <h2 className="text-xs font-bold text-ink uppercase tracking-wider">Tỷ lệ lấp đầy 6 tháng gần nhất</h2>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={occupancyData} margin={{ top: 10, right: 5, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F0F0F0" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#6A6A6A', fontWeight: 500 }} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 10, fill: '#6A6A6A', fontWeight: 500 }} axisLine={false} tickLine={false} />
              <Tooltip 
                contentStyle={{ backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #DDDDDD', boxShadow: '0 4px 12px rgba(0,0,0,0.08)' }}
                formatter={(v) => [`${v}%`, "Tỷ lệ"]} 
              />
              <Line type="monotone" dataKey="rate" stroke="#0F766E" strokeWidth={2.5} dot={{ fill: '#0F766E', stroke: '#FFFFFF', strokeWidth: 2, r: 4 }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Alert lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Unpaid invoices */}
        <div className="bg-white rounded-xl border border-hairline p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4 border-b border-hairline pb-3">
            <h2 className="text-xs font-bold text-ink uppercase tracking-wider flex items-center gap-2">
              <AlertCircle size={15} className="text-rose-600" />
              Chưa thu tiền ({unpaid.length})
            </h2>
            <Link to="/invoices?paid=false" className="text-xs font-semibold text-teal-600 flex items-center gap-1 hover:text-teal-700 hover:underline">
              Xem tất cả <ArrowRight size={12} />
            </Link>
          </div>
          {unpaid.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-6 text-teal-700 bg-teal-50/50 rounded-lg border border-teal-100">
              <span className="text-xl mb-1">🌿</span>
              <p className="text-xs font-semibold uppercase tracking-wider">Tất cả hóa đơn đã được thanh toán!</p>
            </div>
          ) : (
            <div className="space-y-2">
              {unpaid.slice(0, 5).map((inv) => (
                <Link key={inv.id} to={`/invoices/${inv.id}`} className="flex items-center justify-between p-3 rounded-lg bg-white hover:bg-surface-soft border border-hairline transition-all duration-200 active:scale-[0.99]">
                  <div>
                    <p className="text-sm font-semibold text-ink">{inv.room.name}</p>
                    <p className="text-xs text-mutedText mt-0.5">{inv.tenant.name}</p>
                  </div>
                  <span className="text-xs font-bold text-rose-600 bg-rose-50 px-2.5 py-1 rounded-md border border-rose-100">{formatCurrency(inv.totalAmount)}</span>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Expiring contracts */}
        <div className="bg-white rounded-xl border border-hairline p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4 border-b border-hairline pb-3">
            <h2 className="text-xs font-bold text-ink uppercase tracking-wider flex items-center gap-2">
              <Calendar size={15} className="text-teal-600" />
              Hợp đồng sắp hết ({expiring.length})
            </h2>
          </div>
          {expiring.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-6 text-teal-700 bg-teal-50/50 rounded-lg border border-teal-100">
              <span className="text-xl mb-1">🌿</span>
              <p className="text-xs font-semibold uppercase tracking-wider">Không có hợp đồng sắp hết hạn!</p>
            </div>
          ) : (
            <div className="space-y-2">
              {expiring.slice(0, 5).map((tenant) => (
                <Link key={tenant.id} to={`/tenants/${tenant.id}`} className="flex items-center justify-between p-3 rounded-lg bg-white hover:bg-surface-soft border border-hairline transition-all duration-200 active:scale-[0.99]">
                  <div>
                    <p className="text-sm font-semibold text-ink">{tenant.name}</p>
                    <p className="text-xs text-mutedText mt-0.5">{tenant.room?.name}</p>
                  </div>
                  <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-md border border-amber-100">Hết hạn {formatDate(tenant.moveOutDate)}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

