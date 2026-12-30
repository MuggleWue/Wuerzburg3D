import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export class GeometryBatcher {
  private readonly batches = new Map<THREE.Material, THREE.BufferGeometry[]>();

  addBox(
    size: [number, number, number],
    position: [number, number, number],
    material: THREE.Material,
    rotationY = 0
  ): void {
    this.addGeometry(new THREE.BoxGeometry(...size), material, position, rotationY);
  }

  addGeometry(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    position: [number, number, number],
    rotationY = 0,
    scale: [number, number, number] = [1, 1, 1]
  ): void {
    const transformed = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(...position),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotationY),
      new THREE.Vector3(...scale)
    );
    transformed.applyMatrix4(matrix);
    const batch = this.batches.get(material) ?? [];
    batch.push(transformed);
    this.batches.set(material, batch);
    geometry.dispose();
  }

  flush(scene: THREE.Scene, castShadow = true): THREE.Mesh[] {
    const meshes: THREE.Mesh[] = [];
    for (const [material, geometries] of this.batches) {
      const merged = mergeGeometries(geometries, false);
      if (!merged) throw new Error('Statische Geometrie konnte nicht zusammengeführt werden.');
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      scene.add(mesh);
      meshes.push(mesh);
      for (const geometry of geometries) geometry.dispose();
    }
    this.batches.clear();
    return meshes;
  }
}

export class InstanceBatch {
  private readonly matrices: THREE.Matrix4[] = [];
  private readonly colors: Array<THREE.Color | undefined> = [];

  add(
    position: [number, number, number],
    scale: [number, number, number],
    rotationY = 0,
    color?: THREE.ColorRepresentation
  ): void {
    this.matrices.push(new THREE.Matrix4().compose(
      new THREE.Vector3(...position),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotationY),
      new THREE.Vector3(...scale)
    ));
    this.colors.push(color === undefined ? undefined : new THREE.Color(color));
  }

  flush(
    scene: THREE.Scene,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    castShadow = true
  ): THREE.InstancedMesh | null {
    if (this.matrices.length === 0) {
      geometry.dispose();
      return null;
    }
    const mesh = new THREE.InstancedMesh(geometry, material, this.matrices.length);
    this.matrices.forEach((matrix, index) => {
      mesh.setMatrixAt(index, matrix);
      const color = this.colors[index];
      if (color) mesh.setColorAt(index, color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }
}

export function createGableGeometry(width: number, depth: number, height: number): THREE.BufferGeometry {
  const w = width / 2;
  const d = depth / 2;
  const a = [-w, 0, -d];
  const b = [0, height, -d];
  const c = [w, 0, -d];
  const d0 = [-w, 0, d];
  const e = [0, height, d];
  const f = [w, 0, d];
  const triangles = [a, d0, e, a, e, b, b, e, f, b, f, c, a, b, c, d0, f, e];
  const uv = [0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 1, 0, 1, 1, 0, 0, 0, 1, 1, 1];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(triangles.flat(), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}

export function createLabel(
  text: string,
  worldWidth: number,
  worldHeight: number,
  options: {
    color?: string;
    background?: string;
    fontSize?: number;
    fontFamily?: string;
  } = {}
): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas wird nicht unterstützt.');
  context.clearRect(0, 0, canvas.width, canvas.height);
  if (options.background && options.background !== 'transparent') {
    context.fillStyle = options.background;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.fillStyle = options.color ?? '#ffffff';
  context.font = `600 ${options.fontSize ?? 104}px ${options.fontFamily ?? 'Arial'}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, canvas.width / 2, canvas.height / 2, canvas.width - 50);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    side: THREE.FrontSide,
    depthWrite: false,
    toneMapped: false
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(worldWidth, worldHeight), material);
}

export function seededRandom(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let result = value;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

export function cylinderBetween(
  start: THREE.Vector3,
  end: THREE.Vector3,
  radius: number,
  material: THREE.Material
): THREE.Mesh {
  const direction = end.clone().sub(start);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), 6), material);
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return mesh;
}
