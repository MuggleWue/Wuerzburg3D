import { LngLat as MapLibreLngLat } from 'maplibre-gl';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { EYE_HEIGHT_METRES, LOOK_AHEAD_METRES, RUN_SPEED_METRES_PER_SECOND, WALK_SPEED_METRES_PER_SECOND } from '../config';
import { clamp, distanceMetres, isEditableTarget, moveFromBearing, normalizeBearing } from '../lib/geo';
import type { ElevationService } from '../services/elevation-service';
import type { LngLat, WalkStatus } from '../types';

const MOVEMENT_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'ShiftLeft', 'ShiftRight',
]);

export class WalkController {
  private active = false;
  private readonly keys = new Set<string>();
  private frame = 0;
  private lastFrame = 0;
  private position: LngLat;
  private bearing = 0;
  private pitch = 0;
  private groundElevation: number | null = null;
  private lastElevationRequest = 0;
  private lastElevationPosition: LngLat | null = null;
  private elevationRequestId = 0;
  private touchPoint: { x: number; y: number } | null = null;

  constructor(
    private readonly map: MapLibreMap,
    private readonly elevationService: ElevationService,
    private readonly onStatus: (status: WalkStatus) => void,
  ) {
    const center = map.getCenter();
    this.position = { lng: center.lng, lat: center.lat };
  }

  isActive(): boolean {
    return this.active;
  }

  getStatus(): WalkStatus {
    return {
      position: { ...this.position },
      bearing: this.bearing,
      pitch: this.pitch,
      groundElevation: this.groundElevation,
    };
  }

  start(position?: LngLat, bearing?: number): void {
    if (this.active) return;
    const center = this.map.getCenter();
    this.position = position ?? { lng: center.lng, lat: center.lat };
    this.bearing = normalizeBearing(bearing ?? this.map.getBearing());
    this.pitch = 0;
    this.groundElevation = null;
    this.active = true;
    this.lastFrame = 0;
    this.keys.clear();
    this.setMapHandlersEnabled(false);
    this.map.setCenterClampedToGround(false);
    this.addListeners();
    this.updateGroundElevation(true);
    this.applyCamera();
    this.emitStatus();
    this.frame = requestAnimationFrame(this.loop);
    this.lockPointer();
  }

  stop(): void {
    if (!this.active) return;
    this.active = false;
    cancelAnimationFrame(this.frame);
    this.keys.clear();
    this.removeListeners();
    if (document.pointerLockElement === this.map.getCanvas()) document.exitPointerLock();
    this.setMapHandlersEnabled(true);
    this.map.setCenterClampedToGround(true);
    this.map.jumpTo({
      center: [this.position.lng, this.position.lat],
      zoom: Math.max(16, this.map.getZoom()),
      bearing: this.bearing,
      pitch: 60,
      elevation: this.groundElevation ?? undefined,
    });
    this.emitStatus();
  }

  teleport(position: LngLat, bearing?: number): void {
    this.position = { ...position };
    if (bearing !== undefined) this.bearing = normalizeBearing(bearing);
    this.groundElevation = null;
    if (this.active) {
      this.updateGroundElevation(true);
      this.applyCamera();
      this.emitStatus();
    }
  }

  setKey(code: string, pressed: boolean): void {
    if (!MOVEMENT_KEYS.has(code)) return;
    if (pressed) this.keys.add(code);
    else this.keys.delete(code);
  }

  lockPointer(): void {
    if (!this.active || !window.matchMedia('(pointer: fine)').matches) return;
    try {
      const result = this.map.getCanvas().requestPointerLock() as unknown;
      if (result instanceof Promise) result.catch(() => undefined);
    } catch {
      return;
    }
  }

  destroy(): void {
    this.stop();
  }

  private readonly loop = (now: number): void => {
    if (!this.active) return;
    const delta = this.lastFrame === 0 ? 0 : Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;

    const turnDirection = Number(this.keys.has('ArrowRight')) - Number(this.keys.has('ArrowLeft'));
    if (turnDirection !== 0) this.bearing = normalizeBearing(this.bearing + turnDirection * 75 * delta);

    const forward = Number(this.keys.has('KeyW') || this.keys.has('ArrowUp')) - Number(this.keys.has('KeyS') || this.keys.has('ArrowDown'));
    const strafe = Number(this.keys.has('KeyD')) - Number(this.keys.has('KeyA'));
    if (forward !== 0 || strafe !== 0) {
      const length = Math.hypot(forward, strafe);
      const running = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      const speed = running ? RUN_SPEED_METRES_PER_SECOND : WALK_SPEED_METRES_PER_SECOND;
      const distance = speed * delta;
      this.position = moveFromBearing(this.position, this.bearing, forward / length * distance, strafe / length * distance);
      this.updateGroundElevation(false);
    }

    this.applyCamera();
    this.emitStatus();
    this.frame = requestAnimationFrame(this.loop);
  };

  private applyCamera(): void {
    const terrainElevation = this.groundElevation ?? this.map.queryTerrainElevation(this.position) ?? 0;
    const eyeAltitude = terrainElevation + EYE_HEIGHT_METRES;
    const ahead = moveFromBearing(this.position, this.bearing, LOOK_AHEAD_METRES);
    const targetAltitude = eyeAltitude + Math.tan(this.pitch * Math.PI / 180) * LOOK_AHEAD_METRES;
    const options = this.map.calculateCameraOptionsFromTo(
      new MapLibreLngLat(this.position.lng, this.position.lat),
      eyeAltitude,
      new MapLibreLngLat(ahead.lng, ahead.lat),
      targetAltitude,
    );
    this.map.jumpTo(options);
  }

  private updateGroundElevation(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastElevationRequest < 900) return;
    if (!force && this.lastElevationPosition && distanceMetres(this.position, this.lastElevationPosition) < 1.5) return;
    this.lastElevationRequest = now;
    this.lastElevationPosition = { ...this.position };
    const requestId = ++this.elevationRequestId;
    const requestedPosition = { ...this.position };
    void this.elevationService.getElevation(requestedPosition).then(elevation => {
      if (!this.active || requestId !== this.elevationRequestId) return;
      if (elevation !== null) this.groundElevation = elevation;
      this.applyCamera();
      this.emitStatus();
    });
  }

  private emitStatus(): void {
    this.onStatus(this.getStatus());
  }

  private setMapHandlersEnabled(enabled: boolean): void {
    const handlers = [
      this.map.keyboard,
      this.map.boxZoom,
      this.map.doubleClickZoom,
      this.map.dragPan,
      this.map.dragRotate,
      this.map.scrollZoom,
      this.map.touchZoomRotate,
    ];
    for (const handler of handlers) {
      if (enabled) handler.enable();
      else handler.disable();
    }
  }

  private addListeners(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    document.addEventListener('mousemove', this.onMouseMove);
    const canvas = this.map.getCanvas();
    canvas.addEventListener('click', this.onCanvasClick);
    canvas.addEventListener('touchstart', this.onTouchStart, { passive: false });
    canvas.addEventListener('touchmove', this.onTouchMove, { passive: false });
    canvas.addEventListener('touchend', this.onTouchEnd);
  }

  private removeListeners(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    document.removeEventListener('mousemove', this.onMouseMove);
    const canvas = this.map.getCanvas();
    canvas.removeEventListener('click', this.onCanvasClick);
    canvas.removeEventListener('touchstart', this.onTouchStart);
    canvas.removeEventListener('touchmove', this.onTouchMove);
    canvas.removeEventListener('touchend', this.onTouchEnd);
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (!this.active || isEditableTarget(event.target)) return;
    if (!MOVEMENT_KEYS.has(event.code)) return;
    event.preventDefault();
    this.keys.add(event.code);
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
  };

  private readonly onMouseMove = (event: MouseEvent): void => {
    if (!this.active || document.pointerLockElement !== this.map.getCanvas()) return;
    this.bearing = normalizeBearing(this.bearing + event.movementX * 0.14);
    this.pitch = clamp(this.pitch - event.movementY * 0.12, -65, 65);
  };

  private readonly onCanvasClick = (): void => {
    this.lockPointer();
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
    const deltaX = touch.clientX - this.touchPoint.x;
    const deltaY = touch.clientY - this.touchPoint.y;
    this.bearing = normalizeBearing(this.bearing + deltaX * 0.22);
    this.pitch = clamp(this.pitch - deltaY * 0.18, -65, 65);
    this.touchPoint = { x: touch.clientX, y: touch.clientY };
    event.preventDefault();
  };

  private readonly onTouchEnd = (): void => {
    this.touchPoint = null;
  };
}
