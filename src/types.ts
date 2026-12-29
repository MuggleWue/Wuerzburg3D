export interface LngLat {
  lng: number;
  lat: number;
}

export type LayerKey = 'buildings' | 'terrain' | 'bavaria' | 'boundary' | 'landmarks' | 'mapillary';
export type LandmarkModel = 'residence' | 'cathedral' | 'fortress' | 'neumuenster' | 'kaeppele';
export type InteriorStatus = 'walkable' | 'exterior-only';
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type Weather = 'clear' | 'clouds' | 'rain' | 'snow' | 'fog';

export interface EnvironmentState {
  hour: number;
  season: Season;
  weather: Weather;
  autoCycle: boolean;
  minutesPerSecond: number;
}

export interface LandmarkPhoto {
  id: string;
  title: string;
  imageUrl: string;
  thumbnailUrl: string;
  sourceUrl: string;
  author: string;
  license: string;
  licenseUrl: string;
  panorama?: boolean;
}

export interface LandmarkSource {
  label: string;
  url: string;
}

export interface Landmark {
  id: string;
  name: string;
  shortDescription: string;
  description: string;
  location: readonly [number, number];
  entrance: readonly [number, number];
  model?: LandmarkModel;
  photos: LandmarkPhoto[];
  coverPhoto?: LandmarkPhoto;
  interiorStatus: InteriorStatus;
  accessNote: string;
  sources: LandmarkSource[];
}

export interface SearchResult {
  id: string;
  name: string;
  displayName: string;
  type: string;
  position: LngLat;
}

export interface MapillaryImage {
  id: string;
  geometry?: {
    type: 'Point';
    coordinates: [number, number];
  };
  captured_at?: number;
  compass_angle?: number;
  thumb_1024_url?: string;
  thumb_2048_url?: string;
  creator?: {
    username?: string;
  };
}

export interface WalkStatus {
  position: LngLat;
  bearing: number;
  pitch: number;
  groundElevation: number | null;
}
