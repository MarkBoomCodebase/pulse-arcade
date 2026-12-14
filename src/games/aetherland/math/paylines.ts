import type { GridPosition } from '../types';

export const GRID_COLS = 5;
export const GRID_ROWS = 3;
export const PAYLINE_COUNT = 25;

/**
 * Approved concert-rig accent palette cycled across the 25 Energy Beams.
 */
export const PAYLINE_COLORS = [
  '#00F0FF', // Laser cyan
  '#FFB830', // Pyrotechnic gold
  '#FF2A7A', // Drop magenta
  '#5CE1FF', // Ice cyan
  '#FFD166', // Warm amber gold
] as const;

export type PaylinePath = readonly [number, number, number, number, number];

export interface PaylineDefinition {
  /** 1-based display number (1..25) */
  readonly id: number;
  /** 0-based array index (0..24) */
  readonly index: number;
  readonly name: string;
  /** Row index (0 = top, 1 = middle, 2 = bottom) for columns 0..4 */
  readonly rows: PaylinePath;
  readonly color: string;
}

const RAW_PAYLINES: ReadonlyArray<{ name: string; rows: PaylinePath }> = [
  { name: 'Mainstage Horizon', rows: [1, 1, 1, 1, 1] },
  { name: 'Upper Truss', rows: [0, 0, 0, 0, 0] },
  { name: 'Bass Floor', rows: [2, 2, 2, 2, 2] },
  { name: 'Drop Valley', rows: [0, 1, 2, 1, 0] },
  { name: 'Apex Spire', rows: [2, 1, 0, 1, 2] },
  { name: 'High Dip', rows: [0, 0, 1, 0, 0] },
  { name: 'Low Rise', rows: [2, 2, 1, 2, 2] },
  { name: 'Crown Arch', rows: [1, 0, 0, 0, 1] },
  { name: 'Sub Cradle', rows: [1, 2, 2, 2, 1] },
  { name: 'Upper Basin', rows: [0, 1, 1, 1, 0] },
  { name: 'Lower Canopy', rows: [2, 1, 1, 1, 2] },
  { name: 'Treble Saw', rows: [1, 0, 1, 0, 1] },
  { name: 'Bass Saw', rows: [1, 2, 1, 2, 1] },
  { name: 'Synth Wave High', rows: [0, 1, 0, 1, 0] },
  { name: 'Synth Wave Low', rows: [2, 1, 2, 1, 2] },
  { name: 'Center Peak', rows: [1, 1, 0, 1, 1] },
  { name: 'Center Drop', rows: [1, 1, 2, 1, 1] },
  { name: 'Laser Notch', rows: [0, 0, 2, 0, 0] },
  { name: 'Pyro Tower', rows: [2, 2, 0, 2, 2] },
  { name: 'Wide Canyon', rows: [0, 2, 2, 2, 0] },
  { name: 'Wide Mesa', rows: [2, 0, 0, 0, 2] },
  { name: 'Butterfly Wing Upper', rows: [0, 2, 1, 2, 0] },
  { name: 'Butterfly Wing Lower', rows: [2, 0, 1, 0, 2] },
  { name: 'Encore Descent', rows: [0, 0, 1, 2, 2] },
  { name: 'Encore Ascent', rows: [2, 2, 1, 0, 0] },
];

export const PAYLINE_DEFINITIONS: readonly PaylineDefinition[] = RAW_PAYLINES.map(
  (entry, index) => ({
    id: index + 1,
    index,
    name: entry.name,
    rows: entry.rows,
    color: PAYLINE_COLORS[index % PAYLINE_COLORS.length],
  }),
);

/**
 * 25 standard 5-reel paylines as row-index tuples (0 = top, 1 = mid, 2 = bottom).
 */
export const PAYLINES: readonly PaylinePath[] = PAYLINE_DEFINITIONS.map(
  (def) => def.rows,
);

/**
 * Returns the Energy Beam accent color assigned to a 0-based payline index.
 */
export function getPaylineColor(lineIndex: number): string {
  const safeIndex =
    ((lineIndex % PAYLINE_DEFINITIONS.length) + PAYLINE_DEFINITIONS.length) %
    PAYLINE_DEFINITIONS.length;
  return PAYLINE_DEFINITIONS[safeIndex].color;
}

/**
 * Returns the grid coordinates along a 0-based payline for the first `count` columns.
 */
export function getPaylinePositions(
  lineIndex: number,
  count: number = GRID_COLS,
): GridPosition[] {
  const path = PAYLINES[lineIndex];
  if (!path) {
    throw new RangeError(`Invalid payline index: ${lineIndex}`);
  }
  const clamped = Math.max(0, Math.min(GRID_COLS, count));
  const positions: GridPosition[] = [];
  for (let col = 0; col < clamped; col++) {
    positions.push({ col, row: path[col] });
  }
  return positions;
}
