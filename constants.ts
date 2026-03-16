
export const STANDARD_HEIGHTS_MM = [3000, 2500, 2000, 1750, 1500, 1250, 1000, 750, 500];
export const BASEJACK_TYPES_MM = [600, 800]; // Adjustable jacks
export const JACK_PIPE_COMPATIBILITY: Record<number, number[]> = {
  600: [0, 200, 400], // Example pipe lengths
  800: [0, 200, 400, 600]
};

export const DECK_THICKNESS = 0.05; // 50mm
export const SOLE_BOARD_THICKNESS = 0.038; // 38mm

export const STANDARD_DESCRIPTIONS: Record<number, string> = {
  3000: "3000mm standard (6 x v pressing clusters starting 250mm from the bottom spaced 500mm apart)",
  2500: "2500mm standard (5 x v pressing clusters starting 250mm from the bottom spaced 500mm apart)",
  2000: "2000mm standard (4 x v pressing clusters starting 250mm from the bottom spaced 500mm apart)",
  1750: "1750mm standard (1 x v pressing cluster 250mm from the bottom)",
  1500: "1500mm standard (1 x v pressing cluster 250mm from the bottom)",
  1250: "1250mm standard (1 x v pressing cluster 250mm from the bottom)",
  1000: "1000mm standard (1 x v pressing cluster 250mm from the bottom)",
  750:  "750mm standard (1 x v pressing cluster 250mm from the bottom)",
  500:  "500mm standard (1 x v pressing cluster 250mm from the bottom)"
};

export const COMPONENT_COLORS = {
  STANDARDS: {
    3: "#a1a1aa",     // 3m - Silver
    2.5: "#a1a1aa",   // 2.5m - Silver
    2: "#a1a1aa",     // 2m - Silver
    1.75: "#a1a1aa",  // 1.75m - Silver
    1.5: "#a1a1aa",   // 1.5m - Silver
    1.25: "#a1a1aa",  // 1.25m - Silver
    1: "#a1a1aa",     // 1m - Silver
    0.75: "#a1a1aa",  // 0.75m - Silver
    0.5: "#a1a1aa"    // 0.5m - Silver
  },
  INFRASTRUCTURE: {
    PIPE: "#94a3b8"
  }
};
