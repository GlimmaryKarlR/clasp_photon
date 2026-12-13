# clasp_photon

**Post-quantum encryption**

No external cryptographic dependencies. Rust `no_std` core, TypeScript
reference implementation, and a dependency-free carrier stack for photonic and
SMS transport.

---

## QuaNet

```
▄█████▄ ▄▄ ▄▄  ▄▄▄  ███  ██ ▄▄▄▄▄ ▄▄▄▄▄▄ 
██ ▄ ██ ██ ██ ██▀██ ██ ▀▄██ ██▄▄    ██   
▀█████▀ ▀███▀ ██▀██ ██   ██ ██▄▄▄   ██   
     ▀▀ 
```

**QuaNet — a quantum-secured network for communication anywhere on any signal**

QuaNet aims to prove that ordinary consumer devices —
uncooled mobile handsets, desktops, whatever is in a pocket or on a desk — can
establish peer-to-peer cryptographic trust directly without a central authority issuing keys and without
trusting any carrier in the middle.

The end goal is to use **readily available signal — maybe SMS, maybe photonic, whatever** —
as the carrier. The baseline here implements two concrete carriers: a
**photonic** path (framed bytes over a display/capture link, plus the legacy
sequential-photo lighting comparison for entropy) and an **SMS** path (framed
bytes encoded as Base85 text). The same encrypted session can fragment across
either, or fail over between them mid-message.

The image content is not data. Sequential captures are compared for lighting
and sensor entropy; the carrier treats the physical link as an opaque byte
channel.

The physical-layer microwave/CV-QIP path remains a specification:
https://zenodo.org/records/24096009

### Baseline implementation

| Phase | Layer | Code | Status |
|---|---|---|---|
| 1 | Native PQ core | `native/` (Rust `no_std`), `src/crypto/` (TS reference) | ML-KEM-768, SHA-3/SHAKE, NTT, ChaCha20-Poly1305; Rust ↔ TS byte-for-byte cross-check |
| 2 | Camera sensor | `src/sensor/cameraSensor.ts` | Manual ISO/exposure/focus/white balance, refresh-locked frame clock |
| 3 | Optical utilities | `src/optical/` | Homography/PnP/MIC geometry and LDPC FEC retained as standalone utilities; the photonic carrier does not decode image content |
| 4 | Transport + session | `src/transport/`, `src/session/` | Base85 SMS and photonic carriers, fragmentation/failover, ML-KEM handshake, AEAD records |
| 5 | Quanet message layer | `src/quanet/` | Quanta (spin/qubit), XNOR fabric, URL-free channels, chained and fragmented messages |

Full architecture, wire formats, and security limits: [`docs/QUANET.md`](docs/QUANET.md).

### Quanet message layer (Phase 5)

Phases 1–4 establish a secure *session*. Phase 5 addresses what travels in it:
**quanta** — the smallest addressable unit of data.

A quanta has two independent properties:

- **spin** ∈ `{0, ½, 1}` — three states, encoded in two bits
- **qubit** ∈ `{0, 1}` — the resolved state

Six states pack base-6 into a byte stream. The large XNOR fabric compares
**spin first, then qubit**, combines the two comparison masks with XNOR, and
uses the result to resolve overlapping quanta and fingerprint a message chain.
There are no URLs: a channel is a content-derived id and a message is named by
the hash of its own quanta.

```typescript
import {
  channelId,
  createMessage,
  readMessage,
  chainValid,
  resolveXnorFabric,
  collapse,
} from 'clasp-photonic-pairing';

const channel = channelId('studio', 'karl');       // qn:<sha256>
const first = createMessage(channel, 1, '(qpage "Studio")');
const second = createMessage(channel, 2, '(text "hello")', first);

chainValid(first, second);                          // true
readMessage(second);                                // '(text "hello")'

// Overlapping quanta resolve through the XNOR fabric.
const fabric = resolveXnorFabric(first.quanta, second.quanta);
const resolved = collapse(first.quanta, second.quanta, fabric);
```

Messages fragment with `fragmentQuanetMessage()` / `reassembleQuanetMessage()`
so they can fail over between the photonic and SMS carriers from Phase 4.

Clasp Mobile consumes this layer and adds the storage + rendering halves:
a **hybrid quanta store** (local-first with an optional cloud relay) and
**Quanor**, the Quanet document language — a small S-expression that turns a
message stream into a logical site without fetching HTML from a URL. Photon
remains the dependency-free portable reference for the protocol primitives.

**QuaNor paper:** [spin-state XNOR and the Quanor language](https://zenodo.org/records/24431153) ·
DOI [10.5281/zenodo.24431153](https://doi.org/10.5281/zenodo.24431153)

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24431153.svg)](https://doi.org/10.5281/zenodo.24431153)

---

## Native core

The cryptographic core is also implemented in Rust with **zero external
crates** and `#![no_std]` for non-test builds. It ships as an `rlib` with a C
ABI and as a separate wasm32 `cdylib`.

```bash
npm run build:native   # cargo tests, host rlib/CLI, wasm32 artifact
npm run crosscheck     # byte-for-byte Rust/WASM ↔ TypeScript ML-KEM check
npm test               # TypeScript build + full test suite
npm run verify         # all of the above
```

The TypeScript implementation remains the portable reference and is used
directly by browser/Node consumers. The native core is the path toward
bare-metal, constrained devices, and future AVX2/NEON NTT kernels (currently
scalar).

---

## Brief

- Quanet architecture: https://zenodo.org/records/24058195
- QuaNor — a new language: https://zenodo.org/records/24431153

---

## Install

```bash
npm install clasp-photonic-pairing
```

---

## Quick Start (Browser / PWA)

```typescript
import {
  PhotonicQuantumAnalyzer,
  imageBitmapToGrayscaleArray,
} from 'clasp-photonic-pairing';

async function pairDevices() {
  // 1. Request camera access
  const stream = await navigator.mediaDevices.getUserMedia({ video: true });
  const track = stream.getVideoTracks()[0];
  const imageCapture = new ImageCapture(track);

  // 2. Capture two photos 33ms apart (~30fps)
  const bitmap1 = await imageCapture.grabFrame();
  await new Promise((r) => setTimeout(r, 33));
  const bitmap2 = await imageCapture.grabFrame();
  track.stop();

  // 3. Convert to grayscale arrays
  const arr1 = await imageBitmapToGrayscaleArray(bitmap1);
  const arr2 = await imageBitmapToGrayscaleArray(bitmap2);

  // 4. Analyze photonic differences
  const analyzer = new PhotonicQuantumAnalyzer();
  const result = analyzer.analyzePhotoPair(arr1, arr2, 33.3);

  console.log('Photonic digest:', result.photonicDigest);
  console.log('Authentic:', result.isQuantumAuthentic);

  // 5. Use result.photonicDigest as seed for your pairwise passkey.
  //    V2 also mixes in a shared firmware digest from the desktop's
  //    Clasp Kernel `FIRMWARE` command:
  //    derivePasskeyFromDigestV2(digest, peerId, sessionId, firmwareDigest)
}
```

---

## API

### `PhotonicQuantumAnalyzer`

```typescript
const analyzer = new PhotonicQuantumAnalyzer(activeDims = 4, numZeros = 16);
```

| Option | Default | Description |
|---|---|---|
| `activeDims` | `4` | Number of active Hilbert dimensions |
| `numZeros` | `16` | Number of Riemann zeros (γₙ) to use |

### `analyzer.analyzePhotoPair(img1, img2, deltaTMs = 33.3)`

Compares two grayscale image arrays (`number[][]`, values 0–255) and returns:

| Field | Type | Description |
|---|---|---|
| `photonicDigest` | `string` | 256-bit hex digest (64 chars) |
| `hilbertChordalDistance` | `number` | Hilbert space distance between frames |
| `kottmanPackingLimit` | `number` | ~0.4142 (Kottman radius) |
| `filteredTunnelingRatio` | `number` | 0–1 ratio of resonant tunneling samples |
| `isQuantumAuthentic` | `boolean` | Passes Kottman boundary + tunneling check |
| `totalSamples` | `number` | Number of pixel samples analyzed |

### Helper: `imageBitmapToGrayscaleArray(bitmap)`

Converts an `ImageBitmap` to a `number[][]` grayscale array (0–255) using standard luminance weighting.

### Helper: `sha256Hex(data: Uint8Array)`

Built-in FIPS 180-4 SHA-256 implementation. Used to condense the Hilbert accumulator into the final 256-bit digest.

### Firmware-bound pairing (V2)

V2 adds a third input to the light-derived digest: a **shared firmware identity**
from the desktop's Clasp Kernel UEFI `FIRMWARE` command. Both peers must pass
the same value, so the derived key is bound to both the physical capture and the
machine.

```typescript
import {
  capturePhotonicPasskeyV2,
  derivePasskeyFromDigestV2,
  firmwareDigest,
} from 'clasp-photonic-pairing';

// Desktop firmware identity — from the UEFI `FIRMWARE` command, or:
const firmware = firmwareDigest('EDK II', 0x20240800);

// Mobile side, after capturing two light frames:
const pairing = await capturePhotonicPasskeyV2('peer-1', 'karl', 33.3, firmware);

// Desktop side, with the digest received from the peer:
const key = derivePasskeyFromDigestV2(
  pairing.photonicDigest, 'peer-1', 'desktop-1', firmware,
);
```

`mergePairingEntropy()` uses domain separation and 4-byte length prefixes for
every field, so changing any field or field boundary changes the whole digest.
`firmwareFromEnvironment()` reads `CLASP_FIRMWARE_VENDOR`,
`CLASP_FIRMWARE_REVISION`, and `CLASP_FIRMWARE_DIGEST` when available.

**Firmware is identity, not randomness.** It is mostly fixed and often visible
to an attacker. The unpredictability of a V2 key still comes from the two
sequential light captures; the firmware digest binds the result to a device.

V1 `capturePhotonicPasskey` / `derivePasskeyFromDigest` are unchanged for
existing enrollments. Apps consuming this package through a facade (for example
`clasp_mobile/src/utils/claspPhotonV2.ts`) must upgrade their dependency to a
version exporting the V2 helpers before using them.

### `EntropyCryptoPool` (desktop / Node — no camera)

```typescript
import { entropyCryptoPool } from 'clasp-photonic-pairing';

// Pool accumulates live entropy from app start
entropyCryptoPool.start();

// At invite acceptance: condense to a one-time 64-hex digest
// (same format as the mobile dual-photo photonic digest)
const { digest, samples, sources } = entropyCryptoPool.condenseWithStats(24);
```

The desktop counterpart to the mobile dual-photo capture. Mixes timer jitter
(monotonic vs wall-clock drift), event-loop scheduling lag, human interaction
timing (timing only — never key content), machine state, and a CSPRNG
contribution, condensed with SHA-256. Designed for co-signing flows where one
side has no camera: at invite acceptance the mobile side contributes two photos
33ms apart and the desktop side contributes its pool digest; both digests are
combined into the shared signing/encryption key.

---

## SelfMaker math module (v0.2.0)

Additive, browser-safe ports of SelfMaker's core math are exported from the
package root. They do not change any existing digest or API behavior.

```typescript
import {
  quantumHash,          // canonical Jacobi quantum hasher (64-hex digest)
  quantumHashDetailed,  // accumulator, final positions, derived parameters
  GAMMA,                // first 16 Riemann zero ordinates
  evaluateSpace4Point,  // Space 4 nested Riemann torus point
  instantiateRiemannAnchors,
  integrateSpace5Lorenz,// bounded Lorenz-63 continuation
  TORUS_MAJOR_R,        // 4.0
  TORUS_MINOR_R,        // 2.5
} from 'clasp-photonic-pairing';

quantumHash('payload'); // -> 64-character hex digest
```

The Space 4/5/6 modules satisfy
`(sqrt(X²+Y²) - 4)² + Z² <= 2.5²` for every Riemann anchor, and the Jacobi
hasher is byte-for-byte identical to `selfmaker/src/core/quantumHasher.ts`
(no `node:crypto` / `Buffer` dependency — pure TypeScript SHA-256).

---

## QuaNet baseline API

### Encrypted session

```typescript
import {
  InitiatorHandshake,
  ResponderHandshake,
} from 'clasp-photonic-pairing';

// Initiator
const initiator = InitiatorHandshake.create();
const initMessage = initiator.message(); // send 1184-byte public key

// Responder
const responder = ResponderHandshake.accept(initMessage);
const response = responder.response; // send 1088-byte ct + 16-byte confirm

// Initiator completes
const session = initiator.complete(response);

// Either side encrypts records. The nonce travels with the record.
const record = session.encryptText('hello');
const plaintext = responder.session.decryptText(record);
```

`establishLocalSession()` runs both sides in one process for tests and
simulations. `fingerprintPublicKey()` returns a stable SHA3-256 fingerprint for
out-of-band pinning.

Quanet message envelopes can be carried as the payload of a data frame:

```typescript
import {
  createMessage,
  fragmentQuanetMessage,
  FrameType,
} from 'clasp-photonic-pairing';

const message = createMessage(channelId('studio'), 1, '(qpage "Studio")');
for (const fragment of fragmentQuanetMessage(message, 5)) {
  await sender.sendMessage(FrameType.Data, JSON.stringify(fragment), {
    sessionId: session.sessionId,
  });
}
```

Each fragment carries the message id and its index/count, so a message can
finish on a different carrier than it started on — the session keys do not
change.

### Carriers

```typescript
import {
  MultipathTransport,
  createSmsLoopbackPair,
  PhotonicCarrier,
  FrameType,
} from 'clasp-photonic-pairing';

const [smsA, smsB] = createSmsLoopbackPair();
const sender = new MultipathTransport([smsA]);
const receiver = new MultipathTransport([smsB]);

receiver.onMessage(async (message) => {
  console.log(responder.session.decryptText(message.payload));
});

await sender.sendMessage(FrameType.Data, record, { sessionId: session.sessionId });
```

`PhotonicCarrier` takes a `{ display, capture }` link. `MultipathTransport`
fragments at the smallest common payload, retries across carriers, and
reassembles messages even when different carriers deliver different fragments.

### Photonic link

```typescript
import { PhotonicCarrier } from 'clasp-photonic-pairing';

const carrier = new PhotonicCarrier({
  link: {
    async display(frame) {
      // Publish the frame bytes to the physical channel.
    },
    async capture() {
      // Return the next complete frame bytes, or null.
      return null;
    },
  },
});

await carrier.send(frame);
const received = await carrier.receiveOnce();
```

The carrier does not render or interpret image content. In the legacy
pairing path, two photos captured ~33 ms apart are compared for
lighting/sensor entropy (`PhotonicQuantumAnalyzer`); nothing in the image is
decoded as data. A future photonic, RF, or file link only needs to move exact
frame bytes through `display` and `capture`.

`src/optical/perspective.ts` and `src/optical/fec.ts` remain available as
standalone geometry/FEC utilities, but they are not on the carrier path.

### Why this is a random number generator

**Why this is a random number generator.** The randomness does not come from the math — the Hilbert transform and SHA-256 are deterministic. It comes from the physical act of measuring light. Two frames captured ~33 ms apart can never be identical: photon shot noise, thermal sensor variance, rolling-shutter timing, and sub-pixel alignment make every pair unique. Those unpredictable differences become the input to the analyzer, which condenses them into a 256-bit digest. A one-bit change in one pixel flips roughly 63 of 64 hex characters, so a tiny physical difference produces a completely different number. The light supplies the entropy; the math extracts it. Firmware identity added in V2 binds the result to a machine but contributes no randomness of its own. This is a physical entropy source for key material, not a replacement for standard cryptography.

---

## ⚠️ Caveats

### 1. Experimental Cryptography — Not Formally Analyzed

This is **custom cryptography**. It has **not undergone formal cryptanalysis**
and the ML-KEM implementation, while construction-compatible with Kyber-768 /
ML-KEM-768, has **not passed FIPS 203 validation or KAT review**. The LDPC code
is a custom baseline, not a standardized code.

For high-security production systems, **do not use this as the sole cipher**.
Wrap it inside a proven cipher such as **AES-GCM** or **ChaCha20-Poly1305**.
Treat this as an obfuscation / key-material derivation layer, not a standalone
encryption standard.

The QuaNet handshake is also **unauthenticated by default**: it protects
against a passive quantum-capable adversary, but an active man-in-the-middle
can substitute its own public key. Pin `fingerprintPublicKey()` out of band or
layer an authenticated protocol on top.

### 2. Camera Permission Required

The device must grant camera access (`navigator.mediaDevices.getUserMedia({ video: true })`). The operating system will display a permission prompt. There is **no silent backdoor** to the camera sensor.

### 3. Digest Uniqueness

There is **no way to create an identical lighting scenario, ever**. Quantum mechanics governs photon emission and absorption at the sensor level; shot noise, thermal variance, and sub-pixel alignment ensure that two sequential photos will never produce identical digests. The randomness comes from the measurement, not from the hash. Firmware identity added in V2 binds the key to a machine but contributes no unpredictability.

### 4. SHA-256 Is Still Present

SHA-256 is used as the final digest condensation step in the legacy photonic
pairing path. This is intentional: post-quantum security stacks **on top of**
modern cryptography, it does not replace it outright. A 256-bit digest retains
approximately 128 bits of post-quantum security against Grover's algorithm
preimage attacks, requiring roughly 2¹²⁸ quantum evaluations.

### 5. SMS Carrier Is Application-Layer

The QuaNet SMS carrier moves framed, encrypted bytes as Base85 text inside
ordinary SMS messages. The Continuous-Variable (CV-QIP/CV-QDS) physical-layer
protocol in the whitepaper above is still a specification: no microwave
quadrature modulation, heterodyne detection, or quantum-channel reconciliation
is performed by this package. See the QuaNet roadmap.

### 6. Photonic Data Link Is Opaque

The photonic carrier does not hide data in image pixels or decode spatial
symbols. It moves framed bytes over a display/capture link. The legacy photonic
pairing path compares sequential captures for lighting and sensor entropy; the
image content itself is not used as key material or payload.

---

## License

**Clasp Photonic Pairing License**

Copyright © 2026 ClaspOS

Permission is hereby granted, free of charge, to any individual or small business (defined as an entity with fewer than 50 employees and less than $1,000,000 USD in annual gross revenue) to use, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

**Enterprise Use:** Entities with 50 or more employees, or annual gross revenue of $1,000,000 USD or more, **must obtain a separate commercial license** before using this software in any capacity. Contact the rights holder for enterprise licensing terms.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

---

## Roadmap

### QuaNet milestones

- [x] Quanta model (spin 0 / ½ / 1, qubit 0 / 1, six-state base-6 packing)
- [x] Large XNOR fabric (spin comparison, then qubit, resolved mask + fingerprint)
- [x] URL-free channels and chained, tamper-evident message envelopes
- [x] Message fragmentation/reassembly across carriers
- [x] Photonic entropy source (mobile dual-photo capture)
- [x] Entropy crypto pool (desktop / Node, no camera)
- [x] Invite-acceptance co-signing (both sides contribute entropy at acceptance)
- [x] Native post-quantum core (Rust `no_std`: Keccak, NTT, ML-KEM; TS reference; WASM)
- [x] Manual camera sensor control and refresh-locked frame clock
- [x] Optical geometry/FEC utilities (homography/PnP/MIC, LDPC baseline)
- [x] Photonic byte link over an abstract display/capture channel
- [x] Sequential-photo lighting/sensor entropy comparison (legacy pairing path)
- [x] Firmware-bound V2 pairing (shared UEFI firmware digest + light digest)
- [x] Carrier abstraction: photonic byte link, SMS, loopback, multipath failover
- [x] Fragmentation/reassembly preserving session state across carriers
- [x] ML-KEM handshake and ChaCha20-Poly1305 session records
- [ ] Authenticated handshake (fingerprint pinning / QR-bound identity)
- [ ] AVX2 and NEON NTT kernels
- [ ] FIPS 203 KATs and external cryptographic review
- [ ] Standardized LDPC codec if the retained utility is adopted
- [ ] Retire or repurpose unused optical utilities
- [ ] Real-handset camera calibration and capture pipeline
- [ ] CV-QDS quadrature modulation over sub-6 GHz SDR (whitepaper §2)
- [ ] Thermal parameter estimation (`τ`, `ξ`) and Holevo-bound checking (whitepaper §3)
- [ ] LDPC reverse reconciliation + Toeplitz privacy amplification
- [ ] SMS-band application signing pilot between two handsets
- [ ] Quanor renderer and hybrid quanta store parity across photon and mobile
- [ ] Bind channel ids to pinned identity keys (authenticated channels)

### Library milestones

- [x] Node.js / non-browser build target (camera stub for testing)
- [x] WASM build of the native core
- [ ] WASM port of the Riemann filter for performance
- [ ] Optional AES-GCM wrapper for production use
- [ ] Cross-platform mobile (React Native, Flutter) bridge

---

## Contact

Questions about enterprise licensing: contact the repository owner - karlroescharchitecture@gmail.com
