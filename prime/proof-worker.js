// Bounded finite arithmetic for the proof instrument. The rounded logarithms are binary64.
export const SUM_LIMIT = 1000000;
export const TERM_LIMIT = 100000000000000;
export const Q = 18480;
const EULER = 0.5772156649015329;
const PAGE = 16;
let cachedLimit = 0;
let baseAt, powerAt;

function assertInt(value, low, high, label) {
  if (!Number.isSafeInteger(value) || value < low || value > high) throw new RangeError(label);
}

function sieve(limit) {
  if (cachedLimit >= limit) return;
  baseAt = new Uint32Array(limit + 1);
  powerAt = new Uint8Array(limit + 1);
  const composites = new Uint8Array(limit + 1);
  for (let p = 2; p <= limit; p++) {
    if (composites[p]) continue;
    for (let j = p * p; j <= limit; j += p) composites[j] = 1;
    for (let k = p, h = 1; k <= limit; k *= p, h++) {
      baseAt[k] = p;
      powerAt[k] = h;
    }
  }
  cachedLimit = limit;
}

// The pulse counter shares these lookup tables and treats them as read-only.
export function primePowerTable(limit) {
  assertInt(limit,1,SUM_LIMIT,'Prime-power tables cover 1 through 1,000,000.');
  sieve(limit);
  return {baseAt,powerAt};
}

function primePower(k) {
  if (k <= cachedLimit) return [baseAt[k], powerAt[k]];
  if (k === 1) return [0, 0];
  let p = 2;
  if (k % 2 !== 0) {
    p = 3;
    while (p * p <= k && k % p !== 0) p += 2;
    if (p * p > k) return [k, 1];
  }
  let h = 0, t = k;
  while (t % p === 0) { t /= p; h++; }
  return t === 1 ? [p, h] : [0, 0];
}

function modPower(base, exponent, mod) {
  let acc = 1;
  while (exponent) {
    if (exponent % 2) acc = (acc * base) % mod;
    base = (base * base) % mod;
    exponent = Math.floor(exponent / 2);
  }
  return acc;
}

export function validD(d) {
  assertInt(d, 9239, SUM_LIMIT, 'Choose a prime d ≤ 1,000,000 congruent to 9239 modulo 18480.');
  if (d % Q !== 9239 || primePower(d)[1] !== 1) throw new RangeError('d must be prime and congruent to 9239 modulo 18480.');
}

export const teachingCharacters = {
  gaussian: [0, 1, 0, -1],
  char3: [0, 1, -1],
  char5: [0, 1, -1, -1, 1],
  char8: [0, 1, 0, -1, 0, -1, 0, 1],
  charNeg8: [0, 1, 0, 1, 0, -1, 0, -1]
};

function character(k, d, model) {
  if (model !== 'short') return teachingCharacters[model][k % teachingCharacters[model].length];
  const residue = k % d;
  if (!residue) return 0;
  return modPower(residue, (d - 1) / 2, d) === 1 ? 1 : -1;
}

function term(k, y, d, model, p, h) {
  const isRamped = model === 'original';
  const isCounts = model === 'counts';
  const chi = isRamped || isCounts ? null : character(k, d, model);
  // Divide in two stages to avoid forming an inexact integer denominator.
  const smooth = (y - k) / k / y;
  let reason = '';
  if (k > y) reason = 'Above cutoff';
  else if (!p) reason = k === 1 ? 'Unit; Λ(1) = 0' : 'Several prime factors';
  else if (model === 'short' && k % Q !== 1) reason = 'Residue differs from 1';
  else if (chi === 1) reason = 'Character +1';
  else if (k === y && !isCounts) reason = 'Endpoint weight zero';
  const weight = isCounts ? 1 : isRamped ? (y-k)/k : (1-chi)*smooth;
  return { k, y, p, h, residue:k%Q, chi, smooth, contribution:reason ? 0 : Math.log(p)*weight, reason };
}

function checkModel(model) {
  if (!['original','counts','short',...Object.keys(teachingCharacters)].includes(model)) throw new TypeError('Unknown sum.');
}

export function inspectTerm({k, y, d=9239, model='short'}) {
  checkModel(model);
  assertInt(k,1,TERM_LIMIT,'Single ticks must be integers from 1 to 10¹⁴.');
  assertInt(y,1,TERM_LIMIT,'Single-term cutoffs must be integers from 1 to 10¹⁴.');
  if (model === 'short') validD(d);
  return term(k,y,d,model,...primePower(k));
}

function accumulator() {
  let sum = 0, carry = 0;
  return {
    add(x) { const corrected = x - carry, next = sum + corrected; carry = next - sum - corrected; sum = next; },
    get value() { return sum; }
  };
}

export function calculate({y, d=9239, model='short', filter='positive', page=0, allRows=false}) {
  checkModel(model);
  assertInt(y,1,SUM_LIMIT,'Full sums require an integer cutoff from 1 to 1,000,000.');
  assertInt(page,0,SUM_LIMIT,'Invalid page.');
  if (!['positive','excluded','all'].includes(filter)) throw new Error('Invalid row filter.');
  sieve(y);
  if (model === 'short') validD(d);
  let pi = 0, positive = 0, matches = 0;
  const theta = accumulator(), psi = accumulator(), sum = accumulator();
  const weightTotal = accumulator(), reciprocalTotal = accumulator();
  const rows = [], points = [], buckets = Math.min(220,y);
  let low = Infinity, high = -Infinity;
  for (let k=1; k<=y; k++) {
    const p = baseAt[k], h = powerAt[k];
    if (p) {
      const logp = Math.log(p);
      if (h===1) { pi++; theta.add(logp); }
      psi.add(logp);
      // Only prime powers can enter a Λ sum. Most fail the congruence before a symbol is needed.
      let row;
      if (model === 'short' && k%Q !== 1 && !(filter!=='positive' && (allRows || (matches>=page*PAGE && rows.length<PAGE)))) {
        row = { contribution:0, reason:'Residue differs from 1' };
      } else row = term(k,y,d,model,p,h);
      if (!row.reason) {
        positive++;
        sum.add(row.contribution);
        const weight = row.chi === null ? logp : logp * (1-row.chi);
        weightTotal.add(weight); reciprocalTotal.add(weight/k);
      }
      if (filter === 'all' || (filter==='positive' ? !row.reason : !!row.reason)) {
        if (allRows || (matches>=page*PAGE && rows.length<PAGE)) rows.push(row);
        matches++;
      }
    }
    const error=psi.value-k;
    low=Math.min(low,error); high=Math.max(high,error);
    if (Math.floor(k*buckets/y) > Math.floor((k-1)*buckets/y)) {
      const ramp = model==='original' ? k*reciprocalTotal.value-weightTotal.value-k*Math.log(k)+(1+EULER)*k : reciprocalTotal.value-weightTotal.value/k;
      points.push({x:k,pi,theta:theta.value,psi:psi.value,error,low,high,ramp});
      low=Infinity;high=-Infinity;
    }
  }
  return {y,d,model,pi,theta:theta.value,psi:psi.value,sum:sum.value,center:sum.value-y*Math.log(y)+(1+EULER)*y,
    positive, matches, rows, points, page, pages:Math.ceil(matches/PAGE), euler:EULER};
}

export function csvRows(rows,{edition,url,y,d,model}) {
  const unit=model==='counts'?'natural log of base prime':model==='original'?'natural log times dimensionless ramp':'natural log per tick';
  const all=[['source_edition','source_url','contribution_units','numeric_precision','sum','cutoff','auxiliary_d','tick','base_prime','power','residue_mod_18480','character','rounded_term','reason'],
    ...rows.map(t=>[edition,url,unit,'binary64',model,y,model==='short'?d:'',t.k,t.p,t.h,t.residue,t.chi??'',t.contribution,t.reason||'Admitted'])];
  return all.map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\n');
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = ({data}) => {
    try {
      let result;
      if(data.action==='term')result=inspectTerm(data);
      else if(data.action==='csv')result=csvRows(calculate({...data,allRows:true}).rows,data);
      else result=calculate(data);
      self.postMessage({id:data.id,result});
    }
    catch (error) { self.postMessage({id:data.id, error:error.message}); }
  };
}
