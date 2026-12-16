import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { OfflineReportPayload, OfflineSyncStatus } from '../types/domain';

interface ReliefGridOfflineDB extends DBSchema {
  pendingReports: {
    key: string;
    value: OfflineReportPayload;
    indexes: {
      'by-status': OfflineSyncStatus;
      'by-user': string;
    };
  };
}

const DB_NAME = 'reliefgrid_offline_db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<ReliefGridOfflineDB>> | null = null;

function getOfflineDb() {
  if (!dbPromise) {
    dbPromise = openDB<ReliefGridOfflineDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        const store = db.createObjectStore('pendingReports', {
          keyPath: 'clientReportId',
        });
        store.createIndex('by-status', 'syncStatus');
        store.createIndex('by-user', 'createdBy');
      },
    });
  }
  return dbPromise;
}

export function generateClientReportId(): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `offline_${random}`;
}

export async function saveOfflineReport(report: OfflineReportPayload): Promise<void> {
  const db = await getOfflineDb();
  await db.put('pendingReports', report);
}

export async function getAllOfflineReports(uid?: string): Promise<OfflineReportPayload[]> {
  const db = await getOfflineDb();
  const all = uid
    ? await db.getAllFromIndex('pendingReports', 'by-user', uid)
    : await db.getAll('pendingReports');
  return all.sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
}

export async function updateOfflineReportStatus(
  clientReportId: string,
  syncStatus: OfflineSyncStatus,
  errorMessage?: string
): Promise<void> {
  const db = await getOfflineDb();
  const existing = await db.get('pendingReports', clientReportId);
  if (!existing) return;
  await db.put('pendingReports', {
    ...existing,
    syncStatus,
    errorMessage,
    retryCount: syncStatus === 'Sync Failed' ? existing.retryCount + 1 : existing.retryCount,
  });
}

export async function removeOfflineReport(clientReportId: string): Promise<void> {
  const db = await getOfflineDb();
  await db.delete('pendingReports', clientReportId);
}
