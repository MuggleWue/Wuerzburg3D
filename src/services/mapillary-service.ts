import { MAPILLARY_GRAPH_API, MAPILLARY_TILES } from '../config';
import type { LngLat, MapillaryImage } from '../types';

const SESSION_KEY = 'wuerzburg3d.mapillary-token';
const IMAGE_FIELDS = 'id,geometry,captured_at,compass_angle,thumb_1024_url,thumb_2048_url,creator';

export function createMapillaryTileUrl(token: string): string {
  return `${MAPILLARY_TILES}?access_token=${encodeURIComponent(token)}`;
}

export function readSessionToken(): string {
  if (typeof sessionStorage === 'undefined') return '';
  return sessionStorage.getItem(SESSION_KEY) ?? '';
}

export function writeSessionToken(token: string): void {
  if (typeof sessionStorage === 'undefined') return;
  if (token) sessionStorage.setItem(SESSION_KEY, token);
  else sessionStorage.removeItem(SESSION_KEY);
}

export function parseMapillaryImage(payload: unknown): MapillaryImage | null {
  if (!payload || typeof payload !== 'object') return null;
  const candidate = payload as Partial<MapillaryImage>;
  if (typeof candidate.id !== 'string' && typeof candidate.id !== 'number') return null;
  return { ...candidate, id: String(candidate.id) } as MapillaryImage;
}

export class MapillaryService {
  private token = '';

  constructor(private readonly fetchImpl: typeof fetch = fetch) {}

  setToken(token: string): void {
    this.token = token.trim();
  }

  hasToken(): boolean {
    return this.token.length > 0;
  }

  async fetchNearbyImage(position: LngLat, radius = 50): Promise<MapillaryImage | null> {
    const parameters = new URLSearchParams({
      fields: IMAGE_FIELDS,
      lat: String(position.lat),
      lng: String(position.lng),
      radius: String(Math.min(50, Math.max(1, radius))),
      limit: '1',
    });
    const payload = await this.request(`${MAPILLARY_GRAPH_API}?${parameters}`);
    if (!payload || typeof payload !== 'object' || !Array.isArray((payload as { data?: unknown }).data)) return null;
    const images = (payload as { data: unknown[] }).data;
    return images.length > 0 ? parseMapillaryImage(images[0]) : null;
  }

  async fetchImage(id: string): Promise<MapillaryImage | null> {
    const parameters = new URLSearchParams({ fields: IMAGE_FIELDS });
    const payload = await this.request(`${MAPILLARY_GRAPH_API}/${encodeURIComponent(id)}?${parameters}`);
    return parseMapillaryImage(payload);
  }

  private async request(url: string): Promise<unknown> {
    if (!this.token) throw new Error('Bitte zuerst einen Mapillary API-Token aktivieren.');
    const response = await this.fetchImpl(url, {
      headers: {
        Accept: 'application/json',
        Authorization: `OAuth ${this.token}`,
      },
    });
    if (!response.ok) throw new Error(`Mapillary-Anfrage fehlgeschlagen (HTTP ${response.status}).`);
    return response.json();
  }
}
