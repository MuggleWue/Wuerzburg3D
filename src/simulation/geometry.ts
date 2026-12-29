import type { Feature, FeatureCollection, Geometry } from 'geojson';
import { clamp, destination, distanceMetres, normalizeBearing } from '../lib/geo';
import type { LngLat } from '../types';

export type Coordinate = [number, number];

interface PathMetrics {
  cumulative: number[];
  total: number;
}

export interface PathSample {
  position: LngLat;
  bearing: number;
}

const metricsCache = new WeakMap<object, PathMetrics>();

export function getPathMetrics(path: readonly Coordinate[]): PathMetrics {
  const cached = metricsCache.get(path);
  if (cached) return cached;
  const cumulative = [0];
  for (let index = 1; index < path.length; index += 1) {
    const a = path[index - 1];
    const b = path[index];
    cumulative.push(cumulative[index - 1] + distanceMetres(
      { lng: a[0], lat: a[1] },
      { lng: b[0], lat: b[1] },
    ));
  }
  const metrics = { cumulative, total: cumulative[cumulative.length - 1] ?? 0 };
  metricsCache.set(path, metrics);
  return metrics;
}

export function positionOnPath(path: readonly Coordinate[], distance: number): PathSample {
  if (path.length === 0) return { position: { lng: 0, lat: 0 }, bearing: 0 };
  if (path.length === 1) return { position: { lng: path[0][0], lat: path[0][1] }, bearing: 0 };
  const metrics = getPathMetrics(path);
  const target = clamp(distance, 0, metrics.total);
  let low = 0;
  let high = metrics.cumulative.length - 1;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (metrics.cumulative[middle] < target) low = middle + 1;
    else high = middle;
  }
  const index = Math.max(1, low);
  const a = path[index - 1];
  const b = path[index];
  const start = metrics.cumulative[index - 1];
  const end = metrics.cumulative[index];
  const fraction = end === start ? 0 : (target - start) / (end - start);
  const position = {
    lng: a[0] + (b[0] - a[0]) * fraction,
    lat: a[1] + (b[1] - a[1]) * fraction,
  };
  const scale = Math.cos(position.lat * Math.PI / 180);
  const east = (b[0] - a[0]) * scale;
  const north = b[1] - a[1];
  return {
    position,
    bearing: normalizeBearing(Math.atan2(east, north) * 180 / Math.PI),
  };
}

export function offsetPosition(origin: LngLat, bearing: number, forwardMetres: number, rightMetres = 0): LngLat {
  const radians = normalizeBearing(bearing) * Math.PI / 180;
  return destination(
    origin,
    Math.sin(radians) * forwardMetres + Math.cos(radians) * rightMetres,
    Math.cos(radians) * forwardMetres - Math.sin(radians) * rightMetres,
  );
}

export function rectanglePolygon(center: LngLat, bearing: number, length: number, width: number): Coordinate[] {
  const halfLength = length / 2;
  const halfWidth = width / 2;
  const corners = [
    offsetPosition(center, bearing, halfLength, halfWidth),
    offsetPosition(center, bearing, halfLength, -halfWidth),
    offsetPosition(center, bearing, -halfLength, -halfWidth),
    offsetPosition(center, bearing, -halfLength, halfWidth),
  ];
  const ring = corners.map(point => [point.lng, point.lat] as Coordinate);
  ring.push([...ring[0]]);
  return ring;
}

export function regularPolygon(center: LngLat, radius: number, segments = 8): Coordinate[] {
  const ring: Coordinate[] = [];
  for (let index = 0; index < segments; index += 1) {
    const angle = index / segments * Math.PI * 2;
    const point = destination(center, Math.cos(angle) * radius, Math.sin(angle) * radius);
    ring.push([point.lng, point.lat]);
  }
  ring.push([...ring[0]]);
  return ring;
}

export function featureCollection(features: Feature[]): FeatureCollection<Geometry> {
  return { type: 'FeatureCollection', features };
}
