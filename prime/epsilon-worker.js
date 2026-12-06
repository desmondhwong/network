import {MAX_INTEGER, testPrime} from './math.js';

// All even candidates exceed 2, except for the separately handled prime 2.
// A record contains both prime tracks and the checked neighborhood around them.
export function measureEndpoint(r, progress = () => {}) {
  if (!Number.isInteger(r) || r < 1 || r > 24) throw new RangeError('Use 1–24 decimal places.');
  return {r, ...measureGridEndpoint(10n ** BigInt(r), progress)};
}

export function measureGridEndpoint(cutoff, progress = () => {}) {
  const X = BigInt(cutoff);
  if (X < 1n || X > MAX_INTEGER) throw new RangeError('Choose a grid size between 1 and 10²⁴.');
  const ordinary = [];
  const gaussian = [];
  const rows = [];
  let width = 64;
  let tested = 0;
  let first = X - 1n;
  if (first > 2n && first % 2n === 0n) first--;
  for (let k = first; k >= 2n; k -= k === 3n ? 1n : 2n) {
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
  return {cutoff:X.toString(), ordinary, gaussian, rows, width, tested};
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = ({data}) => {
    try {
      const progress = info => self.postMessage({type:'progress', ...info});
      const result = data.cutoff===undefined ? measureEndpoint(data.r,progress) : measureGridEndpoint(data.cutoff,progress);
      self.postMessage({type:'complete', result});
    } catch (error) { self.postMessage({type:'error', message:error.message}); }
  };
}
