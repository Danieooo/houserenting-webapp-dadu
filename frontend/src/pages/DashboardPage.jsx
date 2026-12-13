import { useQueries } from '@tanstack/react-query';
import { RotateCcw } from 'lucide-react';
import { getDashboardSummaryApi, getUnpaidInvoicesApi, getExpiringTenantsApi, getRevenueChartApi, getOccupancyChartApi } from '../services/api';
import { SkeletonDashboard } from '../components/Skeleton';
import Dashboard from '../components/dashboard/Dashboard';

const sources = {
  summary: getDashboardSummaryApi,
  unpaid: getUnpaidInvoicesApi,
  expiring: getExpiringTenantsApi,
  revenue: getRevenueChartApi,
  occupancy: getOccupancyChartApi,
};

export default function DashboardPage() {
  const queries = useQueries({
    queries: Object.entries(sources).map(([key, queryFn]) => ({
      queryKey: [`dashboard-${key}`], queryFn, select: res => res.data.data,
    })),
  });
  if (queries.some(q => q.isLoading)) return <SkeletonDashboard />;
  if (queries.some(q => !q.data)) {
    return (
      <div role="alert" className="space-y-4 py-16 text-center">
        <p>Không tải được dữ liệu tổng quan.</p>
        <button className="dadu-pill dark" onClick={() => queries.forEach(q => q.refetch())}><RotateCcw size={16} />Thử lại</button>
      </div>
    );
  }
  const data = Object.fromEntries(Object.keys(sources).map((key, i) => [key, queries[i].data]));
  return <Dashboard {...data} />;
}
