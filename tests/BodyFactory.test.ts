import { describe, expect, it } from 'vitest';
import { createBody, parseNumber, validateDefinition } from '../src/objects/BodyFactory';
import { densityOf, radiusFromVolume, volumeFromRadius } from '../src/objects/CelestialBody';
import { Simulation } from '../src/physics/Simulation';

describe('Body creation', () => {
  it('parses plain and scientific notation', () => {
    expect(parseNumber('5.972e24')).toBe(5.972e24);
    expect(parseNumber('5.972E+24')).toBe(5.972e24);
    expect(parseNumber(' 100000000 ')).toBe(1e8);
    expect(parseNumber('-3.5e-4')).toBe(-3.5e-4);
    expect(parseNumber('1.5×10^11')).toBe(1.5e11);
    expect(parseNumber('2x10^-3')).toBe(2e-3);
    expect(parseNumber('.5')).toBe(0.5);
    expect(parseNumber('1,000')).toBe(1000);
    expect(parseNumber('abc')).toBeNaN();
    expect(parseNumber('')).toBeNaN();
    expect(parseNumber('1e400')).toBeNaN();
    expect(parseNumber('2+2')).toBeNaN();
  });

  it('derives density and radius from mass and volume', () => {
    expect(densityOf(5.972e24, 1.08321e21)).toBeCloseTo(5513.3, 0);
    expect(radiusFromVolume(1.08321e21)).toBeCloseTo(6.371e6, -3);
    expect(radiusFromVolume(volumeFromRadius(1234.5))).toBeCloseTo(1234.5, 8);
  });

  it('TEST 2: creates a body at (100000000, 0, 0) with the requested properties', () => {
    const sim = new Simulation();
    const b = createBody({
      name: 'Test',
      type: 'planet',
      color: '#336699',
      mass: 5.972e24,
      volume: 1.08321e21,
      position: { x: 100000000, y: 0, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
    });
    sim.addBody(b.toDefinition());
    const placed = sim.getBody(b.id)!;
    expect(placed.position).toEqual({ x: 1e8, y: 0, z: 0 });
    expect(placed.initialPosition).toEqual({ x: 1e8, y: 0, z: 0 });
    expect(placed.mass).toBe(5.972e24);
    expect(placed.volume).toBe(1.08321e21);
    expect(placed.density).toBeCloseTo(5.972e24 / 1.08321e21, 6);
    expect(placed.radius).toBeCloseTo(radiusFromVolume(1.08321e21), 6);
    expect(sim.running).toBe(false); // does not start automatically
  });

  it('rejects non-positive mass/volume and invalid values', () => {
    const base = { id: 'x', name: 'a', type: 'planet' as const, color: '#ffffff', mass: 1, volume: 1, position: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 } };
    expect(validateDefinition(base).ok).toBe(true);
    expect(validateDefinition({ ...base, mass: 0 }).errors.mass).toBeDefined();
    expect(validateDefinition({ ...base, mass: -5 }).errors.mass).toBeDefined();
    expect(validateDefinition({ ...base, volume: 0 }).errors.volume).toBeDefined();
    expect(validateDefinition({ ...base, position: { x: NaN, y: 0, z: 0 } }).errors.position).toBeDefined();
    expect(validateDefinition({ ...base, color: 'red' }).errors.color).toBeDefined();
    expect(validateDefinition({ ...base, name: '  ' }).errors.name).toBeDefined();
  });
});
