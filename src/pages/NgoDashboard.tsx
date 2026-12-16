import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Boxes, PackageCheck, Truck } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../contexts/AuthContext';
import { useReliefData } from '../contexts/ReliefDataContext';
import { ReportStatus } from '../types/domain';

export const NgoDashboard: React.FC = () => {
  const { firebaseUser, profile } = useAuth();
  const { resources, reports, allocations, deliveries } = useReliefData();

  const stats = useMemo(() => {
    const ownResources = resources.filter((r) => r.ownerUid === firebaseUser?.uid);
    const totalAvailable = ownResources.reduce((sum, r) => sum + r.availableQuantity, 0);
    const verifiedDemand = reports.filter(
      (r) =>
        r.status === ReportStatus.VERIFIED &&
        !r.isDuplicateOf &&
        r.allocatedQuantity < r.requiredQuantity
    );
    return {
      ownResources,
      totalAvailable,
      verifiedDemand,
      allocationCount: allocations.length,
      deliveryCount: deliveries.length,
    };
  }, [resources, reports, allocations, deliveries, firebaseUser]);

  return (
    <AppShell
      title={profile?.organizationName || 'NGO & Donor Hub'}
      subtitle="Manage contributed supply stock, monitor verified field needs, and track distribution."
    >
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-5">
            <p className="text-xs font-medium text-slate-400">Registered Stock Batches</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-white">
              {stats.ownResources.length}
            </p>
          </div>
          <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-5">
            <p className="text-xs font-medium text-slate-400">Available Units</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-400">
              {stats.totalAvailable.toLocaleString()}
            </p>
          </div>
          <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-5">
            <p className="text-xs font-medium text-slate-400">Verified Unmet Requests</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-red-400">
              {stats.verifiedDemand.length}
            </p>
          </div>
          <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-5">
            <p className="text-xs font-medium text-slate-400">Approved Allocations</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-white">
              {stats.allocationCount}
            </p>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Organization Inventory */}
          <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">Your Organization Stock</h2>
              <Link
                to="/inventory"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-400 hover:text-blue-300 hover:underline"
              >
                <Boxes className="w-3.5 h-3.5" />
                Manage Inventory
              </Link>
            </div>
            {stats.ownResources.length === 0 ? (
              <div className="py-8 text-center border border-dashed border-[#1E3150] rounded-lg text-xs text-slate-400">
                No relief resources registered under your organization yet.
              </div>
            ) : (
              <div className="divide-y divide-[#192944]">
                {stats.ownResources.slice(0, 6).map((res) => (
                  <div key={res.id} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-white">{res.name}</p>
                      <p className="text-xs text-slate-400">
                        {res.category} · {res.storageLocation}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-bold text-white tabular-nums">
                      {res.availableQuantity}/{res.totalQuantity} {res.unit}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Verified Field Requirements */}
          <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">Verified Field Requirements</h2>
              <div className="flex items-center gap-3 text-xs font-semibold">
                <Link
                  to="/allocations"
                  className="text-blue-400 hover:text-blue-300 hover:underline inline-flex items-center gap-1"
                >
                  <PackageCheck className="w-3.5 h-3.5" />
                  Allocations
                </Link>
                <Link
                  to="/deliveries"
                  className="text-blue-400 hover:text-blue-300 hover:underline inline-flex items-center gap-1"
                >
                  <Truck className="w-3.5 h-3.5" />
                  History ({stats.deliveryCount})
                </Link>
              </div>
            </div>
            {stats.verifiedDemand.length === 0 ? (
              <div className="py-8 text-center border border-dashed border-[#1E3150] rounded-lg text-xs text-slate-400">
                No unmet verified requirements currently awaiting supplies.
              </div>
            ) : (
              <div className="divide-y divide-[#192944]">
                {stats.verifiedDemand.slice(0, 6).map((rep) => (
                  <div key={rep.id} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {rep.villageTown}, {rep.district}
                      </p>
                      <p className="text-xs text-slate-400">
                        {rep.severity} · {rep.affectedPeople.toLocaleString()} affected
                      </p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-red-400 tabular-nums">
                      Needs {(rep.requiredQuantity - rep.allocatedQuantity).toLocaleString()}{' '}
                      {rep.requiredCategory}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
};
