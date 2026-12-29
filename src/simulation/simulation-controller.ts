import { GeoJSONSource, Map } from 'maplibre-gl';
import type { FeatureCollection, Geometry } from 'geojson';
import { clamp } from '../lib/geo';
import type { Season, Weather } from '../types';
import { featureCollection } from './geometry';
import {
  advancePerson,
  advanceTram,
  buildPersonFeatures,
  buildRouteFeatures,
  buildStopFeatures,
  buildStreetlightFeatures,
  buildTramFeatures,
  buildTreeFeatures,
  createPeople,
  createTrams,
} from './model';
import type {
  AgentFeature,
  LightFeature,
  Person,
  SimulationData,
  Tram,
  VehicleMode,
} from './model';

export interface SimulationStats {
  people: number;
  trams: number;
  gtN: number;
  gtF: number;
  activeRoutes: number;
  suspendedRoutes: number;
  enabled: boolean;
  revision: number;
}

interface SimulationControllerOptions {
  onStats?: (stats: SimulationStats) => void;
}

const EMPTY = featureCollection([]);
const LAYER_IDS = [
  'simulation-routes',
  'simulation-stops',
  'simulation-stop-labels',
  'simulation-trees',
  'simulation-light-glow',
  'simulation-light-core',
  'simulation-people',
  'simulation-trams',
  'simulation-tram-labels',
];

export class SimulationController {
  private data: SimulationData | undefined;
  private people: Person[] = [];
  private trams: Tram[] = [];
  private streetlights: LightFeature[] = [];
  private frame = 0;
  private lastTime = 0;
  private accumulator = 0;
  private running = false;
  private enabled = true;
  private showSuspended = false;
  private vehicleMode: VehicleMode = 'mixed';
  private nightFactor = 0;
  private season: Season = 'summer';
  private weather: Weather = 'clear';
  private revision = 0;

  constructor(private readonly map: Map, private readonly options: SimulationControllerOptions = {}) {}

  async start(): Promise<void> {
    if (this.data) {
      this.resume();
      return;
    }
    const response = await fetch('/data/wuerzburg-simulation.json');
    if (!response.ok) throw new Error(`Simulationsdaten konnten nicht geladen werden (${response.status})`);
    const data = await response.json() as SimulationData;
    if (!Array.isArray(data.tramRoutes) || !Array.isArray(data.footways) || !Array.isArray(data.trees)) {
      throw new Error('Simulationsdaten haben ein ungültiges Format');
    }
    this.data = data;
    this.people = createPeople(data);
    this.trams = createTrams(data, this.showSuspended, this.vehicleMode);
    this.streetlights = buildStreetlightFeatures(data);
    this.addLayers();
    this.updateStaticData();
    this.renderDynamic();
    this.resume();
  }

  pause(): void {
    this.running = false;
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  resume(): void {
    if (!this.data || !this.enabled || this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.accumulator = 0;
    this.frame = requestAnimationFrame(this.tick);
  }

  destroy(): void {
    this.pause();
    for (const id of [...LAYER_IDS].reverse()) {
      if (this.map.getLayer(id)) this.map.removeLayer(id);
    }
    for (const id of ['simulation-routes', 'simulation-stops', 'simulation-trees', 'simulation-lights', 'simulation-people', 'simulation-trams', 'simulation-tram-labels']) {
      if (this.map.getSource(id)) this.map.removeSource(id);
    }
    this.data = undefined;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    for (const id of LAYER_IDS) {
      if (this.map.getLayer(id)) {
        this.map.setLayoutProperty(id, 'visibility', enabled ? 'visible' : 'none');
      }
    }
    if (enabled) this.resume();
    else this.pause();
    this.emitStats();
  }

  setShowSuspended(show: boolean): void {
    this.showSuspended = show;
    if (!this.data) return;
    this.trams = createTrams(this.data, show, this.vehicleMode);
    this.updateStaticData();
    this.renderDynamic();
  }

  setVehicleMode(mode: VehicleMode): void {
    this.vehicleMode = mode;
    if (!this.data) return;
    this.trams = createTrams(this.data, this.showSuspended, mode);
    this.renderDynamic();
  }

  setEnvironment(season: Season, weather: Weather, nightFactor: number): void {
    const treesChanged = season !== this.season || weather !== this.weather;
    this.season = season;
    this.weather = weather;
    this.nightFactor = clamp(nightFactor, 0, 1);
    if (!this.data) return;
    if (treesChanged) this.setSourceData('simulation-trees', featureCollection(buildTreeFeatures(this.data.trees, season, weather)));
    this.setSourceData('simulation-lights', featureCollection(this.streetlights.map(light => ({
      ...light,
      properties: { opacity: this.nightFactor },
    }))));
    this.renderDynamic();
  }

  getStats(): SimulationStats {
    return {
      people: this.people.length,
      trams: this.trams.length,
      gtN: this.trams.filter(tram => tram.vehicleType === 'GT-N').length,
      gtF: this.trams.filter(tram => tram.vehicleType === 'GT-F').length,
      activeRoutes: this.data?.tramRoutes.filter(route => route.active).length ?? 0,
      suspendedRoutes: this.showSuspended ? this.data?.tramRoutes.filter(route => !route.active).length ?? 0 : 0,
      enabled: this.enabled,
      revision: this.revision,
    };
  }

  private readonly tick = (time: number): void => {
    if (!this.running) return;
    const delta = Math.min((time - this.lastTime) / 1000, 0.5);
    this.lastTime = time;
    this.accumulator += delta;
    if (this.accumulator >= 0.2) {
      const step = this.accumulator;
      this.accumulator = 0;
      for (const person of this.people) advancePerson(person, step);
      for (const tram of this.trams) advanceTram(tram, step);
      this.revision += 1;
      this.renderDynamic();
    }
    this.frame = requestAnimationFrame(this.tick);
  };

  private addLayers(): void {
    const source = (id: string): void => {
      this.map.addSource(id, { type: 'geojson', data: EMPTY });
    };
    source('simulation-routes');
    source('simulation-stops');
    source('simulation-trees');
    source('simulation-lights');
    source('simulation-people');
    source('simulation-trams');
    source('simulation-tram-labels');

    this.map.addLayer({
      id: 'simulation-routes',
      type: 'line',
      source: 'simulation-routes',
      layout: { 'line-cap': 'round', 'line-join': 'round', visibility: this.enabled ? 'visible' : 'none' },
      paint: {
        'line-color': ['get', 'colour'],
        'line-width': ['interpolate', ['linear'], ['zoom'], 11, 1, 16, 3],
        'line-opacity': ['get', 'opacity'],
      },
    });
    this.map.addLayer({
      id: 'simulation-stops',
      type: 'circle',
      source: 'simulation-stops',
      layout: { visibility: this.enabled ? 'visible' : 'none' },
      paint: {
        'circle-color': ['get', 'colour'],
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 2, 16, 5],
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 1,
      },
    });
    this.map.addLayer({
      id: 'simulation-stop-labels',
      type: 'symbol',
      source: 'simulation-stops',
      minzoom: 15,
      layout: {
        visibility: this.enabled ? 'visible' : 'none',
        'text-field': ['get', 'name'],
        'text-size': 10,
        'text-offset': [0, 1.2],
        'text-optional': true,
      },
      paint: { 'text-color': '#263746', 'text-halo-color': '#ffffff', 'text-halo-width': 1.2 },
    });
    this.addExtrusionLayer('simulation-trees', 'simulation-trees');
    this.map.addLayer({
      id: 'simulation-light-glow',
      type: 'circle',
      source: 'simulation-lights',
      layout: { visibility: this.enabled ? 'visible' : 'none' },
      paint: {
        'circle-color': '#ffd78a',
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 5, 17, 18],
        'circle-opacity': ['*', ['get', 'opacity'], 0.18],
        'circle-blur': 0.8,
      },
    });
    this.map.addLayer({
      id: 'simulation-light-core',
      type: 'circle',
      source: 'simulation-lights',
      layout: { visibility: this.enabled ? 'visible' : 'none' },
      paint: {
        'circle-color': '#fff1b8',
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 1, 17, 3],
        'circle-opacity': ['get', 'opacity'],
      },
    });
    this.addExtrusionLayer('simulation-people', 'simulation-people');
    this.addExtrusionLayer('simulation-trams', 'simulation-trams');
    this.map.addLayer({
      id: 'simulation-tram-labels',
      type: 'symbol',
      source: 'simulation-tram-labels',
      layout: {
        visibility: this.enabled ? 'visible' : 'none',
        'text-field': ['get', 'label'],
        'text-size': 11,
        'text-offset': [0, -1.8],
        'text-allow-overlap': false,
      },
      paint: {
        'text-color': ['get', 'colour'],
        'text-halo-color': '#ffffff',
        'text-halo-width': 1.5,
      },
    });
  }

  private addExtrusionLayer(id: string, source: string): void {
    this.map.addLayer({
      id,
      type: 'fill-extrusion',
      source,
      layout: { visibility: this.enabled ? 'visible' : 'none' },
      paint: {
        'fill-extrusion-base': ['get', 'base'],
        'fill-extrusion-height': ['get', 'height'],
        'fill-extrusion-color': ['get', 'color'],
        'fill-extrusion-opacity': ['get', 'opacity'],
        'fill-extrusion-vertical-gradient': false,
      },
    });
  }

  private updateStaticData(): void {
    if (!this.data) return;
    this.setSourceData('simulation-routes', featureCollection(buildRouteFeatures(this.data, this.showSuspended)));
    this.setSourceData('simulation-stops', featureCollection(buildStopFeatures(this.data, this.showSuspended)));
    this.setSourceData('simulation-trees', featureCollection(buildTreeFeatures(this.data.trees, this.season, this.weather)));
    this.setSourceData('simulation-lights', featureCollection(this.streetlights.map(light => ({
      ...light,
      properties: { opacity: this.nightFactor },
    }))));
  }

  private renderDynamic(): void {
    if (!this.data) return;
    const people = this.people.flatMap(buildPersonFeatures);
    const tramResults = this.trams.map(tram => buildTramFeatures(tram, this.nightFactor));
    const trams: AgentFeature[] = tramResults.flatMap(result => result.features);
    this.setSourceData('simulation-people', featureCollection(people));
    this.setSourceData('simulation-trams', featureCollection(trams));
    this.setSourceData('simulation-tram-labels', featureCollection(tramResults.map(result => result.label)));
    this.emitStats();
  }

  private setSourceData(id: string, data: FeatureCollection<Geometry>): void {
    const source = this.map.getSource(id) as GeoJSONSource | undefined;
    source?.setData(data);
  }

  private emitStats(): void {
    this.options.onStats?.(this.getStats());
  }
}
