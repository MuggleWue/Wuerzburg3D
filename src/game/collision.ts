export interface CollisionBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  tag?: string;
  disabled?: boolean;
}

export interface WorldBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface MotionResult {
  x: number;
  z: number;
  collided: boolean;
}

export class CollisionWorld {
  private readonly grid = new Map<string, CollisionBox[]>();

  constructor(
    colliders: CollisionBox[],
    private readonly cellSize = 8
  ) {
    for (const collider of colliders) {
      const minCellX = Math.floor(collider.minX / this.cellSize);
      const maxCellX = Math.floor(collider.maxX / this.cellSize);
      const minCellZ = Math.floor(collider.minZ / this.cellSize);
      const maxCellZ = Math.floor(collider.maxZ / this.cellSize);
      for (let x = minCellX; x <= maxCellX; x += 1) {
        for (let z = minCellZ; z <= maxCellZ; z += 1) {
          const key = `${x}:${z}`;
          const cell = this.grid.get(key) ?? [];
          cell.push(collider);
          this.grid.set(key, cell);
        }
      }
    }
  }

  isBlocked(x: number, z: number, radius: number, additional: CollisionBox[] = []): boolean {
    return this.nearby(x, z, radius, additional).some((collider) => {
      if (collider.disabled) return false;
      const closestX = Math.max(collider.minX, Math.min(x, collider.maxX));
      const closestZ = Math.max(collider.minZ, Math.min(z, collider.maxZ));
      const dx = x - closestX;
      const dz = z - closestZ;
      return dx * dx + dz * dz < radius * radius;
    });
  }

  move(
    position: { x: number; z: number },
    delta: { x: number; z: number },
    radius: number,
    bounds: WorldBounds,
    additional: CollisionBox[] = []
  ): MotionResult {
    let x = Math.max(bounds.minX, Math.min(position.x, bounds.maxX));
    let z = Math.max(bounds.minZ, Math.min(position.z, bounds.maxZ));
    let collided = false;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(delta.x), Math.abs(delta.z)) / Math.max(0.1, radius * 0.55)));
    const stepX = delta.x / steps;
    const stepZ = delta.z / steps;

    for (let index = 0; index < steps; index += 1) {
      const nextX = Math.max(bounds.minX + radius, Math.min(x + stepX, bounds.maxX - radius));
      if (!this.isBlocked(nextX, z, radius, additional)) {
        if (nextX !== x + stepX) collided = true;
        x = nextX;
      } else {
        collided = true;
      }

      const nextZ = Math.max(bounds.minZ + radius, Math.min(z + stepZ, bounds.maxZ - radius));
      if (!this.isBlocked(x, nextZ, radius, additional)) {
        if (nextZ !== z + stepZ) collided = true;
        z = nextZ;
      } else {
        collided = true;
      }
    }

    return { x, z, collided };
  }

  private nearby(x: number, z: number, radius: number, additional: CollisionBox[]): CollisionBox[] {
    const found = new Set<CollisionBox>(additional);
    const minCellX = Math.floor((x - radius) / this.cellSize);
    const maxCellX = Math.floor((x + radius) / this.cellSize);
    const minCellZ = Math.floor((z - radius) / this.cellSize);
    const maxCellZ = Math.floor((z + radius) / this.cellSize);
    for (let cellX = minCellX; cellX <= maxCellX; cellX += 1) {
      for (let cellZ = minCellZ; cellZ <= maxCellZ; cellZ += 1) {
        for (const collider of this.grid.get(`${cellX}:${cellZ}`) ?? []) {
          found.add(collider);
        }
      }
    }
    return [...found];
  }
}
