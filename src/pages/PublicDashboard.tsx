import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, AlertOctagon, Edit3, Loader2, ShieldCheck, Trash2 } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../contexts/AuthContext';
import { useReliefData } from '../contexts/ReliefDataContext';
import { deletePendingReport, updatePendingReport } from '../lib/firestoreService';
import { type DisasterReport, ReportStatus, SeverityLevel } from '../types/domain';

export const PublicDashboard: React.FC = () => {
  const { firebaseUser } = useAuth();
  const { reports } = useReliefData();

  const [editing, setEditing] = useState<DisasterReport | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editPeople, setEditPeople] = useState('');
  const [editQty, setEditQty] = useState('');
  const [editSeverity, setEditSeverity] = useState<SeverityLevel>(SeverityLevel.MEDIUM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const myReports = useMemo(
    () => reports.filter((r) => r.createdBy === firebaseUser?.uid),
    [reports, firebaseUser]
  );

  const startEdit = (rep: DisasterReport) => {
    setEditing(rep);
    setEditTitle(rep.title);
    setEditDesc(rep.description);
    setEditPeople(String(rep.affectedPeople));
    setEditQty(String(rep.requiredQuantity));
    setEditSeverity(rep.severity);
    setError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !editing) return;
    setSaving(true);
    setError(null);
    try {
      await updatePendingReport(firebaseUser.uid, editing.id, {
        title: editTitle,
        description: editDesc,
        affectedPeople: Math.max(1, Math.floor(Number(editPeople))),
        requiredQuantity: Math.max(1, Math.floor(Number(editQty))),
        severity: editSeverity,
      });
      setEditing(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update report.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (rep: DisasterReport) => {
    setError(null);
    try {
      await deletePendingReport(rep.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete pending report.');
    }
  };

  return (
    <AppShell
      title="Citizen Emergency Portal"
      subtitle="Submit emergency requests, track verification progress, and view safety guidance."
    >
      <div className="space-y-6">
        {error && (
          <div className="p-4 rounded-lg bg-red-950/60 border border-red-800/70 text-xs text-red-200 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Quick Action Banner */}
        <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-white">Need Urgent Assistance?</h2>
            <p className="text-xs text-slate-400 mt-1">
              Submit GPS-tagged supply needs. Reports work offline via IndexedDB and sync
              automatically.
            </p>
          </div>
          <Link
            to="/report"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-red-700 hover:bg-red-600 text-white text-xs font-semibold whitespace-nowrap"
          >
            <AlertOctagon className="w-4 h-4" />
            Submit Emergency Report
          </Link>
        </div>

        {/* Edit Pending Modal */}
        {editing && (
          <form
            onSubmit={handleSaveEdit}
            className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                Edit Pending Report ({editing.reportCode})
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="text-xs text-slate-400 hover:text-white"
              >
                Cancel
              </button>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-300 mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 focus:outline-none focus:border-slate-300"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  required
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 focus:outline-none focus:border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Affected People
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={editPeople}
                  onChange={(e) => setEditPeople(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 font-mono tabular-nums focus:outline-none focus:border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Required Quantity
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={editQty}
                  onChange={(e) => setEditQty(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 font-mono tabular-nums focus:outline-none focus:border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Severity</label>
                <select
                  value={editSeverity}
                  onChange={(e) => setEditSeverity(e.target.value as SeverityLevel)}
                  className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 focus:outline-none focus:border-slate-300"
                >
                  {Object.values(SeverityLevel).map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-white text-[#08111F] hover:bg-slate-200 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save Changes
            </button>
          </form>
        )}

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Submitted Reports Tracker */}
          <div className="lg:col-span-8 bg-[#0F1D32] border border-[#1E3150] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#1E3150]">
              <h2 className="text-base font-bold text-white">Your Submitted Reports</h2>
            </div>
            {myReports.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400">
                You have not submitted any emergency reports yet.
              </div>
            ) : (
              <div className="divide-y divide-[#192944]">
                {myReports.map((rep) => (
                  <div key={rep.id} className="p-5 flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-xs font-mono text-slate-400">
                        {rep.reportCode} · {rep.disasterType} · {rep.severity}
                      </div>
                      <h3 className="text-sm font-bold text-white">{rep.title}</h3>
                      <p className="text-xs text-slate-300">
                        {rep.villageTown}, {rep.district} · Requested {rep.requiredQuantity}{' '}
                        {rep.requiredCategory} · Allocated {rep.allocatedQuantity} · Delivered{' '}
                        {rep.deliveredQuantity}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={`text-xs font-bold ${
                          rep.status === ReportStatus.VERIFIED ||
                          rep.status === ReportStatus.RESOLVED
                            ? 'text-emerald-400'
                            : rep.status === ReportStatus.REJECTED
                            ? 'text-red-400'
                            : 'text-amber-400'
                        }`}
                      >
                        {rep.status}
                      </span>
                      {rep.status === ReportStatus.PENDING && (
                        <>
                          <button
                            type="button"
                            onClick={() => startEdit(rep)}
                            className="p-1.5 rounded-md border border-[#263C5E] bg-[#0B1628] text-slate-200 hover:bg-[#162844]"
                            aria-label="Edit pending report"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(rep)}
                            className="p-1.5 rounded-md border border-[#263C5E] bg-[#0B1628] text-red-400 hover:bg-red-950/60"
                            aria-label="Delete pending report"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Emergency Instructions */}
          <div className="lg:col-span-4 bg-[#0F1D32] border border-[#1E3150] rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-blue-400" />
              <h2 className="text-base font-bold text-white">Emergency Instructions</h2>
            </div>
            <ul className="space-y-3 text-xs text-slate-300 leading-relaxed">
              <li>
                <strong className="text-white block">01. Floods &amp; Cyclones</strong>
                Move immediately to elevated shelters or designated school camps. Avoid walking or
                driving through moving floodwater.
              </li>
              <li>
                <strong className="text-white block">02. Accurate Need Counts</strong>
                Report exact household or shelter headcounts so relief allocations match village
                requirements without shortages.
              </li>
              <li>
                <strong className="text-white block">03. Offline Submission</strong>
                If mobile networks fail, submit your report anyway—it saves locally and uploads
                automatically upon reconnection.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </AppShell>
  );
};
