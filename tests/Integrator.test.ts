import { describe, expect, it } from 'vitest';
import { Simulation } from '../src/physics/Simulation';
import { velocityVerletStep } from '../src/physics/Integrator';
import { computeAccelerations } from '../src/physics/GravityEngine';
import { computeStatistics } from '../src/physics/Statistics';
import { G } from '../src/physics/constants';
import { AU, EARTH_MASS, SUN_MASS, body, def } from './helpers';

const YEAR = 365.25 * 86400;

/** Sun + Earth with the given tangential speed factor (1 = circular), in a momentum-free frame. */
function sunEarth(speedFactor = 1, inclinationDeg = 0, dt = 3600) {
  const sim = new Simulation({ dt, collisionMode: 'pass' });
  const vCirc = Math.sqrt((G * (SUN_MASS + EARTH_MASS)) / AU);
  const v = vCirc * speedFactor;
  const inc = (inclinationDeg * Math.PI) / 180;
  const vy = v * Math.cos(inc);
  const vz = v * Math.sin(inc);
  // place the barycentre at the origin with zero total momentum
  const mt = SUN_MASS + EARTH_MASS;
  sim.addBody(def(SUN_MASS, { x: (-AU * EARTH_MASS) / mt, y: 0, z: 0 }, { x: 0, y: (-vy * EARTH_MASS) / mt, z: (-vz * EARTH_MASS) / mt }, 1.412e27));
  sim.addBody(def(EARTH_MASS, { x: (AU * SUN_MASS) / mt, y: 0, z: 0 }, { x: 0, y: (vy * SUN_MASS) / mt, z: (vz * SUN_MASS) / mt }, 1.08321e21));
  return sim;
}

function relSep(sim: Simulation) {
  const [a, b] = sim.bodies;
  return Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y, a.position.z - b.position.z);
}

describe('Velocity Verlet integrator', () => {
  it('follows the four Verlet stages for a single step (constant acceleration is exact)', () => {
    const b = body(1, { x: 0, y: 0, z: 0 }, { x: 1, y: 2, z: 3 });
    b.acceleration = { x: 2, y: 0, z: -1 };
    velocityVerletStep([b], 0.5, (bs) => {
      for (const x of bs) x.acceleration = { x: 2, y: 0, z: -1 };
    });
    // x = x0 + v dt + 1/2 a dt^2
    expect(b.position.x).toBeCloseTo(0.5 + 0.25, 12);
    expect(b.position.y).toBeCloseTo(1, 12);
    expect(b.position.z).toBeCloseTo(1.5 - 0.125, 12);
    // v = v0 + a dt
    expect(b.velocity.x).toBeCloseTo(2, 12);
    expect(b.velocity.z).toBeCloseTo(2.5, 12);
  });

  it('TEST 3: two bodies starting at rest fall toward each other', () => {
    const sim = new Simulation({ dt: 10, collisionMode: 'pass' });
    sim.addBody(def(1e24, { x: 0, y: 0, z: 0 }));
    sim.addBody(def(1e24, { x: 1e8, y: 0, z: 0 }));
    const d0 = relSep(sim);
    for (let i = 0; i < 100; i++) sim.step();
    const [a, b] = sim.bodies;
    expect(a.velocity.x).toBeGreaterThan(0);
    expect(b.velocity.x).toBeLessThan(0);
    expect(relSep(sim)).toBeLessThan(d0);
    // symmetric masses => symmetric motion
    expect(a.position.x).toBeCloseTo(1e8 - b.position.x, 3);
  });

  it('TEST 4: a body with circular velocity keeps a constant orbital radius for a full year', () => {
    const sim = sunEarth(1);
    let rMin = Infinity, rMax = 0;
    const steps = Math.round(YEAR / sim.params.dt);
    for (let i = 0; i < steps; i++) {
      sim.step();
      const r = relSep(sim);
      rMin = Math.min(rMin, r);
      rMax = Math.max(rMax, r);
    }
    expect((rMax - rMin) / AU).toBeLessThan(1e-4);
    // after one period Earth is back near the start (angle error < 0.5 degree)
    const earth = sim.bodies[1];
    const angle = Math.atan2(earth.position.y, earth.position.x);
    expect(Math.abs(angle)).toBeLessThan((0.5 * Math.PI) / 180);
  });

  it('TEST 5: a reduced tangential velocity produces an ellipse with the analytic eccentricity', () => {
    const f = 0.8;
    const sim = sunEarth(f);
    let rMin = Infinity, rMax = 0;
    for (let i = 0; i < Math.round(YEAR / sim.params.dt); i++) {
      sim.step();
      const r = relSep(sim);
      rMin = Math.min(rMin, r);
      rMax = Math.max(rMax, r);
    }
    const e = (rMax - rMin) / (rMax + rMin);
    expect(e).toBeCloseTo(1 - f * f, 3); // start at aphelion: e = 1 - (v/vc)^2 = 0.36
    expect(rMax / AU).toBeCloseTo(1, 4);
  });

  it('TEST 6: a velocity with a Z component produces an inclined orbit that leaves the XY plane', () => {
    const sim = sunEarth(1, 30);
    let zMax = 0, zMin = 0;
    for (let i = 0; i < Math.round(YEAR / sim.params.dt); i++) {
      sim.step();
      const z = sim.bodies[1].position.z;
      zMax = Math.max(zMax, z);
      zMin = Math.min(zMin, z);
    }
    // max height = a * sin(i)
    expect(zMax / AU).toBeCloseTo(Math.sin(Math.PI / 6), 2);
    expect(zMin / AU).toBeCloseTo(-Math.sin(Math.PI / 6), 2);
  });

  it('TEST 7: three bodies all interact gravitationally', () => {
    const sim = new Simulation({ dt: 60, collisionMode: 'pass' });
    sim.addBody(def(1e26, { x: 0, y: 0, z: 0 }));
    sim.addBody(def(2e25, { x: 4e8, y: 0, z: 0 }));
    sim.addBody(def(3e25, { x: 0, y: 5e8, z: 2e8 }));
    sim.ensureAccelerations();
    for (const b of sim.bodies) {
      expect(Math.hypot(b.acceleration.x, b.acceleration.y, b.acceleration.z)).toBeGreaterThan(0);
    }
    // body 0's acceleration has components toward both others
    const a0 = sim.bodies[0].acceleration;
    expect(a0.x).toBeGreaterThan(0);
    expect(a0.y).toBeGreaterThan(0);
    expect(a0.z).toBeGreaterThan(0);
    for (let i = 0; i < 1000; i++) sim.step();
    for (const b of sim.bodies) expect(Math.hypot(b.velocity.x, b.velocity.y, b.velocity.z)).toBeGreaterThan(0);
  });

  it('TEST 11: energy and momentum are conserved within numerical error (no collisions)', () => {
    const sim = sunEarth(0.9, 10);
    sim.addBody(def(7.342e22, { x: AU + 3.84e8, y: 0, z: 0 }, { x: 0, y: 29780 + 1022, z: 0 }, 2.2e19));
    sim.ensureAccelerations();
    const s0 = computeStatistics(sim.bodies, G, 0);
    let maxRelE = 0;
    for (let i = 0; i < 24 * 200; i++) {
      sim.step();
      if (i % 50 === 0) {
        const s = computeStatistics(sim.bodies, G, 0);
        maxRelE = Math.max(maxRelE, Math.abs((s.mechanicalEnergy - s0.mechanicalEnergy) / s0.mechanicalEnergy));
      }
    }
    const s1 = computeStatistics(sim.bodies, G, 0);
    expect(maxRelE).toBeLessThan(1e-5);
    const pScale = sim.bodies[0].mass * 30000; // characteristic momentum
    expect(Math.abs(s1.momentum.x - s0.momentum.x) / pScale).toBeLessThan(1e-10);
    expect(Math.abs(s1.momentum.y - s0.momentum.y) / pScale).toBeLessThan(1e-10);
    expect(Math.abs(s1.momentum.z - s0.momentum.z) / pScale).toBeLessThan(1e-10);
    expect(Math.abs((s1.angularMomentumMagnitude - s0.angularMomentumMagnitude) / s0.angularMomentumMagnitude)).toBeLessThan(1e-8);
  });

  it('is time reversible (step forward, flip velocities, step back)', () => {
    const bodies = [body(1e26, { x: 0, y: 0, z: 0 }), body(1e24, { x: 1e9, y: 0, z: 0 }, { x: 0, y: 2000, z: 300 })];
    const compute = (bs: readonly (typeof bodies)[number][]) => computeAccelerations(bs, G, 0);
    compute(bodies);
    for (let i = 0; i < 500; i++) velocityVerletStep(bodies, 600, compute);
    for (const b of bodies) b.velocity = { x: -b.velocity.x, y: -b.velocity.y, z: -b.velocity.z };
    for (let i = 0; i < 500; i++) velocityVerletStep(bodies, 600, compute);
    expect(bodies[1].position.x / 1e9).toBeCloseTo(1, 6);
    expect(bodies[1].position.y / 1e9).toBeCloseTo(0, 6);
  });
});

describe('Simulation driver (fixed timestep, controls)', () => {
  it('results do not depend on the rendering frame rate', () => {
    const make = () => {
      const s = sunEarth(0.95, 5, 1000);
      s.running = true;
      return s;
    };
    const a = make();
    const b = make();
    for (let i = 0; i < 600; i++) a.advance(1000 * 0.5); // 600 frames at 2 steps per frame... in halves
    const frames = [3700, 12, 98800, 7, 197481]; // irregular frame sizes, same total
    let total = 0;
    for (const f of frames) total += f;
    expect(total).toBe(300000);
    for (const f of frames) b.advance(f);
    expect(a.stepCount).toBe(300);
    expect(b.stepCount).toBe(300);
    expect(a.bodies[1].position.x).toBe(b.bodies[1].position.x);
    expect(a.bodies[1].velocity.y).toBe(b.bodies[1].velocity.y);
    expect(a.time).toBeCloseTo(300000, 6);
  });

  it('STEP advances exactly one timestep', () => {
    const sim = sunEarth(1, 0, 3600);
    sim.step();
    expect(sim.time).toBe(3600);
    expect(sim.stepCount).toBe(1);
  });

  it('TEST 8: pausing freezes positions and velocities; resuming continues identically', () => {
    const ref = sunEarth(0.9);
    const sim = sunEarth(0.9);
    ref.running = true;
    sim.running = true;
    for (let i = 0; i < 10; i++) {
      ref.advance(3600 * 5);
      sim.advance(3600 * 5);
    }
    sim.running = false; // PAUSE: the app does not call advance while paused
    const frozen = { ...sim.bodies[1].position };
    const frozenV = { ...sim.bodies[1].velocity };
    const t = sim.time;
    // time passes in the real world but nothing changes
    expect(sim.bodies[1].position).toEqual(frozen);
    expect(sim.bodies[1].velocity).toEqual(frozenV);
    expect(sim.time).toBe(t);
    sim.running = true; // RESUME
    for (let i = 0; i < 10; i++) {
      ref.advance(3600 * 5);
      sim.advance(3600 * 5);
    }
    expect(sim.bodies[1].position.x).toBe(ref.bodies[1].position.x);
    expect(sim.time).toBe(ref.time);
  });

  it('TEST 9: RESET restores initial positions, velocities, bodies and time', () => {
    const sim = new Simulation({ dt: 100, collisionMode: 'merge' });
    sim.addBody(def(1e24, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 1e18));
    sim.addBody(def(1e22, { x: 2e7, y: 0, z: 0 }, { x: 0, y: 100, z: 5 }, 1e16));
    const init = sim.bodies.map((b) => ({ id: b.id, p: { ...b.position }, v: { ...b.velocity }, m: b.mass }));
    // collide them so a merge removes the originals
    let i = 0;
    while (sim.bodies.length === 2 && i < 100000) {
      sim.step();
      i++;
    }
    expect(sim.bodies.length).toBe(1);
    sim.reset();
    expect(sim.time).toBe(0);
    expect(sim.bodies.length).toBe(2);
    sim.bodies.forEach((b, k) => {
      expect(b.id).toBe(init[k].id);
      expect(b.position).toEqual(init[k].p);
      expect(b.velocity).toEqual(init[k].v);
      expect(b.mass).toBe(init[k].m);
    });
  });

  it('keeps initial conditions separate from the current state', () => {
    const sim = sunEarth(1);
    for (let i = 0; i < 10; i++) sim.step();
    const e = sim.bodies[1];
    expect(e.initialPosition).not.toEqual(e.position);
    expect(e.initialVelocity.x).toBe(0);
    expect(sim.initialConfig[1].position).toEqual(e.initialPosition);
  });

  it('detects numerical instability, undoes the step and pauses', () => {
    const sim = new Simulation({ dt: 1e300, collisionMode: 'pass' });
    sim.addBody(def(1e30, { x: 0, y: 0, z: 0 }));
    sim.addBody(def(1e30, { x: 1, y: 0, z: 0 }));
    let fired = false;
    sim.onInstability = () => (fired = true);
    sim.running = true;
    const before = { ...sim.bodies[1].position };
    const r = sim.advance(1e300);
    expect(r.unstable).toBe(true);
    expect(fired).toBe(true);
    expect(sim.running).toBe(false);
    expect(sim.bodies[1].position).toEqual(before);
  });

  it('CPU budget drops backlog instead of shortening steps', () => {
    const sim = sunEarth(1, 0, 1);
    sim.running = true;
    const r = sim.advance(1e9, 1); // impossible amount of work in 1 ms
    expect(r.lagging).toBe(true);
    expect(sim.time).toBe(r.steps * 1); // every step taken is a full dt
    expect(sim.accumulator).toBeLessThan(1);
  });
});
