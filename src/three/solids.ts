import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';

/** Models with more triangles than this get a search tree of their own the first time something looks at them. */
const HEAVY = 500;

/**
 * Everything in a room that's solid, with a box around each piece. The camera, the walking grid and the things that
 * need a place to stand all ask the same question hundreds of times: what's in the way? With the boxes, almost every
 * piece can be ruled out without a closer look.
 */
export class Solids {
  /** x0, y0, z0, x1, y1, z1 for each piece. */
  private boxes: Float32Array;
  private ray = new THREE.Raycaster();

  constructor(readonly meshes: THREE.Mesh[]) {
    this.ray.layers.enable(7);
    this.boxes = new Float32Array(meshes.length * 6);
    const box = new THREE.Box3();

    meshes.forEach((m, i) => {
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      box.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld);
      this.boxes.set([box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z], i * 6);
    });
  }

  /** The first thing on the way from here in this direction, or null. */
  first(from: THREE.Vector3, direction: THREE.Vector3, far: number, near = 0): THREE.Intersection | null {
    const B = this.boxes, { x, y, z } = from, close: THREE.Mesh[] = [];
    const ix = 1 / (direction.x || 1e-12), iy = 1 / (direction.y || 1e-12);
    const iz = 1 / (direction.z || 1e-12);

    for (let i = 0, o = 0; o < B.length; i++, o += 6) {
      const ax = (B[o] - 1e-3 - x) * ix, bx = (B[o + 3] + 1e-3 - x) * ix;
      const ay = (B[o + 1] - 1e-3 - y) * iy, by = (B[o + 4] + 1e-3 - y) * iy;
      const az = (B[o + 2] - 1e-3 - z) * iz, bz = (B[o + 5] + 1e-3 - z) * iz;
      const enter = Math.max(Math.min(ax, bx), Math.min(ay, by), Math.min(az, bz), near);
      const leave = Math.min(Math.max(ax, bx), Math.max(ay, by), Math.max(az, bz), far);
      if (enter <= leave) close.push(this.meshes[i]);
    }

    if (!close.length) return null;

    for (const m of close) {
      const g = m.geometry as THREE.BufferGeometry & { boundsTree?: MeshBVH };
      if (!g.boundsTree && (g.index ? g.index.count : g.getAttribute('position').count) > HEAVY * 3)
        g.boundsTree = new MeshBVH(g);
    }

    this.ray.set(from, direction);
    this.ray.near = near;
    this.ray.far = far;
    return this.ray.intersectObjects(close, false)[0] || null;
  }

  blocked(from: THREE.Vector3, direction: THREE.Vector3, far: number) { return !!this.first(from, direction, far); }
}
