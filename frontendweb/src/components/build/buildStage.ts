import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// The 3D build view's lighting, set up like the shop's reference build in Blender
// (completedcom1.blend): a key, fill and rim light around the case, a soft light
// inside it, Blender's AgX colour handling, and a dim room reflection for metal and
// glass. Positions are Blender's, turned to three.js axes (x, z, -y).

/** Where the camera starts, as seen from the build's centre (Blender's PC_Camera). */
export const VIEW_DIRECTION = new THREE.Vector3(-0.85, 0.57, 1.08).normalize();

/**
 * Where to look from for this build: the glass side, or the front for an upright show case
 * whose board faces the front glass.
 */
export function viewDirection(build: THREE.Object3D): THREE.Vector3 {
  build.updateMatrixWorld(true);
  const board = build.getObjectByName('Mount_Motherboard');
  // The board's parts face its own +Z (Blender's -Y).
  const outward = board && new THREE.Vector3(0, 0, 1).transformDirection(board.matrixWorld);
  return outward && outward.z > 0.7 ? new THREE.Vector3(-0.5, 0.42, 1.25).normalize() : VIEW_DIRECTION.clone();
}

/**
 * dark: the in-page view, a dark backdrop so the parts' RGB reads as in a real build.
 * showroom: the full-tab view, transparent (the page draws a white backdrop with the
 * shop logo behind the canvas), with soft shadows for the display stand.
 */
export type StageMode = 'dark' | 'showroom';

export function createStage(renderer: THREE.WebGLRenderer, mode: StageMode = 'dark') {
  // AgX greys strong colours and blacks; against the white showroom that reads as faded,
  // so there the neutral curve (made for product shots) keeps the parts' true colours.
  renderer.toneMapping = mode === 'showroom' ? THREE.NeutralToneMapping : THREE.AgXToneMapping;
  renderer.toneMappingExposure = mode === 'showroom' ? 0.8 : 1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  // Dark backdrop: the parts' RGB lighting reads the way it does in a real build.
  // The showroom leaves it clear for the page's own backdrop.
  scene.background = mode === 'dark' ? new THREE.Color(0x111827) : null;
  if (mode === 'showroom') {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  scene.environmentIntensity = mode === 'dark' ? 0.35 : 0.55;
  room.dispose();

  const lights: [x: number, y: number, z: number, intensity: number][] = [
    [-0.9, 1.3, 1.1, 2.6], // key: front-left, above (glass side)
    [0.9, 0.5, 0.9, 0.9], // fill: front-right
    [0.3, 1.0, -1.0, 1.5], // rim: behind
  ];
  lights.forEach(([x, y, z, intensity], i) => {
    const light = new THREE.DirectionalLight(0xffffff, intensity);
    light.position.set(x, y, z);
    // The key light casts the build's shadow onto the stand (showroom only).
    if (mode === 'showroom' && i === 0) {
      light.castShadow = true;
      light.shadow.mapSize.set(2048, 2048);
      light.shadow.bias = -0.0004;
      light.shadow.radius = 6;
      Object.assign(light.shadow.camera, { left: -0.8, right: 0.8, top: 0.8, bottom: -0.8, near: 0.1, far: 5 });
    }
    scene.add(light);
  });
  if (mode === 'showroom') scene.add(new THREE.HemisphereLight(0xffffff, 0xe5e7eb, 0.6));
  // Inside the case, so the parts behind the glass aren't left in the dark.
  const inside = new THREE.PointLight(0xffffff, 0.15, 0.6, 1);
  inside.position.set(-0.07, 0.38, 0.05);
  scene.add(inside);

  return { scene, dispose: () => pmrem.dispose() };
}

/**
 * A round display stand under the build: a white plinth with a red accent ring (the shop's
 * colour) and a soft shadow of the PC on top. Sized from the build's footprint.
 */
export function addDisplayStand(scene: THREE.Scene, build: THREE.Object3D) {
  build.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      // Glass lets light through, so it shouldn't throw a solid shadow.
      o.castShadow = !mats.some((m) => m.transparent);
    }
  });
  const box = new THREE.Box3().setFromObject(build);
  const center = box.getCenter(new THREE.Vector3());
  const radius = Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) * 0.62;
  const top = box.min.y;
  const height = radius * 0.16;

  const stand = new THREE.Group();
  stand.name = 'Display_Stand';
  const white = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.05 });
  const grey = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.5 });
  const red = new THREE.MeshStandardMaterial({ color: 0xe2001a, emissive: 0xe2001a, emissiveIntensity: 0.35, roughness: 0.4 });

  // base step, red ring, top plate
  const base = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.08, radius * 1.12, height * 0.45, 96), grey);
  base.position.y = top - height + height * 0.225;
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.015, radius * 1.015, height * 0.12, 96), red);
  ring.position.y = top - height * 0.5;
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.02, height * 0.42, 96), white);
  plate.position.y = top - height * 0.21;
  for (const m of [base, ring, plate]) {
    m.receiveShadow = true;
    stand.add(m);
  }
  stand.position.set(center.x, 0, center.z);
  scene.add(stand);
  return stand;
}
