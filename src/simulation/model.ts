import type { Feature, LineString, Point, Polygon } from 'geojson';
import type { LngLat, Season, Weather } from '../types';
import { clamp, normalizeBearing } from '../lib/geo';
import { getPathMetrics, offsetPosition, positionOnPath, rectanglePolygon, regularPolygon } from './geometry';
import type { Coordinate } from './geometry';

export interface Footway {
  id: number;
  highway: string;
  name: string;
  path: Coordinate[];
  length: number;
}

export interface TreeSite {
  id: number;
  lng: number;
  lat: number;
  height: number;
}

export interface TramStop {
  id: number;
  name: string;
  lng: number;
  lat: number;
  distance: number;
}

export interface TramRoute {
  id: number;
  ref: string;
  name: string;
  from: string;
  to: string;
  colour: string;
  active: boolean;
  path: Coordinate[];
  length: number;
  stops: TramStop[];
}

export interface SimulationData {
  metadata: {
    relation: number;
    areaSquareKilometres: number;
    activeTramRefs: string[];
    suspendedTramRefs: string[];
    footwayCount: number;
    treeCount: number;
    [key: string]: unknown;
  };
  tramRoutes: TramRoute[];
  footways: Footway[];
  trees: TreeSite[];
}

export type VehicleType = 'GT-N' | 'GT-F';
export type VehicleMode = 'mixed' | VehicleType;

export interface VehicleSpec {
  length: number;
  width: number;
  height: number;
  sections: number;
  lowerColor: string;
  bodyColor: string;
  frontColor: string;
  windowColor: string;
  roofColor: string;
  roofEquipment: boolean;
}

export const VEHICLE_SPECS: Record<VehicleType, VehicleSpec> = {
  'GT-N': {
    length: 28.81,
    width: 2.4,
    height: 3.475,
    sections: 5,
    lowerColor: '#83aec7',
    bodyColor: '#f2f0e9',
    frontColor: '#f2f0e9',
    windowColor: '#172b38',
    roofColor: '#858d91',
    roofEquipment: true,
  },
  'GT-F': {
    length: 36,
    width: 2.4,
    height: 3.5,
    sections: 5,
    lowerColor: '#c4175b',
    bodyColor: '#f4f1eb',
    frontColor: '#17232d',
    windowColor: '#101d28',
    roofColor: '#515b63',
    roofEquipment: false,
  },
};

export interface Person {
  route: Footway;
  progress: number;
  direction: number;
  speed: number;
  phase: number;
  scale: number;
  jacket: string;
  trousers: string;
  skin: string;
}

export interface Tram {
  route: TramRoute;
  progress: number;
  direction: number;
  speed: number;
  dwell: number;
  vehicleType: VehicleType;
}

export interface AgentProperties {
  base: number;
  height: number;
  color: string;
  opacity: number;
}

export type AgentFeature = Feature<Polygon, AgentProperties>;
export type TramLabelFeature = Feature<Point, { label: string; colour: string }>;
export type RouteFeature = Feature<LineString, { ref: string; colour: string; opacity: number }>;
export type StopFeature = Feature<Point, { name: string; refs: string; colour: string }>;
export type LightFeature = Feature<Point, { opacity: number }>;

const JACKETS = ['#c95750', '#397c99', '#d5a33c', '#5f8767', '#826d96', '#d4cec2', '#35566d', '#b56d8a'];
const TROUSERS = ['#263746', '#3d4650', '#5b4c41', '#1f2d3d', '#66616b'];
const SKINS = ['#f0c8a0', '#d9a077', '#b97d56', '#8b5a3c', '#e8b98d', '#6f4632'];

function randomGenerator(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value += 0x6D2B79F5;
    let result = value;
    result = Math.imul(result ^ result >>> 15, result | 1);
    result ^= result + Math.imul(result ^ result >>> 7, result | 61);
    return ((result ^ result >>> 14) >>> 0) / 4294967296;
  };
}

function polygonFeature(ring: Coordinate[], properties: AgentProperties): AgentFeature {
  return {
    type: 'Feature',
    geometry: { type: 'Polygon', coordinates: [ring] },
    properties,
  };
}

export function createPeople(data: SimulationData, count = 120, seed = 62464): Person[] {
  if (data.footways.length === 0) return [];
  const random = randomGenerator(seed);
  return Array.from({ length: count }, () => {
    const route = data.footways[Math.floor(random() * data.footways.length)];
    return {
      route,
      progress: random() * getPathMetrics(route.path).total,
      direction: random() > 0.5 ? 1 : -1,
      speed: 0.8 + random() * 0.75,
      phase: random() * Math.PI * 2,
      scale: 0.88 + random() * 0.2,
      jacket: JACKETS[Math.floor(random() * JACKETS.length)],
      trousers: TROUSERS[Math.floor(random() * TROUSERS.length)],
      skin: SKINS[Math.floor(random() * SKINS.length)],
    };
  });
}

export function advancePerson(person: Person, deltaSeconds: number): void {
  const total = getPathMetrics(person.route.path).total;
  person.progress += person.speed * person.direction * deltaSeconds;
  person.phase += deltaSeconds * person.speed * 5.5;
  if (person.progress >= total) {
    person.progress = total;
    person.direction = -1;
  } else if (person.progress <= 0) {
    person.progress = 0;
    person.direction = 1;
  }
}

export function buildPersonFeatures(person: Person): AgentFeature[] {
  const sample = positionOnPath(person.route.path, person.progress);
  const bearing = normalizeBearing(sample.bearing + (person.direction < 0 ? 180 : 0));
  const scale = person.scale;
  const swing = Math.sin(person.phase) * 0.17 * scale;
  const features: AgentFeature[] = [];
  features.push(polygonFeature(regularPolygon(sample.position, 0.27 * scale), {
    base: 0.01, height: 0.02, color: '#000000', opacity: 0.18,
  }));
  for (const side of [-1, 1]) {
    const legCenter = offsetPosition(sample.position, bearing, swing * side, side * 0.11 * scale);
    features.push(polygonFeature(rectanglePolygon(legCenter, bearing, 0.3 * scale, 0.14 * scale), {
      base: 0, height: 0.82 * scale, color: person.trousers, opacity: 1,
    }));
  }
  features.push(polygonFeature(rectanglePolygon(sample.position, bearing, 0.3 * scale, 0.42 * scale), {
    base: 0.82 * scale, height: 0.63 * scale, color: person.jacket, opacity: 1,
  }));
  for (const side of [-1, 1]) {
    const armCenter = offsetPosition(sample.position, bearing, -swing * side * 0.75, side * 0.25 * scale);
    features.push(polygonFeature(rectanglePolygon(armCenter, bearing, 0.2 * scale, 0.12 * scale), {
      base: 0.86 * scale, height: 0.52 * scale, color: person.jacket, opacity: 1,
    }));
  }
  features.push(polygonFeature(regularPolygon(sample.position, 0.12 * scale), {
    base: 1.49 * scale, height: 0.24 * scale, color: person.skin, opacity: 1,
  }));
  return features;
}

export function createTrams(data: SimulationData, showSuspended: boolean, mode: VehicleMode): Tram[] {
  return data.tramRoutes
    .filter(route => showSuspended || route.active)
    .map((route, index) => ({
      route,
      progress: (index * 0.61803398875 % 1) * getPathMetrics(route.path).total,
      direction: 1,
      speed: 8.5 + (index % 4) * 1.1,
      dwell: index % 3,
      vehicleType: mode === 'mixed' ? (index % 4 === 0 ? 'GT-F' : 'GT-N') : mode,
    }));
}

export function advanceTram(tram: Tram, deltaSeconds: number): void {
  if (tram.dwell > 0) {
    tram.dwell = Math.max(0, tram.dwell - deltaSeconds);
    return;
  }
  const total = getPathMetrics(tram.route.path).total;
  const nextProgress = clamp(tram.progress + tram.speed * tram.direction * deltaSeconds, 0, total);
  const stops = tram.route.stops;
  const nextStop = tram.direction > 0
    ? stops.find(stop => stop.distance > tram.progress + 0.1)
    : [...stops].reverse().find(stop => stop.distance < tram.progress - 0.1);
  if (nextStop && (
    (tram.direction > 0 && nextProgress >= nextStop.distance) ||
    (tram.direction < 0 && nextProgress <= nextStop.distance)
  )) {
    tram.progress = nextStop.distance;
    tram.dwell = 4 + tram.route.id % 4;
    return;
  }
  if (nextProgress <= 0 || nextProgress >= total) {
    tram.progress = nextProgress;
    tram.direction *= -1;
    tram.dwell = 8;
    return;
  }
  tram.progress = nextProgress;
}

export function buildTramFeatures(tram: Tram, nightFactor: number): { features: AgentFeature[]; label: TramLabelFeature } {
  const spec = VEHICLE_SPECS[tram.vehicleType];
  const sample = positionOnPath(tram.route.path, tram.progress);
  const bearing = normalizeBearing(sample.bearing + (tram.direction < 0 ? 180 : 0));
  const features: AgentFeature[] = [];
  const gap = 0.5;
  const sectionLength = (spec.length - gap * (spec.sections - 1)) / spec.sections;
  const add = (ring: Coordinate[], base: number, height: number, color: string, opacity = 1): void => {
    features.push(polygonFeature(ring, { base, height, color, opacity }));
  };

  for (let section = 0; section < spec.sections; section += 1) {
    const offset = (section - (spec.sections - 1) / 2) * (sectionLength + gap);
    const center = offsetPosition(sample.position, bearing, offset);
    const body = rectanglePolygon(center, bearing, sectionLength, spec.width);
    add(body, 0.15, 0.25, spec.roofColor);
    add(body, 0.4, 0.85, spec.lowerColor);
    add(body, 1.25, 1.15, spec.windowColor);
    add(body, 2.4, spec.height - 2.62, spec.bodyColor);
    add(body, spec.height - 0.22, 0.22, spec.roofColor);

    const doorSide = section % 2 === 0 ? 1 : -1;
    const doorCenter = offsetPosition(center, bearing, 0, doorSide * (spec.width / 2 + 0.025));
    add(rectanglePolygon(doorCenter, bearing, 1.15, 0.07), 0.45, 1.9, spec.windowColor, 0.9);

    if (section === spec.sections - 1) {
      const frontCenter = offsetPosition(center, bearing, sectionLength / 2 + 0.03);
      add(rectanglePolygon(frontCenter, bearing, 0.18, spec.width * 0.98), 0.4, spec.height - 0.62, spec.frontColor);
    }
    if (spec.roofEquipment && (section === 1 || section === 3)) {
      add(rectanglePolygon(center, bearing, 2, 1.3), spec.height, 0.32, spec.roofColor);
    }
    if (section === 2) {
      add(rectanglePolygon(center, bearing, 1.5, 0.12), spec.height + (spec.roofEquipment ? 0.32 : 0), 0.5, spec.windowColor);
    }
  }

  for (const side of [-1, 1]) {
    const headlight = offsetPosition(sample.position, bearing, spec.length / 2 + 0.06, side * 0.75);
    add(regularPolygon(headlight, 0.11), 0.85, 0.22, '#fff3b0', nightFactor);
    const taillight = offsetPosition(sample.position, bearing, -spec.length / 2 - 0.06, side * 0.75);
    add(regularPolygon(taillight, 0.1), 0.85, 0.2, '#ff4b45', nightFactor * 0.85);
  }

  return {
    features,
    label: {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [sample.position.lng, sample.position.lat] },
      properties: {
        label: `${tram.route.ref}${tram.vehicleType === 'GT-F' ? ' · GT-F Test' : ''}`,
        colour: tram.route.colour,
      },
    },
  };
}

export function buildRouteFeatures(data: SimulationData, showSuspended: boolean): RouteFeature[] {
  return data.tramRoutes
    .filter(route => showSuspended || route.active)
    .map(route => ({
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: route.path },
      properties: { ref: route.ref, colour: route.colour, opacity: route.active ? 0.38 : 0.14 },
    }));
}

export function buildStopFeatures(data: SimulationData, showSuspended: boolean): StopFeature[] {
  const stops = new Map<number, { name: string; colour: string; geometry: Point; refs: Set<string> }>();
  for (const route of data.tramRoutes.filter(item => showSuspended || item.active)) {
    for (const stop of route.stops) {
      const existing = stops.get(stop.id);
      if (existing) existing.refs.add(route.ref);
      else {
        stops.set(stop.id, {
          name: stop.name,
          colour: route.colour,
          geometry: { type: 'Point', coordinates: [stop.lng, stop.lat] },
          refs: new Set([route.ref]),
        });
      }
    }
  }
  return [...stops.values()].map(stop => ({
    type: 'Feature',
    geometry: stop.geometry,
    properties: { name: stop.name, refs: [...stop.refs].join(', '), colour: stop.colour },
  }));
}

export function buildStreetlightFeatures(data: SimulationData, maximum = 240): LightFeature[] {
  const features: LightFeature[] = [];
  for (let index = 0; index < data.footways.length && features.length < maximum; index += 4) {
    const footway = data.footways[index];
    const sample = positionOnPath(footway.path, getPathMetrics(footway.path).total / 2);
    features.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [sample.position.lng, sample.position.lat] },
      properties: { opacity: 0 },
    });
  }
  return features;
}

const TREE_COLORS: Record<Season, string[]> = {
  spring: ['#8fca78', '#a8d98a', '#76b86b', '#c0dc8f'],
  summer: ['#3f7748', '#4f8752', '#5d9157', '#356b43'],
  autumn: ['#c67a32', '#d99a3d', '#a95832', '#dfb34f'],
  winter: ['#9aa7a4', '#b4bdbb', '#8b9695', '#c3cbca'],
};

function shadeColor(hex: string, factor: number): string {
  const value = Number.parseInt(hex.slice(1), 16);
  const red = Math.round((value >> 16) * factor);
  const green = Math.round((value >> 8 & 0xff) * factor);
  const blue = Math.round((value & 0xff) * factor);
  return `rgb(${red}, ${green}, ${blue})`;
}

export function buildTreeFeatures(trees: TreeSite[], season: Season, weather: Weather): AgentFeature[] {
  const features: AgentFeature[] = [];
  for (const tree of trees) {
    const center: LngLat = { lng: tree.lng, lat: tree.lat };
    const scale = tree.height / 6;
    features.push(polygonFeature(regularPolygon(center, 0.16 * scale), {
      base: 0,
      height: tree.height * 0.42,
      color: '#66503a',
      opacity: 1,
    }));
    const winter = season === 'winter';
    const radius = tree.height * (winter ? 0.18 : 0.27);
    let color = TREE_COLORS[season][tree.id % TREE_COLORS[season].length];
    if (weather === 'rain') color = shadeColor(color, 0.72);
    if (weather === 'snow') color = '#e7edf0';
    features.push(polygonFeature(regularPolygon(center, radius, 10), {
      base: tree.height * 0.35,
      height: tree.height * 0.65,
      color,
      opacity: weather === 'snow' ? 0.88 : winter ? 0.38 : 0.94,
    }));
    if (weather === 'snow') {
      features.push(polygonFeature(regularPolygon(center, radius * 0.82, 10), {
        base: tree.height * 0.88,
        height: 0.18,
        color: '#ffffff',
        opacity: 0.9,
      }));
    }
  }
  return features;
}
