import React, { useState } from 'react';
import { BarChart3, Users, CheckCircle2, Clock, XCircle, FileText } from 'lucide-react';

/**
 * DrivePerformanceChart
 * High-performance native SVG bar chart visualizing drive-level candidate pipelines.
 * Complies with PlaceTrack Professional Blue design system.
 */
const DrivePerformanceChart = ({ driveData = [] }) => {
  const [hoveredDrive, setHoveredDrive] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  // Filter drives with at least 1 applicant, or take top 5 most recent drives
  const displayDrives = driveData.slice(0, 6);
  const totalApplicantsAllDrives = driveData.reduce((sum, d) => sum + (d.total || 0), 0);

  if (displayDrives.length === 0 || totalApplicantsAllDrives === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-blue-600" />
            <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Drive Performance & Applicant Pipeline
            </h2>
          </div>
          <span className="text-[11px] text-slate-400 font-medium">Real-time pipeline metrics</span>
        </div>

        <div className="py-12 flex flex-col items-center justify-center text-center">
          <div className="w-12 h-12 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-400 mb-3 shadow-2xs">
            <BarChart3 className="w-6 h-6 text-slate-400" />
          </div>
          <p className="text-xs font-bold text-slate-700">No Applicant Pipeline Data Yet</p>
          <p className="text-[11px] text-slate-400 max-w-sm mt-1">
            Applicant breakdowns per drive will appear here as students apply, interview, and receive placement offers.
          </p>
        </div>
      </div>
    );
  }

  // Calculate scales
  const maxVal = Math.max(
    5,
    ...displayDrives.map(d => Math.max(d.applied || 0, d.underReview || 0, d.shortlisted || 0, d.selected || 0, d.rejected || 0, d.total || 0))
  );
  const chartHeight = 160;
  const chartWidth = 540;
  const paddingLeft = 35;
  const paddingRight = 15;
  const paddingTop = 20;
  const paddingBottom = 30;

  const innerWidth = chartWidth - paddingLeft - paddingRight;
  const innerHeight = chartHeight - paddingTop - paddingBottom;
  const groupWidth = innerWidth / displayDrives.length;
  const barWidth = Math.min(9, (groupWidth - 18) / 5);

  const getY = (val) => paddingTop + innerHeight - (val / maxVal) * innerHeight;

  // Y-axis grid ticks
  const yTicks = [0, Math.round(maxVal / 2), maxVal];

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs">
      {/* Header & Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-blue-600" />
          <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            Drive Performance & Applicant Pipeline
          </h2>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" />
            <span>Applied</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-indigo-500 inline-block" />
            <span>Under Review</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" />
            <span>Shortlisted</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-teal-600 inline-block" />
            <span>Selected</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-rose-500 inline-block" />
            <span>Rejected</span>
          </div>
        </div>
      </div>

      {/* Responsive SVG Chart */}
      <div className="relative mt-4 overflow-x-auto">
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="w-full h-auto min-w-[480px] select-none"
          onMouseLeave={() => setHoveredDrive(null)}
        >
          {/* Grid lines & Y-axis labels */}
          {yTicks.map((tick, i) => {
            const y = getY(tick);
            return (
              <g key={i}>
                <line
                  x1={paddingLeft}
                  y1={y}
                  x2={chartWidth - paddingRight}
                  y2={y}
                  stroke="#F1F5F9"
                  strokeWidth="1"
                  strokeDasharray={tick === 0 ? 'none' : '3 3'}
                />
                <text
                  x={paddingLeft - 8}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="10"
                  fill="#94A3B8"
                  fontWeight="500"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Drive Bars */}
          {displayDrives.map((drive, idx) => {
            const groupX = paddingLeft + idx * groupWidth;
            const startX = groupX + (groupWidth - barWidth * 5 - 8) / 2;

            const bars = [
              { key: 'applied', val: drive.applied || 0, color: '#2563EB' },
              { key: 'under_review', val: drive.underReview || 0, color: '#6366F1' },
              { key: 'shortlisted', val: drive.shortlisted || 0, color: '#F59E0B' },
              { key: 'selected', val: drive.selected || 0, color: '#0D9488' },
              { key: 'rejected', val: drive.rejected || 0, color: '#F43F5E' },
            ];

            const isHovered = hoveredDrive?._id === drive._id;

            return (
              <g
                key={drive._id || idx}
                className="cursor-pointer transition-opacity"
                onMouseEnter={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setHoveredDrive(drive);
                  setTooltipPos({ x: groupX + groupWidth / 2, y: paddingTop });
                }}
              >
                {/* Background hover highlight */}
                {isHovered && (
                  <rect
                    x={groupX}
                    y={paddingTop}
                    width={groupWidth}
                    height={innerHeight}
                    fill="#F8FAFC"
                    rx="4"
                  />
                )}

                {/* Bars for this drive */}
                {bars.map((bar, bIdx) => {
                  const barX = startX + bIdx * (barWidth + 2);
                  const barY = getY(bar.val);
                  const h = Math.max(0, getY(0) - barY);

                  return (
                    <rect
                      key={bar.key}
                      x={barX}
                      y={barY}
                      width={barWidth}
                      height={h}
                      fill={bar.color}
                      rx="2"
                      className="transition-all duration-300"
                    />
                  );
                })}

                {/* X-axis Label (Drive title truncated) */}
                <text
                  x={groupX + groupWidth / 2}
                  y={chartHeight - 10}
                  textAnchor="middle"
                  fontSize="9.5"
                  fill={isHovered ? '#1E293B' : '#64748B'}
                  fontWeight={isHovered ? '700' : '500'}
                >
                  {drive.jobTitle.length > 12 ? `${drive.jobTitle.slice(0, 10)}…` : drive.jobTitle}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Hover Tooltip */}
        {hoveredDrive && (
          <div
            className="absolute z-10 pointer-events-none bg-slate-900 text-white rounded-lg p-2.5 shadow-lg text-[11px] space-y-1 transform -translate-x-1/2 -translate-y-full transition-all"
            style={{
              left: `${(tooltipPos.x / chartWidth) * 100}%`,
              top: '25px',
            }}
          >
            <p className="font-bold text-white border-b border-slate-700 pb-1 truncate max-w-[180px]">
              {hoveredDrive.jobTitle}
            </p>
            <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[10px] pt-0.5">
              <span className="text-blue-300">Applied: {hoveredDrive.applied || 0}</span>
              <span className="text-indigo-300">Under Review: {hoveredDrive.underReview || 0}</span>
              <span className="text-amber-300">Shortlisted: {hoveredDrive.shortlisted || 0}</span>
              <span className="text-teal-300">Selected: {hoveredDrive.selected || 0}</span>
              <span className="text-rose-300">Rejected: {hoveredDrive.rejected || 0}</span>
            </div>
            <p className="text-[10px] text-slate-400 pt-1 border-t border-slate-800">
              Total Applicants: <strong className="text-white">{hoveredDrive.total || 0}</strong>
            </p>
          </div>
        )}
      </div>

      {/* Summary KPI Footer */}
      <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between text-[11px] text-slate-500 gap-2">
        <span>
          Visualizing candidate pipelines across <strong className="text-slate-800">{displayDrives.length}</strong> placement {displayDrives.length === 1 ? 'drive' : 'drives'}
        </span>
        <span className="font-semibold text-slate-700">
          Total Candidates: <span className="text-blue-600 font-bold">{totalApplicantsAllDrives}</span>
        </span>
      </div>
    </div>
  );
};

export default DrivePerformanceChart;
