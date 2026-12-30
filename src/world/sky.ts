import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { seededRandom } from './geometry';
import type { Materials } from './materials';

export type TimeOfDay = 'day' | 'sunset' | 'night';

export interface SkySystem {
  setTime(time: TimeOfDay): void;
  setChristmas(enabled: boolean): void;
  update(delta: number, elapsed: number, playerPosition: THREE.Vector3): void;
}

function cloudTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas wird nicht unterstützt.');
  const random = seededRandom(8392);
  for (let index = 0; index < 18; index += 1) {
    const x = 35 + random() * 186;
    const y = 40 + random() * 50;
    const radius = 20 + random() * 35;
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, 'rgba(255,255,255,0.72)');
    gradient.addColorStop(0.55, 'rgba(255,255,255,0.36)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = gradient;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  return new THREE.CanvasTexture(canvas);
}

export function createSky(scene: THREE.Scene, materials: Materials, initialTime: TimeOfDay = 'sunset'): SkySystem {
  scene.fog = new THREE.FogExp2(0xc58f72, 0.0032);
  const sky = new Sky();
  sky.scale.setScalar(450);
  scene.add(sky);
  const hemisphere = new THREE.HemisphereLight(0xc9e1ef, 0x5c5142, 1);
  scene.add(hemisphere);
  const sun = new THREE.DirectionalLight(0xffb37a, 2.4);
  sun.position.set(-90, 110, 55);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -125;
  sun.shadow.camera.right = 125;
  sun.shadow.camera.top = 125;
  sun.shadow.camera.bottom = -125;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 360;
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.035;
  scene.add(sun, sun.target);

  const random = seededRandom(9917);
  const cloudMap = cloudTexture();
  const clouds: Array<{ mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; speed: number }> = [];
  for (let index = 0; index < 18; index += 1) {
    const material = new THREE.MeshBasicMaterial({
      map: cloudMap,
      transparent: true,
      opacity: 0.64,
      depthWrite: false,
      side: THREE.DoubleSide,
      color: 0xfff1df
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = random() * Math.PI;
    mesh.position.set(
      index < 8 ? -120 + index * 35 : -210 + random() * 420,
      index < 8 ? 55 + (index % 4) * 18 : 65 + random() * 45,
      index < 8 ? -70 - (index % 2) * 45 : -170 + random() * 390
    );
    mesh.scale.set(45 + random() * 45, 25 + random() * 25, 1);
    scene.add(mesh);
    clouds.push({ mesh, speed: 2.8 + random() * 3.8 });
  }

  const birdCount = 14;
  const birdPositions = new Float32Array(birdCount * 4 * 3);
  const birdGeometry = new THREE.BufferGeometry();
  birdGeometry.setAttribute('position', new THREE.BufferAttribute(birdPositions, 3));
  const birds = new THREE.LineSegments(birdGeometry, new THREE.LineBasicMaterial({ color: 0x34413e, transparent: true, opacity: 0.75 }));
  birds.frustumCulled = false;
  scene.add(birds);

  const starPositions: number[] = [];
  for (let index = 0; index < 700; index += 1) {
    const theta = random() * Math.PI * 2;
    const phi = random() * Math.PI * 0.48;
    const radius = 350;
    starPositions.push(Math.cos(theta) * Math.sin(phi) * radius, Math.cos(phi) * radius, Math.sin(theta) * Math.sin(phi) * radius);
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: 0xe8edff, size: 0.85, transparent: true, opacity: 0.85, depthWrite: false }));
  stars.visible = false;
  scene.add(stars);

  const snowCount = 1200;
  const snowPositions = new Float32Array(snowCount * 3);
  const snowSpeeds = new Float32Array(snowCount);
  for (let index = 0; index < snowCount; index += 1) {
    const near = index % 3 === 0;
    snowPositions[index * 3] = (near ? -18 : -95) + random() * (near ? 36 : 190);
    snowPositions[index * 3 + 1] = random() * (near ? 22 : 55);
    snowPositions[index * 3 + 2] = (near ? -18 : -95) + random() * (near ? 36 : 190);
    snowSpeeds[index] = 1.8 + random() * 2.8;
  }
  const snowGeometry = new THREE.BufferGeometry();
  snowGeometry.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snow = new THREE.Points(snowGeometry, new THREE.PointsMaterial({ color: 0xf4f6f2, size: 0.26, transparent: true, opacity: 0.86, depthWrite: false }));
  snow.visible = false;
  snow.frustumCulled = false;
  scene.add(snow);

  let time = initialTime;
  let christmas = false;
  const setTime = (next: TimeOfDay) => {
    time = next;
    const uniforms = sky.material.uniforms;
    uniforms.turbidity.value = next === 'day' ? 5 : next === 'sunset' ? 9 : 12;
    uniforms.rayleigh.value = next === 'day' ? 1.1 : next === 'sunset' ? 2.4 : 0.35;
    uniforms.mieCoefficient.value = next === 'sunset' ? 0.006 : 0.004;
    uniforms.mieDirectionalG.value = 0.82;
    const elevation = next === 'day' ? 52 : next === 'sunset' ? 7 : -12;
    const azimuth = next === 'day' ? 135 : 115;
    const phi = THREE.MathUtils.degToRad(90 - elevation);
    const theta = THREE.MathUtils.degToRad(azimuth);
    const sunPosition = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
    uniforms.sunPosition.value.copy(sunPosition);
    sun.position.copy(sunPosition).multiplyScalar(180);
    sun.intensity = next === 'day' ? 3 : next === 'sunset' ? 2.4 : 0.22;
    sun.color.set(next === 'day' ? 0xfff4df : next === 'sunset' ? 0xffb37a : 0x91a7d2);
    hemisphere.intensity = next === 'day' ? 1.65 : next === 'sunset' ? 0.95 : 0.28;
    hemisphere.color.set(next === 'night' ? 0x6f83a8 : 0xc9e1ef);
    const fogColor = next === 'day' ? 0xb8c9cd : next === 'sunset' ? 0xc58f72 : 0x111c2c;
    (scene.fog as THREE.FogExp2).color.set(fogColor);
    (scene.fog as THREE.FogExp2).density = next === 'night' ? 0.0042 : 0.0032;
    stars.visible = next === 'night';
    birds.visible = next !== 'night';
    materials.window.emissiveIntensity = next === 'night' ? 1.25 : next === 'sunset' ? 0.18 : 0;
    materials.lamp.emissiveIntensity = next === 'day' ? 0.25 : 2.2;
    clouds.forEach(({ mesh }) => {
      mesh.material.color.set(next === 'night' ? 0x53606f : next === 'sunset' ? 0xffe0c2 : 0xffffff);
      mesh.material.opacity = next === 'night' ? 0.22 : 0.64;
    });
  };
  setTime(initialTime);

  return {
    setTime,
    setChristmas(enabled: boolean): void {
      christmas = enabled;
      snow.visible = enabled;
    },
    update(delta: number, elapsed: number, playerPosition: THREE.Vector3): void {
      for (const cloud of clouds) {
        cloud.mesh.position.x += cloud.speed * delta;
        cloud.mesh.position.z += delta * 0.35;
        if (cloud.mesh.position.x > 230) cloud.mesh.position.x = -230;
        if (cloud.mesh.position.z > 220) cloud.mesh.position.z = -220;
      }
      if (birds.visible) {
        for (let index = 0; index < birdCount; index += 1) {
          const x = playerPosition.x + ((elapsed * (5 + index * 0.17) + index * 17) % 140) - 70;
          const y = playerPosition.y + 24 + (index % 5) * 3 + Math.sin(elapsed * 0.7 + index) * 3;
          const z = playerPosition.z - 55 + (index % 7) * 12 + Math.sin(elapsed * 0.35 + index) * 12;
          const flap = Math.sin(elapsed * 8 + index * 1.7) * 0.8;
          const offset = index * 12;
          birdPositions[offset] = x - 1.1;
          birdPositions[offset + 1] = y + flap;
          birdPositions[offset + 2] = z;
          birdPositions[offset + 3] = x;
          birdPositions[offset + 4] = y;
          birdPositions[offset + 5] = z + 0.35;
          birdPositions[offset + 6] = x;
          birdPositions[offset + 7] = y;
          birdPositions[offset + 8] = z + 0.35;
          birdPositions[offset + 9] = x + 1.1;
          birdPositions[offset + 10] = y + flap;
          birdPositions[offset + 11] = z;
        }
        birdGeometry.attributes.position.needsUpdate = true;
      }
      if (christmas) {
        snow.position.x = playerPosition.x;
        snow.position.z = playerPosition.z;
        for (let index = 0; index < snowCount; index += 1) {
          snowPositions[index * 3 + 1] -= snowSpeeds[index] * delta;
          snowPositions[index * 3] += delta * 0.65;
          if (snowPositions[index * 3 + 1] < 0) {
            const near = index % 3 === 0;
            snowPositions[index * 3 + 1] = near ? 22 : 55;
            snowPositions[index * 3] = (near ? -18 : -95) + random() * (near ? 36 : 190);
            snowPositions[index * 3 + 2] = (near ? -18 : -95) + random() * (near ? 36 : 190);
          }
        }
        snowGeometry.attributes.position.needsUpdate = true;
      }
      const water = scene.getObjectByName('main-water');
      if (water) water.position.y = -0.72 + Math.sin(elapsed * 0.8) * 0.035;
      stars.rotation.y = elapsed * 0.002;
      if (time === 'night') sky.material.uniforms.sunPosition.value.y = -0.2;
    }
  };
}
