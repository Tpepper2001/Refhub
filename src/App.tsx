import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { InputArea } from './components/InputArea';
import { ProgressBar } from './components/ProgressBar';
import { FilterBar } from './components/FilterBar';
import { ReferenceCard } from './components/ReferenceCard';
import { BibtexModal } from './components/BibtexModal';
import { ExportSection } from './components/ExportSection';
import { SettingsModal } from './components/SettingsModal';
import { InstructionsModal } from './components/InstructionsModal';
import { ResolvedReference, ReferenceStatus, Settings } from './types';
import { BookOpen, Layers, CheckCircle2, Sparkles, RefreshCw } from 'lucide-react';

const SETTINGS_STORAGE_KEY = 'ref_index_settings_v1';

export default function App() {
  // Settings
  const [settings, setSettings] = useState<Settings>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      // ignore
    }
    return {
      email: 'researcher@refindex.app',
      googleClientId: '',
    };
  });

  // Save settings to localStorage
  const handleSaveSettings = (newSettings: Settings) => {
    setSettings(newSettings);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(newSettings));
    } catch (e) {
      // ignore
    }
  };

  // UI Modals
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isInstructionsOpen, setIsInstructionsOpen] = useState(false);
  const [selectedBibtexRef, setSelectedBibtexRef] = useState<ResolvedReference | null>(null);

  // Reference state & resolution progress
  const [references, setReferences] = useState<ResolvedReference[]>([]);
  const [isResolving, setIsResolving] = useState(false);
  const [progress, setProgress] = useState<{
    total: number;
    current: number;
    currentText: string;
    stage: 'parsing' | 'crossref' | 'unpaywall' | 'done';
  }>({
    total: 0,
    current: 0,
    currentText: '',
    stage: 'done',
  });

  // Filter & Search state
  const [activeFilter, setActiveFilter] = useState<'all' | ReferenceStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Handler: Start resolving raw reference text
  const handleStartResolve = async (rawText: string) => {
    setIsResolving(true);
    setProgress({ total: 0, current: 0, currentText: 'Parsing reference text...', stage: 'parsing' });

    try {
      // Step 1: Call parse API endpoint
      const parseResp = await fetch('/api/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText }),
      });

      if (!parseResp.ok) {
        throw new Error('Failed to parse references.');
      }

      const parseData = await parseResp.json();
      const parsedItems = parseData.items || [];

      if (parsedItems.length === 0) {
        alert('No references could be extracted from the provided text. Please check your formatting.');
        setIsResolving(false);
        return;
      }

      // Initialize reference cards in resolving state
      const initialRefs: ResolvedReference[] = parsedItems.map((item: any) => ({
        id: item.id,
        rawText: item.rawText,
        extractedDoi: item.extractedDoi || null,
        status: 'resolving',
        statusMessage: 'Lookup in progress...',
        metadata: null,
        oaInfo: null,
        bibtex: null,
        selected: true,
      }));

      setReferences(initialRefs);

      // Step 2: Sequentially resolve each reference item via CrossRef & Unpaywall
      for (let i = 0; i < parsedItems.length; i++) {
        const item = parsedItems[i];
        
        setProgress({
          total: parsedItems.length,
          current: i + 1,
          currentText: item.rawText,
          stage: 'crossref',
        });

        const singleResp = await fetch('/api/resolve/single', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: item.id,
            rawText: item.rawText,
            extractedDoi: item.extractedDoi,
            userEmail: settings.email,
          }),
        });

        if (singleResp.ok) {
          const resolvedData: ResolvedReference = await singleResp.json();
          setReferences(prev =>
            prev.map(r => (r.id === item.id ? resolvedData : r))
          );
        } else {
          setReferences(prev =>
            prev.map(r =>
              r.id === item.id
                ? {
                    ...r,
                    status: 'unresolved',
                    statusMessage: 'API lookup failed.',
                  }
                : r
            )
          );
        }

        // Slight rate-limit delay between sequential requests
        await new Promise(resolve => setTimeout(resolve, 250));
      }

      setProgress(prev => ({ ...prev, stage: 'done' }));
    } catch (err: any) {
      console.error('Resolve workflow error:', err);
      alert(`Error during resolution: ${err.message || err}`);
    } finally {
      setIsResolving(false);
    }
  };

  // Handler: Re-resolve single reference
  const handleReResolveSingle = async (ref: ResolvedReference) => {
    setReferences(prev =>
      prev.map(r =>
        r.id === ref.id ? { ...r, status: 'resolving', statusMessage: 'Re-running lookup...' } : r
      )
    );

    try {
      const resp = await fetch('/api/resolve/single', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: ref.id,
          rawText: ref.rawText,
          extractedDoi: ref.extractedDoi || undefined,
          userEmail: settings.email,
        }),
      });

      if (resp.ok) {
        const resolvedData: ResolvedReference = await resp.json();
        setReferences(prev =>
          prev.map(r => (r.id === ref.id ? resolvedData : r))
        );
      }
    } catch (err) {
      console.error('Re-resolve error:', err);
    }
  };

  // Selection handlers
  const handleToggleSelect = (id: string) => {
    setReferences(prev =>
      prev.map(r => (r.id === id ? { ...r, selected: !r.selected } : r))
    );
  };

  const handleSelectAll = () => {
    setReferences(prev => prev.map(r => ({ ...r, selected: true })));
  };

  const handleDeselectAll = () => {
    setReferences(prev => prev.map(r => ({ ...r, selected: false })));
  };

  const handleSelectOaOnly = () => {
    setReferences(prev =>
      prev.map(r => ({
        ...r,
        selected: r.status === 'oa_found',
      }))
    );
  };

  // Filtered & Searched References
  const filteredReferences = references.filter(ref => {
    // Status Filter
    if (activeFilter !== 'all') {
      if (activeFilter === 'unresolved' && (ref.status === 'unresolved' || ref.status === 'error')) {
        // match
      } else if (ref.status !== activeFilter) {
        return false;
      }
    }

    // Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const titleMatch = ref.metadata?.title.toLowerCase().includes(q);
      const doiMatch = (ref.metadata?.doi || ref.extractedDoi || '').toLowerCase().includes(q);
      const journalMatch = ref.metadata?.journal.toLowerCase().includes(q);
      const authorsMatch = ref.metadata?.authors.some(a => 
        (a.name || `${a.given} ${a.family}`).toLowerCase().includes(q)
      );
      const rawMatch = ref.rawText.toLowerCase().includes(q);

      return Boolean(titleMatch || doiMatch || journalMatch || authorsMatch || rawMatch);
    }

    return true;
  });

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-slate-800 flex flex-col font-sans">
      
      {/* Top Navigation */}
      <Header
        references={references}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenInstructions={() => setIsInstructionsOpen(true)}
      />

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        
        {/* Input Area */}
        <InputArea
          onStartResolve={handleStartResolve}
          isResolving={isResolving}
          userEmail={settings.email}
          onOpenSettings={() => setIsSettingsOpen(true)}
        />

        {/* Progress Bar during sequential resolution */}
        {isResolving && (
          <ProgressBar
            total={progress.total}
            current={progress.current}
            currentText={progress.currentText}
            stage={progress.stage}
          />
        )}

        {/* Reference List Header & Controls */}
        {references.length > 0 && (
          <div className="space-y-6">
            
            <FilterBar
              references={references}
              activeFilter={activeFilter}
              onFilterChange={setActiveFilter}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onSelectAll={handleSelectAll}
              onDeselectAll={handleDeselectAll}
              onSelectOaOnly={handleSelectOaOnly}
            />

            {/* Index Cards Grid */}
            {filteredReferences.length > 0 ? (
              <div className="grid grid-cols-1 gap-4">
                {filteredReferences.map((ref, idx) => (
                  <ReferenceCard
                    key={ref.id}
                    reference={ref}
                    index={idx}
                    onToggleSelect={handleToggleSelect}
                    onInspectBibtex={(r) => setSelectedBibtexRef(r)}
                    onReResolve={handleReResolveSingle}
                  />
                ))}
              </div>
            ) : (
              <div className="p-12 text-center bg-white border border-[#E5E0D8] rounded-xl text-slate-500 font-serif-academic">
                No references match the active status filter or search query.
              </div>
            )}

            {/* Export Section */}
            <ExportSection
              references={references}
              settings={settings}
              onOpenSettings={() => setIsSettingsOpen(true)}
            />

          </div>
        )}

        {/* Empty State Banner if no references loaded yet */}
        {references.length === 0 && !isResolving && (
          <div className="p-8 sm:p-12 border border-[#E5E0D8] bg-white/60 rounded-2xl text-center space-y-4 max-w-3xl mx-auto my-6 shadow-2xs">
            <div className="w-12 h-12 rounded-2xl bg-amber-100/80 text-amber-900 border border-amber-200 flex items-center justify-center mx-auto shadow-2xs">
              <Layers className="w-6 h-6 text-amber-800" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-serif-academic text-xl font-semibold text-slate-900">
                Library Index Card Resolver
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
                Paste an unformatted reference list above or click <strong>Load Sample References</strong> to try an immediate resolution with real academic papers.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2 text-[11px] font-mono-academic text-slate-500">
              <span className="px-2.5 py-1 bg-[#FAF8F5] border border-[#E5E0D8] rounded-md">1. Parse References</span>
              <span>→</span>
              <span className="px-2.5 py-1 bg-[#FAF8F5] border border-[#E5E0D8] rounded-md">2. CrossRef Metadata</span>
              <span>→</span>
              <span className="px-2.5 py-1 bg-[#FAF8F5] border border-[#E5E0D8] rounded-md">3. Unpaywall OA PDFs</span>
              <span>→</span>
              <span className="px-2.5 py-1 bg-[#2C3E35] text-amber-200 rounded-md font-bold">4. Export ZIP & Drive</span>
            </div>
          </div>
        )}

      </main>

      {/* Footer */}
      <footer className="border-t border-[#E5E0D8] bg-white py-6 text-center text-xs text-slate-500 mt-auto">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="font-serif-academic font-medium text-slate-700">
            Reference Index • Academic Reference Manager & Open Access Exporter
          </div>
          <div className="font-mono-academic text-[11px] text-slate-400">
            Powered by CrossRef API & Unpaywall API
          </div>
        </div>
      </footer>

      {/* Modals */}
      <BibtexModal
        reference={selectedBibtexRef}
        onClose={() => setSelectedBibtexRef(null)}
      />

      <SettingsModal
        settings={settings}
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onSave={handleSaveSettings}
      />

      <InstructionsModal
        isOpen={isInstructionsOpen}
        onClose={() => setIsInstructionsOpen(false)}
      />

    </div>
  );
}
