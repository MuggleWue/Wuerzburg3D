export interface CollisionBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function residenceBoundary(x: number, z: number): boolean {
  return Math.abs(x) <= 7.35 && z >= -48.3 && z <= 6.3;
}

export function cathedralBoundary(x: number, z: number): boolean {
  return Math.abs(x) <= 8.2 && z >= -21.2 && z <= 20.5;
}

export function fortressBoundary(x: number, z: number): boolean {
  return Math.hypot(x, z) <= 11.1;
}

export function neumuensterBoundary(x: number, z: number): boolean {
  return Math.abs(x) <= 10.2 && z >= -27.2 && z <= 27.2;
}

export function kaeppeleBoundary(x: number, z: number): boolean {
  return Math.hypot(x, z) <= 10.2;
}

export function panoramaBoundary(x: number, z: number): boolean {
  return Math.hypot(x, z) <= 18;
}

export class CollisionWorld {
  private readonly boxes: CollisionBox[] = [];

  constructor(private readonly boundary: (x: number, z: number) => boolean) {}

  addBox(centerX: number, centerZ: number, width: number, depth: number): void {
    this.boxes.push({
      minX: centerX - width / 2,
      maxX: centerX + width / 2,
      minZ: centerZ - depth / 2,
      maxZ: centerZ + depth / 2,
    });
  }

  isWalkable(x: number, z: number, playerRadius = 0.28): boolean {
    if (!this.boundary(x, z)) return false;
    return !this.boxes.some(box =>
      x > box.minX - playerRadius &&
      x < box.maxX + playerRadius &&
      z > box.minZ - playerRadius &&
      z < box.maxZ + playerRadius
    );
  }
}
