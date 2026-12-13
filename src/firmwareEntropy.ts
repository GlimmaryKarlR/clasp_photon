/**
 * Firmware ("BIOS scan") identity contribution for photonic pairing.
 *
 * IMPORTANT: firmware values are device identity, not randomness. They are
 * mostly fixed and often visible to an attacker. The unpredictable part of a
 * V2 key still comes from the two light captures (photonicDigest). Mixing a
 * firmware digest binds the key to a machine; it does not make it more random.
 *
 * Both peers must pass the SAME firmwareDigest string, e.g. the value printed
 * by the Clasp Kernel UEFI `FIRMWARE` command on the desktop being paired.
 */

import { sha256Hex } from './photonicQuantumAnalyzer.js';

const DOMAIN = 'clasp|photon+firmware|v2|';
const FIRMWARE_DOMAIN = 'clasp|firmware|';

export interface FirmwareIdentity {
  vendor: string;
  revision: number;
  digest: string;
}

function lengthPrefixed(text: string): Uint8Array {
  const bytes = new TextEncoder().encode(text);
  const out = new Uint8Array(4 + bytes.length);
  new DataView(out.buffer).setUint32(0, bytes.length, false);
  out.set(bytes, 4);
  return out;
}

function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** Canonical 256-bit digest of a firmware identity. */
export function firmwareDigest(vendor: string, revision: number): string {
  const vendorBytes = new TextEncoder().encode(vendor);
  const domain = new TextEncoder().encode(FIRMWARE_DOMAIN);
  const rev = new Uint8Array(4);
  new DataView(rev.buffer).setUint32(0, revision >>> 0, false);
  return sha256Hex(concat([domain, vendorBytes, rev]));
}

/**
 * Read a firmware identity supplied by the environment (e.g. exported from
 * the UEFI `FIRMWARE` command). Returns null when not available.
 */
export function firmwareFromEnvironment(): FirmwareIdentity | null {
  const g = globalThis as any;
  const env = g.process?.env || {};
  const vendor = env.CLASP_FIRMWARE_VENDOR;
  if (!vendor) return null;
  const revision = Number.parseInt(env.CLASP_FIRMWARE_REVISION || '0', 16);
  const digest = env.CLASP_FIRMWARE_DIGEST || firmwareDigest(vendor, revision);
  return { vendor, revision, digest };
}

/**
 * Merge the light-derived photonic digest with a shared firmware identity.
 * Deterministic: same inputs on both peers produce the same 64-hex key.
 */
export function mergePairingEntropy(
  photonicDigest: string,
  firmwareDigestHex: string,
  peerId: string,
  userId: string,
  sessionId = '',
): string {
  const domain = new TextEncoder().encode(DOMAIN);
  return sha256Hex(concat([
    domain,
    lengthPrefixed(photonicDigest),
    lengthPrefixed(firmwareDigestHex),
    lengthPrefixed(peerId),
    lengthPrefixed(userId),
    lengthPrefixed(sessionId),
  ]));
}
