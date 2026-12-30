/** In-place radix-2 FFT. The length must be a power of two. */
export function fourier(real: Float64Array, imaginary: Float64Array): void {
  const at = (list: Float64Array, index: number): number => list[index] ?? 0;
  const size = real.length;
  for (let i = 1, j = 0; i < size; i += 1) {
    let bit = size >> 1;
    for (; j & bit; bit >>= 1) {
      j ^= bit;
    }
    j ^= bit;
    if (i < j) {
      [real[i], real[j]] = [at(real, j), at(real, i)];
      [imaginary[i], imaginary[j]] = [at(imaginary, j), at(imaginary, i)];
    }
  }
  for (let span = 2; span <= size; span <<= 1) {
    const step = (-2 * Math.PI) / span;
    for (let k = 0; k < span / 2; k += 1) {
      const cosine = Math.cos(step * k);
      const sine = Math.sin(step * k);
      for (let even = k; even < size; even += span) {
        const odd = even + span / 2;
        const re = at(real, odd) * cosine - at(imaginary, odd) * sine;
        const im = at(real, odd) * sine + at(imaginary, odd) * cosine;
        real[odd] = at(real, even) - re;
        imaginary[odd] = at(imaginary, even) - im;
        real[even] = at(real, even) + re;
        imaginary[even] = at(imaginary, even) + im;
      }
    }
  }
}
