# Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Role Integrity**: Public registration may only assign `role` in `['public', 'volunteer', 'ngo']`. No user may self-assign `'admin'` during signup or profile update. Only a verified existing administrator (`isAdmin()`) may write to `/admins/{userId}` or elevate `users/{userId}.role` to `'admin'`.
2. **PII Isolation**: User profiles (`/users/{userId}`) containing `email` and `phone` are readable only by `isOwner(userId)` or `isAdmin()`. Reporter contact details are isolated in `/disasterReports/{reportId}/private/contact`, readable only by the report author or `isAdmin()`.
3. **Verification Authority**: Every new `disasterReports` document must start with `status == 'Pending'`, `allocatedQuantity == 0`, and `deliveredQuantity == 0`. Only `isAdmin()` may transition a report to `'Verified'`, `'Rejected'`, or `'Resolved'`.
4. **Inventory & Atomic Allocation Safety**: `resources.availableQuantity` must always be `>= 0` and `<= totalQuantity`. Only `isAdmin()` may create `resourceAllocations` and `deliveries`.
5. **Volunteer Task Ownership**: Only `isAdmin()` may create or cancel tasks. Volunteers may only claim `'Available'` tasks or update progress/status on tasks assigned to `request.auth.uid`.
6. **Temporal & Creator Integrity**: Every created document must bind `createdBy == request.auth.uid`, `createdAt == request.time`, and `updatedAt == request.time`. `createdBy` and `createdAt` are immutable on update.
7. **Immutable Audit Trail**: `auditLogs` cannot be updated by anyone, and only demo audit entries (`isDemo == true`) may be deleted by an admin during demo cleanup.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Admin Self-Registration**: Unprivileged user creates `/users/{uid}` with `role: 'admin'`. -> `PERMISSION_DENIED`.
2. **Privilege Escalation Update**: Existing public user updates `/users/{uid}` changing `role` from `'public'` to `'admin'`. -> `PERMISSION_DENIED`.
3. **Email Spoofing Admin Bypass**: User with admin email string but `email_verified: false` attempts to verify a disaster report. -> `PERMISSION_DENIED`.
4. **PII Cross-User Read**: Authenticated public user attempts `get` or `list` on `/users/{otherUid}`. -> `PERMISSION_DENIED`.
5. **Report Status Bypass on Create**: Public user creates `/disasterReports/{id}` with `status: 'Verified'` or `allocatedQuantity: 500`. -> `PERMISSION_DENIED`.
6. **Shadow Field Injection**: Authenticated user updates their pending report adding an undocumented field `adminOverride: true`. -> `PERMISSION_DENIED`.
7. **Terminal Report Tampering**: Report author attempts to modify a `'Verified'` or `'Resolved'` report. -> `PERMISSION_DENIED`.
8. **Negative Inventory Write**: NGO attempts to update `/resources/{id}` setting `availableQuantity: -10`. -> `PERMISSION_DENIED`.
9. **Cross-NGO Resource Hijack**: NGO A attempts to update or delete NGO B's `/resources/{id}`. -> `PERMISSION_DENIED`.
10. **Unauthorized Task Creation**: Volunteer attempts to create a `/volunteerTasks/{id}` document directly. -> `PERMISSION_DENIED`.
11. **Audit Log Tampering**: User or admin attempts to `update` an existing `/auditLogs/{id}` entry. -> `PERMISSION_DENIED`.
12. **ID Poisoning / Size Exhaustion**: Attacker writes to `/disasterReports/{200-char-invalid-id}` or submits a 2MB `description`. -> `PERMISSION_DENIED`.
