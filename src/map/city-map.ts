import { Map as MapLibreMap, ScaleControl } from 'maplibre-gl';
import type { FeatureCollection, Point } from 'geojson';
import { ATTRIBUTION, BAVARIA_DOP20_WMS, OPENFREEMAP_STYLE, TERRAIN_TILES, WUERZBURG_BOUNDS, WUERZBURG_CENTER } from '../config';
import { LANDMARKS } from '../data/landmarks';
import type { LayerKey, LngLat } from '../types';
import { createMapillaryTileUrl } from '../services/mapillary-service';

interface CityMapCallbacks {
  onReady?: () => void;
  onMove?: (position: LngLat, terrainElevation: number | null) => void;
  onLandmarkSelect?: (id: string) => void;
  onMapillarySelect?: (id: string) => void;
  onError?: (message: string) => void;
}

const MAPILLARY_LAYERS = ['mapillary-overview', 'mapillary-sequence', 'mapillary-image'];
const LANDMARK_LAYERS = ['wuerzburg-landmark-points', 'wuerzburg-landmark-labels'];
const BOUNDARY_LAYERS = ['wuerzburg-boundary-fill', 'wuerzburg-boundary-line'];

export class CityMap {
  readonly map: MapLibreMap;
  private ready = false;
  private mapillaryToken = '';
  private mapillaryEventsBound = false;
  private lastErrorAt = 0;
  private readonly layerState: Record<LayerKey, boolean> = {
    buildings: true,
    terrain: true,
    bavaria: false,
    boundary: true,
    landmarks: true,
    mapillary: false,
  };

  constructor(container: HTMLElement, private readonly callbacks: CityMapCallbacks = {}) {
    this.map = new MapLibreMap({
      container,
      style: OPENFREEMAP_STYLE,
      center: [...WUERZBURG_CENTER],
      zoom: 16,
      bearing: 38,
      pitch: 62,
      minZoom: 10,
      maxZoom: 20,
      maxPitch: 120,
      maxBounds: WUERZBURG_BOUNDS,
      centerClampedToGround: false,
      attributionControl: false,
    });
    this.map.addControl(new ScaleControl({ unit: 'metric' }), 'bottom-right');
    this.map.on('load', this.handleLoad);
    this.map.on('move', this.handleMove);
    this.map.on('error', this.handleError);
  }

  setLayerVisible(key: LayerKey, visible: boolean): void {
    this.layerState[key] = visible;
    if (!this.ready) return;
    if (key === 'terrain') {
      this.map.setTerrain(visible ? { source: 'wuerzburg-terrain', exaggeration: 1.15 } : null);
      return;
    }
    if (key === 'buildings') {
      for (const layer of ['building', 'building-3d']) {
        if (this.map.getLayer(layer)) this.map.setLayoutProperty(layer, 'visibility', visible ? 'visible' : 'none');
      }
      return;
    }
    if (key === 'bavaria') {
      this.map.setLayoutProperty('bavaria-dop20', 'visibility', visible ? 'visible' : 'none');
      return;
    }
    if (key === 'landmarks') {
      for (const layer of LANDMARK_LAYERS) this.map.setLayoutProperty(layer, 'visibility', visible ? 'visible' : 'none');
      return;
    }
    if (key === 'boundary') {
      for (const layer of BOUNDARY_LAYERS) {
        if (this.map.getLayer(layer)) this.map.setLayoutProperty(layer, 'visibility', visible ? 'visible' : 'none');
      }
      return;
    }
    for (const layer of MAPILLARY_LAYERS) {
      if (this.map.getLayer(layer)) this.map.setLayoutProperty(layer, 'visibility', visible ? 'visible' : 'none');
    }
  }

  setMapillaryToken(token: string): void {
    this.mapillaryToken = token.trim();
    if (!this.ready) return;
    this.removeMapillaryLayers();
    if (this.mapillaryToken) this.addMapillaryLayers();
  }

  flyTo(position: LngLat, zoom = 17): void {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.map.flyTo({
      center: [position.lng, position.lat],
      zoom,
      pitch: 62,
      bearing: 25,
      duration: reducedMotion ? 0 : 1500,
      essential: true,
    });
  }

  getCenter(): LngLat {
    const center = this.map.getCenter();
    return { lng: center.lng, lat: center.lat };
  }

  getTerrainElevation(position: LngLat): number | null {
    const elevation = this.map.queryTerrainElevation([position.lng, position.lat]);
    return elevation !== null && elevation > 0 ? elevation : null;
  }

  destroy(): void {
    this.map.remove();
  }

  private readonly handleLoad = async (): Promise<void> => {
    this.ready = true;
    this.map.addSource('wuerzburg-terrain', {
      type: 'raster-dem',
      tiles: [TERRAIN_TILES],
      tileSize: 256,
      maxzoom: 15,
      encoding: 'terrarium',
      attribution: ATTRIBUTION.terrain,
    });
    this.map.setTerrain({ source: 'wuerzburg-terrain', exaggeration: 1.15 });
    this.styleBuildings();
    this.addBavariaLayer();
    this.addLandmarkLayers();
    await this.addBoundaryLayer();
    if (this.mapillaryToken) this.addMapillaryLayers();
    this.callbacks.onReady?.();
  };

  private readonly handleMove = (): void => {
    if (!this.ready) return;
    const position = this.getCenter();
    this.callbacks.onMove?.(position, this.getTerrainElevation(position));
  };

  private readonly handleError = (): void => {
    const now = performance.now();
    if (now - this.lastErrorAt < 8000) return;
    this.lastErrorAt = now;
    this.callbacks.onError?.('Einige Kartenkacheln konnten nicht geladen werden. Die Karte versucht es automatisch erneut.');
  };

  private async addBoundaryLayer(): Promise<void> {
    try {
      const response = await fetch('/data/wuerzburg-boundary.json');
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json() as FeatureCollection;
      this.map.addSource('wuerzburg-boundary', {
        type: 'geojson',
        data,
        attribution: '© OpenStreetMap-Mitwirkende, ODbL 1.0',
      });
      this.map.addLayer({
        id: 'wuerzburg-boundary-fill',
        type: 'fill',
        source: 'wuerzburg-boundary',
        layout: { visibility: this.layerState.boundary ? 'visible' : 'none' },
        paint: { 'fill-color': '#f2b86b', 'fill-opacity': 0.035 },
      }, 'building-3d');
      this.map.addLayer({
        id: 'wuerzburg-boundary-line',
        type: 'line',
        source: 'wuerzburg-boundary',
        layout: { visibility: this.layerState.boundary ? 'visible' : 'none' },
        paint: {
          'line-color': '#f2b86b',
          'line-width': 2.4,
          'line-opacity': 0.9,
          'line-dasharray': [2, 1.4],
        },
      });
    } catch {
      this.callbacks.onError?.('Die Stadtgrenze konnte nicht geladen werden. Die übrige Karte bleibt verfügbar.');
    }
  }

  private styleBuildings(): void {
    if (!this.map.getLayer('building-3d')) return;
    this.map.setPaintProperty('building-3d', 'fill-extrusion-color', '#c9b99d');
    this.map.setPaintProperty('building-3d', 'fill-extrusion-opacity', 0.93);
    this.map.setLayoutProperty('building-3d', 'visibility', this.layerState.buildings ? 'visible' : 'none');
  }

  private addBavariaLayer(): void {
    const parameters = new URLSearchParams({
      SERVICE: 'WMS',
      VERSION: '1.3.0',
      REQUEST: 'GetMap',
      FORMAT: 'image/jpeg',
      LAYERS: 'by_dop20c',
      CRS: 'EPSG:3857',
      WIDTH: '256',
      HEIGHT: '256',
      TRANSPARENT: 'FALSE',
    });
    this.map.addSource('bavaria-dop20', {
      type: 'raster',
      tiles: [`${BAVARIA_DOP20_WMS}?${parameters}&BBOX={bbox-epsg-3857}`],
      tileSize: 256,
      maxzoom: 19,
      attribution: ATTRIBUTION.bavaria,
    });
    this.map.addLayer({
      id: 'bavaria-dop20',
      type: 'raster',
      source: 'bavaria-dop20',
      layout: { visibility: this.layerState.bavaria ? 'visible' : 'none' },
      paint: { 'raster-opacity': 0.9 },
    }, 'building-3d');
  }

  private addLandmarkLayers(): void {
    const data: FeatureCollection<Point> = {
      type: 'FeatureCollection',
      features: LANDMARKS.map(landmark => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [...landmark.location] },
        properties: { id: landmark.id, name: landmark.name },
      })),
    };
    this.map.addSource('wuerzburg-landmarks', { type: 'geojson', data });
    this.map.addLayer({
      id: 'wuerzburg-landmark-points',
      type: 'circle',
      source: 'wuerzburg-landmarks',
      layout: { visibility: this.layerState.landmarks ? 'visible' : 'none' },
      paint: {
        'circle-radius': 8,
        'circle-color': '#f2b86b',
        'circle-stroke-width': 2,
        'circle-stroke-color': '#ffffff',
        'circle-opacity': 0.95,
      },
    });
    this.map.addLayer({
      id: 'wuerzburg-landmark-labels',
      type: 'symbol',
      source: 'wuerzburg-landmarks',
      layout: {
        visibility: this.layerState.landmarks ? 'visible' : 'none',
        'text-field': ['get', 'name'],
        'text-font': ['Noto Sans Regular'],
        'text-size': 12,
        'text-offset': [0, 1.25],
        'text-anchor': 'top',
        'text-optional': true,
      },
      paint: {
        'text-color': '#17242b',
        'text-halo-color': '#ffffff',
        'text-halo-width': 1.5,
      },
    });
    for (const layer of LANDMARK_LAYERS) {
      this.map.on('click', layer, event => {
        const id = event.features?.[0]?.properties?.id;
        if (typeof id === 'string') this.callbacks.onLandmarkSelect?.(id);
      });
      this.map.on('mouseenter', layer, () => { this.map.getCanvas().style.cursor = 'pointer'; });
      this.map.on('mouseleave', layer, () => { this.map.getCanvas().style.cursor = ''; });
    }
  }

  private addMapillaryLayers(): void {
    this.map.addSource('mapillary', {
      type: 'vector',
      tiles: [createMapillaryTileUrl(this.mapillaryToken)],
      minzoom: 0,
      maxzoom: 14,
      attribution: ATTRIBUTION.mapillary,
    });
    const visibility = this.layerState.mapillary ? 'visible' : 'none';
    this.map.addLayer({
      id: 'mapillary-overview',
      type: 'circle',
      source: 'mapillary',
      'source-layer': 'overview',
      minzoom: 0,
      maxzoom: 6,
      layout: { visibility },
      paint: { 'circle-radius': 5, 'circle-color': '#70c7ba', 'circle-opacity': 0.65 },
    });
    this.map.addLayer({
      id: 'mapillary-sequence',
      type: 'line',
      source: 'mapillary',
      'source-layer': 'sequence',
      minzoom: 6,
      maxzoom: 14,
      layout: { visibility, 'line-cap': 'round' },
      paint: { 'line-color': '#70c7ba', 'line-width': 3, 'line-opacity': 0.8 },
    });
    this.map.addLayer({
      id: 'mapillary-image',
      type: 'circle',
      source: 'mapillary',
      'source-layer': 'image',
      minzoom: 14,
      maxzoom: 19,
      layout: { visibility },
      paint: {
        'circle-radius': 5,
        'circle-color': '#70c7ba',
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 1.5,
      },
    });
    if (!this.mapillaryEventsBound) {
      this.mapillaryEventsBound = true;
      this.map.on('click', 'mapillary-image', event => {
        const id = event.features?.[0]?.properties?.id;
        if (typeof id === 'string' || typeof id === 'number') this.callbacks.onMapillarySelect?.(String(id));
      });
      this.map.on('click', 'mapillary-sequence', event => {
        const id = event.features?.[0]?.properties?.image_id;
        if (typeof id === 'string' || typeof id === 'number') this.callbacks.onMapillarySelect?.(String(id));
      });
    }
  }

  private removeMapillaryLayers(): void {
    for (const layer of MAPILLARY_LAYERS) {
      if (this.map.getLayer(layer)) this.map.removeLayer(layer);
    }
    if (this.map.getSource('mapillary')) this.map.removeSource('mapillary');
  }
}
