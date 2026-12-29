import './style.css';
import { CityMap } from './map/city-map';
import { WalkController } from './navigation/walk-controller';
import { LANDMARKS } from './data/landmarks';
import coverage from './data/generated/coverage.json';
import { WUERZBURG_CENTER } from './config';
import { formatCoordinate, isEditableTarget } from './lib/geo';
import { ElevationService } from './services/elevation-service';
import { MapillaryService, readSessionToken, writeSessionToken } from './services/mapillary-service';
import { NominatimService } from './services/nominatim-service';
import type { InteriorViewer } from './interior/interior-viewer';
import { SimulationController } from './simulation/simulation-controller';
import type { SimulationStats } from './simulation/simulation-controller';
import type { VehicleMode } from './simulation/model';
import { EnvironmentController } from './environment/environment-controller';
import type { Daylight } from './environment/daylight';
import type { EnvironmentState, Landmark, LandmarkPhoto, LayerKey, LngLat, MapillaryImage, SearchResult, Season, WalkStatus, Weather } from './types';

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Fehlendes UI-Element: ${id}`);
  return element as T;
}

const coverageStatus = byId('coverage-status');
const loadingScreen = byId('loading-screen');
const loadingMessage = byId('loading-message');
const toast = byId('toast');
const walkToggle = byId<HTMLButtonElement>('walk-toggle');
const walkLabel = byId('walk-label');
const walkControls = byId('walk-controls');
const crosshair = byId('crosshair');
const modeStatus = byId('mode-status');
const coordinates = byId('coordinates');
const elevationLabel = byId('elevation');
const nearestPhoto = byId<HTMLButtonElement>('nearest-photo');
const mapillaryToggle = byId<HTMLInputElement>('mapillary-toggle');
const mapillaryTokenInput = byId<HTMLInputElement>('mapillary-token');
const photoPanel = byId('photo-panel');
const photoImage = byId<HTMLImageElement>('photo-image');
const photoMeta = byId('photo-meta');
const photoSource = byId<HTMLAnchorElement>('photo-source');
const searchInput = byId<HTMLInputElement>('search-input');
const searchResults = byId('search-results');
const landmarkList = byId('landmark-list');
const landmarkDetail = byId('landmark-detail');
const landmarkName = byId('landmark-name');
const landmarkDescription = byId('landmark-description');
const enterLandmarkButton = byId<HTMLButtonElement>('enter-landmark');
const landmarkSources = byId('landmark-sources');
const landmarkCoverCredit = byId('landmark-cover-credit');
const landmarkAccess = byId('landmark-access');
const helpDialog = byId<HTMLDialogElement>('help-dialog');
const interiorView = byId('interior-view');
const interiorTitle = byId('interior-title');
const interiorLoading = byId('interior-loading');
const interiorCaption = byId('interior-caption');
const interiorPanoramaButton = byId<HTMLButtonElement>('interior-panorama');
const simulationStats = byId('simulation-stats');
const simulationEnabled = byId<HTMLInputElement>('simulation-enabled');
const suspendedTrams = byId<HTMLInputElement>('suspended-trams');
const vehicleMode = byId<HTMLSelectElement>('vehicle-mode');
const timeOfDay = byId<HTMLInputElement>('time-of-day');
const timeOutput = byId('time-output');
const sunTimes = byId('sun-times');
const autoCycle = byId<HTMLInputElement>('auto-cycle');
const cycleSpeed = byId<HTMLInputElement>('cycle-speed');
const cycleSpeedOutput = byId('cycle-speed-output');
const seasonSelect = byId<HTMLSelectElement>('season-select');
const weatherSelect = byId<HTMLSelectElement>('weather-select');

let toastTimer: number | undefined;
let searchTimer: number | undefined;
let searchController: AbortController | null = null;
let currentSearchResults: SearchResult[] = [];
let selectedLandmark: Landmark | null = null;
let walkController: WalkController | null = null;
let mapReady = false;
let currentPosition: LngLat = { lng: WUERZBURG_CENTER[0], lat: WUERZBURG_CENTER[1] };
let currentGroundElevation: number | null = null;
let interiorViewer: InteriorViewer | null = null;
let interiorOpening = false;
let interiorRequestId = 0;
let simulationController: SimulationController | null = null;
let environmentController: EnvironmentController | null = null;

function showToast(message: string, error = false): void {
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.toggle('error', error);
  toast.hidden = false;
  toastTimer = window.setTimeout(() => { toast.hidden = true; }, error ? 6500 : 3500);
}

function setPanel(id: string, open: boolean): void {
  byId(id).hidden = !open;
  const toggle = document.querySelector<HTMLButtonElement>(`[aria-controls="${id}"]`);
  toggle?.setAttribute('aria-expanded', String(open));
}

function updatePositionStatus(position: LngLat, groundElevation: number | null): void {
  currentPosition = position;
  currentGroundElevation = groundElevation;
  coordinates.textContent = formatCoordinate(position);
  elevationLabel.textContent = groundElevation === null
    ? 'Höhe …'
    : `${groundElevation.toFixed(1).replace('.', ',')} m ${walkController?.isActive() ? 'ü. NHN' : 'Gelände'}`;
}

function updateWalkStatus(status: WalkStatus): void {
  updatePositionStatus(status.position, status.groundElevation);
}

function updateSimulationStats(stats: SimulationStats): void {
  simulationStats.textContent = `${stats.people} Personen · ${stats.trams} Fahrzeuge (${stats.gtN} GT-N / ${stats.gtF} GT-F Test)`;
  document.body.dataset.simulation = stats.enabled ? 'running' : 'paused';
  document.body.dataset.people = String(stats.people);
  document.body.dataset.trams = String(stats.trams);
  document.body.dataset.simulationRevision = String(stats.revision);
}

function formatHour(hour: number): string {
  const minutes = Math.round(hour * 60) % 1440;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

function updateEnvironmentUi(state: EnvironmentState, daylight: Daylight): void {
  const night = daylight.nightFactor > 0.5;
  timeOutput.textContent = `${formatHour(state.hour)} Uhr · ${night ? 'Nacht' : 'Tag'}`;
  sunTimes.textContent = `Aufgang ca. ${formatHour(daylight.sunrise)} · Untergang ca. ${formatHour(daylight.sunset)}`;
  if (document.activeElement !== timeOfDay) timeOfDay.value = String(state.hour);
  cycleSpeedOutput.textContent = String(state.minutesPerSecond);
  document.body.dataset.time = formatHour(state.hour);
  document.body.dataset.night = String(night);
  document.body.dataset.season = state.season;
  document.body.dataset.weather = state.weather;
}

function updateWalkUi(): void {
  const active = walkController?.isActive() ?? false;
  document.body.dataset.mode = active ? 'walk' : 'orbit';
  walkToggle.setAttribute('aria-pressed', String(active));
  walkLabel.textContent = active ? 'Orbit-Modus' : 'Walk-Modus';
  walkControls.hidden = !active;
  crosshair.hidden = !active;
  modeStatus.textContent = active ? 'Walk' : 'Orbit';
  if (!active) updatePositionStatus(currentPosition, currentGroundElevation);
}

function toggleWalkMode(): void {
  if (!walkController) {
    showToast('Die Karte wird noch geladen.');
    return;
  }
  if (walkController.isActive()) walkController.stop();
  else {
    setPanel('layers-panel', false);
    setPanel('landmarks-panel', false);
    setPanel('landmark-detail', false);
    setPanel('simulation-panel', false);
    setPanel('environment-panel', false);
    walkController.start(currentPosition, cityMap.map.getBearing());
  }
  updateWalkUi();
}

const mapillaryService = new MapillaryService();
const initialMapillaryToken = (import.meta.env.VITE_MAPILLARY_TOKEN as string | undefined)?.trim() || readSessionToken();
mapillaryService.setToken(initialMapillaryToken);
const nominatimService = new NominatimService();
const elevationService = new ElevationService(position => cityMap.getTerrainElevation(position));

const cityMap = new CityMap(byId('map'), {
  onReady: () => {
    mapReady = true;
    walkController = new WalkController(cityMap.map, elevationService, updateWalkStatus);
    simulationController = new SimulationController(cityMap.map, { onStats: updateSimulationStats });
    environmentController = new EnvironmentController(cityMap.map, {
      elements: {
        canvas: byId<HTMLCanvasElement>('weather-canvas'),
        dayNightOverlay: byId('day-night-overlay'),
        seasonOverlay: byId('season-overlay'),
      },
      onChange: (state, daylight) => {
        updateEnvironmentUi(state, daylight);
        simulationController?.setEnvironment(state.season, state.weather, daylight.nightFactor);
      },
    });
    environmentController.start();
    void simulationController.start().catch(error => {
      showToast(error instanceof Error ? error.message : 'Die Simulation konnte nicht geladen werden.', true);
    });
    cityMap.setMapillaryToken(initialMapillaryToken);
    updateMapillaryUi();
    coverageStatus.textContent = `Gesamtes Stadtgebiet · ${coverage.areaSquareKilometres.toFixed(2).replace('.', ',')} km² ✓`;
    coverageStatus.title = `OSM-Relation ${coverage.relation} · AGS ${coverage.municipalCode} · Grenze vollständig enthalten`;
    document.body.dataset.coverage = 'complete';
    loadingScreen.classList.add('done');
    window.setTimeout(() => { loadingScreen.hidden = true; }, 400);
    updatePositionStatus(cityMap.getCenter(), cityMap.getTerrainElevation(cityMap.getCenter()));
    if (LANDMARKS.length > 0 && window.innerWidth > 900) setPanel('landmarks-panel', true);
  },
  onMove: (position, terrainElevation) => {
    if (!walkController?.isActive()) updatePositionStatus(position, terrainElevation);
  },
  onLandmarkSelect: id => selectLandmark(id),
  onMapillarySelect: id => { void showMapillaryImage(id); },
  onError: message => showToast(message, true),
});

function updateMapillaryUi(): void {
  const enabled = mapillaryService.hasToken();
  mapillaryToggle.disabled = !enabled;
  mapillaryToggle.checked = enabled;
  nearestPhoto.hidden = !enabled;
  if (mapReady) cityMap.setLayerVisible('mapillary', enabled);
}

async function displayMapillaryImage(image: MapillaryImage): Promise<void> {
  photoPanel.hidden = false;
  const imageUrl = image.thumb_2048_url ?? image.thumb_1024_url;
  photoImage.hidden = !imageUrl;
  if (imageUrl) photoImage.src = imageUrl;
  else photoImage.removeAttribute('src');
  const details: string[] = [];
  if (image.captured_at) details.push(`Aufgenommen am ${new Date(image.captured_at).toLocaleDateString('de-DE')}`);
  if (image.creator?.username) details.push(`Foto: ${image.creator.username}`);
  if (image.geometry) details.push(`${formatCoordinate({ lng: image.geometry.coordinates[0], lat: image.geometry.coordinates[1] })}`);
  photoMeta.textContent = details.join('\n') || 'Weitere Metadaten sind nicht verfügbar.';
  photoSource.href = `https://www.mapillary.com/app/?pKey=${encodeURIComponent(image.id)}`;
}

async function showMapillaryImage(id: string): Promise<void> {
  try {
    const image = await mapillaryService.fetchImage(id);
    if (!image) throw new Error('Das Mapillary-Foto wurde nicht gefunden.');
    await displayMapillaryImage(image);
  } catch (error) {
    showToast(error instanceof Error ? error.message : 'Das Mapillary-Foto konnte nicht geladen werden.', true);
  }
}

async function showNearbyPhoto(): Promise<void> {
  nearestPhoto.disabled = true;
  try {
    const image = await mapillaryService.fetchNearbyImage(currentPosition);
    if (!image) showToast('Kein Mapillary-Foto im Umkreis von 50 Metern gefunden.');
    else await displayMapillaryImage(image);
  } catch (error) {
    showToast(error instanceof Error ? error.message : 'Die Foto-Suche ist fehlgeschlagen.', true);
  } finally {
    nearestPhoto.disabled = false;
  }
}

function renderLandmarks(): void {
  const cards = LANDMARKS.map(landmark => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'landmark-card';
    button.dataset.landmarkId = landmark.id;
    button.dataset.interiorStatus = landmark.interiorStatus;
    const image = document.createElement('img');
    image.src = landmark.coverPhoto?.thumbnailUrl ?? landmark.photos[0]?.thumbnailUrl ?? landmark.photos[0]?.imageUrl ?? '';
    image.alt = '';
    image.loading = 'lazy';
    const caption = document.createElement('span');
    const name = document.createElement('strong');
    name.textContent = landmark.name;
    const description = document.createElement('small');
    description.textContent = landmark.shortDescription;
    caption.append(name, description);
    button.append(image, caption);
    button.addEventListener('click', () => selectLandmark(landmark.id));
    return button;
  });
  landmarkList.replaceChildren(...cards);
}

function renderLandmarkCoverCredit(landmark: Landmark): void {
  const photo = landmark.coverPhoto ?? landmark.photos[0];
  landmarkCoverCredit.replaceChildren();
  if (!photo) return;
  const text = document.createElement('span');
  text.textContent = `Titelbild: ${photo.title} · ${photo.author} · ${photo.license}`;
  const source = document.createElement('a');
  source.href = photo.sourceUrl;
  source.target = '_blank';
  source.rel = 'noreferrer';
  source.textContent = 'Original ↗';
  const license = document.createElement('a');
  license.href = photo.licenseUrl;
  license.target = '_blank';
  license.rel = 'noreferrer';
  license.textContent = 'Lizenz ↗';
  landmarkCoverCredit.append(text, source, license);
}

function selectLandmark(id: string): void {
  const landmark = LANDMARKS.find(item => item.id === id);
  if (!landmark) return;
  selectedLandmark = landmark;
  landmarkName.textContent = landmark.name;
  landmarkDescription.textContent = landmark.description;
  renderLandmarkCoverCredit(landmark);
  landmarkAccess.textContent = landmark.accessNote;
  landmarkSources.replaceChildren(...landmark.sources.map(source => {
    const link = document.createElement('a');
    link.href = source.url;
    link.target = '_blank';
    link.rel = 'noreferrer';
    link.textContent = `${source.label} ↗`;
    return link;
  }));
  enterLandmarkButton.hidden = landmark.interiorStatus === 'exterior-only' || !landmark.model;
  enterLandmarkButton.textContent = 'Raumrundgang betreten';
  landmarkDetail.hidden = false;
  setPanel('landmarks-panel', false);
  setPanel('simulation-panel', false);
  setPanel('environment-panel', false);
  const position = { lng: landmark.entrance[0], lat: landmark.entrance[1] };
  if (walkController?.isActive()) walkController.teleport(position);
  else cityMap.flyTo(position, 17.5);
}

function renderInteriorCaption(photo: LandmarkPhoto | null): void {
  interiorCaption.replaceChildren();
  if (!photo) {
    interiorCaption.hidden = true;
    return;
  }
  const title = document.createElement('strong');
  title.textContent = photo.title;
  const meta = document.createElement('span');
  meta.textContent = `Foto: ${photo.author} · ${photo.license}`;
  const source = document.createElement('a');
  source.href = photo.sourceUrl;
  source.target = '_blank';
  source.rel = 'noreferrer';
  source.textContent = 'Originaldatei ↗';
  const license = document.createElement('a');
  license.href = photo.licenseUrl;
  license.target = '_blank';
  license.rel = 'noreferrer';
  license.textContent = 'Lizenz ↗';
  interiorCaption.append(title, meta, source, license);
  interiorCaption.hidden = false;
}

function closeInterior(): void {
  interiorRequestId += 1;
  interiorOpening = false;
  interiorViewer?.close();
  interiorView.hidden = true;
  interiorCaption.hidden = true;
  interiorPanoramaButton.hidden = true;
  enterLandmarkButton.disabled = false;
  simulationController?.resume();
  environmentController?.resume();
  updateWalkUi();
}

async function enterSelectedLandmark(): Promise<void> {
  if (!selectedLandmark || interiorOpening) return;
  if (selectedLandmark.interiorStatus === 'exterior-only' || !selectedLandmark.model) {
    showToast('Für diesen Ort ist nur eine Außenansicht verfügbar.');
    return;
  }
  const landmark = selectedLandmark;
  const requestId = ++interiorRequestId;
  interiorOpening = true;
  enterLandmarkButton.disabled = true;
  simulationController?.pause();
  environmentController?.pause();
  if (walkController?.isActive()) {
    walkController.stop();
    updateWalkUi();
  }
  landmarkDetail.hidden = true;
  photoPanel.hidden = true;
  interiorTitle.textContent = landmark.name;
  interiorLoading.hidden = false;
  interiorCaption.hidden = true;
  interiorPanoramaButton.hidden = !landmark.photos.some(photo => photo.panorama);
  interiorPanoramaButton.textContent = '360°-Panorama';
  interiorView.hidden = false;

  try {
    if (!interiorViewer) {
      const { InteriorViewer: Viewer } = await import('./interior/interior-viewer');
      if (requestId !== interiorRequestId) return;
      interiorViewer = new Viewer(byId('interior-canvas'), {
        onExit: closeInterior,
        onCaption: renderInteriorCaption,
        onLoadingChange: loading => { interiorLoading.hidden = !loading; },
        onError: message => showToast(message, true),
        onPanoramaChange: mode => {
          interiorPanoramaButton.textContent = mode === 'panorama' ? 'Kirchenraum' : '360°-Panorama';
        },
      });
    }
    await interiorViewer.open(landmark);
    if (requestId !== interiorRequestId) interiorViewer.close();
  } catch {
    if (requestId === interiorRequestId) {
      showToast('Das Raummodell konnte nicht geladen werden. Bitte WebGL und Internetverbindung prüfen.', true);
      closeInterior();
    }
  } finally {
    if (requestId === interiorRequestId) {
      interiorOpening = false;
      enterLandmarkButton.disabled = false;
    }
  }
}

function renderSearchResults(results: SearchResult[]): void {
  currentSearchResults = results;
  searchResults.replaceChildren();
  if (results.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'search-empty';
    empty.textContent = 'Kein Ort im Stadtgebiet Würzburg gefunden.';
    searchResults.append(empty);
  } else {
    for (const result of results) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'search-result';
      button.textContent = result.name;
      const detail = document.createElement('small');
      detail.textContent = result.displayName;
      button.append(detail);
      button.addEventListener('click', () => selectSearchResult(result));
      searchResults.append(button);
    }
  }
  searchResults.hidden = false;
}

function selectSearchResult(result: SearchResult): void {
  searchInput.value = result.name;
  searchResults.hidden = true;
  if (walkController?.isActive()) walkController.teleport(result.position);
  else cityMap.flyTo(result.position, 17);
}

async function performSearch(): Promise<void> {
  const query = searchInput.value.trim();
  if (query.length < 3) return;
  searchController?.abort();
  searchController = new AbortController();
  try {
    const results = await nominatimService.search(query, searchController.signal);
    if (query === searchInput.value.trim()) renderSearchResults(results);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return;
    showToast(error instanceof Error ? error.message : 'Die Ortssuche ist fehlgeschlagen.', true);
  }
}

walkToggle.addEventListener('click', toggleWalkMode);
byId('places-toggle').addEventListener('click', event => {
  const button = event.currentTarget as HTMLButtonElement;
  setPanel('landmarks-panel', byId('landmarks-panel').hidden === true);
  button.setAttribute('aria-expanded', String(!byId('landmarks-panel').hidden));
});
byId('layers-toggle').addEventListener('click', () => {
  const open = byId('layers-panel').hidden === true;
  setPanel('simulation-panel', false);
  setPanel('environment-panel', false);
  setPanel('layers-panel', open);
});
byId('simulation-toggle').addEventListener('click', () => {
  const open = byId('simulation-panel').hidden === true;
  setPanel('layers-panel', false);
  setPanel('environment-panel', false);
  setPanel('simulation-panel', open);
});
byId('environment-toggle').addEventListener('click', () => {
  const open = byId('environment-panel').hidden === true;
  setPanel('layers-panel', false);
  setPanel('simulation-panel', false);
  setPanel('environment-panel', open);
});
simulationEnabled.addEventListener('change', () => simulationController?.setEnabled(simulationEnabled.checked));
suspendedTrams.addEventListener('change', () => simulationController?.setShowSuspended(suspendedTrams.checked));
vehicleMode.addEventListener('change', () => simulationController?.setVehicleMode(vehicleMode.value as VehicleMode));
timeOfDay.addEventListener('input', () => {
  const hour = Number(timeOfDay.value);
  autoCycle.checked = false;
  environmentController?.setAutoCycle(false);
  environmentController?.setHour(hour);
});
autoCycle.addEventListener('change', () => environmentController?.setAutoCycle(autoCycle.checked));
cycleSpeed.addEventListener('input', () => environmentController?.setMinutesPerSecond(Number(cycleSpeed.value)));
seasonSelect.addEventListener('change', () => environmentController?.setSeason(seasonSelect.value as Season));
weatherSelect.addEventListener('change', () => environmentController?.setWeather(weatherSelect.value as Weather));
byId('help-open').addEventListener('click', () => helpDialog.showModal());
nearestPhoto.addEventListener('click', () => { void showNearbyPhoto(); });

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-close]')) {
  button.addEventListener('click', () => {
    const id = button.dataset.close;
    if (id) setPanel(id, false);
  });
}

for (const input of document.querySelectorAll<HTMLInputElement>('input[data-layer]')) {
  input.addEventListener('change', () => {
    const key = input.dataset.layer as LayerKey;
    if (key === 'mapillary' && !mapillaryService.hasToken()) {
      input.checked = false;
      showToast('Bitte zuerst einen Mapillary API-Token aktivieren.');
      return;
    }
    cityMap.setLayerVisible(key, input.checked);
  });
}

byId('mapillary-form').addEventListener('submit', event => {
  event.preventDefault();
  const token = mapillaryTokenInput.value.trim();
  mapillaryService.setToken(token);
  writeSessionToken(token);
  mapillaryTokenInput.value = '';
  cityMap.setMapillaryToken(token);
  updateMapillaryUi();
  showToast(token ? 'Mapillary ist aktiviert.' : 'Mapillary ist deaktiviert.');
});

byId('search-form').addEventListener('submit', event => {
  event.preventDefault();
  window.clearTimeout(searchTimer);
  if (currentSearchResults.length > 0 && !searchResults.hidden) selectSearchResult(currentSearchResults[0]);
  else void performSearch();
});

searchInput.addEventListener('input', () => {
  window.clearTimeout(searchTimer);
  if (searchInput.value.trim().length < 3) {
    searchResults.hidden = true;
    currentSearchResults = [];
    return;
  }
  searchTimer = window.setTimeout(() => { void performSearch(); }, 700);
});

document.addEventListener('click', event => {
  if (!byId('search-form').contains(event.target as Node)) searchResults.hidden = true;
});

byId('show-landmark').addEventListener('click', () => {
  if (!selectedLandmark) return;
  const position = { lng: selectedLandmark.entrance[0], lat: selectedLandmark.entrance[1] };
  if (walkController?.isActive()) walkController.teleport(position);
  else cityMap.flyTo(position, 17.5);
  landmarkDetail.hidden = true;
});

enterLandmarkButton.addEventListener('click', () => { void enterSelectedLandmark(); });
byId('interior-exit').addEventListener('click', closeInterior);
interiorPanoramaButton.addEventListener('click', () => { interiorViewer?.togglePanorama(); });

for (const button of document.querySelectorAll<HTMLButtonElement>('#walk-controls button')) {
  const code = button.dataset.key ?? '';
  const release = (): void => {
    walkController?.setKey(code, false);
    button.classList.remove('active');
  };
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    walkController?.setKey(code, true);
    button.classList.add('active');
  });
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
}

window.addEventListener('keydown', event => {
  if (isEditableTarget(event.target)) return;
  if (!interiorView.hidden) return;
  if (event.code === 'KeyV') {
    event.preventDefault();
    toggleWalkMode();
  }
  if (event.code === 'KeyH') {
    event.preventDefault();
    if (helpDialog.open) helpDialog.close();
    else helpDialog.showModal();
  }
});

window.setTimeout(() => {
  if (!mapReady) {
    loadingMessage.textContent = 'Die Kartenquelle antwortet langsam. Bitte Internetverbindung und Browser-Konsole prüfen.';
  }
}, 15000);

renderLandmarks();
updateMapillaryUi();
updateWalkUi();
