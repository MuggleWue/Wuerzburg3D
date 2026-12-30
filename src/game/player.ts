import * as THREE from 'three';
import type { CollisionBox, CollisionWorld, WorldBounds } from './collision';

export class PlayerController {
  readonly position = new THREE.Vector3();
  yaw = 0.28;
  pitch = 0;
  enabled = false;
  private readonly keys = new Set<string>();
  private readonly forward = new THREE.Vector3();
  private readonly right = new THREE.Vector3();

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    private readonly element: HTMLElement,
    private readonly collision: CollisionWorld,
    private readonly bounds: WorldBounds,
    private readonly groundHeightAt: (x: number, z: number) => number,
    private readonly getDynamicColliders: () => CollisionBox[]
  ) {
    this.camera.rotation.order = 'YXZ';
    window.addEventListener('keydown', (event) => {
      if (!this.enabled) return;
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].includes(event.code)) {
        event.preventDefault();
        this.keys.add(event.code);
      }
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => this.keys.clear());
    document.addEventListener('mousemove', (event) => {
      if (!this.enabled || document.pointerLockElement !== this.element) return;
      this.yaw -= event.movementX * 0.0021;
      this.pitch -= event.movementY * 0.0021;
      this.pitch = THREE.MathUtils.clamp(this.pitch, -1.48, 1.48);
    });
  }

  reset(position: THREE.Vector3, yaw = 0.28): void {
    this.position.copy(position);
    this.position.y = this.groundHeightAt(position.x, position.z) + 1.65;
    this.yaw = yaw;
    this.pitch = 0;
    this.updateCamera(0, 0);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.keys.clear();
  }

  async requestPointerLock(): Promise<void> {
    if (document.pointerLockElement !== this.element) {
      await this.element.requestPointerLock();
    }
  }

  update(delta: number, elapsed: number): void {
    if (!this.enabled) return;
    const inputX = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    const inputZ = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const length = Math.hypot(inputX, inputZ);
    let moving = false;
    if (length > 0) {
      const normalizedX = inputX / length;
      const normalizedZ = inputZ / length;
      this.forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      this.right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const speed = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 7.2 : 4.35;
      const dx = (this.forward.x * normalizedZ + this.right.x * normalizedX) * speed * delta;
      const dz = (this.forward.z * normalizedZ + this.right.z * normalizedX) * speed * delta;
      const oldX = this.position.x;
      const oldZ = this.position.z;
      const result = this.collision.move(this.position, { x: dx, z: dz }, 0.38, this.bounds, this.getDynamicColliders());
      this.position.x = result.x;
      this.position.z = result.z;
      moving = Math.hypot(result.x - oldX, result.z - oldZ) > 0.0001;
    }
    const ground = this.groundHeightAt(this.position.x, this.position.z);
    this.position.y = THREE.MathUtils.lerp(this.position.y, ground + 1.65, Math.min(1, delta * 12));
    this.updateCamera(elapsed, moving ? 1 : 0);
  }

  private updateCamera(elapsed: number, moving: number): void {
    const bob = moving ? Math.sin(elapsed * 10) * 0.032 : 0;
    this.camera.position.set(this.position.x, this.position.y + bob, this.position.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
}
