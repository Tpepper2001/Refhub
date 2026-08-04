import React from 'react';
import { Loader2, CheckCircle, Database, Search } from 'lucide-react';

interface ProgressBarProps {
  total: number;
  current: number;
  currentText?: string;
  stage?: 'parsing' | 'crossref' | 'unpaywall' | 'done';
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  total,
  current,
  currentText,
  stage = 'crossref',
}) => {
  if (total === 0) return null;

  const percentage = Math.min(100, Math.round((current / total) * 100));

  return (
    <div className="bg-[#2C3E35] text-[#FAF8F5] border border-[#1E2E27] rounded-xl p-4 shadow-md mb-8 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-amber-300" />
          <h3 className="font-serif-academic font-medium text-base text-amber-100">
            Resolving Reference Metadata & Open Access Status
          </h3>
        </div>
        <div className="font-mono-academic text-xs text-amber-200/90 bg-black/20 px-2.5 py-1 rounded-md border border-amber-500/20">
          Item {current} of {total} ({percentage}%)
        </div>
      </div>

      {/* Progress Track */}
      <div className="w-full bg-black/30 rounded-full h-2 overflow-hidden mb-3 border border-white/10">
        <div
          className="bg-gradient-to-r from-amber-400 to-emerald-400 h-full transition-all duration-300 ease-out"
          style={{ width: `${percentage}%` }}
        />
      </div>

      {/* Live Stage Status */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
        <div className="flex items-center gap-2 truncate max-w-xl">
          <span className="font-mono-academic font-semibold text-amber-300 shrink-0">
            {stage === 'crossref' ? '[1/2 CrossRef]' : stage === 'unpaywall' ? '[2/2 Unpaywall]' : '[Processing]'}
          </span>
          <span className="truncate italic text-slate-200 font-serif-academic">
            "{currentText || 'Processing reference string...'}"
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0 text-[11px] font-mono-academic text-slate-400">
          <span className="flex items-center gap-1 text-emerald-300">
            <Search className="w-3 h-3" /> CrossRef API
          </span>
          <span>→</span>
          <span className="flex items-center gap-1 text-amber-300">
            <Database className="w-3 h-3" /> Unpaywall API
          </span>
        </div>
      </div>
    </div>
  );
};
