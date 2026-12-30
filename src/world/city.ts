import * as THREE from 'three';
import type { CollisionBox, WorldBounds } from '../game/collision';
import { createGableGeometry, createLabel, seededRandom } from './geometry';
import { buildLandmarks } from './landmarks';
import { addCollider, rotateLocal, type CityArea, type CityContext } from './types';

export const WORLD_BOUNDS: WorldBounds = { minX: -166, maxX: 166, minZ: -124, maxZ: 226 };

export function groundHeightAt(x: number, z: number): number {
  if (Math.abs(x + 58) < 6 && z >= 74 && z <= 130) {
    if (z < 80) return ((z - 74) / 6) * 0.6;
    return 0.6;
  }
  if (z > 116) {
    const t = THREE.MathUtils.clamp((z - 135) / 70, 0, 1);
    const smooth = t * t * (3 - 2 * t);
    const hillWidth = Math.exp(-((x + 58) ** 2) / 7200);
    return 0.6 + 18 * smooth * hillWidth;
  }
  return 0;
}

const roadRects: CollisionBox[] = [
  { minX: -166, maxX: 166, minZ: 41, maxZ: 59 },
  { minX: -166, maxX: 166, minZ: -82, maxZ: -68 },
  { minX: -152, maxX: -138, minZ: -124, maxZ: 86 },
  { minX: -93, maxX: -77, minZ: -124, maxZ: 86 },
  { minX: 67, maxX: 83, minZ: -124, maxZ: 86 },
  { minX: 137, maxX: 153, minZ: -124, maxZ: 86 }
];

const exclusionRects: CollisionBox[] = [
  { minX: -29, maxX: 39, minZ: -29, maxZ: 45 },
  { minX: -66, maxX: -30, minZ: -68, maxZ: -14 },
  { minX: 18, maxX: 34, minZ: -23, maxZ: -5 },
  { minX: -14, maxX: 22, minZ: 23, maxZ: 40 },
  { minX: 38, maxX: 62, minZ: -12, maxZ: 23 },
  { minX: 88, maxX: 134, minZ: -48, maxZ: 2 }
];

function intersects(a: CollisionBox, b: CollisionBox, margin = 0): boolean {
  return a.minX < b.maxX + margin && a.maxX > b.minX - margin && a.minZ < b.maxZ + margin && a.maxZ > b.minZ - margin;
}

function addTerrain(context: CityContext): void {
  const { groundBatch, materials, batch, colliders } = context;
  groundBatch.addBox([500, 0.2, 520], [0, -0.18, 45], materials.grass);
  groundBatch.addBox([324, 0.12, 210], [0, -0.04, -15], materials.paving);
  groundBatch.addBox([66, 0.1, 54], [5, 0.03, 0], materials.square);
  groundBatch.addBox([22, 0.09, 26], [-39, 0.025, -8], materials.square);

  groundBatch.addBox([332, 0.08, 18], [0, 0.03, 50], materials.road);
  groundBatch.addBox([332, 0.08, 14], [0, 0.03, -75], materials.road);
  for (const x of [-145, -85, 75, 145]) {
    groundBatch.addBox([14, 0.08, 210], [x, 0.03, -15], materials.road);
  }
  groundBatch.addBox([332, 0.12, 3], [0, 0.08, 39.5], materials.square);
  groundBatch.addBox([332, 0.12, 3], [0, 0.08, 60.5], materials.square);

  const water = new THREE.Mesh(new THREE.PlaneGeometry(340, 28, 40, 4), materials.water);
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -0.72, 102);
  water.receiveShadow = true;
  water.name = 'main-water';
  context.scene.add(water);

  const southTerrain = new THREE.PlaneGeometry(340, 140, 40, 24);
  southTerrain.rotateX(-Math.PI / 2);
  southTerrain.translate(0, 0, 186);
  const positions = southTerrain.getAttribute('position');
  for (let index = 0; index < positions.count; index += 1) {
    const x = positions.getX(index);
    const z = positions.getZ(index);
    positions.setY(index, groundHeightAt(x, z) - 0.09);
  }
  positions.needsUpdate = true;
  southTerrain.computeVertexNormals();
  groundBatch.addGeometry(southTerrain, materials.grass, [0, 0, 0]);

  for (const z of [87.7, 116.3]) {
    batch.addBox([100, 1.5, 1], [-114, 0.05, z], materials.stoneDark);
    batch.addBox([218, 1.5, 1], [57, 0.05, z], materials.stoneDark);
  }
  colliders.push(
    { minX: -170, maxX: -64, minZ: 86, maxZ: 118, tag: 'water' },
    { minX: -52, maxX: 170, minZ: 86, maxZ: 118, tag: 'water' },
    { minX: -65, maxX: -64, minZ: 76, maxZ: 130, tag: 'bridge-rail' },
    { minX: -52, maxX: -51, minZ: 76, maxZ: 130, tag: 'bridge-rail' }
  );

  batch.addBox([12, 0.5, 56], [-58, 0.35, 102], materials.stone);
  for (const z of [82, 94, 106, 118, 128]) {
    batch.addBox([10.5, 2.8, 1.8], [-58, -1.25, z], materials.stoneDark);
  }
  for (const z of [88, 112]) {
    batch.addGeometry(new THREE.TorusGeometry(4.6, 0.5, 6, 24, Math.PI), materials.stoneDark, [-58, -3.8, z], Math.PI / 2);
  }
  for (const x of [-64.2, -51.8]) {
    batch.addBox([0.45, 1.1, 56], [x, 1.05, 102], materials.stoneDark);
  }

  const statuePositions: Array<[number, number]> = [[-63.1, 82], [-52.9, 90], [-63.1, 100], [-52.9, 110], [-63.1, 120]];
  for (const [x, z] of statuePositions) {
    batch.addBox([1.25, 1.25, 1.25], [x, 1.22, z], materials.stoneDark);
    batch.addGeometry(new THREE.CylinderGeometry(0.27, 0.42, 1.55, 7), materials.stone, [x, 2.55, z]);
    batch.addGeometry(new THREE.SphereGeometry(0.25, 8, 6), materials.stone, [x, 3.48, z]);
    batch.addBox([0.85, 0.18, 0.22], [x, 2.85, z], materials.stone);
  }
}

function addStreetFurniture(context: CityContext): void {
  const { lampPosts, lampBulbs, treeTrunks, treeCrowns, materials, batch } = context;
  const lampPositions: Array<[number, number]> = [];
  for (let x = -130; x <= 130; x += 26) {
    lampPositions.push([x, 39], [x, 61]);
  }
  for (const [x, z] of [[-22, -20], [34, -20], [-22, 20], [34, 20], [-30, -12], [-62, 72], [-54, 128]]) {
    lampPositions.push([x, z]);
  }
  for (const [x, z] of lampPositions) {
    const y = groundHeightAt(x, z);
    lampPosts.add([x, y + 2.5, z], [0.11, 5, 0.11]);
    lampBulbs.add([x, y + 5.05, z], [0.28, 0.28, 0.28]);
    batch.addBox([0.65, 0.12, 0.65], [x, y + 5.28, z], materials.metal);
  }

  const treePositions: Array<[number, number]> = [];
  for (let x = -145; x <= 145; x += 18) {
    if (Math.abs(x + 58) > 12) treePositions.push([x, 82]);
  }
  treePositions.push([-20, -22], [36, 22], [-20, 22], [42, -30], [88, 12], [130, 12], [-110, 20], [-20, 110], [-95, 110]);
  treePositions.forEach(([x, z], index) => {
    const y = groundHeightAt(x, z);
    const scale = 0.85 + (index % 4) * 0.09;
    treeTrunks.add([x, y + 1.5 * scale, z], [0.28 * scale, 3 * scale, 0.28 * scale]);
    treeCrowns.add([x, y + 4.1 * scale, z], [2.1 * scale, 2.5 * scale, 2.1 * scale], index * 0.7, index % 2 ? 0x668454 : 0x78945d);
    context.colliders.push({ minX: x - 0.35, maxX: x + 0.35, minZ: z - 0.35, maxZ: z + 0.35, tag: 'tree' });
  });
}

function buildingAllowed(collider: CollisionBox): boolean {
  if (collider.minZ > 80 || collider.maxZ < -120) return false;
  if (roadRects.some((road) => intersects(collider, road, 1.2))) return false;
  if (exclusionRects.some((exclusion) => intersects(collider, exclusion, 0.8))) return false;
  if (Math.abs(collider.minX + 58) < 8 && collider.maxZ > 70) return false;
  return true;
}

function addBuilding(
  context: CityContext,
  x: number,
  z: number,
  width: number,
  depth: number,
  rotationY: number,
  random: () => number,
  index: number
): void {
  const swap = Math.abs(Math.sin(rotationY)) > 0.5;
  const collider: CollisionBox = {
    minX: x - (swap ? depth : width) / 2,
    maxX: x + (swap ? depth : width) / 2,
    minZ: z - (swap ? width : depth) / 2,
    maxZ: z + (swap ? width : depth) / 2,
    tag: 'building'
  };
  if (!buildingAllowed(collider)) return;

  const { batch, materials, windows, windowFrames, doors, chimneys } = context;
  const floors = 3 + Math.floor(random() * 3);
  const height = floors * 2.75 + 0.8;
  const roofHeight = 2.2 + random() * 1.8;
  const facade = materials.plaster[Math.floor(random() * materials.plaster.length)];
  const roof = random() > 0.28 ? materials.roofRed : materials.roofSlate;
  batch.addBox([width, height, depth], [x, height / 2 + 0.08, z], facade, rotationY);
  batch.addGeometry(createGableGeometry(width + 0.5, depth + 0.6, roofHeight), roof, [x, height + 0.08, z], rotationY);
  addCollider(context, x, z, width, depth, 'building', rotationY);

  const columns = Math.max(2, Math.floor(width / 3));
  for (const side of [1, -1]) {
    const facadeRotation = side === 1 ? rotationY : rotationY + Math.PI;
    for (let floor = 0; floor < floors; floor += 1) {
      const y = 3.25 + floor * 2.65;
      if (y > height - 1) continue;
      for (let column = 0; column < columns; column += 1) {
        if (side === 1 && floor === 0 && column === Math.floor(columns / 2)) continue;
        const localX = (column - (columns - 1) / 2) * (width / columns);
        const localZ = side * (depth / 2 + 0.07);
        const offset = rotateLocal(localX, localZ, rotationY);
        windows.add([x + offset.x, y, z + offset.z], [1.05, 1.45, 0.12], facadeRotation);
        const frameOffset = rotateLocal(localX, side * (depth / 2 + 0.035), rotationY);
        windowFrames.add([x + frameOffset.x, y, z + frameOffset.z], [1.28, 1.68, 0.08], facadeRotation);
      }
    }
  }

  const doorOffset = rotateLocal(0, depth / 2 + 0.1, rotationY);
  doors.add([x + doorOffset.x, 1.35, z + doorOffset.z], [1.35, 2.55, 0.18], rotationY);
  const chimneyOffset = rotateLocal(width * 0.25, 0, rotationY);
  chimneys.add([x + chimneyOffset.x, height + roofHeight + 0.45, z + chimneyOffset.z], [0.65, 1.7, 0.65], rotationY);

  if (index % 4 === 0) {
    const awningOffset = rotateLocal(0, depth / 2 + 0.65, rotationY);
    batch.addBox([Math.min(5.5, width - 1.5), 0.18, 1.4], [x + awningOffset.x, 2.75, z + awningOffset.z], index % 8 === 0 ? materials.canvasGreen : materials.canvasRed, rotationY);
  }
}

function addBuildingRow(
  context: CityContext,
  startX: number,
  endX: number,
  z: number,
  depth: number,
  rotationY: number,
  random: () => number,
  startIndex: number
): number {
  let x = startX;
  let index = startIndex;
  while (x < endX - 7) {
    const width = Math.min(8 + random() * 5, endX - x);
    if (width < 6) break;
    addBuilding(context, x + width / 2, z, width, depth, rotationY, random, index);
    x += width + 1.1 + random() * 0.8;
    index += 1;
  }
  return index;
}

function addBuildings(context: CityContext): void {
  const random = seededRandom(49079);
  let index = 0;
  index = addBuildingRow(context, -136, 136, 70, 16, Math.PI, random, index);
  index = addBuildingRow(context, -136, 136, 34, 12, 0, random, index);
  index = addBuildingRow(context, -136, 136, -38, 18, 0, random, index);
  index = addBuildingRow(context, -136, 136, -59, 14, Math.PI, random, index);
  index = addBuildingRow(context, -136, 136, -101, 18, 0, random, index);
}

function addTramInfrastructure(context: CityContext): void {
  const { batch, materials } = context;
  for (const z of [46, 54]) {
    for (const offset of [-0.72, 0.72]) {
      batch.addBox([332, 0.09, 0.09], [0, 0.13, z + offset], materials.metal);
    }
    for (let x = -164; x <= 164; x += 3) {
      batch.addBox([0.22, 0.08, 2.5], [x, 0.09, z], materials.stoneDark);
    }
    const wireGeometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-166, 6.6, z),
      new THREE.Vector3(166, 6.6, z)
    ]);
    const wire = new THREE.Line(wireGeometry, new THREE.LineBasicMaterial({ color: 0x3d4643, transparent: true, opacity: 0.75 }));
    context.scene.add(wire);
  }
  for (let x = -150; x <= 150; x += 30) {
    for (const z of [43.5, 56.5]) {
      batch.addGeometry(new THREE.CylinderGeometry(0.09, 0.12, 6.8, 7), materials.metal, [x, 3.4, z]);
      batch.addBox([0.12, 0.12, 3.4], [x, 6.65, z + (z < 50 ? 1.5 : -1.5)], materials.metal);
    }
  }
}

export function buildCity(context: CityContext): { areas: CityArea[] } {
  addTerrain(context);
  addTramInfrastructure(context);
  addBuildings(context);
  buildLandmarks(context);
  addStreetFurniture(context);

  const residenzLabel = createLabel('WÜRZBURGER RESIDENZ', 12, 1.4, { color: '#f4e7ca', background: '#5c4633', fontSize: 74 });
  residenzLabel.position.set(110, 10.5, -22.92);
  context.scene.add(residenzLabel);

  return {
    areas: [
      { id: 'cathedral', name: 'Dom St. Kilian', minX: -63, maxX: -33, minZ: -65, maxZ: -18 },
      { id: 'chapel', name: 'Marienkapelle', minX: 20, maxX: 32, minZ: -21, maxZ: -7 },
      { id: 'market', name: 'Marktplatz', minX: -28, maxX: 38, minZ: -27, maxZ: 27 },
      { id: 'bridge', name: 'Alte Mainbrücke', minX: -65, maxX: -51, minZ: 74, maxZ: 130 },
      { id: 'fortress', name: 'Festung Marienberg', minX: -90, maxX: -26, minZ: 170, maxZ: 224 },
      { id: 'residence', name: 'Würzburger Residenz', minX: 87, maxX: 135, minZ: -50, maxZ: 4 },
      { id: 'river', name: 'Mainufer', minX: -166, maxX: 166, minZ: 78, maxZ: 130 }
    ]
  };
}
