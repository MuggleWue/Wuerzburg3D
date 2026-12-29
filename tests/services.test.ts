import { describe, expect, it, vi } from 'vitest';
import { ElevationService, parseBavariaElevation } from '../src/services/elevation-service';
import { MapillaryService, createMapillaryTileUrl, parseMapillaryImage } from '../src/services/mapillary-service';
import { NominatimService, parseNominatimResults } from '../src/services/nominatim-service';

describe('elevation service', () => {
  it('parses Bavarian DHHN2016 responses', () => {
    expect(parseBavariaElevation({ srid: 4326, coords: [[9.93, 49.79, 174.8]] })).toBe(174.8);
    expect(parseBavariaElevation({ srid: 4326, coords: [[9.93, 49.79, null]] })).toBeNull();
    expect(parseBavariaElevation({ srid: 3857, coords: [] })).toBeNull();
    expect(parseBavariaElevation(null)).toBeNull();
  });

  it('caches identical coordinates and deduplicates requests', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ srid: 4326, coords: [[9.93, 49.79, 174.8]] }), { status: 200 }));
    const service = new ElevationService(() => null, fetchMock as typeof fetch);
    const position = { lng: 9.93, lat: 49.79 };
    const [first, second] = await Promise.all([service.getElevation(position), service.getElevation(position)]);
    expect(first).toBe(174.8);
    expect(second).toBe(174.8);
    expect(await service.getElevation(position)).toBe(174.8);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('uses terrain fallback when the Bavarian service fails', async () => {
    const service = new ElevationService(() => 123.4, vi.fn(async () => new Response('', { status: 503 })) as typeof fetch);
    expect(await service.getElevation({ lng: 9.93, lat: 49.79 })).toBe(123.4);
  });
});

describe('Mapillary service', () => {
  it('encodes vector-tile tokens and parses numeric image IDs', () => {
    expect(createMapillaryTileUrl('MLY|a b')).toContain('access_token=MLY%7Ca%20b');
    expect(parseMapillaryImage({ id: 12345 })?.id).toBe('12345');
    expect(parseMapillaryImage({})).toBeNull();
  });

  it('uses an Authorization header instead of putting the token in entity URLs', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ data: [] }), { status: 200 }));
    const service = new MapillaryService(fetchMock as typeof fetch);
    service.setToken('secret-token');
    expect(await service.fetchNearbyImage({ lng: 9.93, lat: 49.79 })).toBeNull();
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).not.toContain('secret-token');
    expect(init.headers).toMatchObject({ Authorization: 'OAuth secret-token' });
  });
});

describe('Nominatim service', () => {
  it('parses valid results and rejects incomplete coordinates', () => {
    const results = parseNominatimResults([
      { osm_type: 'way', osm_id: 42, lat: '49.79', lon: '9.93', display_name: 'Dom, Würzburg', name: 'Dom', type: 'church' },
      { lat: 'invalid', lon: '9.93', display_name: 'Invalid' },
    ]);
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ id: 'way-42', name: 'Dom', position: { lng: 9.93, lat: 49.79 } });
  });

  it('bounds searches to Würzburg and caches results', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify([]), { status: 200 }));
    const service = new NominatimService(fetchMock as typeof fetch);
    expect(await service.search('Dom')).toEqual([]);
    expect(await service.search('Dom')).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const url = String((fetchMock.mock.calls[0] as unknown as [string])[0]);
    expect(url).toContain('bounded=1');
    expect(url).toContain('viewbox=');
  });
});
