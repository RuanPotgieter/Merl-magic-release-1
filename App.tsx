import React, { useState, useEffect } from 'react';
import { calculateDecks } from './utils/deckLogic';
import { DeckVisualizer3D } from './components/DeckVisualizer3D';
import { SpecificationsPanel } from './components/SpecificationsPanel';
import { BillOfMaterials, generateBOMCSV } from './components/BillOfMaterials';
import { StatsPanel } from './components/StatsPanel';
import { DeckConfig, DeckCalculationResult, RampConfig, LandingPadConfig } from './types';

const INITIAL_DECK: DeckConfig = {
    id: 'deck-1',
    width: 10.8,
    depth: 10.8,
    originX: 0,
    originZ: 0,
    orientation: 0,
    terrain: {
      deckHeight: 2.0,
      groundOffsets: { origin: 0, widthEnd: 0, depthEnd: 0, diagonal: 0 }
    }
};

type ViewMode = 'specifications' | 'design' | 'analysis';

const App: React.FC = () => {
  const [viewMode, setViewMode] = useState<ViewMode>('specifications');
  const [decks, setDecks] = useState<DeckConfig[]>([INITIAL_DECK]);
  const [ramps, setRamps] = useState<RampConfig[]>([]);
  const [landingPads, setLandingPads] = useState<LandingPadConfig[]>([]);
  const [calculationResult, setCalculationResult] = useState<DeckCalculationResult>(() => calculateDecks([INITIAL_DECK], [], []));
  
  const [selection, setSelection] = useState<{ type: string; id: string; data: any } | null>(null);
  const [layers, setLayers] = useState({ structure: true, ledgers: true, terrain: true, rostrums: true });
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const switchView = (mode: ViewMode) => {
    if (mode !== 'specifications') {
      setCalculationResult(calculateDecks(decks, ramps, landingPads));
    }
    setViewMode(mode);
  };

  const handleSelection = React.useCallback((type: string | null, id: string | null, data: any | null) => {
     if (!type) setSelection(null);
     else setSelection({ type, id: id!, data });
  }, []);

  const handleDownloadCSV = () => {
    if (!calculationResult) return;
    const csv = generateBOMCSV(calculationResult);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'bill_of_materials.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex flex-col h-screen bg-[var(--bg-base)] overflow-hidden text-[var(--text-primary)] font-sans relative">
      
      {/* Top Header Terminal */}
      <div className="h-16 shrink-0 flex items-center justify-between px-6 z-50 bg-[var(--bg-base)] border-b border-[var(--border-subtle)]">
         <div className="flex items-center gap-8">
            <div className="flex flex-col">
               <span className="text-[16px] font-display font-black tracking-[0.15em] text-white">MERL MAGIC</span>
               <span className="text-[9px] font-mono text-[var(--text-secondary)] tracking-widest uppercase">Deck Builder v2.5.0</span>
            </div>
            
            <nav className="flex bg-[var(--bg-surface)] p-1 rounded-md border border-[var(--border-subtle)]">
               <button onClick={() => switchView('specifications')} className={`px-4 py-1.5 rounded text-[11px] font-semibold uppercase tracking-wider transition-all ${viewMode === 'specifications' ? 'bg-[var(--border-subtle)] text-white' : 'text-[var(--text-secondary)] hover:text-white'}`}>Specifications</button>
               <button onClick={() => switchView('design')} className={`px-4 py-1.5 rounded text-[11px] font-semibold uppercase tracking-wider transition-all ${viewMode === 'design' ? 'bg-[var(--border-subtle)] text-white' : 'text-[var(--text-secondary)] hover:text-white'}`}>3D View</button>
               <button onClick={() => switchView('analysis')} className={`px-4 py-1.5 rounded text-[11px] font-semibold uppercase tracking-wider transition-all ${viewMode === 'analysis' ? 'bg-[var(--border-subtle)] text-white' : 'text-[var(--text-secondary)] hover:text-white'}`}>Parts List</button>
            </nav>
         </div>

         <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 mr-4">
               <span className="w-2 h-2 rounded-full bg-[var(--accent)] animate-pulse shadow-[0_0_8px_var(--accent)]"></span>
               <span className="text-[10px] font-mono text-[var(--text-secondary)] uppercase tracking-wider">System Ready</span>
            </div>
         </div>
      </div>

      <main className="flex-1 relative overflow-hidden flex flex-col lg:flex-row">
         
         {/* Specifications View */}
         <div className={`absolute inset-0 bg-[var(--bg-base)] z-40 transition-all duration-500 overflow-y-auto ${viewMode === 'specifications' ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0 pointer-events-none'}`}>
            <SpecificationsPanel decks={decks} onDecksChange={setDecks} ramps={ramps} onRampsChange={setRamps} landingPads={landingPads} onLandingPadsChange={setLandingPads} onComplete={() => switchView('design')} />
         </div>

         {/* Simulation View */}
         <div className={`relative w-full h-full transition-all duration-500 ease-in-out ${viewMode === 'design' ? 'flex-1 opacity-100' : 'hidden opacity-0 pointer-events-none'}`}>
            <DeckVisualizer3D data={calculationResult} onSelect={handleSelection} selectionId={selection?.id || null} layers={layers} isActive={viewMode === 'design'} />
            
            {/* Bottom Left HUD Info */}
            <div className="absolute left-4 bottom-20 lg:bottom-6 z-20 flex flex-col gap-2 pointer-events-none">
               <div className="bg-[var(--bg-surface)] px-4 py-2 lg:px-5 lg:py-3 rounded-lg border border-[var(--border-subtle)] border-l-2 border-l-[var(--accent)] shadow-lg">
                  <span className="text-[9px] font-mono text-[var(--text-secondary)] uppercase tracking-wider block mb-1">Total Ground Area</span>
                  <span className="text-xl lg:text-2xl font-mono font-light text-white tracking-tight">{calculationResult.totalArea.toFixed(1)} <span className="text-xs lg:text-sm font-normal text-[var(--text-secondary)]">M²</span></span>
               </div>
               <div className="bg-[var(--bg-surface)] px-4 py-2 lg:px-5 lg:py-3 rounded-lg border border-[var(--border-subtle)] border-l-2 border-l-[var(--border-subtle)] shadow-lg">
                  <span className="text-[9px] font-mono text-[var(--text-secondary)] uppercase tracking-wider block mb-1">Total feet required</span>
                  <span className="text-xl lg:text-2xl font-mono font-light text-white tracking-tight">{calculationResult.calculatedFeetCount} <span className="text-xs lg:text-sm font-normal text-[var(--text-secondary)]">Units</span></span>
               </div>
            </div>
         </div>

         {/* BOM / Analysis View */}
         <div className={`absolute inset-0 bg-[var(--bg-base)] z-40 transition-all duration-500 overflow-y-auto ${viewMode === 'analysis' ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0 pointer-events-none'}`}>
            <div className="max-w-6xl mx-auto px-8 py-16 flex flex-col gap-12">
               <div className="flex flex-col lg:flex-row gap-10 items-start">
                  <div className="flex-1">
                     <h2 className="text-4xl font-display font-black text-white uppercase tracking-tight mb-3">Parts List</h2>
                     <div className="hud-line mb-4"></div>
                     <p className="text-[var(--text-secondary)] text-sm max-w-lg leading-relaxed font-mono italic">
                        Automatic parts list generated for your deck build. All components are standard scaffolding parts.
                     </p>
                  </div>
                  <StatsPanel data={calculationResult} isValid={calculationResult.status === 'SOLVED'} />
               </div>
               
               <div className="bg-[var(--bg-surface)] rounded-xl overflow-hidden border border-[var(--border-subtle)]">
                  <div className="px-8 py-5 border-b border-[var(--border-subtle)] flex justify-between items-center bg-[var(--bg-panel)]">
                     <h3 className="text-sm font-semibold text-white uppercase tracking-wider">Parts List</h3>
                     <div className="flex gap-3">
                        <button onClick={handleDownloadCSV} className="px-5 py-2 bg-[var(--bg-base)] border border-[var(--border-subtle)] text-[10px] font-semibold uppercase tracking-wider text-white hover:bg-[var(--accent)] hover:text-black hover:border-[var(--accent)] transition-all rounded-md">Download CSV</button>
                        <button onClick={() => window.print()} className="px-5 py-2 bg-[var(--bg-base)] border border-[var(--border-subtle)] text-[10px] font-semibold uppercase tracking-wider text-white hover:bg-[var(--accent)] hover:text-black hover:border-[var(--accent)] transition-all rounded-md">Print PDF</button>
                     </div>
                  </div>
                  <BillOfMaterials data={calculationResult} />
               </div>
            </div>
         </div>
      </main>
    </div>
  );
};

export default App;
