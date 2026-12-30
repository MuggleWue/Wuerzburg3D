import * as THREE from 'three';
import { groundHeightAt } from './city';
import { seededRandom } from './geometry';

interface Person {
  route: number;
  offset: number;
  speed: number;
  direction: number;
  phase: number;
  scale: number;
}

export interface PopulationSystem {
  update(elapsed: number): void;
}

export function createPopulation(scene: THREE.Scene, count = 52): PopulationSystem {
  const routes = [
    new THREE.CatmullRomCurve3([[-18, 0, -18], [12, 0, -18], [12, 0, -4], [34, 0, 2], [34, 0, 18], [-18, 0, 18], [-22, 0, 0]].map(([x, y, z]) => new THREE.Vector3(x, y, z)), true),
    new THREE.CatmullRomCurve3([[-48, 0, -12], [-48, 0, 12], [-28, 0, 12], [-28, 0, -12], [-40, 0, -12]].map(([x, y, z]) => new THREE.Vector3(x, y, z)), true),
    new THREE.CatmullRomCurve3([[-48, 0, -16], [-48, 0, -55], [-47, 0, -55], [-47, 0, -16]].map(([x, y, z]) => new THREE.Vector3(x, y, z)), true),
    new THREE.CatmullRomCurve3([[-58, 0, 65], [-58, 0, 128], [-56, 0, 128], [-56, 0, 65]].map(([x, y, z]) => new THREE.Vector3(x, y, z)), true),
    new THREE.CatmullRomCurve3([[-140, 0, 81], [-70, 0, 81], [-70, 0, 84], [-140, 0, 84]].map(([x, y, z]) => new THREE.Vector3(x, y, z)), true),
    new THREE.CatmullRomCurve3([[102, 0, -18], [118, 0, -18], [118, 0, -2], [102, 0, -2]].map(([x, y, z]) => new THREE.Vector3(x, y, z)), true)
  ].map((route) => ({ curve: route, length: route.getLength() }));
  const random = seededRandom(7654);
  const people: Person[] = Array.from({ length: count }, (_, index) => ({
    route: index < 18 ? 0 : index < 26 ? 1 : index < 32 ? 2 : index < 38 ? 3 : index < 44 ? 4 : 5,
    offset: random(),
    speed: 0.75 + random() * 0.65,
    direction: random() > 0.25 ? 1 : -1,
    phase: random() * Math.PI * 2,
    scale: 0.88 + random() * 0.2
  }));
  const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  const headMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  const legMaterial = new THREE.MeshStandardMaterial({ color: 0x34413d, roughness: 1 });
  const body = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.38, 0.85, 7), bodyMaterial, count);
  const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 8, 6), headMaterial, count);
  const leftLeg = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.75, 0.18), legMaterial, count);
  const rightLeg = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.75, 0.18), legMaterial, count);
  const leftArm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.72, 0.14), bodyMaterial, count);
  const rightArm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.72, 0.14), bodyMaterial, count);
  const meshes = [body, head, leftLeg, rightLeg, leftArm, rightArm];
  for (const mesh of meshes) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
  }
  const shirtColors = [0xa84f3f, 0x335f59, 0xd2a24c, 0x41566f, 0x7c4f68, 0xd5c7a5, 0x536c3f, 0x8b5138];
  const skinColors = [0xf0c9a5, 0xdca77e, 0xb87956, 0x8b553b, 0xe2b58e];
  people.forEach((_person, index) => {
    const shirt = new THREE.Color(shirtColors[index % shirtColors.length]);
    body.setColorAt(index, shirt);
    leftArm.setColorAt(index, shirt);
    rightArm.setColorAt(index, shirt);
    head.setColorAt(index, new THREE.Color(skinColors[index % skinColors.length]));
  });
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();

  const setPart = (mesh: THREE.InstancedMesh, index: number, x: number, y: number, z: number, yaw: number, swing: number, personScale: number, partScale: [number, number, number] = [1, 1, 1]) => {
    position.set(x, y, z);
    scale.set(personScale * partScale[0], personScale * partScale[1], personScale * partScale[2]);
    euler.set(swing, yaw, 0, 'YXZ');
    quaternion.setFromEuler(euler);
    matrix.compose(position, quaternion, scale);
    mesh.setMatrixAt(index, matrix);
  };

  return {
    update(elapsed: number): void {
      people.forEach((person, index) => {
        const route = routes[person.route];
        const rawT = person.offset + (elapsed * person.speed * person.direction) / route.length;
        const t = ((rawT % 1) + 1) % 1;
        const point = route.curve.getPointAt(t);
        const tangent = route.curve.getTangentAt(t).multiplyScalar(person.direction);
        const yaw = Math.atan2(tangent.x, tangent.z);
        const ground = groundHeightAt(point.x, point.z);
        const stride = Math.sin(elapsed * 7 * person.speed + person.phase);
        const bob = Math.abs(Math.sin(elapsed * 7 * person.speed + person.phase)) * 0.045;
        const s = person.scale;
        setPart(body, index, point.x, ground + (1.18 + bob) * s, point.z, yaw, 0, s);
        setPart(head, index, point.x, ground + (1.78 + bob) * s, point.z, yaw, 0, s);
        setPart(leftLeg, index, point.x + Math.cos(yaw) * 0.14 * s, ground + 0.43 * s, point.z - Math.sin(yaw) * 0.14 * s, yaw, stride * 0.45, s);
        setPart(rightLeg, index, point.x - Math.cos(yaw) * 0.14 * s, ground + 0.43 * s, point.z + Math.sin(yaw) * 0.14 * s, yaw, -stride * 0.45, s);
        setPart(leftArm, index, point.x + Math.cos(yaw) * 0.37 * s, ground + 1.2 * s, point.z - Math.sin(yaw) * 0.37 * s, yaw, -stride * 0.35, s);
        setPart(rightArm, index, point.x - Math.cos(yaw) * 0.37 * s, ground + 1.2 * s, point.z + Math.sin(yaw) * 0.37 * s, yaw, stride * 0.35, s);
      });
      for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
    }
  };
}
