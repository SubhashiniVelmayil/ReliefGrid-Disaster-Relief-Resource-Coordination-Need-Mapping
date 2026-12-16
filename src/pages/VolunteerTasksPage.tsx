import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Plus,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../contexts/AuthContext';
import { useReliefData } from '../contexts/ReliefDataContext';
import {
  createVolunteerTask,
  fetchAllUsersForAdmin,
  updateVolunteerTaskStatus,
} from '../lib/firestoreService';
import {
  SeverityLevel,
  TaskStatus,
  type UserProfile,
  UserRole,
  type VolunteerTask,
} from '../types/domain';
import { validateCoordinates } from '../lib/validationConstants';

export const VolunteerTasksPage: React.FC = () => {
  const { firebaseUser, profile } = useAuth();
  const { tasks } = useReliefData();

  const [volunteers, setVolunteers] = useState<UserProfile[]>([]);
  const [showCreate, setShowCreate] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [locationName, setLocationName] = useState('');
  const [latitude, setLatitude] = useState('20.5731');
  const [longitude, setLongitude] = useState('86.7845');
  const [skillsText, setSkillsText] = useState('Logistics, First Aid');
  const [priority, setPriority] = useState<SeverityLevel>(SeverityLevel.HIGH);
  const [assignedTo, setAssignedTo] = useState('unassigned');

  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = profile?.role === UserRole.ADMIN;

  useEffect(() => {
    if (!isAdmin) return;
    fetchAllUsersForAdmin()
      .then((users) => setVolunteers(users.filter((u) => u.role === UserRole.VOLUNTEER)))
      .catch(() => {});
  }, [isAdmin]);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !isAdmin) return;
    setError(null);
    const lat = Number(latitude);
    const lng = Number(longitude);
    const coordErr = validateCoordinates(lat, lng);
    if (coordErr) {
      setError(coordErr);
      return;
    }

    const vol = volunteers.find((v) => v.uid === assignedTo);
    setSubmitting(true);
    try {
      await createVolunteerTask(firebaseUser.uid, {
        title: title.trim(),
        description: description.trim(),
        locationName: locationName.trim(),
        latitude: lat,
        longitude: lng,
        requiredSkills: skillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 10),
        priority,
        assignedTo,
        assignedToName: vol ? vol.fullName : 'Open Pool',
      });
      setShowCreate(false);
      setTitle('');
      setDescription('');
      setLocationName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create task.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (task: VolunteerTask, nextStatus: TaskStatus) => {
    if (!firebaseUser || !profile) return;
    setError(null);
    setBusyId(task.id);
    try {
      await updateVolunteerTaskStatus(
        firebaseUser.uid,
        profile.fullName,
        task,
        nextStatus,
        notesById[task.id] || task.progressNotes
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update task.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell
      title="Volunteer Coordination & Tasks"
      subtitle="Assign field missions, claim open tasks, and track live deployment progress."
    >
      <div className="space-y-6">
        {isAdmin && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowCreate(!showCreate)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white text-[#08111F] text-xs font-semibold hover:bg-slate-200"
            >
              <Plus className="w-4 h-4" />
              {showCreate ? 'Close Task Form' : 'Create & Assign Task'}
            </button>
          </div>
        )}

        {error && (
          <div className="p-4 rounded-lg bg-red-950/60 border border-red-800/70 text-xs text-red-200 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {showCreate && isAdmin && (
          <form
            onSubmit={handleCreateTask}
            className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-6 grid sm:grid-cols-2 gap-4"
          >
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-300 mb-1">Task Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Deploy medical relief kit convoy to Ward 3"
                className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Mission Instructions
              </label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detailed field instructions, safety notes, and contact points."
                className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Location Name
              </label>
              <input
                type="text"
                required
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                placeholder="Village, District"
                className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Assign Volunteer
              </label>
              <select
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 focus:outline-none focus:border-slate-300"
              >
                <option value="unassigned">Open Volunteer Pool (Available)</option>
                {volunteers.map((v) => (
                  <option key={v.uid} value={v.uid}>
                    {v.fullName} ({v.availability || 'Available'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as SeverityLevel)}
                className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 focus:outline-none focus:border-slate-300"
              >
                {Object.values(SeverityLevel).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Required Skills (Comma-separated)
              </label>
              <input
                type="text"
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 focus:outline-none focus:border-slate-300"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Latitude</label>
              <input
                type="number"
                step="any"
                required
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 font-mono tabular-nums focus:outline-none focus:border-slate-300"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Longitude</label>
              <input
                type="number"
                step="any"
                required
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 font-mono tabular-nums focus:outline-none focus:border-slate-300"
              />
            </div>

            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-lg bg-white text-[#08111F] text-sm font-semibold hover:bg-slate-200 inline-flex items-center gap-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Publish Task
              </button>
            </div>
          </form>
        )}

        {/* Tasks List */}
        {tasks.length === 0 ? (
          <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-12 text-center">
            <ClipboardList className="w-8 h-8 text-slate-500 mx-auto mb-3" />
            <p className="text-sm font-semibold text-white">No volunteer tasks active</p>
            <p className="text-xs text-slate-400 mt-1">
              Tasks assigned by coordinators or open pool missions will appear here.
            </p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {tasks.map((task) => {
              const isMine = task.assignedTo === firebaseUser?.uid;
              const isTerminal =
                task.status === TaskStatus.COMPLETED || task.status === TaskStatus.CANCELLED;

              return (
                <div
                  key={task.id}
                  className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                      <span>
                        {task.priority} Priority · {task.locationName}
                      </span>
                      <span
                        className={`font-semibold ${
                          task.status === TaskStatus.COMPLETED
                            ? 'text-emerald-400'
                            : task.status === TaskStatus.CANCELLED
                            ? 'text-slate-500'
                            : 'text-blue-400'
                        }`}
                      >
                        {task.status}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-white">{task.title}</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">{task.description}</p>

                    <div className="text-xs text-slate-400 pt-1">
                      Assigned: <strong className="text-slate-200">{task.assignedToName}</strong>
                      {task.requiredSkills.length > 0 && (
                        <> · Skills: {task.requiredSkills.join(', ')}</>
                      )}
                    </div>
                  </div>

                  {!isTerminal && (isMine || task.status === TaskStatus.AVAILABLE || isAdmin) && (
                    <div className="pt-3 border-t border-[#192944] space-y-3">
                      {(isMine || isAdmin) && (
                        <input
                          type="text"
                          value={notesById[task.id] ?? task.progressNotes}
                          onChange={(e) =>
                            setNotesById((prev) => ({ ...prev, [task.id]: e.target.value }))
                          }
                          placeholder="Field progress update..."
                          className="w-full px-3 py-1.5 rounded-lg bg-[#091322] border border-[#263C5E] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
                        />
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        {task.status === TaskStatus.AVAILABLE &&
                          profile?.role === UserRole.VOLUNTEER && (
                            <button
                              type="button"
                              disabled={busyId === task.id}
                              onClick={() => handleStatusChange(task, TaskStatus.ASSIGNED)}
                              className="px-3 py-1.5 rounded-lg bg-white text-[#08111F] text-xs font-semibold hover:bg-slate-200"
                            >
                              Claim Task
                            </button>
                          )}

                        {isMine && task.status === TaskStatus.ASSIGNED && (
                          <>
                            <button
                              type="button"
                              disabled={busyId === task.id}
                              onClick={() => handleStatusChange(task, TaskStatus.ACCEPTED)}
                              className="px-3 py-1.5 rounded-lg bg-white text-[#08111F] text-xs font-semibold hover:bg-slate-200"
                            >
                              Accept Task
                            </button>
                            <button
                              type="button"
                              disabled={busyId === task.id}
                              onClick={() => handleStatusChange(task, TaskStatus.AVAILABLE)}
                              className="px-3 py-1.5 rounded-lg border border-[#263C5E] bg-[#0B1628] text-slate-200 text-xs font-semibold hover:bg-[#162844]"
                            >
                              Reject / Release
                            </button>
                          </>
                        )}

                        {isMine && task.status === TaskStatus.ACCEPTED && (
                          <button
                            type="button"
                            disabled={busyId === task.id}
                            onClick={() => handleStatusChange(task, TaskStatus.IN_PROGRESS)}
                            className="px-3 py-1.5 rounded-lg bg-white text-[#08111F] text-xs font-semibold hover:bg-slate-200"
                          >
                            Start Mission
                          </button>
                        )}

                        {(isMine || isAdmin) &&
                          (task.status === TaskStatus.ACCEPTED ||
                            task.status === TaskStatus.IN_PROGRESS) && (
                            <button
                              type="button"
                              disabled={busyId === task.id}
                              onClick={() => handleStatusChange(task, TaskStatus.COMPLETED)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-600"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Mark Completed
                            </button>
                          )}

                        {isAdmin && (
                          <button
                            type="button"
                            disabled={busyId === task.id}
                            onClick={() => handleStatusChange(task, TaskStatus.CANCELLED)}
                            className="px-3 py-1.5 rounded-lg border border-red-800/70 bg-red-950/40 text-red-400 text-xs font-semibold hover:bg-red-950/70"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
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
