import React from 'react';
import { DeckCalculationResult } from '../types';
import { COMPONENT_COLORS, STANDARD_DESCRIPTIONS } from '../constants';

interface BillOfMaterialsProps {
  data: DeckCalculationResult;
}

export const generateBOMCSV = (data: DeckCalculationResult): string => {
  const inventory: Record<string, { count: number; id: string; category: string; color?: string }> = {};

  data.feet.forEach(f => {
    if (!f.assembly) return;

    const { basejack, pipe, standards } = f.assembly;

    if (basejack > 0) {
      const bjKey = `${basejack}mm Basejack`;
      inventory[bjKey] = inventory[bjKey] || { count: 0, category: 'Base', id: `BJ-${basejack}` };
      inventory[bjKey].count++;
    }

    if (pipe > 0) {
      const pKey = `${pipe}mm Pipe`;
      inventory[pKey] = inventory[pKey] || { count: 0, category: 'Support Pipe', id: `PP-${pipe}`, color: COMPONENT_COLORS.INFRASTRUCTURE.PIPE };
      inventory[pKey].count++;
    }

    standards.forEach(s => {
      if (s > 0) {
        const sKey = STANDARD_DESCRIPTIONS[s] || `${s}mm Standard`;
        inventory[sKey] = inventory[sKey] || { 
          count: 0, 
          category: 'Standard', 
          id: `STD-${s}`, 
          color: (COMPONENT_COLORS.STANDARDS as any)[s/1000] 
        };
        inventory[sKey].count++;
      }
    });
  });

  if (data.ledgerCounts) {
    if (data.ledgerCounts.purple > 0) {
      inventory['Blue-Black Ledger'] = {
        count: data.ledgerCounts.purple,
        category: 'Ledger',
        id: 'LDG-PUR',
        color: '#a855f7'
      };
    }
    if (data.ledgerCounts.blue > 0) {
      inventory['Black-Black Ledger'] = {
        count: data.ledgerCounts.blue,
        category: 'Ledger',
        id: 'LDG-BLK',
        color: '#111111'
      };
    }
    if (data.ledgerCounts.green > 0) {
      inventory['Blue-Blue Ledger'] = {
        count: data.ledgerCounts.green,
        category: 'Ledger',
        id: 'LDG-BLU',
        color: '#3b82f6'
      };
    }
  }

  if (data.braces && data.braces.length > 0) {
    inventory['Diagonal Brace'] = {
      count: data.braces.length,
      category: 'Bracing',
      id: 'BRC-DIAG',
      color: '#111111'
    };
  }

  if (data.uprights) {
    data.uprights.forEach(u => {
      let name = '';
      switch (u.type) {
        case 'DOUBLE': name = 'Double Upright'; break;
        case 'LEFT': name = 'Left Termination Upright'; break;
        case 'RIGHT': name = 'Right Start Upright'; break;
        case 'OUTSIDE_CORNER': name = 'Outside Corner Upright'; break;
        case 'INSIDE_CORNER': name = 'Inside Corner Upright'; break;
      }
      inventory[name] = inventory[name] || {
        count: 0,
        category: 'Handrail',
        id: `UPR-${u.type.substring(0, 3)}`,
        color: '#a0a5aa'
      };
      inventory[name].count++;
    });
  }

  if (data.handrails) {
    data.handrails.forEach(hr => {
      const lenStr = hr.length >= 1.0 ? `${hr.length.toFixed(1)}m` : `${(hr.length * 1000).toFixed(0)}mm`;
      const name = `${lenStr} Handrail Set`;
      inventory[name] = inventory[name] || {
        count: 0,
        category: 'Handrail',
        id: `HR-${hr.length.toFixed(1)}`,
        color: '#eab308'
      };
      inventory[name].count++;
    });
  }

  const rows = Object.entries(inventory).map(([name, d]) => ({
    id: d.id,
    category: d.category,
    desc: name,
    qty: d.count,
    color: d.color
  }));

  let csv = 'Part ID,Category,Description,Qty\n';
  rows.forEach(row => {
    csv += `"${row.id}","${row.category}","${row.desc}",${row.qty}\n`;
  });

  return csv;
};

export const BillOfMaterials: React.FC<BillOfMaterialsProps> = ({ data }) => {
  const inventory: Record<string, { count: number; id: string; category: string; color?: string }> = {};

  data.feet.forEach(f => {
    if (!f.assembly) return;

    const { basejack, pipe, standards } = f.assembly;

    // Basejack
    if (basejack > 0) {
      const bjKey = `${basejack}mm Basejack`;
      inventory[bjKey] = inventory[bjKey] || { count: 0, category: 'Base', id: `BJ-${basejack}` };
      inventory[bjKey].count++;
    }

    // Pipe
    if (pipe > 0) {
      const pKey = `${pipe}mm Pipe`;
      inventory[pKey] = inventory[pKey] || { count: 0, category: 'Support Pipe', id: `PP-${pipe}`, color: COMPONENT_COLORS.INFRASTRUCTURE.PIPE };
      inventory[pKey].count++;
    }

    // Standards
    standards.forEach(s => {
      if (s > 0) {
        const sKey = STANDARD_DESCRIPTIONS[s] || `${s}mm Standard`;
        inventory[sKey] = inventory[sKey] || { 
          count: 0, 
          category: 'Standard', 
          id: `STD-${s}`, 
          color: (COMPONENT_COLORS.STANDARDS as any)[s/1000] 
        };
        inventory[sKey].count++;
      }
    });
  });

  // Add Ledgers to Inventory
  if (data.ledgerCounts) {
    if (data.ledgerCounts.purple > 0) {
      inventory['Blue-Black Ledger'] = {
        count: data.ledgerCounts.purple,
        category: 'Ledger',
        id: 'LDG-PUR',
        color: '#a855f7' // Purple
      };
    }
    if (data.ledgerCounts.blue > 0) {
      inventory['Black-Black Ledger'] = {
        count: data.ledgerCounts.blue,
        category: 'Ledger',
        id: 'LDG-BLK',
        color: '#111111' // Black
      };
    }
    if (data.ledgerCounts.green > 0) {
      inventory['Blue-Blue Ledger'] = {
        count: data.ledgerCounts.green,
        category: 'Ledger',
        id: 'LDG-BLU',
        color: '#3b82f6' // Blue
      };
    }
  }

  // Add Braces to Inventory
  if (data.braces && data.braces.length > 0) {
    inventory['Diagonal Brace'] = {
      count: data.braces.length,
      category: 'Bracing',
      id: 'BRC-DIAG',
      color: '#111111' // Black
    };
  }

  // Add Uprights to Inventory
  if (data.uprights) {
    data.uprights.forEach(u => {
      let name = '';
      switch (u.type) {
        case 'DOUBLE': name = 'Double Upright'; break;
        case 'LEFT': name = 'Left Termination Upright'; break;
        case 'RIGHT': name = 'Right Start Upright'; break;
        case 'OUTSIDE_CORNER': name = 'Outside Corner Upright'; break;
        case 'INSIDE_CORNER': name = 'Inside Corner Upright'; break;
      }
      inventory[name] = inventory[name] || {
        count: 0,
        category: 'Handrail',
        id: `UPR-${u.type.substring(0, 3)}`,
        color: '#a0a5aa'
      };
      inventory[name].count++;
    });
  }

  // Add Handrails to Inventory
  if (data.handrails) {
    data.handrails.forEach(hr => {
      // 1 set of handrail = 2 tubes. Since we emit 1 Handrail object per set, we just count them.
      // Wait, the prompt says "1 set of handrail consist of 2 square tubes of the same length."
      // Let's just list the handrail set.
      const lenStr = hr.length >= 1.0 ? `${hr.length.toFixed(1)}m` : `${(hr.length * 1000).toFixed(0)}mm`;
      const name = `${lenStr} Handrail Set`;
      inventory[name] = inventory[name] || {
        count: 0,
        category: 'Handrail',
        id: `HR-${hr.length.toFixed(1)}`,
        color: '#eab308' // Safety yellow
      };
      inventory[name].count++;
    });
  }

  const rows = Object.entries(inventory).map(([name, d]) => ({
    id: d.id,
    category: d.category,
    desc: name,
    qty: d.count,
    color: d.color
  }));

  return (
    <div className="w-full overflow-x-auto bg-[#1a1a1a]">
       <table className="w-full text-[11px] font-mono border-collapse min-w-[500px] md:min-w-[600px]">
          <thead>
             <tr className="border-b border-[#333] text-[#777] uppercase text-left bg-[#222]">
                <th className="py-2 px-3">Part ID</th>
                <th className="py-2 px-3">Category</th>
                <th className="py-2 px-3">Description</th>
                <th className="py-2 px-3 text-right">Qty</th>
             </tr>
          </thead>
          <tbody>
             {rows.map((row, i) => (
                <tr key={i} className="border-b border-[#222] hover:bg-[#252526]">
                   <td className="py-2 px-3 text-cyan-500 font-bold">{row.id}</td>
                   <td className="py-2 px-3 text-[#666] uppercase">{row.category}</td>
                   <td className="py-2 px-3 text-[#ccc] flex items-center gap-2">
                      {row.color && <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: row.color }}></div>}
                      <span className="truncate">{row.desc}</span>
                   </td>
                   <td className="py-2 px-3 text-right text-white font-black">{row.qty}</td>
                </tr>
             ))}
          </tbody>
       </table>
    </div>
  );
};
