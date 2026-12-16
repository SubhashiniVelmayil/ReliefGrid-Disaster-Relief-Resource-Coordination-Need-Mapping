import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Truck } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../contexts/AuthContext';
import { useReliefData } from '../contexts/ReliefDataContext';
import { updateDeliveryRecord } from '../lib/firestoreService';
import { type DeliveryRecord, DeliveryStatus, UserRole } from '../types/domain';

export const DeliveriesPage: React.FC = () => {
  const { firebaseUser, profile } = useAuth();
  const { deliveries } = useReliefData();

  const [deliveredQtyMap, setDeliveredQtyMap] = useState<Record<string, number>>({});
  const [noteMap, setNoteMap] = useState<Record<string, string>>({});
  const [statusMap, setStatusMap] = useState<Record<string, DeliveryStatus>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleUpdate = async (del: DeliveryRecord) => {
    if (!firebaseUser || !profile) return;
    setError(null);
    setSuccessMsg(null);

    const nextStatus = statusMap[del.id] || del.status;
    const nextQty = deliveredQtyMap[del.id] ?? del.quantityDelivered;
    const note = noteMap[del.id] ?? del.confirmationNote;

    if (nextQty > del.quantityDispatched) {
      setError('Delivered quantity cannot exceed dispatched quantity.');
      return;
    }

    setSavingId(del.id);
    try {
      await updateDeliveryRecord(
        firebaseUser.uid,
        profile.role,
        del,
        nextStatus,
        nextQty,
        note
      );
      setSuccessMsg(`Delivery to ${del.destination} updated to ${nextStatus}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update delivery record.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <AppShell
      title="Relief Delivery Tracking"
      subtitle="Track dispatched supply convoys and confirm last-mile village delivery."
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

        {deliveries.length === 0 ? (
          <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-12 text-center">
            <Truck className="w-8 h-8 text-slate-500 mx-auto mb-3" />
            <p className="text-sm font-semibold text-white">No active relief deliveries</p>
            <p className="text-xs text-slate-400 mt-1">
              Deliveries are automatically generated when resource allocations are approved.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {deliveries.map((del) => {
              const canEdit =
                del.status !== DeliveryStatus.COMPLETED &&
                (profile?.role === UserRole.ADMIN ||
                  del.assignedVolunteerId === firebaseUser?.uid);

              return (
                <div
                  key={del.id}
                  className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-slate-400 font-mono">
                        Allocation {del.allocationId.slice(0, 8)} · Dispatched {del.dispatchDate}
                      </p>
                      <h3 className="text-base font-bold text-white mt-1">
                        {del.resourceName} ({del.resourceCategory}) → {del.destination}
                      </h3>
                      <p className="text-xs text-slate-300 mt-1">
                        Volunteer: <strong className="text-white">{del.assignedVolunteerName}</strong> · Delivered:{' '}
                        <span className="font-mono tabular-nums font-semibold text-white">
                          {del.quantityDelivered}/{del.quantityDispatched}
                        </span>
                      </p>
                    </div>
                    <span
                      className={`text-xs font-bold ${
                        del.status === DeliveryStatus.COMPLETED ||
                        del.status === DeliveryStatus.DELIVERED
                          ? 'text-emerald-400'
                          : 'text-blue-400'
                      }`}
                    >
                      {del.status}
                    </span>
                  </div>

                  {canEdit && (
                    <div className="pt-4 border-t border-[#192944] grid sm:grid-cols-4 gap-3 items-end">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                          Delivery Status
                        </label>
                        <select
                          value={statusMap[del.id] || del.status}
                          onChange={(e) =>
                            setStatusMap((prev) => ({
                              ...prev,
                              [del.id]: e.target.value as DeliveryStatus,
                            }))
                          }
                          className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-xs text-slate-100 focus:outline-none focus:border-slate-300"
                        >
                          {Object.values(DeliveryStatus).map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                          Quantity Delivered
                        </label>
                        <input
                          type="number"
                          min={del.quantityDelivered}
                          max={del.quantityDispatched}
                          value={deliveredQtyMap[del.id] ?? del.quantityDelivered}
                          onChange={(e) =>
                            setDeliveredQtyMap((prev) => ({
                              ...prev,
                              [del.id]: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                            }))
                          }
                          className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-xs text-slate-100 font-mono tabular-nums focus:outline-none focus:border-slate-300"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                          Confirmation Note
                        </label>
                        <input
                          type="text"
                          value={noteMap[del.id] ?? del.confirmationNote}
                          onChange={(e) =>
                            setNoteMap((prev) => ({ ...prev, [del.id]: e.target.value }))
                          }
                          placeholder="Recipient / camp sign-off"
                          className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
                        />
                      </div>

                      <button
                        type="button"
                        disabled={savingId === del.id}
                        onClick={() => handleUpdate(del)}
                        className="px-4 py-2 rounded-lg bg-white hover:bg-slate-200 text-[#08111F] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                      >
                        {savingId === del.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        Update Delivery
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
};
