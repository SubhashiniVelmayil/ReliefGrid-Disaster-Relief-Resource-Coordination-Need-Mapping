/**
 * Synchronized validation boundaries matching firebase-blueprint.json & firestore.rules.
 */
export const VALIDATION_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  ID_MAX: 128,
  EMAIL_PATTERN: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  PHONE_PATTERN: /^\+?[0-9\s\-()]{7,24}$/,
  FULL_NAME_MIN: 2,
  FULL_NAME_MAX: 100,
  EMAIL_MAX: 160,
  PHONE_MIN: 7,
  PHONE_MAX: 24,
  ORG_NAME_MAX: 140,
  REPORT_CODE_MAX: 32,
  REPORT_TITLE_MIN: 3,
  REPORT_TITLE_MAX: 140,
  REPORT_DESC_MIN: 10,
  REPORT_DESC_MAX: 2000,
  LOCATION_MIN: 2,
  LOCATION_MAX: 200,
  ADMIN_UNIT_MIN: 2,
  ADMIN_UNIT_MAX: 100,
  CONTACT_MIN: 5,
  CONTACT_MAX: 140,
  RESOURCE_NAME_MIN: 2,
  RESOURCE_NAME_MAX: 120,
  UNIT_MAX: 40,
  RESOURCE_DESC_MAX: 600,
  NOTES_MAX: 1000,
  MAX_POPULATION_OR_QTY: 10000000,
};

export const BOOTSTRAPPED_ADMIN_EMAIL = 'subhashinivelmayil2006@gmail.com';

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) return 'Password must be at least 8 characters long.';
  if (!/[A-Z]/.test(password)) return 'Password must include at least one uppercase letter.';
  if (!/[a-z]/.test(password)) return 'Password must include at least one lowercase letter.';
  if (!/[0-9]/.test(password)) return 'Password must include at least one digit.';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Password must include at least one special character.';
  return null;
}

export function validateCoordinates(lat: number, lng: number): string | null {
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    return 'Latitude must be between -90 and 90.';
  }
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
    return 'Longitude must be between -180 and 180.';
  }
  return null;
}

export function sanitizeText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function generateReadableReportCode(): string {
  const year = new Date().getFullYear();
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `DR-${year}-${suffix}`;
}
