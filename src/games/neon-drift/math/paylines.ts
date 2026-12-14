export interface DriftGridPosition {
  col: number;
  row: number;
}

export const DRIFT_GRID_COLS = 5;
export const DRIFT_GRID_ROWS = 4;
export const DRIFT_PAYLINE_COUNT = 40;

/**
 * High-contrast racing neon accent palette cycled across the 40 Drift Beams.
 */
export const DRIFT_PAYLINE_COLORS = [
  '#00F0FF', // Nitro cyan
  '#FF4D1A', // Exhaust turbo orange
  '#FFB830', // Apex gold
  '#E02BFF', // Hyper-tunnel magenta
  '#39FF88', // Telemetry nitro green
] as const;

export type DriftPaylinePath = readonly [number, number, number, number, number];

export interface DriftPaylineDefinition {
  /** 1-based display number (1..40) */
  readonly id: number;
  /** 0-based array index (0..39) */
  readonly index: number;
  readonly name: string;
  /** Row index (0 = top lane, 1 = upper-mid, 2 = lower-mid, 3 = asphalt floor) for cols 0..4 */
  readonly rows: DriftPaylinePath;
  readonly color: string;
}

/**
 * 40 strictly distinct, vertically mirror-symmetric 5-reel payline paths across 4 rows.
 * Note: The 4 straight lane paths ([1,1,1,1,1], [2,2,2,2,2], [0,0,0,0,0], [3,3,3,3,3])
 * each hold a unique 3-reel prefix across all 40 lines for razor-clear beam readability.
 */
const RAW_DRIFT_PAYLINES: ReadonlyArray<{ name: string; rows: DriftPaylinePath }> = [
  { name: 'Inner Apex High', rows: [1, 1, 1, 1, 1] },
  { name: 'Inner Apex Low', rows: [2, 2, 2, 2, 2] },
  { name: 'Guardrail Top', rows: [0, 0, 0, 0, 0] },
  { name: 'Asphalt Floor', rows: [3, 3, 3, 3, 3] },
  { name: 'Upper Chicane V', rows: [0, 1, 2, 1, 0] },
  { name: 'Lower Chicane Peak', rows: [3, 2, 1, 2, 3] },
  { name: 'Deep Apex Dip', rows: [1, 2, 3, 2, 1] },
  { name: 'High Hairpin Rise', rows: [2, 1, 0, 1, 2] },
  { name: 'Top Clipping Point', rows: [0, 0, 1, 0, 0] },
  { name: 'Bottom Clipping Point', rows: [3, 3, 2, 3, 3] },
  { name: 'High Curb Hop', rows: [1, 1, 0, 1, 1] },
  { name: 'Low Curb Drop', rows: [2, 2, 3, 2, 2] },
  { name: 'Mid-Lane Shift Down', rows: [1, 1, 2, 1, 1] },
  { name: 'Mid-Lane Shift Up', rows: [2, 2, 1, 2, 2] },
  { name: 'Top Tunnel Entry', rows: [0, 1, 1, 1, 0] },
  { name: 'Bottom Tunnel Entry', rows: [3, 2, 2, 2, 3] },
  { name: 'Overpass Arch High', rows: [1, 0, 0, 0, 1] },
  { name: 'Underpass Dip Low', rows: [2, 3, 3, 3, 2] },
  { name: 'Center Bowl', rows: [1, 2, 2, 2, 1] },
  { name: 'Center Bridge', rows: [2, 1, 1, 1, 2] },
  { name: 'Top Slalom', rows: [0, 1, 0, 1, 0] },
  { name: 'Bottom Slalom', rows: [3, 2, 3, 2, 3] },
  { name: 'Upper S-Bend', rows: [1, 0, 1, 0, 1] },
  { name: 'Lower S-Bend', rows: [2, 3, 2, 3, 2] },
  { name: 'Inner Twin-Drift A', rows: [1, 2, 1, 2, 1] },
  { name: 'Inner Twin-Drift B', rows: [2, 1, 2, 1, 2] },
  { name: 'Deep Nitro Dive', rows: [0, 0, 2, 0, 0] },
  { name: 'High Nitro Climb', rows: [3, 3, 1, 3, 3] },
  { name: 'Downhill Sweeper', rows: [0, 1, 2, 3, 3] },
  { name: 'Uphill Touge Climb', rows: [3, 2, 1, 0, 0] },
  { name: 'Late Apex Descent', rows: [0, 0, 1, 2, 3] },
  { name: 'Late Apex Ascent', rows: [3, 3, 2, 1, 0] },
  { name: 'Wide Canyon Drift', rows: [0, 2, 3, 2, 0] },
  { name: 'Wide Ridge Drift', rows: [3, 1, 0, 1, 3] },
  { name: 'Double Chicane Upper', rows: [0, 2, 1, 2, 0] },
  { name: 'Double Chicane Lower', rows: [3, 1, 2, 1, 3] },
  { name: 'Switchback High', rows: [1, 0, 2, 0, 1] },
  { name: 'Switchback Low', rows: [2, 3, 1, 3, 2] },
  { name: 'Outer Slipstream Top', rows: [0, 2, 2, 2, 0] },
  { name: 'Outer Slipstream Bottom', rows: [3, 1, 1, 1, 3] },
];

export const DRIFT_PAYLINE_DEFINITIONS: readonly DriftPaylineDefinition[] =
  RAW_DRIFT_PAYLINES.map((entry, index) => ({
    id: index + 1,
    index,
    name: entry.name,
    rows: entry.rows,
    color: DRIFT_PAYLINE_COLORS[index % DRIFT_PAYLINE_COLORS.length],
  }));

/**
 * 40 standard 5-reel paylines across 4 rows (row indices 0..3).
 */
export const DRIFT_PAYLINES: readonly DriftPaylinePath[] =
  DRIFT_PAYLINE_DEFINITIONS.map((def) => def.rows);

/** Returns the racing neon accent color assigned to a 0-based Drift Beam index. */
export function getDriftPaylineColor(lineIndex: number): string {
  const len = DRIFT_PAYLINE_DEFINITIONS.length;
  const safeIndex = ((lineIndex % len) + len) % len;
  return DRIFT_PAYLINE_DEFINITIONS[safeIndex].color;
}

/** Returns grid coordinates along a 0-based payline for the first `count` columns. */
export function getDriftPaylinePositions(
  lineIndex: number,
  count: number = DRIFT_GRID_COLS,
): DriftGridPosition[] {
  const path = DRIFT_PAYLINES[lineIndex];
  if (!path) {
    throw new RangeError(`Invalid Neon Drift payline index: ${lineIndex}`);
  }
  const clamped = Math.max(0, Math.min(DRIFT_GRID_COLS, count));
  const positions: DriftGridPosition[] = [];
  for (let col = 0; col < clamped; col++) {
    positions.push({ col, row: path[col] });
  }
  return positions;
}
