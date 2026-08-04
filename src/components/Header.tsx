import React from 'react';
import { Settings, HelpCircle, CheckCircle2, AlertTriangle, Lock, FileSearch } from 'lucide-react';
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
    <header className="border-b border-[#dadce0] bg-white sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          
          {/* Logo & Google-inspired Title */}
          <div className="flex items-center gap-3">
            <div className="logo font-sans font-semibold tracking-tight text-2xl sm:text-3xl select-none">
              <span className="text-[#4285F4]">R</span>
              <span className="text-[#DB4437]">e</span>
              <span className="text-[#F4B400]">f</span>
              <span className="text-[#4285F4]">I</span>
              <span className="text-[#0F9D58]">n</span>
              <span className="text-[#DB4437]">d</span>
              <span className="text-[#4285F4]">e</span>
              <span className="text-[#0F9D58]">x</span>
            </div>
            <div className="h-5 w-[1px] bg-[#dadce0] hidden sm:block" />
            <p className="text-xs text-[#5f6368] font-medium hidden md:block">
              Academic Citation Parser & Open Access Resolver
            </p>
          </div>

          {/* Controls & Stats */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            
            {/* Stats summary if references exist */}
            {total > 0 && (
              <div className="flex items-center gap-2 px-3 py-1.5 bg-[#f8f9fa] border border-[#dadce0] rounded-full text-xs font-medium text-[#3c4043]">
                <span className="flex items-center gap-1 text-[#188038] font-semibold" title="Open Access PDFs Available">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {oaCount} OA PDFs
                </span>
                <span className="text-[#dadce0]">•</span>
                <span className="flex items-center gap-1 text-[#b06000] font-semibold" title="DOI Resolved, No direct PDF link">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {landingCount} Page
                </span>
                <span className="text-[#dadce0]">•</span>
                <span className="flex items-center gap-1 text-[#c5221f] font-semibold" title="Paywalled publication">
                  <Lock className="w-3.5 h-3.5" />
                  {paywalledCount} Paywall
                </span>
                {unresolvedCount > 0 && (
                  <>
                    <span className="text-[#dadce0]">•</span>
                    <span className="flex items-center gap-1 text-[#5f6368] font-semibold" title="Unresolved / Not found">
                      <FileSearch className="w-3.5 h-3.5" />
                      {unresolvedCount}
                    </span>
                  </>
                )}
                <span className="text-[#dadce0]">|</span>
                <span className="text-[#202124] font-bold">{total} Total</span>
              </div>
            )}

            {/* Help / Guide Button */}
            <button
              onClick={onOpenInstructions}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#dadce0] bg-[#f8f9fa] hover:bg-[#f1f3f4] text-[#3c4043] text-xs font-medium transition-colors cursor-pointer"
              title="View Academic Policy & Usage Guide"
            >
              <HelpCircle className="w-4 h-4 text-[#1a73e8]" />
              <span className="hidden sm:inline">Guide</span>
            </button>

            {/* Settings Button */}
            <button
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#dadce0] bg-[#f8f9fa] hover:bg-[#f1f3f4] text-[#3c4043] text-xs font-medium transition-colors cursor-pointer"
              title="Configure API Email & Google Drive"
            >
              <Settings className="w-4 h-4 text-[#5f6368]" />
              <span>Settings</span>
            </button>

          </div>

        </div>
      </div>
    </header>
  );
};
