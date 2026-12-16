import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Loader2,
  Phone,
  ShieldAlert,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { DisasterMap } from '../components/DisasterMap';
import { useAuth } from '../contexts/AuthContext';
import { useReliefData } from '../contexts/ReliefDataContext';
import {
  applyVerificationDecision,
  fetchAllUsersForAdmin,
  fetchReportContact,
  grantOrUpdateUserRole,
  markReportResolved,
} from '../lib/firestoreService';
import {
  clearAdminDemoDataset,
  generateAdminDemoDataset,
} from '../lib/demoGenerator';
import {
  type AIVerificationAnalysis,
  DeliveryStatus,
  type DisasterReport,
  ReportStatus,
  SeverityLevel,
  type UserProfile,
  UserRole,
} from '../types/domain';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../lib/validationConstants';

export const AdminDashboard: React.FC = () => {
  const { firebaseUser } = useAuth();
  const {
    reports,
    resources,
    allocations,
    deliveries,
    verifications,
    includeDemoData,
    setIncludeDemoData,
  } = useReliefData();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [activeTab, setActiveTab] = useState<'reports' | 'users' | 'history' | 'map'>('reports');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const [selectedReport, setSelectedReport] = useState<DisasterReport | null>(null);
  const [contactInfo, setContactInfo] = useState<string | null>(null);
  const [aiAnalysis, setAiAnalysis] = useState<AIVerificationAnalysis | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [adminNotes, setAdminNotes] = useState('');
  const [decisionLoading, setDecisionLoading] = useState(false);

  const [demoBusy, setDemoBusy] = useState(false);
  const [roleBusyUid, setRoleBusyUid] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadUsers = async () => {
    setLoadingUsers(true);
    try {
      const list = await fetchAllUsersForAdmin();
      setUsers(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch user directory.');
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const kpis = useMemo(() => {
    const verifiedReports = reports.filter(
      (r) => r.status === ReportStatus.VERIFIED && !r.isDuplicateOf
    );
    const pendingReports = reports.filter(
      (r) => r.status === ReportStatus.PENDING || r.status === ReportStatus.UNDER_REVIEW
    );
    const criticalLocations = verifiedReports.filter(
      (r) => r.severity === SeverityLevel.CRITICAL
    );
    const underservedVillages = verifiedReports.filter(
      (r) => r.allocatedQuantity < r.requiredQuantity
    );
    const registeredVolunteers = users.filter((u) => u.role === UserRole.VOLUNTEER).length;
    const availableStock = resources.reduce((sum, r) => sum + r.availableQuantity, 0);
    const allocatedTotal = allocations.reduce((sum, a) => sum + a.allocatedQuantity, 0);
    const activeDeliveries = deliveries.filter(
      (d) =>
        d.status === DeliveryStatus.PENDING ||
        d.status === DeliveryStatus.ASSIGNED ||
        d.status === DeliveryStatus.IN_TRANSIT
    ).length;

    return {
      totalReports: reports.length,
      verifiedCount: verifiedReports.length,
      pendingCount: pendingReports.length,
      criticalCount: criticalLocations.length,
      registeredVolunteers,
      availableStock,
      allocatedTotal,
      activeDeliveries,
      underservedCount: underservedVillages.length,
    };
  }, [reports, users, resources, allocations, deliveries]);

  const filteredReports = useMemo(() => {
    if (statusFilter === 'ALL') return reports;
    return reports.filter((r) => r.status === statusFilter);
  }, [reports, statusFilter]);

  const handleSelectReport = async (report: DisasterReport) => {
    setSelectedReport(report);
    setAiAnalysis(null);
    setAdminNotes('');
    setContactInfo(null);
    setError(null);
    try {
      const c = await fetchReportContact(report.id);
      setContactInfo(c);
    } catch {
      setContactInfo('Protected contact record unavailable.');
    }
  };

  const handleRunAiVerification = async () => {
    if (!firebaseUser || !selectedReport) return;
    setError(null);
    setAiLoading(true);
    try {
      const token = await firebaseUser.getIdToken();
      const response = await fetch('/api/ai/verify-report', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          targetReport: selectedReport,
          existingReports: reports.filter((r) => r.id !== selectedReport.id),
        }),
      });
      const data = (await response.json()) as AIVerificationAnalysis & { error?: string };
      if (!response.ok) {
        throw new Error(data.error || 'AI verification assistant request failed.');
      }
      setAiAnalysis(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run AI verification.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleDecision = async (
    decision: 'Verified' | 'Rejected' | 'Under Review' | 'Duplicate Linked'
  ) => {
    if (!firebaseUser || !selectedReport) return;
    setError(null);
    setNotice(null);
    setDecisionLoading(true);
    try {
      await applyVerificationDecision(
        firebaseUser.uid,
        selectedReport,
        decision,
        adminNotes,
        aiAnalysis
      );
      setNotice(`Report ${selectedReport.reportCode} updated to ${decision}.`);
      setSelectedReport(null);
      setAiAnalysis(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record verification decision.');
    } finally {
      setDecisionLoading(false);
    }
  };

  const handleResolveReport = async (report: DisasterReport) => {
    if (!firebaseUser) return;
    setError(null);
    try {
      await markReportResolved(firebaseUser.uid, report);
      setNotice(`Report ${report.reportCode} marked as Resolved.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resolve report.');
    }
  };

  const handleRoleChange = async (target: UserProfile, newRole: UserRole) => {
    if (!firebaseUser) return;
    setError(null);
    setNotice(null);
    setRoleBusyUid(target.uid);
    try {
      await grantOrUpdateUserRole(firebaseUser.uid, target, newRole);
      setNotice(`Updated ${target.fullName} role to ${newRole}.`);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user role.');
    } finally {
      setRoleBusyUid(null);
    }
  };

  const handleGenerateDemo = async () => {
    if (!firebaseUser) return;
    setError(null);
    setNotice(null);
    setDemoBusy(true);
    try {
      await generateAdminDemoDataset(firebaseUser.uid);
      setIncludeDemoData(true);
      setNotice('DEMO dataset generated and isolated under [DEMO] tags.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate DEMO records.');
    } finally {
      setDemoBusy(false);
    }
  };

  const handleClearDemo = async () => {
    setError(null);
    setNotice(null);
    setDemoBusy(true);
    try {
      const count = await clearAdminDemoDataset();
      setIncludeDemoData(false);
      setNotice(`Removed ${count} DEMO record(s) from Firestore.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to clear DEMO records.');
    } finally {
      setDemoBusy(false);
    }
  };

  const duplicateMatch = useMemo(() => {
    if (!aiAnalysis?.duplicateReportId) return null;
    return reports.find((r) => r.id === aiAnalysis.duplicateReportId) || null;
  }, [aiAnalysis, reports]);

  return (
    <AppShell
      title="Administrator Command Center"
      subtitle="Verify reports with AI assistance, approve allocations, and manage field operations."
    >
      <div className="space-y-6">
        {error && (
          <div className="p-4 rounded-lg bg-red-950/60 border border-red-800/70 text-xs text-red-200 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="p-4 rounded-lg bg-emerald-950/60 border border-emerald-800/70 text-xs text-emerald-200 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
            <span>{notice}</span>
          </div>
        )}

        {/* 9 Live KPIs from Firestore */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {[
            { label: 'Total Reports', val: kpis.totalReports },
            { label: 'Verified Needs', val: kpis.verifiedCount },
            { label: 'Pending Review', val: kpis.pendingCount, alert: kpis.pendingCount > 0 },
            { label: 'Critical Zones', val: kpis.criticalCount, alert: kpis.criticalCount > 0 },
            { label: 'Underserved Villages', val: kpis.underservedCount, alert: kpis.underservedCount > 0 },
            { label: 'Registered Volunteers', val: kpis.registeredVolunteers },
            { label: 'Available Stock', val: kpis.availableStock.toLocaleString() },
            { label: 'Allocated Units', val: kpis.allocatedTotal.toLocaleString() },
            { label: 'Active Deliveries', val: kpis.activeDeliveries },
          ].map((item) => (
            <div
              key={item.label}
              className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-4"
            >
              <p className="text-[11px] font-medium text-slate-400">{item.label}</p>
              <p
                className={`mt-1 text-xl font-bold font-mono tabular-nums ${
                  item.alert ? 'text-red-400' : 'text-white'
                }`}
              >
                {item.val}
              </p>
            </div>
          ))}
        </div>

        {/* Admin Quick Action & Demo Isolation Bar */}
        <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['reports', 'Report Verification'],
                ['users', 'User & Role Management'],
                ['history', 'Verification History'],
                ['map', 'Command Map'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === key
                    ? 'bg-white text-[#08111F]'
                    : 'bg-[#0B1628] text-slate-300 border border-[#1E3150] hover:bg-[#162844] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={includeDemoData}
                onChange={(e) => setIncludeDemoData(e.target.checked)}
                className="rounded border-[#263C5E] bg-[#091322]"
              />
              Show [DEMO] Records
            </label>
            <button
              type="button"
              disabled={demoBusy}
              onClick={handleGenerateDemo}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#263C5E] bg-[#0B1628] text-xs font-semibold text-slate-200 hover:bg-[#162844]"
            >
              <Database className="w-3.5 h-3.5" />
              Generate DEMO Data
            </button>
            <button
              type="button"
              disabled={demoBusy}
              onClick={handleClearDemo}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-800/70 bg-red-950/40 text-xs font-semibold text-red-400 hover:bg-red-950/70"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete DEMO Data
            </button>
            <Link
              to="/allocations"
              className="px-3.5 py-1.5 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-600 whitespace-nowrap"
            >
              Allocate Resources
            </Link>
          </div>
        </div>

        {/* Tab 1: Report Management & AI Verification */}
        {activeTab === 'reports' && (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 bg-[#0F1D32] border border-[#1E3150] rounded-xl overflow-hidden">
              <div className="p-4 border-b border-[#1E3150] flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-white">Incoming &amp; Active Reports</h2>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#091322] border border-[#263C5E] text-xs text-slate-100 focus:outline-none focus:border-slate-300"
                >
                  <option value="ALL">All Statuses</option>
                  {Object.values(ReportStatus).map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="divide-y divide-[#192944] max-h-[600px] overflow-y-auto">
                {filteredReports.length === 0 ? (
                  <div className="p-10 text-center text-xs text-slate-400">
                    No emergency reports match this filter.
                  </div>
                ) : (
                  filteredReports.map((rep) => (
                    <div
                      key={rep.id}
                      onClick={() => handleSelectReport(rep)}
                      className={`p-4 cursor-pointer transition-colors ${
                        selectedReport?.id === rep.id ? 'bg-[#162844]' : 'hover:bg-[#142540]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                        <span className="font-mono">
                          {rep.reportCode} · {rep.disasterType} · {rep.severity}
                        </span>
                        <span
                          className={`font-semibold ${
                            rep.status === ReportStatus.VERIFIED
                              ? 'text-emerald-400'
                              : rep.status === ReportStatus.REJECTED
                              ? 'text-red-400'
                              : 'text-amber-400'
                          }`}
                        >
                          {rep.status}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-white mt-1">{rep.title}</h3>
                      <p className="text-xs text-slate-300 mt-0.5">
                        {rep.villageTown}, {rep.district} · {rep.affectedPeople.toLocaleString()}{' '}
                        people · Needs {rep.requiredQuantity} {rep.requiredCategory}
                      </p>
                      {rep.status === ReportStatus.VERIFIED && (
                        <div className="mt-2 flex items-center justify-between text-[11px]">
                          <span className="font-mono text-slate-400">
                            Allocated {rep.allocatedQuantity}/{rep.requiredQuantity} · Delivered{' '}
                            {rep.deliveredQuantity}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleResolveReport(rep);
                            }}
                            className="font-semibold text-emerald-400 hover:underline"
                          >
                            Mark Resolved
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Verification Inspector */}
            <div className="lg:col-span-6 bg-[#0F1D32] border border-[#1E3150] rounded-xl p-6 space-y-5">
              {!selectedReport ? (
                <div className="py-16 text-center text-xs text-slate-400">
                  Select an emergency report from the list to inspect details, run AI duplicate
                  analysis, and record a human verification decision.
                </div>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-4 border-b border-[#1E3150] pb-4">
                    <div>
                      <p className="text-xs font-mono text-slate-400">
                        {selectedReport.reportCode} · {selectedReport.status}
                      </p>
                      <h2 className="text-lg font-bold text-white mt-1">
                        {selectedReport.title}
                      </h2>
                      <p className="text-xs text-slate-300 mt-1">
                        {selectedReport.affectedLocation} · {selectedReport.villageTown},{' '}
                        {selectedReport.district}, {selectedReport.state}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={aiLoading}
                      onClick={handleRunAiVerification}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white text-[#08111F] text-xs font-semibold hover:bg-slate-200 shrink-0"
                    >
                      {aiLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      Run AI Verification
                    </button>
                  </div>

                  <div className="space-y-2 text-xs text-slate-300">
                    <p>{selectedReport.description}</p>
                    <div className="grid grid-cols-2 gap-2 pt-2 text-[11px] bg-[#0B1628] border border-[#1E3150] rounded-lg p-3">
                      <div>
                        <span className="text-slate-400">Affected Population:</span>{' '}
                        <strong className="font-mono text-white">
                          {selectedReport.affectedPeople.toLocaleString()}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400">Requested Aid:</span>{' '}
                        <strong className="font-mono text-white">
                          {selectedReport.requiredQuantity} {selectedReport.requiredCategory}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400">Coordinates:</span>{' '}
                        <strong className="font-mono text-white">
                          {selectedReport.latitude.toFixed(4)}, {selectedReport.longitude.toFixed(4)}
                        </strong>
                      </div>
                      <div className="flex items-center gap-1">
                        <Phone className="w-3 h-3 text-slate-400" />
                        <strong className="text-white">{contactInfo || 'Loading contact...'}</strong>
                      </div>
                    </div>
                  </div>

                  {selectedReport.photoUrl && (
                    <div className="rounded-lg overflow-hidden border border-[#1E3150] max-h-48">
                      <img
                        src={selectedReport.photoUrl}
                        alt={selectedReport.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-48 object-cover"
                      />
                    </div>
                  )}

                  {/* AI Verification Analysis Output */}
                  {aiAnalysis && (
                    <div className="p-4 rounded-lg border border-[#263C5E] bg-[#0B1628] space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white">
                          Gemini Verification Advisory (Human Approval Required)
                        </span>
                        <span className="text-xs font-mono font-bold text-red-400 tabular-nums">
                          Similarity: {aiAnalysis.similarityScore}%
                        </span>
                      </div>

                      <p className="text-xs text-slate-300">{aiAnalysis.aiReasoning}</p>

                      {duplicateMatch && (
                        <div className="p-3 rounded-lg bg-amber-950/50 border border-amber-700/60 text-xs space-y-1">
                          <div className="font-bold text-amber-300">
                            Potential Duplicate Detected: {duplicateMatch.reportCode}
                          </div>
                          <div className="text-slate-200">
                            <strong>Original:</strong> {duplicateMatch.title} (
                            {duplicateMatch.villageTown} · {duplicateMatch.requiredQuantity}{' '}
                            {duplicateMatch.requiredCategory})
                          </div>
                          <div className="text-slate-200">
                            <strong>Incoming:</strong> {selectedReport.title} (
                            {selectedReport.villageTown} · {selectedReport.requiredQuantity}{' '}
                            {selectedReport.requiredCategory})
                          </div>
                        </div>
                      )}

                      <div className="text-[11px] text-slate-300 space-y-1">
                        <div>
                          <strong className="text-white">Location Comparison:</strong> {aiAnalysis.locationComparison}
                        </div>
                        <div>
                          <strong className="text-white">Conflict Check:</strong> {aiAnalysis.conflictSummary}
                        </div>
                        <div>
                          <strong className="text-white">Suggested Action:</strong>{' '}
                          <span className="font-semibold text-blue-400">
                            {aiAnalysis.suggestedAction}
                          </span>{' '}
                          (Category: {aiAnalysis.suggestedCategory})
                        </div>
                        {aiAnalysis.missingInfoFlags.length > 0 && (
                          <div className="text-red-400">
                            <strong>Warnings:</strong> {aiAnalysis.missingInfoFlags.join(' · ')}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Human Decision Controls */}
                  <div className="space-y-3 pt-2 border-t border-[#1E3150]">
                    <label className="block text-xs font-semibold text-slate-300">
                      Administrator Verification Notes
                    </label>
                    <textarea
                      rows={2}
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      placeholder="Record field verification call notes, duplicate justification, or rejection reason."
                      className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={decisionLoading}
                        onClick={() => handleDecision('Verified')}
                        className="px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold"
                      >
                        Verify Report
                      </button>
                      {aiAnalysis?.duplicateReportId && (
                        <button
                          type="button"
                          disabled={decisionLoading}
                          onClick={() => handleDecision('Duplicate Linked')}
                          className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold"
                        >
                          Link as Duplicate
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={decisionLoading}
                        onClick={() => handleDecision('Under Review')}
                        className="px-3.5 py-2 rounded-lg border border-[#263C5E] bg-[#0B1628] text-slate-200 text-xs font-semibold hover:bg-[#162844]"
                      >
                        Hold Under Review
                      </button>
                      <button
                        type="button"
                        disabled={decisionLoading}
                        onClick={() => handleDecision('Rejected')}
                        className="px-3.5 py-2 rounded-lg bg-red-700 hover:bg-red-600 text-white text-xs font-semibold"
                      >
                        Reject Report
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: User & RBAC Management */}
        {activeTab === 'users' && (
          <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl overflow-hidden">
            <div className="p-4 border-b border-[#1E3150] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-400" />
                <h2 className="text-sm font-bold text-white">
                  Registered Users &amp; Role Grants
                </h2>
              </div>
              <span className="text-xs text-slate-400 font-mono">{users.length} accounts</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#1E3150] bg-[#0B1628] text-[11px] font-semibold text-slate-400">
                    <th className="py-3 px-4">Name &amp; Email</th>
                    <th className="py-3 px-4">Phone</th>
                    <th className="py-3 px-4">Organization</th>
                    <th className="py-3 px-4">Role Assignment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#192944] text-xs">
                  {loadingUsers ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-slate-400">
                        Loading registered accounts...
                      </td>
                    </tr>
                  ) : users.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-slate-400">
                        No user profiles found.
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => {
                      const isPrimaryAdmin =
                        u.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
                      return (
                        <tr key={u.uid} className="hover:bg-[#142540]">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-white">{u.fullName}</div>
                            <div className="text-slate-400">{u.email}</div>
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-300">{u.phone}</td>
                          <td className="py-3 px-4 text-slate-400">{u.organizationName || '—'}</td>
                          <td className="py-3 px-4">
                            <select
                              disabled={roleBusyUid === u.uid || isPrimaryAdmin}
                              value={u.role}
                              onChange={(e) => handleRoleChange(u, e.target.value as UserRole)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#091322] border border-[#263C5E] text-xs text-slate-100 font-semibold disabled:opacity-60 focus:outline-none focus:border-slate-300"
                            >
                              <option value={UserRole.PUBLIC}>Public User</option>
                              <option value={UserRole.VOLUNTEER}>Volunteer</option>
                              <option value={UserRole.NGO}>NGO / Donor</option>
                              <option value={UserRole.ADMIN}>Administrator</option>
                            </select>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 3: Verification History */}
        {activeTab === 'history' && (
          <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl overflow-hidden">
            <div className="p-4 border-b border-[#1E3150] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-blue-400" />
              <h2 className="text-sm font-bold text-white">
                Verification &amp; Duplicate Decision Audit History
              </h2>
            </div>
            <div className="divide-y divide-[#192944]">
              {verifications.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-400">
                  No verification records logged yet.
                </div>
              ) : (
                verifications.map((v) => (
                  <div key={v.id} className="p-4 space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white">
                        Report {v.reportId} → {v.decision}
                      </span>
                      <span className="font-mono text-slate-400">
                        Similarity: {v.similarityScore}% · AI Suggested: {v.suggestedAction}
                      </span>
                    </div>
                    <p className="text-slate-300">{v.adminNotes}</p>
                    <p className="text-[11px] text-slate-400">{v.aiReasoning}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Tab 4: Command Map */}
        {activeTab === 'map' && <DisasterMap reports={reports} heightClass="h-[560px]" />}
      </div>
    </AppShell>
  );
};
