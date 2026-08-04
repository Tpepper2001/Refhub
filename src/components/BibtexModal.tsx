import React, { useState } from 'react';
import { X, Copy, Check, Code } from 'lucide-react';
import { ResolvedReference } from '../types';

interface BibtexModalProps {
  reference: ResolvedReference | null;
  onClose: () => void;
}

export const BibtexModal: React.FC<BibtexModalProps> = ({ reference, onClose }) => {
  const [copied, setCopied] = useState(false);

  if (!reference) return null;

  const handleCopy = () => {
    if (reference.bibtex) {
      navigator.clipboard.writeText(reference.bibtex);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
      <div className="bg-white border border-[#E5E0D8] rounded-2xl max-w-2xl w-full p-6 shadow-xl relative space-y-4">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Code className="w-5 h-5 text-[#2C3E35]" />
            <h3 className="font-serif-academic font-semibold text-lg text-slate-900">
              BibTeX Citation Record
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Paper title preview */}
        <div className="bg-[#FAF8F5] p-3 rounded-lg border border-[#E5E0D8]">
          <p className="font-serif-academic text-sm font-medium text-slate-800 line-clamp-2">
            {reference.metadata?.title || reference.rawText}
          </p>
          {reference.metadata?.doi && (
            <p className="font-mono-academic text-xs text-slate-500 mt-1">
              DOI: {reference.metadata.doi}
            </p>
          )}
        </div>

        {/* Code View */}
        <div className="relative">
          <pre className="font-mono-academic text-xs bg-[#1E293B] text-amber-200/90 p-4 rounded-xl overflow-x-auto leading-relaxed border border-slate-800 max-h-80 selection:bg-amber-500 selection:text-slate-900">
            {reference.bibtex || '% No BibTeX generated'}
          </pre>

          <button
            onClick={handleCopy}
            className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg border border-slate-700 transition-colors cursor-pointer shadow-xs"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-400 font-bold">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-300" />
                <span>Copy BibTeX</span>
              </>
            )}
          </button>
        </div>

        {/* Actions */}
        <div className="flex justify-end pt-2">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-lg transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
