import test from 'node:test';
import assert from 'node:assert/strict';
import {
  firmwareDigest,
  mergePairingEntropy,
} from '../dist/firmwareEntropy.js';

test('firmware digest is canonical and vendor-sensitive', () => {
  const a = firmwareDigest('EDK II', 0x20240800);
  const b = firmwareDigest('EDK II', 0x20240800);
  const c = firmwareDigest('AMI', 0x20240800);
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.match(a, /^[0-9a-f]{64}$/);
});

test('merged entropy is deterministic and order-bound', () => {
  const args = ['abc123', 'firmware456', 'peer', 'user', 'session'];
  const a = mergePairingEntropy(...args);
  const b = mergePairingEntropy(...args);
  assert.equal(a, b);
  assert.notEqual(a, mergePairingEntropy('abc124', ...args.slice(1)));
  assert.notEqual(a, mergePairingEntropy(...args.slice(0, 2), 'other', 'user', 'session'));
});

test('length prefixes prevent field-boundary collisions', () => {
  const a = mergePairingEntropy('ab', 'c', 'peer', 'user');
  const b = mergePairingEntropy('a', 'bc', 'peer', 'user');
  assert.notEqual(a, b);
});
