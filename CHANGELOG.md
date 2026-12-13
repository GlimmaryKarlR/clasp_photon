# Changelog

## Unreleased

- Added `firmwareDigest`, `firmwareFromEnvironment`, and `mergePairingEntropy`.
- Added `capturePhotonicPasskeyV2` and `derivePasskeyFromDigestV2`: light-derived
  digest merged with a shared firmware identity using domain separation and
  length-prefixed fields.
- Added `test/firmware.test.mjs`; full suite remains green (61 tests → 64).
- V1 pairing functions and invite protocol are unchanged for compatibility.
- Clasp Kernel UEFI app gains a `FIRMWARE` command exposing vendor, revision,
  and canonical firmware identity digest.

## 0.2.0

- Added browser-safe ports of SelfMaker's math core, exported from the package root:
  - `quantumHash` / `quantumHashDetailed` — canonical Jacobi quantum hasher, byte-for-byte compatible with `selfmaker/src/core/quantumHasher.ts`
  - `derive`, `jacobiInverse`, and the deterministic math helpers (`fcos`, `fsin`, `fsqrt`, etc.)
  - Space 4 / 5 / 6 manifold: `evaluateSpace4Point`, `instantiateRiemannAnchor(s)`, `integrateSpace5Lorenz`, torus constants
- New exports use pure TypeScript SHA-256 and `Uint8Array` only — browser-compatible; no `node:crypto` or `Buffer`.
- Added `test/selfmaker-math.test.mjs` with a reference hash vector and Space 4/5/6 containment checks.
- Existing photonic analyzer, pairing, QuaNet, and crypto behavior is unchanged.

## 0.1.2

- Previous release.
