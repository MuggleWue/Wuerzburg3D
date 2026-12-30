import * as THREE from 'three';
import { CollisionWorld, type CollisionBox } from '../game/collision';
import { WORLD_BOUNDS, buildCity, groundHeightAt } from './city';
import { GeometryBatcher, InstanceBatch } from './geometry';
import { createMarkets } from './markets';
import { createPopulation } from './people';
import { createSky, type TimeOfDay } from './sky';
import { createTrams } from './trams';
import type { Materials } from './materials';
import type { CityArea, CityContext } from './types';

export type CityMode = 'market' | 'christmas';

export interface InteractionPrompt {
  title: string;
  copy: string;
}

export interface WorldSystem {
  collision: CollisionWorld;
  bounds: typeof WORLD_BOUNDS;
  playerStart: THREE.Vector3;
  areas: CityArea[];
  mapBuildings: CollisionBox[];
  tramStates: Array<{ x: number; z: number; line: string }>;
  update(delta: number, elapsed: number, playerPosition: THREE.Vector3): void;
  setChristmas(enabled: boolean): void;
  setTime(time: TimeOfDay): void;
  setWaypoint(position: THREE.Vector3 | null): void;
  getDynamicColliders(): CollisionBox[];
  getLocation(x: number, z: number): string;
  getInteraction(x: number, z: number): InteractionPrompt | null;
}

export function createWorld(scene: THREE.Scene, materials: Materials): WorldSystem {
  const colliders: CollisionBox[] = [];
  const mapBuildings: CollisionBox[] = [];
  const context: CityContext = {
    scene,
    materials,
    batch: new GeometryBatcher(),
    groundBatch: new GeometryBatcher(),
    windows: new InstanceBatch(),
    windowFrames: new InstanceBatch(),
    doors: new InstanceBatch(),
    chimneys: new InstanceBatch(),
    lampPosts: new InstanceBatch(),
    lampBulbs: new InstanceBatch(),
    treeTrunks: new InstanceBatch(),
    treeCrowns: new InstanceBatch(),
    colliders,
    mapBuildings
  };
  const { areas } = buildCity(context);
  const markets = createMarkets(scene, materials);
  colliders.push(...markets.colliders);
  const trams = createTrams(scene, materials);
  const population = createPopulation(scene);
  const sky = createSky(scene, materials);

  context.groundBatch.flush(scene, false);
  context.batch.flush(scene, true);
  context.windows.flush(scene, new THREE.BoxGeometry(1, 1, 1), materials.window, false);
  context.windowFrames.flush(scene, new THREE.BoxGeometry(1, 1, 1), materials.plaster[4], false);
  context.doors.flush(scene, new THREE.BoxGeometry(1, 1, 1), materials.door, false);
  context.chimneys.flush(scene, new THREE.BoxGeometry(1, 1, 1), materials.stoneDark, true);
  context.lampPosts.flush(scene, new THREE.CylinderGeometry(1, 1, 1, 8), materials.metal, true);
  context.lampBulbs.flush(scene, new THREE.SphereGeometry(1, 8, 6), materials.lamp, false);
  context.treeTrunks.flush(scene, new THREE.CylinderGeometry(1, 1, 1, 7), materials.woodDark, true);
  context.treeCrowns.flush(scene, new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), true);

  const marketLight = new THREE.PointLight(0xffd39a, 28, 42, 2);
  marketLight.position.set(4, 8, 2);
  scene.add(marketLight);

  const waypoint = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(2.1, 0.11, 8, 40),
    new THREE.MeshBasicMaterial({ color: 0xe98b68, transparent: true, opacity: 0.9, depthWrite: false })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.18;
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.35, 12, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xe98b68, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false })
  );
  beam.position.y = 6;
  waypoint.add(ring, beam);
  waypoint.visible = false;
  scene.add(waypoint);

  const collision = new CollisionWorld(colliders);
  let christmas = false;
  const near = (x: number, z: number, targetX: number, targetZ: number, radius: number) =>
    (x - targetX) ** 2 + (z - targetZ) ** 2 < radius ** 2;

  const world: WorldSystem = {
    collision,
    bounds: WORLD_BOUNDS,
    playerStart: new THREE.Vector3(0, 1.65, 16),
    areas,
    mapBuildings,
    tramStates: trams.states,
    update(delta: number, elapsed: number, playerPosition: THREE.Vector3): void {
      trams.update(delta);
      population.update(elapsed);
      markets.update(elapsed);
      sky.update(delta, elapsed, playerPosition);
      if (waypoint.visible) {
        waypoint.rotation.y = elapsed * 0.65;
        const pulse = 1 + Math.sin(elapsed * 3) * 0.08;
        ring.scale.setScalar(pulse);
      }
    },
    setChristmas(enabled: boolean): void {
      christmas = enabled;
      markets.setChristmas(enabled);
      sky.setChristmas(enabled);
    },
    setTime(time: TimeOfDay): void {
      sky.setTime(time);
    },
    setWaypoint(position: THREE.Vector3 | null): void {
      waypoint.visible = position !== null;
      if (position) waypoint.position.set(position.x, groundHeightAt(position.x, position.z), position.z);
    },
    getDynamicColliders(): CollisionBox[] {
      return trams.colliders;
    },
    getLocation(x: number, z: number): string {
      const area = areas.find((candidate) => x >= candidate.minX && x <= candidate.maxX && z >= candidate.minZ && z <= candidate.maxZ);
      if (area) return area.name;
      if (z > 130) return 'Marienberg';
      return 'Würzburger Altstadt';
    },
    getInteraction(x: number, z: number): InteractionPrompt | null {
      if (near(x, z, -48, -17.5, 5)) {
        return { title: 'Dom St. Kilian', copy: z > -20 ? 'Der offene Eingang liegt direkt vor dir.' : 'Du bist im Innenraum · Mittelgang und Altar erkundbar.' };
      }
      if (near(x, z, 26, -6.5, 4)) {
        return { title: 'Marienkapelle', copy: z > -8 ? 'Tritt durch den offenen Eingang ein.' : 'Ein stiller, begehbarer Innenraum am Marktplatz.' };
      }
      if (christmas && near(x, z, 5, 3, 7)) {
        return { title: 'Würzburger Weihnachtsmarkt', copy: 'Glühwein, Kunsthandwerk und Lichterketten rund um den Baum.' };
      }
      if (near(x, z, -58, 82, 7)) {
        return { title: 'Alte Mainbrücke', copy: 'Folge der Brücke über den Main zur Festung Marienberg.' };
      }
      return null;
    }
  };
  population.update(0);
  return world;
}
