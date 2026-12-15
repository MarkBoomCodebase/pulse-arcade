import { Container, Graphics, Sprite, Texture } from 'pixi.js';

export interface KoiPalette {
  bodyCore: number;
  bodyHighlight: number;
  bodyShade: number;
  patternAccent: number;
  finOuter: number;
  finInner: number;
  glowColor: number;
  eyeColor: number;
}

export const KOI_PALETTES = {
  imperialGold: {
    bodyCore: 0xffa61a,
    bodyHighlight: 0xfff0b0,
    bodyShade: 0xb85800,
    patternAccent: 0xff2e55, // Classic Kohaku crimson markings on 24k gold
    finOuter: 0xffe48f,
    finInner: 0x00f0ff, // Holographic cyber-cyan inner fin veins
    glowColor: 0xffb830,
    eyeColor: 0x00f7ff,
  },
  cyberCyan: {
    bodyCore: 0x00d8ff,
    bodyHighlight: 0xd6fcff,
    bodyShade: 0x045f8c,
    patternAccent: 0x1ef5b8, // Electric jade-turquoise markings
    finOuter: 0x7df8ff,
    finInner: 0xffb830, // Molten-gold circuit fin veins
    glowColor: 0x00f0ff,
    eyeColor: 0xffe48f,
  },
  sakuraPearl: {
    bodyCore: 0xff5fa2,
    bodyHighlight: 0xffe3f0,
    bodyShade: 0x9e1856,
    patternAccent: 0xffd266, // Golden sakura spots
    finOuter: 0xffa8ce,
    finInner: 0x6ef3ff,
    glowColor: 0xff5fa2,
    eyeColor: 0xfff3c4,
  },
} as const satisfies Record<string, KoiPalette>;

interface SpineNode {
  x: number;
  y: number;
  angle: number;
}

// Tapered koi body width profile from nose (0) through broad shoulders (2..4) to narrow tail peduncle (13)
const BODY_RADII = [
  0.42, 0.78, 0.98, 1.0, 0.92, 0.8, 0.68, 0.56, 0.45, 0.35, 0.27, 0.2, 0.14, 0.1,
];

/**
 * Real-time 14-segment articulated swimming Cyber-Koi character.
 * Uses true kinematic spine-following + sinusoidal swimming gait + flowing translucent neon fins,
 * pectoral paddling, holographic scale markings, cast underwater shadow, and breaching leap arc!
 */
export class KoiFishActor {
  public readonly root = new Container();
  private readonly shadowGfx = new Graphics();
  private readonly auraSprite: Sprite;
  private readonly finsBackGfx = new Graphics();
  private readonly bodyGfx = new Graphics();
  private readonly dorsalGfx = new Graphics();

  public readonly palette: KoiPalette;
  public readonly scaleSize: number;
  private readonly segLen: number;
  private readonly spine: SpineNode[] = [];

  public x: number;
  public y: number;
  public heading: number;
  public speed = 78;
  private swimPhase: number;
  private targetX: number;
  private targetY: number;
  private wanderTimer = 0;

  // Breaching jump animation (0 = underwater, >0 = leaping out of pond!)
  private leapTimer = -1;
  private leapDuration = 1.15;
  private leapHeight = 0; // 0..1 normalized elevation

  // Wake emission throttling
  private wakeAccum = 0;

  constructor(opts: {
    x: number;
    y: number;
    heading: number;
    scaleSize: number;
    palette: KoiPalette;
    glowTex: Texture;
    phaseOffset?: number;
  }) {
    this.x = opts.x;
    this.y = opts.y;
    this.heading = opts.heading;
    this.scaleSize = opts.scaleSize;
    this.palette = opts.palette;
    this.segLen = 6.2 * opts.scaleSize;
    this.swimPhase = opts.phaseOffset ?? Math.random() * Math.PI * 2;
    this.targetX = opts.x;
    this.targetY = opts.y;

    for (let i = 0; i < BODY_RADII.length; i++) {
      this.spine.push({
        x: opts.x - Math.cos(opts.heading) * i * this.segLen,
        y: opts.y - Math.sin(opts.heading) * i * this.segLen,
        angle: opts.heading,
      });
    }

    this.auraSprite = new Sprite(opts.glowTex);
    this.auraSprite.anchor.set(0.5);
    this.auraSprite.blendMode = 'add';
    this.auraSprite.alpha = 0.34;
    this.auraSprite.scale.set(1.45 * opts.scaleSize);

    this.root.addChild(
      this.shadowGfx,
      this.auraSprite,
      this.finsBackGfx,
      this.bodyGfx,
      this.dorsalGfx,
    );
  }

  public triggerLeap(delay = 0): void {
    this.leapTimer = -delay;
    if (delay <= 0) this.leapTimer = 0.001;
  }

  public steerToward(tx: number, ty: number, holdSeconds = 1.6): void {
    this.targetX = tx;
    this.targetY = ty;
    this.wanderTimer = holdSeconds;
  }

  public update(
    dt: number,
    boundsW: number,
    boundsH: number,
    opts: {
      mode: 'idle' | 'spin' | 'goldMorph' | 'bigWin' | 'freeSpins';
      orbitAngle: number;
      orbitIndex: number;
      beatPulse: number;
      onWake?: (x: number, y: number, color: number, isSplash: boolean) => void;
    },
  ): void {
    const cx = boundsW * 0.5;
    const cy = boundsH * 0.52;
    const isExcited = opts.mode !== 'idle';

    // 1. Determine dynamic steering target (graceful autonomous cruise OR high-energy yin-yang spiral!)
    if (opts.mode === 'spin' || opts.mode === 'goldMorph' || opts.mode === 'bigWin') {
      const rx = boundsW * (opts.mode === 'bigWin' ? 0.26 : 0.3);
      const ry = boundsH * (opts.mode === 'bigWin' ? 0.28 : 0.31);
      const a = opts.orbitAngle + (opts.orbitIndex * Math.PI * 2) / 3;
      this.targetX = cx + Math.cos(a) * rx;
      this.targetY = cy + Math.sin(a) * ry;
    } else {
      this.wanderTimer -= dt;
      const distToTarget = Math.hypot(this.targetX - this.x, this.targetY - this.y);
      if (this.wanderTimer <= 0 || distToTarget < 34) {
        // Pick a fresh sweeping figure-8 / wide pond waypoint with comfortable margin
        const marginX = Math.max(46, boundsW * 0.14);
        const marginY = Math.max(32, boundsH * 0.17);
        const sideBias = (opts.orbitIndex % 2 === 0 ? 1 : -1) * (Math.random() < 0.5 ? 1 : -1);
        this.targetX =
          cx + sideBias * (boundsW * 0.1 + Math.random() * (boundsW * 0.36 - marginX * 0.3));
        this.targetX = Math.max(marginX, Math.min(boundsW - marginX, this.targetX));
        this.targetY = marginY + Math.random() * (boundsH - marginY * 2);
        this.wanderTimer = opts.mode === 'freeSpins' ? 1.5 + Math.random() * 1.1 : 2.3 + Math.random() * 1.8;
      }
    }

    // 2. Smooth angular steering toward target
    const desiredAngle = Math.atan2(this.targetY - this.y, this.targetX - this.x);
    let diff = desiredAngle - this.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    const turnRate = isExcited ? 5.8 : 2.9;
    this.heading += Math.max(-turnRate * dt, Math.min(turnRate * dt, diff * 3.8 * dt));

    // Dynamic swimming speed + tail-kick propulsion bursts synced to beat
    const targetSpeed =
      opts.mode === 'bigWin'
        ? 210
        : opts.mode === 'goldMorph'
          ? 185
          : opts.mode === 'spin'
            ? 160
            : opts.mode === 'freeSpins'
              ? 118
              : 74;
    this.speed += (targetSpeed - this.speed) * Math.min(1, dt * 4.5);

    const swimFreq = 4.6 + (this.speed / 70) * 3.8 + opts.beatPulse * 1.8;
    this.swimPhase += dt * swimFreq;

    // Subtle organic head yaw during swimming
    const headSway = Math.sin(this.swimPhase) * (isExcited ? 0.14 : 0.08);
    const moveAngle = this.heading + headSway;

    this.x += Math.cos(moveAngle) * this.speed * dt;
    this.y += Math.sin(moveAngle) * this.speed * dt;

    // Gentle soft boundary steering so fish never clip off-screen
    const pad = 18;
    if (this.x < pad) this.x = pad;
    if (this.x > boundsW - pad) this.x = boundsW - pad;
    if (this.y < pad) this.y = pad;
    if (this.y > boundsH - pad) this.y = boundsH - pad;

    // 3. Breaching Leap Arc (when celebrating wins!)
    const prevLeap = this.leapHeight;
    if (this.leapTimer !== -1) {
      this.leapTimer += dt;
      if (this.leapTimer >= 0 && this.leapTimer <= this.leapDuration) {
        const p = this.leapTimer / this.leapDuration;
        this.leapHeight = Math.sin(p * Math.PI);
        if (prevLeap === 0 && this.leapHeight > 0 && opts.onWake) {
          opts.onWake(this.x, this.y, this.palette.glowColor, true);
        }
      } else if (this.leapTimer > this.leapDuration) {
        this.leapTimer = -1;
        this.leapHeight = 0;
        // Re-entry splash!
        opts.onWake?.(this.x, this.y, this.palette.glowColor, true);
      }
    }

    // 4. Update 14-Segment Kinematic Spine Chain (true fluid fish body curvature!)
    this.spine[0].x = this.x;
    this.spine[0].y = this.y;
    this.spine[0].angle = moveAngle;

    for (let i = 1; i < this.spine.length; i++) {
      const prev = this.spine[i - 1];
      const curr = this.spine[i];
      const dx = curr.x - prev.x;
      const dy = curr.y - prev.y;
      const segAngle = Math.atan2(dy, dx);

      // Travelling sinusoidal propulsion wave amplifies smoothly toward the tail
      const tailFactor = i / (this.spine.length - 1);
      const waveOffset =
        Math.sin(this.swimPhase - i * 0.56) *
        (0.08 + tailFactor * tailFactor * (isExcited ? 0.42 : 0.28));

      const finalAngle = segAngle + waveOffset * dt * 16;
      curr.x = prev.x + Math.cos(finalAngle) * this.segLen;
      curr.y = prev.y + Math.sin(finalAngle) * this.segLen;
      curr.angle = Math.atan2(prev.y - curr.y, prev.x - curr.x);
    }

    // 5. Emit shimmering water wake & ripples behind tail
    this.wakeAccum += dt * (this.speed / 70);
    if (this.wakeAccum >= 0.14 && this.leapHeight < 0.15) {
      this.wakeAccum = 0;
      const tailNode = this.spine[this.spine.length - 1];
      opts.onWake?.(tailNode.x, tailNode.y, this.palette.glowColor, false);
    }

    // 6. Redraw the articulated Cyber-Koi!
    this.renderKoi(opts.beatPulse);
  }

  private renderKoi(beatPulse: number): void {
    const s = this.scaleSize * (1 + this.leapHeight * 0.48);
    const maxHalfW = 13.5 * s;
    const p = this.palette;
    const liftY = -this.leapHeight * 24;

    // Position soft ambient under-glow beneath shoulders
    const shoulder = this.spine[3];
    this.auraSprite.x = shoulder.x;
    this.auraSprite.y = shoulder.y + liftY;
    this.auraSprite.scale.set((1.45 + this.leapHeight * 0.55 + beatPulse * 0.25) * this.scaleSize);
    this.auraSprite.alpha = 0.26 + this.leapHeight * 0.28 + beatPulse * 0.14;

    // Compute left & right contour points along the curved 14-segment spine
    const leftPts: number[] = [];
    const rightPts: number[] = [];
    const shadowLeft: number[] = [];
    const shadowRight: number[] = [];
    const shadowOffX = 6 + this.leapHeight * 18;
    const shadowOffY = 9 + this.leapHeight * 22;

    for (let i = 0; i < this.spine.length; i++) {
      const node = this.spine[i];
      const perp = node.angle + Math.PI / 2;
      const r = BODY_RADII[i] * maxHalfW;
      const nx = Math.cos(perp) * r;
      const ny = Math.sin(perp) * r;
      const px = node.x;
      const py = node.y + liftY;

      leftPts.push(px + nx, py + ny);
      rightPts.unshift(px - nx, py - ny);
      shadowLeft.push(node.x + shadowOffX + nx * 0.9, node.y + shadowOffY + ny * 0.9);
      shadowRight.unshift(node.x + shadowOffX - nx * 0.9, node.y + shadowOffY - ny * 0.9);
    }

    // Nose tip rounded cap
    const head = this.spine[0];
    const noseX = head.x + Math.cos(head.angle) * (6.2 * s);
    const noseY = head.y + liftY + Math.sin(head.angle) * (6.2 * s);
    const bodyPoly = [noseX, noseY, ...leftPts, ...rightPts];
    const shadowPoly = [
      head.x + shadowOffX + Math.cos(head.angle) * (5.5 * s),
      head.y + shadowOffY + Math.sin(head.angle) * (5.5 * s),
      ...shadowLeft,
      ...shadowRight,
    ];

    // 1. Underwater cast depth shadow
    this.shadowGfx.clear();
    this.shadowGfx.poly(shadowPoly).fill({ color: 0x01050c, alpha: 0.45 - this.leapHeight * 0.18 });

    // 2. Flowing Bezier Silk-Veil Pectoral Fins, Pelvic Fins, and Double-Forked Ribbon Tail!
    this.finsBackGfx.clear();
    const pecNode = this.spine[3];
    const pecFlutter = Math.sin(this.swimPhase * 0.95) * 0.32;
    for (const side of [-1, 1]) {
      const baseAngle = pecNode.angle + side * (Math.PI * 0.54 + pecFlutter * side);
      const backAngle = pecNode.angle + side * (Math.PI * 0.88 + pecFlutter * 0.65);
      const rootX = pecNode.x + Math.cos(pecNode.angle + side * Math.PI * 0.5) * (maxHalfW * 0.68);
      const rootY =
        pecNode.y + liftY + Math.sin(pecNode.angle + side * Math.PI * 0.5) * (maxHalfW * 0.68);
      const rootBackX =
        this.spine[5].x + Math.cos(this.spine[5].angle + side * Math.PI * 0.5) * (maxHalfW * 0.55);
      const rootBackY =
        this.spine[5].y +
        liftY +
        Math.sin(this.spine[5].angle + side * Math.PI * 0.5) * (maxHalfW * 0.55);

      const tipX = rootX + Math.cos(baseAngle) * (27 * s);
      const tipY = rootY + Math.sin(baseAngle) * (27 * s);
      const ctrl1X = rootX + Math.cos(baseAngle - side * 0.25) * (18 * s);
      const ctrl1Y = rootY + Math.sin(baseAngle - side * 0.25) * (18 * s);
      const ctrl2X = rootBackX + Math.cos(backAngle) * (26 * s);
      const ctrl2Y = rootBackY + Math.sin(backAngle) * (26 * s);

      // Outer translucent silk veil fin
      this.finsBackGfx
        .moveTo(rootX, rootY)
        .bezierCurveTo(ctrl1X, ctrl1Y, tipX, tipY, ctrl2X, ctrl2Y)
        .quadraticCurveTo(
          (ctrl2X + rootBackX) * 0.5,
          (ctrl2Y + rootBackY) * 0.5,
          rootBackX,
          rootBackY,
        )
        .closePath()
        .fill({ color: p.finOuter, alpha: 0.44 })
        .stroke({ color: p.finInner, width: 1.3, alpha: 0.72 });

      // 3 delicate glowing fin-ray filaments
      for (let ray = 0; ray < 3; ray++) {
        const tRay = 0.25 + ray * 0.28;
        const rAngle = baseAngle + (backAngle - baseAngle) * tRay;
        const rLen = (23 - ray * 3) * s;
        this.finsBackGfx
          .moveTo(rootX, rootY)
          .lineTo(rootX + Math.cos(rAngle) * rLen, rootY + Math.sin(rAngle) * rLen)
          .stroke({ color: 0xffffff, width: 0.9, alpha: 0.48 - ray * 0.1 });
      }
    }

    // Smooth curved pelvic fins near segment 7
    const pelvNode = this.spine[7];
    for (const side of [-1, 1]) {
      const a1 = pelvNode.angle + side * (Math.PI * 0.62);
      const a2 = pelvNode.angle + side * (Math.PI * 0.9);
      const rx = pelvNode.x;
      const ry = pelvNode.y + liftY;
      this.finsBackGfx
        .moveTo(rx, ry)
        .quadraticCurveTo(
          rx + Math.cos(a1) * (15 * s),
          ry + Math.sin(a1) * (15 * s),
          rx + Math.cos(a2) * (11 * s),
          ry + Math.sin(a2) * (11 * s),
        )
        .closePath()
        .fill({ color: p.finOuter, alpha: 0.36 });
    }

    // Flowing Butterfly-Koi Bezier Double-Ribbon Translucent Tail!
    const tailBase = this.spine[this.spine.length - 1];
    const tailPrev = this.spine[this.spine.length - 3];
    const tailDir = Math.atan2(tailBase.y - tailPrev.y, tailBase.x - tailPrev.x);
    const whip = Math.sin(this.swimPhase - 4.2) * 0.46;
    const secondaryWhip = Math.sin(this.swimPhase - 5.1) * 0.34;
    const tbX = tailBase.x;
    const tbY = tailBase.y + liftY;

    for (const lobe of [-1, 1]) {
      const lobeAngle = tailDir + whip + lobe * 0.44;
      const outerLen = 35 * s;
      const tipX = tbX + Math.cos(lobeAngle + secondaryWhip * 0.5) * outerLen;
      const tipY = tbY + Math.sin(lobeAngle + secondaryWhip * 0.5) * outerLen;
      const bowX = tbX + Math.cos(lobeAngle + lobe * 0.32) * (outerLen * 0.72);
      const bowY = tbY + Math.sin(lobeAngle + lobe * 0.32) * (outerLen * 0.72);
      const notchX = tbX + Math.cos(tailDir + whip * 0.85) * (outerLen * 0.45);
      const notchY = tbY + Math.sin(tailDir + whip * 0.85) * (outerLen * 0.45);

      this.finsBackGfx
        .moveTo(tbX, tbY)
        .quadraticCurveTo(bowX, bowY, tipX, tipY)
        .quadraticCurveTo((tipX + notchX) * 0.52, (tipY + notchY) * 0.52, notchX, notchY)
        .closePath()
        .fill({ color: p.finOuter, alpha: 0.52 })
        .stroke({ color: p.finInner, width: 1.4, alpha: 0.78 });

      // Luminous silk tail rays
      for (const offset of [-0.1, 0.04, 0.16]) {
        const ra = lobeAngle + lobe * offset + secondaryWhip * 0.35;
        this.finsBackGfx
          .moveTo(tbX, tbY)
          .lineTo(tbX + Math.cos(ra) * (outerLen * 0.86), tbY + Math.sin(ra) * (outerLen * 0.86))
          .stroke({ color: 0xffffff, width: 0.95, alpha: 0.46 });
      }
    }

    // 3. Sculpted Koi Body with Layered Pearl Specular & Authentic Kohaku Saddles!
    this.bodyGfx.clear();
    // Outer soft metallic rim body
    this.bodyGfx
      .poly(bodyPoly)
      .fill({ color: p.bodyShade, alpha: 0.98 })
      .stroke({ color: p.bodyHighlight, width: 1.4, alpha: 0.85 });

    // Inner luminous core along spine for round 3D tubular fish volume
    for (let i = 0; i < this.spine.length - 1; i++) {
      const n = this.spine[i];
      const rad = BODY_RADII[i] * maxHalfW * 0.88;
      this.bodyGfx
        .circle(n.x, n.y + liftY, rad)
        .fill({ color: p.bodyCore, alpha: 0.92 });
    }

    // Organic Kohaku / Showa flowing dorsal markings
    const saddles = [
      { idx: 1, rx: 0.62, color: p.patternAccent, alpha: 0.84 },
      { idx: 2, rx: 0.68, color: p.patternAccent, alpha: 0.8 },
      { idx: 5, rx: 0.76, color: p.bodyHighlight, alpha: 0.42 },
      { idx: 6, rx: 0.72, color: p.patternAccent, alpha: 0.82 },
      { idx: 7, rx: 0.66, color: p.patternAccent, alpha: 0.74 },
      { idx: 10, rx: 0.6, color: p.bodyHighlight, alpha: 0.45 },
    ];
    for (const sp of saddles) {
      const n = this.spine[sp.idx];
      const rad = BODY_RADII[sp.idx] * maxHalfW * sp.rx;
      this.bodyGfx
        .circle(n.x, n.y + liftY, rad)
        .fill({ color: sp.color, alpha: sp.alpha });
    }

    // Crisp glossy wet-water specular highlight running along upper back
    for (let i = 1; i <= 9; i++) {
      const n = this.spine[i];
      const r = BODY_RADII[i] * maxHalfW * 0.32;
      this.bodyGfx
        .circle(n.x - 1.5 * s, n.y + liftY - 1.5 * s, r)
        .fill({ color: 0xffffff, alpha: 0.24 });
    }

    // Delicate cyber-gold scale chevrons
    for (let i = 2; i <= 10; i += 2) {
      const n = this.spine[i];
      const r = BODY_RADII[i] * maxHalfW * 0.48;
      const perp = n.angle + Math.PI / 2;
      const lx = n.x + Math.cos(perp) * r;
      const ly = n.y + liftY + Math.sin(perp) * r;
      const rx = n.x - Math.cos(perp) * r;
      const ry = n.y + liftY - Math.sin(perp) * r;
      const cx = n.x + Math.cos(n.angle) * (r * 0.55);
      const cy = n.y + liftY + Math.sin(n.angle) * (r * 0.55);
      this.bodyGfx
        .moveTo(lx, ly)
        .lineTo(cx, cy)
        .lineTo(rx, ry)
        .stroke({ color: p.finInner, width: 1.15, alpha: 0.65 });
    }

    // Tucked expressive koi eyes + graceful curved whiskers (barbels)
    const eyeNode = this.spine[1];
    const eyeSpread = BODY_RADII[1] * maxHalfW * 0.58;
    const eyePerp = eyeNode.angle + Math.PI / 2;
    for (const side of [-1, 1]) {
      const ex = eyeNode.x + Math.cos(eyePerp) * eyeSpread * side;
      const ey = eyeNode.y + liftY + Math.sin(eyePerp) * eyeSpread * side;
      this.bodyGfx.circle(ex, ey, 2.1 * s).fill({ color: 0x050c16, alpha: 0.94 });
      this.bodyGfx.circle(ex, ey, 1.15 * s).fill({ color: p.eyeColor, alpha: 1 });

      const bx = noseX + Math.cos(head.angle + side * 1.15) * (2.8 * s);
      const by = noseY + Math.sin(head.angle + side * 1.15) * (2.8 * s);
      const bCtrlX = bx + Math.cos(head.angle + side * 0.85) * (5.5 * s);
      const bCtrlY = by + Math.sin(head.angle + side * 0.85) * (5.5 * s);
      const bTipX =
        bx + Math.cos(head.angle + side * (1.35 + Math.sin(this.swimPhase) * 0.25)) * (10.5 * s);
      const bTipY =
        by + Math.sin(head.angle + side * (1.35 + Math.sin(this.swimPhase) * 0.25)) * (10.5 * s);
      this.bodyGfx
        .moveTo(bx, by)
        .quadraticCurveTo(bCtrlX, bCtrlY, bTipX, bTipY)
        .stroke({ color: p.bodyHighlight, width: 1.15, alpha: 0.82 });
    }

    // 4. Translucent Undulating Dorsal Fin Ridge running down the center spine
    this.dorsalGfx.clear();
    const dStart = this.spine[3];
    this.dorsalGfx.moveTo(dStart.x, dStart.y + liftY);
    for (let i = 4; i <= 11; i++) {
      const n = this.spine[i];
      const sway = Math.sin(this.swimPhase - i * 0.7) * (3.6 * s);
      const perp = n.angle + Math.PI / 2;
      this.dorsalGfx.lineTo(
        n.x + Math.cos(perp) * sway,
        n.y + liftY + Math.sin(perp) * sway,
      );
    }
    this.dorsalGfx.stroke({ color: 0xffffff, width: 2.2 * s, alpha: 0.82 });
    this.dorsalGfx.stroke({ color: p.finInner, width: 4.5 * s, alpha: 0.35 });
  }

  public destroy(): void {
    this.root.destroy({ children: true });
  }
}
