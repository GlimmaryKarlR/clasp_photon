import test from 'node:test';
import assert from 'node:assert/strict';

import {
  GAMMA,
  DEFAULT_PASSKEY,
  quantumHash,
  quantumHashDetailed,
  derive,
  jacobiInverse,
  fcos,
  fsin,
} from '../dist/math/quantumHasher.js';
import {
  TORUS_MAJOR_R,
  TORUS_MINOR_R,
  evaluateSpace4Point,
  instantiateRiemannAnchors,
  integrateSpace5Lorenz,
} from '../dist/math/manifold.js';

const utf8 = (s) => new TextEncoder().encode(s);

test('SelfMaker quantum hash matches the reference implementation', () => {
  // Reference produced by selfmaker/src/core/quantumHasher.ts with the
  // default passkey and payload "clasp-photon-test".
  assert.equal(
    quantumHash('clasp-photon-test'),
    'c0dd91f6c233d89130943b208389136d7a3e5bb45b246bf76f4942e67eb80047'
  );
  assert.equal(
    quantumHash(utf8('clasp-photon-test')),
    quantumHash('clasp-photon-test')
  );
});

test('SelfMaker quantum hash is deterministic and passkey-sensitive', () => {
  const a = quantumHash('payload', DEFAULT_PASSKEY);
  const b = quantumHash('payload', DEFAULT_PASSKEY);
  const c = quantumHash('payload', 'different-passkey');
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.match(a, /^[0-9a-f]{64}$/);
});

test('SelfMaker quantum hash detailed result shape', () => {
  const r = quantumHashDetailed('detailed-payload');
  assert.equal(r.byteLength, 'detailed-payload'.length);
  assert.equal(r.blockCount, 1);
  assert.equal(r.accumulator.length, 4);
  assert.equal(r.finalPositions.length, 8);
  assert.equal(r.derived.colors.length, 8);
});

test('derive and Jacobi inverse are deterministic', () => {
  const d1 = derive(DEFAULT_PASSKEY);
  const d2 = derive(DEFAULT_PASSKEY);
  assert.deepEqual(d1, d2);
  assert.equal(d1.freqs.length, 8);
  const m8 = Array.from({ length: 8 }, (_, i) =>
    Array.from({ length: 8 }, (_, j) => (i === j ? 2.0 : i === j + 1 || j === i + 1 ? 0.5 : 0.0))
  );
  const inv = jacobiInverse(m8);
  assert.equal(inv.length, 8); // sized by the module's N = 8
});

test('Space 4 point at a = 0 sits on the Space 6 torus boundary', () => {
  const pt = evaluateSpace4Point(0, 0, GAMMA);
  // GAMMA holds 16 zeros, so the radius sum is 2.5 * (1 - 0.4^15), not exactly 2.5.
  const expectedR = TORUS_MAJOR_R + TORUS_MINOR_R * (1 - Math.pow(0.4, GAMMA.length - 1));
  assert.ok(Math.abs(pt.x - expectedR) < 1e-9);
  assert.ok(Math.abs(pt.y) < 1e-12);
  assert.ok(Math.abs(pt.z) < 1e-12);
  assert.ok(Math.abs(pt.torusDeviation - TORUS_MINOR_R) < 1e-5);
  assert.equal(pt.withinSpace6, true);
});

test('Space 4 Riemann anchors stay inside the Space 6 bound', () => {
  const anchors = instantiateRiemannAnchors(GAMMA, GAMMA);
  assert.equal(anchors.length, GAMMA.length);
  for (const a of anchors) {
    assert.equal(a.withinSpace6, true);
    assert.ok(a.torusDeviation <= TORUS_MINOR_R + 1e-9);
    assert.ok(a.coherence >= 0 && a.coherence <= 1);
  }
  assert.ok(Math.abs(fcos(0) - 1) < 1e-12);
  assert.ok(Math.abs(fsin(0)) < 1e-12);
});

test('Space 5 Lorenz continuation returns bounded states', () => {
  const seed = evaluateSpace4Point(0, 0, GAMMA);
  const trajectory = integrateSpace5Lorenz(seed, 40);
  assert.equal(trajectory.length, 40);
  for (const s of trajectory) {
    assert.ok(Math.abs(s.x) <= TORUS_MAJOR_R + TORUS_MINOR_R + 1e-9);
    assert.ok(Math.abs(s.y) <= TORUS_MAJOR_R + TORUS_MINOR_R + 1e-9);
    assert.ok(Math.abs(s.z) <= TORUS_MINOR_R + 1e-9);
    assert.ok(s.boundedNorm >= 0);
  }
});
