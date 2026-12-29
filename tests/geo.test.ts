import { describe, expect, it } from 'vitest';
import { destination, distanceMetres, formatCoordinate, moveFromBearing, normalizeBearing } from '../src/lib/geo';

describe('geographic calculations', () => {
  const origin = { lng: 9.93, lat: 49.79 };

  it('moves north and east in metres', () => {
    const north = destination(origin, 0, 111.32);
    expect(north.lat).toBeCloseTo(49.791, 5);
    expect(north.lng).toBeCloseTo(origin.lng, 8);
    const east = destination(origin, 100, 0);
    expect(east.lng).toBeGreaterThan(origin.lng);
    expect(east.lat).toBeCloseTo(origin.lat, 8);
  });

  it('moves relative to compass bearing including strafing', () => {
    const north = moveFromBearing(origin, 0, 100);
    expect(north.lat).toBeGreaterThan(origin.lat);
    const east = moveFromBearing(origin, 90, 100);
    expect(east.lng).toBeGreaterThan(origin.lng);
    const rightOfNorth = moveFromBearing(origin, 0, 0, 100);
    expect(rightOfNorth.lng).toBeGreaterThan(origin.lng);
  });

  it('calculates symmetric distances and normalizes bearings', () => {
    const other = { lng: 9.93, lat: 49.791 };
    expect(distanceMetres(origin, other)).toBeCloseTo(111.32, 0);
    expect(distanceMetres(origin, other)).toBeCloseTo(distanceMetres(other, origin), 8);
    expect(normalizeBearing(-90)).toBe(270);
    expect(normalizeBearing(725)).toBe(5);
  });

  it('formats coordinates for the German UI', () => {
    expect(formatCoordinate(origin)).toBe('49,7900° N · 9,9300° O');
  });
});
