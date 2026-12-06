import {MAX_INTEGER,isPrime} from './math.js';
import {SUM_LIMIT,Q,inspectTerm,primePowerTable,validD} from './proof-worker.js';
import {sumModels} from './proof-data.js';
import {powerOfPrime} from './term-reading.js';
import {pulseAt} from './pulse-rules.js';

const q=BigInt(Q);
function integer(value,low=0n) {
  if(typeof value==='number' && !Number.isSafeInteger(value)) throw new RangeError('Enter exact integers as digits.');
  if(!/^\d{1,25}$/.test(String(value))) throw new RangeError('Enter whole numbers up to 10²⁴.');
  const n=BigInt(value);
  if(n<low||n>MAX_INTEGER) throw new RangeError('This value is outside the supported ruler.');
  return n;
}
function settings(model,d) {
  if(!Object.hasOwn(sumModels,model)) throw new RangeError('Choose a supported proof sum.');
  if(model==='short') {
    if(!/^\d+$/.test(String(d))) throw new RangeError('Choose a valid auxiliary prime.');
    validD(Number(d));
  }
}
function target(rule,count) {
  if(!['prime','power','proof'].includes(count)) throw new RangeError('Choose a counting rule.');
  if(!['integer','prime','power','contributor'].includes(rule)) throw new RangeError('Choose a step rule.');
  return rule==='contributor'?count:rule;
}

const stepNames={integer:'integer',prime:'prime',power:'prime power',proof:'contributing term'};
export function stepPulse({k,x,direction,rule='integer',count='prime',model='short',d=9239,budget}) {
  const start=integer(k), edge=integer(x,1n), type=target(rule,count);
  if(direction!==1 && direction!==-1) throw new RangeError('Choose the previous or next stop.');
  if(type==='proof') settings(model,d);
  const dir=BigInt(direction), low=type==='integer'?0n:2n;
  const high=type==='proof'?edge-1n:edge;
  let n=direction===1?start+1n:start-1n;
  if(direction===1 && n<low) n=low;
  if(direction===-1 && n>high) n=high;
  const short=type==='proof' && model==='short';
  if(short && n>=0n) n+=direction===1?(1n-n%q+q)%q:-(n%q-1n+q)%q;
  if(type==='prime' && n>2n && n%2n===0n) n+=dir;
  const max=budget===undefined?(short?256:512):Number(budget);
  if(!Number.isSafeInteger(max)||max<1||max>65536) throw new RangeError('Invalid search budget.');
  let scanned=0,last=null;
  while(n>=low && n<=high && scanned<max) {
    last=String(n); scanned++;
    let reading,match;
    if(type==='integer') match=true;
    if(type==='prime') match=isPrime(n);
    if(type==='power') match=Boolean(powerOfPrime(n));
    if(type==='proof') {
      reading=pulseAt({k:n,x:edge,count:'proof',model,d});
      match=reading.contributes;
    }
    if(match) {
      const {reasons}=reading??pulseAt({k:n,x:edge,count:type==='power'?'power':'prime',model,d});
      const message=type==='proof'?'Tick '+n+' contributes at this endpoint.':'Tick '+n+' is the '+(direction===1?'next ':'previous ')+stepNames[type]+'.';
      return {status:'found',k:String(n),scanned,last,reasons,message};
    }
    if(type==='prime') n=(direction===-1&&n===3n)?2n:n+dir*2n;
    else n+=dir*(short?q:1n);
  }
  const finished=n<low||n>high;
  return {status:finished?'exhausted':'unsearched',k:null,scanned,last,reasons:[],
    message:finished?'No '+(direction===1?'later ':'earlier ')+stepNames[type]+' on this ruler.':'Checked '+scanned+' candidates through '+last+'. The remaining range is unsearched.'};
}

export function firstBoundary({model='short',d=9239}) {
  const result=stepPulse({k:0,x:SUM_LIMIT,rule:'contributor',count:'proof',model,d,direction:1});
  if(result.status==='found') return {...result,message:'Move to tick and endpoint '+result.k+'. Increase the endpoint once to give this term positive width.'};
  return {...result,status:'unsearched',message:'No positive term through '+SUM_LIMIT.toLocaleString('en-US')+' steps. Larger endpoints have not been searched.'};
}

function accumulator() {
  return {value:0,carry:0,add(x){const y=x-this.carry, next=this.value+y; this.carry=(next-this.value)-y; this.value=next; return next;}};
}
const catalog={limit:0,primes:[],powers:[],psi:[0],sum:accumulator()};
const prefixTables=new Map();

// Grow the lookup in geometric blocks. A downward or nearby move reuses the
// same sorted coordinates and cumulative log weights in logarithmic time.
function extendCatalog(x) {
  if(catalog.limit>=x) return;
  const limit=Math.min(SUM_LIMIT,Math.max(64,2**Math.ceil(Math.log2(x))));
  const {baseAt,powerAt}=primePowerTable(limit);
  for(let k=Math.max(2,catalog.limit+1);k<=limit;k++) {
    if(!baseAt[k]) continue;
    if(powerAt[k]===1) catalog.primes.push(k);
    catalog.powers.push(k);
    catalog.psi.push(catalog.sum.add(Math.log(baseAt[k])));
  }
  catalog.limit=limit;
}

function prefixFor(model,d) {
  const key=model+(model==='short'?String(d):'');
  let table=prefixTables.get(key);
  if(!table) {
    if(prefixTables.size>=4) prefixTables.delete(prefixTables.keys().next().value);
    table={processed:0,ticks:[],logs:[0],reciprocals:[0],log:accumulator(),reciprocal:accumulator()};
    prefixTables.set(key,table);
  }
  // The endpoint k+1 is used only to test the arithmetic filter: a qualifying
  // prime power always receives a positive weight there.
  while(table.processed<catalog.powers.length) {
    const k=catalog.powers[table.processed++];
    if(model==='short' && k%Q!==1) continue;
    const term=inspectTerm({k,y:k+1,model,d:Number(d)});
    if(term.reason) continue;
    const weight=Math.log(term.p)*(model==='original'?1:1-term.chi);
    table.ticks.push(k);table.logs.push(table.log.add(weight));table.reciprocals.push(table.reciprocal.add(weight/k));
  }
  return table;
}

function through(sorted,x) {
  let start=0,end=sorted.length;
  while(start<end) {
    const middle=(start+end)>>>1;
    if(sorted[middle]<=x) start=middle+1;
    else end=middle;
  }
  return start;
}
const rounded=n=>Number(n.toPrecision(8)).toString();

export function pulseTotals({x,count='prime',model='short',d=9239}) {
  const edge=integer(x,1n);
  target('contributor',count);
  if(count==='proof') settings(model,d);
  if(edge>BigInt(SUM_LIMIT)) return {status:'unsearched',count:null,total:null,first:null,display:'Complete totals run through 1,000,000 steps.'};
  const X=Number(edge);
  extendCatalog(X);
  let first=null,n,total,display;
  if(count==='prime') {
    n=through(catalog.primes,X); total=n;
    if(n) first=String(catalog.primes[0]);
    display='π('+X+') = '+n.toLocaleString('en-US');
  } else if(count==='power') {
    n=through(catalog.powers,X); total=catalog.psi[n];
    if(n) first=String(catalog.powers[0]);
    display='ψ('+X+') '+(n?'≈ '+rounded(total):'= 0');
  } else {
    const table=prefixFor(model,d);
    n=through(table.ticks,X-1);
    if(n) first=String(table.ticks[0]);
    // Direct evaluation near the first few boundaries avoids cancellation
    // between almost equal prefix sums for a newly admitted term.
    if(n<=8) {
      const sum=accumulator();
      for(let i=0;i<n;i++) sum.add(inspectTerm({k:table.ticks[i],y:X,model,d:Number(d)}).contribution);
      total=sum.value;
    } else total=model==='original'?X*table.reciprocals[n]-table.logs[n]:table.reciprocals[n]-table.logs[n]/X;
    display='Sum '+(n?'≈ '+rounded(total):'= 0');
  }
  return {status:'complete',count:n,total,display,first};
}

if(typeof WorkerGlobalScope!=='undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage=({data})=>{
    try {
      let result;
      switch(data.action) {
        case 'step': result=stepPulse(data);break;
        case 'totals': result=pulseTotals(data);break;
        case 'boundary': result=firstBoundary(data);break;
        default: throw new RangeError('Unknown pulse operation.');
      }
      self.postMessage({id:data.id,result});
    } catch(error) {self.postMessage({id:data.id,error:error.message});}
  };
}
