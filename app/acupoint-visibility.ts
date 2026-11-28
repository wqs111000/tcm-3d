import {DoubleSide, Ray, Vector3, type BufferGeometry} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import type {Vec3} from './teaching';

const trees = new WeakMap<BufferGeometry, MeshBVH>();
const ray = new Ray(), surfaceNormal = new Vector3();

export function visibleAcupoint(skin: BufferGeometry, eye: Vector3, marker: Vector3, normal: Vec3) {
 ray.direction.subVectors(marker, eye).normalize();
 if (surfaceNormal.fromArray(normal).dot(ray.direction) >= 0) return false;
 let tree = trees.get(skin);
 if (!tree) {
  // Baked point anchors refer to the original triangle indices.
  const options = {indirect: true, setBoundingBox: false};
  tree = new MeshBVH(skin, options);
  trees.set(skin, tree);
 }
 ray.origin.copy(eye);
 return !tree.raycastFirst(ray, DoubleSide, 0, eye.distanceTo(marker) - .0001);
}
