
export interface Coordinate {
  x: number; 
  y: number; 
}

export interface Rostrum {
  id: string;
  gridRow: number;
  gridCol: number;
  center: Coordinate;
  topLeft: Coordinate;
  bottomRight: Coordinate;
  width: number;
  depth: number;
  rotationY: number;
  isRamp?: boolean;
  slope?: number;
  side?: 'top' | 'bottom' | 'left' | 'right';
  startElevation?: number;
  endElevation?: number;
  rampMaxRows?: number;
  material?: 'wood' | 'metal' | 'concrete';
  isLandingPad?: boolean;
  rampId?: string;
  landingPadId?: string;
}

export type TurnDirection = 'straight' | 'left' | 'right' | 'uturn-left' | 'uturn-right';

export interface RampSegment {
  id: string;
  type: 'slope' | 'landing';
  length: number | ''; 
  width?: number | ''; 
  turn?: TurnDirection; 
}

export interface LandingPadConfig {
  id: string;
  deckId: string;
  side: 'top' | 'bottom' | 'left' | 'right';
  corner: 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight';
  offset: number | '';
  width: number | '';
  length: number | '';
  material?: 'wood' | 'metal' | 'concrete';
}

export interface RampConfig {
  id: string;
  deckId: string;
  attachTo: 'deck' | string;
  side: 'top' | 'bottom' | 'left' | 'right';
  corner: 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight';
  offset: number | ''; 
  width: number | '';
  material?: 'wood' | 'metal' | 'concrete';
  inclineAngle?: number | '';
  segments: RampSegment[];
}

export interface LegAssembly {
  basejack: number; // mm
  pipe: number;    // mm
  standards: number[]; // mm, longest first
  totalHeight: number; // m
}

export interface Foot {
  id: string;
  position: Coordinate;
  groundHeight: number;
  targetElevation: number;
  assembly?: LegAssembly;
  error?: string;
}

export interface DeckConfig {
  id: string;
  width: number | '';
  depth: number | '';
  originX: number | '';
  originZ: number | '';
  orientation: number | '';
  terrain: TerrainConfig;
}

export interface TerrainConfig {
  deckHeight: number | '';
  groundOffsets: {
    origin: number | '';
    widthEnd: number | '';
    depthEnd: number | '';
    diagonal: number | '';
  };
}

export interface Ledger {
  id: string;
  position: { x: number, y: number, z: number };
  rotation: { x: number, y: number, z: number };
  length: number;
  color: string;
  type: 'purple' | 'blue' | 'green';
}

export interface Brace {
  id: string;
  startPos: { x: number, y: number, z: number };
  endPos: { x: number, y: number, z: number };
  color: string;
}

export interface Upright {
  id: string;
  x: number;
  y: number;
  zDeck: number;
  type: 'DOUBLE' | 'LEFT' | 'RIGHT' | 'OUTSIDE_CORNER' | 'INSIDE_CORNER';
  rotation: number;
}

export interface Handrail {
  id: string;
  startPos: { x: number, y: number, z: number };
  endPos: { x: number, y: number, z: number };
  length: number;
}

export interface DeckCalculationResult {
  rostrums: Rostrum[];
  feet: Foot[];
  calculatedFeetCount: number;
  fullRostrumsCount: number;
  halfRostrumsCount: number;
  ledgerCounts: {
    purple: number;
    blue: number;
    green: number;
  };
  ledgers: Ledger[];
  braces: Brace[];
  uprights: Upright[];
  handrails: Handrail[];
  totalArea: number;
  dimensions: {
    width: number;
    depth: number;
  };
  terrain: TerrainConfig;
  decks: DeckConfig[];
  status: 'SOLVED' | 'ERROR_NO_VALID_BUILD';
  errors: string[];
}
