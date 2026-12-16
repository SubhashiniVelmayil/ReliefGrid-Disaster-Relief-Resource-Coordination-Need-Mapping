import {
  type AllocationRecommendation,
  type DisasterReport,
  type ReliefResource,
  ReportStatus,
  SeverityLevel,
} from '../types/domain';

export function computeDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

const SEVERITY_WEIGHT: Record<SeverityLevel, number> = {
  [SeverityLevel.CRITICAL]: 100,
  [SeverityLevel.HIGH]: 70,
  [SeverityLevel.MEDIUM]: 40,
  [SeverityLevel.LOW]: 15,
};

function isResourceExpired(expiryDate?: string): boolean {
  if (!expiryDate || !expiryDate.trim()) return false;
  const parsed = Date.parse(expiryDate);
  if (Number.isNaN(parsed)) return false;
  const todayMidnight = new Date();
  todayMidnight.setHours(0, 0, 0, 0);
  return parsed < todayMidnight.getTime();
}

/**
 * Deterministic intelligent resource allocation engine.
 * - Evaluates ONLY Verified, non-duplicate reports with remaining unmet demand.
 * - Matches against non-expired inventory in the required category.
 * - Tracks virtual remaining stock across recommendations so no stock is double-allocated.
 */
export function generateAllocationRecommendations(
  reports: DisasterReport[],
  resources: ReliefResource[]
): AllocationRecommendation[] {
  const eligibleReports = reports
    .filter(
      (r) =>
        r.status === ReportStatus.VERIFIED &&
        !r.isDuplicateOf &&
        r.requiredQuantity - r.allocatedQuantity > 0
    )
    .sort((a, b) => {
      const scoreA = SEVERITY_WEIGHT[a.severity] * 1000 + a.affectedPeople;
      const scoreB = SEVERITY_WEIGHT[b.severity] * 1000 + b.affectedPeople;
      return scoreB - scoreA;
    });

  // Track virtual available stock per resource ID to prevent double allocation
  const virtualStock = new Map<string, number>();
  for (const res of resources) {
    if (res.availableQuantity > 0 && !isResourceExpired(res.expiryDate)) {
      virtualStock.set(res.id, res.availableQuantity);
    }
  }

  const recommendations: AllocationRecommendation[] = [];

  for (const report of eligibleReports) {
    let remainingNeed = Math.max(0, report.requiredQuantity - report.allocatedQuantity);
    if (remainingNeed <= 0) continue;

    // Find matching resources sorted by earliest expiry (FEFO) then nearest distance
    const matchingResources = resources
      .filter((res) => res.category === report.requiredCategory && (virtualStock.get(res.id) ?? 0) > 0)
      .map((res) => ({
        resource: res,
        distanceKm: computeDistanceKm(report.latitude, report.longitude, res.storageLat, res.storageLng),
      }))
      .sort((a, b) => {
        const expA = a.resource.expiryDate ? Date.parse(a.resource.expiryDate) : Number.MAX_SAFE_INTEGER;
        const expB = b.resource.expiryDate ? Date.parse(b.resource.expiryDate) : Number.MAX_SAFE_INTEGER;
        if (expA !== expB && (a.resource.expiryDate || b.resource.expiryDate)) {
          return expA - expB;
        }
        return a.distanceKm - b.distanceKm;
      });

    for (const { resource, distanceKm } of matchingResources) {
      if (remainingNeed <= 0) break;
      const availableNow = virtualStock.get(resource.id) ?? 0;
      if (availableNow <= 0) continue;

      const suggestedQty = Math.min(remainingNeed, availableNow);
      if (suggestedQty <= 0) continue;

      virtualStock.set(resource.id, availableNow - suggestedQty);
      remainingNeed -= suggestedQty;

      const priorityScore =
        SEVERITY_WEIGHT[report.severity] +
        Math.min(50, Math.round(report.affectedPeople / 50)) +
        Math.max(0, Math.round(30 - distanceKm / 10));

      const reasons: string[] = [
        `${report.severity} severity affecting ${report.affectedPeople.toLocaleString()} people`,
        `${distanceKm} km from ${resource.storageLocation}`,
      ];
      if (resource.expiryDate) {
        reasons.push(`FEFO stock expires ${resource.expiryDate}`);
      }
      if (report.allocatedQuantity === 0) {
        reasons.push('Currently underserved (0 allocated)');
      }

      recommendations.push({
        reportId: report.id,
        reportCode: report.reportCode,
        reportTitle: report.title,
        villageTown: report.villageTown,
        severity: report.severity,
        affectedPeople: report.affectedPeople,
        latitude: report.latitude,
        longitude: report.longitude,
        category: report.requiredCategory,
        outstandingNeed: report.requiredQuantity - report.allocatedQuantity,
        resourceId: resource.id,
        resourceName: resource.name,
        donorUid: resource.ownerUid,
        donorOrg: resource.donorOrg,
        availableStock: availableNow,
        suggestedQuantity: suggestedQty,
        remainingShortage: remainingNeed,
        distanceKm,
        expiryDate: resource.expiryDate,
        priorityScore,
        priorityReason: reasons.join(' · '),
      });
    }
  }

  return recommendations.sort((a, b) => b.priorityScore - a.priorityScore);
}
