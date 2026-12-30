import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createGableGeometry, GeometryBatcher } from '../src/world/geometry';

describe('GeometryBatcher', () => {
  it('merges indexed boxes with non-indexed gable roofs', () => {
    const scene = new THREE.Scene();
    const material = new THREE.MeshStandardMaterial();
    const batch = new GeometryBatcher();
    batch.addBox([4, 3, 5], [0, 1.5, 0], material);
    batch.addGeometry(createGableGeometry(4, 5, 2), material, [0, 3, 0]);
    const meshes = batch.flush(scene);
    expect(meshes).toHaveLength(1);
    expect(meshes[0].geometry.index).toBeNull();
    expect(meshes[0].geometry.getAttribute('position').count).toBeGreaterThan(0);
    meshes[0].geometry.dispose();
    material.dispose();
  });

  it('merges different indexed primitive types with custom geometry', () => {
    const scene = new THREE.Scene();
    const material = new THREE.MeshStandardMaterial();
    const batch = new GeometryBatcher();
    batch.addGeometry(new THREE.ConeGeometry(2, 4, 4), material, [0, 2, 0]);
    batch.addGeometry(new THREE.TorusGeometry(1, 0.2, 6, 12), material, [0, 3, 0]);
    batch.addGeometry(createGableGeometry(4, 5, 2), material, [0, 4, 0]);
    expect(() => batch.flush(scene)).not.toThrow();
    const mesh = scene.children[0] as THREE.Mesh;
    mesh.geometry.dispose();
    material.dispose();
  });
});
