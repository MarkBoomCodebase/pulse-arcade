import { Component, Suspense, useLayoutEffect, useRef, type ReactNode } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ROCKET_IDS } from '../triple-rocket/math';
import { makeShip } from './ships';
import { NovaReels } from './reels';
import { makeWheel } from './eclipse';
import { exhaust, makeShower, makeSparks } from './particles';
import { makeIgnition } from './ignition';
import { makeSky } from './sky';
import { art, initialGrid, now, smooth, type Director } from './director';

type Props = { dir: Director; onReady: () => void; onError: () => void };
const mix = T.MathUtils.lerp;
// Start independent downloads together as soon as this lazy route is requested.
const fleetURL = '/assets/nova-ascent/ships/fleet.glb';
const surfaceURLs = ['atlas', 'grand', 'sky', 'deck'].map(art);
useLoader.preload(GLTFLoader, fleetURL);
useLoader.preload(T.TextureLoader, surfaceURLs);

function assemble(
  dir: Director,
  scene: T.Scene,
  renderer: T.WebGLRenderer,
  fleet: T.Group,
  maps: T.Texture[],
) {
  const [atlas, grand, background, deck] = maps;
  for (const m of maps) m.colorSpace = T.SRGBColorSpace;
  const env = new RoomEnvironment();
  const generator = new T.PMREMGenerator(renderer);
  const light = generator.fromScene(env, 0.035);
  generator.dispose();
  env.dispose();
  scene.environment = light.texture;
  scene.environmentIntensity = 0.86;
  const group = new T.Group();
  const ships = ROCKET_IDS.map((id) => makeShip(id, fleet));
  const hulls = ships.map((s) => s.body);
  const forms = dir.levels.slice();
  const pressure = dir.thrust.slice();
  const engines = ships.map(({ body, pad }, i) => {
    const plume = exhaust(i);
    body.add(plume.mesh);
    group.add(body, pad);
    return plume;
  });
  const board = new NovaReels(initialGrid, atlas, grand);
  const sky = makeSky(background);
  const wheel = makeWheel(deck, grand);
  const ignition = makeIgnition(deck);
  const sparks = makeSparks(),
    rain = makeShower(grand);
  group.add(sky.mesh, ignition.mesh, board.group, wheel.group, sparks.mesh, rain.mesh);
  scene.add(group);
  dir.reels = board;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let average = 1 / 60,
    lastChange = now(),
    samples = 0;
  function tick(camera: T.Camera, width: number, height: number, dt: number, setDpr: (dpr: number) => void) {
    const t = now(),
      still = motion.matches,
      time = still ? 0 : t;
    const aspect = width / height,
      full = 10 * aspect,
      cab = Math.min(full, 6.35);
    const baseY = 1.106,
      padSize = Math.min(0.406 * cab, 2.51);
    const { flight, award, wheel: disc } = dir;
    const peak = award === 'grand';
    const finale = !!award;
    const p = !flight ? 0 : Math.min(1, Math.max(0, (t - flight.start) / flight.duration));
    const takeoff = smooth(0.11, 0.45, p),
      cruise = takeoff * (1 - smooth(0.69, 0.98, p));
    const arc = smooth(0.18, 0.54, p) * (1 - smooth(0.63, 0.97, p));
    const orbit = smooth(0.47, 0.68, p),
      horizon = still ? 0 : smooth(0.1, 0.4, p) * (1 - smooth(0.4, 0.62, p));
    const recoil = still ? 0 : Math.exp(-9 * Math.max(0, t - dir.pulse));
    const grand = peak ? (still ? 1 : smooth(0, 0.53, t - dir.awardStart)) : 0;
    const transit = flight !== undefined;
    const inBonus = dir.active.length > 0 && !transit;
    const drift = still ? 0 : 0.13 * Math.sin(time * 0.47);
    // Physically travel up the Y axis. Camera tracks the lead ship, then banks
    // and dollies back as the formation passes the surface.
    const climb = 27 * p * p;
    camera.position.set(
      0.55 * arc + 0.024 * recoil * Math.cos(79 * time),
      climb + 0.034 * recoil * Math.sin(62 * time),
      15 - 2.4 * arc + 0.8 * grand,
    );
    camera.rotation.set(-0.037 * arc, 0.042 * arc, 0.15 * arc + 0.006 * recoil * Math.sin(55 * time), 'YXZ');
    const u = sky.u;
    u.time.value = time;
    u.aspect.value = aspect;
    u.rise.value = horizon;
    u.phase.value = still || !transit ? 0 : 1.6 - 2.5 * p;
    u.glance.value = arc + drift;
    u.night.value = disc ? 0.94 : finale ? 0.91 : transit ? orbit : inBonus ? 0.73 : 0;
    u.solar.value = disc ? 0.63 : peak ? 1 : transit ? smooth(0.33, 0.68, p) : inBonus ? 0.45 : 0;
    u.eclipse.value.set(arc * 0.1, disc ? 0.065 : peak ? 0.329 : transit ? 0.28 : 0.23);
    u.impact.value = still ? 3 : (t - dir.pulse) * 1.6;
    board.update(t);
    ignition.mesh.visible = !transit && !finale && !disc;
    ignition.update(time, dt, cab, dir.spinning, dir.pressed, still);
    board.group.visible = !transit && !disc && (!finale || peak);
    board.group.scale.set(cab * 0.189 * (peak ? 0.8 : 1), peak ? 0.68 : 1.045, 1);
    board.group.position.set(0, peak ? -2.88 : -0.97, 0);
    const wheelRoot = wheel.group;
    wheelRoot.visible = !!disc;
    if (disc) {
      const entry = still ? 1 : smooth(0, 0.53, t - disc.start);
      const size = Math.min(cab * 0.445, 3.23);
      wheelRoot.position.set(0, 0.28, 0);
      wheelRoot.scale.setScalar(size * (0.76 + 0.24 * entry));
      wheelRoot.rotation.x = -0.57 * (1 - entry);
      wheel.update(time, disc.angle, still ? 0 : Math.exp(-24 * (t - disc.tick)), disc.won);
    }
    for (let i = 0; i < 3; i++) {
      const { body, pad } = ships[i],
        id = ROCKET_IDS[i];
      const off = i - 1,
        active = dir.active.includes(id);
      const selected = flight?.ids.indexOf(id) ?? -1;
      const passed = t - dir.hit[i];
      const hit = still ? 0 : Math.exp(-5.5 * passed);
      forms[i] = still ? dir.levels[i] : mix(forms[i], dir.levels[i], 1 - Math.exp(-5 * dt));
      const form = forms[i];
      // The engine spools up before the mass of the ship responds. Keep the
      // displacement attached to this dock, never to the camera or the HUD.
      pressure[i] = still ? dir.thrust[i] : mix(pressure[i], dir.thrust[i], 1 - Math.exp(-7 * dt));
      const thrust = pressure[i];
      const hot = smooth(0.39, 1, thrust);
      const phase = time * 6.4 + i * 2.2;
      const surge = still ? 0 : hot * Math.pow(0.5 + 0.5 * Math.sin(phase), 4);
      const shudder = still ? 0 : hot * (Math.sin(phase * 6.3) + 0.55 * Math.sin(phase * 8.91));
      const bounce = hit * Math.sin(20 * passed);
      // Reserve space between the jackpot header and the pad for the full jet.
      const h = Math.min((i === 1 ? 0.451 : 0.4) * cab, i === 1 ? 1.91 : 1.81) * (0.98 + 0.01 * (form - 1));
      const maneuver = transit && selected >= 0;
      const rel =
        selected < 0 ? 0 : flight!.ids.length === 3 ? off : (selected - (flight!.ids.length - 1) / 2) * 1.42;
      const lead = flight?.ids.length === 3 ? i === 1 : selected === 0;
      const lateral = Math.min(full * (0.306 - 0.044 * arc), 3.8);
      const shipSize = lead ? Math.min(full * 0.467, 4.48) : Math.min(full * 0.296, 2.62);
      const dockX = off * cab * 0.318;
      const hover = still ? 0 : Math.sin(time * 1.85 + i * 1.8) * 0.021;
      const gap = Math.min(
        0.655,
        0.166 + 0.44 * thrust + 0.036 * surge + 0.009 * shudder + hover + 0.078 * bounce,
      );
      const dockY = baseY + h * 0.5 + gap;
      let x = dockX,
        y = dockY,
        z = 0,
        scale = h;
      let pitch = 0.035 * Math.cos(time + i),
        yaw = off * -0.09 + Math.sin(time * 0.85 + i) * 0.1,
        roll = off * -0.024 + Math.sin(time * 1.32 + i) * 0.015 + 0.008 * shudder * (1 - takeoff);
      if (maneuver) {
        x = mix(dockX, rel * lateral, takeoff) + Math.min(0.36, full * 0.018) * Math.sin(p * 6.28) * cruise;
        y =
          climb +
          mix(dockY, 0.74 - Math.abs(rel) * 0.78, takeoff) +
          0.55 * Math.sin(p * 7) * arc +
          1.02 * smooth(0.72, 1, p);
        z = (lead ? 1 : -0.9) * cruise - 5 * smooth(0.76, 1, p);
        scale = mix(h, shipSize, takeoff) * (1 - 0.83 * smooth(0.71, 0.996, p));
        yaw += 0.47 * Math.sin(p * 6.1) * takeoff;
        pitch += 0.61 * arc;
        roll += -0.6 * arc - 0.34 * rel * smooth(0.63, 1, p);
      } else if (finale) {
        x = off * cab * 0.285;
        y = (peak ? 2.84 : 2.66) - Math.abs(off) * 0.32;
        z = 0.1;
        roll = -off * 0.46;
        scale = cab * (i === 1 ? 0.347 : 0.286) * (0.94 + 0.06 * grand);
        pitch = 0.18;
      } else if (transit) {
        y -= 3.2 * smooth(0.07, 0.24, p);
      } else if (inBonus && !active) {
        scale *= 0.82;
        y -= 0.09 * h;
        z = -0.3;
      }
      body.visible = !disc && (maneuver || !transit || p < 0.29);
      body.position.set(x, y, z);
      body.rotation.set(pitch, yaw, roll, 'ZXY');
      body.scale.setScalar(scale * (1 + bounce * 0.037));
      // Give the opened wing tips breathing room on narrow screens.
      const span = T.MathUtils.clamp(cab / 5.28 - 1, -0.1 * thrust, 0.16);
      if (!finale) body.scale.x *= 1 + (1 - takeoff) * span;
      pad.position.set(dockX, baseY - 3.2 * smooth(0.07, 0.24, p), 0);
      pad.rotation.x = 0.234;
      pad.scale.setScalar(padSize);
      pad.visible = !disc && !finale && p < 0.274;
      ships[i].update(time, form, hit, maneuver ? takeoff : grand, thrust, surge);
      const tail = Math.max(0.025, (gap - 0.024 * padSize) / body.scale.y - 0.0185 * bounce);
      engines[i].update(time, maneuver ? takeoff : finale ? 0.48 : 0, hit, thrust, surge, tail);
    }
    sparks.mesh.position.y = climb;
    sparks.update(
      t,
      dir,
      cab,
      full,
      height * renderer.getPixelRatio(),
      hulls,
      pressure,
      baseY + 0.04 * padSize,
      p,
      still,
    );
    rain.update(still ? 100 : t - dir.storm, cab, peak);
    if (dt > 0 && dt < 0.24) average = average * 0.92 + dt * 0.08;
    if (++samples > 85 && t - lastChange > 3 && !transit && !disc && !dir.spinning) {
      const dpr = renderer.getPixelRatio();
      const next =
        average > 0.033
          ? Math.max(0.75, dpr - 0.25)
          : average < 0.019
            ? Math.min(devicePixelRatio, 1.7, dpr + 0.25)
            : dpr;
      if (next !== dpr) setDpr(next);
      lastChange = t;
      samples = 0;
    }
  }
  return {
    tick,
    dispose() {
      if (dir.reels === board) dir.reels = undefined;
      scene.remove(group);
      scene.environment = null;
      light.dispose();
      for (const resource of [sky, ...ships, ...engines, ignition, wheel, rain, sparks]) resource.dispose();
      board.destroy();
    },
  };
}

function Orbit({ dir, onReady }: Props) {
  const { scene, gl } = useThree();
  const group = useLoader(GLTFLoader, fleetURL).scene;
  const maps = useLoader(T.TextureLoader, surfaceURLs);
  const live = useRef<ReturnType<typeof assemble> | null>(null);
  useLayoutEffect(() => {
    const world = assemble(dir, scene, gl, group, maps);
    live.current = world;
    const frame = requestAnimationFrame(onReady);
    return () => {
      cancelAnimationFrame(frame);
      live.current = null;
      world.dispose();
    };
  }, [dir, scene, gl, group, maps, onReady]);
  useFrame(({ camera, size, setDpr }, dt) => live.current?.tick(camera, size.width, size.height, dt, setDpr));
  return null;
}

class SkyBoundary extends Component<{ children: ReactNode; fail: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.fail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
export function World(props: Props) {
  const noGPU = useRef(!window.WebGL2RenderingContext);
  useLayoutEffect(() => {
    if (noGPU.current) props.onError();
  }, [props.onError]);
  return (
    <div aria-hidden className="na-world">
      <SkyBoundary fail={props.onError}>
        {!noGPU.current && (
          <Canvas
            gl={{ alpha: false, antialias: true, powerPreference: 'high-performance' }}
            flat
            dpr={[1, 1.7]}
            camera={{ position: [0, 0, 15], fov: 36.869898, near: 0.1, far: 85 }}
            onCreated={({ gl }) => {
              gl.domElement.addEventListener('webglcontextlost', props.onError, { once: true });
            }}
          >
            <hemisphereLight args={[0xfffcf3, 0x9ec5ff, 1.15]} />
            <directionalLight position={[-5, 7, 4]} intensity={2} color={0xfff1e4} />
            <directionalLight position={[4, 2, -3]} intensity={1.55} color={0x82faff} />
            <Suspense fallback={null}>
              <Orbit {...props} />
            </Suspense>
          </Canvas>
        )}
      </SkyBoundary>
    </div>
  );
}
