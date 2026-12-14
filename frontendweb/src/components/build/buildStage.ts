import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// The 3D build view's lighting, set up like the shop's reference build in Blender
// (completedcom1.blend): a key, fill and rim light around the case, a soft light
// inside it, Blender's AgX colour handling, and a dim room reflection for metal and
// glass. Positions are Blender's, turned to three.js axes (x, z, -y).

/** Where the camera starts, as seen from the build's centre (Blender's PC_Camera). */
export const VIEW_DIRECTION = new THREE.Vector3(-0.85, 0.57, 1.08).normalize();

export function createStage(renderer: THREE.WebGLRenderer) {
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  // Dark backdrop: the parts' RGB lighting reads the way it does in a real build.
  scene.background = new THREE.Color(0x111827);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  scene.environmentIntensity = 0.35;
  room.dispose();

  const lights: [x: number, y: number, z: number, intensity: number][] = [
    [-0.9, 1.3, 1.1, 2.6], // key: front-left, above (glass side)
    [0.9, 0.5, 0.9, 0.9], // fill: front-right
    [0.3, 1.0, -1.0, 1.5], // rim: behind
  ];
  for (const [x, y, z, intensity] of lights) {
    const light = new THREE.DirectionalLight(0xffffff, intensity);
    light.position.set(x, y, z);
    scene.add(light);
  }
  // Inside the case, so the parts behind the glass aren't left in the dark.
  const inside = new THREE.PointLight(0xffffff, 0.15, 0.6, 1);
  inside.position.set(-0.07, 0.38, 0.05);
  scene.add(inside);

  return { scene, dispose: () => pmrem.dispose() };
}
