import * as THREE from 'three';
import { groundHeightAt } from './city';
import { createGableGeometry, createLabel } from './geometry';
import { addCollider, rotateLocal, type CityContext } from './types';

function addFrontWindows(
  context: CityContext,
  centerX: number,
  centerZ: number,
  width: number,
  depth: number,
  height: number,
  rotationY: number,
  floors: number,
  columns: number
): void {
  for (let floor = 0; floor < floors; floor += 1) {
    const y = 3.1 + floor * 2.8;
    if (y > height - 1) continue;
    for (let column = 0; column < columns; column += 1) {
      if (floor === 0 && column === Math.floor(columns / 2)) continue;
      const localX = (column - (columns - 1) / 2) * (width / columns);
      const offset = rotateLocal(localX, depth / 2 + 0.08, rotationY);
      context.windows.add([centerX + offset.x, y, centerZ + offset.z], [1.15, 1.65, 0.14], rotationY);
      const frameOffset = rotateLocal(localX, depth / 2 + 0.04, rotationY);
      context.windowFrames.add([centerX + frameOffset.x, y, centerZ + frameOffset.z], [1.4, 1.9, 0.08], rotationY);
    }
  }
}

function addLabel(
  context: CityContext,
  text: string,
  position: [number, number, number],
  rotationY: number,
  width = 8
): void {
  const label = createLabel(text, width, 1.05, { color: '#f7e8c9', background: '#59402f', fontSize: 82 });
  label.position.set(...position);
  label.rotation.y = rotationY;
  context.scene.add(label);
}

function buildCathedral(context: CityContext): void {
  const { batch, materials, scene, colliders } = context;
  const centerX = -48;
  const centerZ = -42;
  batch.addBox([26, 0.35, 44], [centerX, 0.18, centerZ], materials.square);
  batch.addBox([1.2, 14, 44], [-61.4, 7, centerZ], materials.stone);
  batch.addBox([1.2, 14, 44], [-34.6, 7, centerZ], materials.stone);
  batch.addBox([26, 14, 1.2], [centerX, 7, -63.4], materials.stone);
  batch.addBox([12, 14, 1.2], [-56, 7, -20.6], materials.stone);
  batch.addBox([12, 14, 1.2], [-40, 7, -20.6], materials.stone);
  batch.addBox([4, 10, 1.2], [centerX, 9, -20.6], materials.stone);
  addCollider(context, -61.4, centerZ, 1.2, 44, 'dom');
  addCollider(context, -34.6, centerZ, 1.2, 44, 'dom');
  addCollider(context, centerX, -63.4, 26, 1.2, 'dom');
  addCollider(context, -56, -20.6, 12, 1.2, 'dom');
  addCollider(context, -40, -20.6, 12, 1.2, 'dom');
  batch.addGeometry(createGableGeometry(26, 44, 7), materials.roofSlate, [centerX, 14, centerZ]);
  batch.addBox([24.2, 0.25, 42], [centerX, 13.85, centerZ], materials.plaster[2]);
  for (const z of [-56, -47, -38, -29]) {
    batch.addBox([24, 0.3, 0.35], [centerX, 13.62, z], materials.woodDark);
  }

  for (const x of [-59.5, -36.5]) {
    const z = -23;
    const height = 30;
    batch.addBox([5, height, 5], [x, height / 2, z], materials.stone);
    batch.addBox([5.5, 0.55, 5.5], [x, height - 1.2, z], materials.stoneDark);
    batch.addGeometry(new THREE.ConeGeometry(3.5, 10, 4), materials.roofSlate, [x, height + 5, z], Math.PI / 4);
    batch.addGeometry(new THREE.SphereGeometry(0.22, 8, 6), materials.gold, [x, height + 10.15, z]);
    addCollider(context, x, z, 5, 5, 'dom');
    for (const y of [height * 0.55, height * 0.78]) {
      batch.addBox([1.1, 2.1, 0.12], [x, y, z + 2.53], materials.window);
    }
  }
  batch.addGeometry(new THREE.CircleGeometry(1.55, 24), materials.window, [centerX, 10.2, -19.92]);
  batch.addGeometry(new THREE.TorusGeometry(1.65, 0.12, 8, 32), materials.gold, [centerX, 10.2, -19.88]);

  for (const x of [-54, -42]) {
    for (const z of [-29, -40, -51]) {
      batch.addGeometry(new THREE.CylinderGeometry(0.48, 0.62, 12.5, 10), materials.stoneDark, [x, 6.25, z]);
      batch.addBox([1.5, 0.35, 1.5], [x, 0.35, z], materials.stoneDark);
      batch.addBox([1.4, 0.35, 1.4], [x, 12.35, z], materials.stoneDark);
      colliders.push({ minX: x - 0.65, maxX: x + 0.65, minZ: z - 0.65, maxZ: z + 0.65, tag: 'dom-column' });
    }
  }
  for (const z of [-31, -38, -45, -52]) {
    for (const x of [-54, -42]) {
      batch.addBox([6, 0.18, 1.25], [x, 1.05, z], materials.wood);
      batch.addBox([6, 1.1, 0.18], [x, 1.55, z + 0.52], materials.wood);
      batch.addBox([0.18, 1, 1], [x - 2.7, 0.5, z], materials.woodDark);
      batch.addBox([0.18, 1, 1], [x + 2.7, 0.5, z], materials.woodDark);
      colliders.push({ minX: x - 3, maxX: x + 3, minZ: z - 0.7, maxZ: z + 0.7, tag: 'pew' });
    }
  }
  batch.addBox([6, 1.4, 2.2], [centerX, 0.9, -59], materials.stoneDark);
  batch.addBox([3.2, 0.25, 1.2], [centerX, 1.75, -59], materials.gold);
  batch.addGeometry(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 6), materials.gold, [centerX, 3.1, -59.5]);
  batch.addBox([1.25, 0.12, 0.12], [centerX, 3.45, -59.5], materials.gold);
  colliders.push({ minX: -51.5, maxX: -44.5, minZ: -60.3, maxZ: -57.7, tag: 'altar' });

  for (const z of [-17.8, -16.9]) {
    batch.addBox([7, 0.18, 1.1], [centerX, 0.09 + (z + 17.8) * 0.12, z], materials.stoneDark);
  }
  const light = new THREE.PointLight(0xffd7a0, 180, 45, 2);
  light.position.set(centerX, 9, -43);
  scene.add(light);
  const entranceLight = new THREE.PointLight(0xffd79a, 35, 18, 2);
  entranceLight.position.set(centerX, 5, -22);
  scene.add(entranceLight);
  addLabel(context, 'DOM ST. KILIAN', [centerX, 6.2, -19.94], 0, 7.5);
}

function buildChapel(context: CityContext): void {
  const { batch, materials, scene } = context;
  const x = 26;
  const z = -14;
  batch.addBox([9, 0.25, 12], [x, 0.13, z], materials.square);
  batch.addBox([0.75, 6.5, 12], [21.88, 3.25, z], materials.stone);
  batch.addBox([0.75, 6.5, 12], [30.13, 3.25, z], materials.stone);
  batch.addBox([9, 6.5, 0.75], [x, 3.25, -19.63], materials.stone);
  batch.addBox([3.35, 6.5, 0.75], [23.18, 3.25, -8.38], materials.stone);
  batch.addBox([3.35, 6.5, 0.75], [28.83, 3.25, -8.38], materials.stone);
  batch.addBox([2.3, 2.5, 0.75], [x, 5.25, -8.38], materials.stone);
  addCollider(context, 21.88, z, 0.75, 12, 'chapel');
  addCollider(context, 30.13, z, 0.75, 12, 'chapel');
  addCollider(context, x, -19.63, 9, 0.75, 'chapel');
  addCollider(context, 23.18, -8.38, 3.35, 0.75, 'chapel');
  addCollider(context, 28.83, -8.38, 3.35, 0.75, 'chapel');
  batch.addGeometry(createGableGeometry(9.5, 12.5, 3.8), materials.roofSlate, [x, 6.5, z]);
  batch.addBox([8.1, 0.2, 11], [x, 6.38, z], materials.plaster[2]);
  batch.addBox([1.5, 4.5, 1.5], [x, 10.2, -14], materials.stone);
  batch.addGeometry(new THREE.ConeGeometry(1.45, 4.5, 4), materials.copper, [x, 13.7, -14], Math.PI / 4);
  batch.addBox([2.8, 1.1, 1.4], [x, 0.8, -18], materials.stoneDark);
  batch.addBox([0.12, 1.8, 0.12], [x, 2.1, -18.4], materials.gold);
  batch.addBox([0.9, 0.12, 0.12], [x, 2.45, -18.4], materials.gold);
  context.colliders.push({ minX: 24.4, maxX: 27.6, minZ: -18.8, maxZ: -17.2, tag: 'altar' });
  const light = new THREE.PointLight(0xffd7a0, 45, 18, 2);
  light.position.set(x, 4.5, z);
  scene.add(light);
  addLabel(context, 'MARIENKAPELLE', [x, 5.1, -7.96], 0, 5.4);
}

function buildFalkenhaus(context: CityContext): void {
  const { batch, materials } = context;
  const x = 4;
  const z = 31;
  batch.addBox([30, 13, 12], [x, 6.5, z], materials.plaster[4]);
  batch.addGeometry(createGableGeometry(30.5, 12.5, 4), materials.roofRed, [x, 13, z]);
  addCollider(context, x, z, 30, 12, 'landmark');
  addFrontWindows(context, x, z, 30, 12, 13, Math.PI, 4, 7);
  const steps = [18, 15, 12, 9, 6, 3];
  steps.forEach((width, index) => {
    batch.addBox([width, 1.25, 1], [x, 13.4 + index * 1.05, 24.85], materials.plaster[4]);
    batch.addBox([width + 0.25, 0.16, 1.15], [x, 14.03 + index * 1.05, 24.82], materials.stoneDark);
  });
  for (const offset of [-11, -7.5, 7.5, 11]) {
    batch.addBox([0.35, 10.5, 0.35], [x + offset, 6.2, 24.82], materials.stoneDark);
    batch.addGeometry(new THREE.SphereGeometry(0.32, 8, 6), materials.gold, [x + offset, 11.6, 24.7]);
  }
  context.doors.add([x, 1.45, 24.84], [1.8, 2.9, 0.18], Math.PI);
  addLabel(context, 'FALKENHAUS', [x, 10.7, 24.72], Math.PI, 7);
}

function buildRathaus(context: CityContext): void {
  const { batch, materials } = context;
  const x = 50;
  const z = 5;
  batch.addBox([18, 14, 30], [x, 7, z], materials.plaster[2]);
  batch.addGeometry(createGableGeometry(18.5, 30.5, 4.5), materials.roofSlate, [x, 14, z]);
  addCollider(context, x, z, 18, 30, 'landmark');
  addFrontWindows(context, x, z, 18, 30, 14, 0, 4, 4);
  for (const offset of [-6, -2, 2, 6]) {
    batch.addGeometry(new THREE.CylinderGeometry(0.28, 0.36, 3.4, 8), materials.stoneDark, [x + offset, 1.7, 20.6]);
  }
  batch.addBox([18, 0.45, 2], [x, 3.55, 20.5], materials.stoneDark);
  batch.addBox([3, 5, 3], [x, 18, 4], materials.stone);
  batch.addGeometry(new THREE.ConeGeometry(2.5, 5, 4), materials.copper, [x, 23, 4], Math.PI / 4);
  addLabel(context, 'RATHAUS', [x, 5.2, 20.08], 0, 5.5);
}

function buildResidence(context: CityContext): void {
  const { batch, materials } = context;
  batch.addBox([36, 13, 14], [110, 6.5, -30], materials.plaster[4]);
  batch.addGeometry(createGableGeometry(36.5, 14.5, 4), materials.roofSlate, [110, 13, -30]);
  addCollider(context, 110, -30, 36, 14, 'landmark');
  addFrontWindows(context, 110, -30, 36, 14, 13, 0, 4, 9);
  for (const x of [94, 126]) {
    batch.addBox([12, 12, 30], [x, 6, -15], materials.plaster[4]);
    batch.addGeometry(createGableGeometry(12.5, 30.5, 3.5), materials.roofSlate, [x, 12, -15]);
    addCollider(context, x, -15, 12, 30, 'landmark');
    addFrontWindows(context, x, -15, 12, 30, 12, 0, 4, 3);
  }
  batch.addBox([7, 15, 3], [110, 7.5, -21.5], materials.plaster[2]);
  batch.addGeometry(new THREE.ConeGeometry(4.2, 5, 4), materials.copper, [110, 17.5, -21.5], Math.PI / 4);
  context.doors.add([110, 1.6, -22.92], [2, 3.2, 0.2], 0);
  for (const x of [102, 106, 114, 118]) {
    context.treeTrunks.add([x, 1.4, 7], [0.25, 2.8, 0.25]);
    context.treeCrowns.add([x, 3.8, 7], [1.8, 2.1, 1.8], x, 0x668454);
  }
}

function buildFortress(context: CityContext): void {
  const { batch, materials, scene } = context;
  const wall = (x: number, z: number, width: number, depth: number) => {
    const base = groundHeightAt(x, z);
    batch.addBox([width, 6, depth], [x, base + 3, z], materials.stoneDark);
    batch.addBox([width + 0.3, 0.45, depth + 0.3], [x, base + 6.1, z], materials.stone);
    addCollider(context, x, z, width, depth, 'landmark');
  };
  wall(-73.5, 175, 23, 2);
  wall(-42.5, 175, 23, 2);
  wall(-58, 220, 54, 2);
  for (const x of [-85, -31]) {
    for (const z of [182.5, 197.5, 212.5]) wall(x, z, 2, 15);
  }
  const base = groundHeightAt(-58, 202);
  batch.addBox([17, 23, 17], [-58, base + 11.5, 202], materials.stone);
  batch.addGeometry(createGableGeometry(17.5, 17.5, 5), materials.roofRed, [-58, base + 23, 202]);
  addCollider(context, -58, 202, 17, 17, 'landmark');
  for (const x of [-64, -58, -52]) {
    for (const y of [base + 7, base + 13, base + 19]) {
      batch.addBox([1.2, 2.1, 0.15], [x, y, 193.42], materials.window);
    }
  }
  batch.addGeometry(new THREE.CylinderGeometry(0.09, 0.12, 10, 7), materials.metal, [-58, base + 32, 202]);
  batch.addBox([4.5, 2.4, 0.08], [-55.75, base + 35.5, 202], materials.canvasRed);
  batch.addBox([4.5, 0.8, 0.09], [-55.75, 35.9 + base, 202], materials.canvasCream);
  addLabel(context, 'FESTUNG MARIENBERG', [-58, groundHeightAt(-58, 175) + 7.2, 173.92], Math.PI, 10);
  const light = new THREE.PointLight(0xffd79a, 35, 28, 2);
  light.position.set(-58, base + 8, 190);
  scene.add(light);
}

export function buildLandmarks(context: CityContext): void {
  buildCathedral(context);
  buildChapel(context);
  buildFalkenhaus(context);
  buildRathaus(context);
  buildResidence(context);
  buildFortress(context);
}
