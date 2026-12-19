import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { BuildModelPart, BuildModels } from '../../services/build/buildModelService';
import type { StepId } from '../../types/build';

// Puts the picked parts' 3D models together into one PC (used by Build3DViewer).
// Each part's .glb is placed on a Mount_* point of the case or motherboard model
// (added by Backend-web scripts/models/to_web_glb.py):
//   case        Mount_Motherboard, Mount_PSU, Mount_Radiator
//   motherboard Mount_CPU, Mount_Cooler, Mount_Cooler_Screen, Mount_RAM, Mount_RAM_2,
//               Mount_PCIe, Mount_M2
// A part made of pieces (PIECES) has each piece placed on its own mount: RAM sticks
// in their own slots; a liquid cooler's pump on the CPU, its screen on the pump and
// its radiator on the case, with tubes drawn between Tube_Pump_n and Tube_Rad_n.
// A model without those pieces is placed whole on the slot's mount.
// Each part takes on its product's own colours and finishes (part.materials, read
// from the product photo), matched to the model's materials by name.

type Host = 'case' | 'board';
const SLOT_MOUNT: Partial<Record<StepId, [Host, string]>> = {
  cpu: ['board', 'Mount_CPU'], ram: ['board', 'Mount_RAM'], gpu: ['board', 'Mount_PCIe'],
  storage: ['board', 'Mount_M2'], cooling: ['board', 'Mount_Cooler'], psu: ['case', 'Mount_PSU'],
};
const PIECES: Partial<Record<StepId, [node: string, host: Host, mount: string][]>> = {
  ram: [['RAM_Stick_1', 'board', 'Mount_RAM'], ['RAM_Stick_2', 'board', 'Mount_RAM_2']],
  cooling: [['Pump', 'board', 'Mount_Cooler'], ['Screen', 'board', 'Mount_Cooler_Screen'], ['Radiator', 'case', 'Mount_Radiator']],
};

/** A node's placement in its own file, wherever that file's scene has been placed. */
function fileMatrix(scene: THREE.Object3D, name: string): THREE.Matrix4 | null {
  scene.updateMatrixWorld(true);
  const node = scene.getObjectByName(name);
  return node ? scene.matrixWorld.clone().invert().multiply(node.matrixWorld) : null;
}

function place(object: THREE.Object3D, matrix: THREE.Matrix4, into: THREE.Object3D) {
  object.matrixAutoUpdate = false;
  object.matrix.copy(matrix);
  into.add(object);
}

/** Moves `node` out of its file and places it at `mount` (keeping where it sat in its file). */
function placeNode(node: THREE.Object3D, mount: THREE.Matrix4, into: THREE.Object3D) {
  const inFile = node.matrixWorld.clone();
  node.removeFromParent();
  node.position.set(0, 0, 0);
  node.quaternion.identity();
  node.scale.set(1, 1, 1);
  const holder = new THREE.Group();
  holder.add(node);
  place(holder, new THREE.Matrix4().multiplyMatrices(mount, inFile), into);
}

/** Recolours a part's model to its product (materials of other names are left as they are). */
function applyLook(scene: THREE.Object3D, look: BuildModelPart['materials']) {
  if (!look) return;
  // A model file is loaded once and cloned per use, sharing its materials: recolour copies.
  const copies = new Map<THREE.Material, THREE.Material>();
  const recolour = (m: THREE.Material) => {
    const wanted = look[m.name];
    if (!wanted || !(m instanceof THREE.MeshStandardMaterial)) return m;
    let copy = copies.get(m);
    if (!copy) {
      const c = m.clone();
      if (wanted.color) c.color.set(wanted.color);
      if (wanted.metalness !== undefined) c.metalness = wanted.metalness;
      if (wanted.roughness !== undefined) c.roughness = wanted.roughness;
      copies.set(m, (copy = c));
    }
    return copy;
  };
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) o.material = Array.isArray(o.material) ? o.material.map(recolour) : recolour(o.material);
  });
}

function seeThroughGlass(scene: THREE.Object3D) {
  scene.traverse((o) => {
    let named: THREE.Object3D | null = o;
    while (named && !/^Glass/i.test(named.name)) named = named.parent;
    if (!named || !(o instanceof THREE.Mesh)) return;
    const mats = (Array.isArray(o.material) ? o.material : [o.material]).map((m: THREE.Material) => {
      const glass = m.clone();
      glass.transparent = true;
      glass.opacity = 0.12;
      glass.depthWrite = false;
      return glass;
    });
    o.material = Array.isArray(o.material) ? mats : mats[0];
  });
}

export function assembleBuild(models: BuildModels, loaded: Map<string, GLTF>): THREE.Group {
  const root = new THREE.Group();
  const bySlot = new Map(models.parts.map((p) => [p.slot, p]));
  const sceneOf = (url?: string) => (url ? loaded.get(url)?.scene.clone(true) : undefined);

  // Case: drawn when picked, otherwise only its mount points are used.
  const casePart = bySlot.get('case');
  const caseScene = sceneOf(casePart?.url ?? models.layout.case);
  if (caseScene && casePart) applyLook(caseScene, casePart.materials);
  const caseMount = (name: string) => (caseScene && fileMatrix(caseScene, name)) || new THREE.Matrix4();
  if (caseScene && casePart) {
    seeThroughGlass(caseScene);
    root.add(caseScene);
  }

  // Motherboard on the case tray.
  const boardPart = bySlot.get('motherboard');
  const boardScene = sceneOf(boardPart?.url ?? models.layout.motherboard);
  if (boardScene && boardPart) applyLook(boardScene, boardPart.materials);
  const boardAt = caseMount('Mount_Motherboard');
  const boardMount = (name: string) => {
    const local = boardScene && fileMatrix(boardScene, name);
    return local ? new THREE.Matrix4().multiplyMatrices(boardAt, local) : null;
  };
  // A mount the host model lacks falls back to the slot's own mount.
  const mountOf = (host: Host, name: string) =>
    (host === 'case' ? caseScene && fileMatrix(caseScene, name) : boardMount(name)) || null;
  if (boardScene && boardPart) place(boardScene, boardAt, root);

  for (const part of models.parts) {
    const slotMount = SLOT_MOUNT[part.slot];
    const scene = sceneOf(part.url);
    if (!slotMount || !scene) continue;
    applyLook(scene, part.materials);
    const at = mountOf(...slotMount) ?? (slotMount[0] === 'board' ? boardAt.clone() : new THREE.Matrix4());
    scene.updateMatrixWorld(true);
    const pieces = (PIECES[part.slot] ?? []).flatMap(([node, host, mount]) => {
      const found = scene.getObjectByName(node);
      return found ? [{ found, at: mountOf(host, mount) ?? at }] : [];
    });
    for (const piece of pieces) placeNode(piece.found, piece.at, root);
    // What's left (the whole model, when it has no pieces) goes on the slot's mount.
    place(scene, at, root);
    if (part.slot === 'cooling') addTubes(root, scene);
  }
  return root;
}

/** Liquid-cooler tubes from the pump fittings to the radiator barbs (after both are placed). */
function addTubes(root: THREE.Group, cooler: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const material = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.5 });
  for (const i of [1, 2]) {
    const a = cooler.getObjectByName(`Tube_Pump_${i}`) ?? root.getObjectByName(`Tube_Pump_${i}`);
    const b = cooler.getObjectByName(`Tube_Rad_${i}`) ?? root.getObjectByName(`Tube_Rad_${i}`);
    if (!a || !b) continue;
    const start = a.getWorldPosition(new THREE.Vector3());
    const end = b.getWorldPosition(new THREE.Vector3());
    // Bow the tube out toward the glass side so it doesn't cut through the board.
    const bow = new THREE.Vector3(-0.04, 0, 0);
    const curve = new THREE.CatmullRomCurve3([
      start,
      start.clone().lerp(end, 0.33).add(bow),
      start.clone().lerp(end, 0.66).add(bow),
      end,
    ]);
    root.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.0055, 12, false), material));
  }
}
