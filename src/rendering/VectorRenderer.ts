import * as THREE from 'three';
import type { CelestialBody } from '../objects/CelestialBody';
import type { Settings } from '../settings';

export type VectorKind = 'velocity' | 'acceleration' | 'force';

export const VECTOR_COLORS: Record<VectorKind, number> = {
  velocity: 0x4ade80,
  acceleration: 0xfbbf24,
  force: 0xf472b6,
};

export interface VectorLegend {
  kind: VectorKind;
  /** Physical magnitude represented by 1 m of arrow length (unit/m) */
  perMetre: number;
  maxMagnitude: number;
}

function magnitude(kind: VectorKind, b: CelestialBody): { x: number; y: number; z: number } {
  switch (kind) {
    case 'velocity':
      return b.velocity;
    case 'acceleration':
      return b.acceleration;
    case 'force':
      return b.force;
  }
}

/**
 * Draws velocity, acceleration and net gravitational force vectors as arrows whose directions are
 * the true computed directions and whose lengths are proportional to the true magnitudes.
 * The proportionality constant (the display scale) is purely visual and reported in the legend.
 */
export class VectorRenderer {
  readonly group = new THREE.Group();
  private arrows = new Map<string, Record<VectorKind, THREE.ArrowHelper | null>>();
  legend: VectorLegend[] = [];

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
  }

  private arrow(id: string, kind: VectorKind): THREE.ArrowHelper {
    let rec = this.arrows.get(id);
    if (!rec) {
      rec = { velocity: null, acceleration: null, force: null };
      this.arrows.set(id, rec);
    }
    let a = rec[kind];
    if (!a) {
      a = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(), 1, VECTOR_COLORS[kind]);
      a.line.frustumCulled = false;
      a.cone.frustumCulled = false;
      rec[kind] = a;
      this.group.add(a);
    }
    return a;
  }

  update(
    bodies: readonly CelestialBody[],
    renderState: Map<string, { position: THREE.Vector3; displayRadius: number }>,
    settings: Settings,
    cameraDistance: number,
  ): void {
    const kinds: VectorKind[] = [];
    if (settings.showVelocity) kinds.push('velocity');
    if (settings.showAcceleration) kinds.push('acceleration');
    if (settings.showForce) kinds.push('force');
    const ids = new Set(bodies.map((b) => b.id));
    for (const [id, rec] of this.arrows) {
      for (const k of Object.keys(rec) as VectorKind[]) {
        const a = rec[k];
        if (!a) continue;
        if (!ids.has(id)) {
          this.group.remove(a);
          a.dispose();
          rec[k] = null;
        } else a.visible = kinds.includes(k);
      }
      if (!ids.has(id)) this.arrows.delete(id);
    }
    this.legend = [];
    const dir = new THREE.Vector3();
    for (const kind of kinds) {
      let maxMag = 0;
      for (const b of bodies) {
        const v = magnitude(kind, b);
        maxMag = Math.max(maxMag, Math.hypot(v.x, v.y, v.z));
      }
      // arrow length (m) = scale * magnitude
      let scale: number;
      if (settings.vectorScaleMode === 'auto') {
        scale = maxMag > 0 ? (cameraDistance * settings.vectorAutoScale) / maxMag : 0;
      } else {
        scale = kind === 'velocity' ? settings.velocityScale : kind === 'acceleration' ? settings.accelerationScale : settings.forceScale;
      }
      this.legend.push({ kind, perMetre: scale > 0 ? 1 / scale : 0, maxMagnitude: maxMag });
      const headCap = cameraDistance * 0.03;
      for (const b of bodies) {
        const a = this.arrow(b.id, kind);
        const st = renderState.get(b.id);
        const v = magnitude(kind, b);
        const mag = Math.hypot(v.x, v.y, v.z);
        const len = mag * scale;
        if (!st || !(len > 0) || !Number.isFinite(len)) {
          a.visible = false;
          continue;
        }
        a.visible = true;
        a.position.copy(st.position);
        a.setDirection(dir.set(v.x / mag, v.y / mag, v.z / mag));
        const head = Math.min(len * 0.3, headCap);
        a.setLength(len, head, head * 0.5);
      }
    }
  }

  dispose(): void {
    for (const rec of this.arrows.values())
      for (const a of Object.values(rec)) {
        if (a) {
          this.group.remove(a);
          a.dispose();
        }
      }
    this.arrows.clear();
  }
}
