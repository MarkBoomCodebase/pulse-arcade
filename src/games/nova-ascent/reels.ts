import { Group, type Texture, type Vector4 } from 'three';
import {
  ROCKET_ALL_SYMBOLS,
  type RocketGrid,
  type RocketFlyEvent,
  type RocketWinLine,
  type HoldAndWinState,
  type HoldCellState,
  type HoldRespinStepResult,
} from '../triple-rocket/math';
import { CoinLabels, prepareGems, reelWell } from './reelArt';

interface SpinOptions {
  turbo?: boolean;
  anticipate?: boolean;
  onColumnStop?: (col: number) => void;
}
interface HoldOptions {
  suspense?: boolean;
  onCoinLock?: (cell: HoldCellState, lockedSoFar: number) => void;
  onBoost?: () => void;
  onCollector?: () => void;
  onGrand?: () => void;
}

const now = () => performance.now() / 1000;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const index = (c: number, r: number) => c * 3 + r;

// Integral of a linear spool-up, constant advance and cubic brake. Ending on
// an integer pitch guarantees that all three final faces roll in from above.
function distance(t: number, duration: number, brake: number) {
  const ramp = 0.074;
  if (t < ramp) return (t * t) / (2 * ramp);
  const end = duration - brake;
  if (t <= end) return t - ramp / 2;
  const u = (t - end) / brake;
  return end - ramp / 2 + brake * (0.12 * u + 0.22 * (1 - (1 - u) ** 4));
}

function rebound(age: number) {
  return age < 0 || age > 0.36 ? 0 : Math.sin(age * 39) * Math.exp(-14 * age);
}
type Landing = { stop: number; brake: number; rate: number; steps: number; landed: boolean };
type BaseSpin = {
  start: number;
  target: RocketGrid;
  tracks: Landing[];
  options: SpinOptions;
};
type Respin = {
  start: number;
  target: HoldRespinStepResult;
  deadlines: Float32Array;
  last: number;
  locked: number;
  suspense: boolean;
  upgraded: boolean;
  options: HoldOptions;
};

export class NovaReels {
  readonly group = new Group();
  private readonly labels = new CoinLabels();
  private readonly well = reelWell();
  private readonly lights: Vector4[] = this.well.material.uniforms.light.value;
  private readonly path: Float32Array = this.well.material.uniforms.payline.value;
  private readonly gems: ReturnType<typeof prepareGems>;
  private readonly batches;
  private readonly reduce = matchMedia('(prefers-reduced-motion: reduce)');
  private grid: RocketGrid;
  private hold?: HoldAndWinState;
  private spin?: BaseSpin;
  private respin?: Respin;
  private impact = new Float64Array(15).fill(-10);
  private marked = new Uint8Array(15);
  private lines: RocketWinLine[] = [];
  private marking = false;
  private highlightedAt = 0;
  private done?: () => void;
  private dead = false;

  constructor(initialGrid: RocketGrid, atlas: Texture, grand: Texture) {
    this.grid = initialGrid;
    this.gems = prepareGems(atlas, grand, this.labels.map);
    this.batches = Object.values(this.gems);
    this.group.name = 'Nova · five reels';
    this.group.add(this.well, ...this.batches);
    this.update(now());
  }

  spinBaseGrid(grid: RocketGrid, options: SpinOptions = {}): Promise<void> {
    if (this.dead) return Promise.resolve();
    this.skipCurrentSpin();
    this.exitHoldMode();
    const still = this.reduce.matches;
    const fast = options.turbo;
    const tick = 60 / 128 / (fast ? 8 : 4);
    const tracks = grid.map((_, c) => {
      const tease = c === 4 && options.anticipate ? (fast ? 0.42 : 1.15) : 0;
      const stop = still ? 0.12 : tick * (4 + c) + (tease ? tease - tick : 0);
      const brake = still ? 0.04 : tease || 0.065;
      const span = distance(stop, stop, brake);
      const steps = Math.max(4, Math.round(span * (fast ? 23 : 17)));
      return { stop, brake, steps, rate: steps / span, landed: false };
    });
    this.spin = { start: now(), target: grid, tracks, options };
    return new Promise((resolve) => {
      this.done = resolve;
    });
  }

  highlightWinLines(lines: RocketWinLine[]) {
    this.clearHighlights();
    this.lines = lines;
    this.marking = lines.length > 0;
    this.highlightedAt = now();
    for (const line of lines) {
      for (const p of line.positions) this.marked[index(p.col, p.row)] = 4;
    }
  }

  highlightRocketCells(events: RocketFlyEvent[]) {
    if (!events.length) return;
    this.path.fill(-2);
    this.lines = [];
    this.marking = true;
    this.highlightedAt = now();
    for (const e of events) {
      const i = index(e.col, e.row);
      this.marked[i] = e.id === 'purple' ? 1 : e.id === 'red' ? 2 : 3;
      this.impact[i] = this.highlightedAt;
    }
  }

  clearHighlights() {
    this.lines = [];
    this.marked.fill(0);
    this.path.fill(-2);
    this.marking = false;
  }

  enterHoldMode(state: HoldAndWinState) {
    this.clearHighlights();
    this.hold = state;
    this.labels.set(state);
    const t = now();
    state.cells.forEach((col, c) =>
      col.forEach((cell, r) => {
        this.impact[index(c, r)] = cell ? t + (c + r) * 0.032 : -10;
      }),
    );
  }

  updateHoldCoinValues(state: HoldAndWinState) {
    const t = now();
    state.cells.forEach((col, c) =>
      col.forEach((cell, r) => {
        if (cell && cell.mult !== this.hold?.cells[c][r]?.mult) this.impact[index(c, r)] = t;
      }),
    );
    this.hold = state;
    this.labels.set(state);
  }

  spinManualHoldStep(result: HoldRespinStepResult, options: HoldOptions = {}): Promise<void> {
    if (this.dead) return Promise.resolve();
    this.skipCurrentSpin();
    const old = this.hold;
    if (!old) {
      this.enterHoldMode(result.state);
      return Promise.resolve();
    }
    const deadlines = new Float32Array(15);
    const suspense = !!options.suspense || old.respinsLeft === 1 || old.lockedCount >= 12;
    const empty = 15 - old.lockedCount;
    let n = 0,
      last = 0;
    old.cells.forEach((col, c) =>
      col.forEach((cell, r) => {
        if (cell) return;
        const k = empty === 1 ? 1 : n / (empty - 1);
        const delay = (60 / 144) * (suspense ? 2.5 + 3 * k : 1 + n / 8);
        deadlines[index(c, r)] = this.reduce.matches ? 0.12 : delay;
        last = Math.max(last, deadlines[index(c, r)]);
        n++;
      }),
    );
    this.labels.set(result.state, old);
    this.respin = {
      start: now(),
      target: result,
      deadlines,
      last,
      locked: old.lockedCount,
      suspense,
      options,
      upgraded: false,
    };
    return new Promise((resolve) => {
      this.done = resolve;
    });
  }

  exitHoldMode(restoreGrid?: RocketGrid) {
    if (restoreGrid) this.grid = restoreGrid;
    this.clearHighlights();
    this.impact.fill(-10);
    this.hold = undefined;
  }

  skipCurrentSpin() {
    if (!this.done) return;
    // Resolve from the same target and cue list even when no RAF has run.
    this.update(now(), true);
  }

  private finish() {
    this.spin = undefined;
    this.respin = undefined;
    const resolve = this.done;
    this.done = undefined;
    resolve?.();
  }

  private drawBase(time: number, skip: boolean) {
    const spin = this.spin;
    const still = this.reduce.matches;
    const t = spin ? Math.max(0, time - spin.start) : 0;
    const last = spin?.tracks[4].stop ?? 0;
    const tease = !!spin?.options.anticipate && !still && !skip && t >= spin.tracks[3].stop && t < last;
    const phase = still ? 0 : time - this.highlightedAt;
    if (this.lines.length) {
      const line = this.lines[Math.floor(Math.max(0, phase) / 0.81) % this.lines.length];
      this.path.fill(-2);
      for (const p of line.positions) this.path[p.col] = 2.5 - p.row;
    }
    for (let c = 0; c < 5; c++) {
      const track = spin?.tracks[c];
      let travelled = 0,
        blur = 0;
      if (spin && track) {
        const arrived = skip || t >= track.stop;
        if (arrived) {
          travelled = track.steps;
          if (!track.landed) {
            track.landed = true;
            for (let r = 0; r < 3; r++) this.impact[index(c, r)] = skip ? -10 : spin.start + track.stop;
            spin.options.onColumnStop?.(c);
          }
        } else if (!still) {
          travelled = distance(t, track.stop, track.brake) * track.rate;
          blur = clamp(t / 0.074) * clamp((track.stop - t) / track.brake) ** 1.8;
        }
      }
      const whole = Math.floor(travelled);
      const frac = travelled - whole;
      const kick = still || skip || !track?.landed ? 0 : rebound(t - track.stop);
      for (let row = frac > 0 ? -1 : 0; row < 3; row++) {
        // Three exposed cells, and a fourth crossing the aperture during travel.
        const strip = whole - row;
        const fromEnd = (track?.steps ?? 0) - strip;
        const id =
          strip <= 0
            ? this.grid[c][-strip]
            : spin && fromEnd < 3
              ? spin.target[c][fromEnd]
              : ROCKET_ALL_SYMBOLS[(strip * 7 + c * 3) % ROCKET_ALL_SYMBOLS.length];
        const i = index(c, row);
        const mark = row < 0 ? 0 : this.marked[i];
        const pulse = mark ? (still ? 0.8 : 0.65 + 0.35 * Math.cos(phase * 7 - c * 0.42)) : 0;
        const flash = row < 0 || still ? 0 : clamp(1 - (time - this.impact[i]) / 0.3);
        const dim = tease && c < 4 ? 0.29 : this.marking && !mark ? 0.53 : 1;
        const y = 1 - row - frac - 0.118 * kick;
        const curl = blur * y;
        const turn = still ? 0 : mark ? 0.14 * Math.sin(phase * 5) : 0.025 * Math.sin(time * 1.65 + i);
        const zoom = 1 + 0.067 * pulse - 0.09 * kick;
        this.gems[id].place(
          c - 2,
          y,
          0.022 + 0.038 * pulse - 0.042 * curl * curl,
          -0.29 * curl,
          turn,
          zoom,
          dim * (1 + 0.25 * pulse),
          blur,
          -1,
          flash,
        );
        if (row >= 0) {
          const wild = id === 'WILD' && (!track || track.landed);
          const tint = mark && mark < 4 ? mark : wild ? 4 : 0;
          this.lights[i].set(tease && c === 4 ? 0.85 : pulse, tint, flash, dim);
        }
      }
    }
    if (spin && (skip || t >= last + (still ? 0 : spin.options.turbo ? 0.1 : 0.18))) {
      this.grid = spin.target;
      this.finish();
    }
  }

  private drawHold(time: number, skip: boolean) {
    const h = this.hold!;
    const step = this.respin;
    const still = this.reduce.matches;
    const elapsed = step ? Math.max(0, time - step.start) : 0;
    const sinceStop = step ? elapsed - step.last : 0;
    const slow = !!step?.suspense && !still && !skip && sinceStop < 0;
    const result = step?.target;
    for (let c = 0; c < 5; c++)
      for (let r = 0; r < 3; r++) {
        const i = index(c, r);
        const x = c - 2,
          y = 1 - r;
        const deadline = step?.deadlines[i] ?? 0;
        const rolling = deadline > 0 && !skip && elapsed < deadline;
        if (rolling) {
          this.lights[i].set(slow ? 0.73 : 0.22, 0, 0, 1);
          if (still) continue;
          const k = elapsed / deadline;
          const rotation = (1 - (1 - k) ** 1.45) * Math.ceil(deadline * 2.7) * Math.PI * 2;
          // Turn a blank medallion through its edge. Only a landed coin gets a value.
          this.gems.WHEEL.place(
            x,
            y,
            -0.02,
            0,
            rotation,
            0.64 + 0.32 * k,
            0.1 + 0.49 * k,
            0.55 * (1 - k),
            -1,
            0,
          );
          continue;
        }
        const cell = result?.state.cells[c][r] ?? h.cells[c][r];
        if (step && deadline > 0) {
          step.deadlines[i] = 0;
          if (cell) {
            this.impact[i] = skip ? -10 : step.start + deadline;
            step.options.onCoinLock?.(cell, ++step.locked);
          }
        }
        if (!cell) {
          this.lights[i].set(h.lockedCount === 14 ? 0.74 : 0.072, 0, 0, 1);
          continue;
        }
        const age = still ? 10 : time - this.impact[i];
        const boost = cell.boosted;
        const tint = cell.kind === 'collector' ? 2 : boost ? 1 : 0;
        const flash = age < 0 ? 0 : clamp(1 - age / 0.41);
        const dim = slow ? 0.5 : 1;
        this.lights[i].set(0.16 + 0.74 * flash, tint, flash, dim);
        this.gems.WHEEL.place(
          x,
          y,
          0.025 + 0.04 * flash,
          0.22 * rebound(age),
          0.45 * flash * flash,
          1 + 0.16 * rebound(age),
          dim,
          0,
          i,
          flash,
        );
      }
    if (!step || !result || (!skip && sinceStop < 0)) return;
    const boosted = result.boostedCoords.length > 0;
    const collect = result.collectorEvents.length > 0;
    if (!step.upgraded) {
      step.upgraded = true;
      this.hold = result.state;
      if (boosted) {
        this.labels.set(result.state);
        step.options.onBoost?.();
        for (const p of result.boostedCoords) this.impact[index(p.col, p.row)] = time;
      }
      if (collect) step.options.onCollector?.();
      if (result.grandHit) step.options.onGrand?.();
    }
    if (collect && !still && !skip) {
      for (const dst of result.collectorEvents) {
        for (const [n, src] of dst.sources.entries()) {
          const p = clamp((sinceStop - n * 0.012) / 0.39);
          if (p <= 0 || p >= 1) continue;
          const arc = Math.sin(p * Math.PI);
          const x = src.col - 2 + (dst.col - src.col) * p;
          const y = 1 - src.row + (src.row - dst.row) * p;
          this.gems.WHEEL.place(x, y + 0.28 * arc, 0.13 + 0.1 * arc, 0, p * 6.28, 0.22 * arc, 1.7, 0, -1, 1);
        }
      }
    }
    const hold = result.grandHit ? 0.78 : collect ? 0.59 : boosted ? 0.38 : 0.16;
    if (skip || still || sinceStop >= hold) this.finish();
  }

  update(time: number, skip = false) {
    if (this.dead) return;
    for (const mesh of this.batches) mesh.count = 0;
    if (this.hold) this.drawHold(time, skip);
    else this.drawBase(time, skip);
    const clock = this.reduce.matches ? 0 : time;
    this.well.material.uniforms.time.value = clock;
    for (const mesh of this.batches) mesh.commit(clock);
  }

  destroy() {
    if (this.dead) return;
    this.dead = true;
    this.finish();
    for (const mesh of this.batches) {
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    }
    this.labels.map.dispose();
    this.well.geometry.dispose();
    this.well.material.dispose();
    this.group.clear();
  }
}
