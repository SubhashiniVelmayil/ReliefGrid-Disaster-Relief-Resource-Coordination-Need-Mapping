import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useAuth } from './AuthContext';
import {
  generateClientReportId,
  getAllOfflineReports,
  removeOfflineReport,
  saveOfflineReport,
  updateOfflineReportStatus,
} from '../lib/offlineQueue';
import { submitEmergencyReport, type CreateReportInput } from '../lib/firestoreService';
import type { OfflineReportPayload } from '../types/domain';

interface OfflineSyncContextValue {
  isOnline: boolean;
  offlineReports: OfflineReportPayload[];
  isSyncing: boolean;
  queueReportOffline: (input: CreateReportInput) => Promise<OfflineReportPayload>;
  syncPendingReports: () => Promise<{ synced: number; failed: number }>;
  retrySingleReport: (clientReportId: string) => Promise<boolean>;
  deleteOfflineDraft: (clientReportId: string) => Promise<void>;
}

const OfflineSyncContext = createContext<OfflineSyncContextValue | null>(null);

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file for offline storage.'));
    reader.readAsDataURL(file);
  });
}

export const OfflineSyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isOnline = useOnlineStatus();
  const { firebaseUser, profile } = useAuth();
  const [offlineReports, setOfflineReports] = useState<OfflineReportPayload[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);

  const reloadQueue = useCallback(async () => {
    if (!firebaseUser) {
      setOfflineReports([]);
      return;
    }
    const items = await getAllOfflineReports(firebaseUser.uid);
    setOfflineReports(items);
  }, [firebaseUser]);

  useEffect(() => {
    reloadQueue();
  }, [reloadQueue]);

  const syncSingle = useCallback(
    async (item: OfflineReportPayload): Promise<boolean> => {
      if (!firebaseUser || !profile) return false;
      await updateOfflineReportStatus(item.clientReportId, 'Syncing');
      await reloadQueue();

      try {
        await submitEmergencyReport(firebaseUser.uid, profile.role, {
          title: item.title,
          disasterType: item.disasterType,
          description: item.description,
          affectedLocation: item.affectedLocation,
          state: item.state,
          district: item.district,
          villageTown: item.villageTown,
          latitude: item.latitude,
          longitude: item.longitude,
          affectedPeople: item.affectedPeople,
          severity: item.severity,
          requiredCategory: item.requiredCategory,
          requiredQuantity: item.requiredQuantity,
          contactInfo: item.contactInfo,
          photoDataUrl: item.photoDataUrl,
          clientReportId: item.clientReportId,
        });
        await updateOfflineReportStatus(item.clientReportId, 'Successfully Synced');
        await reloadQueue();
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Synchronization failed.';
        await updateOfflineReportStatus(item.clientReportId, 'Sync Failed', msg);
        await reloadQueue();
        return false;
      }
    },
    [firebaseUser, profile, reloadQueue]
  );

  const syncPendingReports = useCallback(async () => {
    if (!isOnline || !firebaseUser || !profile || isSyncing) {
      return { synced: 0, failed: 0 };
    }
    const items = await getAllOfflineReports(firebaseUser.uid);
    const pending = items.filter(
      (i) =>
        i.syncStatus === 'Saved Offline' ||
        i.syncStatus === 'Waiting to Sync' ||
        i.syncStatus === 'Sync Failed'
    );
    if (pending.length === 0) return { synced: 0, failed: 0 };

    setIsSyncing(true);
    let synced = 0;
    let failed = 0;
    try {
      for (const item of pending) {
        const ok = await syncSingle(item);
        if (ok) synced++;
        else failed++;
      }
    } finally {
      setIsSyncing(false);
    }
    return { synced, failed };
  }, [isOnline, firebaseUser, profile, isSyncing, syncSingle]);

  // Auto-sync when connectivity is restored
  useEffect(() => {
    if (isOnline && firebaseUser && profile) {
      syncPendingReports();
    }
  }, [isOnline, firebaseUser, profile, syncPendingReports]);

  const queueReportOffline = async (input: CreateReportInput): Promise<OfflineReportPayload> => {
    if (!firebaseUser) {
      throw new Error('Please sign in before saving an offline emergency report.');
    }
    let photoDataUrl = input.photoDataUrl;
    if (input.photoFile && !photoDataUrl) {
      photoDataUrl = await fileToDataUrl(input.photoFile);
    }

    const payload: OfflineReportPayload = {
      clientReportId: generateClientReportId(),
      title: input.title,
      disasterType: input.disasterType,
      description: input.description,
      affectedLocation: input.affectedLocation,
      state: input.state,
      district: input.district,
      villageTown: input.villageTown,
      latitude: input.latitude,
      longitude: input.longitude,
      affectedPeople: input.affectedPeople,
      severity: input.severity,
      requiredCategory: input.requiredCategory,
      requiredQuantity: input.requiredQuantity,
      contactInfo: input.contactInfo,
      photoDataUrl,
      createdBy: firebaseUser.uid,
      syncStatus: isOnline ? 'Waiting to Sync' : 'Saved Offline',
      createdAtIso: new Date().toISOString(),
      retryCount: 0,
    };

    await saveOfflineReport(payload);
    await reloadQueue();
    return payload;
  };

  const retrySingleReport = async (clientReportId: string): Promise<boolean> => {
    if (!isOnline || !firebaseUser || !profile) return false;
    const items = await getAllOfflineReports(firebaseUser.uid);
    const target = items.find((i) => i.clientReportId === clientReportId);
    if (!target) return false;
    setIsSyncing(true);
    try {
      return await syncSingle(target);
    } finally {
      setIsSyncing(false);
    }
  };

  const deleteOfflineDraft = async (clientReportId: string) => {
    await removeOfflineReport(clientReportId);
    await reloadQueue();
  };

  return (
    <OfflineSyncContext.Provider
      value={{
        isOnline,
        offlineReports,
        isSyncing,
        queueReportOffline,
        syncPendingReports,
        retrySingleReport,
        deleteOfflineDraft,
      }}
    >
      {children}
    </OfflineSyncContext.Provider>
  );
};

export function useOfflineSync() {
  const ctx = useContext(OfflineSyncContext);
  if (!ctx) throw new Error('useOfflineSync must be used inside OfflineSyncProvider');
  return ctx;
}
