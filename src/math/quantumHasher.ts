/**
 * Browser-safe port of SelfMaker's canonical Jacobi quantum hasher.
 *
 * Same algorithm and digest format as selfmaker/src/core/quantumHasher.ts,
 * but uses clasp_photon's pure-TypeScript SHA-256 instead of node:crypto and
 * Uint8Array instead of Buffer, so it runs in browsers and Node alike.
 *
 * This is a new additive module. It does not change any existing clasp_photon
 * digest or API behavior.
 */

import { sha256Bytes, sha256Hex } from '../photonicQuantumAnalyzer.js';

export const PI = 3.141592653589793;
export const LN2 = 0.6931471805599453;
export const GAMMA: readonly number[] = [
  14.1347251417346937, 21.0220396387715550, 25.0108575801456887, 30.4248761258595132,
  32.9350615877391897, 37.5861781588256713, 40.9187190121474952, 43.3270732809149995,
  48.0051508811671597, 49.7738324776723022, 52.9703214777144606, 56.1122850192308058,
  59.3470440026023531, 60.8317785246098098, 65.1125440480816067, 67.0798105294941737,
];
export const N = 8;
export const D = 4;
export const DEFAULT_PASSKEY = 'SecureQuantumPasskey_2026_Alpha';

const textEncoder = new TextEncoder();

function toBytes(value: Uint8Array | string): Uint8Array {
  return typeof value === 'string' ? textEncoder.encode(value) : value;
}

export function floor(x: number): number {
  let k = Math.trunc(x);
  if (k > x) {
    k -= 1;
  }
  return k;
}

export function fsqrt(x: number): number {
  if (x <= 0.0) return 0.0;
  let g = x > 1.0 ? x * 0.5 : x + 0.5;
  for (let i = 0; i < 20; i++) {
    g = 0.5 * (g + x / g);
  }
  return g;
}

export function fexp(x: number): number {
  if (x > 60.0) return Infinity;
  if (x < -60.0) return 0.0;
  const k = Math.trunc(x / LN2);
  const r = x - k * LN2;
  let term = 1.0;
  let total = 1.0;
  for (let n = 1; n < 24; n++) {
    term *= r / n;
    total += term;
  }
  let scale = 1.0;
  if (k >= 0) {
    for (let i = 0; i < k; i++) scale *= 2.0;
  } else {
    for (let i = 0; i < -k; i++) scale *= 0.5;
  }
  return total * scale;
}

export function fsin(x: number): number {
  const twoPi = 2.0 * PI;
  let r = x - floor(x / twoPi) * twoPi;
  if (r > PI) r -= twoPi;
  const r2 = r * r;
  let term = r;
  let total = r;
  for (let n = 1; n < 15; n++) {
    term *= -r2 / ((2 * n) * (2 * n + 1));
    total += term;
  }
  return total;
}

export function fcos(x: number): number {
  const twoPi = 2.0 * PI;
  let r = x - floor(x / twoPi) * twoPi;
  if (r > PI) r -= twoPi;
  const r2 = r * r;
  let term = 1.0;
  let total = 1.0;
  for (let n = 1; n < 15; n++) {
    term *= -r2 / ((2 * n - 1) * (2 * n));
    total += term;
  }
  return total;
}

export function fatan(x: number): number {
  if (x > 1.0) {
    return 2.0 * fatan(x / (1.0 + fsqrt(1.0 + x * x)));
  }
  if (x < -1.0) {
    return -2.0 * fatan(-x / (1.0 + fsqrt(1.0 + x * x)));
  }
  let term = x;
  let total = x;
  const x2 = x * x;
  for (let n = 1; n < 20; n++) {
    term *= -x2;
    total += term / (2 * n + 1);
  }
  return total;
}

export function fatan2(y: number, x: number): number {
  if (x > 0.0) return fatan(y / x);
  if (x < 0.0) {
    if (y >= 0.0) return fatan(y / x) + PI;
    return fatan(y / x) - PI;
  }
  if (y > 0.0) return PI * 0.5;
  if (y < 0.0) return -PI * 0.5;
  return 0.0;
}

export function mod2Pi(x: number): number {
  return x - floor(x / (2.0 * PI)) * (2.0 * PI);
}

export function fsinh(x: number): number {
  return (fexp(x) - fexp(-x)) * 0.5;
}

function sha256WithSuffix(data: Uint8Array, suffix: string): Uint8Array {
  const suffixBytes = textEncoder.encode(suffix);
  const joined = new Uint8Array(data.length + suffixBytes.length);
  joined.set(data);
  joined.set(suffixBytes, data.length);
  return sha256Bytes(joined);
}

function leU32(data: Uint8Array, i: number): number {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  return view.getUint32(i * 4, true);
}

export interface DerivedParameters {
  freqs: number[];
  amps: number[];
  phases: number[];
  colors: number[][];
}

export function derive(passkey: Uint8Array | string): DerivedParameters {
  const key = toBytes(passkey);
  const seed = sha256Bytes(key);
  const fraw = sha256WithSuffix(seed, ':freq');
  const araw = sha256WithSuffix(seed, ':amp');
  const praw = sha256WithSuffix(seed, ':phase');
  const craw = sha256WithSuffix(seed, ':color');

  const maxU32 = 2 ** 32 - 1;
  const freqs: number[] = [];
  const amps: number[] = [];
  const phases: number[] = [];
  const colors: number[][] = [];

  for (let j = 0; j < N; j++) {
    freqs.push(1.0 + (leU32(fraw, j) / maxU32) * 99.0);
    amps.push(0.1 + (leU32(araw, j) / maxU32) * 1.9);
    phases.push((leU32(praw, j) / maxU32) * 2.0 * PI);
    colors.push([
      craw[(j * 3 + 0) % 32] / 255.0,
      craw[(j * 3 + 1) % 32] / 255.0,
      craw[(j * 3 + 2) % 32] / 255.0,
    ]);
  }

  return { freqs, amps, phases, colors };
}

export function jacobiInverse(m: number[][]): number[][] {
  const a = m.map((row) => [...row]);
  const v: number[][] = Array.from({ length: N }, (_, i) =>
    Array.from({ length: N }, (_, j) => (i === j ? 1.0 : 0.0)),
  );

  for (let iter = 0; iter < 100; iter++) {
    let off = 0.0;
    for (let i = 0; i < N; i++) {
      for (let j = i + 1; j < N; j++) {
        off += a[i][j] * a[i][j];
      }
    }
    if (off < 1e-30) break;

    for (let p = 0; p < N - 1; p++) {
      for (let q = p + 1; q < N; q++) {
        if (Math.abs(a[p][q]) < 1e-18) continue;
        const theta = (a[q][q] - a[p][p]) / (2.0 * a[p][q]);
        const sign = theta >= 0.0 ? 1.0 : -1.0;
        const t = sign / (Math.abs(theta) + fsqrt(1.0 + theta * theta));
        const c = 1.0 / fsqrt(1.0 + t * t);
        const s = t * c;

        for (let k = 0; k < N; k++) {
          const akp = a[k][p];
          const akq = a[k][q];
          a[k][p] = c * akp - s * akq;
          a[k][q] = s * akp + c * akq;
        }
        for (let k = 0; k < N; k++) {
          const apk = a[p][k];
          const aqk = a[q][k];
          a[p][k] = c * apk - s * aqk;
          a[q][k] = s * apk + c * aqk;
        }
        for (let k = 0; k < N; k++) {
          const vkp = v[k][p];
          const vkq = v[k][q];
          v[k][p] = c * vkp - s * vkq;
          v[k][q] = s * vkp + c * vkq;
        }
      }
    }
  }

  const invd = Array.from({ length: N }, (_, i) =>
    a[i][i] > 1e-15 ? 1.0 / a[i][i] : 0.0,
  );

  const result: number[][] = Array.from({ length: N }, () => new Array<number>(N).fill(0.0));
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      let sum = 0.0;
      for (let k = 0; k < N; k++) {
        sum += v[i][k] * invd[k] * v[j][k];
      }
      result[i][j] = sum;
    }
  }
  return result;
}

export interface QuantumHashResult {
  hash: string;
  blockCount: number;
  byteLength: number;
  accumulator: { re: number; im: number }[];
  finalPositions: number[][];
  derived: DerivedParameters;
}

export function quantumHashDetailed(
  appBinary: Uint8Array | string,
  passkey: Uint8Array | string = DEFAULT_PASSKEY,
): QuantumHashResult {
  const inputBuf = toBytes(appBinary);
  const keyBuf = toBytes(passkey);

  const derived = derive(keyBuf);
  const { freqs, amps, phases, colors } = derived;
  const rInfinity = 1.0 / (1.0 + fsqrt(2.0));

  const pos: number[][] = Array.from({ length: N }, () => [0.0, 0.0, 0.0, 0.0]);
  for (let j = 0; j < N; j++) {
    pos[j][0] = fcos(phases[j]) * amps[j];
    pos[j][1] = fsin(phases[j]) * amps[j];
    pos[j][2] = colors[j][0] * rInfinity;
    pos[j][3] = freqs[j] / 100.0;
  }

  const size = 64;
  const blockCount = Math.max(1, Math.ceil(inputBuf.length / size));
  const blocks: Uint8Array[] = [];
  for (let i = 0; i < blockCount; i++) {
    const slice = inputBuf.subarray(i * size, (i + 1) * size);
    if (slice.length === size) {
      blocks.push(slice);
    } else {
      const padded = new Uint8Array(size);
      padded.set(slice);
      blocks.push(padded);
    }
  }

  const accRe = new Array<number>(D).fill(0.0);
  const accIm = new Array<number>(D).fill(0.0);

  for (const block of blocks) {
    const dx: number[] = [];
    for (let i = 0; i < 4; i++) {
      let s = 0;
      for (let b = i * 16; b < (i + 1) * 16; b++) {
        s += block[b];
      }
      dx.push(s / (255.0 * 16.0));
    }

    for (let j = 0; j < N; j++) {
      for (let n = 0; n < D; n++) {
        const theta = (PI * pos[j][n]) / GAMMA[n];
        const scale = fsqrt(2 ** (n + 1));
        const hRe = fcos(theta) / scale;
        const hIm = fsin(theta) / scale;
        const shift = (PI * dx[n]) / GAMMA[n];
        const cShift = fcos(shift);
        const sShift = fsin(shift);
        const trRe = hRe * cShift - hIm * sShift;
        const trIm = hRe * sShift + hIm * cShift;

        accRe[n] += trRe * amps[j];
        accIm[n] += trIm * amps[j];

        const angle = mod2Pi(fatan2(trIm, trRe));
        pos[j][n] = (angle * GAMMA[n]) / PI;
      }
    }

    const m: number[][] = Array.from({ length: N }, () => new Array<number>(N).fill(0.0));
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        let dist = 0.0;
        for (let k = 0; k < 3; k++) {
          const diff = pos[i][k] - pos[j][k];
          dist += diff * diff;
        }
        m[i][j] = fexp(-0.5 * dist);
      }
    }
    for (let i = 0; i < N; i++) {
      m[i][i] += 1e-12;
    }

    const minv = jacobiInverse(m);
    const forces: number[][] = Array.from({ length: N }, () => [0.0, 0.0, 0.0, 0.0]);
    for (let a = 0; a < N; a++) {
      for (let b = 0; b < N; b++) {
        if (a === b) continue;
        const fm = 2.0 * minv[a][b] * m[a][b];
        for (let k = 0; k < 3; k++) {
          forces[a][k] += fm * (pos[b][k] - pos[a][k]);
        }
      }
    }

    for (let i = 0; i < N; i++) {
      for (let k = 0; k < 4; k++) {
        pos[i][k] += 0.01 * forces[i][k];
      }
    }

    const e = amps.reduce((acc, v) => acc + v, 0.0) / N;
    const v0 = e + 0.5;
    const aEff = fsqrt(dx.reduce((acc, x) => acc + x * x, 0.0)) + 0.1;
    let filt = 1.0;
    for (const g of GAMMA) {
      const cg = fcos((PI * aEff) / g);
      filt *= cg * cg;
    }
    const kappa = fsqrt(2.0 * (v0 - e));
    const sarg = Math.max(-50.0, Math.min(50.0, kappa * aEff * filt));
    const sh = fsinh(sarg);
    const t = 1.0 / (1.0 + ((v0 * v0) / (4.0 * e * (v0 - e))) * sh * sh);
    for (let n = 0; n < D; n++) {
      accRe[n] *= t;
      accIm[n] *= t;
    }
  }

  const outBuf = new Uint8Array((D * 2 + N * 4) * 8);
  const outView = new DataView(outBuf.buffer);
  let offset = 0;
  for (let n = 0; n < D; n++) {
    outView.setFloat64(offset, accRe[n], false);
    offset += 8;
    outView.setFloat64(offset, accIm[n], false);
    offset += 8;
  }
  for (let i = 0; i < N; i++) {
    for (let k = 0; k < 4; k++) {
      outView.setFloat64(offset, pos[i][k], false);
      offset += 8;
    }
  }

  return {
    hash: sha256Hex(outBuf),
    blockCount: blocks.length,
    byteLength: inputBuf.length,
    accumulator: accRe.map((re, idx) => ({ re, im: accIm[idx] })),
    finalPositions: pos,
    derived,
  };
}

export function quantumHash(
  appBinary: Uint8Array | string,
  passkey: Uint8Array | string = DEFAULT_PASSKEY,
): string {
  return quantumHashDetailed(appBinary, passkey).hash;
}
