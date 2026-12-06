import numpy as np
import hashlib
import struct
from typing import Tuple, List

class DualCoordinateQuantumSigner:
    """
    Quantum-Inspired 256-Bit Application Signing and Cryptographic Hash Function
    Based on the Dual-Coordinate Overlap Framework & Higher-Dimensional N-Body Mechanics.
    """
    def __init__(self, num_bodies: int = 8, active_dims: int = 4, num_zeros: int = 16):
        self.num_bodies = num_bodies
        self.active_dims = active_dims
        
        # Non-trivial imaginary parts of first 16 Riemann Zeros (gamma_n)
        self.gamma = np.array([
            14.1347251417346937, 21.0220396387715550, 25.0108575801456887, 30.4248761258595132,
            32.9350615877391897, 37.5861781588256713, 40.9187190121474952, 43.3270732809149995,
            48.0051508811671597, 49.7738324776723022, 52.9703214777144606, 56.1122850192308058,
            59.3470440026023531, 60.8317785246098098, 65.1125440480816067, 67.0798105294941737
        ][:num_zeros])
        
        self.kottman_constant = np.sqrt(2.0)
        self.r_infinity = 1.0 / (1.0 + np.sqrt(2.0)) # Critical sphere-packing limit (~0.41421356)

    def derive_wave_parameters(self, passkey: bytes) -> Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
        """
        Derives physical wave parameters (frequencies, amplitudes, phases, colors) from passkey.
        """
        seed = hashlib.sha256(passkey).digest()
        
        # Derive frequency vector (f_j) [1.0 to 100.0 Hz]
        f_raw = np.frombuffer(hashlib.sha256(seed + b":freq").digest()[:self.num_bodies * 4], dtype=np.uint32)
        freqs = 1.0 + (f_raw / (2**32 - 1)) * 99.0
        
        # Derive amplitude vector (A_j) [0.1 to 2.0]
        a_raw = np.frombuffer(hashlib.sha256(seed + b":amp").digest()[:self.num_bodies * 4], dtype=np.uint32)
        amps = 0.1 + (a_raw / (2**32 - 1)) * 1.9
        
        # Derive phase channels (phi_j) [0 to 2pi]
        p_raw = np.frombuffer(hashlib.sha256(seed + b":phase").digest()[:self.num_bodies * 4], dtype=np.uint32)
        phases = (p_raw / (2**32 - 1)) * 2.0 * np.pi
        
        # Derive color vectors (RGB) scaled over [0, 1]
        c_raw = hashlib.sha256(seed + b":color").digest()
        colors = np.array([
            [c_raw[(i * 3) % 32] / 255.0, c_raw[(i * 3 + 1) % 32] / 255.0, c_raw[(i * 3 + 2) % 32] / 255.0]
            for i in range(self.num_bodies)
        ])
        
        return freqs, amps, phases, colors

    def map_to_hilbert_state(self, X: np.ndarray) -> np.ndarray:
        """
        Maps a 4D spacetime coordinate X into active complex Hilbert space components c_n(X).
        c_n(X) = (1 / sqrt(2^(n+1))) * exp(i * pi * X^n / gamma_n)
        """
        c = np.zeros(self.active_dims, dtype=np.complex128)
        for n in range(self.active_dims):
            norm_factor = 1.0 / np.sqrt(2**(n + 1))
            c[n] = norm_factor * np.exp(1j * np.pi * X[n] / self.gamma[n])
        return c

    def apply_unitary_phase_translation(self, state: np.ndarray, delta_X: np.ndarray) -> np.ndarray:
        """
        Applies Unitary Translation Operator: U_hat(delta_X) |e_n> = exp(i * pi * delta_X^n / gamma_n) |e_n>
        """
        translated_state = np.zeros_like(state)
        for n in range(self.active_dims):
            u_operator = np.exp(1j * np.pi * delta_X[n] / self.gamma[n])
            translated_state[n] = state[n] * u_operator
        return translated_state

    def compute_riemann_filter(self, a_width: float) -> float:
        """
        Evaluates the Riemann Filter operator: F(a) = prod_{n=1}^{N} cos^2(pi * a / gamma_n)
        """
        cos_terms = np.cos(np.pi * a_width / self.gamma) ** 2
        return float(np.prod(cos_terms))

    def overlap_tunneling_formula(self, E: float, V0: float, a_width: float, m: float = 1.0, hbar: float = 1.0) -> float:
        """
        Computes transmission probability: T(E) = [1 + (V0^2 / (4E(V0-E))) * sinh^2(kappa * a * F(a))]^-1
        """
        if E >= V0 or E <= 0:
            return 1.0 if E >= V0 else 0.0
        
        kappa = np.sqrt(2.0 * m * (V0 - E)) / hbar
        F_a = self.compute_riemann_filter(a_width)
        
        mismatch = (V0**2) / (4.0 * E * (V0 - E))
        sinh_arg = np.clip(kappa * a_width * F_a, -50.0, 50.0) # Numerical safety clamp
        denom = 1.0 + mismatch * (np.sinh(sinh_arg)**2)
        return 1.0 / denom

    def compute_roesch_exclusion_force(self, positions: np.ndarray, beta: float = 1.0, m: float = 1.0, hbar: float = 1.0) -> np.ndarray:
        """
        Evaluates pairwise Roesch Exclusion Force via thermal propagator matrix M_ab.
        F_{b -> a} = [2m / (beta * hbar)^2] * (x_b - x_a) * [M^-1]_{ab} * M_{ab}
        """
        N = len(positions)
        forces = np.zeros_like(positions)
        
        # Build thermal propagator matrix M using 3D spatial distances
        M = np.zeros((N, N))
        for i in range(N):
            for j in range(N):
                dist_sq = np.sum((positions[i, :3] - positions[j, :3])**2)
                M[i, j] = np.exp(- (m / (2.0 * beta * hbar**2)) * dist_sq)
        
        # Regularized pseudoinverse for numerical stability
        M_inv = np.linalg.pinv(M + 1e-12 * np.eye(N))
        coef = 2.0 * m / ((beta * hbar)**2)
        
        for a in range(N):
            for b in range(N):
                if a != b:
                    vec_ba = positions[b, :3] - positions[a, :3]
                    force_mag = coef * M_inv[a, b] * M[a, b]
                    forces[a, :3] += force_mag * vec_ba
                    
        return forces

    def sign_application(self, app_binary: bytes, passkey: bytes) -> str:
        """
        Transforms application payload and passkey into a 256-bit (64 hex character) post-quantum hash.
        """
        freqs, amps, phases, colors = self.derive_wave_parameters(passkey)
        
        # Initialize N-body positions in 4D spacetime
        positions = np.zeros((self.num_bodies, 4))
        for j in range(self.num_bodies):
            positions[j, 0] = np.cos(phases[j]) * amps[j]
            positions[j, 1] = np.sin(phases[j]) * amps[j]
            positions[j, 2] = colors[j, 0] * self.r_infinity
            positions[j, 3] = freqs[j] / 100.0

        # Partition binary payload into 64-byte blocks
        block_size = 64
        num_blocks = (len(app_binary) + block_size - 1) // block_size
        if len(app_binary) == 0:
            blocks = [b"\x00" * block_size]
        else:
            blocks = [app_binary[i * block_size : (i + 1) * block_size].ljust(block_size, b'\x00') for i in range(num_blocks)]

        # Global accumulator in Hilbert Space
        hilbert_accumulator = np.zeros(self.active_dims, dtype=np.complex128)

        for block in blocks:
            # Map block slice to 4D translation vector delta_X
            b_vals = np.frombuffer(block, dtype=np.uint8)
            chunk_sums = [np.sum(b_vals[i * 16 : (i + 1) * 16]) for i in range(4)]
            delta_X = np.array([chunk_sums[i] / (255.0 * 16.0) for i in range(4)])
            
            # 1. Apply Hilbert Phase Translation across all bodies
            for j in range(self.num_bodies):
                h_state = self.map_to_hilbert_state(positions[j])
                translated_h = self.apply_unitary_phase_translation(h_state, delta_X)
                hilbert_accumulator += translated_h * amps[j]
                
                # Reconstitute spatial positions from phase angles
                for n in range(self.active_dims):
                    phase_angle = np.angle(translated_h[n]) % (2.0 * np.pi)
                    positions[j, n] = (phase_angle * self.gamma[n]) / np.pi

            # 2. Update positions using Roesch Exclusion Force
            excl_forces = self.compute_roesch_exclusion_force(positions)
            positions += 0.01 * excl_forces

            # 3. Calculate and apply Overlap Tunneling Filter
            E_eff = float(np.mean(amps))
            V0_eff = E_eff + 0.5
            a_effective = float(np.linalg.norm(delta_X)) + 0.1
            T_eff = self.overlap_tunneling_formula(E_eff, V0_eff, a_effective)
            
            hilbert_accumulator *= T_eff

        # Final Digest Assembly: Flatten states into deterministic condensation buffer
        digest_bytes = bytearray()
        for c in hilbert_accumulator:
            digest_bytes.extend(struct.pack('>d', c.real))
            digest_bytes.extend(struct.pack('>d', c.imag))
            
        for p in positions.flatten():
            digest_bytes.extend(struct.pack('>d', p))

        # Output final 256-bit signature digest (64 hex characters)
        return hashlib.sha256(digest_bytes).hexdigest()

if __name__ == "__main__":
    signer = DualCoordinateQuantumSigner()
    
    # Prompt you to type in a string
    user_input = input("Enter a string to hash: ")
    
    # Convert the typed string into bytes
    payload = user_input.encode('utf-8')
    
    # Use a default passkey (you can also change this to use input() if desired)
    passkey = b"SecureQuantumPasskey_2026_Alpha"

    # Generate and print only the resulting hash
    signature = signer.sign_application(payload, passkey)
    print(f"Hash output: {signature}")

    