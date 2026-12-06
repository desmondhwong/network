// Sorenson and Webster, theorem 1.1: the first composite passing all thirteen
// bases exceeds 3.3 × 10^24. This kernel's published maximum is 10^24.
export const MAX_INTEGER = 10n ** 24n;
const BASES = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n, 41n];

export function modPow(base, power, modulus) {
  let result = 1n;
  let factor = base % modulus;
  for (let n = power; n > 0n; n >>= 1n) {
    if (n & 1n) result = result * factor % modulus;
    factor = factor * factor % modulus;
  }
  return result;
}

export function testPrime(value) {
  const n = BigInt(value);
  if (n > MAX_INTEGER) throw new RangeError('Primality is supported through 10²⁴.');
  if (n < 2n) return {prime: false, reason: 'Below 2'};
  for (const base of BASES) {
    if (n === base) return {prime: true, reason: 'Small prime'};
    if (n % base === 0n) return {prime: false, reason: 'Divisible by ' + base};
  }
  let odd = n - 1n;
  let twos = 0;
  while (odd % 2n === 0n) { odd >>= 1n; twos++; }
  for (const base of BASES) {
    let residue = modPow(base, odd, n);
    if (residue === 1n || residue === n - 1n) continue;
    let passed = false;
    for (let i = 1; i < twos; i++) {
      residue = residue * residue % n;
      if (residue === n - 1n) { passed = true; break; }
    }
    if (!passed) return {prime: false, reason: 'Composite witness, base ' + base};
  }
  return {prime: true, reason: 'Prime in verified thirteen-base range'};
}

export function isPrime(value) { return testPrime(value).prime; }

export function previousPrime(value) {
  const n = BigInt(value);
  if (n > MAX_INTEGER + 1n) throw new RangeError('Input exceeds the supported prime search range.');
  if (n <= 2n) return null;
  let candidate = n - 1n;
  if (candidate % 2n === 0n) candidate--;
  for (; candidate >= 3n; candidate -= 2n) if (isPrime(candidate)) return candidate;
  return 2n;
}

export function nextPrime(value) {
  const n = BigInt(value);
  if (n < 2n) return 2n;
  let candidate = n + 1n;
  if (candidate % 2n === 0n) candidate++;
  for (; candidate <= MAX_INTEGER; candidate += 2n) if (isPrime(candidate)) return candidate;
  return null;
}
