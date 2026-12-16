import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  DeliveryStatus,
  DisasterType,
  ReportStatus,
  ResourceCategory,
  SeverityLevel,
  TaskStatus,
  UserRole,
} from '../types/domain';

/**
 * Optional Administrator-only Demo Data Generator.
 * All generated records are explicitly tagged `isDemo: true`, clearly prefixed with `[DEMO]`,
 * isolated from real operational metrics unless toggled on, and cleanly removable.
 */
export async function generateAdminDemoDataset(adminUid: string): Promise<void> {
  const existingDemo = await getDocs(
    query(collection(db, 'disasterReports'), where('isDemo', '==', true), limit(1))
  );
  if (!existingDemo.empty) {
    throw new Error('DEMO dataset already exists. Clear existing DEMO records before regenerating.');
  }

  const batch = writeBatch(db);

  const rep1Ref = doc(collection(db, 'disasterReports'));
  const rep2Ref = doc(collection(db, 'disasterReports'));
  const rep3Ref = doc(collection(db, 'disasterReports'));
  const rep4Ref = doc(collection(db, 'disasterReports'));

  batch.set(rep1Ref, {
    reportCode: 'DEMO-FL-001',
    title: '[DEMO] Severe Riverbank Flooding in Kosi Basin Sector 4',
    disasterType: DisasterType.FLOOD,
    description:
      '[DEMO] Rising floodwaters submerged ground floors across 420 households. Clean drinking water sources are contaminated and immediate potable water sachets are urgently needed.',
    affectedLocation: 'Kosi Embankment Ward 4',
    state: 'Bihar',
    district: 'Supaul',
    villageTown: 'Nirmali [DEMO]',
    latitude: 26.3195,
    longitude: 86.5831,
    affectedPeople: 1850,
    severity: SeverityLevel.CRITICAL,
    requiredCategory: ResourceCategory.DRINKING_WATER,
    requiredQuantity: 2500,
    allocatedQuantity: 0,
    deliveredQuantity: 0,
    status: ReportStatus.VERIFIED,
    isDemo: true,
    createdBy: adminUid,
    updatedBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(rep2Ref, {
    reportCode: 'DEMO-FL-002',
    title: '[DEMO] Urgent Drinking Water Shortage Near Nirmali Sector 4',
    disasterType: DisasterType.FLOOD,
    description:
      '[DEMO] Residents near Nirmali Sector 4 embankment report contaminated wells and need clean bottled drinking water for roughly 1800 displaced persons.',
    affectedLocation: 'Nirmali Ward 4 Relief Camp',
    state: 'Bihar',
    district: 'Supaul',
    villageTown: 'Nirmali [DEMO]',
    latitude: 26.3208,
    longitude: 86.5846,
    affectedPeople: 1800,
    severity: SeverityLevel.CRITICAL,
    requiredCategory: ResourceCategory.DRINKING_WATER,
    requiredQuantity: 2400,
    allocatedQuantity: 0,
    deliveredQuantity: 0,
    status: ReportStatus.PENDING,
    isDemo: true,
    createdBy: adminUid,
    updatedBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(rep3Ref, {
    reportCode: 'DEMO-CY-003',
    title: '[DEMO] Coastal Shelter & Medical Kit Need in Kendrapara',
    disasterType: DisasterType.CYCLONE,
    description:
      '[DEMO] High-wind cyclone damage to coastal roofs; community school shelter requires trauma and first-aid medical kits for injured evacuees.',
    affectedLocation: 'Rajnagar Coastal Belt',
    state: 'Odisha',
    district: 'Kendrapara',
    villageTown: 'Rajnagar [DEMO]',
    latitude: 20.5731,
    longitude: 86.7845,
    affectedPeople: 920,
    severity: SeverityLevel.HIGH,
    requiredCategory: ResourceCategory.MEDICAL_KITS,
    requiredQuantity: 350,
    allocatedQuantity: 150,
    deliveredQuantity: 150,
    status: ReportStatus.VERIFIED,
    isDemo: true,
    createdBy: adminUid,
    updatedBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(rep4Ref, {
    reportCode: 'DEMO-LS-004',
    title: '[DEMO] Road Cleared & Blankets Delivered in Wayanad Hamlet',
    disasterType: DisasterType.LANDSLIDE,
    description:
      '[DEMO] Relief blankets and dry rations successfully reached the upland school camp after debris clearance.',
    affectedLocation: 'Meppadi Camp 2',
    state: 'Kerala',
    district: 'Wayanad',
    villageTown: 'Meppadi [DEMO]',
    latitude: 11.5564,
    longitude: 76.1354,
    affectedPeople: 340,
    severity: SeverityLevel.MEDIUM,
    requiredCategory: ResourceCategory.BLANKETS,
    requiredQuantity: 400,
    allocatedQuantity: 400,
    deliveredQuantity: 400,
    status: ReportStatus.RESOLVED,
    isDemo: true,
    createdBy: adminUid,
    updatedBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const res1Ref = doc(collection(db, 'resources'));
  const res2Ref = doc(collection(db, 'resources'));
  const res3Ref = doc(collection(db, 'resources'));

  batch.set(res1Ref, {
    name: '[DEMO] Potable Water Cases (20L)',
    category: ResourceCategory.DRINKING_WATER,
    availableQuantity: 2000,
    totalQuantity: 2000,
    unit: 'cases',
    donorOrg: 'DEMO Humanitarian Logistics Hub',
    ownerUid: adminUid,
    storageLocation: 'Darbhanga Regional Depot [DEMO]',
    storageLat: 26.1542,
    storageLng: 85.8918,
    expiryDate: '2027-06-30',
    description: '[DEMO] Sealed emergency drinking water cases staged for flood zones.',
    isDemo: true,
    createdBy: adminUid,
    updatedBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(res2Ref, {
    name: '[DEMO] Emergency Trauma Medical Kits',
    category: ResourceCategory.MEDICAL_KITS,
    availableQuantity: 280,
    totalQuantity: 430,
    unit: 'kits',
    donorOrg: 'DEMO Rapid Medical Relief',
    ownerUid: adminUid,
    storageLocation: 'Cuttack Central Warehouse [DEMO]',
    storageLat: 20.4625,
    storageLng: 85.883,
    expiryDate: '2027-03-15',
    description: '[DEMO] Standard WHO-grade emergency field first-aid and trauma kits.',
    isDemo: true,
    createdBy: adminUid,
    updatedBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(res3Ref, {
    name: '[DEMO] Ready-to-Eat High-Energy Food Packets',
    category: ResourceCategory.FOOD_PACKETS,
    availableQuantity: 1500,
    totalQuantity: 1500,
    unit: 'packets',
    donorOrg: 'DEMO State Civil Supplies',
    ownerUid: adminUid,
    storageLocation: 'Patna Staging Hub [DEMO]',
    storageLat: 25.5941,
    storageLng: 85.1376,
    expiryDate: '2027-04-20',
    description: '[DEMO] Fortified dry ration packs for 72-hour emergency subsistence.',
    isDemo: true,
    createdBy: adminUid,
    updatedBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const allocRef = doc(collection(db, 'resourceAllocations'));
  batch.set(allocRef, {
    reportId: rep3Ref.id,
    reportTitle: '[DEMO] Coastal Shelter & Medical Kit Need in Kendrapara',
    villageTown: 'Rajnagar [DEMO]',
    resourceId: res2Ref.id,
    resourceName: '[DEMO] Emergency Trauma Medical Kits',
    category: ResourceCategory.MEDICAL_KITS,
    donorUid: adminUid,
    donorOrg: 'DEMO Rapid Medical Relief',
    requiredQuantity: 350,
    suggestedQuantity: 150,
    allocatedQuantity: 150,
    remainingShortage: 200,
    priorityReason: '[DEMO] High severity cyclone trauma support · Nearest medical warehouse.',
    status: 'Completed',
    approvedBy: adminUid,
    isDemo: true,
    createdBy: adminUid,
    updatedBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const delRef = doc(collection(db, 'deliveries'));
  batch.set(delRef, {
    allocationId: allocRef.id,
    reportId: rep3Ref.id,
    resourceId: res2Ref.id,
    resourceCategory: ResourceCategory.MEDICAL_KITS,
    resourceName: '[DEMO] Emergency Trauma Medical Kits',
    quantityDispatched: 150,
    quantityDelivered: 150,
    destination: 'Rajnagar [DEMO], Kendrapara',
    latitude: 20.5731,
    longitude: 86.7845,
    assignedVolunteerId: adminUid,
    assignedVolunteerName: 'DEMO Field Team',
    dispatchDate: new Date().toISOString().slice(0, 10),
    status: DeliveryStatus.COMPLETED,
    confirmationNote: '[DEMO] Initial medical kit batch delivered to coastal shelter.',
    isDemo: true,
    createdBy: adminUid,
    updatedBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const taskRef = doc(collection(db, 'volunteerTasks'));
  batch.set(taskRef, {
    title: '[DEMO] Coordinate Boat Water Distribution in Nirmali Ward 4',
    description: '[DEMO] Establish landing point and verify household count for incoming water convoy.',
    reportId: rep1Ref.id,
    locationName: 'Nirmali [DEMO], Supaul',
    latitude: 26.3195,
    longitude: 86.5831,
    requiredSkills: ['Boat Rescue', 'First Aid', 'Logistics'],
    priority: SeverityLevel.CRITICAL,
    assignedTo: 'unassigned',
    assignedToName: 'Open Pool',
    status: TaskStatus.AVAILABLE,
    progressNotes: '[DEMO] Open for qualified volunteer claim.',
    isDemo: true,
    createdBy: adminUid,
    updatedBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(collection(db, 'auditLogs')), {
    action: 'DEMO_DATASET_GENERATED',
    entityType: 'system',
    entityId: 'demo_seed',
    details: '[DEMO] Administrator generated clearly labeled demonstration records.',
    actorUid: adminUid,
    actorRole: UserRole.ADMIN,
    isDemo: true,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'demoDataset');
  }
}

export async function clearAdminDemoDataset(): Promise<number> {
  const collectionsToClean = [
    'disasterReports',
    'reportVerifications',
    'resources',
    'resourceAllocations',
    'volunteerTasks',
    'deliveries',
    'notifications',
    'auditLogs',
  ];

  let deletedCount = 0;
  try {
    const batch = writeBatch(db);
    for (const colName of collectionsToClean) {
      const snap = await getDocs(
        query(collection(db, colName), where('isDemo', '==', true), limit(100))
      );
      for (const d of snap.docs) {
        batch.delete(d.ref);
        deletedCount++;
      }
    }
    if (deletedCount > 0) {
      await batch.commit();
    }
    return deletedCount;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'demoDataset');
  }
}
