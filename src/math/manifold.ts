/**
 * Browser-safe port of SelfMaker's Space 4/5/6 math (manifold.ts).
 *
 * Space 4: nested Riemann torus point evaluation.
 * Space 5: bounded Lorenz-63 RK4 continuation calibrated to Space 6.
 * Space 6: solid-torus bound R = 4.0, r = 2.5.
 *
 * Additive module: no existing clasp_photon behavior is modified.
 */

import { GAMMA, PI, fcos, fsin, fsqrt } from './quantumHasher.js';

/** Kottman sphere-packing constant: sqrt(2) - 1 (QAM Proof 1) */
export const R_INFINITY = 0.41421356237309503;

/** Space 4 & Space 6 Nested Riemann Torus constants */
export const TORUS_MAJOR_R = 4.0;
export const TORUS_MINOR_R = 2.5; // sum_{i>=0} 1.5 * 0.4^i = 2.5

/** Space 5 Lorenz-63 parameters (space5.py) */
export const LORENZ_SIGMA = 10.0;
export const LORENZ_RHO = 28.0;
export const LORENZ_BETA = 8.0 / 3.0;
export const LORENZ_DT = 0.002;

export interface InstantiationPoint {
  zeroIndex: number;
  gamma: number;
  x: number;
  y: number;
  z: number;
  logF: number;
  coherence: number;
  torusRadiusRho: number;
  torusDeviation: number;
  withinSpace6: boolean;
}

export interface LorenzState {
  x: number;
  y: number;
  z: number;
  step: number;
  boundedNorm: number;
}

/**
 * Evaluates a single coordinate parameter `a` on the Space 4 Nested Riemann Torus.
 * For i >= 38, 1.5 * 0.4^(i-1) < 1e-15 so spatial ripples converge in float64,
 * while all zeros in gammaBasis contribute to log_F.
 */
export function evaluateSpace4Point(
  a: number,
  zeroIndex = 0,
  gammaBasis: readonly number[] = GAMMA,
): Omit<InstantiationPoint, 'coherence'> {
  let radial = TORUS_MAJOR_R;
  let z = 0.0;
  let logF = 0.0;

  for (let i = 0; i < gammaBasis.length; i++) {
    const g = gammaBasis[i];
    const phase = (PI * a) / g;
    const c = fcos(phase);
    if (i > 0) {
      const radius = 1.5 * Math.pow(0.4, i - 1);
      if (radius >= 1e-15) {
        radial += radius * c;
        z += radius * fsin(phase);
      }
    }
    const absC = Math.abs(c);
    logF += absC > 1e-30 ? 2.0 * Math.log(absC) : 2.0 * Math.log(1e-30);
  }

  const thetaMain = (PI * a) / gammaBasis[0];
  const x = radial * fcos(thetaMain);
  const y = radial * fsin(thetaMain);
  const rho = fsqrt(x * x + y * y);
  const dev = fsqrt((rho - TORUS_MAJOR_R) * (rho - TORUS_MAJOR_R) + z * z);

  return {
    zeroIndex,
    gamma: a,
    x,
    y,
    z,
    logF,
    torusRadiusRho: rho,
    torusDeviation: dev,
    withinSpace6: dev <= TORUS_MINOR_R + 1e-9,
  };
}

/**
 * Evaluates all red instantiation points and normalizes
 * F(a) = exp(log_F - max(log_F)) per space4.py.
 */
export function instantiateRiemannAnchors(
  zeros: readonly number[],
  gammaBasis: readonly number[] = zeros,
): InstantiationPoint[] {
  const basis = gammaBasis.length > 0 ? gammaBasis : GAMMA;
  const raw = zeros.map((zero, idx) => evaluateSpace4Point(zero, idx, basis));
  let maxLogF = -Infinity;
  for (const pt of raw) {
    if (pt.logF > maxLogF) maxLogF = pt.logF;
  }
  return raw.map((pt) => ({
    ...pt,
    coherence: Math.exp(pt.logF - maxLogF),
  }));
}

export function instantiateRiemannAnchor(
  a: number,
  zeroIndex = 0,
  gammaBasis: readonly number[] = GAMMA,
): InstantiationPoint {
  const pt = evaluateSpace4Point(a, zeroIndex, gammaBasis);
  return {
    ...pt,
    coherence: 1.0,
  };
}

function lorenzStep(x: number, y: number, z: number, dt = LORENZ_DT): [number, number, number] {
  const k1x = LORENZ_SIGMA * (y - x);
  const k1y = x * (LORENZ_RHO - z) - y;
  const k1z = x * y - LORENZ_BETA * z;

  const x2 = x + 0.5 * dt * k1x;
  const y2 = y + 0.5 * dt * k1y;
  const z2 = z + 0.5 * dt * k1z;
  const k2x = LORENZ_SIGMA * (y2 - x2);
  const k2y = x2 * (LORENZ_RHO - z2) - y2;
  const k2z = x2 * y2 - LORENZ_BETA * z2;

  const x3 = x + 0.5 * dt * k2x;
  const y3 = y + 0.5 * dt * k2y;
  const z3 = z + 0.5 * dt * k2z;
  const k3x = LORENZ_SIGMA * (y3 - x3);
  const k3y = x3 * (LORENZ_RHO - z3) - y3;
  const k3z = x3 * y3 - LORENZ_BETA * z3;

  const x4 = x + dt * k3x;
  const y4 = y + dt * k3y;
  const z4 = z + dt * k3z;
  const k4x = LORENZ_SIGMA * (y4 - x4);
  const k4y = x4 * (LORENZ_RHO - z4) - y4;
  const k4z = x4 * y4 - LORENZ_BETA * z4;

  return [
    x + (dt / 6.0) * (k1x + 2.0 * k2x + 2.0 * k3x + k4x),
    y + (dt / 6.0) * (k1y + 2.0 * k2y + 2.0 * k3y + k4y),
    z + (dt / 6.0) * (k1z + 2.0 * k2z + 2.0 * k3z + k4z),
  ];
}

interface LorenzBounds {
  refLo: [number, number, number];
  refHi: [number, number, number];
  lastRef: [number, number, number];
}

let cachedLorenzCalibration: LorenzBounds | null = null;

function getLorenzCalibration(): LorenzBounds {
  if (cachedLorenzCalibration) return cachedLorenzCalibration;

  let x = 1.0;
  let y = 1.0;
  let z = 1.0;
  for (let i = 0; i < 10000; i++) {
    [x, y, z] = lorenzStep(x, y, z, LORENZ_DT);
  }

  const refMin: [number, number, number] = [Infinity, Infinity, Infinity];
  const refMax: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  const refSteps = 20000;
  for (let i = 0; i < refSteps; i++) {
    [x, y, z] = lorenzStep(x, y, z, LORENZ_DT);
    if (x < refMin[0]) refMin[0] = x;
    if (y < refMin[1]) refMin[1] = y;
    if (z < refMin[2]) refMin[2] = z;
    if (x > refMax[0]) refMax[0] = x;
    if (y > refMax[1]) refMax[1] = y;
    if (z > refMax[2]) refMax[2] = z;
  }

  // 10% padding per space5.py
  const pad0 = 0.1 * (refMax[0] - refMin[0]);
  const pad1 = 0.1 * (refMax[1] - refMin[1]);
  const pad2 = 0.1 * (refMax[2] - refMin[2]);

  cachedLorenzCalibration = {
    refLo: [refMin[0] - pad0, refMin[1] - pad1, refMin[2] - pad2],
    refHi: [refMax[0] + pad0, refMax[1] + pad1, refMax[2] + pad2],
    lastRef: [x, y, z],
  };
  return cachedLorenzCalibration;
}

/**
 * Space 5 RK4 Lorenz-63 integrator calibrated and bounded per space5.py.
 * Maps the Space 4 endpoint via affine to_lorenz / to_data transforms against
 * the Space 6 torus bounds.
 */
export function integrateSpace5Lorenz(
  seed: { x: number; y: number; z: number },
  steps = 32,
  dt = LORENZ_DT,
): LorenzState[] {
  const { refLo, refHi } = getLorenzCalibration();

  // Space 6 solid torus bounding box: X,Y in [-6.5, 6.5], Z in [-2.5, 2.5]
  const dataLo: [number, number, number] = [
    -(TORUS_MAJOR_R + TORUS_MINOR_R),
    -(TORUS_MAJOR_R + TORUS_MINOR_R),
    -TORUS_MINOR_R,
  ];
  const dataHi: [number, number, number] = [
    TORUS_MAJOR_R + TORUS_MINOR_R,
    TORUS_MAJOR_R + TORUS_MINOR_R,
    TORUS_MINOR_R,
  ];

  const toLorenz = (p: [number, number, number]): [number, number, number] => [
    Math.min(refHi[0], Math.max(refLo[0], refLo[0] + ((p[0] - dataLo[0]) / (dataHi[0] - dataLo[0])) * (refHi[0] - refLo[0]))),
    Math.min(refHi[1], Math.max(refLo[1], refLo[1] + ((p[1] - dataLo[1]) / (dataHi[1] - dataLo[1])) * (refHi[1] - refLo[1]))),
    Math.min(refHi[2], Math.max(refLo[2], refLo[2] + ((p[2] - dataLo[2]) / (dataHi[2] - dataLo[2])) * (refHi[2] - refLo[2]))),
  ];

  const toData = (s: [number, number, number]): [number, number, number] => [
    dataLo[0] + ((s[0] - refLo[0]) / (refHi[0] - refLo[0])) * (dataHi[0] - dataLo[0]),
    dataLo[1] + ((s[1] - refLo[1]) / (refHi[1] - refLo[1])) * (dataHi[1] - dataLo[1]),
    dataLo[2] + ((s[2] - refLo[2]) / (refHi[2] - refLo[2])) * (dataHi[2] - dataLo[2]),
  ];

  let [lx, ly, lz] = toLorenz([seed.x, seed.y, seed.z]);
  const trajectory: LorenzState[] = [];

  for (let i = 0; i < steps; i++) {
    const [dx, dy, dz] = toData([lx, ly, lz]);
    trajectory.push({
      x: dx,
      y: dy,
      z: dz,
      step: i + 1,
      boundedNorm: fsqrt(dx * dx + dy * dy + dz * dz),
    });
    [lx, ly, lz] = lorenzStep(lx, ly, lz, dt);
  }

  return trajectory;
}
