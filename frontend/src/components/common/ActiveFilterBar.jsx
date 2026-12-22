import React from 'react';
import { X, RotateCcw, SlidersHorizontal } from 'lucide-react';

/**
 * Shared active-filter indicator bar showing matching record counts,
 * removable filter chips, and a single Reset All action.
 */
const ActiveFilterBar = ({
  total = 0,
  showingCount = 0,
  itemLabel = 'records',
  filters = [],
  onResetAll,
  loading = false
}) => {
  const hasFilters = filters.length > 0;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
      <div className="flex flex-wrap items-center gap-2 text-slate-600">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#142B4A]">
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#2563EB]" />
          {loading
            ? `Searching ${itemLabel}...`
            : `${total} matching ${total === 1 ? itemLabel.replace(/s$/, '') : itemLabel}`}
        </span>
        {!loading && total > 0 && showingCount > 0 && showingCount < total && (
          <span className="text-slate-400">• Showing {showingCount} on this page</span>
        )}
        {hasFilters && (
          <div className="flex flex-wrap items-center gap-1.5">
            {filters.map((filter) => (
              <span
                key={filter.key}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EFF6FF] border border-blue-200 text-[#1D4ED8] font-medium"
              >
                <span>{filter.label}</span>
                <button
                  type="button"
                  onClick={filter.onClear}
                  aria-label={`Remove ${filter.label} filter`}
                  className="p-0.5 rounded hover:bg-blue-200/60 transition cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {hasFilters && typeof onResetAll === 'function' && (
        <button
          type="button"
          onClick={onResetAll}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold transition cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          Reset All Filters
        </button>
      )}
    </div>
  );
};

export default ActiveFilterBar;
