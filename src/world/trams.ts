import * as THREE from 'three';
import type { CollisionBox } from '../game/collision';
import { createLabel, cylinderBetween } from './geometry';
import type { Materials } from './materials';

interface TramState {
  group: THREE.Group;
  collider: CollisionBox;
  x: number;
  z: number;
  direction: number;
  speed: number;
}

export interface TramSystem {
  colliders: CollisionBox[];
  states: Array<{ x: number; z: number; line: string }>;
  update(delta: number): void;
}

function createTram(line: string, destination: string, materials: Materials): THREE.Group {
  const group = new THREE.Group();
  group.name = `wvv-gt-n-${line}`;
  const box = (size: [number, number, number], position: [number, number, number], material: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.position.set(...position);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  box([26, 0.55, 2.35], [0, 0.72, 0], materials.metal);
  box([26, 2.15, 2.5], [0, 1.85, 0], materials.tramSide);
  for (const end of [-1, 1]) {
    box([0.42, 2.15, 2.52], [end * 12.82, 1.85, 0], materials.tramRed);
  }
  box([25.7, 0.42, 2.35], [0, 3.08, 0], materials.tramCream);
  box([24.8, 0.18, 2.52], [0, 1.12, 0], materials.tramRed);
  for (const x of [-4.2, 4.2]) {
    box([0.38, 2.45, 2.56], [x, 1.95, 0], materials.metal);
    for (const z of [-1.3, 1.3]) {
      for (const rib of [-0.12, 0, 0.12]) box([0.08, 2.3, 0.05], [x + rib, 1.95, z], materials.tramCream);
    }
  }
  for (const side of [-1, 1]) {
    box([24.7, 1.15, 0.07], [0, 2.35, side * 1.27], materials.tramGlass);
    for (let x = -12; x <= 12; x += 2.15) {
      box([0.13, 1.2, 0.09], [x, 2.35, side * 1.31], materials.tramSide);
    }
    for (const x of [-8, 0, 8]) {
      box([1.25, 1.95, 0.09], [x, 1.85, side * 1.32], materials.tramGlass);
      box([0.07, 1.95, 0.1], [x, 1.85, side * 1.34], materials.tramCream);
    }
    const branding = createLabel('wvv  |  WÜRZBURG', 6.2, 0.62, { color: '#a93428', fontSize: 92, fontFamily: 'Arial' });
    branding.position.set(-1.5, 1.52, side * 1.34);
    branding.rotation.y = side === 1 ? 0 : Math.PI;
    group.add(branding);
  }
  for (const end of [-1, 1]) {
    box([0.08, 1.3, 2.15], [end * 13.02, 2.3, 0], materials.tramGlass);
    box([0.1, 0.55, 2.3], [end * 13.04, 1.25, 0], materials.tramRed);
    for (const z of [-0.78, 0.78]) {
      box([0.12, 0.28, 0.38], [end * 13.1, 1.35, z], materials.lamp);
    }
    const sign = createLabel(`${line}  ${destination}`, 2.25, 0.42, { color: '#ffd86a', background: '#17231f', fontSize: 82 });
    sign.position.set(end * 13.08, 3.05, 0);
    sign.rotation.y = end * Math.PI / 2;
    const accessibility = createLabel('♿', 0.42, 0.42, { color: '#ffffff', background: '#2463a7', fontSize: 150 });
    accessibility.position.set(end * 13.11, 1.3, 0);
    accessibility.rotation.y = end * Math.PI / 2;
    group.add(sign, accessibility);
  }
  for (const x of [-9, -5.5, 5.5, 9]) {
    for (const z of [-1.05, 1.05]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 12), materials.metal);
      wheel.position.set(x, 0.48, z);
      wheel.rotation.x = Math.PI / 2;
      group.add(wheel);
    }
  }
  for (const x of [-6, 5.5]) {
    box([2.2, 0.5, 1.45], [x, 3.48, 0], materials.tramCream);
    box([1.5, 0.12, 1.1], [x, 3.79, 0], materials.metal);
  }
  for (const x of [-1.8, 1.8]) {
    const insulator = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.35, 8), materials.tramCream);
    insulator.position.set(x, 3.45, 0);
    group.add(insulator);
  }
  group.add(cylinderBetween(new THREE.Vector3(-1.8, 3.6, 0), new THREE.Vector3(0, 6.25, 0), 0.045, materials.metal));
  group.add(cylinderBetween(new THREE.Vector3(0, 6.25, 0), new THREE.Vector3(1.8, 3.6, 0), 0.045, materials.metal));
  group.add(cylinderBetween(new THREE.Vector3(-1.8, 3.6, -0.55), new THREE.Vector3(0, 6.25, -0.55), 0.035, materials.metal));
  group.add(cylinderBetween(new THREE.Vector3(0, 6.25, -0.55), new THREE.Vector3(1.8, 3.6, -0.55), 0.035, materials.metal));
  box([3.2, 0.08, 0.14], [0, 6.48, 0], materials.metal);
  return group;
}

export function createTrams(scene: THREE.Scene, materials: Materials): TramSystem {
  const states: TramState[] = [];
  const definitions = [
    { line: '1', destination: 'GROMBÜHL', x: -105, z: 46, direction: 1, speed: 7.2 },
    { line: '4', destination: 'ZELLERAU', x: 85, z: 54, direction: -1, speed: 6.6 },
    { line: '5', destination: 'ROTTENBAUER', x: 92, z: 46, direction: 1, speed: 7.2 }
  ];
  for (const definition of definitions) {
    const group = createTram(definition.line, definition.destination, materials);
    group.position.set(definition.x, 0.08, definition.z);
    group.rotation.y = definition.direction === 1 ? 0 : Math.PI;
    scene.add(group);
    const collider: CollisionBox = { minX: definition.x - 13.2, maxX: definition.x + 13.2, minZ: definition.z - 1.5, maxZ: definition.z + 1.5, tag: 'tram' };
    states.push({ group, collider, ...definition });
  }
  return {
    colliders: states.map((state) => state.collider),
    states: states.map((state) => ({ x: state.x, z: state.z, line: definitions[states.indexOf(state)].line })),
    update(delta: number): void {
      states.forEach((state, index) => {
        state.x += state.direction * state.speed * delta;
        if (state.x > 176) state.x = -176;
        if (state.x < -176) state.x = 176;
        state.group.position.x = state.x;
        state.collider.minX = state.x - 13.2;
        state.collider.maxX = state.x + 13.2;
        this.states[index].x = state.x;
        this.states[index].z = state.z;
      });
    }
  };
}
