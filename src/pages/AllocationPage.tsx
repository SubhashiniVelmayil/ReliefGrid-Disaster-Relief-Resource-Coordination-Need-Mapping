import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  PackageCheck,
  Sparkles,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../contexts/AuthContext';
import { useReliefData } from '../contexts/ReliefDataContext';
import { generateAllocationRecommendations } from '../lib/allocationEngine';
import {
  approveAllocationAtomically,
  fetchAllUsersForAdmin,
} from '../lib/firestoreService';
import { type AllocationRecommendation, type UserProfile, UserRole } from '../types/domain';

export const AllocationPage: React.FC = () => {
  const { firebaseUser, profile } = useAuth();
  const { reports, resources, allocations } = useReliefData();

  const [volunteers, setVolunteers] = useState<UserProfile[]>([]);
  const [selectedVolByKey, setSelectedVolByKey] = useState<Record<string, string>>({});
  const [customQtyByKey, setCustomQtyByKey] = useState<Record<string, number>>({});
  const [approvingKey, setApprovingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [aiBriefing, setAiBriefing] = useState<string | null>(null);
  const [loadingBriefing, setLoadingBriefing] = useState(false);

  const isAdmin = profile?.role === UserRole.ADMIN;

  useEffect(() => {
    if (!isAdmin) return;
    fetchAllUsersForAdmin()
      .then((users) => {
        setVolunteers(users.filter((u) => u.role === UserRole.VOLUNTEER));
      })
      .catch(() => {});
  }, [isAdmin]);

  const recommendations = useMemo(
    () => generateAllocationRecommendations(reports, resources),
    [reports, resources]
  );

  const handleApprove = async (rec: AllocationRecommendation) => {
    if (!firebaseUser || !isAdmin) return;
    const key = `${rec.reportId}_${rec.resourceId}`;
    const qty = customQtyByKey[key] ?? rec.suggestedQuantity;
    const volUid = selectedVolByKey[key];
    const vol = volunteers.find((v) => v.uid === volUid) || null;

    setError(null);
    setSuccessMsg(null);
    setApprovingKey(key);

    try {
      await approveAllocationAtomically(
        firebaseUser.uid,
        rec,
        qty,
        vol ? { uid: vol.uid, fullName: vol.fullName } : null
      );
      setSuccessMsg(
        `Approved ${qty} units of ${rec.resourceName} for ${rec.villageTown} (${rec.reportCode}) and created delivery dispatch.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Allocation transaction failed.');
    } finally {
      setApprovingKey(null);
    }
  };

  const handleGenerateBriefing = async () => {
    if (!firebaseUser || recommendations.length === 0) return;
    setLoadingBriefing(true);
    setError(null);
    try {
      const token = await firebaseUser.getIdToken();
      const res = await fetch('/api/ai/allocation-brief', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ recommendations: recommendations.slice(0, 10) }),
      });
      const data = (await res.json()) as { briefing?: string; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate AI dispatch briefing.');
      }
      setAiBriefing(data.briefing || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch AI dispatch briefing.');
    } finally {
      setLoadingBriefing(false);
    }
  };

  return (
    <AppShell
      title="Intelligent Resource Allocation"
      subtitle="Matches verified unmet village demand against live non-expired inventory."
    >
      <div className="space-y-6">
        {error && (
          <div className="p-4 rounded-lg bg-red-950/60 border border-red-800/70 text-xs text-red-200 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-4 rounded-lg bg-emerald-950/60 border border-emerald-800/70 text-xs text-emerald-200 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Engine Recommendations */}
        {isAdmin && (
          <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-white">
                  Recommended Dispatch Matches
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Excludes duplicate reports and expired supplies. Atomic transaction prevents
                  double allocation.
                </p>
              </div>
              {recommendations.length > 0 && (
                <button
                  type="button"
                  disabled={loadingBriefing}
                  onClick={handleGenerateBriefing}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#263C5E] bg-[#0B1628] text-xs font-semibold text-slate-200 hover:bg-[#162844]"
                >
                  {loadingBriefing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                  )}
                  Generate AI Dispatch Briefing
                </button>
              )}
            </div>

            {aiBriefing && (
              <div className="p-4 rounded-lg bg-[#0B1628] border border-[#1E3150] text-xs text-slate-300 leading-relaxed">
                <strong className="block text-white mb-1">Gemini Operational Briefing</strong>
                {aiBriefing}
              </div>
            )}

            {recommendations.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-[#1E3150] rounded-lg text-xs text-slate-400">
                No unmatched verified needs with available stock at this time.
              </div>
            ) : (
              <div className="space-y-4">
                {recommendations.map((rec) => {
                  const key = `${rec.reportId}_${rec.resourceId}`;
                  const maxAllowed = Math.min(rec.availableStock, rec.outstandingNeed);
                  const currentQty = customQtyByKey[key] ?? rec.suggestedQuantity;

                  return (
                    <div
                      key={key}
                      className="p-4 rounded-lg border border-[#1E3150] bg-[#0B1628] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="text-xs text-slate-400 font-mono">
                          {rec.reportCode} · {rec.severity} · {rec.distanceKm} km away
                        </div>
                        <h3 className="text-sm font-bold text-white">
                          {rec.villageTown} — {rec.reportTitle}
                        </h3>
                        <p className="text-xs text-slate-300">
                          Match: <strong className="text-white">{rec.resourceName}</strong> ({rec.donorOrg}) · Available:{' '}
                          <span className="font-mono tabular-nums">{rec.availableStock}</span> ·
                          Need:{' '}
                          <span className="font-mono tabular-nums">{rec.outstandingNeed}</span> ·
                          Remaining Shortage After:{' '}
                          <span className="font-mono tabular-nums font-semibold text-white">
                            {Math.max(0, rec.outstandingNeed - currentQty)}
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-400">{rec.priorityReason}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 shrink-0">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-400 mb-1">
                            Allocate Qty
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={maxAllowed}
                            value={currentQty}
                            onChange={(e) => {
                              const val = Math.max(
                                1,
                                Math.min(maxAllowed, Math.floor(Number(e.target.value) || 1))
                              );
                              setCustomQtyByKey((prev) => ({ ...prev, [key]: val }));
                            }}
                            className="w-24 px-2.5 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-xs text-slate-100 font-mono tabular-nums focus:outline-none focus:border-slate-300"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-400 mb-1">
                            Assign Volunteer
                          </label>
                          <select
                            value={selectedVolByKey[key] || ''}
                            onChange={(e) =>
                              setSelectedVolByKey((prev) => ({
                                ...prev,
                                [key]: e.target.value,
                              }))
                            }
                            className="px-2.5 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-xs text-slate-100 focus:outline-none focus:border-slate-300"
                          >
                            <option value="">Assign later</option>
                            {volunteers.map((v) => (
                              <option key={v.uid} value={v.uid}>
                                {v.fullName} ({v.availability || 'Available'})
                              </option>
                            ))}
                          </select>
                        </div>

                        <button
                          type="button"
                          disabled={approvingKey === key}
                          onClick={() => handleApprove(rec)}
                          className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white hover:bg-slate-200 disabled:opacity-50 text-[#08111F] text-xs font-semibold whitespace-nowrap"
                        >
                          {approvingKey === key ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <PackageCheck className="w-3.5 h-3.5" />
                          )}
                          Approve Allocation
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Allocation History Table */}
        <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#1E3150]">
            <h2 className="text-base font-bold text-white">Allocation History</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1E3150] bg-[#0B1628] text-[11px] font-semibold text-slate-400">
                  <th className="py-3 px-4">Destination Village</th>
                  <th className="py-3 px-4">Resource &amp; Donor</th>
                  <th className="py-3 px-4 text-right">Allocated</th>
                  <th className="py-3 px-4 text-right">Remaining Shortage</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#192944] text-sm">
                {allocations.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-xs text-slate-400">
                      No resource allocations recorded yet.
                    </td>
                  </tr>
                ) : (
                  allocations.map((alloc) => (
                    <tr key={alloc.id} className="hover:bg-[#142540]">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-white">{alloc.villageTown}</div>
                        <div className="text-xs text-slate-400">{alloc.reportTitle}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-xs font-semibold text-slate-200">
                          {alloc.resourceName}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {alloc.category} · {alloc.donorOrg}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-white">
                        {alloc.allocatedQuantity.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300">
                        {alloc.remainingShortage.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold text-emerald-400">
                        {alloc.status}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
};
