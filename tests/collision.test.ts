import { describe, expect, it } from 'vitest';
import { CollisionWorld, type CollisionBox, type WorldBounds } from '../src/game/collision';

const bounds: WorldBounds = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };
const box = (minX: number, maxX: number, minZ: number, maxZ: number): CollisionBox => ({ minX, maxX, minZ, maxZ });

describe('CollisionWorld', () => {
  it('blocks movement through a solid building', () => {
    const world = new CollisionWorld([box(4, 10, -5, 5)]);
    const result = world.move({ x: 0, z: 0 }, { x: 8, z: 0 }, 0.4, bounds);
    expect(result.x).toBeLessThan(4);
    expect(result.collided).toBe(true);
  });

  it('slides along a wall instead of stopping both axes', () => {
    const world = new CollisionWorld([box(4, 10, -5, 5)]);
    const result = world.move({ x: 0, z: 0 }, { x: 8, z: 3 }, 0.4, bounds);
    expect(result.x).toBeLessThan(4);
    expect(result.z).toBeGreaterThan(2.9);
  });

  it('allows passage through an open cathedral doorway', () => {
    const world = new CollisionWorld([
      box(-8, -2, -1, 1),
      box(2, 8, -1, 1),
      box(-8, -7, -12, 12),
      box(7, 8, -12, 12)
    ]);
    const result = world.move({ x: 0, z: 5 }, { x: 0, z: -12 }, 0.4, bounds);
    expect(result.z).toBeLessThan(-6);
    expect(result.collided).toBe(false);
  });

  it('blocks the cathedral wall next to the doorway', () => {
    const world = new CollisionWorld([box(-8, -2, -1, 1), box(2, 8, -1, 1)]);
    const result = world.move({ x: 4, z: 5 }, { x: 0, z: -8 }, 0.4, bounds);
    expect(result.z).toBeGreaterThan(1);
    expect(result.collided).toBe(true);
  });

  it('honours dynamically disabled market stalls', () => {
    const stall = { ...box(-2, 2, -2, 2), disabled: true };
    const world = new CollisionWorld([stall]);
    expect(world.isBlocked(0, 0, 0.4)).toBe(false);
    stall.disabled = false;
    expect(world.isBlocked(0, 0, 0.4)).toBe(true);
  });

  it('includes moving tram bounds in collision checks', () => {
    const world = new CollisionWorld([]);
    const tram = box(10, 36, -1.5, 1.5);
    expect(world.isBlocked(20, 0, 0.4, [tram])).toBe(true);
    expect(world.isBlocked(20, 4, 0.4, [tram])).toBe(false);
  });

  it('keeps the player inside the world bounds', () => {
    const world = new CollisionWorld([]);
    const result = world.move({ x: 99, z: 0 }, { x: 10, z: 0 }, 0.4, bounds);
    expect(result.x).toBe(99.6);
    expect(result.collided).toBe(true);
  });
});
