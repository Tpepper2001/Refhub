import React, { useState } from 'react';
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
import { parseRawReferences, ParsedItem } from './utils/parser';
import { resolveSingleReference } from './services/resolver';
import { triggerPdfDownload } from './services/exporter';
import { Layers } from 'lucide-react';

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
      let parsedItems: ParsedItem[] = [];

      // Try server endpoint first, fallback to client-side parser if endpoint fails (e.g. Vercel)
      try {
        const parseResp = await fetch('/api/parse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rawText }),
        });

        if (parseResp.ok && (parseResp.headers.get('content-type') || '').includes('application/json')) {
          const parseData = await parseResp.json();
          if (Array.isArray(parseData.items) && parseData.items.length > 0) {
            parsedItems = parseData.items;
          }
        }
      } catch (e) {
        console.warn('Server parse API failed, falling back to client-side parser:', e);
      }

      // Client-side parser fallback
      if (parsedItems.length === 0) {
        parsedItems = parseRawReferences(rawText);
      }

      if (parsedItems.length === 0) {
        alert('No references could be extracted from the provided text. Please ensure you have pasted valid reference text.');
        setIsResolving(false);
        return;
      }

      // Initialize reference cards in resolving state
      const initialRefs: ResolvedReference[] = parsedItems.map((item: ParsedItem) => ({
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

        let resolvedData: ResolvedReference | null = null;

        try {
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

          if (singleResp.ok && (singleResp.headers.get('content-type') || '').includes('application/json')) {
            resolvedData = await singleResp.json();
          }
        } catch (err) {
          console.warn('Server single resolve API failed, using client-side resolver:', err);
        }

        // Fallback to client-side resolver if server API returned non-ok or threw (e.g. Vercel static)
        if (!resolvedData) {
          resolvedData = await resolveSingleReference(
            item.id,
            item.rawText,
            item.extractedDoi,
            settings.email
          );
        }

        if (resolvedData) {
          const finalData = resolvedData;
          setReferences(prev =>
            prev.map(r => (r.id === item.id ? finalData : r))
          );

          // If Open Access PDF exists, automatically download the PDF one after another!
          if (finalData.oaInfo?.pdfUrl || finalData.status === 'oa_found') {
            setProgress({
              total: parsedItems.length,
              current: i + 1,
              currentText: `Downloading PDF #${i + 1} (${finalData.metadata?.title || item.rawText.slice(0, 30)})...`,
              stage: 'unpaywall',
            });
            await triggerPdfDownload(finalData, i);
            // Brief delay between automatic downloads so browser handles files smoothly
            await new Promise(resolve => setTimeout(resolve, 400));
          }
        }

        // Slight rate-limit delay between sequential requests
        await new Promise(resolve => setTimeout(resolve, 200));
      }

      setProgress(prev => ({ ...prev, stage: 'done' }));
    } catch (err: any) {
      console.error('Resolve workflow error:', err);
      alert(`Error during reference parsing or resolution: ${err.message || err}`);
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
      let resolvedData: ResolvedReference | null = null;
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
          resolvedData = await resp.json();
        }
      } catch (e) {
        // Fallback
      }

      if (!resolvedData) {
        resolvedData = await resolveSingleReference(
          ref.id,
          ref.rawText,
          ref.extractedDoi || undefined,
          settings.email
        );
      }

      if (resolvedData) {
        const finalData = resolvedData;
        setReferences(prev =>
          prev.map(r => (r.id === ref.id ? finalData : r))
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
    <div className="min-h-screen bg-white text-[#202124] flex flex-col font-sans">
      
      {/* Top Navigation */}
      <Header
        references={references}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenInstructions={() => setIsInstructionsOpen(true)}
      />

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        
        {/* Input Area with Google-inspired style and clear instructions */}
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
              <div className="p-10 text-center bg-[#f8f9fa] border border-[#dadce0] rounded-2xl text-[#5f6368]">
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
          <div className="p-8 sm:p-12 border border-[#dadce0] bg-[#f8f9fa] rounded-2xl text-center space-y-4 max-w-3xl mx-auto my-6">
            <div className="w-12 h-12 rounded-2xl bg-white text-[#1a73e8] border border-[#dadce0] flex items-center justify-center mx-auto shadow-2xs">
              <Layers className="w-6 h-6 text-[#1a73e8]" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-xl font-semibold text-[#202124]">
                Reference Index Resolver
              </h3>
              <p className="text-xs sm:text-sm text-[#5f6368] max-w-lg mx-auto leading-relaxed">
                Paste an unformatted reference list in the box above to resolve metadata and Open Access PDFs.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2 text-xs text-[#5f6368]">
              <span className="px-3 py-1 bg-white border border-[#dadce0] rounded-lg">1. Parse References</span>
              <span>→</span>
              <span className="px-3 py-1 bg-white border border-[#dadce0] rounded-lg">2. CrossRef Metadata</span>
              <span>→</span>
              <span className="px-3 py-1 bg-white border border-[#dadce0] rounded-lg">3. Unpaywall OA PDFs</span>
              <span>→</span>
              <span className="px-3 py-1 bg-[#1a73e8] text-white rounded-lg font-medium">4. Export ZIP & Drive</span>
            </div>
          </div>
        )}

      </main>

      {/* Google-styled Footer */}
      <footer className="bg-[#f2f2f2] border-t border-[#dadce0] py-4 px-6 text-sm text-[#70757a] mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <div>
            RefIndex • Academic Reference Manager & Open Access Resolver
          </div>
          <div className="flex gap-5 text-xs text-[#70757a]">
            <span>Powered by CrossRef API</span>
            <span>•</span>
            <span>Unpaywall Open Access API</span>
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
