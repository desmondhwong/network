const maximum = 1_000_000;
let counts = new Uint32Array(2);

function prepare(n) {
  if (!Number.isInteger(n) || n < 0 || n > maximum)
    throw new RangeError('Choose a whole number between 0 and 1,000,000.');
  if (n < counts.length) return;
  const end = Math.min(maximum, Math.max(128, 2 ** Math.ceil(Math.log2(n))));
  const composite = new Uint8Array(end + 1);
  for (let p = 2; p * p <= end; p++) {
    if (composite[p]) continue;
    for (let j = p * p; j <= end; j += p) composite[j] = 1;
  }
  counts = new Uint32Array(end + 1);
  for (let j = 2; j <= end; j++) counts[j] = counts[j - 1] + (composite[j] ? 0 : 1);
}
export function primeCount(n) {
  prepare(n);
  return counts[n];
}
export function isPrime(n) {
  prepare(n);
  return n > 1 && counts[n] > counts[n - 1];
}
