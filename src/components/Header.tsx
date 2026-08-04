import React from 'react';
import { BookOpen, Settings, HelpCircle, FileText, CheckCircle2, AlertTriangle, Lock, HelpCircle as UnresolvedIcon } from 'lucide-react';
import { ResolvedReference } from '../types';

interface HeaderProps {
  references: ResolvedReference[];
  onOpenSettings: () => void;
  onOpenInstructions: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  references,
  onOpenSettings,
  onOpenInstructions,
}) => {
  const total = references.length;
  const oaCount = references.filter(r => r.status === 'oa_found').length;
  const landingCount = references.filter(r => r.status === 'doi_resolved_no_pdf').length;
  const paywalledCount = references.filter(r => r.status === 'paywalled').length;
  const unresolvedCount = references.filter(r => r.status === 'unresolved' || r.status === 'error').length;

  return (
    <header className="border-b border-[#E5E0D8] bg-white/80 backdrop-blur-md sticky top-0 z-30 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          
          {/* Logo & Title */}
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-[#2C3E35] text-[#F3EEE6] rounded-lg shadow-sm border border-[#1E2E27] flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-amber-200" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-serif-academic text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
                  Reference Index
                </h1>
                <span className="font-mono-academic text-[10px] tracking-wider uppercase font-semibold px-2 py-0.5 bg-amber-100/80 text-amber-900 border border-amber-200 rounded-full">
                  v1.0 • OA Resolver
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium">
                Academic citation list parser, CrossRef DOI resolver & Unpaywall PDF bundle exporter
              </p>
            </div>
          </div>

          {/* Controls & Stats */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            
            {/* Stats summary if references exist */}
            {total > 0 && (
              <div className="flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 bg-[#FAF8F5] border border-[#E5E0D8] rounded-lg text-xs font-medium text-slate-700">
                <span className="flex items-center gap-1 text-emerald-700 font-semibold" title="Open Access PDFs Available">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {oaCount} OA
                </span>
                <span className="text-slate-300">•</span>
                <span className="flex items-center gap-1 text-amber-700 font-semibold" title="DOI Resolved, No direct PDF link">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {landingCount}
                </span>
                <span className="text-slate-300">•</span>
                <span className="flex items-center gap-1 text-rose-700 font-semibold" title="Paywalled publication">
                  <Lock className="w-3.5 h-3.5" />
                  {paywalledCount}
                </span>
                {unresolvedCount > 0 && (
                  <>
                    <span className="text-slate-300">•</span>
                    <span className="flex items-center gap-1 text-slate-500 font-semibold" title="Unresolved / Not found">
                      <UnresolvedIcon className="w-3.5 h-3.5" />
                      {unresolvedCount}
                    </span>
                  </>
                )}
                <span className="text-slate-300">|</span>
                <span className="font-mono-academic text-slate-600 font-bold">{total} Total</span>
              </div>
            )}

            {/* Help / Guide Button */}
            <button
              onClick={onOpenInstructions}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E0D8] bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
              title="View Academic Policy & Usage Guide"
            >
              <HelpCircle className="w-4 h-4 text-amber-700" />
              <span className="hidden sm:inline">Guide & Policy</span>
            </button>

            {/* Settings Button */}
            <button
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E0D8] bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
              title="Configure Unpaywall Email & Google Drive Settings"
            >
              <Settings className="w-4 h-4 text-slate-600" />
              <span>Settings</span>
            </button>

          </div>

        </div>
      </div>
    </header>
  );
};
