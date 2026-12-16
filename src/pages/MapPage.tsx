import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { DisasterMap } from '../components/DisasterMap';
import { useReliefData } from '../contexts/ReliefDataContext';
import { type DisasterReport, ReportStatus } from '../types/domain';

export const MapPage: React.FC = () => {
  const { reports } = useReliefData();
  const [selected, setSelected] = useState<DisasterReport | null>(null);

  const underserved = useMemo(
    () =>
      reports.filter(
        (r) =>
          r.status === ReportStatus.VERIFIED &&
          !r.isDuplicateOf &&
          r.allocatedQuantity < r.requiredQuantity
      ),
    [reports]
  );

  return (
    <AppShell
      title="Dynamic Disaster Needs Map"
      subtitle="Live OpenStreetMap crisis visualization separating verified needs from pending reports."
    >
      <div className="space-y-6">
        <DisasterMap
          reports={reports}
          heightClass="h-[540px]"
          onSelectReport={(rep) => setSelected(rep)}
        />

        {selected && (
          <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-6 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
              <span>
                {selected.reportCode} · {selected.disasterType} · {selected.severity}
              </span>
              <span className="text-blue-400 font-semibold">{selected.status}</span>
            </div>
            <h2 className="text-lg font-bold text-white">{selected.title}</h2>
            <p className="text-sm text-slate-300">{selected.description}</p>
            <div className="pt-2 text-xs text-slate-300 font-mono">
              Location: {selected.villageTown}, {selected.district}, {selected.state} · Affected:{' '}
              {selected.affectedPeople.toLocaleString()} · Required: {selected.requiredQuantity}{' '}
              {selected.requiredCategory} · Allocated: {selected.allocatedQuantity} · Delivered:{' '}
              {selected.deliveredQuantity}
            </div>
          </div>
        )}

        <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#1E3150] flex items-center justify-between">
            <h2 className="text-base font-bold text-white">
              Underserved Verified Locations
            </h2>
            <span className="text-xs font-mono text-red-400 font-semibold tabular-nums">
              {underserved.length} location(s) with unmet need
            </span>
          </div>
          {underserved.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              All verified incident locations currently have matching resource allocations.
            </div>
          ) : (
            <div className="divide-y divide-[#192944]">
              {underserved.map((rep) => (
                <div
                  key={rep.id}
                  onClick={() => setSelected(rep)}
                  className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-[#142540] cursor-pointer text-xs"
                >
                  <div>
                    <span className="font-bold text-white">
                      {rep.villageTown}, {rep.district}
                    </span>
                    <span className="text-slate-400 ml-2">
                      · {rep.severity} · {rep.affectedPeople.toLocaleString()} affected
                    </span>
                  </div>
                  <span className="font-mono font-semibold text-red-400 tabular-nums">
                    Shortage: {(rep.requiredQuantity - rep.allocatedQuantity).toLocaleString()}{' '}
                    {rep.requiredCategory}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
};
