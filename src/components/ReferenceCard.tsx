import React, { useState } from 'react';
import { 
  CheckCircle2, AlertTriangle, Lock, HelpCircle, 
  ExternalLink, FileText, Code, Copy, Check, Download,
  RotateCw, Building2, User
} from 'lucide-react';
import { ResolvedReference } from '../types';
import { triggerPdfDownload } from '../services/exporter';

interface ReferenceCardProps {
  reference: ResolvedReference;
  index: number;
  onToggleSelect: (id: string) => void;
  onInspectBibtex: (ref: ResolvedReference) => void;
  onReResolve: (ref: ResolvedReference) => void;
}

export const ReferenceCard: React.FC<ReferenceCardProps> = ({
  reference,
  index,
  onToggleSelect,
  onInspectBibtex,
  onReResolve,
}) => {
  const [copiedDoi, setCopiedDoi] = useState(false);

  const meta = reference.metadata;
  const oa = reference.oaInfo;

  const doi = meta?.doi || reference.extractedDoi;

  const handleCopyDoi = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (doi) {
      navigator.clipboard.writeText(`https://doi.org/${doi}`);
      setCopiedDoi(true);
      setTimeout(() => setCopiedDoi(false), 2000);
    }
  };

  // Render status badge
  const renderStatusBadge = () => {
    switch (reference.status) {
      case 'oa_found':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
            <span>Open Access PDF</span>
          </span>
        );
      case 'doi_resolved_no_pdf':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
            <span>DOI Resolved (No PDF)</span>
          </span>
        );
      case 'paywalled':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-900 border border-rose-300">
            <Lock className="w-3.5 h-3.5 text-rose-700" />
            <span>Paywalled</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-300">
            <HelpCircle className="w-3.5 h-3.5 text-slate-500" />
            <span>Unresolved</span>
          </span>
        );
    }
  };

  // Format authors
  const formattedAuthors = meta?.authors?.length
    ? meta.authors.map(a => a.name || `${a.given || ''} ${a.family || ''}`).join(', ')
    : 'Author list unavailable';

  return (
    <div
      className={`catalog-card rounded-xl overflow-hidden transition-all duration-200 border relative ${
        reference.selected ? 'ring-2 ring-[#2C3E35] border-[#2C3E35]' : 'border-[#E5E0D8]'
      }`}
    >
      {/* Index card header stripe with Call Number */}
      <div className="catalog-header-stripe px-4 py-2.5 border-b border-[#E5E0D8] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          
          {/* Checkbox for export inclusion */}
          <input
            type="checkbox"
            checked={reference.selected}
            onChange={() => onToggleSelect(reference.id)}
            className="w-4 h-4 text-[#2C3E35] rounded border-slate-300 focus:ring-[#2C3E35] cursor-pointer"
            title="Include in export zip bundle"
          />

          <div className="flex items-center gap-2">
            <span className="font-mono-academic font-bold text-xs px-2 py-0.5 bg-white text-slate-800 border border-[#D5CFB8] rounded shadow-2xs">
              INDEX #{String(index + 1).padStart(3, '0')}
            </span>

            {doi && (
              <span className="font-mono-academic text-xs text-slate-600 truncate max-w-[200px] sm:max-w-xs hidden sm:inline-block">
                DOI: {doi}
              </span>
            )}
          </div>
        </div>

        {/* Status Badge */}
        <div>{renderStatusBadge()}</div>
      </div>

      {/* Main Index Card Body */}
      <div className="p-5 space-y-3 bg-white">
        
        {/* Title */}
        <h3 className="font-serif-academic text-lg sm:text-xl font-semibold text-slate-900 leading-snug">
          {meta?.title || reference.rawText}
        </h3>

        {/* Author List & Year */}
        {meta && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700">
            <div className="flex items-center gap-1 text-slate-800 font-medium max-w-2xl">
              <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="line-clamp-1">{formattedAuthors}</span>
            </div>

            {meta.year && (
              <span className="font-mono-academic font-bold text-[11px] px-2 py-0.5 bg-slate-100 text-slate-800 rounded border border-slate-200">
                {meta.year}
              </span>
            )}
          </div>
        )}

        {/* Journal / Container Title */}
        {meta?.journal && (
          <div className="flex items-center gap-1.5 text-xs text-slate-600 font-medium">
            <Building2 className="w-3.5 h-3.5 text-amber-800 shrink-0" />
            <span className="italic text-slate-800 font-serif-academic">{meta.journal}</span>
            {meta.volume && <span>• Vol. {meta.volume}</span>}
            {meta.issue && <span>({meta.issue})</span>}
            {meta.pages && <span>pp. {meta.pages}</span>}
          </div>
        )}

        {/* Status Message / Unpaywall Details */}
        {reference.statusMessage && (
          <p className="text-xs text-slate-600 bg-[#FAF8F5] p-2.5 rounded-lg border border-[#E8E3DA] font-medium leading-relaxed">
            {reference.statusMessage}
            {oa?.license && <span className="ml-2 font-mono-academic text-[10px] uppercase text-emerald-800 font-bold px-1.5 py-0.5 bg-emerald-50 rounded border border-emerald-200">License: {oa.license}</span>}
          </p>
        )}

        {/* Original Raw Citation String Preview if metadata matched */}
        {meta && (
          <details className="text-xs text-slate-500 group">
            <summary className="cursor-pointer hover:text-slate-800 font-medium select-none text-[11px] font-mono-academic text-slate-400">
              ▸ View original raw citation input
            </summary>
            <p className="mt-1.5 p-2 bg-slate-50 border border-slate-200 rounded font-mono-academic text-[11px] text-slate-700 leading-relaxed">
              {reference.rawText}
            </p>
          </details>
        )}

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#F0ECE1]">
          
          <div className="flex flex-wrap items-center gap-2">
            
            {/* Direct PDF Link & Download if available */}
            {oa?.pdfUrl ? (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => triggerPdfDownload(reference, index)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs rounded-lg transition-colors shadow-2xs cursor-pointer"
                  title="Download PDF directly to your device"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </button>
                <a
                  href={oa.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-medium text-xs rounded-lg border border-emerald-200 transition-colors"
                  title="Open PDF in new browser tab"
                >
                  <span>View</span>
                  <ExternalLink className="w-3 h-3 text-emerald-700" />
                </a>
              </div>
            ) : doi ? (
              <a
                href={`https://doi.org/${doi}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-lg border border-slate-300 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 text-slate-600" />
                <span>Publisher DOI Link</span>
              </a>
            ) : null}

            {/* Copy DOI Button */}
            {doi && (
              <button
                onClick={handleCopyDoi}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                title="Copy DOI URL to clipboard"
              >
                {copiedDoi ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700 font-bold">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-slate-500" />
                    <span>Copy DOI</span>
                  </>
                )}
              </button>
            )}

          </div>

          <div className="flex items-center gap-2">
            
            {/* Inspect BibTeX */}
            {reference.bibtex && (
              <button
                onClick={() => onInspectBibtex(reference)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors cursor-pointer"
              >
                <Code className="w-3.5 h-3.5 text-amber-700" />
                <span>BibTeX</span>
              </button>
            )}

            {/* Re-resolve */}
            <button
              onClick={() => onReResolve(reference)}
              className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              title="Re-run CrossRef & Unpaywall resolution"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>

          </div>

        </div>

      </div>
    </div>
  );
};
