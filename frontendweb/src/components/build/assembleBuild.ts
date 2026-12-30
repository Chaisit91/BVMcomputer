import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { BuildModelPart, BuildModels } from '../../services/build/buildModelService';
import type { StepId } from '../../types/build';

// Puts the picked parts' 3D models together into one PC (used by Build3DViewer).
// Each part's .glb is placed on a Mount_* point of the case or motherboard model
// (added by Backend-web scripts/models/to_web_glb.py):
//   case        Mount_Motherboard, Mount_PSU, Mount_Radiator; newer cases (gen_case.py)
//               also Fit_PSU and Fit_Radiator / Fit_RadiatorEdge, where the part is
//               placed by its measured size (fitTo) so it sits centred and touching
//               the wall whatever its size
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

/** The box around `node`'s meshes in its file's own frame (hose fittings left out: they stick out one side). */
function fileBox(scene: THREE.Object3D, node: THREE.Object3D): THREE.Box3 {
  scene.updateMatrixWorld(true);
  const toFile = scene.matrixWorld.clone().invert();
  const box = new THREE.Box3();
  node.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || /Barb|Cable/i.test(o.name)) return;
    o.geometry.computeBoundingBox();
    box.union(o.geometry.boundingBox!.clone().applyMatrix4(toFile.clone().multiply(o.matrixWorld)));
  });
  return box;
}

/**
 * Where a part goes on a Fit_* point, by its size: its file's (x, y, z) `anchor` lands on the
 * point. File axes here are the glTF ones (Blender's x, z, -y).
 */
function fitTo(point: THREE.Matrix4, anchor: THREE.Vector3): THREE.Matrix4 {
  return point.clone().multiply(new THREE.Matrix4().makeTranslation(-anchor.x, -anchor.y, -anchor.z));
}

const WITHIN = 0.002; // a radiator this close to the case's outside still counts as inside
const FOOT_ROOM = 0.02; // feet and floor, below where an upright radiator can start

/** `box` (in a part's file) as it lies in the case once placed by `at`. */
const placedBox = (box: THREE.Box3, at: THREE.Matrix4) => box.clone().applyMatrix4(at);
const inside = (box: THREE.Box3, room: THREE.Box3) => room.clone().expandByScalar(WITHIN).containsBox(box);

/**
 * The radiator's place in the case: centred on Fit_Radiator, or its long edge on Fit_RadiatorEdge.
 * One too long for that place (a 360 under the roof of a short case) stands upright behind the front
 * instead, where such cases take it, in place of the case's own front fans; if the case is too low
 * for that, it slides along the roof. 'too-big' when it fits nowhere. Null: the case has no Fit_* point.
 */
function fitRadiator(caseScene: THREE.Object3D, cooler: THREE.Object3D, radiator: THREE.Object3D): THREE.Matrix4 | 'too-big' | null {
  const centred = fileMatrix(caseScene, 'Fit_Radiator');
  const point = centred ?? fileMatrix(caseScene, 'Fit_RadiatorEdge');
  if (!point) return null;
  const box = fileBox(cooler, radiator);
  // Blender: length X, fans on -Y and the outer face on +Y, width Z.
  const middle = new THREE.Vector3((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, box.min.z);
  const usual = fitTo(point, new THREE.Vector3(middle.x, centred ? middle.y : box.max.y, middle.z));
  const room = fileBox(caseScene, caseScene);
  const roof = placedBox(box, usual);
  if (inside(roof, room)) return usual;

  // The case faces glTF +Z. Upright: hoses at the bottom, outer face to the front.
  const length = box.max.x - box.min.x;
  const ceiling = new THREE.Vector3().setFromMatrixPosition(point).y;
  const floor = room.min.y + FOOT_ROOM;
  const fans: { fan: THREE.Object3D; at: THREE.Box3 }[] = [];
  caseScene.traverse((o) => {
    if (!/^Fan_\d+$/.test(o.name)) return;
    const at = fileBox(caseScene, o);
    const size = at.getSize(new THREE.Vector3());
    if (size.z < size.x / 2 && size.z < size.y / 2 && at.min.z > room.min.z + (room.max.z - room.min.z) * 0.6) fans.push({ fan: o, at });
  });
  if (ceiling - floor >= length) {
    // Without front fans to replace, right behind the front wall: as far from the roof place's middle as the rear wall is.
    const front = fans.length ? Math.max(...fans.map((f) => f.at.max.z)) : Math.min(roof.min.z + roof.max.z - room.min.z, room.max.z - 0.03);
    const upright = new THREE.Matrix4()
      .makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, -1))
      .setPosition((roof.min.x + roof.max.x) / 2, (ceiling + floor) / 2, front);
    const at = fitTo(upright, middle);
    if (inside(placedBox(box, at), room)) {
      for (const { fan } of fans) fan.visible = false;
      return at;
    }
  }

  const slide = (room.min.z + room.max.z - roof.min.z - roof.max.z) / 2;
  const slid = new THREE.Matrix4().makeTranslation(0, 0, slide).multiply(usual);
  return inside(placedBox(box, slid), room) ? slid : 'too-big';
}

/** The PSU's place: its AC face on the rear wall, centred, resting on its fan side. */
function fitPsu(caseScene: THREE.Object3D, psu: THREE.Object3D): THREE.Matrix4 | null {
  const point = fileMatrix(caseScene, 'Fit_PSU');
  if (!point) return null;
  const box = fileBox(psu, psu);
  // Blender: AC face on -Y (glTF +Z), fan on top. A slimmer SFX unit rests on the same floor.
  return fitTo(point, new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y - PSU_HEIGHT, box.max.z - 0.0015));
}
const PSU_HEIGHT = 0.089;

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
    const at = (part.slot === 'psu' && caseScene && fitPsu(caseScene, scene))
      || (mountOf(...slotMount) ?? (slotMount[0] === 'board' ? boardAt.clone() : new THREE.Matrix4()));
    scene.updateMatrixWorld(true);
    const pieces = (PIECES[part.slot] ?? []).flatMap(([node, host, mount]) => {
      const found = scene.getObjectByName(node);
      if (!found) return [];
      const fitted = node === 'Radiator' && caseScene ? fitRadiator(caseScene, scene, found) : null;
      if (fitted === 'too-big') {
        // Drawn, it would stick out through the case; Build3DViewer says why it is missing.
        found.removeFromParent();
        root.userData.radiatorTooBig = true;
        return [];
      }
      return [{ found, at: fitted ?? mountOf(host, mount) ?? at }];
    });
    for (const piece of pieces) placeNode(piece.found, piece.at, root);
    // What's left (the whole model, when it has no pieces) goes on the slot's mount.
    place(scene, at, root);
    if (part.slot === 'cooling' && !root.userData.radiatorTooBig) addTubes(root, scene, boardAt);
  }
  return root;
}

/** Liquid-cooler tubes from the pump fittings to the radiator barbs (after both are placed). */
function addTubes(root: THREE.Group, cooler: THREE.Object3D, boardAt: THREE.Matrix4) {
  root.updateMatrixWorld(true);
  // Sleeved black, or white on a white cooler (the colour of its radiator's shell).
  let light = false;
  root.getObjectByName('Radiator')?.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    for (const m of (Array.isArray(o.material) ? o.material : [o.material]) as THREE.Material[]) {
      if (m.name === 'AIO_Black' && m instanceof THREE.MeshStandardMaterial) light = m.color.getHSL({ h: 0, s: 0, l: 0 }).l > 0.4;
    }
  });
  const material = new THREE.MeshStandardMaterial({ color: light ? 0xe5e7eb : 0x1b1c1f, roughness: 0.6 });
  // Away from the board, whichever way the case holds it (its parts face Blender's -Y, glTF +Z).
  const outward = new THREE.Vector3(0, 0, 1).transformDirection(boardAt);
  for (const i of [1, 2]) {
    const a = cooler.getObjectByName(`Tube_Pump_${i}`) ?? root.getObjectByName(`Tube_Pump_${i}`);
    const b = cooler.getObjectByName(`Tube_Rad_${i}`) ?? root.getObjectByName(`Tube_Rad_${i}`);
    if (!a || !b) continue;
    const start = a.getWorldPosition(new THREE.Vector3());
    const end = b.getWorldPosition(new THREE.Vector3());
    // Bow the tube out toward the glass side so it doesn't cut through the board.
    const bow = outward.clone().multiplyScalar(0.045);
    const curve = new THREE.CatmullRomCurve3([
      start,
      start.clone().lerp(end, 0.33).add(bow),
      start.clone().lerp(end, 0.66).add(bow),
      end,
    ]);
    root.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.0055, 12, false), material));
  }
}
