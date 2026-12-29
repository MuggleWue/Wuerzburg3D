import { BAVARIA_ELEVATION_API } from '../config';
import type { LngLat } from '../types';

interface ElevationResponse {
  srid?: number;
  coords?: unknown;
}

export function parseBavariaElevation(payload: unknown): number | null {
  if (!payload || typeof payload !== 'object') return null;
  const response = payload as ElevationResponse;
  if (response.srid !== 4326 || !Array.isArray(response.coords)) return null;
  const first = response.coords[0];
  if (!Array.isArray(first)) return null;
  const elevation = first[2];
  return typeof elevation === 'number' && Number.isFinite(elevation) ? elevation : null;
}

export class ElevationService {
  private readonly cache = new Map<string, number>();
  private readonly pending = new Map<string, Promise<number | null>>();

  constructor(
    private readonly fallback: (position: LngLat) => number | null = () => null,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async getElevation(position: LngLat): Promise<number | null> {
    const key = `${position.lng.toFixed(5)},${position.lat.toFixed(5)}`;
    const cached = this.cache.get(key);
    if (cached !== undefined) return cached;
    const existing = this.pending.get(key);
    if (existing) return existing;

    const request = this.request(position, key);
    this.pending.set(key, request);
    const result = await request;
    this.pending.delete(key);
    return result;
  }

  private async request(position: LngLat, key: string): Promise<number | null> {
    try {
      const url = `${BAVARIA_ELEVATION_API}/${position.lng.toFixed(7)}/${position.lat.toFixed(7)}`;
      const response = await this.fetchImpl(url, { headers: { Accept: 'application/json' } });
      if (!response.ok) return this.fallback(position);
      const elevation = parseBavariaElevation(await response.json());
      if (elevation === null) return this.fallback(position);
      this.cache.set(key, elevation);
      return elevation;
    } catch {
      return this.fallback(position);
    }
  }
}
