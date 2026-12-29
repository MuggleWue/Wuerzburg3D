import { mkdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const OVERPASS_URL = process.env.OVERPASS_URL ?? 'https://overpass-api.de/api/interpreter';
const CENTER = { lng: 9.9305, lat: 49.7913 };
const CONFIGURED_BOUNDS = [[9.68, 49.65], [10.12, 49.91]];
const ACTIVE_TRAM_REFS = new Set(['4', '5', '53', '54']);
const EARTH_RADIUS = 6371008.8;
const METRES_PER_DEGREE = 111320;

const QUERIES = {
  boundary: '[out:json][timeout:120]; rel(62464); out geom;',
  trams: '[out:json][timeout:180]; rel(62464); map_to_area -> .a; relation["route"="tram"](area.a); out geom;',
  footways: '[out:json][timeout:180]; rel(62464); map_to_area -> .a; way["highway"~"^(footway|pedestrian|path|steps)$"](area.a); out geom;',
  trees: '[out:json][timeout:180]; rel(62464); map_to_area -> .a; (node["natural"="tree"](area.a); node["railway"="tram_stop"](area.a);); out geom;',
};

function radians(degrees) {
  return degrees * Math.PI / 180;
}

function distanceMetres(a, b) {
  const lat1 = radians(a.lat);
  const lat2 = radians(b.lat);
  const deltaLat = lat2 - lat1;
  const deltaLng = radians(b.lng - a.lng);
  const value = Math.sin(deltaLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLng / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.sqrt(value));
}

function lineLength(points) {
  let length = 0;
  for (let index = 1; index < points.length; index += 1) {
    length += distanceMetres(
      { lng: points[index - 1][0], lat: points[index - 1][1] },
      { lng: points[index][0], lat: points[index][1] },
    );
  }
  return length;
}

function samePoint(a, b, tolerance = 0.000001) {
  return Math.abs(a[0] - b[0]) <= tolerance && Math.abs(a[1] - b[1]) <= tolerance;
}

function cleanPath(points) {
  return points.filter((point, index) => index === 0 || !samePoint(point, points[index - 1], 0));
}

function connectSegments(segments) {
  const remaining = segments.map(cleanPath).filter(segment => segment.length >= 2);
  const paths = [];
  while (remaining.length > 0) {
    const current = remaining.shift();
    let extended = true;
    while (extended && !samePoint(current[0], current[current.length - 1])) {
      extended = false;
      for (let index = 0; index < remaining.length; index += 1) {
        const candidate = remaining[index];
        const currentEnd = current[current.length - 1];
        const currentStart = current[0];
        if (samePoint(currentEnd, candidate[0])) {
          current.push(...candidate.slice(1));
        } else if (samePoint(currentEnd, candidate[candidate.length - 1])) {
          current.push(...candidate.reverse().slice(1));
        } else if (samePoint(currentStart, candidate[candidate.length - 1])) {
          current.unshift(...candidate.slice(0, -1));
        } else if (samePoint(currentStart, candidate[0])) {
          current.unshift(...candidate.reverse().slice(0, -1));
        } else {
          continue;
        }
        remaining.splice(index, 1);
        extended = true;
        break;
      }
    }
    if (samePoint(current[0], current[current.length - 1])) current[current.length - 1] = [...current[0]];
    paths.push(current);
  }
  return paths;
}

function projectedDistance(point, start, end) {
  const scale = Math.cos(radians(point[1]));
  const px = point[0] * scale;
  const py = point[1];
  const sx = start[0] * scale;
  const sy = start[1];
  const ex = end[0] * scale;
  const ey = end[1];
  const dx = ex - sx;
  const dy = ey - sy;
  if (dx === 0 && dy === 0) return Math.hypot(px - sx, py - sy);
  const t = Math.max(0, Math.min(1, ((px - sx) * dx + (py - sy) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (sx + t * dx), py - (sy + t * dy));
}

function simplifyPath(points, tolerance) {
  if (points.length <= 2) return points;
  let maximum = 0;
  let split = 0;
  for (let index = 1; index < points.length - 1; index += 1) {
    const distance = projectedDistance(points[index], points[0], points[points.length - 1]);
    if (distance > maximum) {
      maximum = distance;
      split = index;
    }
  }
  if (maximum <= tolerance) return [points[0], points[points.length - 1]];
  const left = simplifyPath(points.slice(0, split + 1), tolerance);
  const right = simplifyPath(points.slice(split), tolerance);
  return [...left.slice(0, -1), ...right];
}

function roundedPath(points, tolerance) {
  return simplifyPath(cleanPath(points), tolerance).map(point => [
    Number(point[0].toFixed(6)),
    Number(point[1].toFixed(6)),
  ]);
}

function projectOnPath(points, stop) {
  const scale = Math.cos(radians(stop.lat));
  let best = { perpendicular: Number.POSITIVE_INFINITY, distance: 0 };
  let travelled = 0;
  for (let index = 1; index < points.length; index += 1) {
    const a = points[index - 1];
    const b = points[index];
    const ax = (a[0] - stop.lng) * scale * METRES_PER_DEGREE;
    const ay = (a[1] - stop.lat) * METRES_PER_DEGREE;
    const bx = (b[0] - stop.lng) * scale * METRES_PER_DEGREE;
    const by = (b[1] - stop.lat) * METRES_PER_DEGREE;
    const dx = bx - ax;
    const dy = by - ay;
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lengthSquared));
    const perpendicular = Math.hypot(ax + t * dx, ay + t * dy);
    const segmentLength = distanceMetres({ lng: a[0], lat: a[1] }, { lng: b[0], lat: b[1] });
    if (perpendicular < best.perpendicular) best = { perpendicular, distance: travelled + t * segmentLength };
    travelled += segmentLength;
  }
  return best;
}

function ringArea(ring) {
  const latitude = ring.reduce((sum, point) => sum + point[1], 0) / ring.length;
  const longitude = ring[0][0];
  const scale = Math.cos(radians(latitude)) * METRES_PER_DEGREE;
  let area = 0;
  for (let index = 1; index < ring.length; index += 1) {
    const a = ring[index - 1];
    const b = ring[index];
    const ax = (a[0] - longitude) * scale;
    const ay = (a[1] - ring[0][1]) * METRES_PER_DEGREE;
    const bx = (b[0] - longitude) * scale;
    const by = (b[1] - ring[0][1]) * METRES_PER_DEGREE;
    area += ax * by - bx * ay;
  }
  return Math.abs(area / 2);
}

function sampleEvenly(items, maximum) {
  if (items.length <= maximum) return items;
  return Array.from({ length: maximum }, (_, index) => items[Math.floor(index * items.length / maximum)]);
}

function memberPath(member) {
  return (member.geometry ?? []).map(point => [point.lon, point.lat]);
}

function buildBoundary(data) {
  const relation = data.elements.find(element => element.type === 'relation' && element.id === 62464);
  if (!relation) throw new Error('Die Würzburg-Relation 62464 wurde nicht gefunden.');
  const segments = relation.members.filter(member => member.role === 'outer' && member.geometry).map(memberPath);
  const rings = connectSegments(segments).filter(ring => ring.length >= 4 && samePoint(ring[0], ring[ring.length - 1]));
  if (rings.length === 0) throw new Error('Aus der Stadtgrenze konnte kein geschlossener Ring gebildet werden.');
  const coordinates = rings.map(ring => [roundedPath(ring, 0.000001)]);
  const points = rings.flat();
  const longitudes = points.map(point => point[0]);
  const latitudes = points.map(point => point[1]);
  const bounds = [[Math.min(...longitudes), Math.min(...latitudes)], [Math.max(...longitudes), Math.max(...latitudes)]];
  const covered = points.every(([lng, lat]) =>
    lng >= CONFIGURED_BOUNDS[0][0] && lng <= CONFIGURED_BOUNDS[1][0] &&
    lat >= CONFIGURED_BOUNDS[0][1] && lat <= CONFIGURED_BOUNDS[1][1]
  );
  if (!covered) throw new Error('Die konfigurierten Kartengrenzen enthalten nicht das gesamte Stadtgebiet.');
  const area = rings.reduce((sum, ring) => sum + ringArea(ring), 0);
  const feature = {
    type: 'Feature',
    properties: {
      relation: 62464,
      name: relation.tags.name,
      adminLevel: Number(relation.tags.admin_level),
      municipalCode: relation.tags['de:amtlicher_gemeindeschluessel'],
    },
    geometry: { type: 'MultiPolygon', coordinates },
  };
  return {
    feature,
    metadata: {
      relation: 62464,
      name: relation.tags.name,
      adminLevel: Number(relation.tags.admin_level),
      municipalCode: relation.tags['de:amtlicher_gemeindeschluessel'],
      areaSquareKilometres: Number((area / 1000000).toFixed(2)),
      bounds,
      configuredBounds: CONFIGURED_BOUNDS,
      coversConfiguredBounds: covered,
      boundaryRings: rings.length,
    },
  };
}

function buildTramRoutes(data, stopCatalog) {
  const routes = [];
  for (const relation of data.elements.filter(element => element.type === 'relation')) {
    const segments = relation.members.filter(member => member.type === 'way' && member.role === '' && member.geometry).map(memberPath);
    const candidates = connectSegments(segments)
      .filter(candidate => candidate.length >= 2 && lineLength(candidate) > 500)
      .sort((a, b) => lineLength(b) - lineLength(a))
      .slice(0, 4)
      .map(candidate => {
        const stops = relation.members
          .filter(member => member.type === 'node' && member.role.includes('stop') && member.lat && member.lon)
          .map(member => {
            const stop = { lng: member.lon, lat: member.lat };
            const projection = projectOnPath(candidate, stop);
            const catalog = stopCatalog.get(member.ref);
            return {
              id: member.ref,
              name: catalog?.tags?.name ?? `Haltestelle ${member.ref}`,
              lng: member.lon,
              lat: member.lat,
              distance: Number(projection.distance.toFixed(2)),
              perpendicular: projection.perpendicular,
            };
          })
          .filter(stop => stop.perpendicular <= 140)
          .sort((a, b) => a.distance - b.distance);
        return { candidate, stops };
      })
      .sort((a, b) => b.stops.length - a.stops.length || lineLength(b.candidate) - lineLength(a.candidate));
    const selected = candidates[0];
    if (!selected) continue;
    const path = roundedPath(selected.candidate, 0.0000015);
    routes.push({
      id: relation.id,
      ref: relation.tags.ref ?? '',
      name: relation.tags.name ?? `Tram ${relation.tags.ref ?? relation.id}`,
      from: relation.tags.from ?? '',
      to: relation.tags.to ?? '',
      colour: relation.tags.colour ?? '#c4175b',
      active: ACTIVE_TRAM_REFS.has(relation.tags.ref ?? ''),
      path,
      length: Number(lineLength(path).toFixed(2)),
      stops: selected.stops.map(stop => ({
        id: stop.id,
        name: stop.name,
        lng: stop.lng,
        lat: stop.lat,
        distance: stop.distance,
      })),
    });
  }
  return routes.sort((a, b) => a.ref.localeCompare(b.ref, 'de', { numeric: true }) || a.id - b.id);
}

function buildFootways(data) {
  const ways = data.elements
    .filter(element => element.type === 'way' && element.geometry)
    .map(element => {
      const path = roundedPath(memberPath(element), 0.000003);
      return {
        id: element.id,
        highway: element.tags?.highway ?? 'footway',
        name: element.tags?.name ?? '',
        path,
        length: Number(lineLength(path).toFixed(2)),
      };
    })
    .filter(way => way.path.length >= 2 && way.length >= 20)
    .sort((a, b) => a.id - b.id);
  const central = ways.filter(way => distanceMetres(CENTER, { lng: way.path[0][0], lat: way.path[0][1] }) <= 3000);
  const outer = ways.filter(way => !central.includes(way));
  return [...sampleEvenly(central, 550), ...sampleEvenly(outer, 450)]
    .sort((a, b) => a.id - b.id);
}

function buildTrees(data) {
  const trees = data.elements
    .filter(element => element.type === 'node' && element.tags?.natural === 'tree')
    .map(element => {
      const taggedHeight = Number.parseFloat((element.tags.height ?? '').replace(',', '.'));
      return {
        id: element.id,
        lng: Number(element.lon.toFixed(6)),
        lat: Number(element.lat.toFixed(6)),
        height: Number((Number.isFinite(taggedHeight) && taggedHeight >= 2 && taggedHeight <= 40 ? taggedHeight : 5.5 + (element.id % 7) * 0.7).toFixed(2)),
      };
    })
    .sort((a, b) => a.id - b.id);
  const central = trees.filter(tree => distanceMetres(CENTER, tree) <= 3000);
  const outer = trees.filter(tree => !central.includes(tree));
  return [...sampleEvenly(central, 300), ...sampleEvenly(outer, 300)].sort((a, b) => a.id - b.id);
}

async function fetchOverpass(name, query) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const response = await fetch(OVERPASS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
        'User-Agent': 'Wuerzburg3D/0.2 (https://github.com/MuggleWue/Wuerzburg3D)',
      },
      body: new URLSearchParams({ data: query }),
    });
    if (response.ok) {
      const data = await response.json();
      if (data.remark) throw new Error(`Overpass ${name}: ${data.remark}`);
      return data;
    }
    if (attempt === 0 && (response.status === 429 || response.status >= 500)) {
      await new Promise(resolve => setTimeout(resolve, 60000));
      continue;
    }
    throw new Error(`Overpass ${name}: HTTP ${response.status}`);
  }
  throw new Error(`Overpass ${name}: kein Ergebnis`);
}

async function writeJson(relativePath, value, pretty = false) {
  const destination = path.join(ROOT, relativePath);
  await mkdir(path.dirname(destination), { recursive: true });
  const temporary = `${destination}.tmp`;
  await writeFile(temporary, `${JSON.stringify(value, null, pretty ? 2 : 0)}\n`);
  await rename(temporary, destination);
}

const boundaryData = await fetchOverpass('boundary', QUERIES.boundary);
await new Promise(resolve => setTimeout(resolve, 1100));
const tramData = await fetchOverpass('trams', QUERIES.trams);
await new Promise(resolve => setTimeout(resolve, 1100));
const footwayData = await fetchOverpass('footways', QUERIES.footways);
await new Promise(resolve => setTimeout(resolve, 1100));
const treeData = await fetchOverpass('trees', QUERIES.trees);

const boundary = buildBoundary(boundaryData);
const stopCatalog = new Map(treeData.elements.filter(element => element.type === 'node').map(element => [element.id, element]));
const tramRoutes = buildTramRoutes(tramData, stopCatalog);
if (tramRoutes.length === 0) throw new Error('Es konnten keine brauchbaren Tram-Linien gebildet werden.');
const footways = buildFootways(footwayData);
const trees = buildTrees(treeData);
const generatedAt = new Date().toISOString();
const metadata = {
  ...boundary.metadata,
  generatedAt,
  attribution: '© OpenStreetMap-Mitwirkende, ODbL 1.0',
  tramRouteCount: tramRoutes.length,
  tramRefs: [...new Set(tramRoutes.map(route => route.ref))].sort((a, b) => a.localeCompare(b, 'de', { numeric: true })),
  activeTramRefs: [...new Set(tramRoutes.filter(route => route.active).map(route => route.ref))].sort((a, b) => a.localeCompare(b, 'de', { numeric: true })),
  suspendedTramRefs: [...new Set(tramRoutes.filter(route => !route.active).map(route => route.ref))].sort((a, b) => a.localeCompare(b, 'de', { numeric: true })),
  footwayCount: footways.length,
  treeCount: trees.length,
};

await writeJson('public/data/wuerzburg-boundary.json', { type: 'FeatureCollection', features: [boundary.feature] });
await writeJson('public/data/wuerzburg-simulation.json', {
  metadata,
  tramRoutes,
  footways,
  trees,
});
await writeJson('src/data/generated/coverage.json', metadata, true);
console.log(JSON.stringify(metadata, null, 2));
