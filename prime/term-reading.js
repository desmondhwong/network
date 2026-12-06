import { MAX_INTEGER, isPrime, modPow } from './math.js';
import { Q, SUM_LIMIT, validD, teachingCharacters } from './proof-worker.js';
import { sources, sumModels } from './proof-data.js';

function exactNatural(value, min, label) {
  if (typeof value==='number' && !Number.isSafeInteger(value)) throw new RangeError(label);
  if (!/^\d{1,25}$/.test(String(value))) throw new RangeError(label);
  const result=BigInt(value);
  if (result<min || result>MAX_INTEGER) throw new RangeError(label);
  return result;
}

function gcd(a,b) {
  while (b) [a,b]=[b,a%b];
  return a;
}

function rational(a,b) {
  const divisor=gcd(a,b);
  return b===divisor ? String(a/divisor) : String(a/divisor)+'/'+String(b/divisor);
}

// All operands have at most 80 bits. Enumerating exponents avoids trial factoring
// an arbitrary large composite and determines prime-power status exactly.
export function powerOfPrime(n) {
  if (n<2n) return null;
  if (isPrime(n)) return {base:n, exponent:1};
  const bits=n.toString(2).length;
  for (let h=2;h<bits;h++) {
    let low=2n, high=1n<<BigInt(Math.ceil(bits/h));
    const exponent=BigInt(h);
    while (low<=high) {
      const root=(low+high)/2n, value=root**exponent;
      if (value===n) {
        if(isPrime(root)) return {base:root,exponent:h};
        break;
      }
      if (value<n) low=root+1n; else high=root-1n;
    }
  }
  return null;
}

// Decimal digits come from integer long division, including addresses next to 1.
function address(n,x) {
  let rest=n%x;
  const whole=String(n/x);
  if (!rest) return whole;
  let digits='';
  const max=String(x).length<=9?12:Math.min(30,String(x).length+2);
  while (rest && digits.length<max) {
    rest*=10n; digits+=String(rest/x);rest%=x;
  }
  return whole+'.'+digits+(rest?'…':'');
}

export function readTerm(selected,r=2,field=9239,cutoff,model='short') {
  const n=exactNatural(selected,0n,'Select an integer from 0 through 10²⁴.');
  let x;
  if (cutoff===undefined || cutoff===null || cutoff==='') {
    if(!Number.isInteger(r)||r<1||r>24)throw new RangeError('Choose a decimal resolution from 1 through 24.');
    x=10n**BigInt(r);
  } else x=exactNatural(cutoff,1n,'Choose an integer cutoff from 1 through 10²⁴.');
  if(!Object.hasOwn(sumModels,model))throw new RangeError('Choose a supported proof or teaching sum.');
  let d=null, symbol=null;
  if(model==='short') {
    const numberD=Number(field);
    if(!/^\d+$/.test(String(field)) || !Number.isSafeInteger(numberD))throw new RangeError('The auxiliary field needs a valid prime d.');
    validD(numberD);
    d=BigInt(numberD);
    symbol=n%d===0n?0:modPow(n%d,(d-1n)/2n,d)===1n?1:-1;
  } else if(model!=='original') {
    const values=teachingCharacters[model];
    symbol=values[Number(n%BigInt(values.length))];
  }
  const power=powerOfPrime(n), residue=n%BigInt(Q);
  const distance=x-n;
  const area=n>0n && distance>=0n?rational(distance,n*x):null;
  const status=n===0n?'origin':n===1n?'unit':n>x?'outside':n===x?'endpoint':!power?'mixed':model==='short'&&residue!==1n?'residue':symbol===1?'character':'admitted';
  let coefficient='0';
  if(status==='admitted')coefficient=model==='original'?rational(distance,n):rational(distance*BigInt(1-symbol),x*n);
  return {model,n,x,d,power,residue,symbol,distance,area,coefficient,status,address:address(n,x),width:distance>=0n?rational(distance,x):null};
}

const pretty=n=>n.toLocaleString('en-US');
const link=(id,label,page='')=>'<a href="'+sources[id][1]+(page?'#page='+page:'')+'" target="_blank" rel="noopener">'+label+' ↗</a>';
const action=(key,label)=>'<button type="button" data-reading-action="'+key+'">'+label+'</button>';
const math=expr=>'<span class="reading-math">'+expr+'</span>';
const symbolText=s=>s>0?'+1':s<0?'−1':'0';
const powerText=({base,exponent})=>String(base)+(exponent===1?'':'<sup>'+exponent+'</sup>');

function cellReading(t) {
  if (t.n===0n) return 'The empty cell marks the origin. Prime counting starts at 2.';
  if (t.n===1n) return 'The one-unit cell is the building block for the other cells. Its von Mangoldt weight is zero.';
  if (!t.power) return 'This composite cell has at least two different prime factors. Only powers of a single prime have a von Mangoldt weight, so its weight is zero.';
  const {base,exponent}=t.power;
  if (exponent>1) return 'This composite cell is the prime power '+math(pretty(t.n)+' = '+powerText(t.power))+'. Its arithmetic weight is '+math('log '+base)+', the logarithm of the base prime counted once.';
  if (base===2n) return 'The paired cell is the base prime 2. Its von Mangoldt weight is '+math('log 2')+'.';
  const lobe=(t.n-1n)/2n;
  return 'The two lobes and nucleus add up to '+math(pretty(lobe)+' + 1 + '+pretty(lobe)+' = '+pretty(t.n))+'. The nucleus spans '+math('1/'+t.n)+' of the diameter. This prime’s counting weight is '+math('log '+t.n)+'.';
}

function membraneReading(t) {
  if (t.n===0n) return 'Tick 0 sits at the left edge. Its reciprocal height 1/0 is undefined.';
  if (t.distance<0n) return 'Tick '+pretty(t.n)+' lies '+pretty(-t.distance)+' ticks beyond this membrane. The sum stops at '+pretty(t.x)+'.';
  if (t.distance===0n) return 'This tick sits at 1, the right edge. The remaining width and the area are both zero.';
  const coordinate=t.address.endsWith('…')?rational(t.n,t.x)+' ('+t.address+')':t.address;
  return 'At '+math(coordinate)+', the edge is '+pretty(t.distance)+' tick'+(t.distance===1n?'':'s')+' away. Width '+math(t.width)+' times height '+math('1/'+t.n)+' gives an area of '+math(t.area)+'.';
}

function verdict(t) {
  switch(t.status) {
    case 'origin': return ['The origin contributes zero','The sum runs over positive integers. Tick 0 provides the origin of the membrane.'];
    case 'unit': return ['The unit contributes zero','One has no prime base. The prime-power weight at this tick is zero.'];
    case 'outside': return [pretty(t.n)+' is outside the sum','The selected cutoff is '+pretty(t.x)+'. This tick enters the range only when the cutoff reaches it.'];
    case 'endpoint': return ['The endpoint contributes zero','The distance from this tick to the edge is zero, so its smoothed contribution vanishes.'];
    case 'mixed': return [pretty(t.n)+' contributes zero','Its prime factors include more than one distinct prime. The von Mangoldt weight counts only primes and their powers.'];
    case 'residue': return [pretty(t.n)+' contributes zero','The proof counts selected prime powers. Dividing a qualifying tick by 18,480 leaves remainder 1. This tick leaves remainder '+pretty(t.residue)+'.'];
    case 'character': return [pretty(t.n)+' contributes zero',(t.model==='short'?'This tick passes the remainder test. ':'')+'Its quadratic character is +1, which makes the multiplier 1 − χ equal zero.'];
    default: {
      const title=pretty(t.n)+' contributes to the sum';
      if(t.model==='original') return [title,'The original ramp counts every prime power below the edge. Multiply the cell’s logarithmic weight by '+pretty(t.x)+' times its membrane area.'];
      return [title,(t.model==='short'?'Its remainder is 1 modulo 18,480. ':'')+'Its quadratic character is '+symbolText(t.symbol)+', so the sum takes '+(t.symbol===0?'one copy':'two copies')+' of the prime weight times the membrane area.'];
    }
  }
}

function readingModel(t) {
  const options=Object.entries(sumModels).map(([id,name])=>'<option value="'+id+'"'+(id===t.model?' selected':'')+'>'+name+'</option>').join('');
  let example='';
  if((t.model==='short'||t.model==='gaussian') && t.power?.exponent===1 && t.n>2n) {
    const lobe=(t.n-1n)/2n, odd=lobe%2n===1n;
    example='Each lobe of '+pretty(t.n)+' contains '+pretty(lobe)+' units. '+(odd?'Odd lobes give remainder 3 modulo 4. This prime stays prime in the Gaussian integers (it is inert), so its Gaussian multiplier is 2.':'Even lobes give remainder 1 modulo 4. This prime splits in the Gaussian integers, so its Gaussian multiplier is zero.')+' The shortened proof uses a separate remainder-1 test modulo 18,480 and a character for the field chosen by d.';
  }
  return '<div class="reading-model"><label><span>Prime sum</span><select data-reading-model>'+options+'</select></label>'+(example?'<p>'+example+'</p>':'')+'</div>';
}

function calculation(t) {
  const a=t.power?'log '+t.power.base:'0', inRange=t.n>=1n&&t.n<=t.x;
  const row=(name,value)=>'<dt>'+name+'</dt><dd>'+value+'</dd>';
  const areaRow=row('Smoothing area (1 − k/X)/k',t.area??'Outside the positive range'), weightRow=row('Prime-power weight Λ(k)',a);
  let intro, rows, product, note, source;
  if(t.model==='original') {
    intro='The original ramp at tick k is X/k − 1. Multiply its Epsilon area by X, then by the cell’s prime-power weight. Here log is the natural logarithm.';
    rows=weightRow+areaRow+row('Cutoff X',pretty(t.x))+row('Ramp X × area',inRange?rational(t.distance,t.n):'Outside the positive range');
    product='('+a+') × '+t.x+' × ('+t.area+')';
    note='The full sum adds these raw terms and then subtracts X log X and adds (1 + γ)X, where γ is Euler’s constant. Both centering terms apply once to the whole sum.';
    source=link('remark','Alpöge’s original ramp',3);
  } else {
    const short=t.model==='short', factor=1-t.symbol;
    intro=short?'Multiply the residue filter, prime-power weight, character multiplier and smoothing area in order. Here log is the natural logarithm.':'This teaching sum multiplies the prime-power weight, the character multiplier and the Epsilon area. Every residue class is considered. Here log is the natural logarithm.';
    const values=teachingCharacters[t.model];
    const chi=short?symbolText(t.symbol)+' for auxiliary prime d = '+pretty(t.d):symbolText(t.symbol)+' at remainder '+(t.n%BigInt(values.length))+' modulo '+values.length;
    rows=(short?row('Allowed residue',pretty(t.n)+' mod 18,480 = '+pretty(t.residue)+' (target 1)'):'')+weightRow+row('Quadratic character χ(k)',chi)+row('Multiplier 1 − χ(k)',factor)+areaRow;
    product=(short?(t.residue===1n?'1':'0')+' × ':'')+'('+a+') × '+factor+' × ('+t.area+')';
    note=short?'The character tests the residue of the whole tick modulo d. It is +1 for a nonzero square residue, −1 for a nonsquare and 0 for a multiple of d. The remainder-1 filter uses a different modulus.':'The character is periodic. Its values in order, starting at remainder 0, are '+(values??[]).map(symbolText).join(', ')+'. A zero character gives one copy of the area, −1 gives two and +1 gives none.';
    source=short?link('outline','Rubinstein, §2',7):link('planat','Planat’s worked character examples');
  }
  const formula=t.status==='origin'?'k = 0 is outside the summation range.':!inRange?'k > X, outside the summation range.':product+' = '+(t.status==='admitted'?t.coefficient+' × '+a:'0');
  return '<details data-open-key="readingCalculation" class="reading-detail"><summary>See the term calculation</summary><p>'+intro+'</p><dl>'+rows+'</dl><p class="reading-expression">'+math(formula)+'</p><p>'+note+'</p>'+source+'</details>';
}

function proofBridge(model) {
  if(model==='original')return '<details data-open-key="readingBridge" class="reading-detail reading-bridge"><summary>How does a sum locate a zero?</summary><ol>'+
    '<li><strong>Measure the excess.</strong> Add the ramp-weighted prime powers below X, then remove the expected smooth trend. Moving X reveals how the centered prime count fluctuates.</li>'+
    '<li><strong>Bound the fluctuations.</strong> The original proof combines related sums over long ranges of X. A chain of theta lifts repeats prime divisibility about √X times. Bounds on the resulting forms control how large a positive fluctuation can persist.</li>'+
    '<li><strong>Exclude a zero.</strong> A zero to the right of ½ would leave a singularity in the transform of these counts. The proof uses character combinations and a positivity argument to keep other oscillations from hiding it. The bound excludes that singularity. Symmetry then gives the other half of the critical strip.</li></ol>'+
    link('remark','Alpöge’s announcement',3)+' '+link('roadmap','Original analytic reduction',2)+'</details>';
  const teaching=model==='short'?'':'<p>This small-character example shows how primes receive different weights. The following argument uses a family of fields chosen in the shortened proof and its congruence filter.</p>';
  return '<details data-open-key="readingBridge" class="reading-detail reading-bridge"><summary>How does a sum locate a zero?</summary>'+teaching+'<ol>'+
    '<li><strong>Count the pulses.</strong> Add the surviving weighted areas up to a moving edge X. Subtract the smooth trend and its field-dependent constant. What remains is the prime-counting error for this particular sum.</li>'+
    '<li><strong>Bound the excess.</strong> In the proof, theta lifts are transformations that repeat prime divisibility. A chain of roughly √X lifts amplifies an excess. Independent upper and lower estimates for the same squared volume limit how large that excess can be.</li>'+
    '<li><strong>Rule out a zero.</strong> A zeta zero is an input where the zeta function equals zero. Its real part controls the size of an oscillation in the prime count. A zero to the right of ½ would produce an oscillation too large for the bound. Could other terms cancel it? Choosing a suitable quadratic field keeps its signal visible. More precisely, the signal is a pole, a singularity in a transform of the counting error. Landau’s positivity argument excludes that pole, and the functional equation covers the reflected half of the strip.</li></ol>'+
    '<p>The cells identify the integers and their prime bases. The Epsilon rectangle supplies the exact smoothing area. The estimates above concern the entire family of sums as the cutoff grows.</p>'+link('outline','Read the analytic reduction',9)+' '+link('inequality','Read the formal comparison')+'</details>';
}

export function renderReading(host,ctx) {
  let t;
  const model=Object.hasOwn(sumModels,ctx.state.proof?.model)?ctx.state.proof.model:'short';
  try { t=readTerm(ctx.state.selected,ctx.state.r,ctx.state.proof?.d??9239,ctx.state.cutoff,model); }
  catch(error) {
    host.innerHTML='<section class="term-reading"><div class="reading-verdict"><h2>Proof contribution unavailable</h2><p data-message></p></div><div class="reading-evidence">'+action('reset','Use auxiliary prime 9239')+'</div></section>';
    host.querySelector('[data-message]').textContent=error.message;
    const fix=()=>ctx.update({proof:{...ctx.state.proof,d:9239}});
    const button=host.querySelector('button');button.addEventListener('click',fix);
    return ()=>button.removeEventListener('click',fix);
  }
  const [heading,reason]=verdict(t);
  const within=t.x<=BigInt(SUM_LIMIT);
  const coefficient=t.status==='admitted'?'<p class="reading-expression">'+math(t.coefficient+' × log '+t.power.base)+'</p>':'';
  const modelLabel=model==='short'?'Shortened proof':model==='original'?'Original proof':sumModels[model]+' example';
  host.innerHTML='<section class="term-reading" aria-label="This tick in the proof"><div class="reading-verdict"><header><p class="reading-label">'+modelLabel+' · term in the sum</p><h2>'+heading+'</h2></header>'+
    '<p class="reading-reason">'+reason+'</p>'+coefficient+
    '</div><div class="reading-evidence"><dl class="reading-relations"><div><dt>Prime Cell</dt><dd>'+cellReading(t)+'</dd></div><div><dt>Epsilon address</dt><dd>'+membraneReading(t)+'</dd></div></dl>'+
    readingModel(t)+calculation(t)+proofBridge(model)+'<div class="reading-actions">'+action('sum',within?'Inspect the full sum':'Open a 1,000,000-tick example')+action('route','Follow the proof')+'</div></div></section>';
  function onClick(e) {
    const disclosure=e.target.closest('summary')?.parentElement;
    if(disclosure?.dataset.openKey && !e.defaultPrevented) {
      storeDisclosure(disclosure,!disclosure.open);
      return;
    }
    const control=e.target.closest('[data-reading-action]');
    if(!control)return;
    if(control.dataset.readingAction==='sum') {
      const y=within?Number(t.x):SUM_LIMIT;
      const patch={tab:'sum',model,y,page:0,filter:'positive',termY:y};
      if(t.d)patch.d=Number(t.d);
      if(t.n<=100000000000000n)patch.termK=Number(t.n);
      ctx.openTool('proof',patch);
    } else ctx.openTool('proof',{tab:'route',edition:model==='original'?'original':'short',step:0});
  }
  const selector=host.querySelector('[data-reading-model]');
  function changeModel() {
    ctx.update({proof:{...ctx.state.proof,model:selector.value,page:0}});
    host.querySelector('[data-reading-model]')?.focus({preventScroll:true});
  }
  selector.addEventListener('change',changeModel);
  const details=Array.from(host.querySelectorAll('[data-open-key]'));
  for(const element of details)element.open=ctx.state.proof?.[element.dataset.openKey]===true;
  function storeDisclosure(element,open) {
    const key=element.dataset.openKey;
    if(ctx.state.proof[key]===open)return;
    ctx.state.proof={...ctx.state.proof,[key]:open};
    ctx.save();
  }
  const onToggle=e=>storeDisclosure(e.currentTarget,e.currentTarget.open);
  for(const element of details)element.addEventListener('toggle',onToggle);
  host.addEventListener('click',onClick);
  return ()=>{
    host.removeEventListener('click',onClick);
    selector.removeEventListener('change',changeModel);
    for(const element of details)element.removeEventListener('toggle',onToggle);
  };
}
