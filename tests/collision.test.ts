import { describe, expect, it } from 'vitest';
import { CollisionWorld, cathedralBoundary, fortressBoundary, kaeppeleBoundary, neumuensterBoundary, panoramaBoundary, residenceBoundary } from '../src/interior/collision';

describe('interior collision', () => {
  it('keeps the player inside each room', () => {
    expect(residenceBoundary(0, 0)).toBe(true);
    expect(residenceBoundary(8, 0)).toBe(false);
    expect(cathedralBoundary(0, 20)).toBe(true);
    expect(cathedralBoundary(0, 22)).toBe(false);
    expect(fortressBoundary(3, 4)).toBe(true);
    expect(fortressBoundary(12, 0)).toBe(false);
    expect(neumuensterBoundary(0, 27)).toBe(true);
    expect(neumuensterBoundary(11, 0)).toBe(false);
    expect(kaeppeleBoundary(3, 4)).toBe(true);
    expect(kaeppeleBoundary(11, 0)).toBe(false);
    expect(panoramaBoundary(12, 0)).toBe(true);
  });

  it('allows the central residence door but blocks partition walls', () => {
    const world = new CollisionWorld(residenceBoundary);
    world.addBox(-4.8, -7, 6.4, 0.28);
    world.addBox(4.8, -7, 6.4, 0.28);
    expect(world.isWalkable(0, -7)).toBe(true);
    expect(world.isWalkable(4.8, -7)).toBe(false);
    expect(world.isWalkable(-4.8, -7)).toBe(false);
  });

  it('blocks columns and furniture with a small player radius', () => {
    const world = new CollisionWorld(cathedralBoundary);
    world.addBox(5.8, 6, 1.04, 1.04);
    expect(world.isWalkable(5.8, 6)).toBe(false);
    expect(world.isWalkable(5.8, 6.7)).toBe(false);
    expect(world.isWalkable(5.8, 7.2)).toBe(true);
    expect(world.isWalkable(0, 6)).toBe(true);
  });
});
