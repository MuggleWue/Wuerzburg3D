import type { LngLat } from '../types';

const EARTH_CIRCUMFERENCE_METRES = 40075016.686;
const METRES_PER_DEGREE_LATITUDE = 111320;

export function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

export function normalizeBearing(bearing: number): number {
  return ((bearing % 360) + 360) % 360;
}

export function destination(origin: LngLat, eastMetres: number, northMetres: number): LngLat {
  const latitudeRadians = origin.lat * Math.PI / 180;
  const longitudeScale = Math.max(0.01, Math.cos(latitudeRadians));
  return {
    lng: origin.lng + eastMetres / (METRES_PER_DEGREE_LATITUDE * longitudeScale),
    lat: origin.lat + northMetres / METRES_PER_DEGREE_LATITUDE,
  };
}

export function moveFromBearing(origin: LngLat, bearing: number, forwardMetres: number, strafeMetres = 0): LngLat {
  const radians = normalizeBearing(bearing) * Math.PI / 180;
  const east = Math.sin(radians) * forwardMetres + Math.cos(radians) * strafeMetres;
  const north = Math.cos(radians) * forwardMetres - Math.sin(radians) * strafeMetres;
  return destination(origin, east, north);
}

export function distanceMetres(a: LngLat, b: LngLat): number {
  const latitude = (a.lat + b.lat) * 0.5 * Math.PI / 180;
  const x = (b.lng - a.lng) * Math.PI / 180 * Math.cos(latitude);
  const y = (b.lat - a.lat) * Math.PI / 180;
  const earthRadius = EARTH_CIRCUMFERENCE_METRES / (2 * Math.PI);
  return Math.hypot(x, y) * earthRadius;
}

export function formatCoordinate(position: LngLat): string {
  const latitude = `${Math.abs(position.lat).toFixed(4)}° ${position.lat >= 0 ? 'N' : 'S'}`;
  const longitude = `${Math.abs(position.lng).toFixed(4)}° ${position.lng >= 0 ? 'O' : 'W'}`;
  return `${latitude.replace('.', ',')} · ${longitude.replace('.', ',')}`;
}

export function isEditableTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT' ||
    target.isContentEditable
  );
}
