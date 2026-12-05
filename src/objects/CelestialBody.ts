import { cloneVec, length, lengthSq, vec3, type Vec3 } from '../physics/vector';

export type BodyType = 'planet' | 'star' | 'moon' | 'custom';
export const BODY_TYPES: BodyType[] = ['planet', 'star', 'moon', 'custom'];
export const BODY_TYPE_LABELS: Record<BodyType, string> = {
  planet: 'Planet',
  star: 'Star',
  moon: 'Moon',
  custom: 'Custom Body',
};

/** Plain, serialisable description of a body (used for initial conditions, saving and loading). */
export interface BodyDefinition {
  id: string;
  name: string;
  type: BodyType;
  color: string;
  /** kg */
  mass: number;
  /** m^3 */
  volume: number;
  /** m */
  position: Vec3;
  /** m/s */
  velocity: Vec3;
  trailVisible?: boolean;
}

/** Density from mass and volume: rho = m / V (kg/m^3). */
export function densityOf(mass: number, volume: number): number {
  return mass / volume;
}

/** Radius of a sphere with the given volume: r = (3V / 4pi)^(1/3) (m). */
export function radiusFromVolume(volume: number): number {
  return Math.cbrt((3 * volume) / (4 * Math.PI));
}

/** Volume of a sphere with the given radius: V = 4/3 pi r^3 (m^3). */
export function volumeFromRadius(radius: number): number {
  return (4 / 3) * Math.PI * radius * radius * radius;
}

/**
 * A celestial body in the simulation. Holds the *current* dynamical state and, separately,
 * the initial position and velocity it was created (or last re-initialised) with.
 */
export class CelestialBody {
  id: string;
  name: string;
  type: BodyType;
  color: string;
  mass: number;
  volume: number;
  /** Cached radius, recomputed whenever volume changes. */
  radius: number;

  position: Vec3;
  velocity: Vec3;
  acceleration: Vec3 = vec3();
  /** Position before the most recent physics step (used only for render interpolation). */
  prevPosition: Vec3;

  initialPosition: Vec3;
  initialVelocity: Vec3;

  trailVisible: boolean;

  constructor(def: BodyDefinition) {
    this.id = def.id;
    this.name = def.name;
    this.type = def.type;
    this.color = def.color;
    this.mass = def.mass;
    this.volume = def.volume;
    this.radius = radiusFromVolume(def.volume);
    this.position = cloneVec(def.position);
    this.velocity = cloneVec(def.velocity);
    this.prevPosition = cloneVec(def.position);
    this.initialPosition = cloneVec(def.position);
    this.initialVelocity = cloneVec(def.velocity);
    this.trailVisible = def.trailVisible ?? true;
  }

  get density(): number {
    return densityOf(this.mass, this.volume);
  }

  setVolume(volume: number): void {
    this.volume = volume;
    this.radius = radiusFromVolume(volume);
  }

  get speed(): number {
    return length(this.velocity);
  }

  /** Kinetic energy 1/2 m v^2 (J). */
  get kineticEnergy(): number {
    return 0.5 * this.mass * lengthSq(this.velocity);
  }

  /** Net gravitational force F = m a (N), as a vector. */
  get force(): Vec3 {
    return vec3(this.mass * this.acceleration.x, this.mass * this.acceleration.y, this.mass * this.acceleration.z);
  }

  /** Definition describing the current state. */
  toDefinition(): BodyDefinition {
    return {
      id: this.id,
      name: this.name,
      type: this.type,
      color: this.color,
      mass: this.mass,
      volume: this.volume,
      position: cloneVec(this.position),
      velocity: cloneVec(this.velocity),
      trailVisible: this.trailVisible,
    };
  }
}
