import { Group, Mesh, MeshStandardMaterial, Vector3, type Object3D } from 'three';
import type { RocketId } from '../triple-rocket/math';

/**
 * One draw for each hinged assembly. useLoader owns the fleet, including
 * its geometry and texture atlases. Only transforms and radiance are local.
 */
export function makeShip(id: RocketId, fleet: Object3D) {
  const body = new Group();
  const pad = new Group();
  const ship = fleet.getObjectByName(id)!.clone();
  const platform = fleet.getObjectByName('LaunchPad')!.clone();
  const hull = ship.getObjectByName(id + 'Hull') as Mesh;
  const material = (hull.material as MeshStandardMaterial).clone();
  // Refract a moving caustic band across the actual faceted surfaces.
  // Local positions keep the sweep locked to each ship as the camera moves.
  const light = new Vector3();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCaustic = { value: light };
    shader.vertexShader =
      'varying vec3 vHull;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHull=position;');
    shader.fragmentShader =
      'varying vec3 vHull;\n uniform vec3 uCaustic;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
      float k=dot(vHull,vec3(.47,1.,.22))+.035*normal.x;
      float band=abs(k-uCaustic.x);
      float sheen=.63*exp(-band*35.)+.30*exp(-abs(band-.057)*89.);
      float rim=1.-abs(dot(normal,normalize(vViewPosition)));
      vec3 ice=vec3(.68,.92,1.);
      totalEmissiveRadiance+=ice*sheen*(.16+uCaustic.y*rim) + diffuseColor.rgb*sheen*.34;
      totalEmissiveRadiance+=uCaustic.z*(ice*.42+diffuseColor.rgb*1.23)*exp(-abs(k)*4.);
      `,
      );
  };
  ship.traverse((object) => {
    if (object instanceof Mesh) object.material = material;
  });
  body.add(ship);
  pad.add(platform);

  const port = ship.getObjectByName(id + 'Port')!;
  const starboard = ship.getObjectByName(id + 'Starboard')!;
  const crests = ship.getObjectByName(id + 'Crests');
  const outer = ship.getObjectByName('VortexRing0');
  const inner = ship.getObjectByName('VortexRing1');
  const phase = id === 'purple' ? 0 : id === 'red' ? 2 : 4;

  function update(time: number, form: number, hit: number, flight: number) {
    const charge = (form - 1) / 2;
    const unfold = charge + (1 - charge) * flight;
    const wave = Math.sin(time * 2 + phase);
    const pulse = 0.5 + 0.5 * Math.sin(time * 3.2 + phase);
    material.emissiveIntensity = 0.91 + unfold * 0.84 + hit * 1.9 + 0.32 * pulse;

    // Release from the shoulder, then fan the cut crystal feathers apart.
    light.set(((time * 0.41 + phase * 0.2) % 1) * 2.0 - 0.98, 0.83 + unfold * 0.64, hit);
    if (crests) {
      // Release the hinge at form two; sweep backwards on the ascent.
      const release = Math.min(1, charge * 2) * (1 - flight);
      crests.visible = release > 0.04;
      crests.scale.setScalar(0.54 + 0.48 * charge);
      crests.rotation.x = -1.25 * (1 - release) - 0.24 * (1 - charge) + 0.048 * wave;
      crests.scale.x *= 0.38 + 0.62 * release;
    }
    const fan = -0.046 + 0.096 * unfold + wave * 0.016 + hit * 0.1;
    const sweep = 0.17 - unfold * 0.19 + wave * 0.035;
    port.rotation.set(sweep, 0.3 * (1 - unfold), -fan);
    starboard.rotation.set(sweep, -0.3 * (1 - unfold), fan);
    const width = 0.95 + 0.06 * unfold;
    port.scale.x = -width;
    starboard.scale.x = width;
    platform.rotation.y = time * 0.1 + phase;

    if (outer && inner) {
      const precession = time * 1.27 + hit * 0.65;
      const lift = 0.091 + unfold * 0.052;
      const tilt = 0.078 + unfold * 0.1 + wave * 0.05;
      outer.rotation.set(tilt, precession, 0.23 + wave * 0.085, 'ZXY');
      inner.rotation.set(tilt, -precession, -0.23 + wave * 0.085, 'ZXY');
      outer.position.y = -0.03 + lift + wave * 0.018;
      inner.position.y = -0.03 - lift - wave * 0.018;
      const scale = 0.956 + 0.044 * unfold + 0.06 * hit;
      outer.scale.setScalar(scale);
      inner.scale.setScalar(scale);
    }
  }
  update(0, 1, 0, 0);
  return { body, pad, update, dispose: () => material.dispose() };
}
