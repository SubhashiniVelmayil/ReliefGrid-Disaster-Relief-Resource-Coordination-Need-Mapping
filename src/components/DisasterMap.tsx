import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  type DisasterReport,
  DisasterType,
  ReportStatus,
  SeverityLevel,
} from '../types/domain';

interface DisasterMapProps {
  reports: DisasterReport[];
  heightClass?: string;
  onSelectReport?: (report: DisasterReport) => void;
}

const MARKER_COLORS: Record<string, string> = {
  Resolved: '#16A34A',
  Critical: '#DC2626',
  High: '#EA580C',
  Medium: '#EAB308',
  Low: '#2563EB',
};

function getMarkerColor(report: DisasterReport): string {
  if (report.status === ReportStatus.RESOLVED) return MARKER_COLORS.Resolved;
  return MARKER_COLORS[report.severity] || MARKER_COLORS.Medium;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const DisasterMap: React.FC<DisasterMapProps> = ({
  reports,
  heightClass = 'h-[520px]',
  onSelectReport,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [verificationFilter, setVerificationFilter] = useState<
    'ALL' | 'VERIFIED' | 'UNVERIFIED' | 'UNDERSERVED'
  >('ALL');

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (typeFilter !== 'ALL' && r.disasterType !== typeFilter) return false;
      if (severityFilter !== 'ALL' && r.severity !== severityFilter) return false;
      if (verificationFilter === 'VERIFIED') {
        return r.status === ReportStatus.VERIFIED || r.status === ReportStatus.RESOLVED;
      }
      if (verificationFilter === 'UNVERIFIED') {
        return r.status === ReportStatus.PENDING || r.status === ReportStatus.UNDER_REVIEW;
      }
      if (verificationFilter === 'UNDERSERVED') {
        return (
          r.status === ReportStatus.VERIFIED &&
          !r.isDuplicateOf &&
          r.allocatedQuantity < r.requiredQuantity
        );
      }
      return r.status !== ReportStatus.REJECTED;
    });
  }, [reports, typeFilter, severityFilter, verificationFilter]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [21.1458, 79.0882],
      zoom: 5,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const bounds: L.LatLngExpression[] = [];

    filteredReports.forEach((report) => {
      if (!Number.isFinite(report.latitude) || !Number.isFinite(report.longitude)) return;

      const isVerified =
        report.status === ReportStatus.VERIFIED || report.status === ReportStatus.RESOLVED;
      const isUnderserved =
        report.status === ReportStatus.VERIFIED &&
        !report.isDuplicateOf &&
        report.allocatedQuantity === 0;
      const color = getMarkerColor(report);

      if (isUnderserved) {
        L.circleMarker([report.latitude, report.longitude], {
          radius: 17,
          color: '#DC2626',
          weight: 2,
          dashArray: '4 4',
          fillOpacity: 0.08,
          fillColor: '#DC2626',
        }).addTo(group);
      }

      const marker = L.circleMarker([report.latitude, report.longitude], {
        radius: report.severity === SeverityLevel.CRITICAL ? 10 : 8,
        color: isVerified ? '#0F172A' : color,
        weight: 2,
        dashArray: isVerified ? undefined : '3 3',
        fillColor: color,
        fillOpacity: isVerified ? 0.9 : 0.45,
      });

      const popupHtml = `
        <div style="min-width:220px;font-family:Public Sans,sans-serif;">
          <div style="font-size:11px;color:#475569;margin-bottom:4px;">
            ${escapeHtml(report.reportCode)} · ${
        isVerified ? 'Confirmed Need' : 'Unverified (' + escapeHtml(report.status) + ')'
      }
          </div>
          <div style="font-weight:700;font-size:14px;color:#0F172A;margin-bottom:6px;">
            ${escapeHtml(report.title)}
          </div>
          <div style="font-size:12px;color:#334155;line-height:1.5;">
            <strong>Location:</strong> ${escapeHtml(report.villageTown)}, ${escapeHtml(
        report.district
      )}<br/>
            <strong>Type / Severity:</strong> ${escapeHtml(report.disasterType)} · ${escapeHtml(
        report.severity
      )}<br/>
            <strong>Affected People:</strong> ${report.affectedPeople.toLocaleString()}<br/>
            <strong>Required:</strong> ${report.requiredQuantity.toLocaleString()} ${escapeHtml(
        report.requiredCategory
      )}<br/>
            <strong>Allocated / Delivered:</strong> ${report.allocatedQuantity.toLocaleString()} / ${report.deliveredQuantity.toLocaleString()}
          </div>
          ${
            isUnderserved
              ? '<div style="margin-top:6px;font-size:11px;font-weight:700;color:#DC2626;">UNDERSERVED LOCATION — 0 RESOURCES ALLOCATED</div>'
              : ''
          }
        </div>
      `;

      marker.bindPopup(popupHtml);
      marker.on('click', () => {
        if (onSelectReport) onSelectReport(report);
      });
      marker.addTo(group);
      bounds.push([report.latitude, report.longitude]);
    });

    if (bounds.length > 0) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [40, 40], maxZoom: 11 });
    }
  }, [filteredReports, onSelectReport]);

  return (
    <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl overflow-hidden">
      {/* Filter Toolbar */}
      <div className="p-4 border-b border-[#1E3150] flex flex-wrap items-center justify-between gap-4 bg-[#0B1628]">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter by disaster type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#263C5E] text-xs font-medium text-slate-100 bg-[#091322]"
          >
            <option value="ALL">All Disaster Types</option>
            {Object.values(DisasterType).map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#263C5E] text-xs font-medium text-slate-100 bg-[#091322]"
          >
            <option value="ALL">All Severities</option>
            {Object.values(SeverityLevel).map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-[#08111F] border border-[#1E3150] rounded-lg">
            {(['ALL', 'VERIFIED', 'UNVERIFIED', 'UNDERSERVED'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setVerificationFilter(tab)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  verificationFilter === tab
                    ? 'bg-[#1D3557] text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {tab === 'ALL'
                  ? 'All'
                  : tab === 'VERIFIED'
                  ? 'Verified'
                  : tab === 'UNVERIFIED'
                  ? 'Unverified'
                  : 'Underserved'}
              </button>
            ))}
          </div>
        </div>

        <div className="text-xs text-slate-400 font-mono tabular-nums">
          {filteredReports.length} locations plotted
        </div>
      </div>

      {/* Map Canvas */}
      <div className={`w-full ${heightClass} relative bg-[#091322]`}>
        <div ref={containerRef} className="w-full h-full" />
        {filteredReports.length === 0 && (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
            <div className="bg-[#0F1D32]/95 border border-[#263C5E] rounded-lg px-4 py-3 text-xs font-medium text-slate-200">
              No matching incident coordinates recorded for the selected filters.
            </div>
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="px-4 py-3 border-t border-[#1E3150] bg-[#0B1628] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-300">
        <span className="font-semibold text-white">Map Legend:</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-[#DC2626] border border-white/60" />
          Critical
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-[#EA580C] border border-white/60" />
          High
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-[#EAB308] border border-white/60" />
          Medium
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-[#16A34A] border border-white/60" />
          Resolved
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full border-2 border-dashed border-slate-300 bg-slate-500/40" />
          Unverified (Dashed)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 rounded-full border-2 border-dashed border-[#DC2626]" />
          Underserved (0 Allocated)
        </span>
      </div>
    </div>
  );
};
