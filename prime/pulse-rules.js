import {readTerm} from './term-reading.js';

// The exact selected term is shared by the ruler, the step controls and Inspect.
export function pulseAt({k,x,count='prime',model='short',d=9239}) {
  if (!['prime','power','proof'].includes(count)) throw new RangeError('Choose a counting rule.');
  let t;
  try { t=readTerm(k,undefined,d,x,model); }
  catch(error) {
    if(count==='proof') throw error;
    // A saved field may be invalid even though the integer and π/ψ are valid.
    const shape=readTerm(k,undefined,undefined,x,'original');
    t={...shape,model,d:null,symbol:null,status:'unavailable',coefficient:null,proofError:error.message};
  }
  const prime=t.power?.exponent===1;
  const reasons=[];
  if(prime) reasons.push('prime');
  if(t.power) reasons.push('prime power');
  if(t.status==='admitted') reasons.push(model==='short'||model==='original'?'positive proof term':'positive teaching term');
  const passesArithmetic=t.proofError?null:Boolean(t.power && (model!=='short'||t.residue===1n) && t.symbol!==1);
  let observation, weight='0';
  if(t.n>t.x) observation='This tick lies beyond the endpoint.';
  else if(count==='prime') {
    if(prime) { weight='1'; observation='This prime adds 1 to the count.'; }
    else observation=t.power?'A power of '+t.power.base+' adds 0 to the ordinary prime count.':'The ordinary prime count stays still at this tick.';
  } else if(count==='power') {
    if(t.power) {
      weight='log '+t.power.base;
      const identity=prime?String(t.n)+' is prime':t.n+' = '+t.power.base+'^'+t.power.exponent;
      observation=identity+'. This tick adds '+weight+'.';
    } else observation='This tick has no prime-power weight.';
  } else {
    switch(t.status) {
      case 'admitted':
        weight=(t.coefficient==='1'?'':t.coefficient+' × ')+'log '+t.power.base;
        observation='This tick contributes '+weight+'.';
        break;
      case 'origin': observation='The sum starts at tick 1.'; break;
      case 'unit': observation='1 has no prime base, so its weight is zero.'; break;
      case 'mixed': observation='This tick has several distinct prime factors. Its weight is zero.'; break;
      case 'residue': observation='Division by 18,480 leaves '+t.residue+'. Only remainder 1 passes.'; break;
      case 'character': observation='The character is +1, so the field multiplier is zero.'; break;
      case 'endpoint':
        observation=passesArithmetic?'This tick passes the arithmetic tests. Its area is zero at the endpoint.':'The remaining width is zero at the endpoint.';
        break;
    }
  }
  return {term:t,weight,contributes:weight!=='0',passesArithmetic,reasons,observation};
}

const cached=new Map();
let totalsWorker, serial=0;
const totalsJobs=new Map();

function cancelError() {
  return new DOMException('Search cancelled.','AbortError');
}

function getTotalsWorker() {
  if(totalsWorker) return totalsWorker;
  const worker=new Worker(new URL('./pulse-search-worker.js',import.meta.url),{type:'module'});
  worker.onmessage=({data})=>totalsJobs.get(data.id)?.(data);
  worker.onerror=()=>{
    const handlers=[...totalsJobs.values()];
    worker.terminate(); totalsWorker=null;
    for(const finish of handlers) finish({error:'The local totals worker could not run.'});
  };
  totalsWorker=worker;
  return worker;
}

// Searches have independent workers so abort stops a scan immediately. Totals
// retain their prime-power prefix index in one worker across scrubs and cutoffs.
export function pulseJob(request,{signal}={}) {
  if(signal?.aborted) return Promise.reject(cancelError());
  const shared=request.action==='totals';
  const key=shared?JSON.stringify([String(request.x),request.count??'prime',request.model??'short',String(request.d??9239)]):null;
  if(key && cached.has(key)) return Promise.resolve(cached.get(key));
  return new Promise((resolve,reject)=>{
    const worker=shared?getTotalsWorker():new Worker(new URL('./pulse-search-worker.js',import.meta.url),{type:'module'});
    const id=++serial;
    function cleanup() {
      if(shared) totalsJobs.delete(id); else worker.terminate();
      signal?.removeEventListener('abort',abort);
    }
    function abort() { cleanup(); reject(cancelError()); }
    function finish(data) {
      cleanup();
      if(data.error) { reject(new Error(data.error)); return; }
      if(key) {
        if(cached.size>=64) cached.delete(cached.keys().next().value);
        cached.set(key,data.result);
      }
      resolve(data.result);
    }
    if(shared) totalsJobs.set(id,finish);
    else {
      worker.onmessage=({data})=>finish(data);
      worker.onerror=()=>finish({error:'The local search worker could not run.'});
    }
    signal?.addEventListener('abort',abort,{once:true});
    try { worker.postMessage({...request,id}); }
    catch(error) { cleanup(); reject(error); }
  });
}
