import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type SolarisDeityMood = 'idle' | 'spin' | 'anticipation' | 'blast' | 'eclipse';

const DEITY_GLB_URL = '/assets/solaris-relic/solaris-deity.glb';

interface RiggedBones {
  spine?: THREE.Bone;
  head?: THREE.Bone;
  leftUpperArm?: THREE.Bone;
  rightUpperArm?: THREE.Bone;
  leftForeArm?: THREE.Bone;
  rightForeArm?: THREE.Bone;
  leftLeg?: THREE.Bone;
  rightLeg?: THREE.Bone;
}

/**
 * Real-time Three.js 3D Arena hosting the Magnific-generated Rigged 3D Solaris Sun-God GLB
 * floating over the empty celestial sun-temple sky altar, framed by rotating 3D golden
 * clockwork astrolabe rings, solar ember particles, and lightning strike blasts!
 */
export class SolarisDeityArena {
  private readonly host: HTMLElement;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;

  private deityPivot = new THREE.Group();
  private deityModel: THREE.Object3D | null = null;
  private bones: RiggedBones = {};
  private boneRestRot = new Map<THREE.Bone, THREE.Euler>();

  private outerRing: THREE.Mesh;
  private innerRing: THREE.Mesh;
  private lightningGroup = new THREE.Group();
  private blastLight: THREE.PointLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private emberPoints: THREE.Points;
  private emberVel: Float32Array;

  private mood: SolarisDeityMood = 'idle';
  private isEclipse = false;
  private blastTimer = 0;
  private elapsed = 0;
  private rafId: number | null = null;
  private resizeObs: ResizeObserver | null = null;
  private destroyed = false;

  constructor(host: HTMLElement) {
    this.host = host;
    const rect = host.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width || 420));
    const h = Math.max(140, Math.round(rect.height || 215));

    this.camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 50);
    this.camera.position.set(0, 1.28, 3.15);
    this.camera.lookAt(0, 1.16, 0);

    try {
      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      host.innerHTML = '';
      host.appendChild(renderer.domElement);
      this.renderer = renderer;
    } catch {
      // Headless / no-WebGL fallback safe exit
    }

    // Studio Celestial Lighting (warm 24k gold key + electric cyan rim + deep cosmic fill)
    const hemi = new THREE.HemisphereLight(0xffe7b3, 0x09162e, 1.05);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight(0xffcf6e, 2.3);
    this.keyLight.position.set(2.4, 3.5, 3.2);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x00eaff, 1.8);
    this.rimLight.position.set(-2.8, 2.2, -1.5);
    this.scene.add(this.rimLight);

    this.blastLight = new THREE.PointLight(0xffb830, 0, 8);
    this.blastLight.position.set(0, 1.4, 1.3);
    this.scene.add(this.blastLight);

    // Rotating 3D Golden Clockwork Astrolabe Halo behind Solaris!
    const ringMatGold = new THREE.MeshStandardMaterial({
      color: 0xffc64b,
      emissive: 0x6b3a00,
      emissiveIntensity: 0.45,
      metalness: 0.9,
      roughness: 0.22,
    });
    const ringMatCyan = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00a8cc,
      emissiveIntensity: 0.85,
      metalness: 0.5,
      roughness: 0.2,
    });

    this.outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.032, 14, 72), ringMatGold);
    this.outerRing.position.set(0, 1.15, -0.55);
    this.scene.add(this.outerRing);

    this.innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.02, 12, 56), ringMatCyan);
    this.innerRing.position.set(0, 1.15, -0.45);
    this.scene.add(this.innerRing);

    this.scene.add(this.deityPivot);
    this.scene.add(this.lightningGroup);

    // Floating Golden Solar Starlight Embers
    const count = 65;
    const pos = new Float32Array(count * 3);
    this.emberVel = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 4.4;
      pos[i * 3 + 1] = Math.random() * 2.6;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 2.2;
      this.emberVel[i] = 0.25 + Math.random() * 0.55;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const ptMat = new THREE.PointsMaterial({
      color: 0xffd770,
      size: 0.055,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.emberPoints = new THREE.Points(geo, ptMat);
    this.scene.add(this.emberPoints);

    this.loadRiggedDeity();

    this.resizeObs = new ResizeObserver(() => {
      if (this.destroyed || !this.renderer) return;
      const r = this.host.getBoundingClientRect();
      const nw = Math.max(240, Math.round(r.width));
      const nh = Math.max(140, Math.round(r.height));
      this.camera.aspect = nw / nh;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(nw, nh);
    });
    this.resizeObs.observe(host);

    let last = performance.now();
    const loop = (now: number) => {
      if (this.destroyed) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.tick(dt);
      this.rafId = window.requestAnimationFrame(loop);
    };
    this.rafId = window.requestAnimationFrame(loop);
  }

  private loadRiggedDeity(): void {
    const loader = new GLTFLoader();
    loader.load(
      DEITY_GLB_URL,
      (gltf) => {
        if (this.destroyed) return;
        const root = gltf.scene;

        // Normalize bounding box cleanly so Solaris stands heroically centered
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const targetHeight = 2.15;
        const scale = targetHeight / Math.max(0.01, size.y);
        root.scale.setScalar(scale);
        // Tripo rigged GLBs face +X by default; rotate -90 deg around Y to face straight toward +Z camera!
        root.rotation.y = -Math.PI / 2;
        root.position.set(0, -box.min.y * scale, 0);

        // Locate Tripo-rigged humanoid bones for live 60fps skeletal articulation!
        root.traverse((obj) => {
          if ((obj as THREE.Bone).isBone) {
            const b = obj as THREE.Bone;
            const n = b.name.toLowerCase();
            this.boneRestRot.set(b, b.rotation.clone());

            if (!this.bones.head && n.includes('head')) this.bones.head = b;
            else if (!this.bones.spine && (n.includes('spine2') || n.includes('chest') || n.includes('spine'))) {
              this.bones.spine = b;
            } else if (!this.bones.leftUpperArm && (n.includes('leftarm') || n.includes('l_upperarm') || (n.includes('left') && n.includes('arm') && !n.includes('fore')))) {
              this.bones.leftUpperArm = b;
            } else if (!this.bones.rightUpperArm && (n.includes('rightarm') || n.includes('r_upperarm') || (n.includes('right') && n.includes('arm') && !n.includes('fore')))) {
              this.bones.rightUpperArm = b;
            } else if (!this.bones.leftForeArm && n.includes('left') && n.includes('fore')) {
              this.bones.leftForeArm = b;
            } else if (!this.bones.rightForeArm && n.includes('right') && n.includes('fore')) {
              this.bones.rightForeArm = b;
            } else if (!this.bones.leftLeg && n.includes('left') && (n.includes('upleg') || n.includes('thigh'))) {
              this.bones.leftLeg = b;
            } else if (!this.bones.rightLeg && n.includes('right') && (n.includes('upleg') || n.includes('thigh'))) {
              this.bones.rightLeg = b;
            }
          }
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.frustumCulled = false;
          }
        });

        this.deityModel = root;
        this.deityPivot.add(root);
      },
      undefined,
      () => {
        // Fallback radiant golden solar emblem if GLB network fetch fails
        const orb = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.65, 1),
          new THREE.MeshStandardMaterial({
            color: 0xffc64b,
            emissive: 0x995200,
            metalness: 0.9,
            roughness: 0.2,
          }),
        );
        orb.position.set(0, 1.15, 0);
        this.deityPivot.add(orb);
      },
    );
  }

  public setMood(mood: SolarisDeityMood, isEclipse = this.isEclipse): void {
    this.mood = mood;
    this.isEclipse = isEclipse;
    if (mood === 'blast') {
      this.triggerSolarBlast();
    }
  }

  public triggerSolarBlast(): void {
    this.blastTimer = 1.05;
    this.spawnLightningBolt();
  }

  private spawnLightningBolt(): void {
    // Clear previous bolts
    while (this.lightningGroup.children.length > 0) {
      const child = this.lightningGroup.children[0] as THREE.Line;
      child.geometry.dispose();
      (child.material as THREE.Material).dispose();
      this.lightningGroup.remove(child);
    }

    for (let b = 0; b < 3; b++) {
      const pts: THREE.Vector3[] = [];
      const startX = (b - 1) * 0.55;
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        pts.push(
          new THREE.Vector3(
            startX + (Math.random() - 0.5) * 0.36 * Math.sin(t * Math.PI),
            1.45 - t * 2.1,
            0.4 + (Math.random() - 0.5) * 0.2,
          ),
        );
      }
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: b === 1 ? 0xffffff : b === 0 ? 0xffd25a : 0x00f0ff,
        transparent: true,
        opacity: 0.95,
      });
      this.lightningGroup.add(new THREE.Line(geo, mat));
    }
  }

  private tick(dt: number): void {
    this.elapsed += dt;
    const t = this.elapsed;

    // 1. Astrolabe Clockwork Halo Rings
    const ringBoost =
      this.blastTimer > 0
        ? 4.2
        : this.mood === 'anticipation'
          ? 3.1
          : this.isEclipse
            ? 1.9
            : 0.85;
    this.outerRing.rotation.z += dt * 0.45 * ringBoost;
    this.outerRing.rotation.x = Math.sin(t * 0.8) * 0.16;
    this.innerRing.rotation.z -= dt * 0.85 * ringBoost;
    this.innerRing.rotation.y = Math.cos(t * 1.1) * 0.22;

    // 2. Living Levitating Solaris Sun-God Articulation!
    const hoverAmp = this.mood === 'anticipation' ? 0.08 : 0.055;
    const blastRise = this.blastTimer > 0 ? Math.sin(this.blastTimer * Math.PI) * 0.2 : 0;
    this.deityPivot.position.y = Math.sin(t * 2.2) * hoverAmp + blastRise;
    this.deityPivot.rotation.y =
      Math.sin(t * 0.9) * (this.mood === 'anticipation' ? 0.24 : 0.14);

    // Skeletal bone pose modulation (graceful heroic idle, raised arms on anticipation/blast!)
    const applyBoneOffset = (
      bone: THREE.Bone | undefined,
      dx: number,
      dy: number,
      dz: number,
    ) => {
      if (!bone) return;
      const rest = this.boneRestRot.get(bone);
      if (!rest) return;
      bone.rotation.set(rest.x + dx, rest.y + dy, rest.z + dz);
    };

    const isCharging = this.mood === 'anticipation' || this.blastTimer > 0;
    const armLift = isCharging
      ? 0.55 + Math.sin(t * 10) * 0.12
      : 0.22 + Math.sin(t * 2.2) * 0.06;

    applyBoneOffset(this.bones.spine, Math.sin(t * 2.2) * 0.04, 0, 0);
    applyBoneOffset(this.bones.head, Math.sin(t * 1.6) * 0.05, Math.sin(t * 0.9) * 0.08, 0);
    // Bring T-pose arms down slightly into heroic floating stance, or raise them high on Solar Blast!
    applyBoneOffset(this.bones.leftUpperArm, 0, 0, isCharging ? 0.28 + armLift * 0.3 : -0.42 + Math.sin(t * 2.2) * 0.05);
    applyBoneOffset(this.bones.rightUpperArm, 0, 0, isCharging ? -(0.28 + armLift * 0.3) : 0.42 - Math.sin(t * 2.2) * 0.05);
    applyBoneOffset(this.bones.leftForeArm, 0, 0, isCharging ? 0.35 : -0.18);
    applyBoneOffset(this.bones.rightForeArm, 0, 0, isCharging ? -0.35 : 0.18);

    // 3. Solar Blast Flash & Lightning Decay
    if (this.blastTimer > 0) {
      this.blastTimer = Math.max(0, this.blastTimer - dt);
      this.blastLight.intensity = this.blastTimer * 9.5;
      this.lightningGroup.visible = this.blastTimer > 0.35;
      if (this.lightningGroup.visible && Math.random() < 0.35) {
        this.spawnLightningBolt();
      }
    } else {
      this.blastLight.intensity = this.isEclipse ? 1.8 + Math.sin(t * 5) * 0.5 : 0.5;
      this.lightningGroup.visible = false;
    }

    // 4. Rising Golden Starlight Embers
    const attr = this.emberPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const speedScale = this.isEclipse || isCharging ? 2.4 : 1.0;
    for (let i = 0; i < this.emberVel.length; i++) {
      arr[i * 3 + 1] += this.emberVel[i] * dt * speedScale;
      if (arr[i * 3 + 1] > 2.65) {
        arr[i * 3 + 1] = -0.1;
        arr[i * 3] = (Math.random() - 0.5) * 4.4;
      }
    }
    attr.needsUpdate = true;

    this.renderer?.render(this.scene, this.camera);
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    this.resizeObs?.disconnect();
    this.deityModel?.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material?.dispose();
      }
    });
    this.outerRing.geometry.dispose();
    (this.outerRing.material as THREE.Material).dispose();
    this.innerRing.geometry.dispose();
    (this.innerRing.material as THREE.Material).dispose();
    this.emberPoints.geometry.dispose();
    (this.emberPoints.material as THREE.Material).dispose();
    this.renderer?.dispose();
    this.renderer = null;
  }
}
