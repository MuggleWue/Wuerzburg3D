import * as THREE from 'three';
import './style.css';
import { PlayerController } from './game/player';
import { createMaterials } from './world/materials';
import { createWorld, type CityMode, type WorldSystem } from './world/index';
import { groundHeightAt } from './world/city';
import type { TimeOfDay } from './world/sky';
import { Minimap } from './ui/minimap';

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Element #${id} fehlt.`);
  return found as T;
}

const canvas = element<HTMLCanvasElement>('world');
const loading = element('loading');
const loadingBar = element('loading-bar');
const loadingLabel = element('loading-label');
const startScreen = element('start-screen');
const hud = element('hud');
const pauseScreen = element('pause-screen');
const placesPanel = element('places-panel');
const infoModal = element('info-modal');
const locationName = element('location-name');
const interaction = element('interaction');
const interactionTitle = element('interaction-title');
const interactionCopy = element('interaction-copy');
const modeLabel = element('mode-label');
const timeLabel = element('time-label');
const toast = element('toast');
const waypointCard = element('waypoint-card');
const waypointName = element('waypoint-name');
const waypointDistance = element('waypoint-distance');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let pixelRatioCap = Math.min(window.devicePixelRatio, 1.75);
renderer.setPixelRatio(pixelRatioCap);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(67, window.innerWidth / window.innerHeight, 0.08, 650);

let world: WorldSystem;
let player: PlayerController;
let minimap: Minimap;
let started = false;
let uiOpen: 'places' | 'info' | null = null;
let mode: CityMode = 'market';
let time: TimeOfDay = 'sunset';
let waypoint: { name: string; position: THREE.Vector3 } | null = null;
let toastTimer: number | undefined;
let previousTime = performance.now();
let elapsed = 0;
let hudTimer = 0;
let lastShadowUpdate = 0;
let qualitySampleTime = 0;
let qualityFrames = 0;
let qualityAdjusted = false;

const places = {
  market: { name: 'Marktplatz', position: new THREE.Vector3(5, 0, 10) },
  cathedral: { name: 'Dom St. Kilian', position: new THREE.Vector3(-48, 0, -15) },
  bridge: { name: 'Alte Mainbrücke', position: new THREE.Vector3(-58, 0, 82) },
  fortress: { name: 'Festung Marienberg', position: new THREE.Vector3(-58, 0, 168) }
};

function showToast(message: string): void {
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = window.setTimeout(() => {
    toast.hidden = true;
  }, 3600);
}

function setMode(next: CityMode, notify = false): void {
  mode = next;
  world.setChristmas(next === 'christmas');
  modeLabel.textContent = next === 'market' ? 'Weihnachten' : 'Wochenmarkt';
  if (notify) showToast(next === 'christmas' ? 'Weihnachtsmarkt geöffnet · zusätzliche Stände, Lichter und Schnee.' : 'Wochenmarkt geöffnet · die zusätzlichen Weihnachtsstände sind geschlossen.');
}

function setTime(next: TimeOfDay): void {
  time = next;
  world.setTime(next);
  renderer.toneMappingExposure = next === 'day' ? 1 : next === 'sunset' ? 1.05 : 0.72;
  timeLabel.textContent = next === 'day' ? 'Tag' : next === 'sunset' ? 'Abend' : 'Nacht';
}

async function lockPointer(): Promise<void> {
  try {
    await player.requestPointerLock();
  } catch {
    player.setEnabled(false);
    pauseScreen.hidden = false;
    showToast('Die Maus-Steuerung wurde vom Browser blockiert. Klicke auf „Weiter erkunden“.');
  }
}

function startExperience(selectedMode: CityMode): void {
  started = true;
  uiOpen = null;
  startScreen.hidden = true;
  pauseScreen.hidden = true;
  placesPanel.hidden = true;
  infoModal.hidden = true;
  hud.hidden = false;
  setMode(selectedMode);
  player.reset(world.playerStart, 0.28);
  player.setEnabled(true);
  void lockPointer();
  showToast(selectedMode === 'christmas' ? 'Willkommen zum Würzburger Weihnachtsmarkt.' : 'Willkommen auf dem Marktplatz. Der Dom liegt nordwestlich von dir.');
}

function openPlaces(): void {
  if (!started) return;
  uiOpen = 'places';
  player.setEnabled(false);
  pauseScreen.hidden = true;
  infoModal.hidden = true;
  placesPanel.hidden = false;
  if (document.pointerLockElement) document.exitPointerLock();
}

function closePlaces(resume = true): void {
  placesPanel.hidden = true;
  uiOpen = null;
  if (started && resume) void lockPointer();
}

function openInfo(): void {
  uiOpen = 'info';
  if (started) player.setEnabled(false);
  infoModal.hidden = false;
  if (document.pointerLockElement) document.exitPointerLock();
}

function closeInfo(): void {
  infoModal.hidden = true;
  uiOpen = null;
  if (started) pauseScreen.hidden = false;
}

function selectPlace(id: keyof typeof places): void {
  const place = places[id];
  waypoint = place;
  world.setWaypoint(place.position);
  waypointName.textContent = place.name;
  waypointCard.hidden = false;
  closePlaces();
  showToast(`Wegziel: ${place.name} · Folge der orangefarbenen Markierung.`);
}

function clearWaypoint(): void {
  waypoint = null;
  world.setWaypoint(null);
  waypointCard.hidden = true;
}

element('start-market').addEventListener('click', () => startExperience('market'));
element('start-christmas').addEventListener('click', () => startExperience('christmas'));
element('resume').addEventListener('click', () => void lockPointer());
element('clear-waypoint').addEventListener('click', clearWaypoint);
document.querySelectorAll('[data-action="places"]').forEach((button) => button.addEventListener('click', openPlaces));
document.querySelectorAll('[data-close-places]').forEach((button) => button.addEventListener('click', () => closePlaces()));
document.querySelectorAll('[data-open-info]').forEach((button) => button.addEventListener('click', openInfo));
document.querySelectorAll('[data-close-info]').forEach((button) => button.addEventListener('click', closeInfo));
document.querySelectorAll('[data-place]').forEach((button) => {
  button.addEventListener('click', () => selectPlace((button as HTMLElement).dataset.place as keyof typeof places));
});
document.querySelector('[data-action="mode"]')?.addEventListener('click', () => setMode(mode === 'market' ? 'christmas' : 'market', true));
document.querySelector('[data-action="time"]')?.addEventListener('click', () => {
  const next = time === 'sunset' ? 'day' : time === 'day' ? 'night' : 'sunset';
  setTime(next);
  showToast(next === 'day' ? 'Tageslicht über der Altstadt.' : next === 'night' ? 'Nachtlicht · Fenster und Laternen leuchten.' : 'Abendstimmung über dem Main.');
});
document.querySelector('[data-action="pause"]')?.addEventListener('click', () => {
  player.setEnabled(false);
  pauseScreen.hidden = false;
  if (document.pointerLockElement) document.exitPointerLock();
});

document.addEventListener('pointerlockchange', () => {
  if (!started || uiOpen) return;
  const locked = document.pointerLockElement === canvas;
  player.setEnabled(locked);
  pauseScreen.hidden = locked;
});

window.addEventListener('keydown', (event) => {
  if (!started) return;
  if (event.code === 'KeyM' && !uiOpen) setMode(mode === 'market' ? 'christmas' : 'market', true);
  if (event.code === 'KeyT' && !uiOpen) openPlaces();
  if (event.code === 'Escape' && uiOpen === 'places') {
    closePlaces(false);
    pauseScreen.hidden = false;
  }
  if (event.code === 'Escape' && uiOpen === 'info') closeInfo();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(pixelRatioCap);
});

canvas.addEventListener('contextmenu', (event) => event.preventDefault());

function updateHud(delta: number): void {
  hudTimer += delta;
  if (hudTimer < 0.1) return;
  hudTimer = 0;
  locationName.textContent = world.getLocation(player.position.x, player.position.z);
  const prompt = world.getInteraction(player.position.x, player.position.z);
  interaction.hidden = prompt === null;
  if (prompt) {
    interactionTitle.textContent = prompt.title;
    interactionCopy.textContent = prompt.copy;
  }
  if (waypoint) {
    const distance = Math.hypot(player.position.x - waypoint.position.x, player.position.z - waypoint.position.z);
    waypointDistance.textContent = `${Math.round(distance)} m`;
  }
  minimap.render(player.position, player.yaw, waypoint?.position ?? null);
}

function animate(now: number): void {
  const rawDelta = Math.max(0, (now - previousTime) / 1000);
  const delta = Math.min(rawDelta, 0.2);
  previousTime = now;
  elapsed += delta;
  if (started && !qualityAdjusted && rawDelta < 5) {
    qualitySampleTime += rawDelta;
    qualityFrames += 1;
    if (qualitySampleTime >= 5) {
      const fps = qualityFrames / qualitySampleTime;
      if (fps < 24) {
        pixelRatioCap = Math.max(0.7, Math.min(window.devicePixelRatio, 1) * 0.75);
        renderer.setPixelRatio(pixelRatioCap);
        renderer.shadowMap.enabled = false;
        scene.traverse((object) => {
          if (!(object instanceof THREE.Mesh)) return;
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          for (const material of materials) material.needsUpdate = true;
        });
        showToast('Grafik automatisch für eine flüssigere Bewegung angepasst.');
      }
      qualityAdjusted = true;
    }
  }
  if (started) {
    player.update(delta, elapsed);
    updateHud(delta);
  } else {
    const angle = elapsed * 0.035;
    camera.position.set(72 + Math.sin(angle) * 12, 38 + Math.sin(angle * 0.7) * 3, 78 + Math.cos(angle) * 10);
    camera.lookAt(-4, 5, -4);
  }
  world.update(delta, elapsed, camera.position);
  if (renderer.shadowMap.enabled && elapsed - lastShadowUpdate > 0.25) {
    renderer.shadowMap.needsUpdate = true;
    lastShadowUpdate = elapsed;
  }
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

async function init(): Promise<void> {
  try {
    const materials = await createMaterials((progress) => {
      const percent = Math.round(progress * 82);
      loadingBar.style.width = `${percent}%`;
      loadingLabel.textContent = `Texturen und Stadtmodell werden geladen · ${percent} %`;
    });
    loadingBar.style.width = '88%';
    loadingLabel.textContent = 'Gebäude, Marktplätze und Straßenbahnen werden aufgebaut · 88 %';
    world = createWorld(scene, materials);
    player = new PlayerController(camera, canvas, world.collision, world.bounds, groundHeightAt, world.getDynamicColliders);
    minimap = new Minimap(element<HTMLCanvasElement>('minimap'), world);
    setTime('sunset');
    loadingBar.style.width = '100%';
    loadingLabel.textContent = 'Willkommen in Würzburg · 100 %';
    await new Promise((resolve) => setTimeout(resolve, 250));
    loading.classList.add('leaving');
    window.setTimeout(() => {
      loading.hidden = true;
      startScreen.hidden = false;
    }, 600);
    requestAnimationFrame(animate);
  } catch (error) {
    console.error(error);
    loadingLabel.textContent = 'Das Stadtmodell konnte nicht geladen werden. Bitte lade die Seite erneut.';
  }
}

void init();
