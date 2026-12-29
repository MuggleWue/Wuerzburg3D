import { describe, expect, it } from 'vitest';
import coverage from '../src/data/generated/coverage.json';
import boundary from '../public/data/wuerzburg-boundary.json';
import simulation from '../public/data/wuerzburg-simulation.json';
import { WUERZBURG_BOUNDS } from '../src/config';
import { distanceMetres } from '../src/lib/geo';

function positions(coordinates: unknown): number[][] {
  if (!Array.isArray(coordinates)) return [];
  if (coordinates.length >= 2 && typeof coordinates[0] === 'number' && typeof coordinates[1] === 'number') return [coordinates];
  return coordinates.flatMap(child => positions(child));
}

describe('Würzburg coverage', () => {
  it('uses the verified independent-city boundary', () => {
    expect(coverage.relation).toBe(62464);
    expect(coverage.adminLevel).toBe(6);
    expect(coverage.municipalCode).toBe('09663000');
    expect(coverage.areaSquareKilometres).toBeGreaterThan(80);
    expect(coverage.areaSquareKilometres).toBeLessThan(95);
    expect(coverage.coversConfiguredBounds).toBe(true);
    expect(coverage.boundaryRings).toBeGreaterThan(0);
  });

  it('contains every boundary position inside the configured map bounds', () => {
    expect(coverage.configuredBounds).toEqual(WUERZBURG_BOUNDS);
    const feature = boundary.features[0];
    expect(feature.geometry.type).toBe('MultiPolygon');
    const points = positions(feature.geometry.coordinates);
    expect(points.length).toBeGreaterThan(20);
    for (const [lng, lat] of points) {
      expect(lng).toBeGreaterThanOrEqual(WUERZBURG_BOUNDS[0][0]);
      expect(lng).toBeLessThanOrEqual(WUERZBURG_BOUNDS[1][0]);
      expect(lat).toBeGreaterThanOrEqual(WUERZBURG_BOUNDS[0][1]);
      expect(lat).toBeLessThanOrEqual(WUERZBURG_BOUNDS[1][1]);
    }
  });

  it('provides city-wide walking and tree data beyond the centre', () => {
    expect(simulation.footways).toHaveLength(1000);
    expect(simulation.trees).toHaveLength(600);
    const centre = { lng: 9.9305, lat: 49.7913 };
    const outerWays = simulation.footways.filter(way => distanceMetres(centre, { lng: way.path[0][0], lat: way.path[0][1] }) > 3000);
    const outerTrees = simulation.trees.filter(tree => distanceMetres(centre, tree) > 3000);
    expect(outerWays.length).toBeGreaterThan(100);
    expect(outerTrees.length).toBeGreaterThan(100);
  });
});

describe('tram simulation data', () => {
  it('keeps only currently active routes in the default service set', () => {
    expect(coverage.activeTramRefs).toEqual(['4', '5', '53', '54']);
    expect(coverage.suspendedTramRefs).toEqual(['1', '3']);
    expect(simulation.tramRoutes.filter(route => route.active).every(route => ['4', '5', '53', '54'].includes(route.ref))).toBe(true);
    expect(simulation.tramRoutes.some(route => route.ref === '2' && route.active)).toBe(false);
  });

  it('has continuous routes and ordered stops for every relation', () => {
    expect(simulation.tramRoutes.length).toBeGreaterThanOrEqual(10);
    for (const route of simulation.tramRoutes) {
      expect(route.path.length).toBeGreaterThan(2);
      expect(route.length).toBeGreaterThan(500);
      expect(route.stops.length).toBeGreaterThan(0);
      for (let index = 1; index < route.stops.length; index += 1) {
        expect(route.stops[index].distance).toBeGreaterThanOrEqual(route.stops[index - 1].distance);
      }
      expect(route.stops[route.stops.length - 1].distance).toBeLessThanOrEqual(route.length + 1);
    }
  });
});
