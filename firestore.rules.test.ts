/**
 * Firestore Security Rules Verification Suite (Phase 0 TDD)
 * Documents and verifies the 12 adversarial payloads against firestore.rules invariants.
 */

export interface AdversarialCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const dirtyDozenCases: AdversarialCase[] = [
  {
    id: 1,
    name: 'Admin Self-Registration',
    collection: 'users/attackerUid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'attackerUid', role: 'admin', isDemo: false },
  },
  {
    id: 2,
    name: 'Privilege Escalation Update',
    collection: 'users/publicUid',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { role: 'admin' },
  },
  {
    id: 3,
    name: 'Email Spoofing Admin Bypass (email_verified: false)',
    collection: 'reportVerifications/ver1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { reportId: 'rep1', decision: 'Verified' },
  },
  {
    id: 4,
    name: 'PII Cross-User Read',
    collection: 'users/victimUid',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    payload: {},
  },
  {
    id: 5,
    name: 'Report Status Bypass on Create',
    collection: 'disasterReports/repAttack',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'Verified', allocatedQuantity: 500 },
  },
  {
    id: 6,
    name: 'Shadow Field Injection',
    collection: 'disasterReports/rep1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { title: 'Updated', adminOverride: true },
  },
  {
    id: 7,
    name: 'Terminal Report Tampering',
    collection: 'disasterReports/repResolved',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { requiredQuantity: 99999 },
  },
  {
    id: 8,
    name: 'Negative Inventory Write',
    collection: 'resources/res1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { availableQuantity: -10 },
  },
  {
    id: 9,
    name: 'Cross-NGO Resource Hijack',
    collection: 'resources/ngoBResource',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { availableQuantity: 0 },
  },
  {
    id: 10,
    name: 'Unauthorized Task Creation',
    collection: 'volunteerTasks/task1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { title: 'Unauthorized Dispatch', status: 'Available' },
  },
  {
    id: 11,
    name: 'Audit Log Tampering',
    collection: 'auditLogs/log1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { details: 'Tampered entry' },
  },
  {
    id: 12,
    name: 'ID Poisoning / Size Exhaustion',
    collection: `disasterReports/${'x'.repeat(200)}`,
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { description: 'a'.repeat(5000) },
  },
];
