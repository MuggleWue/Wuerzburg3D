import { NOMINATIM_VIEWBOX } from '../config';
import type { SearchResult } from '../types';

interface NominatimResult {
  place_id?: number;
  osm_type?: string;
  osm_id?: number;
  lat?: string;
  lon?: string;
  display_name?: string;
  name?: string;
  type?: string;
}

export function parseNominatimResults(payload: unknown): SearchResult[] {
  if (!Array.isArray(payload)) return [];
  const results: SearchResult[] = [];
  for (const item of payload as NominatimResult[]) {
    const lat = Number(item.lat);
    const lng = Number(item.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !item.display_name) continue;
    results.push({
      id: `${item.osm_type ?? 'place'}-${item.osm_id ?? item.place_id ?? results.length}`,
      name: item.name || item.display_name.split(',')[0],
      displayName: item.display_name,
      type: item.type ?? 'place',
      position: { lng, lat },
    });
  }
  return results;
}

export class NominatimService {
  private readonly cache = new Map<string, SearchResult[]>();
  private lastRequestAt = 0;
  private queue: Promise<void> = Promise.resolve();

  constructor(private readonly fetchImpl: typeof fetch = fetch) {}

  async search(query: string, signal?: AbortSignal): Promise<SearchResult[]> {
    const normalized = query.trim();
    if (normalized.length < 3) return [];
    const key = normalized.toLocaleLowerCase('de');
    const cached = this.cache.get(key);
    if (cached) return cached;

    await this.throttle();
    const parameters = new URLSearchParams({
      q: normalized,
      format: 'jsonv2',
      limit: '5',
      'accept-language': 'de',
      bounded: '1',
      viewbox: NOMINATIM_VIEWBOX,
    });
    const response = await this.fetchImpl(`https://nominatim.openstreetmap.org/search?${parameters}`, {
      headers: { Accept: 'application/json' },
      signal,
    });
    if (!response.ok) throw new Error(`Ortssuche fehlgeschlagen (HTTP ${response.status}).`);
    const results = parseNominatimResults(await response.json());
    this.cache.set(key, results);
    return results;
  }

  private async throttle(): Promise<void> {
    const run = this.queue.then(async () => {
      const wait = Math.max(0, 1100 - (Date.now() - this.lastRequestAt));
      if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
      this.lastRequestAt = Date.now();
    });
    this.queue = run.catch(() => undefined);
    return run;
  }
}
