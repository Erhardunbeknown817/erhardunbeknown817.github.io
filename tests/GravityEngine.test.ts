import { describe, expect, it } from 'vitest';
import { accelerationAt, computeAccelerations } from '../src/physics/GravityEngine';
import { G } from '../src/physics/constants';
import { body } from './helpers';

describe('GravityEngine', () => {
  it('uses the CODATA gravitational constant', () => {
    expect(G).toBe(6.6743e-11);
  });

  it('two bodies accelerate toward each other with a = G m / r^2', () => {
    const a = body(1e24, { x: 0, y: 0, z: 0 });
    const b = body(5e22, { x: 1e8, y: 0, z: 0 });
    computeAccelerations([a, b], G, 0);
    const r = 1e8;
    expect(a.acceleration.x / ((G * 5e22) / (r * r))).toBeCloseTo(1, 12);
    expect(a.acceleration.x).toBeGreaterThan(0); // a pulled toward +x (toward b)
    expect(b.acceleration.x / (-(G * 1e24) / (r * r))).toBeCloseTo(1, 12);
    expect(b.acceleration.x).toBeLessThan(0); // b pulled toward -x (toward a)
    expect(a.acceleration.y).toBe(0);
    expect(a.acceleration.z).toBe(0);
    // Newton's third law: m_a a_a + m_b a_b = 0
    expect((a.mass * a.acceleration.x + b.mass * b.acceleration.x) / (a.mass * a.acceleration.x)).toBeCloseTo(0, 12);
  });

  it('computes all three components independently', () => {
    const a = body(1, { x: 0, y: 0, z: 0 });
    const b = body(2e20, { x: 1e6, y: 2e6, z: 2e6 }); // |r| = 3e6
    computeAccelerations([a, b], G, 0);
    const mag = (G * 2e20) / 9e12;
    expect(a.acceleration.x).toBeCloseTo((mag * 1) / 3, 12);
    expect(a.acceleration.y).toBeCloseTo((mag * 2) / 3, 12);
    expect(a.acceleration.z).toBeCloseTo((mag * 2) / 3, 12);
  });

  it('every body is affected by every other body (no fixed central star)', () => {
    const bodies = [
      body(1e30, { x: 0, y: 0, z: 0 }),
      body(1e25, { x: 1e11, y: 0, z: 0 }),
      body(1e26, { x: 0, y: 2e11, z: 5e10 }),
    ];
    computeAccelerations(bodies, G, 0);
    for (const b of bodies) {
      expect(Math.hypot(b.acceleration.x, b.acceleration.y, b.acceleration.z)).toBeGreaterThan(0);
    }
    // the heavy "star" is itself accelerated by the planets
    expect(bodies[0].acceleration.x).toBeGreaterThan(0);
    expect(bodies[0].acceleration.z).toBeGreaterThan(0);
  });

  it('matches a direct per-body summation for a random cluster', () => {
    const bodies = Array.from({ length: 12 }, (_, i) =>
      body(1e20 * (i + 1), { x: Math.sin(i) * 1e7, y: Math.cos(i * 1.3) * 1e7, z: Math.sin(i * 0.7) * 3e6 }),
    );
    computeAccelerations(bodies, G, 1e3);
    for (const b of bodies) {
      const ref = accelerationAt(b.position, bodies, G, 1e3, b);
      expect(b.acceleration.x).toBeCloseTo(ref.x, 12);
      expect(b.acceleration.y).toBeCloseTo(ref.y, 12);
      expect(b.acceleration.z).toBeCloseTo(ref.z, 12);
    }
  });

  it('softening limits the force at small separation', () => {
    const a = body(1, { x: 0, y: 0, z: 0 });
    const b = body(1e20, { x: 1, y: 0, z: 0 });
    computeAccelerations([a, b], G, 0);
    const hard = a.acceleration.x;
    computeAccelerations([a, b], G, 1000);
    const soft = a.acceleration.x;
    expect(soft).toBeLessThan(hard);
    expect(soft).toBeCloseTo((G * 1e20 * 1) / Math.pow(1 + 1e6, 1.5), 10);
  });

  it('coincident bodies without softening do not produce NaN or Infinity', () => {
    const a = body(1e10, { x: 5, y: 5, z: 5 });
    const b = body(1e10, { x: 5, y: 5, z: 5 });
    computeAccelerations([a, b], G, 0);
    expect(Number.isFinite(a.acceleration.x)).toBe(true);
    expect(a.acceleration.x).toBe(0);
  });

  it('total momentum change rate is zero for many bodies', () => {
    const bodies = Array.from({ length: 30 }, (_, i) => body(1e22 * (1 + (i % 5)), { x: i * 1e7, y: (i * i) % 7 * 1e7, z: (i % 3) * 1e7 }));
    computeAccelerations(bodies, G, 0);
    let fx = 0, fy = 0, fz = 0, fmax = 0;
    for (const b of bodies) {
      fx += b.mass * b.acceleration.x;
      fy += b.mass * b.acceleration.y;
      fz += b.mass * b.acceleration.z;
      fmax = Math.max(fmax, b.mass * Math.hypot(b.acceleration.x, b.acceleration.y, b.acceleration.z));
    }
    expect(Math.abs(fx) / fmax).toBeLessThan(1e-12);
    expect(Math.abs(fy) / fmax).toBeLessThan(1e-12);
    expect(Math.abs(fz) / fmax).toBeLessThan(1e-12);
  });
});
