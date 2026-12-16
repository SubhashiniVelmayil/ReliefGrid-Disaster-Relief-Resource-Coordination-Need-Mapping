import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useReliefData } from '../contexts/ReliefDataContext';
import {
  DeliveryStatus,
  ReportStatus,
  SeverityLevel,
  TaskStatus,
} from '../types/domain';

const SEVERITY_COLORS: Record<string, string> = {
  Critical: '#EF4444',
  High: '#F97316',
  Medium: '#FACC15',
  Low: '#3B82F6',
};

const TOOLTIP_STYLE = {
  backgroundColor: '#0B1628',
  borderColor: '#1E3150',
  color: '#F1F5F9',
  borderRadius: '8px',
  fontSize: '12px',
};

export const AnalyticsPage: React.FC = () => {
  const { reports, resources, allocations, tasks, deliveries } = useReliefData();

  const severityData = useMemo(() => {
    const counts: Record<string, number> = {
      Critical: 0,
      High: 0,
      Medium: 0,
      Low: 0,
    };
    reports.forEach((r) => {
      if (r.status !== ReportStatus.REJECTED) {
        counts[r.severity] = (counts[r.severity] || 0) + 1;
      }
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .filter((d) => d.value > 0);
  }, [reports]);

  const statusData = useMemo(() => {
    const counts: Record<string, number> = {};
    reports.forEach((r) => {
      counts[r.status] = (counts[r.status] || 0) + 1;
    });
    return Object.entries(counts).map(([status, count]) => ({ status, count }));
  }, [reports]);

  const resourceChartData = useMemo(() => {
    const map = new Map<string, { category: string; available: number; allocated: number }>();
    resources.forEach((res) => {
      const entry = map.get(res.category) || {
        category: res.category,
        available: 0,
        allocated: 0,
      };
      entry.available += res.availableQuantity;
      map.set(res.category, entry);
    });
    allocations.forEach((alloc) => {
      const entry = map.get(alloc.category) || {
        category: alloc.category,
        available: 0,
        allocated: 0,
      };
      entry.allocated += alloc.allocatedQuantity;
      map.set(alloc.category, entry);
    });
    return Array.from(map.values());
  }, [resources, allocations]);

  const volunteerChartData = useMemo(() => {
    const counts: Record<string, number> = {};
    Object.values(TaskStatus).forEach((s) => (counts[s] = 0));
    tasks.forEach((t) => {
      counts[t.status] = (counts[t.status] || 0) + 1;
    });
    return Object.entries(counts)
      .filter(([, count]) => count > 0)
      .map(([status, count]) => ({ status, count }));
  }, [tasks]);

  const deliveryStats = useMemo(() => {
    const total = deliveries.length;
    const completed = deliveries.filter(
      (d) => d.status === DeliveryStatus.DELIVERED || d.status === DeliveryStatus.COMPLETED
    ).length;
    const dispatchedQty = deliveries.reduce((s, d) => s + d.quantityDispatched, 0);
    const deliveredQty = deliveries.reduce((s, d) => s + d.quantityDelivered, 0);
    return {
      total,
      completed,
      completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
      dispatchedQty,
      deliveredQty,
    };
  }, [deliveries]);

  const underserved = useMemo(
    () =>
      reports.filter(
        (r) =>
          r.status === ReportStatus.VERIFIED &&
          !r.isDuplicateOf &&
          r.allocatedQuantity < r.requiredQuantity
      ),
    [reports]
  );

  const hasAnyData =
    reports.length > 0 || resources.length > 0 || tasks.length > 0 || deliveries.length > 0;

  return (
    <AppShell
      title="Operations Analytics"
      subtitle="Live metrics computed strictly from verified Firestore collections."
    >
      {!hasAnyData ? (
        <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-16 text-center">
          <BarChart3 className="w-10 h-10 text-slate-500 mx-auto mb-3" />
          <h2 className="text-base font-bold text-white">No Operational Records Yet</h2>
          <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
            Analytics charts will populate automatically once emergency reports, inventory stock,
            allocations, or volunteer tasks are created in Firestore.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-5">
              <p className="text-xs text-slate-400">Total Reports Logged</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-white">
                {reports.length}
              </p>
            </div>
            <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-5">
              <p className="text-xs text-slate-400">Delivery Completion Rate</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-400">
                {deliveryStats.completionRate}%
              </p>
            </div>
            <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-5">
              <p className="text-xs text-slate-400">Delivered / Dispatched Units</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-white">
                {deliveryStats.deliveredQty.toLocaleString()} /{' '}
                {deliveryStats.dispatchedQty.toLocaleString()}
              </p>
            </div>
            <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-5">
              <p className="text-xs text-slate-400">Underserved Villages</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-red-400">
                {underserved.length}
              </p>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Severity Distribution */}
            <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-6">
              <h2 className="text-sm font-bold text-white mb-4">
                Incident Severity Distribution
              </h2>
              {severityData.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-xs text-slate-400">
                  No active severity records.
                </div>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={severityData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={85}
                        label={{ fill: '#E2E8F0', fontSize: 12 }}
                      >
                        {severityData.map((entry) => (
                          <Cell
                            key={entry.name}
                            fill={SEVERITY_COLORS[entry.name as SeverityLevel] || '#3B82F6'}
                          />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={TOOLTIP_STYLE} itemStyle={{ color: '#F1F5F9' }} />
                      <Legend wrapperStyle={{ color: '#CBD5E1', fontSize: '12px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Report Status Breakdown */}
            <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-6">
              <h2 className="text-sm font-bold text-white mb-4">
                Report Verification Pipeline
              </h2>
              {statusData.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-xs text-slate-400">
                  No report status data available.
                </div>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={statusData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E3150" />
                      <XAxis dataKey="status" tick={{ fontSize: 11, fill: '#94A3B8' }} stroke="#334155" />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94A3B8' }} stroke="#334155" />
                      <Tooltip contentStyle={TOOLTIP_STYLE} itemStyle={{ color: '#F1F5F9' }} labelStyle={{ color: '#CBD5E1' }} />
                      <Bar dataKey="count" name="Reports" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Resource Availability vs Allocated */}
            <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-6">
              <h2 className="text-sm font-bold text-white mb-4">
                Resource Availability vs. Distribution
              </h2>
              {resourceChartData.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-xs text-slate-400">
                  No resource inventory or allocations recorded.
                </div>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={resourceChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E3150" />
                      <XAxis dataKey="category" tick={{ fontSize: 10, fill: '#94A3B8' }} stroke="#334155" />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94A3B8' }} stroke="#334155" />
                      <Tooltip contentStyle={TOOLTIP_STYLE} itemStyle={{ color: '#F1F5F9' }} labelStyle={{ color: '#CBD5E1' }} />
                      <Legend wrapperStyle={{ color: '#CBD5E1', fontSize: '12px' }} />
                      <Bar dataKey="available" name="Available Stock" fill="#3B82F6" />
                      <Bar dataKey="allocated" name="Allocated Units" fill="#EF4444" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Volunteer Activity */}
            <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-6">
              <h2 className="text-sm font-bold text-white mb-4">Volunteer Task Activity</h2>
              {volunteerChartData.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-xs text-slate-400">
                  No volunteer tasks recorded yet.
                </div>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={volunteerChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E3150" />
                      <XAxis dataKey="status" tick={{ fontSize: 11, fill: '#94A3B8' }} stroke="#334155" />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94A3B8' }} stroke="#334155" />
                      <Tooltip contentStyle={TOOLTIP_STYLE} itemStyle={{ color: '#F1F5F9' }} labelStyle={{ color: '#CBD5E1' }} />
                      <Bar dataKey="count" name="Tasks" fill="#10B981" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
