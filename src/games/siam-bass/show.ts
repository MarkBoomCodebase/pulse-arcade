import type { RocketFlyEvent } from '../triple-rocket/math';
import { ROCKET_IDS } from '../triple-rocket/math';
import { art, type GrandSiamStage } from './stage';

export const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function particle(root: HTMLElement, key: string, size: number) {
  const el = document.createElement('img');
  el.src = art(key);
  el.alt = '';
  el.className = 'sb-particle';
  el.width = size;
  root.appendChild(el);
  return el;
}

// Keep trajectories in viewport space so each record starts at its actual row.
export async function launch(
  root: HTMLElement,
  stage: GrandSiamStage,
  events: RocketFlyEvent[],
  turbo: boolean,
) {
  const board = root.querySelector('.sb-board')!.getBoundingClientRect();
  const cast = root.querySelector('.sb-cast')!.getBoundingClientRect();
  await Promise.all(
    events.map(async (e, i) => {
      if (!reduceMotion()) {
        const x0 = board.x + (board.width * (e.col + 0.5)) / 5,
          y0 = board.y + (board.height * (e.row + 0.5)) / 3;
        const x1 = cast.x + (cast.width * (ROCKET_IDS.indexOf(e.id) + 0.5)) / 3,
          y1 = cast.y + cast.height * 0.63;
        const keys = Array.from({ length: 25 }, (_, n) => {
          const t = n / 24,
            a = 1 - t;
          const x = a * a * x0 + 2 * a * t * (x1 * 0.5 + x0 * 0.5 + (x1 > x0 ? 1 : -1) * 72) + t * t * x1;
          const y = a * a * y0 + 2 * a * t * (y1 - 60) + t * t * y1;
          return {
            transform:
              'translate(' +
              x +
              'px,' +
              y +
              'px) translate(-50%,-50%) rotate(' +
              t * 420 +
              'deg) scale(' +
              (1 + 0.38 * Math.sin(t * Math.PI) - 0.38 * t) +
              ')',
          };
        });
        for (let j = 4; j >= 0; j--) {
          const el = particle(root, e.id, board.width * (0.136 - 0.018 * j));
          el.style.opacity = String(j === 0 ? 1 : 0.48 / j);
          const anim = el.animate(keys, {
            duration: turbo ? 200 : 485,
            delay: i * (turbo ? 20 : 65) + j * 18,
            easing: 'cubic-bezier(.25,.03,.46,1)',
            fill: 'backwards',
          });
          const done = anim.finished.catch(() => {}).then(() => el.remove());
          if (!j) await done;
        }
      }
      stage.impact(e.id, e.nextStage);
      if (!reduceMotion()) {
        const nameplates = root.querySelectorAll('.sb-names div');
        nameplates[ROCKET_IDS.indexOf(e.id)]?.animate(
          [
            { transform: 'translateY(0)', filter: 'brightness(1)' },
            { transform: 'translateY(-8%)', filter: 'brightness(1.75)' },
            { transform: 'translateY(3%)', filter: 'brightness(1.26)' },
            { transform: 'translateY(0)', filter: 'brightness(1)' },
          ],
          { duration: 380, easing: 'ease-out' },
        );
      }
    }),
  );
}

export function fountain(root: HTMLElement) {
  if (reduceMotion()) return;
  const w = root.clientWidth,
    h = root.clientHeight;
  root.querySelector('.sb-cabinet')?.animate(
    [0, -5, 4, -3, 2, -1, 0].map((y) => ({ transform: 'translateY(' + y + 'px)' })),
    310,
  );
  for (let i = 0; i < 44; i++) {
    const el = particle(root, 'coin', Math.min(w * 0.095, 65) * (0.5 + Math.random() * 0.6));
    const vx = (Math.random() - 0.5) * w * 1.5,
      vy = h * (2.3 + Math.random() * 2.3);
    const keys = Array.from({ length: 31 }, (_, n) => {
      const t = n / 30,
        x = w / 2 + vx * t,
        y = h - vy * t * (1 - t);
      return {
        transform:
          'translate(' + x + 'px,' + y + 'px) rotate(' + t * 610 + 'deg) rotateY(' + t * 990 + 'deg)',
      };
    });
    el.animate(keys, {
      fill: 'backwards',
      duration: 1150 + Math.random() * 600,
      delay: i * 19,
    }).finished.then(
      () => el.remove(),
      () => el.remove(),
    );
  }
}
