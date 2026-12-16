import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { sendEmailVerification } from 'firebase/auth';
import { Bell, Check, CheckCircle2, Loader2, Shield, Wifi, WifiOff } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { useAuth } from '../contexts/AuthContext';
import { useReliefData } from '../contexts/ReliefDataContext';
import { useOfflineSync } from '../contexts/OfflineSyncContext';
import { markNotificationRead } from '../lib/firestoreService';

export const NotificationsPage: React.FC = () => {
  const { notifications } = useReliefData();
  const navigate = useNavigate();

  const handleOpen = async (id: string, linkPath: string, read: boolean) => {
    if (!read) {
      await markNotificationRead(id).catch(() => {});
    }
    if (linkPath) navigate(linkPath);
  };

  return (
    <AppShell
      title="Notifications"
      subtitle="Alerts for new emergency reports, verifications, task assignments, and deliveries."
    >
      <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl overflow-hidden">
        {notifications.length === 0 ? (
          <div className="p-12 text-center">
            <Bell className="w-8 h-8 text-slate-500 mx-auto mb-3" />
            <p className="text-sm font-semibold text-white">No notifications yet</p>
            <p className="text-xs text-slate-400 mt-1">
              Operational updates will appear here as actions occur.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#192944]">
            {notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => handleOpen(n.id, n.linkPath, n.read)}
                className={`p-5 flex items-start justify-between gap-4 cursor-pointer transition-colors ${
                  n.read ? 'bg-[#0F1D32] hover:bg-[#142540]' : 'bg-[#13243E] hover:bg-[#182E4F]'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span className="font-semibold uppercase tracking-wide text-blue-400">
                      {n.type}
                    </span>
                    {!n.read && <span className="font-semibold text-red-400">· Unread</span>}
                  </div>
                  <h3 className="text-sm font-bold text-white mt-1">{n.title}</h3>
                  <p className="text-xs text-slate-300 mt-0.5">{n.message}</p>
                </div>
                {!n.read && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      markNotificationRead(n.id);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#263C5E] bg-[#0B1628] text-[11px] font-semibold text-slate-200 hover:bg-[#162844] shrink-0"
                  >
                    <Check className="w-3 h-3" />
                    Mark Read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
};

export const ProfilePage: React.FC = () => {
  const { profile, updateOwnProfile } = useAuth();
  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [organizationName, setOrganizationName] = useState(profile?.organizationName || '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      await updateOwnProfile({
        fullName,
        phone,
        organizationName: organizationName || undefined,
      });
      setSaved(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell title="User Profile" subtitle="Manage your verified contact and role information.">
      <div className="max-w-xl bg-[#0F1D32] border border-[#1E3150] rounded-xl p-6 space-y-5">
        {saved && (
          <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-800/70 text-xs text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Profile updated in Firestore.
          </div>
        )}
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 focus:outline-none focus:border-slate-300"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Email Address (Immutable)
            </label>
            <input
              type="email"
              disabled
              value={profile?.email || ''}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E3150] bg-[#0B1628] text-sm text-slate-400"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Phone Number</label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 focus:outline-none focus:border-slate-300"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Organization Name
            </label>
            <input
              type="text"
              value={organizationName}
              onChange={(e) => setOrganizationName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 focus:outline-none focus:border-slate-300"
            />
          </div>
          <div className="text-xs text-slate-400">
            Assigned Platform Role: <strong className="text-white">{profile?.role}</strong>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-white text-[#08111F] text-xs font-semibold hover:bg-slate-200 inline-flex items-center gap-2"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Save Profile
          </button>
        </form>
      </div>
    </AppShell>
  );
};

export const SettingsPage: React.FC = () => {
  const { firebaseUser, requestPasswordReset } = useAuth();
  const { isOnline, offlineReports } = useOfflineSync();
  const [msg, setMsg] = useState<string | null>(null);

  const handleResendVerification = async () => {
    if (!firebaseUser) return;
    await sendEmailVerification(firebaseUser);
    setMsg(`Verification email dispatched to ${firebaseUser.email}.`);
  };

  const handlePasswordReset = async () => {
    if (!firebaseUser?.email) return;
    await requestPasswordReset(firebaseUser.email);
    setMsg(`Password reset email sent to ${firebaseUser.email}.`);
  };

  return (
    <AppShell
      title="Application Settings"
      subtitle="PWA installation, offline synchronization, and account security controls."
    >
      <div className="max-w-2xl space-y-6">
        {msg && (
          <div className="p-4 rounded-lg bg-emerald-950/60 border border-emerald-800/70 text-xs text-emerald-200">
            {msg}
          </div>
        )}

        <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-6 space-y-3">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            {isOnline ? (
              <Wifi className="w-4 h-4 text-emerald-400" />
            ) : (
              <WifiOff className="w-4 h-4 text-amber-400" />
            )}
            Offline Capability &amp; Progressive Web App
          </h2>
          <p className="text-xs text-slate-300">
            Connectivity: <strong className="text-white">{isOnline ? 'Online' : 'Offline'}</strong> · Queued local drafts:{' '}
            <strong className="font-mono text-white">{offlineReports.length}</strong>
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <PWAInstallButton variant="dark" />
            <Link
              to="/report"
              className="text-xs font-semibold text-blue-400 hover:text-blue-300 hover:underline"
            >
              Open Offline Sync Queue
            </Link>
          </div>
        </div>

        <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-6 space-y-3">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Shield className="w-4 h-4 text-blue-400" />
            Account Verification &amp; Security
          </h2>
          <p className="text-xs text-slate-300">
            Email verification status:{' '}
            <strong className="text-white">
              {firebaseUser?.emailVerified ? 'Verified' : 'Pending Verification'}
            </strong>
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {!firebaseUser?.emailVerified && (
              <button
                type="button"
                onClick={handleResendVerification}
                className="px-3.5 py-2 rounded-lg border border-[#263C5E] bg-[#0B1628] text-xs font-semibold text-slate-200 hover:bg-[#162844]"
              >
                Resend Verification Email
              </button>
            )}
            <button
              type="button"
              onClick={handlePasswordReset}
              className="px-3.5 py-2 rounded-lg border border-[#263C5E] bg-[#0B1628] text-xs font-semibold text-slate-200 hover:bg-[#162844]"
            >
              Send Password Reset Email
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  );
};
