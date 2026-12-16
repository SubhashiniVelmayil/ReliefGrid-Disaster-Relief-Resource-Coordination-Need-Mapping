import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ClipboardList, MapPin, Truck } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../contexts/AuthContext';
import { useReliefData } from '../contexts/ReliefDataContext';
import { type AvailabilityStatus, TaskStatus } from '../types/domain';

export const VolunteerDashboard: React.FC = () => {
  const { firebaseUser, profile, updateOwnProfile } = useAuth();
  const { tasks, deliveries } = useReliefData();

  const [skillsInput, setSkillsInput] = useState((profile?.skills || []).join(', '));
  const [availability, setAvailability] = useState<AvailabilityStatus>(
    profile?.availability || 'Available'
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const stats = useMemo(() => {
    const uid = firebaseUser?.uid;
    const available = tasks.filter((t) => t.status === TaskStatus.AVAILABLE).length;
    const assigned = tasks.filter(
      (t) => t.assignedTo === uid && t.status === TaskStatus.ASSIGNED
    ).length;
    const acceptedOrActive = tasks.filter(
      (t) =>
        t.assignedTo === uid &&
        (t.status === TaskStatus.ACCEPTED || t.status === TaskStatus.IN_PROGRESS)
    ).length;
    const completed = tasks.filter(
      (t) => t.assignedTo === uid && t.status === TaskStatus.COMPLETED
    ).length;
    return { available, assigned, acceptedOrActive, completed };
  }, [tasks, firebaseUser]);

  const handleSaveVolunteerProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setSavedMsg(null);
    try {
      await updateOwnProfile({
        availability,
        skills: skillsInput
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 10),
      });
      setSavedMsg('Volunteer availability and skills updated.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleShareLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(async (pos) => {
      await updateOwnProfile({
        currentLat: Number(pos.coords.latitude.toFixed(6)),
        currentLng: Number(pos.coords.longitude.toFixed(6)),
      });
      setSavedMsg('Current field GPS coordinates updated.');
    });
  };

  return (
    <AppShell
      title="Volunteer Operations Hub"
      subtitle="Manage field availability, claim open relief tasks, and confirm deliveries."
    >
      <div className="space-y-6">
        {/* Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-5">
            <p className="text-xs font-medium text-slate-400">Available Open Tasks</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-white">
              {stats.available}
            </p>
          </div>
          <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-5">
            <p className="text-xs font-medium text-slate-400">Assigned To You</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-red-400">
              {stats.assigned}
            </p>
          </div>
          <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-5">
            <p className="text-xs font-medium text-slate-400">Accepted / Active</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-blue-400">
              {stats.acceptedOrActive}
            </p>
          </div>
          <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-5">
            <p className="text-xs font-medium text-slate-400">Completed Missions</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-400">
              {stats.completed}
            </p>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Volunteer Profile & Readiness */}
          <div className="lg:col-span-5 bg-[#0F1D32] border border-[#1E3150] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">Field Readiness Profile</h2>
              <button
                type="button"
                onClick={handleShareLocation}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-400 hover:text-blue-300 hover:underline"
              >
                <MapPin className="w-3.5 h-3.5" />
                Update GPS
              </button>
            </div>

            {savedMsg && (
              <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-800/70 text-xs text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                {savedMsg}
              </div>
            )}

            <form onSubmit={handleSaveVolunteerProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Availability Status
                </label>
                <select
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value as AvailabilityStatus)}
                  className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 focus:outline-none focus:border-slate-300"
                >
                  <option value="Available">Available</option>
                  <option value="On Mission">On Mission</option>
                  <option value="Unavailable">Unavailable</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Field Skills (Comma-separated)
                </label>
                <input
                  type="text"
                  value={skillsInput}
                  onChange={(e) => setSkillsInput(e.target.value)}
                  placeholder="First Aid, Boat Rescue, Logistics, Medical"
                  className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
                />
              </div>

              {profile?.currentLat !== undefined && profile?.currentLng !== undefined && (
                <p className="text-xs font-mono text-slate-400">
                  Last GPS: {profile.currentLat}, {profile.currentLng}
                </p>
              )}

              <button
                type="submit"
                disabled={savingProfile}
                className="px-4 py-2 rounded-lg bg-white text-[#08111F] text-xs font-semibold hover:bg-slate-200"
              >
                Save Readiness
              </button>
            </form>
          </div>

          {/* Active Tasks & Deliveries */}
          <div className="lg:col-span-7 bg-[#0F1D32] border border-[#1E3150] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">Your Missions &amp; Convoys</h2>
              <div className="flex items-center gap-3 text-xs font-semibold">
                <Link to="/tasks" className="text-blue-400 hover:text-blue-300 hover:underline inline-flex items-center gap-1">
                  <ClipboardList className="w-3.5 h-3.5" />
                  All Tasks
                </Link>
                <Link to="/deliveries" className="text-blue-400 hover:text-blue-300 hover:underline inline-flex items-center gap-1">
                  <Truck className="w-3.5 h-3.5" />
                  Deliveries ({deliveries.length})
                </Link>
              </div>
            </div>

            {tasks.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-[#1E3150] rounded-lg text-xs text-slate-400">
                No tasks currently assigned or open. Check back or report an urgent incident in your
                area.
              </div>
            ) : (
              <div className="divide-y divide-[#192944]">
                {tasks.slice(0, 6).map((t) => (
                  <div key={t.id} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-white">{t.title}</p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {t.locationName} · {t.priority} Priority
                      </p>
                    </div>
                    <Link
                      to="/tasks"
                      className="text-xs font-semibold text-blue-400 hover:underline shrink-0"
                    >
                      {t.status}
                    </Link>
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
