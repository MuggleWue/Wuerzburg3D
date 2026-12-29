import * as THREE from 'three';
import type { Landmark, LandmarkPhoto } from '../types';
import { isEditableTarget } from '../lib/geo';
import { CollisionWorld, cathedralBoundary, fortressBoundary, kaeppeleBoundary, neumuensterBoundary, panoramaBoundary, residenceBoundary } from './collision';

interface InteriorCallbacks {
  onExit: () => void;
  onCaption: (photo: LandmarkPhoto | null) => void;
  onLoadingChange: (loading: boolean) => void;
  onError: (message: string) => void;
  onPanoramaChange: (mode: 'room' | 'panorama') => void;
}

interface PhotoPanel {
  group: THREE.Group;
  plane: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  photo: LandmarkPhoto;
}

const MOVEMENT_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'ShiftLeft', 'ShiftRight',
]);

export class InteriorViewer {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private roomGroup: THREE.Group | null = null;
  private panoramaGroup: THREE.Group | null = null;
  private panoramaMaterial: THREE.MeshBasicMaterial | null = null;
  private collision: CollisionWorld | null = null;
  private roomCollision: CollisionWorld | null = null;
  private panoramaCollision: CollisionWorld | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private landmark: Landmark | null = null;
  private photoPanels: PhotoPanel[] = [];
  private active = false;
  private mode: 'room' | 'panorama' = 'room';
  private frame = 0;
  private lastFrame = 0;
  private yaw = 0;
  private pitch = 0;
  private readonly keys = new Set<string>();
  private touchPoint: { x: number; y: number } | null = null;
  private currentCaptionId: string | null = null;

  constructor(
    private readonly container: HTMLElement,
    private readonly callbacks: InteriorCallbacks,
  ) {}

  isOpen(): boolean {
    return this.active;
  }

  async open(landmark: Landmark): Promise<void> {
    this.close();
    this.landmark = landmark;
    this.active = true;
    this.mode = 'room';
    this.yaw = 0;
    this.pitch = 0;
    this.lastFrame = 0;
    this.currentCaptionId = null;
    this.keys.clear();
    this.callbacks.onLoadingChange(true);

    try {
      const width = this.container.clientWidth || window.innerWidth;
      const height = this.container.clientHeight || window.innerHeight;
      this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.renderer.setSize(width, height);
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.15;
      this.canvas = this.renderer.domElement;
      this.canvas.tabIndex = 0;
      this.container.replaceChildren(this.canvas);

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x17242b);
      this.scene.fog = new THREE.Fog(0x17242b, 34, 95);
      this.camera = new THREE.PerspectiveCamera(72, width / height, 0.05, 220);
      this.camera.rotation.order = 'YXZ';
      this.camera.position.set(0, 1.7, 4);
      this.roomGroup = new THREE.Group();
      this.panoramaGroup = new THREE.Group();
      this.scene.add(this.roomGroup, this.panoramaGroup);
      this.panoramaGroup.visible = false;
      this.photoPanels = [];
      this.panoramaMaterial = null;
      this.addLighting();
      this.buildModel(landmark);
      this.addListeners();
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.container);
      this.frame = requestAnimationFrame(this.animate);
      await this.loadTextures(landmark);
      if (!this.active || this.landmark?.id !== landmark.id) return;
      this.callbacks.onLoadingChange(false);
      this.canvas.focus();
    } catch (error) {
      this.close();
      throw error;
    }
  }

  close(): void {
    this.active = false;
    cancelAnimationFrame(this.frame);
    this.keys.clear();
    this.removeListeners();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (this.canvas && document.pointerLockElement === this.canvas) document.exitPointerLock();
    if (this.scene) {
      this.scene.traverse(object => {
        if (!(object instanceof THREE.Mesh)) return;
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          if ('map' in material && material.map instanceof THREE.Texture) material.map.dispose();
          material.dispose();
        }
      });
    }
    this.renderer?.dispose();
    this.renderer?.forceContextLoss();
    this.container.replaceChildren();
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.canvas = null;
    this.roomGroup = null;
    this.panoramaGroup = null;
    this.panoramaMaterial = null;
    this.collision = null;
    this.roomCollision = null;
    this.panoramaCollision = null;
    this.landmark = null;
    this.photoPanels = [];
    this.currentCaptionId = null;
    this.callbacks.onCaption(null);
    this.callbacks.onLoadingChange(false);
  }

  togglePanorama(): 'room' | 'panorama' | null {
    if (!this.landmark?.photos.some(photo => photo.panorama) || !this.camera || !this.roomGroup || !this.panoramaGroup) return null;
    this.mode = this.mode === 'room' ? 'panorama' : 'room';
    this.roomGroup.visible = this.mode === 'room';
    this.panoramaGroup.visible = this.mode === 'panorama';
    this.collision = this.mode === 'room' ? this.roomCollision : this.panoramaCollision;
    if (this.scene) this.scene.fog = this.mode === 'room' ? new THREE.Fog(0x17242b, 34, 95) : null;
    this.camera.position.set(0, 1.7, this.mode === 'room' ? 6 : 0);
    this.yaw = 0;
    this.pitch = 0;
    this.currentCaptionId = null;
    this.callbacks.onPanoramaChange(this.mode);
    this.updateCaption();
    return this.mode;
  }

  private buildModel(landmark: Landmark): void {
    if (landmark.model === 'residence') this.buildResidence(landmark);
    else if (landmark.model === 'cathedral') this.buildCathedral(landmark);
    else if (landmark.model === 'fortress') this.buildFortress(landmark);
    else if (landmark.model === 'neumuenster') this.buildNeumuenster(landmark);
    else if (landmark.model === 'kaeppele') this.buildKaeppele(landmark);
    else throw new Error('Für diesen Ort ist kein Innenraum-Modell vorhanden');
  }

  private buildResidence(landmark: Landmark): void {
    this.roomCollision = new CollisionWorld(residenceBoundary);
    this.collision = this.roomCollision;
    this.createHallShell(16, 56, 7, -21, 0xd8c7aa, 0x6f4f35);
    if (this.camera) this.camera.position.set(0, 1.7, 4);

    for (const z of [-7, -21, -35]) {
      const doorWidth = 3.2;
      const doorHeight = 4.6;
      const segmentWidth = (16 - doorWidth) / 2;
      const offset = doorWidth / 2 + segmentWidth / 2;
      this.addBox(segmentWidth, 7, 0.28, 0xd8c7aa, -offset, 3.5, z, true);
      this.addBox(segmentWidth, 7, 0.28, 0xd8c7aa, offset, 3.5, z, true);
      this.addBox(doorWidth, 7 - doorHeight, 0.28, 0xd8c7aa, 0, doorHeight + (7 - doorHeight) / 2, z);
      this.addCylinder(0.2, 0.24, doorHeight, 0xb78a4a, -2.05, doorHeight / 2, z, true);
      this.addCylinder(0.2, 0.24, doorHeight, 0xb78a4a, 2.05, doorHeight / 2, z, true);
    }

    const positions = [
      { x: -4.8, z: -6.82, rotation: 0 },
      { x: 4.8, z: -20.82, rotation: 0 },
      { x: -4.8, z: -34.82, rotation: 0 },
      { x: 0, z: -48.82, rotation: 0 },
    ];
    landmark.photos.forEach((photo, index) => {
      const position = positions[index % positions.length];
      this.addPhotoPanel(photo, position.x, 3.35, position.z, position.rotation, 5.6, 3.2);
    });
    for (const z of [0, -14, -28, -42]) {
      this.addPointLight(0xffe2b0, 32, 20, 0, 6.2, z);
      this.addBox(3.2, 0.45, 0.85, 0x6c4630, z === -14 || z === -42 ? -5.8 : 5.8, 0.23, z, true);
    }
  }

  private buildCathedral(landmark: Landmark): void {
    this.roomCollision = new CollisionWorld(cathedralBoundary);
    this.collision = this.roomCollision;
    this.createHallShell(18, 44, 12, 0, 0xc7b99e, 0x75685a);
    if (this.camera) this.camera.position.set(0, 1.7, 17.5);

    const carpet = new THREE.Mesh(
      new THREE.PlaneGeometry(2.5, 37),
      new THREE.MeshStandardMaterial({ color: 0x6f2728, roughness: 1, side: THREE.DoubleSide }),
    );
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(0, 0.018, 0.5);
    this.roomGroup?.add(carpet);

    for (const z of [12, 6, 0, -6, -12]) {
      for (const x of [-5.8, 5.8]) {
        this.addCylinder(0.42, 0.52, 9, 0xb7a88e, x, 4.5, z, true);
        this.addBox(1.25, 0.35, 1.25, 0x9b8d76, x, 0.18, z);
      }
      this.addBox(18, 0.28, 0.38, 0x8d7356, 0, 10.8, z);
      this.addPointLight(0xffe7c2, 38, 24, 0, 10.2, z);
    }
    for (const z of [12, 7, 2, -3, -8]) {
      for (const x of [-3.6, 3.6]) this.addBox(4.2, 0.85, 0.75, 0x5d3b27, x, 0.43, z, true);
    }
    this.addBox(4.2, 1.25, 1.5, 0xd6c7ab, 0, 0.63, -18.5, true);
    this.addBox(4.8, 0.18, 1.8, 0x8f2f35, 0, 1.32, -18.5);

    const positions = [
      { x: -8.82, y: 4.5, z: 10, rotation: Math.PI / 2 },
      { x: 8.82, y: 4.5, z: 0, rotation: -Math.PI / 2 },
      { x: -8.82, y: 4.5, z: -10, rotation: Math.PI / 2 },
      { x: 0, y: 4.5, z: -21.82, rotation: 0 },
    ];
    landmark.photos.forEach((photo, index) => {
      const position = positions[index % positions.length];
      this.addPhotoPanel(photo, position.x, position.y, position.z, position.rotation, 7, 4.5);
    });
  }

  private buildFortress(landmark: Landmark): void {
    this.roomCollision = new CollisionWorld(fortressBoundary);
    this.collision = this.roomCollision;
    this.panoramaCollision = new CollisionWorld(panoramaBoundary);
    if (this.camera) this.camera.position.set(0, 1.7, 6);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(12, 64),
      new THREE.MeshStandardMaterial({ color: 0x807464, roughness: 1, side: THREE.DoubleSide }),
    );
    floor.rotation.x = -Math.PI / 2;
    this.roomGroup?.add(floor);
    const ceiling = new THREE.Mesh(
      new THREE.CircleGeometry(12, 64),
      new THREE.MeshStandardMaterial({ color: 0xb9aa8d, roughness: 1, side: THREE.DoubleSide }),
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 10;
    this.roomGroup?.add(ceiling);
    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(12, 12, 10, 64, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xc4b398, roughness: 1, side: THREE.BackSide }),
    );
    wall.position.y = 5;
    this.roomGroup?.add(wall);

    for (let index = 0; index < 8; index += 1) {
      const angle = index * Math.PI / 4;
      const x = Math.sin(angle) * 8.5;
      const z = Math.cos(angle) * 8.5;
      this.addCylinder(0.34, 0.46, 8, 0xa69278, x, 4, z, true);
    }
    this.addBox(2.5, 1.05, 1.3, 0xd2c2a5, 0, 0.53, -4, true);
    this.addPointLight(0xffdfae, 45, 24, 0, 8.5, 0);

    const regularPhotos = landmark.photos.filter(photo => !photo.panorama);
    regularPhotos.forEach((photo, index) => {
      const angle = index * Math.PI / 2;
      this.addPhotoPanel(
        photo,
        Math.sin(angle) * 11.72,
        3.6,
        Math.cos(angle) * 11.72,
        0,
        5.5,
        3.4,
        true,
      );
    });

    this.panoramaMaterial = new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, toneMapped: false });
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(80, 64, 32), this.panoramaMaterial);
    this.panoramaGroup?.add(sphere);
  }

  private buildNeumuenster(landmark: Landmark): void {
    this.roomCollision = new CollisionWorld(neumuensterBoundary);
    this.collision = this.roomCollision;
    this.createHallShell(22, 56, 18, 0, 0xd9ccb5, 0x75685a);
    if (this.camera) this.camera.position.set(0, 1.7, 23);

    for (const z of [18, 10, 2, -10, -18]) {
      for (const x of [-7.4, 7.4]) {
        this.addCylinder(0.48, 0.62, 12, 0xc4b498, x, 6, z, true);
        this.addBox(1.5, 0.4, 1.5, 0xa3937c, x, 0.2, z);
      }
      this.addBox(22, 0.35, 0.45, 0x9b8263, 0, 13.2, z);
      this.addPointLight(0xffe5b5, 42, 25, 0, 12, z);
    }
    for (const z of [14, 9, 4, -2, -8]) {
      for (const x of [-4.1, 4.1]) this.addBox(4.6, 0.9, 0.85, 0x5d3b27, x, 0.45, z, true);
    }
    for (const x of [-5.8, 5.8]) {
      for (const z of [-5.8, 5.8]) this.addCylinder(0.72, 0.86, 14, 0xb9a37f, x, 7, z, true);
    }
    this.addBox(5.2, 1.3, 1.8, 0xd6c7ab, 0, 0.65, -24.5, true);
    this.addBox(5.8, 0.2, 2.1, 0x8f2f35, 0, 1.4, -24.5);

    const positions = [
      { x: -10.82, y: 4.4, z: 16, rotation: Math.PI / 2, width: 6.4, height: 4.2 },
      { x: 10.82, y: 4.4, z: 8, rotation: -Math.PI / 2, width: 6.4, height: 4.2 },
      { x: -10.82, y: 4.4, z: -8, rotation: Math.PI / 2, width: 6.4, height: 4.2 },
      { x: 0, y: 5, z: -27.82, rotation: 0, width: 7, height: 4.8 },
      { x: 10.82, y: 3.8, z: 22, rotation: -Math.PI / 2, width: 4.1, height: 6.6 },
    ];
    landmark.photos.forEach((photo, index) => {
      const position = positions[index % positions.length];
      this.addPhotoPanel(photo, position.x, position.y, position.z, position.rotation, position.width, position.height);
    });
  }

  private buildKaeppele(landmark: Landmark): void {
    this.roomCollision = new CollisionWorld(kaeppeleBoundary);
    this.collision = this.roomCollision;
    if (this.camera) this.camera.position.set(0, 1.7, 7);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(11, 64),
      new THREE.MeshStandardMaterial({ color: 0x8a7964, roughness: 0.9, side: THREE.DoubleSide }),
    );
    floor.rotation.x = -Math.PI / 2;
    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(11, 11, 10, 64, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xe5dcc8, roughness: 0.92, side: THREE.BackSide }),
    );
    wall.position.y = 5;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(11, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xe9dfc9, roughness: 0.9, side: THREE.BackSide }),
    );
    dome.position.y = 10;
    this.roomGroup?.add(floor, wall, dome);

    for (let index = 0; index < 8; index += 1) {
      const angle = index * Math.PI / 4;
      const x = Math.sin(angle) * 8.2;
      const z = Math.cos(angle) * 8.2;
      this.addCylinder(0.34, 0.48, 8.5, 0xc7b28a, x, 4.25, z, true);
    }
    for (const z of [1.5, 4.5, 7.5]) {
      for (const x of [-3.4, 3.4]) this.addBox(3.8, 0.85, 0.75, 0x6a442c, x, 0.43, z, true);
    }
    this.addBox(3.2, 1.15, 1.5, 0xd8c39a, 0, 0.58, -5.5, true);
    this.addBox(3.8, 0.22, 1.8, 0xb68a3e, 0, 1.25, -5.5);
    for (const z of [-4, 3]) this.addPointLight(0xffdfae, 48, 24, 0, 9, z);

    landmark.photos.forEach((photo, index) => {
      const angle = index * Math.PI * 2 / landmark.photos.length;
      const partialPanorama = photo.id === 'kaeppele-partial-panorama';
      const organ = photo.id === 'kaeppele-organ';
      this.addPhotoPanel(
        photo,
        Math.sin(angle) * 10.72,
        3.8,
        Math.cos(angle) * 10.72,
        0,
        partialPanorama ? 7.4 : organ ? 3.2 : 5.2,
        partialPanorama ? 3.1 : organ ? 4.5 : 3.5,
        true,
      );
    });
  }

  private createHallShell(width: number, depth: number, height: number, centerZ: number, wallColor: number, floorColor: number): void {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      new THREE.MeshStandardMaterial({ color: floorColor, roughness: 0.92, side: THREE.DoubleSide }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, centerZ);
    this.roomGroup?.add(floor);
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      new THREE.MeshStandardMaterial({ color: wallColor, roughness: 1, side: THREE.DoubleSide }),
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, height, centerZ);
    this.roomGroup?.add(ceiling);

    const wallMaterial = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.96, side: THREE.DoubleSide });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(width, height), wallMaterial);
    back.position.set(0, height / 2, centerZ - depth / 2);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(width, height), wallMaterial);
    front.position.set(0, height / 2, centerZ + depth / 2);
    front.rotation.y = Math.PI;
    const left = new THREE.Mesh(new THREE.PlaneGeometry(depth, height), wallMaterial);
    left.position.set(-width / 2, height / 2, centerZ);
    left.rotation.y = Math.PI / 2;
    const right = new THREE.Mesh(new THREE.PlaneGeometry(depth, height), wallMaterial);
    right.position.set(width / 2, height / 2, centerZ);
    right.rotation.y = -Math.PI / 2;
    this.roomGroup?.add(back, front, left, right);
  }

  private addPhotoPanel(
    photo: LandmarkPhoto,
    x: number,
    y: number,
    z: number,
    rotationY: number,
    width: number,
    height: number,
    lookAtCenter = false,
  ): void {
    if (!this.roomGroup) return;
    const group = new THREE.Group();
    group.position.set(x, y, z);
    if (lookAtCenter) group.lookAt(new THREE.Vector3(0, y, 0));
    else group.rotation.y = rotationY;
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.3, height + 0.3, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x3b2d22, roughness: 0.72 }),
    );
    const material = new THREE.MeshStandardMaterial({ color: 0x8f867a, roughness: 0.82, side: THREE.DoubleSide });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    plane.position.z = 0.09;
    plane.userData.photo = photo;
    const plaque = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.22, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xc99b55, roughness: 0.55 }),
    );
    plaque.position.set(0, -height / 2 - 0.35, 0.1);
    group.add(frame, plane, plaque);
    this.roomGroup.add(group);
    this.photoPanels.push({ group, plane, photo });
  }

  private addBox(
    width: number,
    height: number,
    depth: number,
    color: number,
    x: number,
    y: number,
    z: number,
    collide = false,
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, depth),
      new THREE.MeshStandardMaterial({ color, roughness: 0.88 }),
    );
    mesh.position.set(x, y, z);
    this.roomGroup?.add(mesh);
    if (collide) this.roomCollision?.addBox(x, z, width, depth);
    return mesh;
  }

  private addCylinder(
    radiusTop: number,
    radiusBottom: number,
    height: number,
    color: number,
    x: number,
    y: number,
    z: number,
    collide = false,
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(radiusTop, radiusBottom, height, 20),
      new THREE.MeshStandardMaterial({ color, roughness: 0.9 }),
    );
    mesh.position.set(x, y, z);
    this.roomGroup?.add(mesh);
    if (collide) this.roomCollision?.addBox(x, z, radiusBottom * 2, radiusBottom * 2);
    return mesh;
  }

  private addLighting(): void {
    if (!this.scene) return;
    const hemisphere = new THREE.HemisphereLight(0xfff1d6, 0x4b4038, 2.1);
    const directional = new THREE.DirectionalLight(0xfff4df, 2.4);
    directional.position.set(6, 14, 8);
    this.scene.add(hemisphere, directional);
  }

  private addPointLight(color: number, intensity: number, distance: number, x: number, y: number, z: number): void {
    const light = new THREE.PointLight(color, intensity, distance, 2);
    light.position.set(x, y, z);
    this.roomGroup?.add(light);
  }

  private async loadTextures(landmark: Landmark): Promise<void> {
    if (!this.renderer) return;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    let failures = 0;
    const tasks = this.photoPanels.map(async panel => {
      try {
        const texture = await loader.loadAsync(panel.photo.imageUrl);
        if (!this.active || this.landmark?.id !== landmark.id) {
          texture.dispose();
          return;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = Math.min(8, this.renderer?.capabilities.getMaxAnisotropy() ?? 1);
        panel.plane.material.map = texture;
        panel.plane.material.color.set(0xffffff);
        panel.plane.material.needsUpdate = true;
      } catch {
        failures += 1;
      }
    });
    const panorama = landmark.photos.find(photo => photo.panorama);
    if (panorama && this.panoramaMaterial) {
      tasks.push((async () => {
        try {
          const texture = await loader.loadAsync(panorama.imageUrl);
          if (!this.active || this.landmark?.id !== landmark.id) {
            texture.dispose();
            return;
          }
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.mapping = THREE.UVMapping;
          if (this.panoramaMaterial) {
            this.panoramaMaterial.map = texture;
            this.panoramaMaterial.needsUpdate = true;
          }
        } catch {
          failures += 1;
        }
      })());
    }
    await Promise.all(tasks);
    if (failures > 0 && this.active) {
      this.callbacks.onError(`${failures} Foto${failures === 1 ? '' : 's'} konnten nicht geladen werden. Der Raum bleibt begehbar.`);
    }
  }

  private readonly animate = (now: number): void => {
    if (!this.active || !this.renderer || !this.scene || !this.camera) return;
    const delta = this.lastFrame === 0 ? 0 : Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    const turn = Number(this.keys.has('ArrowLeft')) - Number(this.keys.has('ArrowRight'));
    this.yaw += turn * 1.7 * delta;
    const forward = Number(this.keys.has('KeyW') || this.keys.has('ArrowUp')) - Number(this.keys.has('KeyS') || this.keys.has('ArrowDown'));
    const strafe = Number(this.keys.has('KeyD')) - Number(this.keys.has('KeyA'));
    if (forward !== 0 || strafe !== 0) {
      const length = Math.hypot(forward, strafe);
      const running = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      const distance = (running ? 6 : 3.1) * delta;
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      const dx = (-sin * forward / length + cos * strafe / length) * distance;
      const dz = (-cos * forward / length - sin * strafe / length) * distance;
      const nextX = this.camera.position.x + dx;
      const nextZ = this.camera.position.z + dz;
      if (this.collision?.isWalkable(nextX, this.camera.position.z)) this.camera.position.x = nextX;
      if (this.collision?.isWalkable(this.camera.position.x, nextZ)) this.camera.position.z = nextZ;
    }
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
    this.updateCaption();
    this.renderer.render(this.scene, this.camera);
    this.frame = requestAnimationFrame(this.animate);
  };

  private updateCaption(): void {
    if (!this.camera || !this.landmark) return;
    if (this.mode === 'panorama') {
      const panorama = this.landmark.photos.find(photo => photo.panorama) ?? null;
      const id = panorama?.id ?? null;
      if (id !== this.currentCaptionId) {
        this.currentCaptionId = id;
        this.callbacks.onCaption(panorama);
      }
      return;
    }
    let nearest: PhotoPanel | null = null;
    let nearestDistance = Number.POSITIVE_INFINITY;
    for (const panel of this.photoPanels) {
      const position = panel.group.position;
      const distance = Math.hypot(
        this.camera.position.x - position.x,
        this.camera.position.y - position.y,
        this.camera.position.z - position.z,
      );
      if (distance < nearestDistance) {
        nearest = panel;
        nearestDistance = distance;
      }
    }
    const photo = nearest && nearestDistance < 5 ? nearest.photo : null;
    const id = photo?.id ?? null;
    if (id !== this.currentCaptionId) {
      this.currentCaptionId = id;
      this.callbacks.onCaption(photo);
    }
  }

  private resize(): void {
    if (!this.renderer || !this.camera) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width === 0 || height === 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private addListeners(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    document.addEventListener('mousemove', this.onMouseMove);
    if (!this.canvas) return;
    this.canvas.addEventListener('click', this.onCanvasClick);
    this.canvas.addEventListener('touchstart', this.onTouchStart, { passive: false });
    this.canvas.addEventListener('touchmove', this.onTouchMove, { passive: false });
    this.canvas.addEventListener('touchend', this.onTouchEnd);
  }

  private removeListeners(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    document.removeEventListener('mousemove', this.onMouseMove);
    if (!this.canvas) return;
    this.canvas.removeEventListener('click', this.onCanvasClick);
    this.canvas.removeEventListener('touchstart', this.onTouchStart);
    this.canvas.removeEventListener('touchmove', this.onTouchMove);
    this.canvas.removeEventListener('touchend', this.onTouchEnd);
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (!this.active || isEditableTarget(event.target)) return;
    if (event.code === 'Escape') {
      event.preventDefault();
      this.callbacks.onExit();
      return;
    }
    if (event.code === 'KeyP') {
      event.preventDefault();
      this.togglePanorama();
      return;
    }
    if (!MOVEMENT_KEYS.has(event.code)) return;
    event.preventDefault();
    this.keys.add(event.code);
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
  };

  private readonly onMouseMove = (event: MouseEvent): void => {
    if (!this.active || !this.canvas || document.pointerLockElement !== this.canvas) return;
    this.yaw -= event.movementX * 0.002;
    this.pitch = THREE.MathUtils.clamp(this.pitch - event.movementY * 0.002, -1.25, 1.25);
  };

  private readonly onCanvasClick = (event: MouseEvent): void => {
    if (!this.active || !this.canvas || !this.camera) return;
    if (this.mode === 'room') {
      const bounds = this.canvas.getBoundingClientRect();
      const pointer = new THREE.Vector2(
        (event.clientX - bounds.left) / bounds.width * 2 - 1,
        -(event.clientY - bounds.top) / bounds.height * 2 + 1,
      );
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(pointer, this.camera);
      const hit = raycaster.intersectObjects(this.photoPanels.map(panel => panel.plane), false)[0];
      const photo = hit?.object.userData.photo as LandmarkPhoto | undefined;
      if (photo) {
        this.currentCaptionId = photo.id;
        this.callbacks.onCaption(photo);
      }
    }
    if (window.matchMedia('(pointer: fine)').matches) {
      try {
        const result = this.canvas.requestPointerLock() as unknown;
        if (result instanceof Promise) result.catch(() => undefined);
      } catch {
        return;
      }
    }
  };

  private readonly onTouchStart = (event: TouchEvent): void => {
    if (!this.active || event.touches.length !== 1) return;
    const touch = event.touches[0];
    this.touchPoint = { x: touch.clientX, y: touch.clientY };
    event.preventDefault();
  };

  private readonly onTouchMove = (event: TouchEvent): void => {
    if (!this.active || !this.touchPoint || event.touches.length !== 1) return;
    const touch = event.touches[0];
    const dx = touch.clientX - this.touchPoint.x;
    const dy = touch.clientY - this.touchPoint.y;
    this.yaw -= dx * 0.004;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.004, -1.25, 1.25);
    this.touchPoint = { x: touch.clientX, y: touch.clientY };
    event.preventDefault();
  };

  private readonly onTouchEnd = (): void => {
    this.touchPoint = null;
  };
}
