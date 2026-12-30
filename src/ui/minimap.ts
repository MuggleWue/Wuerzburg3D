import type * as THREE from 'three';
import type { WorldSystem } from '../world/index';

export class Minimap {
  private readonly context: CanvasRenderingContext2D;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly world: WorldSystem
  ) {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Minimap wird nicht unterstützt.');
    this.context = context;
  }

  render(player: THREE.Vector3, yaw: number, waypoint: THREE.Vector3 | null): void {
    const context = this.context;
    const size = this.canvas.width;
    const mapX = (x: number) => ((x + 170) / 340) * size;
    const mapY = (z: number) => ((z + 130) / 360) * size;
    const rect = (minX: number, maxX: number, minZ: number, maxZ: number, color: string) => {
      context.fillStyle = color;
      context.fillRect(mapX(minX), mapY(minZ), mapX(maxX) - mapX(minX), mapY(maxZ) - mapY(minZ));
    };
    context.clearRect(0, 0, size, size);
    context.fillStyle = '#24332d';
    context.fillRect(0, 0, size, size);
    rect(-162, 162, -120, 86, '#35463c');
    rect(-170, 170, 88, 116, '#416d78');
    rect(-90, -26, 170, 226, '#405443');
    rect(-28, 38, -27, 27, '#777561');
    context.strokeStyle = '#667066';
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(mapX(-166), mapY(50));
    context.lineTo(mapX(166), mapY(50));
    context.moveTo(mapX(-166), mapY(-75));
    context.lineTo(mapX(166), mapY(-75));
    for (const x of [-145, -85, 75, 145]) {
      context.moveTo(mapX(x), mapY(-124));
      context.lineTo(mapX(x), mapY(86));
    }
    context.stroke();
    for (const building of this.world.mapBuildings) {
      rect(building.minX, building.maxX, building.minZ, building.maxZ, building.tag === 'building' ? '#a79f88' : '#d0b48a');
    }
    rect(-63, -33, -65, -18, '#b86b52');
    rect(20, 32, -21, -7, '#c47b5e');
    context.strokeStyle = '#d7c6a5';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(mapX(-58), mapY(74));
    context.lineTo(mapX(-58), mapY(130));
    context.stroke();
    for (const tram of this.world.tramStates) {
      context.fillStyle = '#e05d55';
      context.fillRect(mapX(tram.x) - 7, mapY(tram.z) - 2, 14, 4);
    }
    if (waypoint) {
      context.strokeStyle = '#f0a17f';
      context.lineWidth = 2;
      context.setLineDash([5, 5]);
      context.beginPath();
      context.moveTo(mapX(player.x), mapY(player.z));
      context.lineTo(mapX(waypoint.x), mapY(waypoint.z));
      context.stroke();
      context.setLineDash([]);
      context.beginPath();
      context.arc(mapX(waypoint.x), mapY(waypoint.z), 6, 0, Math.PI * 2);
      context.stroke();
    }
    context.save();
    context.translate(mapX(player.x), mapY(player.z));
    context.rotate(-yaw);
    context.fillStyle = '#f7f3e8';
    context.strokeStyle = '#17231f';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, -9);
    context.lineTo(6, 7);
    context.lineTo(0, 4);
    context.lineTo(-6, 7);
    context.closePath();
    context.fill();
    context.stroke();
    context.restore();
  }
}
