import React from 'react';
import { X, BookOpen, CheckCircle2, ShieldCheck, Mail, Cloud, FileText, Lock } from 'lucide-react';

interface InstructionsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const InstructionsModal: React.FC<InstructionsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
      <div className="bg-white border border-[#E5E0D8] rounded-2xl max-w-2xl w-full p-6 shadow-xl relative space-y-5 max-h-[90vh] overflow-y-auto">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#2C3E35]" />
            <h3 className="font-serif-academic font-semibold text-xl text-slate-900">
              User Guide & Academic Open Access Policy
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 text-xs text-slate-700 leading-relaxed font-sans">
          
          {/* Section 1: Citation Parsing */}
          <div className="space-y-1.5 p-3.5 bg-[#FAF8F5] border border-[#E5E0D8] rounded-xl">
            <h4 className="font-serif-academic font-bold text-sm text-slate-900 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-amber-800" />
              1. Citation Parsing Engine
            </h4>
            <p>
              Reference Index accepts raw, unstructured text. It automatically handles:
            </p>
            <ul className="list-disc list-inside space-y-1 pl-1 text-slate-600 font-mono-academic text-[11px]">
              <li>Numbered lists (e.g. <code className="bg-white px-1 py-0.5 rounded border border-slate-200">1. Author et al...</code>, <code className="bg-white px-1 py-0.5 rounded border border-slate-200">[1] Author...</code>)</li>
              <li>Blank-line separated reference paragraphs</li>
              <li>One-per-line citations</li>
              <li>Explicit DOIs embedded in citations (e.g. <code className="bg-white px-1 py-0.5 rounded border border-slate-200">10.1038/...</code> or <code className="bg-white px-1 py-0.5 rounded border border-slate-200">https://doi.org/10....</code>)</li>
            </ul>
          </div>

          {/* Section 2: CrossRef & Unpaywall APIs */}
          <div className="space-y-1.5 p-3.5 bg-[#FAF8F5] border border-[#E5E0D8] rounded-xl">
            <h4 className="font-serif-academic font-bold text-sm text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-800" />
              2. Rate-Limit Etiquette & API Compliance
            </h4>
            <p>
              To respect academic infrastructure, references are resolved <strong>sequentially</strong> rather than all at once:
            </p>
            <ul className="list-disc list-inside space-y-1 pl-1 text-slate-600">
              <li><strong>CrossRef API (<code className="font-mono-academic">api.crossref.org</code>)</strong>: Used to lookup article titles, authors, journals, and official DOIs.</li>
              <li><strong>Unpaywall API (<code className="font-mono-academic">api.unpaywall.org</code>)</strong>: Used to discover legally open-access PDF locations.</li>
              <li>Requests include a polite <code className="font-mono-academic">User-Agent</code> header with your contact email (configured in Settings).</li>
            </ul>
          </div>

          {/* Section 3: Legal Open Access Policy */}
          <div className="space-y-1.5 p-3.5 bg-emerald-50/60 border border-emerald-200 rounded-xl text-emerald-950">
            <h4 className="font-serif-academic font-bold text-sm text-emerald-900 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              3. Strictly Legal Open Access Content
            </h4>
            <p>
              Reference Index ONLY fetches PDFs that are genuinely Open Access (Gold OA, Green repository preprints, or Hybrid publisher copies).
            </p>
            <p className="font-medium text-emerald-800">
              Paywalled content is flagged with a red <Lock className="w-3 h-3 inline text-rose-700" /> badge and recorded in <code className="font-mono-academic bg-white px-1.5 py-0.5 rounded border border-emerald-300">not-downloaded.txt</code> with direct DOI links for institutional access via university library proxies (EZProxy / Shibboleth).
            </p>
          </div>

          {/* Section 4: Export Bundle Structure */}
          <div className="space-y-1.5 p-3.5 bg-[#FAF8F5] border border-[#E5E0D8] rounded-xl">
            <h4 className="font-serif-academic font-bold text-sm text-slate-900 flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-amber-800" />
              4. Export Bundle Architecture
            </h4>
            <p>
              The generated <code className="font-mono-academic font-bold">reference_index_export.zip</code> contains:
            </p>
            <ul className="list-disc list-inside space-y-1 pl-1 text-slate-600 font-mono-academic text-[11px]">
              <li><strong className="text-slate-800">pdfs/</strong>: Downloaded Open Access research paper PDFs</li>
              <li><strong className="text-slate-800">metadata.csv</strong>: CSV spreadsheet of titles, authors, DOIs, and OA statuses</li>
              <li><strong className="text-slate-800">references.bib</strong>: Ready-to-use BibTeX citation records for LaTeX / Reference Managers</li>
              <li><strong className="text-slate-800">not-downloaded.txt</strong>: Audit trail of paywalled items needing institutional login</li>
            </ul>
          </div>

          {/* Section 5: Google Drive Setup */}
          <div className="space-y-1.5 p-3.5 bg-sky-50/60 border border-sky-200 rounded-xl text-sky-950">
            <h4 className="font-serif-academic font-bold text-sm text-sky-900 flex items-center gap-1.5">
              <Cloud className="w-4 h-4 text-sky-600" />
              5. Google Drive Integration Setup
            </h4>
            <p>
              You can upload your generated zip directly to Google Drive using client-side Google Identity Services (GIS):
            </p>
            <ol className="list-decimal list-inside space-y-1 pl-1 text-sky-900">
              <li>Open <strong>Settings</strong> in the top navigation bar.</li>
              <li>Enter your Google OAuth Client ID.</li>
              <li>Click <strong>Upload to Google Drive</strong> in the Export section to authorize and upload.</li>
            </ol>
          </div>

        </div>

        {/* Footer */}
        <div className="flex justify-end pt-2 border-t border-slate-100">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-[#2C3E35] hover:bg-[#1E2E27] text-white font-semibold text-xs rounded-lg transition-colors cursor-pointer"
          >
            Got it, thanks
          </button>
        </div>

      </div>
    </div>
  );
};
