import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { db, handleFirestoreError, isFirebaseConfigured, OperationType } from '../lib/firebase';
import { useAuth } from './AuthContext';
import {
  type AppNotification,
  type AuditLogEntry,
  type DeliveryRecord,
  type DisasterReport,
  type ReliefResource,
  type ReportVerification,
  type ResourceAllocation,
  UserRole,
  type VolunteerTask,
} from '../types/domain';

interface ReliefDataContextValue {
  reports: DisasterReport[];
  resources: ReliefResource[];
  allocations: ResourceAllocation[];
  tasks: VolunteerTask[];
  deliveries: DeliveryRecord[];
  notifications: AppNotification[];
  verifications: ReportVerification[];
  auditLogs: AuditLogEntry[];
  loadingData: boolean;
  includeDemoData: boolean;
  setIncludeDemoData: (val: boolean) => void;
  unreadNotificationsCount: number;
}

const ReliefDataContext = createContext<ReliefDataContextValue | null>(null);

export const ReliefDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { authReady, firebaseUser, profile } = useAuth();
  const uid = firebaseUser?.uid;
  const role = profile?.role;

  const [rawReports, setRawReports] = useState<DisasterReport[]>([]);
  const [rawResources, setRawResources] = useState<ReliefResource[]>([]);
  const [rawAllocations, setRawAllocations] = useState<ResourceAllocation[]>([]);
  const [rawTasks, setRawTasks] = useState<VolunteerTask[]>([]);
  const [rawDeliveries, setRawDeliveries] = useState<DeliveryRecord[]>([]);
  const [rawNotifications, setRawNotifications] = useState<AppNotification[]>([]);
  const [rawVerifications, setRawVerifications] = useState<ReportVerification[]>([]);
  const [rawAuditLogs, setRawAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [includeDemoData, setIncludeDemoData] = useState(false);

  // 1. Disaster Reports Subscription (role-scoped for security rules compliance)
  useEffect(() => {
    if (!isFirebaseConfigured || !authReady) return;

    if (!uid || !role) {
      // Unauthenticated public map preview: strictly verified/resolved records
      const q = query(
        collection(db, 'disasterReports'),
        where('status', 'in', ['Verified', 'Resolved']),
        limit(100)
      );
      const unsub = onSnapshot(
        q,
        (snap) => {
          setRawReports(snap.docs.map((d) => ({ ...(d.data() as DisasterReport), id: d.id })));
          setLoadingData(false);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'disasterReports');
        }
      );
      return unsub;
    }

    if (role === UserRole.ADMIN || role === UserRole.VOLUNTEER || role === UserRole.NGO) {
      const q = query(
        collection(db, 'disasterReports'),
        orderBy('createdAt', 'desc'),
        limit(150)
      );
      const unsub = onSnapshot(
        q,
        (snap) => {
          setRawReports(snap.docs.map((d) => ({ ...(d.data() as DisasterReport), id: d.id })));
          setLoadingData(false);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'disasterReports');
        }
      );
      return unsub;
    }

    // Public User: merge own reports + verified/resolved reports
    const mapById = new Map<string, DisasterReport>();
    const syncMerged = () => {
      setRawReports(Array.from(mapById.values()));
      setLoadingData(false);
    };

    const ownQ = query(
      collection(db, 'disasterReports'),
      where('createdBy', '==', uid),
      limit(100)
    );
    const verifiedQ = query(
      collection(db, 'disasterReports'),
      where('status', 'in', ['Verified', 'Resolved']),
      limit(100)
    );

    const ownIds = new Set<string>();
    const verIds = new Set<string>();

    const unsubOwn = onSnapshot(
      ownQ,
      (snap) => {
        for (const id of ownIds) {
          if (!verIds.has(id)) mapById.delete(id);
        }
        ownIds.clear();
        snap.docs.forEach((d) => {
          ownIds.add(d.id);
          mapById.set(d.id, { ...(d.data() as DisasterReport), id: d.id });
        });
        syncMerged();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'disasterReports')
    );

    const unsubVer = onSnapshot(
      verifiedQ,
      (snap) => {
        for (const id of verIds) {
          if (!ownIds.has(id)) mapById.delete(id);
        }
        verIds.clear();
        snap.docs.forEach((d) => {
          verIds.add(d.id);
          mapById.set(d.id, { ...(d.data() as DisasterReport), id: d.id });
        });
        syncMerged();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'disasterReports')
    );

    return () => {
      unsubOwn();
      unsubVer();
    };
  }, [authReady, uid, role]);

  // 2. Resources Subscription (Admin, NGO, Volunteer)
  useEffect(() => {
    if (!isFirebaseConfigured || !authReady || !uid || !role) {
      setRawResources([]);
      return;
    }
    if (role !== UserRole.ADMIN && role !== UserRole.NGO && role !== UserRole.VOLUNTEER) {
      setRawResources([]);
      return;
    }
    const q = query(collection(db, 'resources'), orderBy('createdAt', 'desc'), limit(150));
    return onSnapshot(
      q,
      (snap) => setRawResources(snap.docs.map((d) => ({ ...(d.data() as ReliefResource), id: d.id }))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'resources')
    );
  }, [authReady, uid, role]);

  // 3. Resource Allocations Subscription
  useEffect(() => {
    if (!isFirebaseConfigured || !authReady || !uid || !role) {
      setRawAllocations([]);
      return;
    }
    if (role !== UserRole.ADMIN && role !== UserRole.NGO && role !== UserRole.VOLUNTEER) {
      setRawAllocations([]);
      return;
    }
    const q =
      role === UserRole.NGO
        ? query(collection(db, 'resourceAllocations'), where('donorUid', '==', uid), limit(150))
        : query(collection(db, 'resourceAllocations'), orderBy('createdAt', 'desc'), limit(150));

    return onSnapshot(
      q,
      (snap) =>
        setRawAllocations(snap.docs.map((d) => ({ ...(d.data() as ResourceAllocation), id: d.id }))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'resourceAllocations')
    );
  }, [authReady, uid, role]);

  // 4. Volunteer Tasks Subscription
  useEffect(() => {
    if (!isFirebaseConfigured || !authReady || !uid || !role) {
      setRawTasks([]);
      return;
    }
    if (role === UserRole.ADMIN) {
      const q = query(collection(db, 'volunteerTasks'), orderBy('createdAt', 'desc'), limit(150));
      return onSnapshot(
        q,
        (snap) => setRawTasks(snap.docs.map((d) => ({ ...(d.data() as VolunteerTask), id: d.id }))),
        (err) => handleFirestoreError(err, OperationType.LIST, 'volunteerTasks')
      );
    }
    if (role !== UserRole.VOLUNTEER) {
      setRawTasks([]);
      return;
    }

    const mapById = new Map<string, VolunteerTask>();
    const assignedIds = new Set<string>();
    const availIds = new Set<string>();
    const sync = () => setRawTasks(Array.from(mapById.values()));

    const qAssigned = query(collection(db, 'volunteerTasks'), where('assignedTo', '==', uid), limit(100));
    const qAvail = query(collection(db, 'volunteerTasks'), where('status', '==', 'Available'), limit(100));

    const unsubA = onSnapshot(
      qAssigned,
      (snap) => {
        for (const id of assignedIds) if (!availIds.has(id)) mapById.delete(id);
        assignedIds.clear();
        snap.docs.forEach((d) => {
          assignedIds.add(d.id);
          mapById.set(d.id, { ...(d.data() as VolunteerTask), id: d.id });
        });
        sync();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'volunteerTasks')
    );

    const unsubB = onSnapshot(
      qAvail,
      (snap) => {
        for (const id of availIds) if (!assignedIds.has(id)) mapById.delete(id);
        availIds.clear();
        snap.docs.forEach((d) => {
          availIds.add(d.id);
          mapById.set(d.id, { ...(d.data() as VolunteerTask), id: d.id });
        });
        sync();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'volunteerTasks')
    );

    return () => {
      unsubA();
      unsubB();
    };
  }, [authReady, uid, role]);

  // 5. Deliveries Subscription
  useEffect(() => {
    if (!isFirebaseConfigured || !authReady || !uid || !role) {
      setRawDeliveries([]);
      return;
    }
    if (role !== UserRole.ADMIN && role !== UserRole.VOLUNTEER && role !== UserRole.NGO) {
      setRawDeliveries([]);
      return;
    }
    const q =
      role === UserRole.VOLUNTEER
        ? query(collection(db, 'deliveries'), where('assignedVolunteerId', '==', uid), limit(100))
        : query(collection(db, 'deliveries'), orderBy('createdAt', 'desc'), limit(150));

    return onSnapshot(
      q,
      (snap) => setRawDeliveries(snap.docs.map((d) => ({ ...(d.data() as DeliveryRecord), id: d.id }))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'deliveries')
    );
  }, [authReady, uid, role]);

  // 6. Notifications Subscription
  useEffect(() => {
    if (!isFirebaseConfigured || !authReady || !uid || !role) {
      setRawNotifications([]);
      return;
    }
    const mapById = new Map<string, AppNotification>();
    const sync = () => setRawNotifications(Array.from(mapById.values()));

    const unsubs: Array<() => void> = [];
    const ownNotifQ = query(collection(db, 'notifications'), where('recipientUid', '==', uid), limit(50));
    unsubs.push(
      onSnapshot(
        ownNotifQ,
        (snap) => {
          snap.docs.forEach((d) => mapById.set(d.id, { ...(d.data() as AppNotification), id: d.id }));
          sync();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
      )
    );

    if (role === UserRole.ADMIN) {
      const adminNotifQ = query(
        collection(db, 'notifications'),
        where('recipientUid', '==', 'role_admin'),
        limit(50)
      );
      unsubs.push(
        onSnapshot(
          adminNotifQ,
          (snap) => {
            snap.docs.forEach((d) =>
              mapById.set(d.id, { ...(d.data() as AppNotification), id: d.id })
            );
            sync();
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
        )
      );
    }

    if (role === UserRole.ADMIN || role === UserRole.VOLUNTEER || role === UserRole.NGO) {
      const staffNotifQ = query(
        collection(db, 'notifications'),
        where('recipientUid', '==', 'role_staff'),
        limit(50)
      );
      unsubs.push(
        onSnapshot(
          staffNotifQ,
          (snap) => {
            snap.docs.forEach((d) =>
              mapById.set(d.id, { ...(d.data() as AppNotification), id: d.id })
            );
            sync();
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
        )
      );
    }

    return () => unsubs.forEach((u) => u());
  }, [authReady, uid, role]);

  // 7. Admin-only Verifications & Audit Logs
  useEffect(() => {
    if (!isFirebaseConfigured || !authReady || !uid || role !== UserRole.ADMIN) {
      setRawVerifications([]);
      setRawAuditLogs([]);
      return;
    }

    const unsubVer = onSnapshot(
      query(collection(db, 'reportVerifications'), orderBy('createdAt', 'desc'), limit(100)),
      (snap) =>
        setRawVerifications(snap.docs.map((d) => ({ ...(d.data() as ReportVerification), id: d.id }))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'reportVerifications')
    );

    const unsubLog = onSnapshot(
      query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(100)),
      (snap) => setRawAuditLogs(snap.docs.map((d) => ({ ...(d.data() as AuditLogEntry), id: d.id }))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'auditLogs')
    );

    return () => {
      unsubVer();
      unsubLog();
    };
  }, [authReady, uid, role]);

  const filterDemo = useMemo(() => {
    return <T extends { isDemo?: boolean }>(items: T[]): T[] =>
      includeDemoData ? items : items.filter((item) => !item.isDemo);
  }, [includeDemoData]);

  const reports = useMemo(() => filterDemo(rawReports), [filterDemo, rawReports]);
  const resources = useMemo(() => filterDemo(rawResources), [filterDemo, rawResources]);
  const allocations = useMemo(() => filterDemo(rawAllocations), [filterDemo, rawAllocations]);
  const tasks = useMemo(() => filterDemo(rawTasks), [filterDemo, rawTasks]);
  const deliveries = useMemo(() => filterDemo(rawDeliveries), [filterDemo, rawDeliveries]);
  const notifications = useMemo(() => filterDemo(rawNotifications), [filterDemo, rawNotifications]);
  const verifications = useMemo(() => filterDemo(rawVerifications), [filterDemo, rawVerifications]);
  const auditLogs = useMemo(() => filterDemo(rawAuditLogs), [filterDemo, rawAuditLogs]);

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  return (
    <ReliefDataContext.Provider
      value={{
        reports,
        resources,
        allocations,
        tasks,
        deliveries,
        notifications,
        verifications,
        auditLogs,
        loadingData,
        includeDemoData,
        setIncludeDemoData,
        unreadNotificationsCount,
      }}
    >
      {children}
    </ReliefDataContext.Provider>
  );
};

export function useReliefData() {
  const ctx = useContext(ReliefDataContext);
  if (!ctx) throw new Error('useReliefData must be used inside ReliefDataProvider');
  return ctx;
}
