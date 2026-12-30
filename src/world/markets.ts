import * as THREE from 'three';
import type { CollisionBox } from '../game/collision';
import { createGableGeometry, createLabel, seededRandom } from './geometry';
import type { Materials } from './materials';

export interface MarketSystem {
  colliders: CollisionBox[];
  setChristmas(enabled: boolean): void;
  update(elapsed: number): void;
}

function glowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas wird nicht unterstützt.');
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.2, 'rgba(255,240,190,0.95)');
  gradient.addColorStop(1, 'rgba(255,190,80,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

function createStall(
  name: string,
  x: number,
  z: number,
  rotationY: number,
  materials: Materials,
  christmas: boolean,
  index: number
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotationY;
  const box = (size: [number, number, number], position: [number, number, number], material: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.position.set(...position);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  for (const postX of [-1.55, 1.55]) {
    for (const postZ of [-1.05, 1.05]) {
      box([0.14, 2.8, 0.14], [postX, 1.4, postZ], materials.woodDark);
    }
  }
  box([3.5, 0.95, 1.5], [0, 0.72, 0.35], materials.wood);
  box([3.7, 0.16, 1.75], [0, 1.24, 0.35], materials.woodDark);
  box([3.3, 0.65, 0.18], [0, 0.55, 1.15], christmas ? materials.canvasGreen : materials.canvasCream);
  const roofMaterial = christmas ? (index % 2 ? materials.canvasGreen : materials.canvasRed) : (index % 2 ? materials.canvasRed : materials.canvasCream);
  const roof = new THREE.Mesh(createGableGeometry(3.9, 3, 0.85), roofMaterial);
  roof.position.y = 2.8;
  roof.castShadow = true;
  group.add(roof);
  for (const stripe of [-1.2, 0, 1.2]) {
    const strip = box([0.42, 0.08, 3.05], [stripe, 3.18, 0], christmas ? materials.canvasCream : materials.canvasRed);
    strip.rotation.z = stripe === 0 ? 0 : stripe > 0 ? -0.42 : 0.42;
  }
  const signOptions = {
    color: christmas ? '#fff0cf' : '#3d3328',
    background: christmas ? '#294c3e' : '#e8d7b4',
    fontSize: name.length > 12 ? 67 : 82
  };
  const sign = createLabel(name, 3.1, 0.55, signOptions);
  sign.position.set(0, 2.35, 1.28);
  const backSign = createLabel(name, 3.1, 0.55, signOptions);
  backSign.position.set(0, 2.35, -1.28);
  backSign.rotation.y = Math.PI;
  group.add(sign, backSign);

  const random = seededRandom(index * 971 + 17);
  const goodsMaterial = new THREE.MeshStandardMaterial({
    color: christmas ? (index % 2 ? 0xb8513f : 0xd3a74d) : (index % 3 === 0 ? 0xc85e36 : index % 3 === 1 ? 0x7c9b45 : 0xd5b34f),
    roughness: 0.8
  });
  for (let item = 0; item < 9; item += 1) {
    const goods = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16 + random() * 0.08, 0), goodsMaterial);
    goods.position.set(-1.35 + (item % 5) * 0.65, 1.42 + Math.floor(item / 5) * 0.18, 0.15 + random() * 0.65);
    goods.castShadow = true;
    group.add(goods);
  }
  const vendorBody = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.85, 7), new THREE.MeshStandardMaterial({ color: index % 2 ? 0x384f46 : 0x765044, roughness: 1 }));
  vendorBody.position.set(0, 1.25, -0.65);
  group.add(vendorBody);
  const vendorHead = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshStandardMaterial({ color: 0xd7a77e, roughness: 1 }));
  vendorHead.position.set(0, 1.85, -0.65);
  group.add(vendorHead);
  return group;
}

function stallCollider(x: number, z: number, rotationY: number, disabled: boolean): CollisionBox {
  const swap = Math.abs(Math.sin(rotationY)) > 0.5;
  const width = swap ? 3.2 : 4;
  const depth = swap ? 4 : 3.2;
  return { minX: x - width / 2, maxX: x + width / 2, minZ: z - depth / 2, maxZ: z + depth / 2, tag: 'market-stall', disabled };
}

function createLightString(points: THREE.Vector3[], christmas: boolean): THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial> {
  const positions: number[] = [];
  const colors: number[] = [];
  const wirePositions: number[] = [];
  const palette = [new THREE.Color(0xffc56b), new THREE.Color(0xe56b5d), new THREE.Color(0x7fc8a5), new THREE.Color(0xf5e6bd)];
  const saggingPoint = (start: THREE.Vector3, end: THREE.Vector3, t: number) => {
    const point = start.clone().lerp(end, t);
    point.y -= Math.sin(t * Math.PI) * 0.65;
    return point;
  };
  for (let segment = 0; segment < points.length - 1; segment += 1) {
    const start = points[segment];
    const end = points[segment + 1];
    const length = start.distanceTo(end);
    const count = Math.floor(length / 1.25);
    for (let index = 0; index <= count; index += 1) {
      const point = saggingPoint(start, end, index / count);
      positions.push(point.x, point.y, point.z);
      const color = christmas ? palette[index % palette.length] : palette[0];
      colors.push(color.r, color.g, color.b);
    }
    for (let step = 0; step < 16; step += 1) {
      const first = saggingPoint(start, end, step / 16);
      const second = saggingPoint(start, end, (step + 1) / 16);
      wirePositions.push(first.x, first.y + 0.08, first.z, second.x, second.y + 0.08, second.z);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({
    size: christmas ? 0.24 : 0.19,
    map: glowTexture(),
    transparent: true,
    opacity: 0.88,
    vertexColors: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const lights = new THREE.Points(geometry, material);
  const wireGeometry = new THREE.BufferGeometry();
  wireGeometry.setAttribute('position', new THREE.Float32BufferAttribute(wirePositions, 3));
  lights.add(new THREE.LineSegments(wireGeometry, new THREE.LineBasicMaterial({ color: 0x3f4742, transparent: true, opacity: 0.72 })));
  return lights;
}

function createChristmasTree(materials: Materials): THREE.Group {
  const group = new THREE.Group();
  group.position.set(5, 0, 3);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 2, 8), materials.woodDark);
  trunk.position.y = 1;
  group.add(trunk);
  const green = new THREE.MeshStandardMaterial({ color: 0x3f7454, emissive: 0x183c2a, emissiveIntensity: 0.35, roughness: 0.88 });
  for (const [radius, height, y] of [[3.2, 4.5, 3.1], [2.55, 4, 5.2], [1.8, 3.5, 7.1]] as const) {
    const crown = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 12), green);
    crown.position.y = y;
    crown.castShadow = true;
    group.add(crown);
  }
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), materials.gold);
  star.position.y = 9.25;
  star.rotation.z = Math.PI / 4;
  group.add(star);
  const ornamentPositions: number[] = [];
  const ornamentColors: number[] = [];
  const random = seededRandom(2412);
  const palette = [new THREE.Color(0xe66b54), new THREE.Color(0xf3c75f), new THREE.Color(0xe9e2c8), new THREE.Color(0x71a4b8)];
  for (let index = 0; index < 90; index += 1) {
    const y = 1.8 + random() * 6.7;
    const radius = (9 - y) * 0.34;
    const angle = random() * Math.PI * 2;
    ornamentPositions.push(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    const color = palette[index % palette.length];
    ornamentColors.push(color.r, color.g, color.b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(ornamentPositions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(ornamentColors, 3));
  const ornaments = new THREE.Points(geometry, new THREE.PointsMaterial({ size: 0.28, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  group.add(ornaments);
  const light = new THREE.PointLight(0xffb65c, 45, 24, 2);
  light.position.set(0, 5, 0);
  group.add(light);
  return group;
}

export function createMarkets(scene: THREE.Scene, materials: Materials): MarketSystem {
  const regularGroup = new THREE.Group();
  const christmasGroup = new THREE.Group();
  scene.add(regularGroup, christmasGroup);
  const colliders: CollisionBox[] = [];
  const regularStalls: Array<[string, number, number, number]> = [
    ['OBST & GEMÜSE', -15, -19, 0], ['BREZELN', -5, -20, 0], ['BLUMEN', 5, -20, 0], ['FRANKENWEIN', 15, -20, 0],
    ['KÄSE', -21, -5, Math.PI / 2], ['BUCHHANDLUNG', -21, 8, Math.PI / 2], ['GEWÜRZE', 33, 8, -Math.PI / 2],
    ['HOFNAGEL', -10, 19, Math.PI], ['SUESSWAREN', 10, 19, Math.PI], ['KUNST', 26, 19, Math.PI]
  ];
  regularStalls.forEach(([name, x, z, rotation], index) => {
    regularGroup.add(createStall(name, x, z, rotation, materials, false, index));
    colliders.push(stallCollider(x, z, rotation, false));
  });
  const christmasStalls: Array<[string, number, number, number]> = [
    ['GLÜHWEIN', -10, -10, 0], ['LEBKUCHEN', 0, -12, 0], ['ZIMTSTERNE', 10, -10, 0],
    ['KUNSTHANDWERK', -12, 4, Math.PI / 2], ['BRATWURST', 17, 5, -Math.PI / 2],
    ['WEIHNACHTSBAUM', -5, 12, Math.PI], ['KINDERPUNSCH', 14, 14, Math.PI], ['NÜRNBERGER', 31, -2, -Math.PI / 2]
  ];
  christmasStalls.forEach(([name, x, z, rotation], index) => {
    christmasGroup.add(createStall(name, x, z, rotation, materials, true, index + 20));
    colliders.push(stallCollider(x, z, rotation, true));
  });
  const tree = createChristmasTree(materials);
  christmasGroup.add(tree);
  const treeCollider: CollisionBox = { minX: 2.5, maxX: 7.5, minZ: 0.5, maxZ: 5.5, tag: 'christmas-tree', disabled: true };
  colliders.push(treeCollider);
  christmasGroup.visible = false;

  const regularLights = createLightString([
    new THREE.Vector3(-23, 5.2, -23), new THREE.Vector3(35, 5.2, -23),
    new THREE.Vector3(35, 5.2, 23), new THREE.Vector3(-23, 5.2, 23), new THREE.Vector3(-23, 5.2, -23)
  ], false);
  const christmasLights = createLightString([
    new THREE.Vector3(-23, 5.5, -23), new THREE.Vector3(5, 6.2, 0), new THREE.Vector3(35, 5.5, -23),
    new THREE.Vector3(35, 5.5, 23), new THREE.Vector3(5, 6.2, 0), new THREE.Vector3(-23, 5.5, 23), new THREE.Vector3(-23, 5.5, -23)
  ], true);
  scene.add(regularLights, christmasLights);
  christmasLights.visible = false;

  return {
    colliders,
    setChristmas(enabled: boolean): void {
      christmasGroup.visible = enabled;
      christmasLights.visible = enabled;
      for (const collider of colliders.slice(regularStalls.length, regularStalls.length + christmasStalls.length)) {
        collider.disabled = !enabled;
      }
      treeCollider.disabled = !enabled;
    },
    update(elapsed: number): void {
      regularLights.material.opacity = 0.72 + Math.sin(elapsed * 2.1) * 0.16;
      christmasLights.material.opacity = 0.78 + Math.sin(elapsed * 2.8) * 0.2;
      tree.rotation.y = Math.sin(elapsed * 0.25) * 0.025;
    }
  };
}
