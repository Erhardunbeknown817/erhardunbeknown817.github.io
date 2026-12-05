import { describe, expect, it } from 'vitest';
import { computeStatistics } from '../src/physics/Statistics';
import { G } from '../src/physics/constants';
import { body } from './helpers';

describe('Statistics', () => {
  it('computes mass, kinetic, potential and mechanical energy', () => {
    const a = body(2, { x: 0, y: 0, z: 0 }, { x: 3, y: 0, z: 0 });
    const b = body(4, { x: 10, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
    const s = computeStatistics([a, b], G, 0);
    expect(s.totalMass).toBe(6);
    expect(s.bodyCount).toBe(2);
    expect(s.kineticEnergy).toBeCloseTo(0.5 * 2 * 9 + 0.5 * 4 * 1, 12);
    expect(s.potentialEnergy).toBeCloseTo((-G * 8) / 10, 25);
    expect(s.mechanicalEnergy).toBeCloseTo(s.kineticEnergy + s.potentialEnergy, 12);
  });

  it('computes momentum, angular momentum and centre of mass as vectors', () => {
    const a = body(1, { x: 1, y: 0, z: 0 }, { x: 0, y: 2, z: 0 });
    const b = body(3, { x: 0, y: 0, z: 2 }, { x: 1, y: 0, z: 0 });
    const s = computeStatistics([a, b], G, 0);
    expect(s.momentum).toEqual({ x: 3, y: 2, z: 0 });
    // L = r x m v: a -> (1,0,0) x (0,2,0) = (0,0,2); b -> (0,0,2) x (3,0,0) = (0,6,0)
    expect(s.angularMomentum.x).toBeCloseTo(0, 12);
    expect(s.angularMomentum.y).toBeCloseTo(6, 12);
    expect(s.angularMomentum.z).toBeCloseTo(2, 12);
    expect(s.centerOfMass.x).toBeCloseTo(0.25, 12);
    expect(s.centerOfMass.z).toBeCloseTo(1.5, 12);
  });

  it('uses a softened potential consistent with the softened force', () => {
    const a = body(1e10, { x: 0, y: 0, z: 0 });
    const b = body(1e10, { x: 3, y: 0, z: 0 });
    const s = computeStatistics([a, b], G, 4);
    expect(s.potentialEnergy).toBeCloseTo((-G * 1e20) / 5, 6);
  });

  it('handles an empty system', () => {
    const s = computeStatistics([], G, 0);
    expect(s.totalMass).toBe(0);
    expect(s.centerOfMass).toEqual({ x: 0, y: 0, z: 0 });
  });
});
