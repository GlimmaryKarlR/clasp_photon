/**
 * clasp-photonic-pairing
 *
 * Post-quantum photonic pairing via dual-camera capture.
 *
 * Analyzes two sequential QR code photos captured from a mobile device camera
 * and derives a unique 256-bit cryptographic handshake key using the
 * Dual-Coordinate Overlap Framework.
 *
 * No external cryptographic dependencies. Uses only the browser's built-in
 * Camera/ImageCapture API (for capture) and Canvas (for pixel access), plus
 * a built-in SHA-256 for digest condensation.
 *
 * WARNING: This is experimental custom cryptography. It has not undergone
 * formal cryptanalysis. For high-security production, wrap it inside a proven
 * cipher such as AES-GCM. Do not use as the sole cipher. See README.md for
 * full caveats.
 */

export {
  PhotonicQuantumAnalyzer,
  imageBitmapToGrayscaleArray,
  sha256Hex,
  mapToHilbertState,
  applyUnitaryPhaseTranslation,
  computeRiemannFilter,
  overlapTunnelingFormula,
  float64ToBytes,
  RIEMANN_ZEROS,
  KOTTMAN_CONSTANT,
  R_INFINITY,
} from './photonicQuantumAnalyzer.js';

export {
  EntropyCryptoPool,
  entropyCryptoPool,
} from './entropyCryptoPool.js';

export {
  capturePhotonicPasskey,
  capturePhotonicPasskeyV2,
  derivePasskeyFromDigest,
  derivePasskeyFromDigestV2,
  verifyPhotonicPasskey,
} from './photonicPairing.js';
export {
  firmwareDigest,
  firmwareFromEnvironment,
  mergePairingEntropy,
} from './firmwareEntropy.js';
export type { FirmwareIdentity } from './firmwareEntropy.js';
export type {
  Complex,
  PhotonicAnalysisResult,
} from './photonicQuantumAnalyzer.js';
export type {
  PhotonicPairingResult,
  PhotonicEnrollment,
} from './photonicPairing.js';

// --- QuaNet baseline layers -------------------------------------------

export * from './crypto/poly.js';
export {
  sha3_256,
  sha3_512,
  shake128,
  shake256,
} from './crypto/keccak.js';
export * from './crypto/chacha20poly1305.js';
export {
  mlkemKeygen,
  mlkemEncapsulate,
  mlkemDecapsulate,
  randomBytes,
  MLKEM_K,
  MLKEM_PUBLIC_KEY_BYTES,
  MLKEM_SECRET_KEY_BYTES,
  MLKEM_CIPHERTEXT_BYTES,
  MLKEM_SHARED_SECRET_BYTES,
} from './crypto/mlkem.js';
export type {
  MlKemKeyPair,
  MlKemEncapsulation,
} from './crypto/mlkem.js';

export * from './sensor/cameraSensor.js';

export * from './optical/perspective.js';
export * from './optical/fec.js';

export * from './transport/base85.js';
export * from './transport/framing.js';
export * from './transport/carriers.js';

export * from './session/quanetSession.js';

export * from './util/bits.js';

// --- SelfMaker math (additive, browser-safe) -----------------------------

export {
  PI,
  LN2,
  GAMMA,
  N,
  D,
  DEFAULT_PASSKEY,
  floor,
  fsqrt,
  fexp,
  fsin,
  fcos,
  fatan,
  fatan2,
  mod2Pi,
  fsinh,
  derive,
  jacobiInverse,
  quantumHash,
  quantumHashDetailed,
} from './math/quantumHasher.js';
export type {
  DerivedParameters,
  QuantumHashResult,
} from './math/quantumHasher.js';

export {
  TORUS_MAJOR_R,
  TORUS_MINOR_R,
  LORENZ_SIGMA,
  LORENZ_RHO,
  LORENZ_BETA,
  LORENZ_DT,
  evaluateSpace4Point,
  instantiateRiemannAnchors,
  instantiateRiemannAnchor,
  integrateSpace5Lorenz,
} from './math/manifold.js';
export type {
  InstantiationPoint,
  LorenzState,
} from './math/manifold.js';

// --- QuaNet message layer (quanta, XNOR fabric, URL-free channels) -----
// Explicit exports avoid clashing with the framing layer's `fragmentMessage`.

export {
  QUANTA_STATE_COUNT,
  quantaState,
  stateToQuanta,
  encodeQuanta,
  decodeQuanta,
  encodeText,
  decodeText,
  xnor,
  resolveXnorFabric,
  collapse,
  quantaFingerprint,
  MESSAGE_SCHEMA,
  channelId,
  createMessage,
  readMessage,
  chainValid,
  fragmentMessage as fragmentQuanetMessage,
  reassembleMessage as reassembleQuanetMessage,
} from './quanet/index.js';
export type {
  Spin,
  Qubit,
  Bit,
  Quanta,
  XnorFabric,
  QnEnvelope,
  QnFragment,
} from './quanet/index.js';
