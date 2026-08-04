import React, { useState } from 'react';
import { Search, Play, Trash2, Mail, Info, FileText, CheckCircle2, ListOrdered } from 'lucide-react';

interface InputAreaProps {
  onStartResolve: (rawText: string) => void;
  isResolving: boolean;
  userEmail: string;
  onOpenSettings: () => void;
}

export const InputArea: React.FC<InputAreaProps> = ({
  onStartResolve,
  isResolving,
  userEmail,
  onOpenSettings,
}) => {
  const [inputText, setInputText] = useState<string>('');

  const handleClear = () => {
    setInputText('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isResolving) return;
    onStartResolve(inputText);
  };

  return (
    <div className="w-full max-w-4xl mx-auto my-6 space-y-5">
      
      {/* 1. Clear Instructions Banner */}
      <div className="bg-[#f8f9fa] border border-[#dadce0] rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3">
        <div className="flex items-center gap-2 text-[#202124] border-b border-[#e8eaed] pb-2.5">
          <Info className="w-4 h-4 text-[#1a73e8] shrink-0" />
          <h3 className="font-sans text-sm font-bold tracking-tight">
            How to Paste & Resolve Your References
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-[#5f6368]">
          <div className="flex items-start gap-2 bg-white p-3 rounded-xl border border-[#e8eaed]">
            <ListOrdered className="w-4 h-4 text-[#4285f4] shrink-0 mt-0.5" />
            <div>
              <strong className="text-[#202124] block mb-0.5">1. Numbered or Bullet Lists</strong>
              Paste lists formatted as <code className="bg-[#f1f3f4] px-1 py-0.5 rounded text-[11px] text-[#202124]">1. Author...</code>, <code className="bg-[#f1f3f4] px-1 py-0.5 rounded text-[11px] text-[#202124]">[1] Author...</code>, or bullet points (<code className="bg-[#f1f3f4] px-1 py-0.5 rounded text-[11px] text-[#202124]">•</code> or <code className="bg-[#f1f3f4] px-1 py-0.5 rounded text-[11px] text-[#202124]">-</code>).
            </div>
          </div>

          <div className="flex items-start gap-2 bg-white p-3 rounded-xl border border-[#e8eaed]">
            <FileText className="w-4 h-4 text-[#34a853] shrink-0 mt-0.5" />
            <div>
              <strong className="text-[#202124] block mb-0.5">2. Any Citation Format</strong>
              Paste citations in APA, MLA, Chicago, IEEE, Harvard, or plain text. Unformatted text is automatically parsed.
            </div>
          </div>

          <div className="flex items-start gap-2 bg-white p-3 rounded-xl border border-[#e8eaed]">
            <CheckCircle2 className="w-4 h-4 text-[#ea4335] shrink-0 mt-0.5" />
            <div>
              <strong className="text-[#202124] block mb-0.5">3. DOIs & Direct Links</strong>
              DOIs (e.g., <code className="bg-[#f1f3f4] px-1 py-0.5 rounded text-[11px] text-[#202124]">10.1038/...</code>) or DOI URLs are auto-detected for instant precision lookup.
            </div>
          </div>
        </div>
      </div>

      {/* 2. Google-inspired Search Box Input */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="group relative bg-white border border-[#dfe1e5] hover:border-transparent hover:shadow-[0_1px_6px_rgba(32,33,36,0.28)] focus-within:border-transparent focus-within:shadow-[0_1px_8px_rgba(32,33,36,0.28)] rounded-[24px] p-4 sm:p-5 transition-all">
          
          <div className="flex items-start gap-3">
            <Search className="w-5 h-5 text-[#9aa0a6] shrink-0 mt-1" />
            
            <textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={isResolving}
              placeholder={`Paste reference list here...\n\nExample:\n1. Vaswani, A. et al. (2017). Attention is all you need. NeurIPS. https://doi.org/10.48550/arXiv.1706.03762\n2. Jumper, J. et al. Highly accurate protein structure prediction with AlphaFold. Nature 596, 583–589 (2021).`}
              rows={7}
              className="w-full text-sm font-sans text-[#202124] placeholder:text-[#80868b] bg-transparent border-none outline-none focus:outline-none focus:ring-0 leading-relaxed resize-y"
            />
          </div>

          {inputText && (
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={handleClear}
                disabled={isResolving}
                className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium text-[#5f6368] hover:text-[#d93025] hover:bg-[#fce8e6] rounded-md transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Input</span>
              </button>
            </div>
          )}
        </div>

        {/* 3. Action Buttons & Email Config */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-2">
          
          {/* Email badge */}
          <div className="flex items-center gap-2 text-xs text-[#5f6368] bg-[#f8f9fa] px-3 py-2 rounded-lg border border-[#dadce0]">
            <Mail className="w-3.5 h-3.5 text-[#1a73e8] shrink-0" />
            <span>
              Polite API Email:{' '}
              <strong className="font-mono text-[#202124]">{userEmail}</strong>
            </span>
            <button
              type="button"
              onClick={onOpenSettings}
              className="text-[#1a73e8] font-semibold hover:underline ml-1 cursor-pointer"
            >
              Change
            </button>
          </div>

          {/* Submit Trigger */}
          <button
            type="submit"
            disabled={!inputText.trim() || isResolving}
            className={`inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl font-medium text-sm transition-all cursor-pointer ${
              !inputText.trim() || isResolving
                ? 'bg-[#f1f3f4] text-[#3c4043]/40 border border-[#dadce0] cursor-not-allowed'
                : 'bg-[#1a73e8] hover:bg-[#1557b0] text-white shadow-sm hover:shadow-md active:scale-[0.99]'
            }`}
          >
            {isResolving ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Parsing & Resolving...</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>Resolve References</span>
              </>
            )}
          </button>

        </div>

      </form>
    </div>
  );
};
