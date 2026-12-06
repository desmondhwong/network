import {testPrime} from './math.js';

// All even candidates exceed 2, except for the separately handled prime 2.
// A record contains both prime tracks and the checked neighborhood around them.
export function measureEndpoint(r, progress = () => {}) {
  if (!Number.isInteger(r) || r < 1 || r > 24) throw new RangeError('Use 1–24 decimal places.');
  const X = 10n ** BigInt(r);
  const ordinary = [];
  const gaussian = [];
  const rows = [];
  let width = 64;
  let tested = 0;
  for (let k = X - 1n; k >= 2n; k -= k === 3n ? 1n : 2n) {
    const offset = Number(X - k);
    const {prime, reason} = testPrime(k);
    if (prime) {
      if (ordinary.length < 2) ordinary.push(k.toString());
      if (k % 4n === 3n && gaussian.length < 2) gaussian.push(k.toString());
    }
    rows.push({k: k.toString(), offset, prime, reason});
    tested++;
    if (tested % 16 === 0) progress({tested, offset});
    if (offset >= width - 1) {
      if (ordinary.length === 2 && gaussian.length === 2) break;
      width *= 2;
    }
  }
  width = Math.min(width, Number(X));
  return {r, ordinary, gaussian, rows, width, tested};
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = ({data}) => {
    try {
      const result = measureEndpoint(data.r, info => self.postMessage({type:'progress', ...info}));
      self.postMessage({type:'complete', result});
    } catch (error) { self.postMessage({type:'error', message:error.message}); }
  };
}
