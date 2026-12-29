import { describe, expect, it } from 'vitest';
import { distanceMetres } from '../src/lib/geo';
import { getPathMetrics, positionOnPath, rectanglePolygon } from '../src/simulation/geometry';
import {
  VEHICLE_SPECS,
  advancePerson,
  advanceTram,
  buildPersonFeatures,
  buildStopFeatures,
  buildTramFeatures,
  buildTreeFeatures,
  createPeople,
  createTrams,
} from '../src/simulation/model';
import type { Footway, SimulationData, TramRoute } from '../src/simulation/model';

const footway: Footway = {
  id: 1,
  highway: 'footway',
  name: 'Testweg',
  path: [[9.93, 49.79], [9.94, 49.79], [9.94, 49.8]],
  length: 0,
};
footway.length = getPathMetrics(footway.path).total;

function route(id: number, ref: string, active: boolean): TramRoute {
  const path: [number, number][] = [[9.93, 49.79], [9.94, 49.79], [9.94, 49.8]];
  const length = getPathMetrics(path).total;
  return {
    id,
    ref,
    name: `${ref} Test`,
    from: 'A',
    to: 'B',
    colour: '#ff0000',
    active,
    path,
    length,
    stops: [
      { id: 10, name: 'Start', lng: 9.93, lat: 49.79, distance: 0 },
      { id: 11, name: 'Mitte', lng: 9.935, lat: 49.79, distance: length / 2 },
      { id: 12, name: 'Ende', lng: 9.94, lat: 49.8, distance: length },
    ],
  };
}

const data: SimulationData = {
  metadata: {
    relation: 62464,
    areaSquareKilometres: 87.59,
    activeTramRefs: ['4'],
    suspendedTramRefs: ['1'],
    footwayCount: 1,
    treeCount: 1,
  },
  footways: [footway],
  trees: [{ id: 2, lng: 9.93, lat: 49.79, height: 12 }],
  tramRoutes: [route(1, '4', true), route(2, '1', false)],
};

describe('metric simulation geometry', () => {
  it('samples real path distance and segment bearings', () => {
    const metrics = getPathMetrics(footway.path);
    expect(metrics.total).toBeGreaterThan(800);
    expect(positionOnPath(footway.path, 0).bearing).toBeCloseTo(90, 5);
    expect(positionOnPath(footway.path, metrics.total).bearing).toBeCloseTo(0, 5);
    expect(positionOnPath(footway.path, metrics.total / 2).position.lng).toBeCloseTo(9.94, 5);
  });

  it('builds rectangles with the requested length and width in metres', () => {
    const ring = rectanglePolygon({ lng: 9.93, lat: 49.79 }, 37, 28.81, 2.4);
    const point = (index: number): { lng: number; lat: number } => ({ lng: ring[index][0], lat: ring[index][1] });
    expect(distanceMetres(point(0), point(1))).toBeCloseTo(2.4, 3);
    expect(distanceMetres(point(1), point(2))).toBeCloseTo(28.81, 3);
    expect(ring[0]).toEqual(ring[4]);
  });
});

describe('pedestrians', () => {
  it('creates deterministic people at walking speed and human scale', () => {
    const people = createPeople(data, 20);
    expect(people).toHaveLength(20);
    expect(createPeople(data, 20)).toEqual(people);
    for (const person of people) {
      expect(person.speed).toBeGreaterThanOrEqual(0.8);
      expect(person.speed).toBeLessThanOrEqual(1.55);
      const features = buildPersonFeatures(person);
      expect(features).toHaveLength(7);
      const height = Math.max(...features.map(feature => feature.properties.base + feature.properties.height));
      expect(height).toBeCloseTo(1.73 * person.scale, 8);
    }
  });

  it('moves along the footway and reverses at its endpoints', () => {
    const [person] = createPeople(data, 1);
    person.progress = footway.length - 0.01;
    person.direction = 1;
    advancePerson(person, 1);
    expect(person.progress).toBe(footway.length);
    expect(person.direction).toBe(-1);
  });
});

describe('trams', () => {
  it('uses the researched metric vehicle dimensions', () => {
    expect(VEHICLE_SPECS['GT-N']).toMatchObject({ length: 28.81, width: 2.4, height: 3.475, sections: 5 });
    expect(VEHICLE_SPECS['GT-F']).toMatchObject({ length: 36, width: 2.4, height: 3.5, sections: 5 });
  });

  it('filters suspended routes and supports a selectable vehicle type', () => {
    expect(createTrams(data, false, 'GT-N')).toHaveLength(1);
    expect(createTrams(data, true, 'GT-N')).toHaveLength(2);
    expect(createTrams(data, true, 'GT-N').every(tram => tram.vehicleType === 'GT-N')).toBe(true);
    expect(createTrams(data, true, 'GT-F').every(tram => tram.vehicleType === 'GT-F')).toBe(true);
  });

  it('stops at the next ordered stop and observes dwell time', () => {
    const [tram] = createTrams(data, false, 'GT-N');
    tram.progress = tram.route.stops[1].distance - 5;
    tram.speed = 10;
    tram.dwell = 0;
    advanceTram(tram, 1);
    expect(tram.progress).toBe(tram.route.stops[1].distance);
    expect(tram.dwell).toBe(5);
    advanceTram(tram, 1);
    expect(tram.dwell).toBe(4);
  });

  it('builds five-section vehicle geometry and night headlights', () => {
    const [tram] = createTrams(data, false, 'GT-N');
    const day = buildTramFeatures(tram, 0);
    const night = buildTramFeatures(tram, 1);
    expect(day.features.length).toBeGreaterThan(30);
    expect(day.label.properties.label).toBe('4');
    expect(day.features.at(-1)?.properties.opacity).toBe(0);
    expect(night.features.at(-1)?.properties.opacity).toBeGreaterThan(0);
  });

  it('combines line refs at shared stops in route order', () => {
    const active = buildStopFeatures(data, false);
    const all = buildStopFeatures(data, true);
    expect(active).toHaveLength(3);
    expect(all).toHaveLength(3);
    expect(all[0].properties.refs).toBe('4, 1');
    expect(all.map(stop => stop.properties.name)).toEqual(['Start', 'Mitte', 'Ende']);
  });
});

describe('vegetation', () => {
  it('changes tree crowns by season and adds snow caps', () => {
    const summer = buildTreeFeatures(data.trees, 'summer', 'clear');
    const autumn = buildTreeFeatures(data.trees, 'autumn', 'clear');
    const snow = buildTreeFeatures(data.trees, 'winter', 'snow');
    expect(summer).toHaveLength(2);
    expect(summer[1].properties.color).not.toBe(autumn[1].properties.color);
    expect(snow).toHaveLength(3);
    expect(snow[2].properties.color).toBe('#ffffff');
  });
});
