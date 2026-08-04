import React from 'react';
import { Search, CheckSquare, Square, Filter, CheckCircle2, AlertTriangle, Lock, HelpCircle } from 'lucide-react';
import { ReferenceStatus, ResolvedReference } from '../types';

interface FilterBarProps {
  references: ResolvedReference[];
  activeFilter: 'all' | ReferenceStatus;
  onFilterChange: (filter: 'all' | ReferenceStatus) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  onSelectOaOnly: () => void;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  references,
  activeFilter,
  onFilterChange,
  searchQuery,
  onSearchChange,
  onSelectAll,
  onDeselectAll,
  onSelectOaOnly,
}) => {
  const totalCount = references.length;
  const selectedCount = references.filter(r => r.selected).length;
  const oaCount = references.filter(r => r.status === 'oa_found').length;
  const landingCount = references.filter(r => r.status === 'doi_resolved_no_pdf').length;
  const paywalledCount = references.filter(r => r.status === 'paywalled').length;
  const unresolvedCount = references.filter(r => r.status === 'unresolved' || r.status === 'error').length;

  if (totalCount === 0) return null;

  return (
    <div className="bg-white border border-[#E5E0D8] rounded-xl p-4 shadow-xs mb-6 space-y-4">
      
      {/* Top Row: Filter Tabs & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        
        {/* Status Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#FAF8F5] border border-[#E8E3DA] rounded-lg">
          
          <button
            onClick={() => onFilterChange('all')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeFilter === 'all'
                ? 'bg-white text-slate-900 shadow-2xs border border-slate-200'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
          >
            All ({totalCount})
          </button>

          <button
            onClick={() => onFilterChange('oa_found')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeFilter === 'oa_found'
                ? 'bg-emerald-50 text-emerald-900 border border-emerald-300 shadow-2xs'
                : 'text-slate-600 hover:text-emerald-800 hover:bg-emerald-50/50'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>OA PDFs ({oaCount})</span>
          </button>

          <button
            onClick={() => onFilterChange('doi_resolved_no_pdf')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeFilter === 'doi_resolved_no_pdf'
                ? 'bg-amber-50 text-amber-900 border border-amber-300 shadow-2xs'
                : 'text-slate-600 hover:text-amber-800 hover:bg-amber-50/50'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            <span>DOI Landing ({landingCount})</span>
          </button>

          <button
            onClick={() => onFilterChange('paywalled')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeFilter === 'paywalled'
                ? 'bg-rose-50 text-rose-900 border border-rose-300 shadow-2xs'
                : 'text-slate-600 hover:text-rose-800 hover:bg-rose-50/50'
            }`}
          >
            <Lock className="w-3.5 h-3.5 text-rose-600" />
            <span>Paywalled ({paywalledCount})</span>
          </button>

          {unresolvedCount > 0 && (
            <button
              onClick={() => onFilterChange('unresolved')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                activeFilter === 'unresolved'
                  ? 'bg-slate-200 text-slate-900 border border-slate-300 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5 text-slate-500" />
              <span>Unresolved ({unresolvedCount})</span>
            </button>
          )}

        </div>

        {/* Search input */}
        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search titles, authors, DOI..."
            className="w-full text-xs pl-9 pr-3 py-1.5 bg-[#FAF9F6] border border-[#E0DACE] rounded-lg text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#2C3E35] focus:bg-white placeholder:text-slate-400 font-sans"
          />
        </div>

      </div>

      {/* Bottom Row: Selection Toggles & Export Counter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-t border-[#F0ECE1] pt-3 text-xs">
        
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-700">Selection:</span>
          
          <button
            onClick={onSelectAll}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium transition-colors cursor-pointer"
          >
            <CheckSquare className="w-3.5 h-3.5 text-slate-600" />
            Select All
          </button>

          <button
            onClick={onDeselectAll}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium transition-colors cursor-pointer"
          >
            <Square className="w-3.5 h-3.5 text-slate-500" />
            Deselect All
          </button>

          <button
            onClick={onSelectOaOnly}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold border border-emerald-200 transition-colors cursor-pointer"
          >
            Select OA Only
          </button>
        </div>

        <div className="font-mono-academic font-medium text-slate-600 bg-amber-50/80 px-2.5 py-1 rounded border border-amber-200/80">
          Selected for export bundle: <strong className="text-amber-900 font-bold">{selectedCount}</strong> of {totalCount}
        </div>

      </div>

    </div>
  );
};
