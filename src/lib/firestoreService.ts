import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes, uploadString } from 'firebase/storage';
import { db, storage, handleFirestoreError, OperationType } from './firebase';
import {
  type AIVerificationAnalysis,
  type AllocationRecommendation,
  type DeliveryRecord,
  DeliveryStatus,
  type DisasterReport,
  DisasterType,
  type ReliefResource,
  ReportStatus,
  ResourceCategory,
  SeverityLevel,
  TaskStatus,
  type UserProfile,
  UserRole,
  type VolunteerTask,
} from '../types/domain';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  generateReadableReportCode,
  sanitizeText,
  VALIDATION_LIMITS,
} from './validationConstants';

export interface CreateReportInput {
  title: string;
  disasterType: DisasterType;
  description: string;
  affectedLocation: string;
  state: string;
  district: string;
  villageTown: string;
  latitude: number;
  longitude: number;
  affectedPeople: number;
  severity: SeverityLevel;
  requiredCategory: ResourceCategory;
  requiredQuantity: number;
  contactInfo: string;
  photoFile?: File | null;
  photoDataUrl?: string;
  clientReportId?: string;
}

async function uploadReportPhoto(
  uid: string,
  reportId: string,
  file?: File | null,
  dataUrl?: string
): Promise<string> {
  if (!file && !dataUrl) return '';
  const storageRef = ref(storage, `disasterReports/${uid}/${reportId}.jpg`);
  try {
    if (file) {
      await uploadBytes(storageRef, file, { contentType: file.type || 'image/jpeg' });
    } else if (dataUrl) {
      await uploadString(storageRef, dataUrl, 'data_url');
    }
    return await getDownloadURL(storageRef);
  } catch (err) {
    throw new Error(
      err instanceof Error
        ? `Photo upload failed: ${err.message}`
        : 'Photo upload failed. Please check Storage configuration.'
    );
  }
}

export async function submitEmergencyReport(
  uid: string,
  actorRole: UserRole,
  input: CreateReportInput
): Promise<{ reportId: string; reportCode: string; duplicateSkipped?: boolean }> {
  // Prevent duplicate offline uploads using clientReportId
  if (input.clientReportId) {
    try {
      const ownSnap = await getDocs(
        query(
          collection(db, 'disasterReports'),
          where('createdBy', '==', uid),
          limit(100)
        )
      );
      const existingDoc = ownSnap.docs.find(
        (d) => d.data().clientReportId === input.clientReportId
      );
      if (existingDoc) {
        return {
          reportId: existingDoc.id,
          reportCode: (existingDoc.data().reportCode as string) || existingDoc.id,
          duplicateSkipped: true,
        };
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'disasterReports');
    }
  }

  const reportRef = doc(collection(db, 'disasterReports'));
  const reportId = reportRef.id;
  const reportCode = generateReadableReportCode();

  let photoUrl = '';
  if (input.photoFile || input.photoDataUrl) {
    photoUrl = await uploadReportPhoto(uid, reportId, input.photoFile, input.photoDataUrl);
  }

  const reportDoc: Record<string, unknown> = {
    reportCode,
    title: sanitizeText(input.title, VALIDATION_LIMITS.REPORT_TITLE_MAX),
    disasterType: input.disasterType,
    description: sanitizeText(input.description, VALIDATION_LIMITS.REPORT_DESC_MAX),
    affectedLocation: sanitizeText(input.affectedLocation, VALIDATION_LIMITS.LOCATION_MAX),
    state: sanitizeText(input.state, VALIDATION_LIMITS.ADMIN_UNIT_MAX),
    district: sanitizeText(input.district, VALIDATION_LIMITS.ADMIN_UNIT_MAX),
    villageTown: sanitizeText(input.villageTown, VALIDATION_LIMITS.ADMIN_UNIT_MAX),
    latitude: Number(input.latitude),
    longitude: Number(input.longitude),
    affectedPeople: Math.max(1, Math.floor(Number(input.affectedPeople))),
    severity: input.severity,
    requiredCategory: input.requiredCategory,
    requiredQuantity: Math.max(1, Math.floor(Number(input.requiredQuantity))),
    allocatedQuantity: 0,
    deliveredQuantity: 0,
    status: ReportStatus.PENDING,
    isDemo: false,
    createdBy: uid,
    updatedBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (photoUrl) {
    reportDoc.photoUrl = photoUrl.slice(0, 1024);
  }
  if (input.clientReportId) {
    reportDoc.clientReportId = input.clientReportId.slice(0, 128);
  }

  const batch = writeBatch(db);
  batch.set(reportRef, reportDoc);

  // Store PII contact information in restricted subcollection
  const contactRef = doc(db, 'disasterReports', reportId, 'private', 'contact');
  batch.set(contactRef, {
    contactInfo: sanitizeText(input.contactInfo, VALIDATION_LIMITS.CONTACT_MAX),
    reporterUid: uid,
    createdAt: serverTimestamp(),
  });

  // Notify administrators
  const notifRef = doc(collection(db, 'notifications'));
  batch.set(notifRef, {
    recipientUid: 'role_admin',
    title:
      input.severity === SeverityLevel.CRITICAL
        ? `Critical Report: ${reportDoc.title}`
        : `New Report: ${reportDoc.title}`,
    message: `${reportDoc.villageTown}, ${reportDoc.district} requires ${reportDoc.requiredQuantity} ${reportDoc.requiredCategory}.`,
    type: input.severity === SeverityLevel.CRITICAL ? 'critical' : 'report',
    linkPath: '/admin',
    read: false,
    isDemo: false,
    createdBy: uid,
    createdAt: serverTimestamp(),
  });

  // Audit log
  const logRef = doc(collection(db, 'auditLogs'));
  batch.set(logRef, {
    action: 'REPORT_CREATED',
    entityType: 'disasterReport',
    entityId: reportId,
    details: `Submitted emergency report ${reportCode} for ${reportDoc.villageTown}.`,
    actorUid: uid,
    actorRole,
    isDemo: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { reportId, reportCode };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `disasterReports/${reportId}`);
  }
}

export async function updatePendingReport(
  uid: string,
  reportId: string,
  updates: Partial<CreateReportInput>
): Promise<void> {
  const reportRef = doc(db, 'disasterReports', reportId);
  const patch: Record<string, unknown> = {
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };
  if (updates.title !== undefined) patch.title = sanitizeText(updates.title, VALIDATION_LIMITS.REPORT_TITLE_MAX);
  if (updates.disasterType !== undefined) patch.disasterType = updates.disasterType;
  if (updates.description !== undefined)
    patch.description = sanitizeText(updates.description, VALIDATION_LIMITS.REPORT_DESC_MAX);
  if (updates.affectedLocation !== undefined)
    patch.affectedLocation = sanitizeText(updates.affectedLocation, VALIDATION_LIMITS.LOCATION_MAX);
  if (updates.state !== undefined) patch.state = sanitizeText(updates.state, VALIDATION_LIMITS.ADMIN_UNIT_MAX);
  if (updates.district !== undefined) patch.district = sanitizeText(updates.district, VALIDATION_LIMITS.ADMIN_UNIT_MAX);
  if (updates.villageTown !== undefined)
    patch.villageTown = sanitizeText(updates.villageTown, VALIDATION_LIMITS.ADMIN_UNIT_MAX);
  if (updates.latitude !== undefined) patch.latitude = Number(updates.latitude);
  if (updates.longitude !== undefined) patch.longitude = Number(updates.longitude);
  if (updates.affectedPeople !== undefined)
    patch.affectedPeople = Math.max(1, Math.floor(Number(updates.affectedPeople)));
  if (updates.severity !== undefined) patch.severity = updates.severity;
  if (updates.requiredCategory !== undefined) patch.requiredCategory = updates.requiredCategory;
  if (updates.requiredQuantity !== undefined)
    patch.requiredQuantity = Math.max(1, Math.floor(Number(updates.requiredQuantity)));

  try {
    await updateDoc(reportRef, patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `disasterReports/${reportId}`);
  }
}

export async function deletePendingReport(reportId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'disasterReports', reportId, 'private', 'contact')).catch(() => {});
    await deleteDoc(doc(db, 'disasterReports', reportId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `disasterReports/${reportId}`);
  }
}

export async function fetchReportContact(reportId: string): Promise<string | null> {
  try {
    const snap = await getDoc(doc(db, 'disasterReports', reportId, 'private', 'contact'));
    if (!snap.exists()) return null;
    return (snap.data().contactInfo as string) || null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `disasterReports/${reportId}/private/contact`);
  }
}

export async function applyVerificationDecision(
  adminUid: string,
  report: DisasterReport,
  decision: 'Verified' | 'Rejected' | 'Under Review' | 'Duplicate Linked',
  adminNotes: string,
  aiAnalysis?: AIVerificationAnalysis | null,
  duplicateReportId?: string
): Promise<void> {
  const batch = writeBatch(db);
  const reportRef = doc(db, 'disasterReports', report.id);
  const nextStatus =
    decision === 'Verified'
      ? ReportStatus.VERIFIED
      : decision === 'Rejected' || decision === 'Duplicate Linked'
      ? ReportStatus.REJECTED
      : ReportStatus.UNDER_REVIEW;

  const reportPatch: Record<string, unknown> = {
    status: nextStatus,
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  };
  if (decision === 'Duplicate Linked' && (duplicateReportId || aiAnalysis?.duplicateReportId)) {
    reportPatch.isDuplicateOf = (duplicateReportId || aiAnalysis?.duplicateReportId || '').slice(0, 128);
  }
  batch.update(reportRef, reportPatch);

  const verRef = doc(collection(db, 'reportVerifications'));
  const verDoc: Record<string, unknown> = {
    reportId: report.id,
    similarityScore: aiAnalysis ? Math.round(aiAnalysis.similarityScore) : 0,
    locationComparison: aiAnalysis?.locationComparison || 'Manual verification performed by administrator.',
    conflictSummary: aiAnalysis?.conflictSummary || 'No conflicts flagged.',
    missingInfoFlags: aiAnalysis?.missingInfoFlags || [],
    suggestedAction: aiAnalysis?.suggestedAction || 'Verify',
    aiReasoning: aiAnalysis?.aiReasoning || 'Direct human administrator decision.',
    decision,
    adminNotes: sanitizeText(adminNotes || 'Reviewed by administrator.', VALIDATION_LIMITS.NOTES_MAX),
    reviewedBy: adminUid,
    isDemo: report.isDemo,
    createdAt: serverTimestamp(),
  };
  if (duplicateReportId || aiAnalysis?.duplicateReportId) {
    verDoc.duplicateReportId = (duplicateReportId || aiAnalysis?.duplicateReportId || '').slice(0, 128);
  }
  batch.set(verRef, verDoc);

  // Notify original reporter
  const notifRef = doc(collection(db, 'notifications'));
  batch.set(notifRef, {
    recipientUid: report.createdBy,
    title: `Report ${report.reportCode}: ${decision}`,
    message:
      adminNotes.trim() ||
      `Your emergency report "${report.title}" status is now ${nextStatus}.`,
    type: 'verification',
    linkPath: '/reports',
    read: false,
    isDemo: report.isDemo,
    createdBy: adminUid,
    createdAt: serverTimestamp(),
  });

  if (nextStatus === ReportStatus.VERIFIED && report.severity === SeverityLevel.CRITICAL) {
    const staffNotifRef = doc(collection(db, 'notifications'));
    batch.set(staffNotifRef, {
      recipientUid: 'role_staff',
      title: `Verified Critical Incident: ${report.villageTown}`,
      message: `${report.affectedPeople.toLocaleString()} affected · Needs ${report.requiredQuantity} ${report.requiredCategory}.`,
      type: 'critical',
      linkPath: '/map',
      read: false,
      isDemo: report.isDemo,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
    });
  }

  const logRef = doc(collection(db, 'auditLogs'));
  batch.set(logRef, {
    action: `REPORT_${decision.toUpperCase().replace(/\s+/g, '_')}`,
    entityType: 'disasterReport',
    entityId: report.id,
    details: `Administrator set ${report.reportCode} to ${nextStatus}. Notes: ${adminNotes.slice(0, 200)}`,
    actorUid: adminUid,
    actorRole: UserRole.ADMIN,
    isDemo: report.isDemo,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `disasterReports/${report.id}`);
  }
}

export async function markReportResolved(adminUid: string, report: DisasterReport): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'disasterReports', report.id), {
    status: ReportStatus.RESOLVED,
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(collection(db, 'auditLogs')), {
    action: 'REPORT_RESOLVED',
    entityType: 'disasterReport',
    entityId: report.id,
    details: `Marked ${report.reportCode} (${report.villageTown}) as Resolved.`,
    actorUid: adminUid,
    actorRole: UserRole.ADMIN,
    isDemo: report.isDemo,
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `disasterReports/${report.id}`);
  }
}

export interface ResourceInput {
  name: string;
  category: ResourceCategory;
  availableQuantity: number;
  totalQuantity: number;
  unit: string;
  donorOrg: string;
  storageLocation: string;
  storageLat: number;
  storageLng: number;
  expiryDate?: string;
  description: string;
}

export async function createResourceRecord(
  uid: string,
  actorRole: UserRole,
  input: ResourceInput
): Promise<string> {
  const resRef = doc(collection(db, 'resources'));
  const totalQty = Math.max(0, Math.floor(Number(input.totalQuantity)));
  const availQty = Math.min(totalQty, Math.max(0, Math.floor(Number(input.availableQuantity))));

  const docData: Record<string, unknown> = {
    name: sanitizeText(input.name, VALIDATION_LIMITS.RESOURCE_NAME_MAX),
    category: input.category,
    availableQuantity: availQty,
    totalQuantity: totalQty,
    unit: sanitizeText(input.unit, VALIDATION_LIMITS.UNIT_MAX),
    donorOrg: sanitizeText(input.donorOrg, VALIDATION_LIMITS.ORG_NAME_MAX),
    ownerUid: uid,
    storageLocation: sanitizeText(input.storageLocation, VALIDATION_LIMITS.LOCATION_MAX),
    storageLat: Number(input.storageLat),
    storageLng: Number(input.storageLng),
    description: sanitizeText(input.description || '', VALIDATION_LIMITS.RESOURCE_DESC_MAX),
    isDemo: false,
    createdBy: uid,
    updatedBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.expiryDate && input.expiryDate.trim()) {
    docData.expiryDate = input.expiryDate.trim().slice(0, 32);
  }

  const batch = writeBatch(db);
  batch.set(resRef, docData);
  batch.set(doc(collection(db, 'auditLogs')), {
    action: 'RESOURCE_ADDED',
    entityType: 'resource',
    entityId: resRef.id,
    details: `Registered ${availQty} ${docData.unit} of ${docData.name} (${docData.donorOrg}).`,
    actorUid: uid,
    actorRole,
    isDemo: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return resRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `resources/${resRef.id}`);
  }
}

export async function updateResourceRecord(
  uid: string,
  resourceId: string,
  updates: Partial<ResourceInput>
): Promise<void> {
  const patch: Record<string, unknown> = {
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };
  if (updates.name !== undefined) patch.name = sanitizeText(updates.name, VALIDATION_LIMITS.RESOURCE_NAME_MAX);
  if (updates.category !== undefined) patch.category = updates.category;
  if (updates.totalQuantity !== undefined) {
    patch.totalQuantity = Math.max(0, Math.floor(Number(updates.totalQuantity)));
  }
  if (updates.availableQuantity !== undefined) {
    const avail = Math.max(0, Math.floor(Number(updates.availableQuantity)));
    patch.availableQuantity =
      patch.totalQuantity !== undefined ? Math.min(avail, Number(patch.totalQuantity)) : avail;
  }
  if (updates.unit !== undefined) patch.unit = sanitizeText(updates.unit, VALIDATION_LIMITS.UNIT_MAX);
  if (updates.donorOrg !== undefined)
    patch.donorOrg = sanitizeText(updates.donorOrg, VALIDATION_LIMITS.ORG_NAME_MAX);
  if (updates.storageLocation !== undefined)
    patch.storageLocation = sanitizeText(updates.storageLocation, VALIDATION_LIMITS.LOCATION_MAX);
  if (updates.storageLat !== undefined) patch.storageLat = Number(updates.storageLat);
  if (updates.storageLng !== undefined) patch.storageLng = Number(updates.storageLng);
  if (updates.expiryDate !== undefined) patch.expiryDate = updates.expiryDate.trim().slice(0, 32);
  if (updates.description !== undefined)
    patch.description = sanitizeText(updates.description, VALIDATION_LIMITS.RESOURCE_DESC_MAX);

  try {
    await updateDoc(doc(db, 'resources', resourceId), patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `resources/${resourceId}`);
  }
}

export async function deleteResourceRecord(resourceId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'resources', resourceId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `resources/${resourceId}`);
  }
}

export async function approveAllocationAtomically(
  adminUid: string,
  rec: AllocationRecommendation,
  approvedQty: number,
  assignedVolunteer?: { uid: string; fullName: string } | null
): Promise<{ allocationId: string; deliveryId: string }> {
  const allocationRef = doc(collection(db, 'resourceAllocations'));
  const deliveryRef = doc(collection(db, 'deliveries'));
  const reportRef = doc(db, 'disasterReports', rec.reportId);
  const resourceRef = doc(db, 'resources', rec.resourceId);

  try {
    await runTransaction(db, async (tx) => {
      const [resSnap, repSnap] = await Promise.all([tx.get(resourceRef), tx.get(reportRef)]);
      if (!resSnap.exists()) throw new Error('Selected resource inventory record no longer exists.');
      if (!repSnap.exists()) throw new Error('Target disaster report no longer exists.');

      const resData = resSnap.data() as ReliefResource;
      const repData = repSnap.data() as DisasterReport;

      if (repData.status !== ReportStatus.VERIFIED) {
        throw new Error('Only Verified reports can receive resource allocations.');
      }

      const qty = Math.floor(Number(approvedQty));
      if (qty <= 0) throw new Error('Allocation quantity must be greater than zero.');
      if (qty > resData.availableQuantity) {
        throw new Error(
          `Insufficient stock: requested ${qty} but only ${resData.availableQuantity} available.`
        );
      }

      const outstanding = Math.max(0, repData.requiredQuantity - repData.allocatedQuantity);
      if (qty > outstanding) {
        throw new Error(
          `Over-allocation blocked: remaining need is ${outstanding}, cannot allocate ${qty}.`
        );
      }

      const remainingShortage = Math.max(0, outstanding - qty);

      tx.update(resourceRef, {
        availableQuantity: resData.availableQuantity - qty,
        updatedBy: adminUid,
        updatedAt: serverTimestamp(),
      });

      tx.update(reportRef, {
        allocatedQuantity: repData.allocatedQuantity + qty,
        updatedBy: adminUid,
        updatedAt: serverTimestamp(),
      });

      const isDemo = Boolean(repData.isDemo || resData.isDemo);

      tx.set(allocationRef, {
        reportId: rec.reportId,
        reportTitle: rec.reportTitle.slice(0, 160),
        villageTown: rec.villageTown.slice(0, 100),
        resourceId: rec.resourceId,
        resourceName: rec.resourceName.slice(0, 120),
        category: rec.category,
        donorUid: rec.donorUid,
        donorOrg: rec.donorOrg.slice(0, 140),
        requiredQuantity: repData.requiredQuantity,
        suggestedQuantity: rec.suggestedQuantity,
        allocatedQuantity: qty,
        remainingShortage,
        priorityReason: rec.priorityReason.slice(0, 600),
        status: 'Approved',
        approvedBy: adminUid,
        isDemo,
        createdBy: adminUid,
        updatedBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const volId = assignedVolunteer?.uid || 'unassigned';
      const volName = assignedVolunteer?.fullName || 'Unassigned';

      tx.set(deliveryRef, {
        allocationId: allocationRef.id,
        reportId: rec.reportId,
        resourceId: rec.resourceId,
        resourceCategory: rec.category,
        resourceName: rec.resourceName.slice(0, 120),
        quantityDispatched: qty,
        quantityDelivered: 0,
        destination: `${repData.villageTown}, ${repData.district}`,
        latitude: repData.latitude,
        longitude: repData.longitude,
        assignedVolunteerId: volId,
        assignedVolunteerName: volName,
        dispatchDate: new Date().toISOString().slice(0, 10),
        status: assignedVolunteer ? DeliveryStatus.ASSIGNED : DeliveryStatus.PENDING,
        confirmationNote: 'Allocation approved by operations command.',
        isDemo,
        createdBy: adminUid,
        updatedBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (assignedVolunteer) {
        const taskRef = doc(collection(db, 'volunteerTasks'));
        tx.set(taskRef, {
          title: `Deliver ${qty} ${resData.unit} ${rec.resourceName}`,
          description: `Transport ${qty} ${resData.unit} of ${rec.resourceName} from ${resData.storageLocation} to ${repData.villageTown}, ${repData.district}.`,
          reportId: rec.reportId,
          allocationId: allocationRef.id,
          deliveryId: deliveryRef.id,
          locationName: `${repData.villageTown}, ${repData.district}`,
          latitude: repData.latitude,
          longitude: repData.longitude,
          requiredSkills: ['Logistics', 'Field Delivery'],
          priority: repData.severity,
          assignedTo: assignedVolunteer.uid,
          assignedToName: assignedVolunteer.fullName,
          status: TaskStatus.ASSIGNED,
          progressNotes: 'Dispatched with approved allocation.',
          isDemo,
          createdBy: adminUid,
          updatedBy: adminUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        tx.set(doc(collection(db, 'notifications')), {
          recipientUid: assignedVolunteer.uid,
          title: `New Delivery Task: ${repData.villageTown}`,
          message: `Deliver ${qty} ${resData.unit} of ${rec.resourceName}.`,
          type: 'task',
          linkPath: '/tasks',
          read: false,
          isDemo,
          createdBy: adminUid,
          createdAt: serverTimestamp(),
        });
      }

      tx.set(doc(collection(db, 'notifications')), {
        recipientUid: rec.donorUid,
        title: `Allocation Approved: ${rec.resourceName}`,
        message: `${qty} ${resData.unit} allocated to ${repData.villageTown} (${repData.reportCode}).`,
        type: 'allocation',
        linkPath: '/allocations',
        read: false,
        isDemo,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
      });

      tx.set(doc(collection(db, 'notifications')), {
        recipientUid: repData.createdBy,
        title: `Relief Dispatched for ${repData.reportCode}`,
        message: `${qty} ${resData.unit} of ${rec.resourceName} allocated from ${rec.donorOrg}.`,
        type: 'allocation',
        linkPath: '/deliveries',
        read: false,
        isDemo,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
      });

      tx.set(doc(collection(db, 'auditLogs')), {
        action: 'ALLOCATION_APPROVED',
        entityType: 'resourceAllocation',
        entityId: allocationRef.id,
        details: `Allocated ${qty} ${resData.unit} of ${rec.resourceName} to ${repData.reportCode}.`,
        actorUid: adminUid,
        actorRole: UserRole.ADMIN,
        isDemo,
        createdAt: serverTimestamp(),
      });
    });

    return { allocationId: allocationRef.id, deliveryId: deliveryRef.id };
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('Insufficient stock') ||
        err.message.includes('Over-allocation') ||
        err.message.includes('Only Verified'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, 'resourceAllocations');
  }
}

export async function createVolunteerTask(
  adminUid: string,
  input: {
    title: string;
    description: string;
    locationName: string;
    latitude: number;
    longitude: number;
    requiredSkills: string[];
    priority: SeverityLevel;
    assignedTo: string;
    assignedToName: string;
    reportId?: string;
  }
): Promise<string> {
  const taskRef = doc(collection(db, 'volunteerTasks'));
  const isAssigned = input.assignedTo && input.assignedTo !== 'unassigned';
  const docData: Record<string, unknown> = {
    title: sanitizeText(input.title, 140),
    description: sanitizeText(input.description, 1000),
    locationName: sanitizeText(input.locationName, 160),
    latitude: Number(input.latitude),
    longitude: Number(input.longitude),
    requiredSkills: input.requiredSkills.slice(0, 10),
    priority: input.priority,
    assignedTo: isAssigned ? input.assignedTo : 'unassigned',
    assignedToName: isAssigned ? sanitizeText(input.assignedToName, 100) : 'Open Pool',
    status: isAssigned ? TaskStatus.ASSIGNED : TaskStatus.AVAILABLE,
    progressNotes: isAssigned ? 'Assigned by coordinator.' : 'Available for volunteer claim.',
    isDemo: false,
    createdBy: adminUid,
    updatedBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.reportId) docData.reportId = input.reportId;

  const batch = writeBatch(db);
  batch.set(taskRef, docData);
  if (isAssigned) {
    batch.set(doc(collection(db, 'notifications')), {
      recipientUid: input.assignedTo,
      title: `Task Assigned: ${docData.title}`,
      message: `Location: ${docData.locationName} (${input.priority} priority).`,
      type: 'task',
      linkPath: '/tasks',
      read: false,
      isDemo: false,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
    });
  }
  batch.set(doc(collection(db, 'auditLogs')), {
    action: 'TASK_CREATED',
    entityType: 'volunteerTask',
    entityId: taskRef.id,
    details: `Created task "${docData.title}" assigned to ${docData.assignedToName}.`,
    actorUid: adminUid,
    actorRole: UserRole.ADMIN,
    isDemo: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return taskRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `volunteerTasks/${taskRef.id}`);
  }
}

export async function updateVolunteerTaskStatus(
  uid: string,
  userName: string,
  task: VolunteerTask,
  nextStatus: TaskStatus,
  progressNotes: string
): Promise<void> {
  const taskRef = doc(db, 'volunteerTasks', task.id);
  const patch: Record<string, unknown> = {
    status: nextStatus,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };

  if (task.status === TaskStatus.AVAILABLE && nextStatus === TaskStatus.ASSIGNED) {
    patch.assignedTo = uid;
    patch.assignedToName = sanitizeText(userName, 100);
  } else if (nextStatus === TaskStatus.AVAILABLE) {
    // Volunteer rejected / released task back to pool
    patch.assignedTo = 'unassigned';
    patch.assignedToName = 'Open Pool';
    patch.progressNotes = sanitizeText(progressNotes || 'Released back to open pool.', 600);
  } else {
    patch.progressNotes = sanitizeText(progressNotes || task.progressNotes, 600);
  }

  try {
    await updateDoc(taskRef, patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `volunteerTasks/${task.id}`);
  }
}

export async function updateDeliveryRecord(
  uid: string,
  actorRole: UserRole,
  delivery: DeliveryRecord,
  nextStatus: DeliveryStatus,
  quantityDelivered: number,
  confirmationNote: string,
  assignedVolunteer?: { uid: string; fullName: string }
): Promise<void> {
  const deliveryRef = doc(db, 'deliveries', delivery.id);
  const reportRef = doc(db, 'disasterReports', delivery.reportId);

  const clampedDelivered = Math.min(
    delivery.quantityDispatched,
    Math.max(delivery.quantityDelivered, Math.floor(Number(quantityDelivered)))
  );
  const deltaDelivered = Math.max(0, clampedDelivered - delivery.quantityDelivered);

  try {
    await runTransaction(db, async (tx) => {
      const repSnap = await tx.get(reportRef);
      const patch: Record<string, unknown> = {
        status: nextStatus,
        quantityDelivered: clampedDelivered,
        confirmationNote: sanitizeText(confirmationNote || delivery.confirmationNote, 500),
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      };
      if (actorRole === UserRole.ADMIN && assignedVolunteer) {
        patch.assignedVolunteerId = assignedVolunteer.uid;
        patch.assignedVolunteerName = sanitizeText(assignedVolunteer.fullName, 100);
      }

      tx.update(deliveryRef, patch);

      if (repSnap.exists() && deltaDelivered > 0) {
        const repData = repSnap.data() as DisasterReport;
        const nextReportDelivered = Math.min(
          repData.allocatedQuantity,
          repData.deliveredQuantity + deltaDelivered
        );
        tx.update(reportRef, {
          deliveredQuantity: nextReportDelivered,
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(doc(collection(db, 'notifications')), {
        recipientUid: 'role_admin',
        title: `Delivery ${nextStatus}: ${delivery.destination}`,
        message: `${clampedDelivered}/${delivery.quantityDispatched} ${delivery.resourceName} confirmed.`,
        type: 'delivery',
        linkPath: '/deliveries',
        read: false,
        isDemo: delivery.isDemo,
        createdBy: uid,
        createdAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `deliveries/${delivery.id}`);
  }
}

export async function grantOrUpdateUserRole(
  adminUid: string,
  targetUser: UserProfile,
  newRole: UserRole
): Promise<void> {
  if (targetUser.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() && newRole !== UserRole.ADMIN) {
    throw new Error('Primary system administrator role cannot be revoked.');
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'users', targetUser.uid), {
    role: newRole,
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  });

  if (newRole === UserRole.ADMIN) {
    batch.set(doc(db, 'admins', targetUser.uid), {
      uid: targetUser.uid,
      email: targetUser.email,
      grantedBy: adminUid,
      createdAt: serverTimestamp(),
    });
  } else if (targetUser.role === UserRole.ADMIN) {
    batch.delete(doc(db, 'admins', targetUser.uid));
  }

  batch.set(doc(collection(db, 'auditLogs')), {
    action: 'USER_ROLE_UPDATED',
    entityType: 'user',
    entityId: targetUser.uid,
    details: `Changed role for ${targetUser.fullName} (${targetUser.email}) from ${targetUser.role} to ${newRole}.`,
    actorUid: adminUid,
    actorRole: UserRole.ADMIN,
    isDemo: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${targetUser.uid}`);
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function fetchAllUsersForAdmin(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(200)));
    return snap.docs.map((d) => ({ ...(d.data() as UserProfile), uid: d.id }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}
