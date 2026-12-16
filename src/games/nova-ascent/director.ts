import {
  ROCKET_IDS,
  ROCKET_TRIGGER_CONFIG,
  type RocketFlyEvent,
  type RocketGrid,
  type RocketId,
  type RocketVisualState,
} from '../triple-rocket/math';
import type { Award } from '../triple-rocket/presentation';
import type { NovaReels } from './reels';

export const art = (file: string) => '/assets/nova-ascent/' + file + '.webp';
export const flightSeconds = [0, 1.9, 2.6, 4] as const;
export const colors = [0xc363ff, 0xff4341, 0x19ffb4];
export const names = ['PRISM', 'VORTEX', 'ECHO'];
export const initialGrid: RocketGrid = [
  ['A', 'ROCKET_GREEN', 'Q'],
  ['DRUM', 'FROG', 'FAN'],
  ['ENVELOPE', 'WILD', 'J'],
  ['K', 'DRUM', 'K'],
  ['FAN', 'ROCKET_PURPLE', 'FROG'],
];
export const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const now = () => performance.now() / 1000;
export const fmt = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 });
export const smooth = (a: number, b: number, t: number) => {
  const v = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return v * v * (3 - 2 * v);
};

// Keep the first crystal visible and leave room for growth after the wings
// reach form three. This is an art curve, never a launch probability.
export function engineCharge(streak: number) {
  if (streak <= 0) return 0;
  if (streak < 4) return 0.08 + streak * 0.07;
  if (streak < 10) return 0.4 + (streak - 4) * 0.035;
  const remaining = ROCKET_TRIGGER_CONFIG.pityCeiling - 1 - 10;
  return 0.68 + 0.32 * Math.sqrt(Math.min(1, (streak - 10) / remaining));
}
export interface Flight {
  ids: RocketId[];
  start: number;
  duration: number;
}
export interface Trail {
  event: RocketFlyEvent;
  start: number;
  duration: number;
  hit: boolean;
}
export const wheelState = () => ({ angle: 0, tick: -100, won: -1, start: now() });

// A presentation clock shared by the DOM controls and the single R3F renderer.
// All round results come from RocketSession. No game logic depends on a frame.
export class Director {
  reels?: NovaReels;
  levels = [1, 1, 1];
  thrust = [0, 0, 0];
  private streaks = [0, 0, 0];
  hit = [-100, -100, -100];
  active: RocketId[] = [];
  flight?: Flight;
  wheel?: ReturnType<typeof wheelState>;
  award?: Award;
  awardStart = -100;
  pulse = -100;
  storm = -100;
  trails: Trail[] = [];
  spinning = false;
  pressed = false;
  sync(states: Record<RocketId, RocketVisualState>, active: RocketId[] = [], preview = false) {
    for (const [i, id] of ROCKET_IDS.entries()) {
      const full = preview || active.includes(id);
      this.streaks[i] = states[id].streak;
      this.levels[i] = full ? 3 : states[id].stage;
      this.thrust[i] = full ? 1 : engineCharge(states[id].streak);
    }
    this.active = active;
  }
  send(events: RocketFlyEvent[], fast: boolean) {
    const t = now(),
      duration = fast ? 0.21 : 0.5;
    const step = Math.min(fast ? 0.025 : 0.076, 0.36 / events.length);
    this.trails = events.map((event, i) => ({ event, start: t + i * step, duration, hit: false }));
    return (duration + (events.length - 1) * step) * 1000;
  }
  collect(t: number, charge: (i: number) => void) {
    for (const trail of this.trails) {
      if (trail.hit || t < trail.start + trail.duration) continue;
      const i = ROCKET_IDS.indexOf(trail.event.id);
      this.hit[i] = t;
      // Resolve each arrival separately, even when a spin has several of one color.
      // A co-launch may precede another ordinary event for the same ship.
      this.levels[i] = Math.max(this.levels[i], trail.event.nextStage);
      if (trail.event.triggeredPop) this.thrust[i] = 1;
      else if (this.thrust[i] < 1) this.thrust[i] = engineCharge(++this.streaks[i]);
      trail.hit = true;
      charge(i);
    }
  }
  win(award: Award, loud: boolean) {
    this.award = award;
    this.awardStart = now();
    if (loud) this.storm = this.pulse = this.awardStart;
  }
  dismiss() {
    this.award = undefined;
    this.storm = this.pulse = -100;
  }
}
