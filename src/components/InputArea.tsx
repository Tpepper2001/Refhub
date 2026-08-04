import React, { useState } from 'react';
import { Play, Sparkles, Trash2, Mail, FileSearch } from 'lucide-react';
import { SAMPLE_REFERENCES } from '../data/samples';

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

  const handleLoadSample = () => {
    setInputText(SAMPLE_REFERENCES);
  };

  const handleClear = () => {
    setInputText('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isResolving) return;
    onStartResolve(inputText);
  };

  return (
    <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 shadow-xs mb-8">
      <form onSubmit={handleSubmit} className="space-y-4">
        
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#F0ECE1] pb-3">
          <div className="flex items-center gap-2">
            <FileSearch className="w-5 h-5 text-[#2C3E35]" />
            <h2 className="font-serif-academic text-lg font-semibold text-slate-900">
              Paste Reference List
            </h2>
            <span className="text-xs text-slate-500 font-normal">
              (Numbered lists, blank-line blocks, or citations with DOIs)
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLoadSample}
              disabled={isResolving}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-md transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              Load Sample References
            </button>
            {inputText && (
              <button
                type="button"
                onClick={handleClear}
                disabled={isResolving}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Text Area */}
        <div className="relative">
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            disabled={isResolving}
            placeholder={`Paste your references here... Examples:\n\n1. Vaswani et al. (2017). Attention is all you need. NIPS. https://doi.org/10.48550/arXiv.1706.03762\n\n2. Jumper, J., Evans, R., Pritzel, A. et al. Highly accurate protein structure prediction with AlphaFold. Nature 596, 583–589 (2021).\n\n3. Shannon, C.E. (1948). A mathematical theory of communication. Bell System Tech. J.`}
            rows={7}
            className="w-full font-mono-academic text-xs sm:text-sm p-3.5 bg-[#FAF9F6] border border-[#E0DACE] rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2C3E35] focus:border-transparent placeholder:text-slate-400 leading-relaxed resize-y"
          />
        </div>

        {/* Footer & Submit Trigger */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
          
          {/* Email notice badge */}
          <div className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 px-3 py-1.5 rounded-md border border-slate-200">
            <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">
              CrossRef & Unpaywall contact email:{' '}
              <strong className="font-mono-academic text-slate-800">{userEmail}</strong>
            </span>
            <button
              type="button"
              onClick={onOpenSettings}
              className="text-amber-800 font-semibold underline underline-offset-2 hover:text-amber-900 ml-auto shrink-0"
            >
              Change
            </button>
          </div>

          {/* Action button */}
          <button
            type="submit"
            disabled={!inputText.trim() || isResolving}
            className={`inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg font-semibold text-sm transition-all cursor-pointer shadow-sm ${
              !inputText.trim() || isResolving
                ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                : 'bg-[#2C3E35] hover:bg-[#1E2E27] text-white active:scale-[0.99]'
            }`}
          >
            {isResolving ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Resolving References...</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>Parse & Resolve References</span>
              </>
            )}
          </button>

        </div>

      </form>
    </div>
  );
};
