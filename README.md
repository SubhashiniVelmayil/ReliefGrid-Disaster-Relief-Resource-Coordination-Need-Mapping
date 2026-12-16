# ReliefGrid — Disaster Relief Resource Coordination and Need Mapping Platform

A full-stack disaster response coordination platform built with React, TypeScript, Vite, Tailwind CSS, Express, Firebase (Authentication, Cloud Firestore, Storage), Leaflet + OpenStreetMap, IndexedDB + Service Workers (PWA), Recharts, and server-side Google Gemini AI verification.

## Core Capabilities
- **Firebase Authentication & Role-Based Access Control (RBAC)**: Real Email/Password sign-up/login, Google Sign-In, email password reset, persistent sessions, and strict server/rules-enforced role separation (`public`, `volunteer`, `ngo`, `admin`). Public registration can never self-assign `admin`.
- **Emergency Reporting & Offline PWA Queue**: GPS-tagged reporting with photo upload to Firebase Storage and automatic IndexedDB offline queuing + deduplicated synchronization upon reconnection.
- **AI-Assisted Report Verification (Gemini)**: Server-side `/api/ai/verify-report` analyzes duplicate phrasing, geospatial distance, conflicting claims, and missing details while requiring a human administrator for final approval.
- **Dynamic Disaster Needs Map**: Interactive Leaflet/OpenStreetMap GIS map separating confirmed vs. unverified incidents, highlighting underserved locations, and filtering by type, severity, and status.
- **Resource Inventory & Atomic Allocation**: NGO/Admin stockpile tracking with negative-stock guards and Firestore transaction-backed allocation + delivery generation.
- **Volunteer Coordination & Delivery Tracking**: Task pool claiming, mission status updates, and delivery confirmations that atomically update report fulfilled quantities.
- **Live Admin Analytics**: Recharts visualizations computed directly from Firestore collections, plus an optional admin-only isolated `[DEMO]` dataset generator.

## Environment Variables
Configure secrets in the environment (never commit real secrets):
- `GEMINI_API_KEY`: Google Gemini API key (server-side only, never exposed to browser).
- `APP_URL`: Public application URL.
- `PORT`: Server listening port (defaults to `3000`).

## Firebase Setup & Authentication Configuration
1. Firebase project configuration is stored in `firebase-applet-config.json`.
2. In the **Firebase Console -> Authentication -> Sign-in method**:
   - **Google** sign-in is enabled by default.
   - Enable **Email/Password** to allow email-based registration and password reset flows.
3. Deploy Firestore Security Rules (`firestore.rules`) via Firebase CLI or the AI Studio Firebase integration.

## Database Structure (`firebase-blueprint.json`)
- `users/{userId}` — PII-protected profiles (readable only by owner or admin).
- `admins/{userId}` — Authorized administrator registry (admin-managed).
- `disasterReports/{reportId}` — Emergency reports + `private/contact` subcollection for isolated reporter contact PII.
- `reportVerifications/{verificationId}` — AI verification analyses and human decisions.
- `resources/{resourceId}` — Relief stockpile inventory.
- `resourceAllocations/{allocationId}` — Approved resource-to-report allocations.
- `volunteerTasks/{taskId}` — Field dispatch tasks.
- `deliveries/{deliveryId}` — Shipment dispatch and delivery confirmations.
- `notifications/{notificationId}` — User and role-scoped alerts.
- `auditLogs/{logId}` — Immutable operational audit trail.

## Local Development & Production Deployment
```bash
npm install
npm run dev        # Runs Express + Vite middleware on http://localhost:3000
npm run lint       # Type-check with TypeScript
npm run build      # Builds production frontend bundle to dist/
NODE_ENV=production npm start  # Serves production app and API routes via server.ts
```
