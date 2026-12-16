import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CloudOff,
  Loader2,
  MapPin,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../contexts/AuthContext';
import { useOfflineSync } from '../contexts/OfflineSyncContext';
import { submitEmergencyReport } from '../lib/firestoreService';
import {
  DisasterType,
  ResourceCategory,
  SeverityLevel,
} from '../types/domain';
import {
  VALIDATION_LIMITS,
  validateCoordinates,
} from '../lib/validationConstants';

export const EmergencyReportPage: React.FC = () => {
  const { firebaseUser, profile } = useAuth();
  const {
    isOnline,
    offlineReports,
    isSyncing,
    queueReportOffline,
    syncPendingReports,
    retrySingleReport,
    deleteOfflineDraft,
  } = useOfflineSync();

  const [title, setTitle] = useState('');
  const [disasterType, setDisasterType] = useState<DisasterType>(DisasterType.FLOOD);
  const [description, setDescription] = useState('');
  const [affectedLocation, setAffectedLocation] = useState('');
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [villageTown, setVillageTown] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [affectedPeople, setAffectedPeople] = useState('');
  const [severity, setSeverity] = useState<SeverityLevel>(SeverityLevel.HIGH);
  const [requiredCategory, setRequiredCategory] = useState<ResourceCategory>(
    ResourceCategory.DRINKING_WATER
  );
  const [requiredQuantity, setRequiredQuantity] = useState('');
  const [contactInfo, setContactInfo] = useState(profile?.phone || '');
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  const [gpsStatus, setGpsStatus] = useState<'idle' | 'locating' | 'ready' | 'manual'>('idle');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{
    mode: 'online' | 'offline';
    id: string;
  } | null>(null);

  const requestGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('manual');
      return;
    }
    setGpsStatus('locating');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
        setGpsStatus('ready');
      },
      () => {
        setGpsStatus('manual');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  useEffect(() => {
    requestGps();
  }, []);

  useEffect(() => {
    if (profile?.phone && !contactInfo) {
      setContactInfo(profile.phone);
    }
  }, [profile, contactInfo]);

  const validateForm = (): string | null => {
    if (title.trim().length < VALIDATION_LIMITS.REPORT_TITLE_MIN) {
      return 'Report title must be at least 3 characters.';
    }
    if (description.trim().length < VALIDATION_LIMITS.REPORT_DESC_MIN) {
      return 'Description must be at least 10 characters with actionable situation details.';
    }
    if (affectedLocation.trim().length < VALIDATION_LIMITS.LOCATION_MIN) {
      return 'Affected location is required.';
    }
    if (state.trim().length < 2 || district.trim().length < 2 || villageTown.trim().length < 2) {
      return 'State, District, and Village / Town are all required.';
    }
    const lat = Number(latitude);
    const lng = Number(longitude);
    const coordErr = validateCoordinates(lat, lng);
    if (coordErr) return coordErr;

    const people = Number(affectedPeople);
    if (!Number.isFinite(people) || people < 1) {
      return 'Affected people must be at least 1.';
    }
    const qty = Number(requiredQuantity);
    if (!Number.isFinite(qty) || qty < 1) {
      return 'Required quantity must be at least 1.';
    }
    if (contactInfo.trim().length < VALIDATION_LIMITS.CONTACT_MIN) {
      return 'Contact phone or email is required.';
    }
    return null;
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setAffectedLocation('');
    setState('');
    setDistrict('');
    setVillageTown('');
    setAffectedPeople('');
    setRequiredQuantity('');
    setPhotoFile(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setConfirmation(null);

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }
    if (!firebaseUser || !profile) {
      setError('You must be signed in to submit an emergency report.');
      return;
    }

    const payload = {
      title: title.trim(),
      disasterType,
      description: description.trim(),
      affectedLocation: affectedLocation.trim(),
      state: state.trim(),
      district: district.trim(),
      villageTown: villageTown.trim(),
      latitude: Number(latitude),
      longitude: Number(longitude),
      affectedPeople: Math.floor(Number(affectedPeople)),
      severity,
      requiredCategory,
      requiredQuantity: Math.floor(Number(requiredQuantity)),
      contactInfo: contactInfo.trim(),
      photoFile,
    };

    setSubmitting(true);
    try {
      if (!isOnline) {
        const queued = await queueReportOffline(payload);
        setConfirmation({ mode: 'offline', id: queued.clientReportId });
        resetForm();
      } else {
        try {
          const result = await submitEmergencyReport(firebaseUser.uid, profile.role, payload);
          setConfirmation({ mode: 'online', id: result.reportCode });
          resetForm();
        } catch (err) {
          // If network dropped mid-submit, fall back safely to IndexedDB offline queue
          if (!navigator.onLine) {
            const queued = await queueReportOffline(payload);
            setConfirmation({ mode: 'offline', id: queued.clientReportId });
            resetForm();
          } else {
            throw err;
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit emergency report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Emergency Reporting"
      subtitle="Submit GPS-verified emergency needs with automatic offline IndexedDB queuing."
    >
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Form Column */}
        <div className="lg:col-span-8 bg-[#0F1D32] border border-[#1E3150] rounded-xl p-6 sm:p-8">
          {!isOnline && (
            <div className="mb-6 p-4 rounded-lg bg-amber-950/60 border border-amber-800/70 text-xs text-amber-200 flex items-start gap-2.5">
              <CloudOff className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              <div>
                <strong>Offline Mode Active:</strong> Your report will be stored securely in local
                IndexedDB and automatically synchronized with Firestore once internet access
                returns.
              </div>
            </div>
          )}

          {error && (
            <div className="mb-6 p-4 rounded-lg bg-red-950/60 border border-red-800/70 text-xs text-red-200 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          {confirmation && (
            <div
              className={`mb-6 p-4 rounded-lg border text-xs flex items-start gap-2.5 ${
                confirmation.mode === 'online'
                  ? 'bg-emerald-950/60 border-emerald-800/70 text-emerald-200'
                  : 'bg-amber-950/60 border-amber-800/70 text-amber-200'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                {confirmation.mode === 'online' ? (
                  <>
                    <strong>Report Confirmed in Firestore:</strong> Unique Report ID{' '}
                    <span className="font-mono font-bold">{confirmation.id}</span> is now queued
                    for administrator verification.
                  </>
                ) : (
                  <>
                    <strong>Saved Offline (Not Yet Synced to Server):</strong> Draft{' '}
                    <span className="font-mono font-bold">{confirmation.id}</span> is preserved in
                    IndexedDB and will upload automatically when connectivity is restored.
                  </>
                )}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Report Title
                </label>
                <input
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.REPORT_TITLE_MAX}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Drinking water shortage at Riverbank Ward 4"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Disaster Type
                </label>
                <select
                  value={disasterType}
                  onChange={(e) => setDisasterType(e.target.value as DisasterType)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 focus:outline-none focus:border-slate-300"
                >
                  {Object.values(DisasterType).map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Emergency Severity
                </label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as SeverityLevel)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 focus:outline-none focus:border-slate-300"
                >
                  {Object.values(SeverityLevel).map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Situation Description
              </label>
              <textarea
                rows={4}
                required
                maxLength={VALIDATION_LIMITS.REPORT_DESC_MAX}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe current conditions, access routes, water/medical urgency, and vulnerable groups."
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Affected Location / Landmark
                </label>
                <input
                  type="text"
                  required
                  value={affectedLocation}
                  onChange={(e) => setAffectedLocation(e.target.value)}
                  placeholder="e.g. Primary School Relief Camp, East Embankment"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">State</label>
                <input
                  type="text"
                  required
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  placeholder="e.g. Odisha"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  District
                </label>
                <input
                  type="text"
                  required
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="e.g. Kendrapara"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Village / Town
                </label>
                <input
                  type="text"
                  required
                  value={villageTown}
                  onChange={(e) => setVillageTown(e.target.value)}
                  placeholder="e.g. Rajnagar"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Affected People Count
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={affectedPeople}
                  onChange={(e) => setAffectedPeople(e.target.value)}
                  placeholder="Estimated number of individuals"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 font-mono tabular-nums focus:outline-none focus:border-slate-300"
                />
              </div>
            </div>

            {/* GPS Coordinates */}
            <div className="p-4 rounded-lg bg-[#0B1628] border border-[#1E3150] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-200">
                  GPS Coordinates{' '}
                  <span className="font-normal text-slate-400">
                    (
                    {gpsStatus === 'locating'
                      ? 'Acquiring browser GPS...'
                      : gpsStatus === 'ready'
                      ? 'GPS captured'
                      : 'Enter coordinates manually if GPS unavailable'}
                    )
                  </span>
                </span>
                <button
                  type="button"
                  onClick={requestGps}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#263C5E] bg-[#0F1D32] text-xs font-semibold text-slate-200 hover:bg-[#162844]"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  Use Current GPS
                </button>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Latitude (-90 to 90)
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    placeholder="20.573100"
                    className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 font-mono tabular-nums focus:outline-none focus:border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Longitude (-180 to 180)
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    placeholder="86.784500"
                    className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 font-mono tabular-nums focus:outline-none focus:border-slate-300"
                  />
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Required Resource Category
                </label>
                <select
                  value={requiredCategory}
                  onChange={(e) => setRequiredCategory(e.target.value as ResourceCategory)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 focus:outline-none focus:border-slate-300"
                >
                  {Object.values(ResourceCategory).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Required Quantity
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={requiredQuantity}
                  onChange={(e) => setRequiredQuantity(e.target.value)}
                  placeholder="Units needed"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 font-mono tabular-nums focus:outline-none focus:border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  On-Site Contact Information
                </label>
                <input
                  type="text"
                  required
                  value={contactInfo}
                  onChange={(e) => setContactInfo(e.target.value)}
                  placeholder="Phone or radio contact"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Supporting Photograph (Optional)
                </label>
                <label className="flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-[#263C5E] bg-[#091322] text-xs text-slate-300 cursor-pointer hover:bg-[#142540]">
                  <span className="truncate">
                    {photoFile ? photoFile.name : 'Choose image file (JPG/PNG)'}
                  </span>
                  <Upload className="w-4 h-4 shrink-0 text-slate-400 ml-2" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                  />
                </label>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 rounded-lg bg-red-700 hover:bg-red-600 disabled:opacity-60 text-white text-sm font-semibold transition-colors inline-flex items-center gap-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {isOnline ? 'Submit Emergency Report' : 'Save Report Offline'}
              </button>
            </div>
          </form>
        </div>

        {/* Offline Sync Queue Column */}
        <div className="lg:col-span-4 bg-[#0F1D32] border border-[#1E3150] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-white">Offline Sync Queue</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                IndexedDB storage · Persists across page refresh
              </p>
            </div>
            <button
              type="button"
              disabled={!isOnline || isSyncing}
              onClick={() => syncPendingReports()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#263C5E] bg-[#0B1628] text-xs font-semibold text-slate-200 hover:bg-[#162844] disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              Sync All
            </button>
          </div>

          {offlineReports.length === 0 ? (
            <div className="py-8 text-center border border-dashed border-[#1E3150] rounded-lg text-xs text-slate-400">
              No offline emergency drafts stored on this device.
            </div>
          ) : (
            <div className="space-y-3">
              {offlineReports.map((item) => (
                <div
                  key={item.clientReportId}
                  className="p-3.5 rounded-lg border border-[#1E3150] bg-[#0B1628] space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{item.title}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {item.villageTown} · {item.requiredQuantity} {item.requiredCategory}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[#192944]">
                    <span
                      className={`font-semibold ${
                        item.syncStatus === 'Successfully Synced'
                          ? 'text-emerald-400'
                          : item.syncStatus === 'Sync Failed'
                          ? 'text-red-400'
                          : 'text-amber-400'
                      }`}
                    >
                      {item.syncStatus}
                    </span>
                    <div className="flex items-center gap-2">
                      {item.syncStatus !== 'Successfully Synced' && isOnline && (
                        <button
                          type="button"
                          onClick={() => retrySingleReport(item.clientReportId)}
                          className="font-semibold text-blue-400 hover:underline"
                        >
                          Retry
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteOfflineDraft(item.clientReportId)}
                        className="text-slate-400 hover:text-red-400"
                        aria-label="Remove offline entry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {item.errorMessage && (
                    <p className="text-[11px] text-red-400">{item.errorMessage}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
};
