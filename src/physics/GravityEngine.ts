import type { Vec3 } from './vector';

/** Minimal shape the gravity engine needs; CelestialBody satisfies it. */
export interface GravitatingBody {
  mass: number;
  position: Vec3;
  acceleration: Vec3;
}

/**
 * Computes the Newtonian gravitational acceleration of every body due to every other body
 * (direct O(N^2) summation, all three components independently):
 *
 *   a_i = G * sum_{j != i} m_j (r_j - r_i) / (|r_j - r_i|^2 + eps^2)^(3/2)
 *
 * Each unordered pair is visited once and Newton's third law is applied to both bodies,
 * which halves the work and makes total momentum conserved to rounding error.
 *
 * Pairs with zero separation and zero softening are skipped (the force is undefined there).
 * The results are written into `body.acceleration`.
 */
export function computeAccelerations(bodies: readonly GravitatingBody[], G: number, softening: number): void {
  const n = bodies.length;
  const eps2 = softening * softening;
  for (let i = 0; i < n; i++) {
    const a = bodies[i].acceleration;
    a.x = 0;
    a.y = 0;
    a.z = 0;
  }
  for (let i = 0; i < n; i++) {
    const bi = bodies[i];
    const pi = bi.position;
    const ai = bi.acceleration;
    const mi = bi.mass;
    for (let j = i + 1; j < n; j++) {
      const bj = bodies[j];
      const pj = bj.position;
      const dx = pj.x - pi.x;
      const dy = pj.y - pi.y;
      const dz = pj.z - pi.z;
      const r2 = dx * dx + dy * dy + dz * dz + eps2;
      if (!(r2 > 0)) continue; // coincident bodies without softening: force undefined, skip
      const invR3 = 1 / (r2 * Math.sqrt(r2));
      if (!Number.isFinite(invR3)) continue;
      const si = G * bj.mass * invR3; // scale for body i (pulled toward j)
      const sj = G * mi * invR3; // scale for body j (pulled toward i)
      ai.x += dx * si;
      ai.y += dy * si;
      ai.z += dz * si;
      const aj = bj.acceleration;
      aj.x -= dx * sj;
      aj.y -= dy * sj;
      aj.z -= dz * sj;
    }
  }
}

/**
 * Acceleration on a single body `target` from a set of sources (reference implementation
 * written directly from the formula; used by tests and the orbit helper).
 */
export function accelerationAt(position: Vec3, sources: readonly { mass: number; position: Vec3 }[], G: number, softening: number, exclude?: unknown): Vec3 {
  const out = { x: 0, y: 0, z: 0 };
  const eps2 = softening * softening;
  for (const s of sources) {
    if (s === exclude) continue;
    const dx = s.position.x - position.x;
    const dy = s.position.y - position.y;
    const dz = s.position.z - position.z;
    const r2 = dx * dx + dy * dy + dz * dz + eps2;
    if (!(r2 > 0)) continue;
    const f = (G * s.mass) / Math.pow(r2, 1.5);
    out.x += f * dx;
    out.y += f * dy;
    out.z += f * dz;
  }
  return out;
}
