import * as THREE from 'three';

interface TextureSet {
  color: THREE.Texture;
  normal: THREE.Texture;
  roughness: THREE.Texture;
}

export interface Materials {
  plaster: THREE.MeshStandardMaterial[];
  stone: THREE.MeshStandardMaterial;
  stoneDark: THREE.MeshStandardMaterial;
  roofRed: THREE.MeshStandardMaterial;
  roofSlate: THREE.MeshStandardMaterial;
  paving: THREE.MeshStandardMaterial;
  square: THREE.MeshStandardMaterial;
  road: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  window: THREE.MeshStandardMaterial;
  door: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  copper: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  tramRed: THREE.MeshStandardMaterial;
  tramSide: THREE.MeshStandardMaterial;
  tramCream: THREE.MeshStandardMaterial;
  tramGlass: THREE.MeshStandardMaterial;
  canvasRed: THREE.MeshStandardMaterial;
  canvasCream: THREE.MeshStandardMaterial;
  canvasGreen: THREE.MeshStandardMaterial;
  water: THREE.MeshPhysicalMaterial;
  lamp: THREE.MeshStandardMaterial;
  christmasLight: THREE.MeshStandardMaterial;
}

async function loadSet(loader: THREE.TextureLoader, base: string, name: string): Promise<TextureSet> {
  const root = `${base}textures/${name}`;
  const [color, normal, roughness] = await Promise.all([
    loader.loadAsync(`${root}_color.jpg`),
    loader.loadAsync(`${root}_normalgl.jpg`),
    loader.loadAsync(`${root}_roughness.jpg`)
  ]);
  color.colorSpace = THREE.SRGBColorSpace;
  for (const texture of [color, normal, roughness]) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
  }
  return { color, normal, roughness };
}

function texturedMaterial(
  set: TextureSet,
  repeat: [number, number],
  color: THREE.ColorRepresentation,
  options: { roughness?: number; metalness?: number; normalScale?: number } = {}
): THREE.MeshStandardMaterial {
  const map = set.color.clone();
  const normalMap = set.normal.clone();
  const roughnessMap = set.roughness.clone();
  for (const texture of [map, normalMap, roughnessMap]) {
    texture.repeat.set(...repeat);
    texture.needsUpdate = true;
  }
  return new THREE.MeshStandardMaterial({
    map,
    normalMap,
    roughnessMap,
    color,
    roughness: options.roughness ?? 0.88,
    metalness: options.metalness ?? 0,
    normalScale: new THREE.Vector2(options.normalScale ?? 0.55, options.normalScale ?? 0.55)
  });
}

export async function createMaterials(
  onProgress: (progress: number) => void = () => undefined
): Promise<Materials> {
  const manager = new THREE.LoadingManager();
  manager.onProgress = (_url, loaded, total) => onProgress(total > 0 ? loaded / total : 0);
  const loader = new THREE.TextureLoader(manager);
  const base = import.meta.env.BASE_URL;
  const names = ['plaster001', 'roofingtiles002', 'roofingtiles006', 'pavingstones070', 'wood066', 'ground037'] as const;
  const sets = await Promise.all(names.map((name) => loadSet(loader, base, name)));
  const [plaster, slate, redRoof, paving, wood, ground] = sets;
  const facadeColors = [0xf0d7b5, 0xd9b48c, 0xe8c9a8, 0xc98464, 0xe6d7bd, 0xb9c1ad, 0xd9a85f, 0xc77c62, 0xe2b8a0];
  const standard = (color: THREE.ColorRepresentation, options: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...options });

  return {
    plaster: facadeColors.map((color) => texturedMaterial(plaster, [2, 2], color, { normalScale: 0.35 })),
    stone: texturedMaterial(plaster, [3, 3], 0xc58d6c, { normalScale: 0.8 }),
    stoneDark: texturedMaterial(plaster, [3, 3], 0x806f5e, { normalScale: 0.75 }),
    roofRed: texturedMaterial(redRoof, [4, 3], 0xb86147, { normalScale: 0.85 }),
    roofSlate: texturedMaterial(slate, [4, 3], 0x65716d, { normalScale: 0.8 }),
    paving: texturedMaterial(paving, [28, 28], 0xc6b99e, { normalScale: 0.7 }),
    square: texturedMaterial(paving, [10, 8], 0xe0cda9, { normalScale: 0.65 }),
    road: texturedMaterial(paving, [32, 3], 0x77786f, { normalScale: 0.5 }),
    grass: texturedMaterial(ground, [45, 45], 0x78945d, { normalScale: 0.7 }),
    wood: texturedMaterial(wood, [2, 2], 0xb98252, { normalScale: 0.65 }),
    woodDark: texturedMaterial(wood, [2, 2], 0x5d4030, { normalScale: 0.7 }),
    window: standard(0x29434a, { roughness: 0.2, metalness: 0.25, emissive: 0xf2b45f, emissiveIntensity: 0 }),
    door: standard(0x4c3428, { roughness: 0.82 }),
    metal: standard(0x4c5553, { roughness: 0.38, metalness: 0.75 }),
    copper: standard(0x3f7668, { roughness: 0.58, metalness: 0.35 }),
    gold: standard(0xc9a64b, { roughness: 0.32, metalness: 0.72 }),
    tramRed: standard(0xc84b32, { roughness: 0.36, metalness: 0.18 }),
    tramSide: standard(0xb9bdc0, { roughness: 0.38, metalness: 0.45 }),
    tramCream: standard(0xd9dcda, { roughness: 0.48, metalness: 0.08 }),
    tramGlass: standard(0x183740, { roughness: 0.12, metalness: 0.45 }),
    canvasRed: standard(0xa83d35, { roughness: 0.95, side: THREE.DoubleSide }),
    canvasCream: standard(0xeee0bd, { roughness: 0.95, side: THREE.DoubleSide }),
    canvasGreen: standard(0x315e4b, { roughness: 0.95, side: THREE.DoubleSide }),
    water: new THREE.MeshPhysicalMaterial({
      color: 0x4d8791,
      roughness: 0.18,
      metalness: 0.08,
      transparent: true,
      opacity: 0.9,
      clearcoat: 0.8,
      clearcoatRoughness: 0.2
    }),
    lamp: standard(0xffe1a3, { emissive: 0xffc56b, emissiveIntensity: 1.8, roughness: 0.3 }),
    christmasLight: standard(0xffe6b0, { emissive: 0xffb13b, emissiveIntensity: 3, roughness: 0.25 })
  };
}
