import React from 'react';
import { PieChart, Inbox, Loader2 } from 'lucide-react';

const STATUS_META = [
  {
    key: 'selected',
    label: 'Selected',
    color: '#0D9488',
    badgeClass: 'bg-teal-50/80 border-teal-200 text-teal-900',
    dotClass: 'bg-teal-600'
  },
  {
    key: 'shortlisted',
    label: 'Shortlisted',
    color: '#F59E0B',
    badgeClass: 'bg-amber-50/80 border-amber-200 text-amber-900',
    dotClass: 'bg-amber-500'
  },
  {
    key: 'under_review',
    label: 'Under Review',
    color: '#6366F1',
    badgeClass: 'bg-indigo-50/80 border-indigo-200 text-indigo-900',
    dotClass: 'bg-indigo-500'
  },
  {
    key: 'applied',
    label: 'Applied',
    color: '#2563EB',
    badgeClass: 'bg-blue-50/80 border-blue-200 text-blue-900',
    dotClass: 'bg-blue-600'
  },
  {
    key: 'rejected',
    label: 'Rejected',
    color: '#F43F5E',
    badgeClass: 'bg-rose-50/80 border-rose-200 text-rose-900',
    dotClass: 'bg-rose-500'
  }
];

/**
 * StatusPipelineChart
 * Responsive SVG donut + horizontal breakdown visualization for 5-stage application pipelines.
 * Handles zero-total and loading states safely.
 */
const StatusPipelineChart = ({
  title = 'Application Status Breakdown',
  subtitle = 'Distribution across placement stages',
  counts = {},
  total = 0,
  loading = false,
  emptyTitle = 'No Applications Recorded',
  emptyDescription = 'Stage distribution will appear once applications are submitted.'
}) => {
  const safeTotal = Math.max(0, Number(total) || 0);
  const pct = (val) => (safeTotal > 0 ? Number(((val / safeTotal) * 100).toFixed(1)) : 0);

  // SVG Donut geometry (circumference = 2 * pi * 36 ≈ 226.19)
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  let cumulativeOffset = 0;

  const segments = STATUS_META.map((item) => {
    const val = Math.max(0, Number(counts[item.key]) || 0);
    const ratio = safeTotal > 0 ? val / safeTotal : 0;
    const length = ratio * circumference;
    const offset = cumulativeOffset;
    cumulativeOffset += length;
    return {
      ...item,
      value: val,
      percent: pct(val),
      strokeDasharray: `${length} ${circumference}`,
      strokeDashoffset: -offset
    };
  });

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between space-y-4">
      <div>
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <PieChart className="w-4 h-4 text-blue-600" />
              <span>{title}</span>
            </h2>
            {subtitle && <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          {!loading && safeTotal > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 font-mono">
              Total: {safeTotal}
            </span>
          )}
        </div>

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin text-blue-600 mb-2" />
            <span className="text-xs">Loading pipeline breakdown...</span>
          </div>
        ) : safeTotal === 0 ? (
          <div className="py-10 text-center text-slate-400 text-xs">
            <Inbox className="w-8 h-8 mx-auto text-slate-300 mb-1.5" />
            <p className="font-semibold text-slate-700">{emptyTitle}</p>
            <p className="text-[11px] text-slate-400 mt-1 max-w-xs mx-auto">{emptyDescription}</p>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {/* Donut SVG + Summary */}
            <div className="flex flex-col sm:flex-row items-center gap-3.5">
              <div className="relative w-24 h-24 flex-shrink-0">
                <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90" aria-label={title}>
                  <circle
                    cx="50"
                    cy="50"
                    r={radius}
                    fill="transparent"
                    stroke="#F1F5F9"
                    strokeWidth="12"
                  />
                  {segments.map(
                    (seg) =>
                      seg.value > 0 && (
                        <circle
                          key={seg.key}
                          cx="50"
                          cy="50"
                          r={radius}
                          fill="transparent"
                          stroke={seg.color}
                          strokeWidth="12"
                          strokeDasharray={seg.strokeDasharray}
                          strokeDashoffset={seg.strokeDashoffset}
                        />
                      )
                  )}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-lg font-extrabold text-[#142B4A] leading-none">{safeTotal}</span>
                  <span className="text-[10px] font-semibold text-slate-400 uppercase mt-0.5">Total</span>
                </div>
              </div>

              {/* Stacked Percentage Bar + Stage Legend */}
              <div className="w-full space-y-2 text-xs">
                {segments.map((seg) => (
                  <div
                    key={seg.key}
                    className={`px-2 py-1.5 rounded-lg border flex items-center justify-between ${seg.badgeClass}`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${seg.dotClass}`} />
                      <span className="font-semibold whitespace-nowrap">{seg.label}</span>
                    </div>
                    <span className="font-bold font-mono text-[11px] flex-shrink-0 ml-1.5">
                      {seg.value} ({seg.percent}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default StatusPipelineChart;
