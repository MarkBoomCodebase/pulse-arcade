import * as THREE from 'three';
import type { CharacterSlot } from './characters';

export interface LoadedGLBCharacter {
  slot: CharacterSlot;
  scene: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  dispose: () => void;
}

export interface LoadGLBOptions {
  targetHeight?: number;
  yOffset?: number;
}

/**
 * Optional external GLTF/GLB character override adapter (ADR 0003).
 * Dynamically imports Three.js GLTFLoader only when invoked so the core bundle
 * stays lean when using procedural Festival Characters.
 */
export async function loadExternalCharacterGLB(
  url: string,
  slot: CharacterSlot,
  options: LoadGLBOptions = {}
): Promise<LoadedGLBCharacter> {
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  const loader = new GLTFLoader();

  const gltf = await loader.loadAsync(url);
  const root = gltf.scene;

  // Normalize external model scale and foot alignment onto stage riser
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const desiredHeight = options.targetHeight ?? 1.95;
  const maxDim = Math.max(size.y, 0.001);
  const scaleFactor = desiredHeight / maxDim;
  root.scale.multiplyScalar(scaleFactor);

  // Recenter horizontally and place feet cleanly at local yOffset
  box.setFromObject(root);
  box.getCenter(center);
  const defaultY = slot === 'djAether' ? 0.4 : 0.24;
  const yOffset = options.yOffset ?? defaultY;
  root.position.set(-center.x, yOffset - box.min.y, -center.z);

  let mixer: THREE.AnimationMixer | null = null;
  if (gltf.animations && gltf.animations.length > 0) {
    mixer = new THREE.AnimationMixer(root);
    const action = mixer.clipAction(gltf.animations[0]);
    action.play();
  }

  const dispose = () => {
    if (mixer) {
      mixer.stopAllAction();
      mixer.uncacheRoot(root);
    }
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  };

  return {
    slot,
    scene: root,
    mixer,
    dispose,
  };
}
