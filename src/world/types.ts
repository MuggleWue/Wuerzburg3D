import * as THREE from 'three';
import type { CollisionBox } from '../game/collision';
import type { GeometryBatcher, InstanceBatch } from './geometry';
import type { Materials } from './materials';

export interface CityContext {
  scene: THREE.Scene;
  materials: Materials;
  batch: GeometryBatcher;
  groundBatch: GeometryBatcher;
  windows: InstanceBatch;
  windowFrames: InstanceBatch;
  doors: InstanceBatch;
  chimneys: InstanceBatch;
  lampPosts: InstanceBatch;
  lampBulbs: InstanceBatch;
  treeTrunks: InstanceBatch;
  treeCrowns: InstanceBatch;
  colliders: CollisionBox[];
  mapBuildings: CollisionBox[];
}

export interface CityArea {
  id: string;
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function addCollider(
  context: CityContext,
  centerX: number,
  centerZ: number,
  width: number,
  depth: number,
  tag: string,
  rotationY = 0
): CollisionBox {
  const swap = Math.abs(Math.sin(rotationY)) > 0.5;
  const actualWidth = swap ? depth : width;
  const actualDepth = swap ? width : depth;
  const collider: CollisionBox = {
    minX: centerX - actualWidth / 2,
    maxX: centerX + actualWidth / 2,
    minZ: centerZ - actualDepth / 2,
    maxZ: centerZ + actualDepth / 2,
    tag
  };
  context.colliders.push(collider);
  if (tag === 'building' || tag === 'landmark' || tag === 'dom' || tag === 'chapel') {
    context.mapBuildings.push(collider);
  }
  return collider;
}

export function rotateLocal(x: number, z: number, rotationY: number): { x: number; z: number } {
  const cosine = Math.cos(rotationY);
  const sine = Math.sin(rotationY);
  return { x: x * cosine + z * sine, z: -x * sine + z * cosine };
}
