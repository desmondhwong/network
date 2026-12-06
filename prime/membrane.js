import { membraneGlyph } from './cells.js';
import { isPrime, previousPrime } from './math.js';
import { powerOfPrime } from './term-reading.js';

const tints = ['#4f8f7e','#709c8d','#53897c','#78a29a','#518c80','#80789c','#ad8450'];
const gcd = (a,b) => { while (b) [a,b] = [b,a % b]; return a; };
const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
const superscript = n => String(n).replace(/\d/g, digit=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[digit]);

function fraction(n,d) {
  const g = gcd(n,d);
  return d/g === 1n ? String(n/g) : n/g+'/'+d/g;
}

function position(n, X) {
  if (/^10*$/.test(String(X))) {
    const r = String(X).length-1;
    if (!r || n === X || n === 0n) return String(n / X);
    const text = String(n).padStart(r+1,'0');
    return text.slice(0,-r)+'.'+text.slice(-r);
  }
  return fraction(n,X);
}

let smallPrimes;
function sieve() {
  if (!smallPrimes) {
    smallPrimes = new Uint8Array(1000001);
    smallPrimes.fill(1,2);
    for (let i=2;i*i<smallPrimes.length;i++) if(smallPrimes[i]) {
      for (let j=i*i;j<smallPrimes.length;j+=i) smallPrimes[j]=0;
    }
  }
  return smallPrimes;
}

function nearbyRange(n, X) {
  if (X<=64n) return [0n,X];
  const k = n > X ? X : n;
  const tail=X-k;
  if(tail <= 1000n && tail*4n<X) {
    const span=tail*3n/2n+24n;
    return [X>span ? X-span : 0n,X];
  }
  const right=k<32n?64n:k+32n>X?X:k+32n;
  return [right-64n,right];
}

function railDrawing(a,b,X,left,width,railY,active) {
  const map = t => left + Number(t-a)/Number(b-a)*width;
  const exact = b-a<=1524n && (b>1000000n || b-a<=420n);
  const hasCounts = !exact && b<=1000000n;
  const bars = [];
  if (exact) {
    const small=b<=1000000n ? sieve() : null;
    for(let k=a<2n?2n:a;k<=b;k++) {
      if(small ? !small[Number(k)] : !isPrime(k)) continue;
      const px=map(k);
      bars.push(`<g data-pulse="${k}"><title>Prime tick ${k}</title><path class="mem-prime-stroke" d="M${px} ${railY}v-8"/><path d="M${px} ${railY-14}v26" stroke="transparent" stroke-width="${Math.max(2,Math.min(12,width/Number(b-a)))}"/></g>`);
    }
  } else if(hasCounts) {
    const primes=sieve(), bins=Math.max(8, Math.floor(width/5)), counts=new Uint32Array(bins);
    const count=Number(b-a)+1;
    for(let k=Number(a);k<=Number(b);k++) if(primes[k]) counts[Math.min(bins-1,Math.floor((k-Number(a))*bins/count))]++;
    let max=1;
    for(const v of counts) if(v>max)max=v;
    counts.forEach((v,i)=>{ if(v){const x=left+(i+.5)*width/bins;bars.push(`<path class="mem-prime-stroke" d="M${x} ${railY}v-${2+12*v/max}"/>`);} });
  }
  const divisions=exact ? Math.min(10,Number(b-a)) : 10;
  let ticks='';
  for(let i=0;i<=divisions;i++){
    const k=a+(b-a)*BigInt(i)/BigInt(divisions), px=map(k);
    ticks+=`<path class="mem-division" d="M${px} ${railY}v${i===0||i===divisions?10:5}"/>`;
  }
  let label;
  if(exact) label='Strokes mark primes on the Epsilon rail.';
  else if(hasCounts) label='Stroke height shows the prime count in each interval.';
  else label='Full Epsilon scale. Nearby ticks shows individual primes.';
  const marker = active!==null && active>=a && active<=b ? map(active) : null;
  return {map,marker,label,marks:bars.join('')+ticks};
}

const button = (id,label,opts='') => `<button type="button" data-membrane-action="${id}" ${opts}>${label}</button>`;
const countTicks = k => k+' '+(k===1n?'tick':'ticks');
const eqLabel = (n,power) => {
  if(n===0n) return '0 units';
  if(n===1n) return '1 unit';
  if(n===2n) return '2 = 1 + 1';
  if(power?.exponent===1) return n+' = '+((n-1n)/2n)+' + 1 + '+((n-1n)/2n);
  return power ? n+' = '+power.base+superscript(power.exponent) : n+' units';
};

export function renderMembrane(host,ctx) {
  const n=BigInt(ctx.state.selected), X=BigInt(ctx.state.cutoff || 10n**BigInt(ctx.state.r));
  const power=powerOfPrime(n), odd=power?.exponent===1 && n!==2n, inside=n<=X, gap=X-n;
  const saved=ctx.state.cell?.membrane || {};
  const windowRange=nearbyRange(n,X), canZoom=windowRange[0]>0n || windowRange[1]<X;
  const zoomDefault=inside && X>1000n && (n*75n<X || gap*75n<X);
  let near=canZoom && (saved.rail==='near'||(saved.rail!=='whole'&&zoomDefault));
  let nucleus=odd && saved.nucleus===true;
  let measuring=saved.measuring===true;
  const frame=document.createElement('figure');
  frame.className='mem-figure';
  frame.setAttribute('aria-label','Selected integer on the prime membrane');
  host.replaceChildren(frame);
  let disposed=false, observer;
  const name=power?.exponent===1?'Prime cell':power?'Prime power':n>1n?'Composite':n===1n?'Unit':'Zero';
  const titleText=n.toString().length>13 ? name+' '+n : eqLabel(n,power);
  function persist() {
    ctx.state.cell={...ctx.state.cell,membrane:{rail:near?'near':'whole',nucleus,measuring}};
    ctx.save();
  }
  function paint() {
    const focus=frame.contains(document.activeElement)?document.activeElement.dataset.membraneAction:null;
    observer?.disconnect();
    const description=odd ? 'Two equal lobes enclose one central unit.' : n===2n ? 'The two units form a pair.' : power ? 'Its cell is a flat row. Its prime base is '+power.base+'.' : n>1n ? 'A flat row represents an integer with several distinct prime factors.' : n===1n ? 'One unit, the building block of a cell.' : 'Zero has no units.';
    const reciprocal = n>0n ? '1/'+n : '';
    const fullPower = power?.exponent>1 ? `<div><dt>Prime-power weight</dt><dd>log ${power.base}</dd></div>` : '';
    const weight=inside && n>0n ? fraction(gap,X*n) : null;
    const ticks=inside ? countTicks(gap) : countTicks(-gap)+' beyond 1';
    frame.innerHTML=`<figcaption class="mem-head"><div><h2>${titleText}</h2><p>${description}</p></div>
      ${odd?button('nucleus',nucleus?'Show whole cell':'Inspect nucleus',`aria-pressed="${nucleus}"`):''}</figcaption>
      <div class="mem-canvas"></div>
      <div class="mem-rail-tools"><span class="mem-rail-key"></span><div>
      ${canZoom?button('near',near?'Show full rail':'Nearby ticks',`aria-pressed="${near}"`):''}
      ${button('last','Last prime',X<=2n?'disabled':'')}</div></div>
      <dl class="mem-values"><div><dt>Epsilon address</dt><dd>${position(n,X)}</dd></div>
      <div><dt>${inside?'Distance to 1':'Outside the rail'}</dt><dd>${ticks}</dd></div>
      ${n>0n ? `<div><dt>${odd?'Nucleus fraction':'Reciprocal height'}</dt><dd>${reciprocal}</dd></div>` : ''}${fullPower}</dl>
      <details class="mem-reading" ${measuring?'open':''}><summary>Cell and ruler details</summary><p>Each tick spans 1/${X} of the full rail.</p>${weight!==null ?
        `<p>The rectangle runs from tick ${n} to the endpoint. Its width is ${gap}/${X} and its height is 1/${n}. Its area is <strong>(${gap}/${X}) × (1/${n}) = ${weight}</strong>. The drawing enlarges the vertical scale to show this height.${near && windowRange[1]<X?' Nearby ticks crops the rectangle to the visible part of the rail.':''}</p>` :
        n===0n ? '<p>The origin has no reciprocal height. The prime sum starts at positive integers.</p>' : `<p>This integer exceeds the cutoff of ${X}. Its term lies outside the sum.</p>`}${odd?button('lobe','Select lobe '+((n-1n)/2n)):''}</details>`;
    const canvas=frame.querySelector('.mem-canvas');
    function draw() {
      if(disposed||!canvas.isConnected)return;
      const w=Math.max(220,Math.round(canvas.clientWidth)),compact=w<500;
      const size=compact ? clamp(w*.54,158,184) : Math.min(330,w*.48);
      const margin=compact?20:34, width=w-2*margin;
      const [a,b]=near?windowRange:[0n,X];
      const railY=size+(compact?18:45), height=railY+(compact?49:55);
      const rail=railDrawing(a,b,X,margin,width,railY,inside?n:null);
      const cx=clamp(rail.marker??w/2,w*.44,w*.56), cy=size*.51;
      const rad=size*.38, gx=cx-size/2,gy=cy-size/2;
      const style=getComputedStyle(frame), val=(k,f)=>style.getPropertyValue(k).trim()||f;
      const dark=document.documentElement.dataset.theme==='dark';
      const ink={base:val('--paper','#f7faf7'),edge:val('--ink','#183730'),selection:val('--accent','#0e6e56'),nucleus:dark?'#f1b678':'#ad582b'};
      const colors=(ctx.state.cell?.palette && ctx.state.cell.palette!=='instrument')?ctx.state.cell.colors:tints;
      const glyph=membraneGlyph(n,size,ink,nucleus,colors);
      const mainLabel=near && a>0n? 'Tick '+a : a===0n?'0':String(a);
      const endLabel=b===X?'1': 'Tick '+b;
      const fmtEnd=(k,label) => k.toString().length>12 && label!=='1' && k!==0n ? (X-k<2000n ? '1 − '+(X-k)+' ticks' : k===a?'−'+(n-a)+' ticks':'+'+(b-n)+' ticks') :label;
      let join='',span='',selected='',area='';
      if(rail.marker!==null) {
        const px=rail.marker, ex=margin+width;
        const startY=nucleus?cy+size*.055 : (power?.exponent===1?cy+rad:cy+(n>0n?Math.min(rad,rad/Math.max(1,Number(n))):16));
        join=`<path class="mem-leader" d="M${cx} ${startY+3} V${railY-(compact?26:37)} L${px} ${railY-13} V${railY}"/>`;
        const tickName=String(n).length<=11?'Tick '+n:gap<10000n?'End − '+gap:'Selected tick';
        const labelWidth=tickName.length*7.5+12;
        const alignLeft=w-px<labelWidth || (px<cx && px>labelWidth), labelX=px+(alignLeft?-8:8);
        selected=`<circle class="mem-pin-halo" cx="${px}" cy="${railY}" r="6"/><circle class="mem-pin" cx="${px}" cy="${railY}" r="3"/><text class="mem-selected-label" x="${labelX}" y="${railY-13}" text-anchor="${alignLeft?'end':'start'}">${tickName}</text>`;
        if(b===X && gap>0n && ex-px>.75) {
          span=`<path class="mem-tail" d="M${px} ${railY+17}v5 H${ex}v-5"/>`;
          if(ex-px>(compact?74:105) && String(gap).length<8) span+=`<text class="mem-small mem-measure" x="${(px+ex)/2}" y="${railY+38}" text-anchor="middle">${countTicks(gap)}</text>`;
        }
        if(measuring && n>0n && gap>0n && ex-px>.75) {
          const h=compact?28:38;
          area=`<rect class="mem-area" x="${px}" y="${railY-h}" width="${ex-px}" height="${h}"><title>Reciprocal height 1/${n}; full width ${gap}/${X}.${b<X?' Only the visible part of the width is shown.':''}</title></rect>`;
        }
      } else if(!inside) join=`<text x="${w/2}" y="${railY-12}" class="mem-small" text-anchor="middle">Selected integer is beyond this rail</text>`;
      let note='';
      if(w>=520 && odd && !nucleus) {
        const tx=cx+rad+20, dist=w-tx;
        if(dist>75) note=`<path class="mem-mark-guide" d="M${cx+2} ${cy-3} L${cx+rad*.62} ${cy-rad*.7} H${tx-5}"/><text class="mem-small" x="${tx}" y="${cy-rad*.7+4}">Nucleus</text><text class="mem-small mem-muted" x="${tx}" y="${cy-rad*.7+20}">1 unit</text>`;
      }
      const desc=`${name} ${n}, ${nucleus?'nucleus enlarged':'cell enlarged'}. Address ${position(n,X)}, ${ticks}.`;
      canvas.innerHTML=`<svg class="mem-svg" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${desc}" viewBox="0 0 ${w} ${height}" width="${w}" height="${height}">
        <defs><pattern id="mem-grid" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".8" fill="var(--grid)"/></pattern></defs>
        <rect width="${w}" height="${height}" fill="var(--paper)"/><rect width="${w}" height="${height}" fill="url(#mem-grid)"/>
        <path class="mem-axis-guide" d="M${margin} ${cy}H${w-margin}"/>${area}${join}
        <svg x="${gx}" y="${gy}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" overflow="hidden" aria-hidden="true">${glyph}</svg>${note}
        <path class="mem-axis" d="M${margin} ${railY}H${w-margin}"/>${rail.marks}${span}${selected}
        <text class="mem-end" x="${margin}" y="${railY+46}">${fmtEnd(a,mainLabel)}</text><text class="mem-end" x="${w-margin}" y="${railY+46}" text-anchor="end">${fmtEnd(b,endLabel)}</text></svg>`;
      frame.querySelector('.mem-rail-key').textContent=rail.label;
    }
    draw();
    frame.querySelector('.mem-reading').ontoggle=event=>{
      if(disposed || !event.currentTarget.isConnected || measuring===event.currentTarget.open)return;
      measuring=event.currentTarget.open; persist(); draw();
    };
    if(typeof ResizeObserver!=='undefined') {observer=new ResizeObserver(draw);observer.observe(canvas);}
    if(focus)frame.querySelector('[data-membrane-action="'+focus+'"]')?.focus({preventScroll:true});
  }
  frame.addEventListener('click',event=>{
    const target=event.target.closest('[data-membrane-action],[data-pulse],[data-cell-path]');
    if(!target)return;
    if(target.dataset.pulse){ctx.select(target.dataset.pulse);return;}
    if(target.dataset.membraneAction==='lobe' || (odd && target.dataset.cellPath && /^[LR]/.test(target.dataset.cellPath))){
      ctx.select(String((n-1n)/2n)); return;
    }
    if(target.hasAttribute('data-cell-path')){
      if(target.dataset.cellPath!=='N')return;
      nucleus=!nucleus;persist();paint();return;
    }
    if(target.dataset.membraneAction==='nucleus')nucleus=!nucleus;
    else if(target.dataset.membraneAction==='near')near=!near;
    else if(target.dataset.membraneAction==='last') {
      const p=previousPrime(X); if(p!==null)ctx.select(String(p));return;
    }
    persist();paint();
  });
  paint();
  return ()=>{disposed=true;observer?.disconnect();};
}
