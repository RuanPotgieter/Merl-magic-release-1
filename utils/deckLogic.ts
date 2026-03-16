import { 
  DeckCalculationResult, 
  Foot, 
  Rostrum, 
  TerrainConfig, 
  LegAssembly,
  RampConfig,
  LandingPadConfig,
  Ledger,
  Brace,
  Upright,
  Handrail
} from '../types';
import { 
  STANDARD_HEIGHTS_MM, 
  BASEJACK_TYPES_MM, 
  JACK_PIPE_COMPATIBILITY,
  DECK_THICKNESS,
  SOLE_BOARD_THICKNESS
} from '../constants';

/**
 * Bilinear Ground Sampling (PER_FOOT)
 */
export const getGroundYAt = (x: number, y: number, terrain: TerrainConfig, width: number, depth: number): number => {
  const u = Math.max(0, Math.min(1, Math.abs(x) / (width || 1)));
  const v = Math.max(0, Math.min(1, Math.abs(y) / (depth || 1)));
  
  const h00 = 0; 
  const h10 = -terrain.groundOffsets.widthEnd;  
  const h01 = -terrain.groundOffsets.depthEnd;  
  const h11 = -terrain.groundOffsets.diagonal; 

  return (1 - u) * (1 - v) * h00 + u * (1 - v) * h10 + (1 - u) * v * h01 + u * v * h11;
};

/**
 * Engineering Solver: Selects discrete components (Basejack, Pipe, Standards)
 * Basejacks are adjustable. We aim for a runout within 100mm-400mm.
 */
const legAssemblyCache = new Map<string, LegAssembly | null>();

const solveLegAssembly = (requiredHeightM: number, specifiedDeckHeightM: number): LegAssembly | null => {
  const targetMm = Math.round(requiredHeightM * 1000);
  const cacheKey = `${targetMm}_${specifiedDeckHeightM}`;
  if (legAssemblyCache.has(cacheKey)) {
    return legAssemblyCache.get(cacheKey);
  }

  const MIN_RUNOUT = 100;
  const MAX_RUNOUT = 400;
  const allowStacking = specifiedDeckHeightM > 3.0;
  
  const sortedStds = [...STANDARD_HEIGHTS_MM].sort((a, b) => b - a);
  const suitableJacks = BASEJACK_TYPES_MM.filter(bj => bj >= 400);

  for (const bj of suitableJacks) {
    const compatiblePipes = JACK_PIPE_COMPATIBILITY[bj] || [];
    for (const pipe of compatiblePipes) {
      if (allowStacking) {
        for (const s1 of sortedStds) {
          for (const s2 of sortedStds) {
            const currentSteel = pipe + s1 + s2;
            const runoutNeeded = targetMm - currentSteel;
            if (runoutNeeded >= MIN_RUNOUT && runoutNeeded <= MAX_RUNOUT) {
              const result = {
                basejack: runoutNeeded,
                pipe: pipe,
                standards: [s1, s2],
                totalHeight: requiredHeightM
              };
              legAssemblyCache.set(cacheKey, result);
              return result;
            }
          }
        }
      }

      // Try single standard
      for (const s1 of sortedStds) {
        const currentSteel = pipe + s1;
        const runoutNeeded = targetMm - currentSteel;
        if (runoutNeeded >= MIN_RUNOUT && runoutNeeded <= MAX_RUNOUT) {
          const result = {
            basejack: runoutNeeded,
            pipe: pipe,
            standards: [s1],
            totalHeight: requiredHeightM
          };
          legAssemblyCache.set(cacheKey, result);
          return result;
        }
      }
    }
  }
  
  legAssemblyCache.set(cacheKey, null);
  return null;
};

const vPressingCache = new Map<string, number[]>();

export const getVPressingElevations = (f: Foot): number[] => {
  if (!f.assembly) return [];
  
  const cacheKey = `${f.groundHeight}_${f.assembly.basejack}_${f.assembly.pipe}_${f.assembly.standards.join(',')}`;
  if (vPressingCache.has(cacheKey)) {
    return vPressingCache.get(cacheKey)!;
  }

  const elevations: number[] = [];
  let currentElev = f.groundHeight + SOLE_BOARD_THICKNESS + (f.assembly.basejack / 1000) + (f.assembly.pipe / 1000);
  
  for (const s of f.assembly.standards) {
    const sM = s / 1000;
    let numPressings = 1;
    if (s === 2000) numPressings = 4;
    if (s === 2500) numPressings = 5;
    if (s === 3000) numPressings = 6;
    
    for (let i = 0; i < numPressings; i++) {
      elevations.push(currentElev + 0.25 + i * 0.5);
    }
    currentElev += sM;
  }
  
  vPressingCache.set(cacheKey, elevations);
  return elevations;
};

export const getLedgerElevations = (f1: Foot, f2: Foot): number[] => {
  const elevs1 = getVPressingElevations(f1);
  const elevs2 = getVPressingElevations(f2);
  
  const common: number[] = [];
  for (const e1 of elevs1) {
    for (const e2 of elevs2) {
      if (Math.abs(e1 - e2) < 0.05) {
        common.push((e1 + e2) / 2);
        break;
      }
    }
  }
  
  if (common.length === 0) return [];
  
  common.sort((a, b) => a - b);
  
  const selected: number[] = [common[0]]; // Kicker
  let lastElev = common[0];
  
  for (let i = 1; i < common.length; i++) {
    if (common[i] - lastElev >= 0.9) { // Every 1m
      selected.push(common[i]);
      lastElev = common[i];
    }
  }
  
  const highestCommon = common[common.length - 1];
  if (highestCommon - lastElev >= 0.4) {
    selected.push(highestCommon);
  }
  
  return selected;
};

const calculateSingleDeck = (
  targetWidth: number | '', 
  targetDepth: number | '',
  rawTerrain: TerrainConfig,
  rawRampConfigs: RampConfig[] = [],
  rawLandingPads: LandingPadConfig[] = []
): DeckCalculationResult => {
  const numW = Math.min(Number(targetWidth) || 0, 100);
  const numD = Math.min(Number(targetDepth) || 0, 100);
  
  const terrain = {
    deckHeight: Number(rawTerrain.deckHeight) || 0,
    groundOffsets: {
      origin: Number(rawTerrain.groundOffsets.origin) || 0,
      widthEnd: Number(rawTerrain.groundOffsets.widthEnd) || 0,
      depthEnd: Number(rawTerrain.groundOffsets.depthEnd) || 0,
      diagonal: Number(rawTerrain.groundOffsets.diagonal) || 0,
    }
  };

  const rampConfigs = rawRampConfigs.map(r => {
    return {
      ...r,
      offset: Math.round((Number(r.offset) || 0) / 1.2) * 1.2,
      width: Number(r.width) || 0,
      inclineAngle: Number(r.inclineAngle) || 0,
      segments: r.segments.map(s => ({
        ...s,
        length: Number(s.length) || 0,
        width: Number(s.width) || 0
      }))
    };
  });
  
  // Calculate rows based on target depth (2.4m bays, then 1.2m, then remainder)
  const rowHeights: number[] = [];
  let remainingDepth = numD;
  
  // Add full 2.4m bays
  while (remainingDepth >= 2.4 - 0.05) {
    rowHeights.push(2.4);
    remainingDepth -= 2.4;
  }
  
  // Add 1.2m bay if fits or if it's the "half row" remainder
  if (remainingDepth >= 1.2 - 0.05) {
    rowHeights.push(1.2);
    remainingDepth -= 1.2;
  } else if (remainingDepth > 0.1) {
    rowHeights.push(remainingDepth);
    remainingDepth = 0;
  }

  const rows = rowHeights.length;
  const cols = Math.max(1, Math.round(numW / 1.2));
  const exactWidth = cols * 1.2;
  const exactDepth = rowHeights.reduce((sum, h) => sum + h, 0);

  const rostrums: Rostrum[] = [];
  const feetMap = new Map<string, Foot>();

  // 1. MAIN DECK GRID
  let currentY = 0;
  for (let r = 0; r < rows; r++) {
    const rowHeight = rowHeights[r];
    const yStart = currentY;
    const yEnd = currentY + rowHeight;

    // Optimization: If row height is 1.2m (half depth), try to fit rotated full decks (2.4m wide)
    // Standard row (2.4m depth) uses 1.2m wide bays.
    if (Math.abs(rowHeight - 1.2) < 0.1) {
       // Optimized Row Logic: Build from right to left
       let currentX = exactWidth;
       let remainingWidth = exactWidth;
       
       while (remainingWidth >= 0.1) {
          let bayWidth = 1.2;
          // If we have space for a rotated full deck (2.4m wide), use it
          // But only if it's a 1.2m deep row.
          if (remainingWidth >= 2.4 - 0.05) {
             bayWidth = 2.4;
          } else {
             bayWidth = 1.2; // Fallback to half deck or whatever fits
             if (remainingWidth < 1.2 - 0.05) bayWidth = remainingWidth;
          }

          const xEnd = currentX;
          const xStart = currentX - bayWidth;

          rostrums.push({
            id: `MAIN_R${r}_X${currentX.toFixed(1)}`,
            gridRow: r,
            gridCol: Math.round(currentX / 1.2),
            topLeft: { x: xEnd, y: yEnd },
            bottomRight: { x: xStart, y: yStart },
            center: { x: (xStart + xEnd) / 2, y: (yStart + yEnd) / 2 },
            width: Math.abs(xEnd - xStart),
            depth: Math.abs(yEnd - yStart),
            rotationY: 0,
            startElevation: terrain.deckHeight,
            endElevation: terrain.deckHeight
          });

          // Feet (Corners)
          const xPos = [xStart, xEnd];
          
          // FIX: Add middle foot for 2.4m wide bays in the half row
          if (bayWidth > 1.8) {
             xPos.push(xStart + 1.2);
          }
          
          const yPos = [yStart, yEnd];
          xPos.forEach(px => {
            yPos.forEach(py => {
              const key = `${px.toFixed(3)},${py.toFixed(3)}`;
              if (!feetMap.has(key)) {
                feetMap.set(key, { 
                  id: key, 
                  position: { x: px, y: py }, 
                  groundHeight: 0, 
                  targetElevation: terrain.deckHeight 
                });
              }
            });
          });

          currentX -= bayWidth;
          remainingWidth -= bayWidth;
       }

    } else {
       // Standard Row Logic (2.4m deep)
       for (let c = 0; c < cols; c++) {
          const xStart = c * 1.2;
          const xEnd = xStart + 1.2;
          
          rostrums.push({
            id: `MAIN_R${r}C${c}`,
            gridRow: r,
            gridCol: c,
            topLeft: { x: xEnd, y: yEnd },
            bottomRight: { x: xStart, y: yStart },
            center: { x: (xStart + xEnd) / 2, y: (yStart + yEnd) / 2 },
            width: Math.abs(xEnd - xStart),
            depth: Math.abs(yEnd - yStart),
            rotationY: 0,
            startElevation: terrain.deckHeight,
            endElevation: terrain.deckHeight
          });

          // Feet positions for this bay (corners only)
          const xPos = [xStart, xEnd];
          const yPos = [yStart, yEnd];
          
          // FIX: Add middle foot for 2.4m deep rows
          if (rowHeight > 1.8) {
             yPos.push(yStart + 1.2);
          }
          
          xPos.forEach(px => {
            yPos.forEach(py => {
              const key = `${px.toFixed(3)},${py.toFixed(3)}`;
              if (!feetMap.has(key)) {
                feetMap.set(key, { 
                  id: key, 
                  position: { x: px, y: py }, 
                  groundHeight: 0, 
                  targetElevation: terrain.deckHeight 
                });
              }
            });
          });
       }
    }
    currentY += rowHeight;
  }

  const landingPads = rawLandingPads.map(lp => ({
    ...lp,
    offset: Math.round((Number(lp.offset) || 0) / 1.2) * 1.2,
    width: Number(lp.width) || 0,
    length: Number(lp.length) || 0,
  }));

  const landingPadCorners = new Map<string, {
    topLeft: { x: number, y: number },
    topRight: { x: number, y: number },
    bottomLeft: { x: number, y: number },
    bottomRight: { x: number, y: number },
    width: number,
    depth: number
  }>();

  // 1.5 LANDING PADS
  landingPads.forEach(lp => {
    const corners = {
      topLeft: { x: 0, y: exactDepth },
      topRight: { x: exactWidth, y: exactDepth },
      bottomLeft: { x: 0, y: 0 },
      bottomRight: { x: exactWidth, y: 0 }
    };
    
    const c = corners[lp.corner];
    let cx = 0, cy = 0;
    let dx = 0, dy = 0;
    let nx = 0, ny = 0;
    
    if (lp.side === 'bottom') {
      const startX = lp.corner === 'bottomLeft' || lp.corner === 'topLeft' ? c.x + lp.offset : c.x - lp.offset - lp.width;
      cx = startX + lp.width / 2;
      cy = 0;
      dx = 0; dy = -1;
      nx = 1; ny = 0;
    } else if (lp.side === 'top') {
      const startX = lp.corner === 'bottomLeft' || lp.corner === 'topLeft' ? c.x + lp.offset : c.x - lp.offset - lp.width;
      cx = startX + lp.width / 2;
      cy = exactDepth;
      dx = 0; dy = 1;
      nx = -1; ny = 0;
    } else if (lp.side === 'left') {
      const startY = lp.corner === 'bottomLeft' || lp.corner === 'bottomRight' ? c.y + lp.offset : c.y - lp.offset - lp.width;
      cx = 0;
      cy = startY + lp.width / 2;
      dx = -1; dy = 0;
      nx = 0; ny = -1;
    } else if (lp.side === 'right') {
      const startY = lp.corner === 'bottomLeft' || lp.corner === 'bottomRight' ? c.y + lp.offset : c.y - lp.offset - lp.width;
      cx = exactWidth;
      cy = startY + lp.width / 2;
      dx = 1; dy = 0;
      nx = 0; ny = 1;
    }

    const lcx = cx + dx * (lp.length / 2);
    const lcy = cy + dy * (lp.length / 2);

    const fullP1 = { x: lcx + dx * lp.length/2 + nx * lp.width/2, y: lcy + dy * lp.length/2 + ny * lp.width/2 };
    const fullP2 = { x: lcx + dx * lp.length/2 - nx * lp.width/2, y: lcy + dy * lp.length/2 - ny * lp.width/2 };
    const fullP3 = { x: lcx - dx * lp.length/2 + nx * lp.width/2, y: lcy - dy * lp.length/2 + ny * lp.width/2 };
    const fullP4 = { x: lcx - dx * lp.length/2 - nx * lp.width/2, y: lcy - dy * lp.length/2 - ny * lp.width/2 };

    const fullTopLeft = { x: Math.min(fullP1.x, fullP2.x, fullP3.x, fullP4.x), y: Math.min(fullP1.y, fullP2.y, fullP3.y, fullP4.y) };
    const fullBottomRight = { x: Math.max(fullP1.x, fullP2.x, fullP3.x, fullP4.x), y: Math.max(fullP1.y, fullP2.y, fullP3.y, fullP4.y) };

    // Subdivide landing pad into 1.2m/2.4m sections
    const rowHeights: number[] = [];
    let remLen = lp.length;
    while (remLen >= 2.4 - 0.05) { rowHeights.push(2.4); remLen -= 2.4; }
    if (remLen >= 1.2 - 0.05) { rowHeights.push(1.2); remLen -= 1.2; }
    else if (remLen > 0.1) { rowHeights.push(remLen); }
    
    const colWidths: number[] = [];
    let remWid = lp.width;
    while (remWid >= 1.2 - 0.05) { colWidths.push(1.2); remWid -= 1.2; }
    if (remWid > 0.1) { colWidths.push(remWid); }
    
    let distAlong = 0;
    for (let rr = 0; rr < rowHeights.length; rr++) {
      const rHeight = rowHeights[rr];
      let distAcross = -lp.width / 2;
      
      for (let cc = 0; cc < colWidths.length; cc++) {
        const cWidth = colWidths[cc];
        
        const cellCx = cx + dx * (distAlong + rHeight / 2) + nx * (distAcross + cWidth / 2);
        const cellCy = cy + dy * (distAlong + rHeight / 2) + ny * (distAcross + cWidth / 2);
        
        const p1 = { x: cellCx + dx * rHeight/2 + nx * cWidth/2, y: cellCy + dy * rHeight/2 + ny * cWidth/2 };
        const p2 = { x: cellCx + dx * rHeight/2 - nx * cWidth/2, y: cellCy + dy * rHeight/2 - ny * cWidth/2 };
        const p3 = { x: cellCx - dx * rHeight/2 + nx * cWidth/2, y: cellCy - dy * rHeight/2 + ny * cWidth/2 };
        const p4 = { x: cellCx - dx * rHeight/2 - nx * cWidth/2, y: cellCy - dy * rHeight/2 - ny * cWidth/2 };
        
        const rTopLeft = { x: Math.min(p1.x, p2.x, p3.x, p4.x), y: Math.min(p1.y, p2.y, p3.y, p4.y) };
        const rBottomRight = { x: Math.max(p1.x, p2.x, p3.x, p4.x), y: Math.max(p1.y, p2.y, p3.y, p4.y) };

        rostrums.push({
          id: `LP_${lp.id}_R${rr}_C${cc}`,
          gridRow: rr, gridCol: cc,
          topLeft: rTopLeft, bottomRight: rBottomRight,
          center: { x: cellCx, y: cellCy },
          width: Math.abs(rBottomRight.x - rTopLeft.x),
          depth: Math.abs(rBottomRight.y - rTopLeft.y),
          rotationY: 0,
          isRamp: false, isLandingPad: true,
          landingPadId: lp.id,
          startElevation: terrain.deckHeight, endElevation: terrain.deckHeight,
          material: lp.material
        });

        const pts = [p1, p2, p3, p4];
        pts.forEach(corner => {
          const k = `${corner.x.toFixed(3)},${corner.y.toFixed(3)}`;
          if (!feetMap.has(k)) {
            feetMap.set(k, { id: k, position: corner, groundHeight: 0, targetElevation: terrain.deckHeight });
          }
        });
        
        distAcross += cWidth;
      }
      distAlong += rHeight;
    }

    landingPadCorners.set(lp.id, {
      topLeft: { x: fullTopLeft.x, y: fullBottomRight.y },
      topRight: { x: fullBottomRight.x, y: fullBottomRight.y },
      bottomLeft: { x: fullTopLeft.x, y: fullTopLeft.y },
      bottomRight: { x: fullBottomRight.x, y: fullTopLeft.y },
      width: Math.abs(fullBottomRight.x - fullTopLeft.x),
      depth: Math.abs(fullBottomRight.y - fullTopLeft.y)
    });
  });

  // 2. SEGMENTED RAMPS
  rampConfigs.forEach(rc => {
    let corners = {
      topLeft: { x: 0, y: exactDepth },
      topRight: { x: exactWidth, y: exactDepth },
      bottomLeft: { x: 0, y: 0 },
      bottomRight: { x: exactWidth, y: 0 }
    };
    let refWidth = exactWidth;
    let refDepth = exactDepth;

    if (rc.attachTo && rc.attachTo !== 'deck') {
      const lpData = landingPadCorners.get(rc.attachTo);
      if (lpData) {
        corners = {
          topLeft: lpData.topLeft,
          topRight: lpData.topRight,
          bottomLeft: lpData.bottomLeft,
          bottomRight: lpData.bottomRight
        };
        refWidth = lpData.width;
        refDepth = lpData.depth;
      }
    }
    
    const c = corners[rc.corner];
    
    // Determine initial edge
    let cx = 0, cy = 0;
    let dx = 0, dy = 0;
    
    if (rc.side === 'bottom') {
      const startX = rc.corner === 'bottomLeft' || rc.corner === 'topLeft' ? c.x + rc.offset : c.x - rc.offset - rc.width;
      cx = startX + rc.width / 2;
      cy = corners.bottomLeft.y;
      dx = 0; dy = -1;
    } else if (rc.side === 'top') {
      const startX = rc.corner === 'bottomLeft' || rc.corner === 'topLeft' ? c.x + rc.offset : c.x - rc.offset - rc.width;
      cx = startX + rc.width / 2;
      cy = corners.topLeft.y;
      dx = 0; dy = 1;
    } else if (rc.side === 'left') {
      const startY = rc.corner === 'bottomLeft' || rc.corner === 'bottomRight' ? c.y + rc.offset : c.y - rc.offset - rc.width;
      cx = corners.bottomLeft.x;
      cy = startY + rc.width / 2;
      dx = -1; dy = 0;
    } else if (rc.side === 'right') {
      const startY = rc.corner === 'bottomLeft' || rc.corner === 'bottomRight' ? c.y + rc.offset : c.y - rc.offset - rc.width;
      cx = corners.bottomRight.x;
      cy = startY + rc.width / 2;
      dx = 1; dy = 0;
    }
    
    let nx = -dy;
    let ny = dx;
    let currentWidth = Number(rc.width) || 0;
    let currentElev = Number(terrain.deckHeight) || 0;
    const inclineAngle = typeof rc.inclineAngle === 'number' ? rc.inclineAngle : 4.76;
    const dropPerMeter = Math.tan(inclineAngle * Math.PI / 180);

    (rc.segments || []).forEach((seg, sIdx) => {
      if (seg.type === 'slope') {
        let segLength = Number(seg.length) || 0;
        if (!segLength) {
          segLength = currentElev / dropPerMeter; // auto reach ground
        }
        
        const drop = segLength * dropPerMeter;
        const endElev = Math.max(0, currentElev - drop);
        const slopeAngle = Math.atan2(drop, segLength) * 180 / Math.PI;
        
        // Subdivide slope into 2.4m and 1.2m sections along length
        const rowHeights: number[] = [];
        let remLen = segLength;
        while (remLen >= 2.4 - 0.05) { rowHeights.push(2.4); remLen -= 2.4; }
        if (remLen >= 1.2 - 0.05) { rowHeights.push(1.2); remLen -= 1.2; }
        else if (remLen > 0.1) { rowHeights.push(remLen); }
        
        // Subdivide width into 1.2m sections
        const colWidths: number[] = [];
        let remWid = currentWidth;
        while (remWid >= 1.2 - 0.05) { colWidths.push(1.2); remWid -= 1.2; }
        if (remWid > 0.1) { colWidths.push(remWid); }
        
        let distAlong = 0;
        for (let rr = 0; rr < rowHeights.length; rr++) {
          const rHeight = rowHeights[rr];
          let distAcross = -currentWidth / 2;
          
          for (let cc = 0; cc < colWidths.length; cc++) {
            const cWidth = colWidths[cc];
            
            // Cell center
            const cellCx = cx + dx * (distAlong + rHeight / 2) + nx * (distAcross + cWidth / 2);
            const cellCy = cy + dy * (distAlong + rHeight / 2) + ny * (distAcross + cWidth / 2);
            
            // Corners
            const p1 = { x: cellCx + dx * rHeight/2 + nx * cWidth/2, y: cellCy + dy * rHeight/2 + ny * cWidth/2 };
            const p2 = { x: cellCx + dx * rHeight/2 - nx * cWidth/2, y: cellCy + dy * rHeight/2 - ny * cWidth/2 };
            const p3 = { x: cellCx - dx * rHeight/2 + nx * cWidth/2, y: cellCy - dy * rHeight/2 + ny * cWidth/2 };
            const p4 = { x: cellCx - dx * rHeight/2 - nx * cWidth/2, y: cellCy - dy * rHeight/2 - ny * cWidth/2 };
            
            const rTopLeft = { x: Math.min(p1.x, p2.x, p3.x, p4.x), y: Math.min(p1.y, p2.y, p3.y, p4.y) };
            const rBottomRight = { x: Math.max(p1.x, p2.x, p3.x, p4.x), y: Math.max(p1.y, p2.y, p3.y, p4.y) };
            
            const cellStartElev = currentElev - drop * (distAlong / segLength);
            const cellEndElev = currentElev - drop * ((distAlong + rHeight) / segLength);
            
            // Determine side for visualizer
            let side: 'top'|'bottom'|'left'|'right' = 'bottom';
            if (dx === 0 && dy === -1) side = 'bottom';
            else if (dx === 0 && dy === 1) side = 'top';
            else if (dx === -1 && dy === 0) side = 'left';
            else if (dx === 1 && dy === 0) side = 'right';

            rostrums.push({
              id: `RAMP_${rc.id}_S${sIdx}_R${rr}_C${cc}`,
              gridRow: rr, gridCol: cc,
              topLeft: rTopLeft, bottomRight: rBottomRight,
              center: { x: cellCx, y: cellCy },
              width: Math.abs(rBottomRight.x - rTopLeft.x),
              depth: Math.abs(rBottomRight.y - rTopLeft.y),
              rotationY: 0,
              isRamp: true, slope: slopeAngle, side,
              rampId: rc.id,
              startElevation: cellStartElev, endElevation: cellEndElev,
              rampMaxRows: rowHeights.length,
              material: rc.material
            });
            
            // Feet
            const pts = [p1, p2, p3, p4];
            pts.forEach(corner => {
              const k = `${corner.x.toFixed(3)},${corner.y.toFixed(3)}`;
              if (!feetMap.has(k)) {
                // Interpolate elevation for foot
                const footDistAlong = dx !== 0 ? (corner.x - cx) / dx : (corner.y - cy) / dy;
                const footElev = currentElev - drop * (footDistAlong / segLength);
                feetMap.set(k, { id: k, position: corner, groundHeight: 0, targetElevation: footElev });
              }
            });
            
            distAcross += cWidth;
          }
          distAlong += rHeight;
        }
        
        // Update current edge
        cx = cx + dx * segLength;
        cy = cy + dy * segLength;
        currentElev = endElev;
        
      } else if (seg.type === 'landing') {
        const segLength = Number(seg.length) || currentWidth;
        const segWidth = Number(seg.width) || currentWidth;
        
        let lcx = cx + dx * (segLength / 2);
        let lcy = cy + dy * (segLength / 2);
        
        if (seg.turn === 'uturn-left') {
          lcx += nx * (segWidth / 2 - currentWidth / 2);
          lcy += ny * (segWidth / 2 - currentWidth / 2);
        } else if (seg.turn === 'uturn-right') {
          lcx -= nx * (segWidth / 2 - currentWidth / 2);
          lcy -= ny * (segWidth / 2 - currentWidth / 2);
        }
        
        const p1 = { x: lcx + dx * segLength/2 + nx * segWidth/2, y: lcy + dy * segLength/2 + ny * segWidth/2 };
        const p2 = { x: lcx + dx * segLength/2 - nx * segWidth/2, y: lcy + dy * segLength/2 - ny * segWidth/2 };
        const p3 = { x: lcx - dx * segLength/2 + nx * segWidth/2, y: lcy - dy * segLength/2 + ny * segWidth/2 };
        const p4 = { x: lcx - dx * segLength/2 - nx * segWidth/2, y: lcy - dy * segLength/2 - ny * segWidth/2 };
        
        const rTopLeft = { x: Math.min(p1.x, p2.x, p3.x, p4.x), y: Math.min(p1.y, p2.y, p3.y, p4.y) };
        const rBottomRight = { x: Math.max(p1.x, p2.x, p3.x, p4.x), y: Math.max(p1.y, p2.y, p3.y, p4.y) };
        
        rostrums.push({
          id: `RAMP_${rc.id}_S${sIdx}_LANDING`,
          gridRow: 0, gridCol: 0,
          topLeft: rTopLeft, bottomRight: rBottomRight,
          center: { x: lcx, y: lcy },
          width: Math.abs(rBottomRight.x - rTopLeft.x),
          depth: Math.abs(rBottomRight.y - rTopLeft.y),
          rotationY: 0,
          isRamp: false, isLandingPad: true,
          rampId: rc.id,
          startElevation: currentElev, endElevation: currentElev,
          material: rc.material
        });
        
        // Feet
        const pts = [p1, p2, p3, p4];
        pts.forEach(corner => {
          const k = `${corner.x.toFixed(3)},${corner.y.toFixed(3)}`;
          if (!feetMap.has(k)) {
            feetMap.set(k, { id: k, position: corner, groundHeight: 0, targetElevation: currentElev });
          }
        });
        
        // Update edge for next segment
        if (seg.turn === 'left') {
          cx = lcx + nx * (segWidth / 2) + dx * (segLength / 2 - currentWidth / 2);
          cy = lcy + ny * (segWidth / 2) + dy * (segLength / 2 - currentWidth / 2);
          const old_dx = dx, old_dy = dy;
          dx = nx; dy = ny;
          nx = -dy; ny = dx;
        } else if (seg.turn === 'right') {
          cx = lcx - nx * (segWidth / 2) + dx * (segLength / 2 - currentWidth / 2);
          cy = lcy - ny * (segWidth / 2) + dy * (segLength / 2 - currentWidth / 2);
          const old_dx = dx, old_dy = dy;
          dx = -nx; dy = -ny;
          nx = -dy; ny = dx;
        } else if (seg.turn === 'uturn-left') {
          cx = cx + nx * currentWidth;
          cy = cy + ny * currentWidth;
          dx = -dx; dy = -dy;
          nx = -dy; ny = dx;
        } else if (seg.turn === 'uturn-right') {
          cx = cx - nx * currentWidth;
          cy = cy - ny * currentWidth;
          dx = -dx; dy = -dy;
          nx = -dy; ny = dx;
        } else {
          // straight
          cx = cx + dx * segLength;
          cy = cy + dy * segLength;
        }
      }
    });
  });

  const feet = Array.from(feetMap.values());
  const errors: string[] = [];

  feet.forEach(f => {
    f.groundHeight = getGroundYAt(f.position.x, f.position.y, terrain, exactWidth, exactDepth);
    const reqH = f.targetElevation - f.groundHeight - DECK_THICKNESS - SOLE_BOARD_THICKNESS;
    
    if (reqH < 0.15) {
      f.error = "UNDER_MIN_HEIGHT";
      errors.push(`Height too low at ${f.id}: ${reqH.toFixed(3)}m`);
    } else {
      const assembly = solveLegAssembly(reqH, terrain.deckHeight);
      if (assembly) {
        f.assembly = assembly;
      } else {
        f.error = "NO_VALID_BUILD";
        errors.push(`No structural solution for ${reqH.toFixed(3)}m at ${f.id}`);
      }
    }
  });

  // --- LEDGER GENERATION LOGIC ---
  const ledgerCounts = { purple: 0, blue: 0, green: 0 };
  const ledgers: Ledger[] = [];
  const processedConnections = new Set<string>();

  // Helper to determine if a 1.2x1.2 cell is braced
  const isCellBraced = (cellX: number, cellY: number): boolean => {
    const col = Math.round(cellX / 1.2);
    const row = Math.round(cellY / 1.2);
    
    const maxCol = Math.round(exactWidth / 1.2) - 1;
    const maxRow = Math.round(exactDepth / 1.2) - 1;

    // Ledger blocks are placed in an alternating pattern (every 2nd cell).
    // To ensure the outer perimeter is always secured, we also force bracing on the maximum edges.
    // This may result in double ledger blocks if the deck length/depth is an odd number of bays.
    const isBracedX = col % 2 === 0 || col === maxCol;
    const isBracedY = row % 2 === 0 || row === maxRow;

    return isBracedX && isBracedY;
  };

  // Helper to determine if a row is a half row
  const isHalfRowAt = (cellY: number): boolean => {
    let currentY = 0;
    for (const h of rowHeights) {
      if (cellY >= currentY - 0.05 && cellY < currentY + h - 0.05) {
        return Math.abs(h - 1.2) < 0.1;
      }
      currentY += h;
    }
    return false;
  };

  feet.forEach(f => {
    if (!f.assembly) return;

    const { x, y } = f.position;
    const z = f.assembly.totalHeight; 
    
    // Calculate number of ledger levels based on height
    // Rule: If height >= 2m, add levels at every 1m interval.
    // Always include the deck level ledger.
    const levels = 1 + (z >= 2.0 ? Math.floor(z - 0.01) : 0);

    // Check Horizontal Connection (Right: x + 1.2)
    const neighborNextXKey = `${(x + 1.2).toFixed(3)},${y.toFixed(3)}`;
    
    if (feetMap.has(neighborNextXKey)) {
      const neighbor = feetMap.get(neighborNextXKey)!;
      if (neighbor.assembly) {
        const connKey = `H_${x.toFixed(3)}_${y.toFixed(3)}`;
        if (!processedConnections.has(connKey)) {
          processedConnections.add(connKey);
          
          const cellAboveBraced = isCellBraced(x, y);
          const cellBelowBraced = isCellBraced(x, y - 1.2);
          
          if (cellAboveBraced || cellBelowBraced) {
            const isHalf = isHalfRowAt(y);
            const isFirstColumn = Math.abs(x) < 0.05;
            
            let colorType: 'purple' | 'blue' | 'green' = 'blue';
            let colorHex = '';
            
            if (!isHalf) {
              // Standard Row: Horizontal is "horizontal" to rostrum
              colorType = isFirstColumn ? 'green' : 'blue';
              colorHex = isFirstColumn ? '#3b82f6' : '#111111'; // green -> blue, blue -> black
            } else {
              // Half Row: Horizontal is "vertical" to rostrum
              colorType = 'purple';
              colorHex = '#a855f7'; // purple -> purple
            }
            
            const elevations = getLedgerElevations(f, neighbor);
            if (colorType === 'green') ledgerCounts.green += elevations.length;
            else if (colorType === 'blue') ledgerCounts.blue += elevations.length;
            else if (colorType === 'purple') ledgerCounts.purple += elevations.length;

            elevations.forEach((ledgerElev, i) => {
               const midX = x + 0.6;
               const midY = y;
               
               ledgers.push({
                  id: `LDG_H_${connKey}_${i}`,
                  position: { x: midX, y: midY, z: ledgerElev },
                  rotation: { x: 0, y: 0, z: Math.PI / 2 },
                  length: 1.2,
                  color: colorHex,
                  type: colorType
               });
            });
          }
        }
      }
    }

    // Check Vertical Connection (Up: y + 1.2)
    const neighborNextYKey = `${x.toFixed(3)},${(y + 1.2).toFixed(3)}`;
    
    if (feetMap.has(neighborNextYKey)) {
      const neighbor = feetMap.get(neighborNextYKey)!;
      if (neighbor.assembly) {
        const connKey = `V_${x.toFixed(3)}_${y.toFixed(3)}`;
        if (!processedConnections.has(connKey)) {
          processedConnections.add(connKey);
          
          const cellRightBraced = isCellBraced(x, y);
          const cellLeftBraced = isCellBraced(x - 1.2, y);
          
          if (cellRightBraced || cellLeftBraced) {
            const isHalf = isHalfRowAt(y);
            const isFirstColumn = Math.abs(x) < 0.05;
            
            let colorType: 'purple' | 'blue' | 'green' = 'blue';
            let colorHex = '';
            
            if (!isHalf) {
              // Standard Row: Vertical is "vertical" to rostrum
              colorType = 'purple';
              colorHex = '#a855f7'; // purple -> purple
            } else {
              // Half Row: Vertical is "horizontal" to rostrum
              colorType = isFirstColumn ? 'green' : 'blue';
              colorHex = isFirstColumn ? '#3b82f6' : '#111111'; // green -> blue, blue -> black
            }
            
            const elevations = getLedgerElevations(f, neighbor);
            if (colorType === 'green') ledgerCounts.green += elevations.length;
            else if (colorType === 'blue') ledgerCounts.blue += elevations.length;
            else if (colorType === 'purple') ledgerCounts.purple += elevations.length;
            
            elevations.forEach((ledgerElev, i) => {
               const midX = x;
               const midY = y + 0.6;
               
               ledgers.push({
                  id: `LDG_V_${connKey}_${i}`,
                  position: { x: midX, y: midY, z: ledgerElev },
                  rotation: { x: Math.PI / 2, y: 0, z: 0 },
                  length: 1.2,
                  color: colorHex,
                  type: colorType
               });
            });
          }
        }
      }
    }
  });

  // --- BRACING GENERATION LOGIC ---
  const braces: Brace[] = [];
  
  const getElev = (x: number, y: number, isTop: boolean) => {
    const key = `${x.toFixed(3)},${y.toFixed(3)}`;
    const f = feetMap.get(key);
    if (!f || !f.assembly) return isTop ? terrain.deckHeight - 0.1 : 0.5;
    return isTop ? f.groundHeight + SOLE_BOARD_THICKNESS + f.assembly.totalHeight - 0.1 : f.groundHeight + 0.2;
  };

  const addBracesForFace = (faceId: string, x1: number, y1: number, x2: number, y2: number, startTop: boolean, endTop: boolean, color: string = "#111111") => {
    const baseZ1 = getElev(x1, y1, false);
    const baseZ2 = getElev(x2, y2, false);
    const topZ1 = getElev(x1, y1, true);
    const topZ2 = getElev(x2, y2, true);
    
    const maxTopZ = Math.max(topZ1, topZ2);
    const minBaseZ = Math.min(baseZ1, baseZ2);
    
    let currentZ = minBaseZ;
    let braceIndex = 0;
    
    while (currentZ < maxTopZ) {
      let nextZ = Math.min(currentZ + 3, maxTopZ);
      
      let z1 = startTop ? nextZ : currentZ;
      let z2 = endTop ? nextZ : currentZ;
      
      z1 = Math.min(z1, topZ1);
      z2 = Math.min(z2, topZ2);
      
      braces.push({
        id: `BRC_${faceId}_${braceIndex}`,
        startPos: { x: x1, y: y1, z: z1 },
        endPos: { x: x2, y: y2, z: z2 },
        color
      });
      
      if (maxTopZ - minBaseZ > 3) {
        let z1_2 = Math.min(z1 + 0.5, topZ1);
        let z2_2 = Math.min(z2 + 0.5, topZ2);
        braces.push({
          id: `BRC_${faceId}_${braceIndex}_2nd`,
          startPos: { x: x1, y: y1, z: z1_2 },
          endPos: { x: x2, y: y2, z: z2_2 },
          color
        });
      }
      
      currentZ += 3;
      braceIndex++;
    }
  };

  const widthBays = Math.round(exactWidth / 1.2);
  const depthBays = Math.round(exactDepth / 1.2);

  const getIntervals = (totalBays: number) => {
    const intervals: {start: number, end: number}[] = [];
    let start = 0;
    while (start < totalBays) {
      let end = start + 3;
      if (end > totalBays) {
        end = totalBays;
        start = Math.max(0, end - 3);
      }
      if (intervals.length > 0) {
        const last = intervals[intervals.length - 1];
        if (last.start === start && last.end === end) {
          break;
        }
      }
      intervals.push({start, end});
      if (end === totalBays) break;
      start += 4;
    }
    return intervals;
  };

  const xIntervals = getIntervals(widthBays);
  const yIntervals = getIntervals(depthBays);

  for (let xi = 0; xi < xIntervals.length; xi++) {
    for (let yi = 0; yi < yIntervals.length; yi++) {
      // Only place bracing blocks on the perimeter
      const isPerimeter = xi === 0 || xi === xIntervals.length - 1 || yi === 0 || yi === yIntervals.length - 1;
      
      if (isPerimeter) {
        const xInt = xIntervals[xi];
        const yInt = yIntervals[yi];
        
        const startX = xInt.start * 1.2;
        const endX = xInt.end * 1.2;
        const startY = yInt.start * 1.2;
        const endY = yInt.end * 1.2;
        
        // Skip if the box is too small (e.g. less than 1 bay wide/deep)
        if (endX - startX < 1.1 || endY - startY < 1.1) continue;

        const parity = (xi + yi) % 2;
        const color = "#111111"; // Black for braces
        
        const frontStartTop = parity === 0;
        const frontEndTop = parity === 1;
        
        const backStartTop = parity === 1;
        const backEndTop = parity === 0;
        
        const leftStartTop = parity === 1;
        const leftEndTop = parity === 0;
        
        const rightStartTop = parity === 0;
        const rightEndTop = parity === 1;

        addBracesForFace(`F_${xi}_${yi}`, startX, startY, endX, startY, frontStartTop, frontEndTop, color);
        addBracesForFace(`B_${xi}_${yi}`, startX, endY, endX, endY, backStartTop, backEndTop, color);
        addBracesForFace(`L_${xi}_${yi}`, startX, startY, startX, endY, leftStartTop, leftEndTop, color);
        addBracesForFace(`R_${xi}_${yi}`, endX, startY, endX, endY, rightStartTop, rightEndTop, color);
      }
    }
  }

  // --- RAMP & LANDING BRACING ---
  landingPads.forEach(lp => {
    const w = Number(lp.width) || 0;
    const d = Number(lp.length) || 0;
    if (w > 2.4 && d > 2.4) {
      // Brace the perimeter of the landing pad
      const lpRostrums = rostrums.filter(r => r.landingPadId === lp.id);
      if (lpRostrums.length === 0) return;
      
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      lpRostrums.forEach(r => {
        if (r.topLeft.x < minX) minX = r.topLeft.x;
        if (r.bottomRight.x > maxX) maxX = r.bottomRight.x;
        if (r.topLeft.y < minY) minY = r.topLeft.y;
        if (r.bottomRight.y > maxY) maxY = r.bottomRight.y;
      });
      
      const xBays = Math.round((maxX - minX) / 1.2);
      const yBays = Math.round((maxY - minY) / 1.2);
      
      for (let xi = 0; xi < xBays; xi++) {
        for (let yi = 0; yi < yBays; yi++) {
          const isPerimeter = xi === 0 || xi === xBays - 1 || yi === 0 || yi === yBays - 1;
          if (isPerimeter) {
            const startX = minX + xi * 1.2;
            const endX = minX + (xi + 1) * 1.2;
            const startY = minY + yi * 1.2;
            const endY = minY + (yi + 1) * 1.2;
            
            const parity = (xi + yi) % 2;
            const color = "#111111"; // Black for braces
            
            addBracesForFace(`LP_${lp.id}_F_${xi}_${yi}`, startX, startY, endX, startY, parity === 0, parity === 1, color);
            addBracesForFace(`LP_${lp.id}_B_${xi}_${yi}`, startX, endY, endX, endY, parity === 1, parity === 0, color);
            addBracesForFace(`LP_${lp.id}_L_${xi}_${yi}`, startX, startY, startX, endY, parity === 1, parity === 0, color);
            addBracesForFace(`LP_${lp.id}_R_${xi}_${yi}`, endX, startY, endX, endY, parity === 0, parity === 1, color);
          }
        }
      }
    }
  });

  rampConfigs.forEach(rc => {
    const rRostrums = rostrums.filter(r => r.rampId === rc.id);
    rRostrums.forEach((r, i) => {
      const avgElev = ((r.startElevation || 0) + (r.endElevation || 0)) / 2;
      const startX = Math.min(r.topLeft.x, r.bottomRight.x);
      const endX = Math.max(r.topLeft.x, r.bottomRight.x);
      const startY = Math.min(r.topLeft.y, r.bottomRight.y);
      const endY = Math.max(r.topLeft.y, r.bottomRight.y);
      
      const color = "#111111";
      const parity = i % 2;
      
      if (avgElev >= 0.75) {
        // Full bracing block (perimeter)
        addBracesForFace(`RMP_${rc.id}_F_${i}`, startX, startY, endX, startY, parity === 0, parity === 1, color);
        addBracesForFace(`RMP_${rc.id}_B_${i}`, startX, endY, endX, endY, parity === 1, parity === 0, color);
        addBracesForFace(`RMP_${rc.id}_L_${i}`, startX, startY, startX, endY, parity === 1, parity === 0, color);
        addBracesForFace(`RMP_${rc.id}_R_${i}`, endX, startY, endX, endY, parity === 0, parity === 1, color);
      } else {
        // Only parallel to slope, including inner feet
        if (r.side === 'left' || r.side === 'right') {
          // Slope is along X, braces along X (constant Y)
          const yBays = Math.round((endY - startY) / 1.2);
          for (let yi = 0; yi <= yBays; yi++) {
            const y = startY + yi * 1.2;
            addBracesForFace(`RMP_${rc.id}_X_${i}_${yi}`, startX, y, endX, y, parity === 0, parity === 1, color);
          }
        } else {
          // Slope is along Y, braces along Y (constant X)
          const xBays = Math.round((endX - startX) / 1.2);
          for (let xi = 0; xi <= xBays; xi++) {
            const x = startX + xi * 1.2;
            addBracesForFace(`RMP_${rc.id}_Y_${i}_${xi}`, x, startY, x, endY, parity === 1, parity === 0, color);
          }
        }
      }
    });
  });

  // --- HANDRAIL & UPRIGHT GENERATION LOGIC ---
  const uprights: Upright[] = [];
  const handrails: Handrail[] = [];
  
  const getRostrumElev = (r: Rostrum, x: number, y: number) => {
    if (!r.isRamp) return r.startElevation !== undefined ? r.startElevation : terrain.deckHeight;
    const minX = Math.min(r.topLeft.x, r.bottomRight.x);
    const maxX = Math.max(r.topLeft.x, r.bottomRight.x);
    const minY = Math.min(r.topLeft.y, r.bottomRight.y);
    const maxY = Math.max(r.topLeft.y, r.bottomRight.y);
    const startElev = r.startElevation !== undefined ? r.startElevation : terrain.deckHeight;
    const endElev = r.endElevation !== undefined ? r.endElevation : terrain.deckHeight;
    if (r.side === 'bottom') {
      const fraction = (maxY - minY) !== 0 ? (maxY - y) / (maxY - minY) : 0;
      return startElev + (endElev - startElev) * fraction;
    } else if (r.side === 'top') {
      const fraction = (maxY - minY) !== 0 ? (y - minY) / (maxY - minY) : 0;
      return startElev + (endElev - startElev) * fraction;
    } else if (r.side === 'left') {
      const fraction = (maxX - minX) !== 0 ? (maxX - x) / (maxX - minX) : 0;
      return startElev + (endElev - startElev) * fraction;
    } else if (r.side === 'right') {
      const fraction = (maxX - minX) !== 0 ? (x - minX) / (maxX - minX) : 0;
      return startElev + (endElev - startElev) * fraction;
    }
    return startElev;
  };

  const getGroupId = (r: Rostrum) => {
    if (!r.isRamp) return 'deck';
    const match = r.id.match(/RAMP_(.*)_S(\d+)/);
    if (match) return `ramp_${match[1]}`;
    return 'deck';
  };

  const allEdges: {x1: number, y1: number, x2: number, y2: number, r: Rostrum, id: string}[] = [];
  let edgeIdCounter = 0;

  const isExitEdge = (r: Rostrum, edgeName: 'top'|'right'|'bottom'|'left') => {
    if (!r.isRamp) return false;
    const isLastRow = r.gridRow !== undefined && r.rampMaxRows !== undefined && r.gridRow === r.rampMaxRows - 1;
    if (!isLastRow) return false;
    
    if (r.side === 'bottom' && edgeName === 'top') return true;
    if (r.side === 'top' && edgeName === 'bottom') return true;
    if (r.side === 'left' && edgeName === 'left') return true;
    if (r.side === 'right' && edgeName === 'right') return true;
    return false;
  };

  const getFeetOnSegment = (x1: number, y1: number, x2: number, y2: number) => {
    const isHorizontal = Math.abs(y1 - y2) < 0.01;
    const isVertical = Math.abs(x1 - x2) < 0.01;
    const pts: {x: number, y: number}[] = [];
    
    feet.forEach(f => {
      if (isHorizontal) {
        if (Math.abs(f.position.y - y1) < 0.01) {
          const minX = Math.min(x1, x2) - 0.01;
          const maxX = Math.max(x1, x2) + 0.01;
          if (f.position.x >= minX && f.position.x <= maxX) {
            pts.push(f.position);
          }
        }
      } else if (isVertical) {
        if (Math.abs(f.position.x - x1) < 0.01) {
          const minY = Math.min(y1, y2) - 0.01;
          const maxY = Math.max(y1, y2) + 0.01;
          if (f.position.y >= minY && f.position.y <= maxY) {
            pts.push(f.position);
          }
        }
      }
    });
    
    if (isHorizontal) {
      pts.sort((a, b) => (x2 > x1 ? a.x - b.x : b.x - a.x));
    } else {
      pts.sort((a, b) => (y2 > y1 ? a.y - b.y : b.y - a.y));
    }
    return pts;
  };

  rostrums.forEach(r => {
    const minX = Math.min(r.topLeft.x, r.bottomRight.x);
    const maxX = Math.max(r.topLeft.x, r.bottomRight.x);
    const minY = Math.min(r.topLeft.y, r.bottomRight.y);
    const maxY = Math.max(r.topLeft.y, r.bottomRight.y);

    const processEdge = (x1: number, y1: number, x2: number, y2: number, edgeName: 'top'|'right'|'bottom'|'left') => {
      if (isExitEdge(r, edgeName)) return;
      const pts = getFeetOnSegment(x1, y1, x2, y2);
      for (let i = 0; i < pts.length - 1; i++) {
        allEdges.push({ x1: pts[i].x, y1: pts[i].y, x2: pts[i+1].x, y2: pts[i+1].y, r, id: `E_${edgeIdCounter++}` });
      }
    };

    processEdge(minX, minY, maxX, minY, 'top');
    processEdge(maxX, minY, maxX, maxY, 'right');
    processEdge(maxX, maxY, minX, maxY, 'bottom');
    processEdge(minX, maxY, minX, minY, 'left');
  });

  const edgesToKeep = new Set<string>(allEdges.map(e => e.id));

  for (let i = 0; i < allEdges.length; i++) {
    const e1 = allEdges[i];
    if (!edgesToKeep.has(e1.id)) continue;

    for (let j = i + 1; j < allEdges.length; j++) {
      const e2 = allEdges[j];
      if (!edgesToKeep.has(e2.id)) continue;

      // Check if they are opposite edges
      if (Math.abs(e1.x1 - e2.x2) < 0.01 && Math.abs(e1.y1 - e2.y2) < 0.01 &&
          Math.abs(e1.x2 - e2.x1) < 0.01 && Math.abs(e1.y2 - e2.y1) < 0.01) {
        
        // Check if elevations match
        const elev1_start = getRostrumElev(e1.r, e1.x1, e1.y1);
        const elev1_end = getRostrumElev(e1.r, e1.x2, e1.y2);
        const elev2_start = getRostrumElev(e2.r, e1.x1, e1.y1); // e2 goes from x2,y2 to x1,y1
        const elev2_end = getRostrumElev(e2.r, e1.x2, e1.y2);
        
        if (Math.abs(elev1_start - elev2_start) < 0.05 && Math.abs(elev1_end - elev2_end) < 0.05) {
          // They cancel out!
          edgesToKeep.delete(e1.id);
          edgesToKeep.delete(e2.id);
          break; // e1 is cancelled, move to next e1
        } else {
          // Elevations don't match. Delete the lower edge.
          const avg1 = (elev1_start + elev1_end) / 2;
          const avg2 = (elev2_start + elev2_end) / 2;
          if (avg1 > avg2) {
            edgesToKeep.delete(e2.id);
          } else {
            edgesToKeep.delete(e1.id);
            break; // e1 is cancelled, move to next e1
          }
        }
      }
    }
  }

  const finalEdges = allEdges.filter(e => edgesToKeep.has(e.id));

  const edgesByGroup = new Map<string, typeof finalEdges>();
  finalEdges.forEach(e => {
    const gid = getGroupId(e.r);
    if (!edgesByGroup.has(gid)) edgesByGroup.set(gid, []);
    edgesByGroup.get(gid)!.push(e);
  });

  const polylines: {x: number, y: number, r: Rostrum}[][] = [];

  edgesByGroup.forEach((segments, gid) => {
    while (segments.length > 0) {
      const polyline: {x: number, y: number, r: Rostrum}[] = [];
      const first = segments.shift()!;
      polyline.push({x: first.x1, y: first.y1, r: first.r});
      polyline.push({x: first.x2, y: first.y2, r: first.r});
      
      while (true) {
        const lastPt = polyline[polyline.length - 1];
        const nextIdx = segments.findIndex(s => Math.abs(s.x1 - lastPt.x) < 0.01 && Math.abs(s.y1 - lastPt.y) < 0.01);
        if (nextIdx !== -1) {
          const next = segments.splice(nextIdx, 1)[0];
          polyline.push({x: next.x2, y: next.y2, r: next.r});
        } else {
          break;
        }
      }
      
      while (true) {
        const firstPt = polyline[0];
        const prevIdx = segments.findIndex(s => Math.abs(s.x2 - firstPt.x) < 0.01 && Math.abs(s.y2 - firstPt.y) < 0.01);
        if (prevIdx !== -1) {
          const prev = segments.splice(prevIdx, 1)[0];
          polyline.unshift({x: prev.x1, y: prev.y1, r: prev.r});
        } else {
          break;
        }
      }
      
      polylines.push(polyline);
    }
  });

  const simplifiedPolylines = polylines.map(poly => {
    const sim = [poly[0]];
    for (let i = 1; i < poly.length - 1; i++) {
      const prev = sim[sim.length - 1];
      const curr = poly[i];
      const next = poly[i+1];
      
      const dx1 = curr.x - prev.x;
      const dy1 = curr.y - prev.y;
      const dx2 = next.x - curr.x;
      const dy2 = next.y - curr.y;
      
      const cross = dx1 * dy2 - dy1 * dx2;
      if (Math.abs(cross) > 0.01 || curr.r.id !== prev.r.id) {
        sim.push(curr);
      }
    }
    sim.push(poly[poly.length - 1]);
    return sim;
  });

  function partitionBays(n: number): number[] {
    if (n <= 0) return [];
    if (n === 1) return [1];
    if (n === 2) return [2];
    if (n === 3) return [3];
    if (n === 4) return [2, 2];
    if (n === 5) return [3, 2];
    if (n === 6) return [3, 3];
    if (n === 7) return [3, 2, 2];
    if (n === 8) return [3, 3, 2];
    
    const res: number[] = [];
    let rem = n;
    while (rem > 8) {
      res.push(3);
      rem -= 3;
    }
    const bases: Record<number, number[]> = {
      1: [1], 2: [2], 3: [3], 4: [2,2], 5: [3,2], 6: [3,3], 7: [3,2,2], 8: [3,3,2]
    };
    if (rem > 0) res.push(...bases[rem]);
    return res;
  }

  let uprightIdCounter = 0;
  let handrailIdCounter = 0;

  simplifiedPolylines.forEach(poly => {
    const isClosed = Math.abs(poly[0].x - poly[poly.length-1].x) < 0.01 && Math.abs(poly[0].y - poly[poly.length-1].y) < 0.01;
    
    for (let i = 0; i < poly.length - 1; i++) {
      const p1 = poly[i];
      const p2 = poly[i+1];
      
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const length = Math.sqrt(dx*dx + dy*dy);
      const bays = Math.round(length / 1.2);
      
      const chunks = partitionBays(bays);
      
      if (i === 0) {
        if (!isClosed) {
          uprights.push({
            id: `UP_${uprightIdCounter++}`,
            x: p1.x, y: p1.y, zDeck: getRostrumElev(p1.r, p1.x, p1.y),
            type: 'RIGHT',
            rotation: Math.atan2(dy, dx)
          });
        } else {
          const pPrev = poly[poly.length - 2];
          const vIn = { x: p1.x - pPrev.x, y: p1.y - pPrev.y };
          const vOut = { x: p2.x - p1.x, y: p2.y - p1.y };
          const cross = vIn.x * vOut.y - vIn.y * vOut.x;
          uprights.push({
            id: `UP_${uprightIdCounter++}`,
            x: p1.x, y: p1.y, zDeck: getRostrumElev(p1.r, p1.x, p1.y),
            type: cross > 0 ? 'OUTSIDE_CORNER' : 'INSIDE_CORNER',
            rotation: Math.atan2(vOut.y, vOut.x)
          });
        }
      }
      
      let currentX = p1.x;
      let currentY = p1.y;
      
      for (let c = 0; c < chunks.length; c++) {
        const chunkLen = chunks[c] * 1.2;
        const nextX = currentX + (dx / length) * chunkLen;
        const nextY = currentY + (dy / length) * chunkLen;
        
        const z1 = getRostrumElev(p1.r, currentX, currentY);
        const z2 = getRostrumElev(p1.r, nextX, nextY);
        
        handrails.push({
          id: `HR_${handrailIdCounter++}`,
          startPos: { x: currentX, y: currentY, z: z1 },
          endPos: { x: nextX, y: nextY, z: z2 },
          length: chunkLen
        });
        
        const isLastChunk = (c === chunks.length - 1);
        const isLastSegment = (i === poly.length - 2);
        
        if (!isLastChunk) {
          uprights.push({
            id: `UP_${uprightIdCounter++}`,
            x: nextX, y: nextY, zDeck: z2,
            type: 'DOUBLE',
            rotation: Math.atan2(dy, dx)
          });
        } else {
          if (isLastSegment && !isClosed) {
            uprights.push({
              id: `UP_${uprightIdCounter++}`,
              x: nextX, y: nextY, zDeck: z2,
              type: 'LEFT',
              rotation: Math.atan2(dy, dx)
            });
          } else if (!isLastSegment) {
            const pNext = poly[i+2];
            const vIn = { x: nextX - currentX, y: nextY - currentY };
            const vOut = { x: pNext.x - nextX, y: pNext.y - nextY };
            const cross = vIn.x * vOut.y - vIn.y * vOut.x;
            uprights.push({
              id: `UP_${uprightIdCounter++}`,
              x: nextX, y: nextY, zDeck: z2,
              type: cross > 0 ? 'OUTSIDE_CORNER' : 'INSIDE_CORNER',
              rotation: Math.atan2(vOut.y, vOut.x)
            });
          }
        }
        
        currentX = nextX;
        currentY = nextY;
      }
    }
  });

  return {
    rostrums,
    feet,
    calculatedFeetCount: feet.length,
    fullRostrumsCount: rostrums.filter(r => {
      if (r.isRamp) return false;
      const w = Math.abs(r.bottomRight.x - r.topLeft.x);
      const d = Math.abs(r.bottomRight.y - r.topLeft.y);
      return (w * d) > 2.0; 
    }).length,
    halfRostrumsCount: rostrums.filter(r => {
      if (r.isRamp) return false;
      const w = Math.abs(r.bottomRight.x - r.topLeft.x);
      const d = Math.abs(r.bottomRight.y - r.topLeft.y);
      return (w * d) <= 2.0; 
    }).length,
    ledgerCounts,
    ledgers,
    braces,
    uprights,
    handrails,
    totalArea: rostrums.reduce((acc, r) => {
      const w = Math.abs(r.bottomRight.x - r.topLeft.x);
      const d = Math.abs(r.bottomRight.y - r.topLeft.y);
      return acc + (w * d);
    }, 0),
    dimensions: { width: exactWidth, depth: exactDepth },
    terrain,
    decks: [],
    status: (errors.length === 0) ? 'SOLVED' : 'ERROR_NO_VALID_BUILD',
    errors
  };
};

export const calculateDecks = (
  decks: import('../types').DeckConfig[],
  rampConfigs: import('../types').RampConfig[] = [],
  landingPads: import('../types').LandingPadConfig[] = []
): import('../types').DeckCalculationResult => {
  const result: import('../types').DeckCalculationResult = {
    rostrums: [],
    feet: [],
    calculatedFeetCount: 0,
    fullRostrumsCount: 0,
    halfRostrumsCount: 0,
    ledgerCounts: { purple: 0, blue: 0, green: 0 },
    ledgers: [],
    braces: [],
    uprights: [],
    handrails: [],
    totalArea: 0,
    dimensions: { width: 0, depth: 0 },
    terrain: decks[0]?.terrain || { deckHeight: 0, groundOffsets: { origin: 0, widthEnd: 0, depthEnd: 0, diagonal: 0 } },
    decks: decks,
    status: 'SOLVED',
    errors: []
  };

  decks.forEach((deck) => {
    const deckRamps = rampConfigs.filter(r => r.deckId === deck.id);
    const deckLandingPads = landingPads.filter(p => p.deckId === deck.id);
    const singleResult = calculateSingleDeck(deck.width, deck.depth, deck.terrain, deckRamps, deckLandingPads);
    
    const originX = Number(deck.originX) || 0;
    const originZ = Number(deck.originZ) || 0;
    const orientation = Number(deck.orientation) || 0;
    
    const rad = (orientation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    
    const transformPoint = (x: number, y: number) => {
      const tx = x * cos - y * sin + originX;
      const ty = x * sin + y * cos + originZ;
      return { x: tx, y: ty };
    };

    const transform3D = (p: {x: number, y: number, z: number}) => {
      const tx = p.x * cos - p.y * sin + originX;
      const ty = p.x * sin + p.y * cos + originZ;
      return { x: tx, y: ty, z: p.z };
    };

    singleResult.rostrums.forEach(r => {
      const w = Math.abs(r.bottomRight.x - r.topLeft.x);
      const d = Math.abs(r.bottomRight.y - r.topLeft.y);
      const cx = (r.topLeft.x + r.bottomRight.x) / 2;
      const cy = (r.topLeft.y + r.bottomRight.y) / 2;
      const tc = transformPoint(cx, cy);
      
      result.rostrums.push({
        ...r,
        id: `${deck.id}_${r.id}`,
        center: tc,
        width: w,
        depth: d,
        rotationY: rad
      });
    });

    singleResult.feet.forEach(f => {
      const tp = transformPoint(f.position.x, f.position.y);
      result.feet.push({
        ...f,
        id: `${deck.id}_${f.id}`,
        position: tp
      });
    });

    singleResult.ledgers.forEach(l => {
      result.ledgers.push({
        ...l,
        id: `${deck.id}_${l.id}`,
        position: transform3D(l.position),
        rotation: { ...l.rotation, y: -rad }
      });
    });

    singleResult.braces.forEach(b => {
      result.braces.push({
        ...b,
        id: `${deck.id}_${b.id}`,
        startPos: transform3D(b.startPos),
        endPos: transform3D(b.endPos)
      });
    });

    singleResult.uprights.forEach(u => {
      const tp = transformPoint(u.x, u.y);
      result.uprights.push({
        ...u,
        id: `${deck.id}_${u.id}`,
        x: tp.x,
        y: tp.y,
        rotation: u.rotation + rad
      });
    });

    singleResult.handrails.forEach(h => {
      result.handrails.push({
        ...h,
        id: `${deck.id}_${h.id}`,
        startPos: transform3D(h.startPos),
        endPos: transform3D(h.endPos)
      });
    });

    result.calculatedFeetCount += singleResult.calculatedFeetCount;
    result.fullRostrumsCount += singleResult.fullRostrumsCount;
    result.halfRostrumsCount += singleResult.halfRostrumsCount;
    result.ledgerCounts.purple += singleResult.ledgerCounts.purple;
    result.ledgerCounts.blue += singleResult.ledgerCounts.blue;
    result.ledgerCounts.green += singleResult.ledgerCounts.green;
    result.totalArea += singleResult.totalArea;
    if (singleResult.status !== 'SOLVED') result.status = singleResult.status;
    result.errors.push(...singleResult.errors);
  });

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  result.feet.forEach(f => {
    if (f.position.x < minX) minX = f.position.x;
    if (f.position.x > maxX) maxX = f.position.x;
    if (f.position.y < minY) minY = f.position.y;
    if (f.position.y > maxY) maxY = f.position.y;
  });
  if (minX !== Infinity) {
    result.dimensions = { width: maxX - minX, depth: maxY - minY };
  }

  return result;
};
