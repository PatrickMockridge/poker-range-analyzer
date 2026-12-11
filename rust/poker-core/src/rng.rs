//! Bit-exact port of the TypeScript sfc32/splitmix32 generator.
//! The seeded stream is part of the engine's contract: the TypeScript engine is
//! the oracle, and identical seeds must reproduce identical sample sequences.

#[derive(Clone, Debug)]
pub struct Rng {
    a: u32,
    b: u32,
    c: u32,
    d: u32,
}

#[inline]
fn splitmix(x: &mut u32) -> u32 {
    *x = x.wrapping_add(0x9e37_79b9);
    let mut z = *x;
    z = (z ^ (z >> 16)).wrapping_mul(0x21f0_aaad);
    z = (z ^ (z >> 15)).wrapping_mul(0x735a_2d97);
    z ^ (z >> 15)
}

impl Rng {
    pub fn new(seed: u32) -> Self {
        let mut x = seed;
        Rng {
            a: splitmix(&mut x),
            b: splitmix(&mut x),
            c: splitmix(&mut x),
            d: splitmix(&mut x),
        }
    }

    /// Uniform float in [0, 1), identical to `Rng.next()` in TypeScript.
    #[inline]
    pub fn next(&mut self) -> f64 {
        let t = self.a.wrapping_add(self.b).wrapping_add(self.d);
        self.d = self.d.wrapping_add(1);
        self.a = self.b ^ (self.b >> 9);
        self.b = self.c.wrapping_add(self.c << 3);
        self.c = self.c.rotate_left(21).wrapping_add(t);
        (t as f64) / 4_294_967_296.0
    }

    /// Uniform integer in [0, n), identical to `Rng.nextInt(n)`.
    #[inline]
    pub fn next_int(&mut self, n: u32) -> u32 {
        (self.next() * n as f64).floor() as u32
    }
}

/// The exact splitmix32 mixing step used to derive a fresh seed.
pub fn mix_seed(seed: u32) -> u32 {
    let mut x = seed;
    splitmix(&mut x)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn deterministic_stream() {
        let mut rng = Rng::new(42);
        let first: Vec<f64> = (0..5).map(|_| rng.next()).collect();
        let mut again = Rng::new(42);
        for value in first {
            assert_eq!(value, again.next());
        }
    }

    #[test]
    fn next_int_bounds() {
        let mut rng = Rng::new(7);
        for n in [1u32, 2, 5, 52, 1326] {
            for _ in 0..1000 {
                assert!(rng.next_int(n) < n);
            }
        }
    }
}
