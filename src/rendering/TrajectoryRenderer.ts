import * as THREE from 'three';
import type { CelestialBody } from '../objects/CelestialBody';
import type { Vec3 } from '../physics/vector';

const ANGLE_THRESHOLD_DEG = 0.5;
const MAX_STEPS_BETWEEN_POINTS = 100;

/**
 * A single body's trajectory: a ring buffer of historical 3D positions stored twice in a
 * Float32 buffer (index i and i + capacity) so the visible history is always one contiguous
 * draw range. Points are stored relative to an origin (the first point) to keep float32
 * precision at astronomical distances. The last vertex is a "head" that tracks the body's
 * current rendered position, so the line always reaches the body.
 */
class Trail {
  readonly line: THREE.Line;
  private attr: THREE.BufferAttribute;
  private total = 0;
  count = 0;
  private origin = { x: 0, y: 0, z: 0 };
  private lastDir = { x: 0, y: 0, z: 0 };
  private hasDir = false;
  private stepsSinceRecord = 0;

  constructor(readonly capacity: number, color: string) {
    const arr = new Float32Array(capacity * 2 * 3);
    this.attr = new THREE.BufferAttribute(arr, 3);
    this.attr.setUsage(THREE.DynamicDrawUsage);
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', this.attr);
    geom.setDrawRange(0, 0);
    const mat = new THREE.LineBasicMaterial({ color: new THREE.Color(color), transparent: true, opacity: 0.8, depthWrite: false });
    this.line = new THREE.Line(geom, mat);
    this.line.frustumCulled = false;
  }

  setColor(color: string): void {
    (this.line.material as THREE.LineBasicMaterial).color.set(color);
  }

  private write(index: number, p: Vec3): void {
    const a = this.attr.array as Float32Array;
    const k = index * 3;
    a[k] = p.x - this.origin.x;
    a[k + 1] = p.y - this.origin.y;
    a[k + 2] = p.z - this.origin.z;
    this.attr.addUpdateRange(k, 3);
  }

  push(p: Vec3): void {
    if (this.count === 0) {
      this.origin = { x: p.x, y: p.y, z: p.z };
      this.line.position.set(p.x, p.y, p.z);
    }
    const w = this.total % this.capacity;
    this.write(w, p);
    this.write(w + this.capacity, p);
    this.total++;
    this.count = Math.min(this.count + 1, this.capacity);
    this.attr.needsUpdate = true;
  }

  /** Called once per physics step: stores a point when the direction of motion has turned enough. */
  sample(p: Vec3, v: Vec3, cosThreshold: number): void {
    const s = Math.hypot(v.x, v.y, v.z);
    if (this.count === 0) {
      this.push(p);
      if (s > 0) {
        this.lastDir = { x: v.x / s, y: v.y / s, z: v.z / s };
        this.hasDir = true;
      }
      this.stepsSinceRecord = 0;
      return;
    }
    this.stepsSinceRecord++;
    if (s === 0) return;
    const dx = v.x / s, dy = v.y / s, dz = v.z / s;
    const turned = !this.hasDir || dx * this.lastDir.x + dy * this.lastDir.y + dz * this.lastDir.z < cosThreshold;
    if (turned || this.stepsSinceRecord >= MAX_STEPS_BETWEEN_POINTS) {
      this.push(p);
      this.lastDir = { x: dx, y: dy, z: dz };
      this.hasDir = true;
      this.stepsSinceRecord = 0;
    }
  }

  /** Updates the head vertex to the body's current rendered position. */
  setHead(p: THREE.Vector3): void {
    if (this.count === 0) {
      this.line.geometry.setDrawRange(0, 0);
      return;
    }
    const start = this.count < this.capacity ? 0 : this.total % this.capacity;
    const head = start + this.count;
    this.write(head, p);
    this.attr.needsUpdate = true;
    this.line.geometry.setDrawRange(start, this.count + 1);
  }

  clear(): void {
    this.total = 0;
    this.count = 0;
    this.hasDir = false;
    this.stepsSinceRecord = 0;
    this.line.geometry.setDrawRange(0, 0);
  }

  dispose(): void {
    this.line.geometry.dispose();
    (this.line.material as THREE.Material).dispose();
  }
}

/** Owns one Trail per body; samples positions every physics step and draws them in 3D. */
export class TrajectoryRenderer {
  readonly group = new THREE.Group();
  private trails = new Map<string, Trail>();
  private cosThreshold = Math.cos(THREE.MathUtils.degToRad(ANGLE_THRESHOLD_DEG));

  constructor(scene: THREE.Scene, private maxPoints: number) {
    scene.add(this.group);
  }

  private ensure(b: CelestialBody): Trail {
    let t = this.trails.get(b.id);
    if (!t) {
      t = new Trail(this.maxPoints, b.color);
      this.trails.set(b.id, t);
      this.group.add(t.line);
    }
    return t;
  }

  /** Records the current physics state (call after every physics step). */
  sample(bodies: readonly CelestialBody[]): void {
    for (const b of bodies) this.ensure(b).sample(b.position, b.velocity, this.cosThreshold);
  }

  /** Per-frame update: head vertices, colours, visibility; removes trails of deleted bodies. */
  update(bodies: readonly CelestialBody[], renderPositions: Map<string, { position: THREE.Vector3 }>, show: boolean): void {
    this.group.visible = show;
    const ids = new Set<string>();
    for (const b of bodies) {
      ids.add(b.id);
      const t = this.ensure(b);
      if (t.count === 0) t.push(b.position);
      t.line.visible = b.trailVisible;
      t.setColor(b.color);
      const rp = renderPositions.get(b.id);
      if (rp) t.setHead(rp.position);
    }
    for (const [id, t] of this.trails) {
      if (!ids.has(id)) this.remove(id);
      void t;
    }
  }

  clear(id: string): void {
    this.trails.get(id)?.clear();
  }

  clearAll(): void {
    for (const t of this.trails.values()) t.clear();
  }

  remove(id: string): void {
    const t = this.trails.get(id);
    if (!t) return;
    this.group.remove(t.line);
    t.dispose();
    this.trails.delete(id);
  }

  removeAll(): void {
    for (const id of [...this.trails.keys()]) this.remove(id);
  }

  setMaxPoints(n: number): void {
    if (n === this.maxPoints) return;
    this.maxPoints = n;
    this.removeAll(); // recreated lazily with the new capacity
  }

  pointCount(id: string): number {
    return this.trails.get(id)?.count ?? 0;
  }
}
