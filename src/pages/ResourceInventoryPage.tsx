import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Edit3,
  Loader2,
  MapPin,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../contexts/AuthContext';
import { useReliefData } from '../contexts/ReliefDataContext';
import {
  createResourceRecord,
  deleteResourceRecord,
  updateResourceRecord,
} from '../lib/firestoreService';
import {
  type ReliefResource,
  ResourceCategory,
  UserRole,
} from '../types/domain';
import { validateCoordinates } from '../lib/validationConstants';

export const ResourceInventoryPage: React.FC = () => {
  const { firebaseUser, profile } = useAuth();
  const { resources, allocations } = useReliefData();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [editing, setEditing] = useState<ReliefResource | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<ResourceCategory>(ResourceCategory.DRINKING_WATER);
  const [totalQuantity, setTotalQuantity] = useState('');
  const [availableQuantity, setAvailableQuantity] = useState('');
  const [unit, setUnit] = useState('units');
  const [donorOrg, setDonorOrg] = useState(profile?.organizationName || '');
  const [storageLocation, setStorageLocation] = useState('');
  const [storageLat, setStorageLat] = useState('');
  const [storageLng, setStorageLng] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [description, setDescription] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canManage = profile?.role === UserRole.ADMIN || profile?.role === UserRole.NGO;

  const filteredResources = useMemo(() => {
    return resources.filter((r) => {
      if (categoryFilter !== 'ALL' && r.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          r.name.toLowerCase().includes(q) ||
          r.donorOrg.toLowerCase().includes(q) ||
          r.storageLocation.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [resources, categoryFilter, search]);

  const openCreateForm = () => {
    setEditing(null);
    setName('');
    setCategory(ResourceCategory.DRINKING_WATER);
    setTotalQuantity('');
    setAvailableQuantity('');
    setUnit('units');
    setDonorOrg(profile?.organizationName || '');
    setStorageLocation('');
    setStorageLat('');
    setStorageLng('');
    setExpiryDate('');
    setDescription('');
    setError(null);
    setShowForm(true);
  };

  const openEditForm = (res: ReliefResource) => {
    setEditing(res);
    setName(res.name);
    setCategory(res.category);
    setTotalQuantity(String(res.totalQuantity));
    setAvailableQuantity(String(res.availableQuantity));
    setUnit(res.unit);
    setDonorOrg(res.donorOrg);
    setStorageLocation(res.storageLocation);
    setStorageLat(String(res.storageLat));
    setStorageLng(String(res.storageLng));
    setExpiryDate(res.expiryDate || '');
    setDescription(res.description || '');
    setError(null);
    setShowForm(true);
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setStorageLat(pos.coords.latitude.toFixed(6));
      setStorageLng(pos.coords.longitude.toFixed(6));
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!firebaseUser || !profile) return;

    const total = Math.floor(Number(totalQuantity));
    const avail = editing ? Math.floor(Number(availableQuantity)) : total;
    if (!Number.isFinite(total) || total < 0 || !Number.isFinite(avail) || avail < 0) {
      setError('Quantities cannot be negative.');
      return;
    }
    if (avail > total) {
      setError('Available quantity cannot exceed total registered quantity.');
      return;
    }
    const lat = Number(storageLat);
    const lng = Number(storageLng);
    const coordErr = validateCoordinates(lat, lng);
    if (coordErr) {
      setError(coordErr);
      return;
    }
    if (donorOrg.trim().length < 2) {
      setError('Donor organization name is required.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        category,
        totalQuantity: total,
        availableQuantity: avail,
        unit: unit.trim(),
        donorOrg: donorOrg.trim(),
        storageLocation: storageLocation.trim(),
        storageLat: lat,
        storageLng: lng,
        expiryDate: expiryDate.trim(),
        description: description.trim(),
      };
      if (editing) {
        await updateResourceRecord(firebaseUser.uid, editing.id, payload);
      } else {
        await createResourceRecord(firebaseUser.uid, profile.role, payload);
      }
      setShowForm(false);
      setEditing(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save resource.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (res: ReliefResource) => {
    if (res.availableQuantity !== res.totalQuantity && profile?.role !== UserRole.ADMIN) {
      setError('Cannot delete resource with active allocations.');
      return;
    }
    try {
      await deleteResourceRecord(res.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete resource.');
    }
  };

  return (
    <AppShell
      title="Resource Inventory"
      subtitle="Manage emergency relief stockpiles, storage depots, and expiry tracking."
    >
      <div className="space-y-6">
        {/* Toolbar */}
        <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
            <div className="relative flex-1 max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search item, donor, depot..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-xs text-slate-100 font-medium focus:outline-none focus:border-slate-300"
            >
              <option value="ALL">All Categories</option>
              {Object.values(ResourceCategory).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {canManage && (
            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white text-[#08111F] text-xs font-semibold hover:bg-slate-200 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Register Resource
            </button>
          )}
        </div>

        {error && (
          <div className="p-4 rounded-lg bg-red-950/60 border border-red-800/70 text-xs text-red-200 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Create / Edit Modal Panel */}
        {showForm && canManage && (
          <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-white">
                {editing ? `Edit Resource: ${editing.name}` : 'Register New Relief Resource'}
              </h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="text-xs font-semibold text-slate-400 hover:text-white"
              >
                Cancel
              </button>
            </div>

            <form onSubmit={handleSave} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Resource Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Packaged Water (20L)"
                  className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ResourceCategory)}
                  className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 focus:outline-none focus:border-slate-300"
                >
                  {Object.values(ResourceCategory).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Donor Organization
                </label>
                <input
                  type="text"
                  required
                  value={donorOrg}
                  onChange={(e) => setDonorOrg(e.target.value)}
                  placeholder="NGO or supplier name"
                  className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Total Quantity
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={totalQuantity}
                  onChange={(e) => setTotalQuantity(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 font-mono tabular-nums focus:outline-none focus:border-slate-300"
                />
              </div>

              {editing && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Available Stock
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={availableQuantity}
                    onChange={(e) => setAvailableQuantity(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 font-mono tabular-nums focus:outline-none focus:border-slate-300"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Unit</label>
                <input
                  type="text"
                  required
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="cases, kits, packets"
                  className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Storage Depot Location
                </label>
                <input
                  type="text"
                  required
                  value={storageLocation}
                  onChange={(e) => setStorageLocation(e.target.value)}
                  placeholder="Warehouse address or city"
                  className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-300">Storage Latitude</label>
                  <button
                    type="button"
                    onClick={useCurrentLocation}
                    className="text-[11px] font-semibold text-blue-400 hover:underline inline-flex items-center gap-1"
                  >
                    <MapPin className="w-3 h-3" />
                    GPS
                  </button>
                </div>
                <input
                  type="number"
                  step="any"
                  required
                  value={storageLat}
                  onChange={(e) => setStorageLat(e.target.value)}
                  placeholder="20.4625"
                  className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 font-mono tabular-nums focus:outline-none focus:border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Storage Longitude
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={storageLng}
                  onChange={(e) => setStorageLng(e.target.value)}
                  placeholder="85.8830"
                  className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 font-mono tabular-nums focus:outline-none focus:border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Expiry Date (Optional)
                </label>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 focus:outline-none focus:border-slate-300"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Description / Handling Notes
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Packaging, cold-chain, or transport specifications"
                  className="w-full px-3 py-2 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3 flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-lg bg-white text-[#08111F] text-sm font-semibold hover:bg-slate-200 inline-flex items-center gap-2"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editing ? 'Save Stock Updates' : 'Save Resource'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Inventory Table */}
        <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1E3150] bg-[#0B1628] text-[11px] font-semibold text-slate-400">
                  <th className="py-3 px-4">Resource &amp; Donor</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Depot Location</th>
                  <th className="py-3 px-4 text-right">Available</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4">Expiry</th>
                  {canManage && <th className="py-3 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#192944] text-sm">
                {filteredResources.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canManage ? 7 : 6}
                      className="py-10 text-center text-xs text-slate-400"
                    >
                      No resources registered in Firestore for the selected filters.
                    </td>
                  </tr>
                ) : (
                  filteredResources.map((res) => {
                    const isOwnerOrAdmin =
                      profile?.role === UserRole.ADMIN || res.ownerUid === firebaseUser?.uid;
                    const allocCount = allocations.filter((a) => a.resourceId === res.id).length;

                    return (
                      <tr key={res.id} className="hover:bg-[#142540]">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-white">{res.name}</div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            {res.donorOrg}
                            {allocCount > 0 ? ` · ${allocCount} allocation(s)` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-300">{res.category}</td>
                        <td className="py-3 px-4 text-xs text-slate-400">{res.storageLocation}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-white">
                          {res.availableQuantity.toLocaleString()} {res.unit}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-400">
                          {res.totalQuantity.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 text-xs font-mono text-slate-400">
                          {res.expiryDate || 'None'}
                        </td>
                        {canManage && (
                          <td className="py-3 px-4 text-right">
                            {isOwnerOrAdmin ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openEditForm(res)}
                                  className="p-1.5 rounded-md border border-[#263C5E] bg-[#0B1628] text-slate-200 hover:bg-[#162844]"
                                  aria-label={`Edit ${res.name}`}
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDelete(res)}
                                  className="p-1.5 rounded-md border border-[#263C5E] bg-[#0B1628] text-red-400 hover:bg-red-950/60"
                                  aria-label={`Delete ${res.name}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-500">Read only</span>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
};
