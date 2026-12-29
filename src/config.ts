export const WUERZBURG_CENTER = [9.9305, 49.7913] as const;
export const WUERZBURG_BOUNDS: [[number, number], [number, number]] = [[9.68, 49.65], [10.12, 49.91]];
export const NOMINATIM_VIEWBOX = '9.68,49.91,10.12,49.65';

export const OPENFREEMAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
export const TERRAIN_TILES = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
export const BAVARIA_DOP20_WMS = 'https://geoservices.bayern.de/od/wms/dop/v1/dop20';
export const BAVARIA_ELEVATION_API = 'https://geoservices.bayern.de/bvvapi/od/hoehen/v1/elevation/coord/4326';
export const MAPILLARY_TILES = 'https://tiles.mapillary.com/maps/vtp/mly1_public/2/{z}/{x}/{y}';
export const MAPILLARY_GRAPH_API = 'https://graph.mapillary.com/images';

export const EYE_HEIGHT_METRES = 1.7;
export const WALK_SPEED_METRES_PER_SECOND = 3.4;
export const RUN_SPEED_METRES_PER_SECOND = 7.2;
export const LOOK_AHEAD_METRES = 24;

export const ATTRIBUTION = {
  osm: '© OpenStreetMap-Mitwirkende, OpenFreeMap',
  bavaria: 'Bayerische Vermessungsverwaltung, Open Data',
  terrain: 'AWS Open Data Terrain Tiles, u. a. EU-DEM',
  mapillary: '© Mapillary',
};
