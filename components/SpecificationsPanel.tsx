import React from 'react';
import { DeckConfig, RampConfig, TerrainConfig, LandingPadConfig } from '../types';

interface SpecificationsPanelProps {
  decks: DeckConfig[];
  onDecksChange: (decks: DeckConfig[]) => void;
  ramps: RampConfig[];
  onRampsChange: (ramps: RampConfig[]) => void;
  landingPads: LandingPadConfig[];
  onLandingPadsChange: (landingPads: LandingPadConfig[]) => void;
  onComplete: () => void;
}

const NumberInput: React.FC<{ value: number | ''; onChange: (v: number | '') => void, label: string }> = ({ value, onChange, label }) => (
  <div className="flex flex-col gap-1.5 min-w-0">
    <label className="text-[10px] text-[var(--text-secondary)] font-semibold uppercase tracking-wider truncate" title={label}>{label}</label>
    <input
      type="number"
      className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-white font-mono text-[13px] px-3 py-2 w-full min-w-0 outline-none focus:border-[var(--accent)] focus:bg-[var(--bg-panel)] transition-all rounded-md"
      value={value}
      step="0.1"
      onChange={(e) => {
        const val = e.target.value;
        onChange(val === '' ? '' : parseFloat(val));
      }}
    />
  </div>
);

const SelectInput: React.FC<{ value: string; onChange: (v: string) => void, label: string, options: {value: string, label: string}[] }> = ({ value, onChange, label, options }) => (
  <div className="flex flex-col gap-1.5 min-w-0">
    <label className="text-[10px] text-[var(--text-secondary)] font-semibold uppercase tracking-wider truncate" title={label}>{label}</label>
    <select
      className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-white font-mono text-[13px] px-3 py-2 w-full min-w-0 outline-none focus:border-[var(--accent)] focus:bg-[var(--bg-panel)] transition-all rounded-md appearance-none"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  </div>
);

export const SpecificationsPanel: React.FC<SpecificationsPanelProps> = ({
  decks, onDecksChange, ramps, onRampsChange, landingPads, onLandingPadsChange, onComplete
}) => {

  const addDeck = () => {
    const newDeck: DeckConfig = {
      id: `deck-${decks.length + 1}`,
      width: 4.8,
      depth: 4.8,
      originX: 0,
      originZ: 0,
      orientation: 0,
      terrain: {
        deckHeight: 2.0,
        groundOffsets: { origin: 0, widthEnd: 0, depthEnd: 0, diagonal: 0 }
      }
    };
    onDecksChange([...decks, newDeck]);
  };

  const updateDeck = (id: string, updates: Partial<DeckConfig>) => {
    onDecksChange(decks.map(d => d.id === id ? { ...d, ...updates } : d));
  };

  const updateTerrain = (id: string, updates: Partial<TerrainConfig>) => {
    onDecksChange(decks.map(d => d.id === id ? { ...d, terrain: { ...d.terrain, ...updates } } : d));
  };

  const updateGroundOffsets = (id: string, updates: Partial<TerrainConfig['groundOffsets']>) => {
    onDecksChange(decks.map(d => d.id === id ? { ...d, terrain: { ...d.terrain, groundOffsets: { ...d.terrain.groundOffsets, ...updates } } } : d));
  };

  const removeDeck = (id: string) => {
    onDecksChange(decks.filter(d => d.id !== id));
    // Also remove associated ramps
    onRampsChange(ramps.filter(r => r.deckId !== id));
  };

  const addRamp = (deckId: string) => {
    const newRamp: RampConfig = {
      id: `ramp-${Math.random().toString(36).substr(2, 9)}`,
      deckId,
      attachTo: 'deck',
      side: 'bottom',
      corner: 'bottomLeft',
      offset: 0,
      width: 1.2,
      material: 'wood',
      inclineAngle: '',
      segments: [
        { id: `seg-${Math.random().toString(36).substr(2, 9)}`, type: 'slope', length: 2.4 }
      ]
    };
    onRampsChange([...ramps, newRamp]);
  };

  const updateRamp = (id: string, updates: Partial<RampConfig>) => {
    onRampsChange(ramps.map(r => r.id === id ? { ...r, ...updates } : r));
  };

  const removeRamp = (id: string) => {
    onRampsChange(ramps.filter(r => r.id !== id));
  };

  const addLandingPad = (deckId: string) => {
    const newPad: LandingPadConfig = {
      id: `pad-${Math.random().toString(36).substr(2, 9)}`,
      deckId,
      side: 'bottom',
      corner: 'bottomLeft',
      offset: 0,
      width: 2.4,
      length: 2.4,
      material: 'wood'
    };
    onLandingPadsChange([...landingPads, newPad]);
  };

  const updateLandingPad = (id: string, updates: Partial<LandingPadConfig>) => {
    onLandingPadsChange(landingPads.map(p => p.id === id ? { ...p, ...updates } : p));
  };

  const removeLandingPad = (id: string) => {
    onLandingPadsChange(landingPads.filter(p => p.id !== id));
    // Also remove ramps attached to this pad
    onRampsChange(ramps.filter(r => r.attachTo !== id));
  };

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-8 py-8 md:py-16 flex flex-col gap-8 md:gap-12">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 md:gap-0">
        <div>
          <h2 className="text-3xl md:text-4xl font-display font-black text-white uppercase tracking-tight mb-3">Specifications</h2>
          <div className="hud-line mb-4"></div>
          <p className="text-[var(--text-secondary)] text-sm max-w-lg leading-relaxed font-mono italic">
            Configure your decks and access ramps. Add multiple decks with independent origins, orientations, and terrain elevations.
          </p>
        </div>
        <button 
          onClick={onComplete}
          className="w-full md:w-auto px-8 py-3.5 bg-[var(--accent)] text-black font-semibold uppercase tracking-wider text-sm rounded-md hover:bg-white transition-colors"
        >
          Generate 3D Model
        </button>
      </div>

      <div className="flex flex-col gap-8">
        {decks.map((deck, i) => (
          <div key={deck.id} className="bg-[var(--bg-surface)] rounded-xl border border-[var(--border-subtle)] overflow-hidden">
            <div className="bg-[var(--bg-panel)] px-6 py-4 border-b border-[var(--border-subtle)] flex justify-between items-center">
              <h3 className="text-sm font-semibold text-white uppercase tracking-wider">Deck {i + 1} <span className="text-[var(--text-secondary)] font-mono text-xs ml-2">({deck.id})</span></h3>
              {decks.length > 1 && (
                <button onClick={() => removeDeck(deck.id)} className="text-[#EF4444] hover:text-[#FCA5A5] text-[10px] font-bold uppercase tracking-wider transition-colors">Remove Deck</button>
              )}
            </div>
            
            <div className="p-4 md:p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 md:gap-8">
              <div className="col-span-1 md:col-span-2 lg:col-span-4">
                <h4 className="text-[11px] font-semibold text-[var(--text-secondary)] uppercase tracking-wider mb-4 border-b border-[var(--border-subtle)] pb-2">Dimensions & Position</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                  <NumberInput label="Width (m)" value={deck.width} onChange={v => updateDeck(deck.id, { width: v })} />
                  <NumberInput label="Depth (m)" value={deck.depth} onChange={v => updateDeck(deck.id, { depth: v })} />
                  <NumberInput label="Origin X (m)" value={deck.originX} onChange={v => updateDeck(deck.id, { originX: v })} />
                  <NumberInput label="Origin Z (m)" value={deck.originZ} onChange={v => updateDeck(deck.id, { originZ: v })} />
                  <NumberInput label="Orientation (deg)" value={deck.orientation} onChange={v => updateDeck(deck.id, { orientation: v })} />
                </div>
              </div>

              <div className="col-span-1 md:col-span-2 lg:col-span-4">
                <h4 className="text-[11px] font-semibold text-[var(--text-secondary)] uppercase tracking-wider mb-4 border-b border-[var(--border-subtle)] pb-2">Elevations & Terrain</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                  <NumberInput label="Datum Height (m)" value={deck.terrain.deckHeight} onChange={v => updateTerrain(deck.id, { deckHeight: v })} />
                  <NumberInput label="Origin Ground Offset" value={deck.terrain.groundOffsets.origin} onChange={v => updateGroundOffsets(deck.id, { origin: v })} />
                  <NumberInput label="Width End Ground Offset" value={deck.terrain.groundOffsets.widthEnd} onChange={v => updateGroundOffsets(deck.id, { widthEnd: v })} />
                  <NumberInput label="Depth End Ground Offset" value={deck.terrain.groundOffsets.depthEnd} onChange={v => updateGroundOffsets(deck.id, { depthEnd: v })} />
                  <NumberInput label="Diagonal Ground Offset" value={deck.terrain.groundOffsets.diagonal} onChange={v => updateGroundOffsets(deck.id, { diagonal: v })} />
                </div>
              </div>

              <div className="col-span-1 md:col-span-2 lg:col-span-4 mt-2">
                <div className="flex justify-between items-center mb-4 border-b border-[var(--border-subtle)] pb-2">
                  <h4 className="text-[11px] font-semibold text-[var(--text-secondary)] uppercase tracking-wider">Landing Pads</h4>
                  <button onClick={() => addLandingPad(deck.id)} className="text-[var(--accent)] hover:text-white text-[10px] font-bold uppercase tracking-wider transition-colors">+ Add Landing Pad</button>
                </div>
                
                <div className="flex flex-col gap-4">
                  {landingPads.filter(p => p.deckId === deck.id).map((pad, j) => (
                    <div key={pad.id} className="bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-lg p-4 relative">
                      <button onClick={() => removeLandingPad(pad.id)} className="absolute top-3 right-4 text-[#EF4444] hover:text-[#FCA5A5] font-bold transition-colors">✕</button>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                        <div className="flex flex-col gap-1">
                          <SelectInput 
                            label="Side" 
                            value={pad.side} 
                            onChange={v => updateLandingPad(pad.id, { side: v as any })}
                            options={[{value: 'top', label: 'Top'}, {value: 'bottom', label: 'Bottom'}, {value: 'left', label: 'Left'}, {value: 'right', label: 'Right'}]}
                          />
                          <span className="text-[8px] text-[var(--text-secondary)] italic">Side of the deck to attach to.</span>
                        </div>
                        <div className="flex flex-col gap-1">
                          <SelectInput 
                            label="Measure From" 
                            value={pad.corner} 
                            onChange={v => updateLandingPad(pad.id, { corner: v as any })}
                            options={[{value: 'topLeft', label: 'Top Left'}, {value: 'topRight', label: 'Top Right'}, {value: 'bottomLeft', label: 'Bottom Left'}, {value: 'bottomRight', label: 'Bottom Right'}]}
                          />
                          <span className="text-[8px] text-[var(--text-secondary)] italic">Corner to measure offset from.</span>
                        </div>
                        <div className="flex flex-col gap-1">
                          <NumberInput label="Offset Inward (m)" value={pad.offset} onChange={v => updateLandingPad(pad.id, { offset: v })} />
                          <span className="text-[8px] text-[var(--text-secondary)] italic">Distance from the corner.</span>
                        </div>
                        <div className="flex flex-col gap-1">
                          <NumberInput label="Width (m)" value={pad.width} onChange={v => updateLandingPad(pad.id, { width: v })} />
                          <span className="text-[8px] text-[var(--text-secondary)] italic">Width along the deck edge.</span>
                        </div>
                        <div className="flex flex-col gap-1">
                          <NumberInput label="Length (m)" value={pad.length} onChange={v => updateLandingPad(pad.id, { length: v })} />
                          <span className="text-[8px] text-[var(--text-secondary)] italic">Length extending outward.</span>
                        </div>
                        <div className="flex flex-col gap-1">
                          <SelectInput 
                            label="Material" 
                            value={pad.material || 'wood'} 
                            onChange={v => updateLandingPad(pad.id, { material: v as any })}
                            options={[{value: 'wood', label: 'Wood'}, {value: 'metal', label: 'Metal'}, {value: 'concrete', label: 'Concrete'}]}
                          />
                          <span className="text-[8px] text-[var(--text-secondary)] italic">Visual material.</span>
                        </div>
                      </div>
                    </div>
                  ))}
                  {landingPads.filter(p => p.deckId === deck.id).length === 0 && (
                    <div className="text-center py-6 border border-dashed border-[var(--border-subtle)] rounded-lg text-[var(--text-secondary)] text-sm font-mono">
                      No landing pads added.
                    </div>
                  )}
                </div>
              </div>

              <div className="col-span-1 md:col-span-2 lg:col-span-4 mt-2">
                <div className="flex justify-between items-center mb-4 border-b border-[var(--border-subtle)] pb-2">
                  <h4 className="text-[11px] font-semibold text-[var(--text-secondary)] uppercase tracking-wider">Access Ramps</h4>
                  <button onClick={() => addRamp(deck.id)} className="text-[var(--accent)] hover:text-white text-[10px] font-bold uppercase tracking-wider transition-colors">+ Add Ramp</button>
                </div>
                
                <div className="flex flex-col gap-4">
                  {ramps.filter(r => r.deckId === deck.id).map((ramp, j) => (
                    <div key={ramp.id} className="bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-lg p-4 relative">
                      <button onClick={() => removeRamp(ramp.id)} className="absolute top-3 right-4 text-[#EF4444] hover:text-[#FCA5A5] font-bold transition-colors">✕</button>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                        <div className="flex flex-col gap-1">
                          <SelectInput 
                            label="Attach To" 
                            value={ramp.attachTo || 'deck'} 
                            onChange={v => updateRamp(ramp.id, { attachTo: v })}
                            options={[
                              {value: 'deck', label: 'Main Deck'},
                              ...landingPads.filter(p => p.deckId === deck.id).map(p => ({ value: p.id, label: `Landing Pad (${p.width}x${p.length})` }))
                            ]}
                          />
                          <span className="text-[8px] text-[var(--text-secondary)] italic">Where the ramp starts.</span>
                        </div>
                        <div className="flex flex-col gap-1">
                          <SelectInput 
                            label="Side" 
                            value={ramp.side} 
                            onChange={v => updateRamp(ramp.id, { side: v as any })}
                            options={[{value: 'top', label: 'Top'}, {value: 'bottom', label: 'Bottom'}, {value: 'left', label: 'Left'}, {value: 'right', label: 'Right'}]}
                          />
                          <span className="text-[8px] text-[var(--text-secondary)] italic">Side of the attached entity.</span>
                        </div>
                        <div className="flex flex-col gap-1">
                          <SelectInput 
                            label="Measure From" 
                            value={ramp.corner} 
                            onChange={v => updateRamp(ramp.id, { corner: v as any })}
                            options={[{value: 'topLeft', label: 'Top Left'}, {value: 'topRight', label: 'Top Right'}, {value: 'bottomLeft', label: 'Bottom Left'}, {value: 'bottomRight', label: 'Bottom Right'}]}
                          />
                          <span className="text-[8px] text-[var(--text-secondary)] italic">Corner to measure offset from.</span>
                        </div>
                        <div className="flex flex-col gap-1">
                          <NumberInput label="Offset Inward (m)" value={ramp.offset} onChange={v => updateRamp(ramp.id, { offset: v })} />
                          <span className="text-[8px] text-[var(--text-secondary)] italic">Distance from the corner.</span>
                        </div>
                        <div className="flex flex-col gap-1">
                          <NumberInput label="Width (m)" value={ramp.width} onChange={v => updateRamp(ramp.id, { width: v })} />
                          <span className="text-[8px] text-[var(--text-secondary)] italic">Default width of the ramp.</span>
                        </div>
                        <div className="flex flex-col gap-1">
                          <SelectInput 
                            label="Material" 
                            value={ramp.material || 'wood'} 
                            onChange={v => updateRamp(ramp.id, { material: v as any })}
                            options={[{value: 'wood', label: 'Wood'}, {value: 'metal', label: 'Metal'}, {value: 'concrete', label: 'Concrete'}]}
                          />
                          <span className="text-[8px] text-[var(--text-secondary)] italic">Visual material of the ramp.</span>
                        </div>
                        <div className="flex flex-col gap-1">
                          <NumberInput label="Incline Angle (deg)" value={ramp.inclineAngle ?? ''} onChange={v => updateRamp(ramp.id, { inclineAngle: v })} />
                          <span className="text-[8px] text-[var(--text-secondary)] italic">Default slope angle (e.g., 4.76 for 1:12).</span>
                        </div>
                      </div>
                      
                      <div className="mt-6 border-t border-[var(--border-subtle)] pt-4">
                        <div className="flex justify-between items-center mb-3">
                          <h5 className="text-[10px] font-semibold text-[var(--text-secondary)] uppercase tracking-wider">Ramp Sections</h5>
                          <div className="flex gap-2">
                            <button onClick={() => updateRamp(ramp.id, { segments: [...(ramp.segments || []), { id: `seg-${Math.random().toString(36).substr(2, 9)}`, type: 'slope', length: 2.4 }] })} className="text-[var(--accent)] hover:text-white text-[9px] font-bold uppercase tracking-wider transition-colors">+ Slope</button>
                            <button onClick={() => updateRamp(ramp.id, { segments: [...(ramp.segments || []), { id: `seg-${Math.random().toString(36).substr(2, 9)}`, type: 'landing', length: 1.2, width: 1.2, turn: 'straight' }] })} className="text-[var(--accent)] hover:text-white text-[9px] font-bold uppercase tracking-wider transition-colors">+ Landing Pad</button>
                          </div>
                        </div>
                        
                        <div className="flex flex-col gap-3">
                          {(ramp.segments || []).map((seg, sIdx) => (
                            <div key={seg.id} className="flex flex-wrap items-end gap-3 bg-[var(--bg-surface)] p-3 rounded border border-[var(--border-subtle)] relative">
                              <div className="absolute top-2 right-2 text-[10px] font-mono text-[var(--text-secondary)]">#{sIdx + 1}</div>
                              <div className="w-full mb-1">
                                <span className="text-[11px] font-bold text-white uppercase tracking-wider">{seg.type === 'slope' ? 'Slope Section' : 'Landing Pad'}</span>
                                {seg.type === 'slope' && <span className="text-[9px] text-[var(--text-secondary)] ml-2 italic">Runs downwards. Leave length empty to auto-reach ground.</span>}
                                {seg.type === 'landing' && <span className="text-[9px] text-[var(--text-secondary)] ml-2 italic">Flat platform. Can turn direction.</span>}
                              </div>
                              
                              {seg.type === 'slope' ? (
                                <div className="flex-1 min-w-[120px]">
                                  <NumberInput label="Length (m)" value={seg.length} onChange={v => {
                                    const newSegs = [...ramp.segments];
                                    newSegs[sIdx] = { ...seg, length: v };
                                    updateRamp(ramp.id, { segments: newSegs });
                                  }} />
                                </div>
                              ) : (
                                <>
                                  <div className="flex-1 min-w-[120px]">
                                    <NumberInput label="Length (m)" value={seg.length} onChange={v => {
                                      const newSegs = [...ramp.segments];
                                      newSegs[sIdx] = { ...seg, length: v };
                                      updateRamp(ramp.id, { segments: newSegs });
                                    }} />
                                  </div>
                                  <div className="flex-1 min-w-[120px]">
                                    <NumberInput label="Width (m)" value={seg.width ?? ''} onChange={v => {
                                      const newSegs = [...ramp.segments];
                                      newSegs[sIdx] = { ...seg, width: v };
                                      updateRamp(ramp.id, { segments: newSegs });
                                    }} />
                                  </div>
                                  <div className="flex flex-col gap-1 flex-1 min-w-[150px]">
                                    <SelectInput 
                                      label="Turn Direction" 
                                      value={seg.turn || 'straight'} 
                                      onChange={v => {
                                        const newSegs = [...ramp.segments];
                                        newSegs[sIdx] = { ...seg, turn: v as any };
                                        updateRamp(ramp.id, { segments: newSegs });
                                      }}
                                      options={[
                                        {value: 'straight', label: 'Straight'}, 
                                        {value: 'left', label: 'Left 90°'}, 
                                        {value: 'right', label: 'Right 90°'},
                                        {value: 'uturn-left', label: 'U-Turn Left'},
                                        {value: 'uturn-right', label: 'U-Turn Right'}
                                      ]}
                                    />
                                    <span className="text-[8px] text-[var(--text-secondary)] italic">Direction the next section will go.</span>
                                  </div>
                                </>
                              )}
                              <button onClick={() => {
                                const newSegs = [...ramp.segments];
                                newSegs.splice(sIdx, 1);
                                updateRamp(ramp.id, { segments: newSegs });
                              }} className="text-[#EF4444] hover:text-[#FCA5A5] text-[10px] font-bold uppercase tracking-wider transition-colors mb-2 ml-auto mt-2 sm:mt-0">Remove</button>
                            </div>
                          ))}
                          {(!ramp.segments || ramp.segments.length === 0) && (
                            <p className="text-[var(--text-secondary)] text-[10px] italic font-mono">No sections added. Ramp will not be generated.</p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                  {ramps.filter(r => r.deckId === deck.id).length === 0 && (
                    <p className="text-[var(--text-secondary)] text-xs italic font-mono">No ramps added to this deck.</p>
                  )}
                </div>
              </div>

            </div>
          </div>
        ))}

        <button 
          onClick={addDeck}
          className="w-full py-6 border-2 border-dashed border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white hover:border-[var(--text-secondary)] hover:bg-[var(--bg-surface)] rounded-xl font-semibold uppercase tracking-wider transition-all"
        >
          + Add Another Deck
        </button>
      </div>
    </div>
  );
};
