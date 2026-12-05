import { CelestialBody, type BodyDefinition } from '../src/objects/CelestialBody';
import type { Vec3 } from '../src/physics/vector';

let n = 0;
export function body(mass: number, position: Vec3, velocity: Vec3 = { x: 0, y: 0, z: 0 }, volume = 1, extra: Partial<BodyDefinition> = {}): CelestialBody {
  n++;
  return new CelestialBody({
    id: `t${n}`,
    name: `T${n}`,
    type: 'planet',
    color: '#ffffff',
    mass,
    volume,
    position: { ...position },
    velocity: { ...velocity },
    ...extra,
  });
}

export function def(mass: number, position: Vec3, velocity: Vec3 = { x: 0, y: 0, z: 0 }, volume = 1, extra: Partial<BodyDefinition> = {}): BodyDefinition {
  n++;
  return {
    id: `d${n}`,
    name: `D${n}`,
    type: 'planet',
    color: '#ffffff',
    mass,
    volume,
    position: { ...position },
    velocity: { ...velocity },
    ...extra,
  };
}

export const SUN_MASS = 1.989e30;
export const EARTH_MASS = 5.972e24;
export const AU = 1.496e11;
