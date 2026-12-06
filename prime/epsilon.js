import {isPrime, previousPrime, nextPrime} from './math.js';
import {SUM_LIMIT, TERM_LIMIT} from './proof-worker.js';

const OFFSETS = [3,3,3,27,9,17,9,11,63,33,23,11,29,27,11,63,3,11,39,11,101,27,23,257,123];
const results = new Map();
const bands = new Map();
const normal = 'ordinary';
const gaussian = 'gaussian';
const trackName = value => value === gaussian ? 'Odd-lobe primes' : 'Ordinary primes';
const power = r => 10n ** BigInt(r);
const safeR = raw => Number.isInteger(Number(raw)) && Number(raw) >= 1 && Number(raw) <= 24;
const number = n => BigInt(n).toLocaleString('en-US');
const tick = v => typeof v === 'string' && /^\d{1,25}$/.test(v) ? BigInt(v) : null;
const ratio = (n,d) => Number(n)/Number(d);
const decimal = (n,r) => {
  const s = n.toString().padStart(r + 1, '0');
  return r ? s.slice(0,-r) + '.' + s.slice(-r) : s;
};
const gcd = (a,b) => { while (b) [a,b] = [b,a%b]; return a; };
const reduced = (a,b) => { const g = gcd(a,b); return b === g ? String(a/g) : (a/g) + '/' + (b/g); };
const ceilDiv = (a,b) => (a+b-1n)/b;
function sqrtFloor(n) {
  if (n < 2n) return n;
  let x = 1n << BigInt(Math.ceil(n.toString(2).length/2));
  for (;;) {
    const next = (x+n/x)/2n;
    if (next >= x) return x;
    x = next;
  }
}

// Upper bounds for ln(u) and sqrt(u) make the left band edge round outward.
// u is in millionths of one integer tick. Range-reduce around an exact power
// of two, then bound ln(z) by the atanh series for (z-1)/(z+1) ≤ 1/3.
export function theoremBand(r) {
  if (bands.has(r)) return bands.get(r);
  const X = power(r), S = 1000000n, L = 10n**24n;
  const maximum = X*S;
  function below(t) {
    const e = BigInt((t/S).toString(2).length-1);
    const unit = (1n<<e)*S;
    const a = ceilDiv((t-unit)*L,t+unit);
    const square = ceilDiv(a*a,L);
    let aPower = a, series = 0n;
    for (let i=0n;i<32n;i++) {
      series += ceilDiv(aPower,2n*i+1n);
      aPower = ceilDiv(aPower*square,L);
    }
    const logUpper = e*693147180559945309417233n + 2n*series + 1n;
    const root = sqrtFloor(t*S) + 1n;
    return 25n*L*(maximum-t) >= 22n*root*logUpper;
  }
  let lo = 4n*S, hi = maximum;
  while (hi-lo>1n) { const mid=(lo+hi)/2n; if (below(mid)) lo=mid; else hi=mid; }
  const value = {left:decimal(lo,r+6),fraction:ratio(lo,maximum)};
  bands.set(r,value);
  return value;
}

let running = null;
let listener = null;
let statusText = '';
function stopJob() {
  if (running) running.worker.terminate();
  running = null;
}
function launch(r, onComplete) {
  stopJob();
  const worker = new Worker(new URL('./epsilon-worker.js',import.meta.url), {type:'module'});
  const job = {r,worker,progress:'Checking descending candidates…'};
  running = job;
  statusText = '';
  worker.onmessage = ({data}) => {
    if (running !== job) return;
    if (data.type === 'progress') {
      job.progress = data.tested + ' candidates checked · ' + data.offset + ' ticks below the membrane';
      listener?.('progress');
    } else if (data.type === 'complete') {
      results.set(r,data.result);
      stopJob();
      statusText = '';
      onComplete(r);
      listener?.('complete');
    } else {
      stopJob(); statusText = 'Calculation failed. ' + data.message; listener?.('complete');
    }
  };
  worker.onerror = () => {
    if (running !== job) return;
    stopJob(); statusText = 'The calculation worker could not run. Retry after opening the served application.'; listener?.('complete');
  };
  worker.postMessage({r});
  listener?.('start');
}
const initialRows = Array.from({length:65},(_,i)=>i).filter(i=>isPrime(BigInt(i))).map(k=>({k:String(k),prime:true}));
function validPath(data,r) {
  if (!Array.isArray(data?.path) || Number(data.radixPlaces) !== r) return [];
  const X=power(r);
  return data.path.slice(0,32).filter(v=>tick(v)!==null && BigInt(v)<X && isPrime(BigInt(v)));
}
function combined(path,r) {
  const X=power(r);
  return decimal(path.reduce((n,p)=>n*X+BigInt(p),0n),path.length*r);
}
const label = (x,y,text,anchor='start',cls='') => '<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" class="'+cls+'">'+text+'</text>';
const line = (x,y,x2,y2,cls) => '<line x1="'+x+'" y1="'+y+'" x2="'+x2+'" y2="'+y2+'" class="'+cls+'"/>';
const circle = (x,y,rad,cls) => '<circle cx="'+x+'" cy="'+y+'" r="'+rad+'" class="'+cls+'"/>';
const buttons = (rows,sel) => rows.map(row=>'<button type="button" data-ep-select="'+row.k+'" class="ep-pick'+(row.k===sel?' active':'')+'">'+row.k+'</button>').join('');
const panel = (name,body,open=false) => '<details class="ep-disclosure" data-section="'+name+'" '+(open?'open':'')+'><summary>'+name+'</summary><div class="ep-detail">'+body+'</div></details>';

function rail(r,result,track,view,selected,band,rectangle,reciprocal) {
  const X = power(r);
  const end = view === 'end' && result;
  const width = end ? result.width : Number(X<64n?X:64n);
  const first = end ? X-BigInt(width) : 0n;
  const last = first + BigInt(width);
  const rows = end ? result.rows : initialRows.filter(row=>BigInt(row.k)<=last && BigInt(row.k)<X);
  const peaks = rows.filter(row=>row.prime);
  const visible = peaks.filter(row=>track===normal || BigInt(row.k)%4n===3n).sort((a,b)=>a.k.length-b.k.length || a.k.localeCompare(b.k));
  const left=50, right=850, w=right-left, top=84, bottom=205;
  const xOf = n => left + w*Number(n-first)/width;
  const full = n => left + w*ratio(n,X);
  let fig = '<svg class="ep-rail" viewBox="0 0 900 265" role="img" aria-label="Prime membrane, full interval and magnified tick window">';
  fig += label(left,25,'Unit interval')+label(right,25,'X = 10^'+r,'end','ep-code');
  if (band) fig += '<rect x="'+(left+w*band.fraction)+'" y="50" width="'+(w*(1-band.fraction))+'" height="35" class="ep-band-fill"/>';
  for (let i=0;i<=10;i++) {
    const x=left+i*w/10;
    fig+=line(x,top-4,x,top+5,'ep-gridline');
    if(i%5===0) fig+=label(x,top+23,i===0?'0':i===10?'1':'0.5','middle','ep-code');
  }
  fig+=line(left,top,right,top,'ep-axis');
  if (selected !== null && selected >=0n && selected<X) {
    const x = full(selected);
    if(rectangle && selected>0n) fig+='<rect x="'+x+'" y="54" width="'+(right-x)+'" height="30" class="ep-rect"/>'+label((x+right)/2,47,'1/k height · scaled','middle','ep-code ep-opt-label');
    fig+=line(x,top-17,x,top,'ep-selected')+circle(x,top,3.2,'ep-selected-dot');
  }
  if(result) {
    const p=BigInt(result[track][0]);
    fig+=line(full(p),top-27,full(p),top,'ep-pulse');
  }
  fig+=label(left,149,end?'Endpoint window':'Origin window')+label(right,149,width+' ticks','end','ep-code');
  fig+=line(left,bottom,right,bottom,'ep-axis');
  const step = Math.max(1,Math.ceil(width/80));
  for(let i=0;i<=width;i+=step)fig+=line(left+w*i/width,bottom,left+w*i/width,bottom+4,'ep-gridline');
  for(const row of visible){
    const k=BigInt(row.k);
    if(track===gaussian && k%4n!==3n || k<first || k>last)continue;
    const x=xOf(k), focused=k===selected;
    const height=reciprocal ? 38*ratio(BigInt(visible[0].k),k) : 30;
    fig+='<g class="ep-mark" data-ep-select="'+k+'"><title>'+k+' · '+decimal(k,r)+'</title><rect x="'+(x-4)+'" y="'+(bottom-38)+'" width="8" height="43" fill="transparent"/>'+line(x,bottom-height,x,bottom,focused?'ep-selected':'ep-pulse')+circle(x,bottom-height,focused?4:2.4,focused?'ep-selected-dot':'ep-pulse-dot')+'</g>';
  }
  if(selected!==null && selected>=first && selected<=last && !peaks.some(row=>row.k===String(selected) && (track===normal || selected%4n===3n))) {
    fig+=line(xOf(selected),bottom-14,xOf(selected),bottom+4,'ep-selected');
  }
  fig+=label(left,bottom+28,end?'X − '+width:'0','start','ep-code')+label(right,bottom+28,end?'X':last,'end','ep-code')+'</svg>';
  return {fig,peaks:visible};
}

function gapTable(r,result,track) {
  const X=power(r);
  let intervals = track===gaussian ? [[0n,3n],[3n,7n],[7n,11n],[11n,19n]] : [[0n,2n],[2n,3n],[3n,5n],[7n,11n]];
  intervals=intervals.filter(([,b])=>b<X);
  if(result) {
    const [p,q]=result[track].map(BigInt);
    if(q) intervals.push([q,p]);
    intervals.push([p,X]);
  }
  return '<table><thead><tr><th>From → to</th><th>Ticks</th><th>Length</th></tr></thead><tbody>'+intervals.map(([a,b])=>'<tr><td>'+number(a)+' → '+number(b)+'</td><td>'+(b-a)+'</td><td>'+decimal(b-a,r)+'</td></tr>').join('')+'</tbody></table><p>'+(track===normal?'The first pulse is two ticks from 0. The final gap is odd and at least three ticks: X − 1 is divisible by 9, and X − 2 is even and greater than 2.':'Odd-lobe primes satisfy p ≡ 3 (mod 4). At ten ticks the first and last boundary gaps are both three ticks.')+'</p>';
}

function comparison(a,b) {
  const R=Math.max(a,b), deltaA=BigInt(OFFSETS[a-1])*power(R-a), deltaB=BigInt(OFFSETS[b-1])*power(R-b);
  const change=deltaB-deltaA;
  const opts = s=>OFFSETS.map((_,i)=>'<option value="'+(i+1)+'"'+(s===i+1?' selected':'')+'>'+(i+1)+'</option>').join('');
  return '<div class="ep-pair"><label>From <select aria-label="Compare from decimal places" data-ep-opt="compareA">'+opts(a)+'</select></label><label>To <select aria-label="Compare to decimal places" data-ep-opt="compareB">'+opts(b)+'</select></label></div>'+
    '<p>At 10<sup>−'+R+'</sup> precision, the two tails span <b>'+deltaA+'</b> and <b>'+deltaB+'</b> ticks. '+(change===0n?'The normalized distances are equal.':'The second endpoint is <b>'+(change<0n?-change:change)+' ticks '+(change<0n?'closer to':'farther from')+' 1</b>.')+'</p>'+
    '<div class="ep-table-scroll"><table><thead><tr><th>Places</th><th>Last prime</th><th>Tail ticks</th><th>Normalized tail</th></tr></thead><tbody>'+OFFSETS.map((v,i)=>{ const r=i+1; return '<tr'+(r===a||r===b?' class="ep-highlight"':'')+'><td>'+r+'</td><td>'+String(power(r)-BigInt(v))+'</td><td>'+v+'</td><td>'+decimal(BigInt(v),r)+'</td></tr>'; }).join('')+'</tbody></table></div><p>Comparison rows use published <a href="https://oeis.org/A033874" target="_blank" rel="noreferrer">OEIS A033874</a>. Row 25 is reference data beyond this calculator’s verified range.</p><button class="btn" data-ep="series-csv">Export series CSV</button>';
}

const metric = (name,value) => '<div class="ep-reading"><span>'+name+'</span><strong>'+value+'</strong></div>';
const action = (cmd,name,attrs='') => '<button type="button" data-ep="'+cmd+'" '+attrs+'>'+name+'</button>';
function resultMetrics(result,track) {
  if(!result) return '<p class="ep-muted">Compute to find the final two pulses and their gaps.</p>';
  const {r}=result,X=power(r),[p,q]=result[track].map(BigInt);
  return '<div class="ep-readings">'+metric('Last prime',action('pick-last',number(p),'class="ep-value"'))+
    metric('Preceding prime',q?action('pick-prev',number(q),'class="ep-value"'):'—')+
    metric('Last pulse',decimal(p,r))+metric('Gap to 1',(X-p)+' ticks · '+decimal(X-p,r))+
    metric('Preceding gap',q?(p-q)+' ticks · '+decimal(p-q,r):'—')+'</div>';
}
function selectedDetails(k,r) {
  if(k===null) return '<p>Enter an integer tick to inspect it.</p>';
  const X=power(r);
  if(k>=X) return '<p>The selected integer lies beyond this grid. Increase the resolution to include it.</p>';
  const prime=isPrime(k);
  return '<div class="ep-readings">'+metric('Address',decimal(k,r))+metric('Classification',k<2n?(k===0n?'Zero':'Unit'):prime?(k===2n?'Prime · paired cell':k%4n===3n?'Prime · odd lobes':'Prime · even lobes'):'Composite')+
    metric('Leading fractional zeros',k===0n?r:r-k.toString().length)+
    (k>0n?metric('Reciprocal amplitude','1/'+k)+metric('Smoothing factor',reduced(X-k,k*X)):'')+'</div>';
}
function candidateTable(result,track,sel) {
  if(!result)return '<p>Compute to inspect the tested candidates and their primality witnesses.</p>';
  return '<p>Descending odd candidates and the prime 2 when reached. Every even integer above 2 is composite.</p><div class="ep-table-scroll"><table><thead><tr><th>Tick</th><th>From 1</th><th>Decision</th></tr></thead><tbody>'+
    result.rows.map(row=>'<tr><td>'+buttons([row],sel)+'</td><td>'+row.offset+'</td><td>'+(row.prime && track===gaussian && BigInt(row.k)%4n!==3n?'Excluded · residue '+(BigInt(row.k)%4n)+' mod 4':row.reason)+'</td></tr>').join('')+'</tbody></table></div>';
}
function rectangleText(k,r){
  if(k===null || k<=0n || k>=power(r))return '<p>Select a positive tick below the membrane to inspect the smoothing rectangle.</p>';
  const X=power(r);
  return '<p>Width '+reduced(X-k,X)+' × height 1/'+k+' = <b>'+reduced(X-k,k*X)+'</b>. Height is magnified in the diagram. A proof contribution also depends on the prime-power, congruence, and character tests.</p>';
}
function zeroStaircase(k,r) {
  const X=power(r), left=52, right=846, width=(right-left)/r, top=32,bottom=150;
  const selected=k!==null && k>0n && k<X ? k.toString().length : null;
  let steps='', table='';
  for(let d=1;d<=r;d++){
    const x=left+(d-1)*width, y=r===1?bottom:bottom-(bottom-top)*(r-d)/(r-1);
    if(d>1 && r>1)steps+=line(x,y-(bottom-top)/(r-1),x,y,'ep-gridline');
    steps+=line(x,y,x+width,y,selected===d?'ep-selected':'ep-pulse');
    if(selected===d)steps+=circle(x+width/2,y,4,'ep-selected-dot');
    table+='<tr><td>'+d+'</td><td>'+power(d-1)+'–'+(power(d)-1n)+'</td><td>'+(r-d)+'</td></tr>';
  }
  const fig='<svg class="ep-rail" viewBox="0 0 900 190" role="img" aria-label="Staircase of leading fractional zeros by integer digit length">'+steps+label(left,178,'1 digit','start','ep-code')+(r>1?label(right,178,r+' digits','end','ep-code')+label(32,top+5,r-1,'end','ep-code'):'')+label(32,bottom+5,'0','end','ep-code')+'</svg>';
  return '<p>A positive tick with d digits has r − d leading fractional zeros. Each horizontal step represents one decimal digit length.'+(selected?' The selected tick has '+selected+' digits and '+(r-selected)+' leading zeros.':'')+'</p>'+fig+'<div class="ep-table-scroll"><table><thead><tr><th>Digits</th><th>Integer interval</th><th>Leading zeros</th></tr></thead><tbody>'+table+'</tbody></table></div>';
}
function cylinderCuts(peaks,r,result,window,selected) {
  const X=power(r), end=window==='end' && result;
  const width=end?result.width:Number(X<64n?X:64n), start=end?X-BigInt(width):0n;
  const left=55,right=845,cy=59,rx=8,ry=32;
  const ring=(x,cls)=>'<ellipse cx="'+x+'" cy="'+cy+'" rx="'+rx+'" ry="'+ry+'" fill="none" class="'+cls+'"/>';
  let rings=ring(left,'ep-gridline')+line(left,cy-ry,right,cy-ry,'ep-gridline')+line(left,cy+ry,right,cy+ry,'ep-gridline');
  for(const row of peaks) {
    const k=BigInt(row.k),x=left+(right-left)*Number(k-start)/width;
    rings+='<g class="ep-mark" data-ep-select="'+k+'"><title>Prime '+k+'</title>'+ring(x,k===selected?'ep-selected':'ep-pulse')+'</g>';
  }
  return '<svg class="ep-rail" viewBox="0 0 900 127" role="img" aria-label="Cylinder with a circumferential cut for each visible prime on the same magnified axis">'+rings+ring(right,'ep-gridline')+label(left,119,end?'X − '+width:'0','start','ep-code')+label(right,119,end?'X':width,'end','ep-code')+'</svg><p>Each ring is a cut at a visible prime. Its axial position matches the current magnified window. Ring spacing measures the actual gaps.</p>';
}

export function renderEpsilon(host,ctx) {
  let mounted=true;
  const inline=typeof ctx.openTool==='function';
  const pick=value=>inline?ctx.select(String(value)):ctx.select(String(value),'epsilon');
  const get=()=>ctx.state.epsilon && typeof ctx.state.epsilon==='object' ? ctx.state.epsilon : {};
  const save=fields=>{Object.assign(ctx.state.epsilon,fields);ctx.save();};
  const rNow=()=>safeR(ctx.state.r)?Number(ctx.state.r):6;
  let localMessage='';
  function compute(r) {
    try {
      const workspace=get();
      launch(r,finished=>{
        if (rNow()===finished && workspace===get()) save({computedR:finished,window:'end'});
      });
      draw();
    } catch {
      localMessage='The worker could not start. Open the served application and retry.';draw();
    }
  }
  function draw() {
    if(!mounted)return;
    const r=rNow(), X=power(r),data=get(), sel=tick(ctx.state.selected),sp=sel===null?'':String(sel);
    const track=data.track===gaussian?gaussian:normal;
    const lastR=safeR(data.computedR)?Number(data.computedR):null;
    const result=results.get(lastR), current=result?.r===r?result:null;
    const path=validPath(data,r), compA=Number(data.compareA),compB=Number(data.compareB);
    const a=Number.isInteger(compA)&&compA>=1&&compA<=25?compA:23,b=Number.isInteger(compB)&&compB>=1&&compB<=25?compB:24;
    const band=data.band===true?theoremBand(r):null, rect=data.rectangle===true, reciprocal=data.reciprocal===true;
    const window=current && data.window!=='origin'?'end':'origin';
    const {fig,peaks}=rail(r,current,track,window,sel,band,rect,reciprocal);
    const openings = new Set(Array.isArray(data.sections)?data.sections:[]);
    const active=document.activeElement;
    const focusKey=host.contains(active)?['ep','epOpt','epInput','epSelect'].find(key=>active.dataset?.[key]):null;
    const focused=focusKey ? active.dataset[focusKey] : null;
    const draft=focusKey==='epInput'?active.value:null;
    const scopedPath=path.length?combined(path,r):'0';
    host.innerHTML = '<section class="ep-work'+(inline?' ep-inline':'')+'">'+(inline?'':'<header class="ep-heading"><h1>Epsilon</h1><p>Measure prime positions and gaps on a decimal grid.</p></header>')+
      '<div class="ep-toolbar"><form data-ep-form="resolution">'+(inline?'<span class="ep-muted">Decimal grid · '+number(X)+' ticks</span><input type="hidden" value="'+r+'">':'<label>Decimal places <input data-ep-input="resolution" type="number" min="1" max="24" step="1" required value="'+r+'"></label>')+'<button class="primary" type="submit">'+(inline?'Recalculate endpoints':'Compute last pulse')+'</button></form>'+
      (running?action('stop','Stop calculation'):'')+
      '<label>Track <select aria-label="Track" data-ep-opt="track"><option value="ordinary" '+(track===normal?'selected':'')+'>Ordinary primes</option><option value="gaussian" '+(track===gaussian?'selected':'')+'>Odd-lobe primes</option></select></label></div>'+
      '<div class="split ep-split"><div class="ep-main"><section class="panel ep-plot"><div class="panel-head"><h2>Prime membrane</h2><span class="ep-code">ε = '+decimal(1n,r)+'</span></div>'+
      '<div class="ep-stage">'+fig+'</div><div class="ep-plot-controls"><div class="ep-button-row">'+action('origin','Origin window','aria-pressed="'+(window==='origin')+'"')+action('end','Endpoint window','aria-pressed="'+(window==='end')+'" '+(!current?'disabled':'') )+'</div>'+
      '<div class="ep-options"><label><input type="checkbox" data-ep-opt="reciprocal" '+(reciprocal?'checked':'')+'> Reciprocal heights</label><label><input type="checkbox" data-ep-opt="rectangle" '+(rect?'checked':'')+'> Smoothing rectangle</label><label><input type="checkbox" data-ep-opt="band" '+(band?'checked':'')+'> RH interval</label></div></div>'+
      (reciprocal && peaks.length?'<div class="ep-caption"><p>Window height = 1/p, scaled to the tallest visible pulse at 1/'+peaks[0].k+'.</p></div>':'')+
      (rect?'<div class="ep-caption">'+rectangleText(sel,r)+'</div>':'')+
      (band?'<div class="ep-caption"><p>Ordinary-prime guarantee from '+band.left+' to 1. The lower edge is rounded outward. The plotted band covers ordinary primes only. <a href="https://arxiv.org/pdf/1708.04122#page=5" target="_blank" rel="noreferrer">Theorem 5</a></p></div>':'')+'</section>'+
      '<section class="panel ep-analysis"><h2>Measurements</h2>'+
      panel('Compare gaps',gapTable(r,current,track),openings.has('Compare gaps'))+
      panel('Compare resolutions',comparison(a,b),openings.has('Compare resolutions'))+
      panel('Leading-zero staircase',zeroStaircase(sel,r)+'<label class="ep-cylinder-toggle"><input type="checkbox" data-ep-opt="cylinder" '+(data.cylinder===true?'checked':'')+'> Show cylinder cuts</label>'+(data.cylinder===true?cylinderCuts(peaks,r,current,window,sel):''),openings.has('Leading-zero staircase'))+
      panel('Window primes','<div class="ep-picks">'+buttons(peaks,sp)+'</div><div class="ep-button-row">'+action('svg','Export plot SVG')+'</div>',openings.has('Window primes'))+
      panel('Candidate log',candidateTable(current,track,sp),openings.has('Candidate log'))+
      panel('Nested interval','<p>Use each local prime tick as a '+r+'-digit block in radix 10<sup>'+r+'</sup>. Choose the next tick in the inspector.</p>'+metric('Path',path.length?path.join(' → '):'Root')+metric('Global address',scopedPath)+
        '<div class="ep-button-row">'+action('open-interval','Open selected interval',sel===null||sel>=X||!isPrime(sel)||path.length>=32?'disabled':'')+action('parent','Parent interval',path.length?'':'disabled')+'</div><p>Changing decimal places starts a new path.</p>',openings.has('Nested interval'))+
      '</section></div><aside class="inspector ep-aside"><h2>Endpoint</h2><p class="ep-muted">'+trackName(track)+(result && result.r!==r?' · previous run, '+result.r+' places':' · '+r+' places')+'</p>'+resultMetrics(result,track)+
      '<p class="ep-status" aria-live="polite">'+(localMessage||statusText||(running?running.progress:result?'Complete · '+result.tested+' candidates checked.':'Idle.'))+'</p>'+
      (result?'<div class="ep-button-row">'+action('csv','Export results CSV')+'</div>':'')+
      '<hr><h2>'+(inline?'Tick '+number(sel??0n):'Inspect a tick')+'</h2>'+(inline?'':'<form class="ep-inspect" data-ep-form="selection"><label>Integer <input type="text" inputmode="numeric" data-ep-input="selected" required pattern="[0-9]+" value="'+sp+'"></label><button type="submit">Select</button></form>')+
      '<div class="ep-button-row">'+action('prev','Previous prime',sel===null||sel<=2n?'disabled':'')+action('next','Next prime',sel===null||sel>=X-1n?'disabled':'')+'</div>'+
      selectedDetails(sel,r)+(inline?'':'<div class="ep-button-row">'+action('cell','Open cell')+action('proof','Inspect in proof',sel===null||sel<1n||sel>=X||X>BigInt(TERM_LIMIT)?'disabled':'')+'</div>')+
      (X>BigInt(TERM_LIMIT)?'<p class="ep-muted">The proof inspector supports cutoffs through 10¹⁴.</p>':X>BigInt(SUM_LIMIT)?'<p class="ep-muted">The single-term inspector can use this grid. The full proof sum supports cutoffs through 10⁶.</p>':'')+'</aside></div></section>';
    if(focusKey) {
      const element=[...host.querySelectorAll('input,select,button,[data-ep-select]')].find(el=>el.dataset[focusKey]===focused && !el.disabled);
      if(element && draft!==null)element.value=draft;
      element?.focus({preventScroll:true});
    }
  }
  function onActivity(kind) {
    if(kind==='progress') {
      const message=host.querySelector('.ep-status');if(message && running)message.textContent=running.progress;
    } else draw();
  }
  function onSubmit(event) {
    const form=event.target;
    if(!form.dataset.epForm)return;
    event.preventDefault();
    if(form.dataset.epForm==='selection'){
      const k=tick(form.querySelector('input').value);
      if(k===null || k>=power(rNow())){localMessage='Choose an integer from 0 to '+(power(rNow())-1n)+'.';draw();return;}
      pick(k);return;
    }
    const places=Number(form.querySelector('input').value);
    if(!safeR(places)){localMessage='Use a whole number from 1 through 24.';draw();return;}
    localMessage='';
    if(places!==rNow()){
      stopJob();ctx.update({r:places,epsilon:{...get(),radixPlaces:places,path:[],window:'origin'}});
    }
    compute(places);
  }
  function onChange(event){
    const key=event.target.dataset.epOpt;
    if(!key)return;
    const value=event.target.type==='checkbox'?event.target.checked:event.target.value;
    save({[key]:value});draw();
  }
  function onToggle(event) {
    if(!event.target.matches('details.ep-disclosure'))return;
    const sections=[...host.querySelectorAll('details.ep-disclosure[open]')].map(el=>el.dataset.section);
    if(JSON.stringify(sections)!==JSON.stringify(get().sections||[]))save({sections});
  }
  function onClick(event) {
    const el=event.target.closest('[data-ep],[data-ep-select]');
    if(!el||el.disabled)return;
    if(el.dataset.epSelect){pick(el.dataset.epSelect);return;}
    const cmd=el.dataset.ep,r=rNow(),X=power(r),sel=tick(ctx.state.selected),data=get();
    const last=results.get(Number(data.computedR)),track=data.track===gaussian?gaussian:normal;
    localMessage='';
    if(cmd==='stop'){stopJob();statusText='Stopped. The interrupted search produced no result.';draw();return;}
    if(cmd==='origin'||cmd==='end'){save({window:cmd});draw();return;}
    if(cmd==='pick-last'||cmd==='pick-prev'){
      if(!last)return;
      pick(last[track][cmd==='pick-last'?0:1]);return;
    }
    if(cmd==='prev'||cmd==='next'){
      if(sel===null)return;
      const move=cmd==='prev'?previousPrime:nextPrime;
      let dest=move(sel);
      while(dest!==null && dest<X && track===gaussian && dest%4n!==3n)dest=move(dest);
      if(dest!==null&&dest<X)pick(dest);
      else {localMessage='No further '+trackName(track).toLowerCase()+' on this grid.';draw();}
      return;
    }
    if(cmd==='cell'){if(sel!==null)ctx.select(sel.toString(),'cells');return;}
    if(cmd==='proof' && sel!==null && sel>=1n && sel<X && X<=BigInt(TERM_LIMIT)) {
      const proof={...ctx.state.proof,tab:'sum',model:'short',page:0,termK:Number(sel),termY:Number(X)};
      if(X<=BigInt(SUM_LIMIT))proof.y=Number(X);
      ctx.update({view:'proof',selected:String(sel),proof});return;
    }
    if(cmd==='open-interval'||cmd==='parent'){
      const path=validPath(data,r);
      if(cmd==='parent')path.pop();
      else if(sel!==null&&sel<X&&isPrime(sel)&&path.length<32)path.push(String(sel));
      save({path,radixPlaces:r});draw();return;
    }
    if(cmd==='series-csv'){
      const rows=OFFSETS.map((v,i)=>[i+1,power(i+1)-BigInt(v),v,decimal(BigInt(v),i+1),'OEIS A033874'].join(','));
      ctx.download('epsilon-resolutions.csv',['resolution,last_prime,tail_ticks,tail_length,source',...rows].join('\n'),'text/csv');return;
    }
    if(cmd==='svg'){
      const source=host.querySelector('.ep-rail');
      const svg=source.cloneNode(true);
      const original=[source,...source.querySelectorAll('*')], exportNodes=[svg,...svg.querySelectorAll('*')];
      original.forEach((node,index)=>{
        const style=getComputedStyle(node), target=exportNodes[index];
        for(const prop of ['fill','fill-opacity','stroke','stroke-width','font-family','font-size','display']) target.style.setProperty(prop,style.getPropertyValue(prop));
      });
      const title=document.createElementNS(svg.namespaceURI,'title');title.textContent='Epsilon · '+trackName(track)+' · '+r+' decimal places';
      const desc=document.createElementNS(svg.namespaceURI,'desc');desc.textContent='Full membrane and magnified '+(data.window==='end'?'endpoint':'origin')+' window. Scale 10^'+r+'; selected tick '+(sel??'none')+'.';
      svg.prepend(title,desc); svg.setAttribute('xmlns',svg.namespaceURI);
      ctx.download('epsilon-'+r+'-'+track+'.svg',new XMLSerializer().serializeToString(svg),'image/svg+xml');return;
    }
    if(cmd==='csv'&&last){
      const scale=power(last.r);
      const rows=[normal,gaussian].map(t=>{const [p,q]=last[t].map(BigInt);return [last.r,scale,t,p,q,decimal(p,last.r),scale-p,decimal(scale-p,last.r),p-q,decimal(p-q,last.r),'Miller-Rabin first 13 prime bases'].join(',');});
      ctx.download('epsilon-'+last.r+'.csv',['resolution,scale,track,last_prime,previous_prime,address,tail_ticks,tail_length,pair_ticks,pair_length,method',...rows].join('\n'),'text/csv');
    }
  }
  listener=onActivity;
  host.addEventListener('submit',onSubmit);host.addEventListener('change',onChange);
  host.addEventListener('click',onClick);host.addEventListener('toggle',onToggle,true);
  draw();
  if(inline && running && running.r!==rNow())stopJob();
  const restore=inline?rNow():Number(get().computedR);
  if(safeR(restore)&&restore===rNow()&&!running) {
    if(!results.has(restore))compute(restore);
    else if(inline && get().computedR!==restore){save({computedR:restore,window:'end'});draw();}
  }
  return ()=>{
    mounted=false;
    if(listener===onActivity)listener=null;
    host.removeEventListener('submit',onSubmit);host.removeEventListener('change',onChange);
    host.removeEventListener('click',onClick);host.removeEventListener('toggle',onToggle,true);
  };
}
