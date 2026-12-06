import { membraneGlyph } from './cells.js';
import { isPrime, previousPrime } from './math.js';
import { powerOfPrime } from './term-reading.js';

const tints = ['#4f8f7e','#709c8d','#53897c','#78a29a','#518c80','#80789c','#ad8450'];
const gcd = (a,b) => { while (b) [a,b] = [b,a % b]; return a; };
const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
const superscript = n => String(n).replace(/\d/g, digit=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[digit]);

function fraction(n,d) {
  const g = gcd(n<0n?-n:n,d);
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

function saveMembrane(ctx,values) {
  const cell=ctx.state.cell || {};
  ctx.state.cell={...cell,membrane:{...cell.membrane,...values}};
  ctx.save();
}

function openDetails(frame,title,content) {
  const existing=frame.querySelector('dialog');
  if(existing?.open)return;
  const opener=document.activeElement, dialog=document.createElement('dialog');
  dialog.className='mem-dialog';
  dialog.setAttribute('aria-label',title);
  dialog.innerHTML=`<header><h2>${title}</h2><button type="button" autofocus>Close</button></header><div class="mem-dialog-body">${content}</div>`;
  frame.append(dialog);
  dialog.querySelector('header button').onclick=()=>dialog.close();
  dialog.onclose=()=>{dialog.remove();if(opener?.isConnected)opener.focus({preventScroll:true});};
  dialog.addEventListener('click',event=>{
    if(event.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
  });
  dialog.showModal();
}

export function renderMembrane(host,ctx) {
  const n=BigInt(ctx.state.selected), X=BigInt(ctx.state.cutoff || 10n**BigInt(ctx.state.r));
  const power=powerOfPrime(n), odd=power?.exponent===1 && n!==2n, inside=n<=X, gap=X-n;
  const saved=ctx.state.cell?.membrane || {};
  const windowRange=nearbyRange(n,X), canZoom=windowRange[0]>0n || windowRange[1]<X;
  const zoomDefault=inside && X>1000n && (n*75n<X || gap*75n<X);
  let near=canZoom && (saved.rail==='near'||(saved.rail!=='whole'&&zoomDefault));
  let nucleus=odd && saved.nucleus===true;
  let toScale=saved.toScale===true && inside;
  const frame=document.createElement('figure');
  frame.className='mem-figure';
  frame.setAttribute('aria-label','Selected integer on the prime membrane');
  host.replaceChildren(frame);
  let disposed=false, observer;
  const name=power?.exponent===1?'Prime cell':power?'Prime power':n>1n?'Composite':n===1n?'Unit':'Zero';
  const titleText=n.toString().length>8 ? name : eqLabel(n,power);
  function persist() {
    saveMembrane(ctx,{rail:near?'near':'whole',nucleus,toScale});
  }
  function showDetails() {
    const h=(n-1n)/2n, address=position(n,X), weight=n>0n && inside?fraction(gap,X*n):null;
    const kind=odd?'The central unit is the nucleus.':n===2n?'The first prime has two equal units.':power?'This prime power has a prime base of '+power.base+' and a von Mangoldt weight of log '+power.base+'.':n>1n?'This composite has multiple distinct prime factors. Its tick has no prime pulse.':n===1n?'One is a single unit. Its tick has no prime pulse.':'The origin has no reciprocal height.';
    const halves=odd?`<p>On a full membrane with ${X} steps, the ${n}-cell spans ${address}. Its widths are ${position(h,X)} + ${position(1n,X)} + ${position(h,X)}. The same central unit occupies 1/${n} of a unit-width cell.</p>`:'';
    const areas=weight!==null?`<dl class="mem-detail-values"><div><dt>Rectangle height</dt><dd>1/${n}</dd></div><div><dt>Origin to tick</dt><dd>(${n}/${X}) × (1/${n}) = ${fraction(1n,X)}</dd></div><div><dt>Tick to endpoint</dt><dd>(${gap}/${X}) × (1/${n}) = ${weight}</dd></div></dl><p>These areas use the reciprocal height. The vertical scale is enlarged. Proof models apply their own weights and conditions.</p>`:n>X?`<p>Tick ${n} lies ${countTicks(n-X)} beyond the endpoint. A pulse at this address cannot split the visible membrane.</p>`:'<p>A reciprocal rectangle requires a positive integer.</p>';
    openDetails(frame,'Cell and ruler details',`<p><strong>${name} ${n}</strong>. ${kind} A tick indexes a position. Consecutive ticks are one grid step apart, ε = ${fraction(1n,X)}. A prime pulse occurs at a prime tick.</p><p>Address ${address}. ${inside?'Distance to the endpoint is '+position(gap,X)+' ('+countTicks(gap)+').':''}</p>${halves}${areas}<p>${frame.dataset.railKey || ''}</p><div class="mem-detail-actions">${inside?button('scale',toScale?'Enlarge cell':'Draw cell to ruler scale'):''}${odd?button('nucleus',nucleus?'Show whole cell':'Inspect nucleus')+button('lobe','Select lobe '+h):''}${ctx.openPane?button('copies','Compare copies'):''}</div>`);
  }
  function paint() {
    const focus=frame.querySelector('dialog')?.contains(document.activeElement)?'details':frame.contains(document.activeElement)?document.activeElement.dataset.membraneAction:null;
    observer?.disconnect();
    const weight=inside && n>0n ? fraction(gap,X*n) : null;
    const ticks=inside ? countTicks(gap) : countTicks(-gap)+' beyond 1';
    const grid=/^10+$/.test(String(X))?'10'+superscript(String(X).length-1):'X';
    const rightFormula=String(gap).length<7?gap+'/(k·'+grid+')':'1/k − 1/'+grid;
    const areaValue=(label,value,compact)=>value.length<=18 ? value : button('details',`<span class="mem-exact-long">${value}</span><span class="mem-exact-compact">${compact}</span>`,`class="mem-exact" aria-label="Read exact ${label}, ${value}" aria-haspopup="dialog"`);
    frame.innerHTML=`<figcaption class="mem-head"><h2>${titleText}</h2>${button('details','Ruler details','aria-haspopup="dialog"')}</figcaption>
      <div class="mem-canvas"></div>
      <dl class="mem-values">${weight===null?`<div><dt>${inside?'Origin':'Outside the membrane'}</dt><dd>${inside?'No reciprocal at 0':ticks}</dd></div>`:`<div><dt>Left area</dt><dd>${areaValue('left area',fraction(1n,X),'1/'+grid)}</dd></div><div><dt>Right area</dt><dd>${areaValue('right area',weight,rightFormula)}</dd></div>`}</dl>
      <div class="mem-rail-tools">${canZoom?button('near',near?'Full ruler':'Nearby ticks',`aria-pressed="${near}"`):''}${button('last','Last prime',X<=2n?'disabled':'')}${ctx.openPane?button('copies','Compare copies'):''}</div>`;
    const canvas=frame.querySelector('.mem-canvas'), pane=host.closest('.work-pane');
    const inspector=pane?.querySelector('.field-inspector');
    function draw() {
      if(disposed||!canvas.isConnected)return;
      const w=Math.max(220,Math.round(canvas.clientWidth)),compact=w<500;
      const stacked=pane && getComputedStyle(pane).flexDirection==='column' && getComputedStyle(pane).display==='flex';
      const controls=['.mem-head','.mem-values','.mem-rail-tools'].reduce((sum,sel)=>sum+frame.querySelector(sel).offsetHeight,0);
      const available=(pane?.clientHeight || window.innerHeight*.7)-controls-(compact?47:69)-(stacked && inspector?inspector.offsetHeight:0)-3;
      const size=clamp(Math.floor(available),54,Math.min(compact?350:480,w*.83));
      const margin=compact?20:34, width=w-2*margin;
      const [a,b]=near?windowRange:[0n,X];
      const railY=size+(compact?13:25), height=railY+(compact?34:44);
      const rail=railDrawing(a,b,X,margin,width,railY,inside?n:null);
      const cx=clamp(rail.marker??w/2,w*.44,w*.56), cy=size*.51;
      const rad=size*.38, gx=cx-size/2,gy=cy-size/2;
      const style=getComputedStyle(frame), val=(k,f)=>style.getPropertyValue(k).trim()||f;
      const dark=document.documentElement.dataset.theme==='dark';
      const ink={base:val('--paper','#f7faf7'),edge:val('--ink','#183730'),selection:val('--accent','#0e6e56'),nucleus:dark?'#f1b678':'#ad582b'};
      const colors=(ctx.state.cell?.palette && ctx.state.cell.palette!=='instrument')?ctx.state.cell.colors:tints;
      let glyph=`<svg x="${gx}" y="${gy}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" overflow="hidden" aria-hidden="true">${membraneGlyph(n,size,ink,nucleus,colors)}</svg>`;
      const mainLabel=near && a>0n? 'Tick '+a : a===0n?'0':String(a);
      const endLabel=b===X?'1': 'Tick '+b;
      const fmtEnd=(k,label) => k.toString().length>12 && label!=='1' && k!==0n ? (X-k<2000n ? '1 − '+(X-k)+' ticks' : k===a?'−'+(n-a)+' ticks':'+'+(b-n)+' ticks') :label;
      let join='',span='',selected='',area='';
      if(toScale && inside) {
        const h=(n-1n)/2n, range=odd?[[0n,h,'L'],[h,h+1n,'N'],[h+1n,n,'R']]:[[0n,n,'']];
        glyph=range.map(([from,to,path])=>{
          const left=rail.map(from<a?a:from), right=rail.map(to>b?b:to);
          if(right<=left)return '';
          return `<rect data-cell-path="${path}" class="mem-band mem-band-${path}" x="${left}" y="${cy-8}" width="${right-left}" height="16"><title>${to-from} units, membrane width ${fraction(to-from,X)}</title></rect>`;
        }).join('')+`<text class="mem-small" x="${margin}" y="${cy-17}">Cell at membrane scale</text>`;
      }
      if(rail.marker!==null) {
        const px=rail.marker, ex=margin+width;
        const startY=nucleus?cy+size*.055 : (power?.exponent===1?cy+rad:cy+(n>0n?Math.min(rad,rad/Math.max(1,Number(n))):16));
        join=toScale?`<path class="mem-leader" d="M${px} ${cy+9} V${railY}"/>`:`<path class="mem-leader" d="M${cx} ${startY+3} V${railY-(compact?23:32)} L${px} ${railY-13} V${railY}"/>`;
        const tickName=String(n).length<=11?(power?.exponent===1?'Pulse ':'Tick ')+n:gap<10000n?'End − '+gap:'Selected tick';
        const labelWidth=tickName.length*7.5+12;
        const alignLeft=w-px<labelWidth || (px<cx && px>labelWidth), labelX=px+(alignLeft?-8:8);
        selected=`<circle class="mem-pin-halo" cx="${px}" cy="${railY}" r="6"/><circle class="mem-pin" cx="${px}" cy="${railY}" r="3"/><text class="mem-selected-label" x="${labelX}" y="${railY-13}" text-anchor="${alignLeft?'end':'start'}">${tickName}</text>`;
        if(b===X && gap>0n && ex-px>.75) {
          span=`<path class="mem-tail" d="M${px} ${railY+9}v4 H${ex}v-4"/>`;
          if(ex-px>(compact?80:112) && String(gap).length<8) span+=`<text class="mem-small mem-measure" x="${(px+ex)/2}" y="${railY+30}" text-anchor="middle">${countTicks(gap)}</text>`;
        }
        if(n>0n) {
          const h=compact?24:32;
          area=`<rect class="mem-area-left" x="${margin}" y="${railY-h}" width="${px-margin}" height="${h}"><title>Origin to tick, full area ${fraction(1n,X)}</title></rect><rect class="mem-area" x="${px}" y="${railY-h}" width="${Math.max(0,ex-px)}" height="${h}"><title>Tick to endpoint, full area ${weight}</title></rect>`;
          area+=`<path class="mem-mark-guide" d="M${margin-4} ${railY-h}h-4v${h}h4"/><text class="mem-small" x="${margin}" y="${railY-h-5}">Height 1/${String(n).length<=7?n:'k'}</text>`;
        }
      } else if(!inside) join=`<text x="${w/2}" y="${railY-12}" class="mem-small" text-anchor="middle">Selected integer is beyond this rail</text>`;
      let note='';
      if(w>=520 && odd && !nucleus && !toScale) {
        const tx=cx+rad+20, dist=w-tx;
        if(dist>75) note=`<path class="mem-mark-guide" d="M${cx+2} ${cy-3} L${cx+rad*.62} ${cy-rad*.7} H${tx-5}"/><text class="mem-small" x="${tx}" y="${cy-rad*.7+4}">Nucleus</text><text class="mem-small mem-muted" x="${tx}" y="${cy-rad*.7+20}">1 unit</text>`;
      }
      const desc=`${name} ${n}, ${toScale?'cell at membrane scale':nucleus?'nucleus enlarged':'cell enlarged'}. Address ${position(n,X)}, ${ticks}. ${weight===null?'':`Left area ${fraction(1n,X)}, right area ${weight}.`}`;
      canvas.innerHTML=`<svg class="mem-svg" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${desc}" viewBox="0 0 ${w} ${height}" width="${w}" height="${height}">
        <defs><pattern id="mem-grid" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".8" fill="var(--grid)"/></pattern></defs>
        <rect width="${w}" height="${height}" fill="var(--paper)"/><rect width="${w}" height="${height}" fill="url(#mem-grid)"/>
        <path class="mem-axis-guide" d="M${margin} ${cy}H${w-margin}"/>${area}${join}
        ${glyph}${note}
        <path class="mem-axis" d="M${margin} ${railY}H${w-margin}"/>${rail.marks}${span}${selected}
        <text class="mem-end" x="${margin}" y="${railY+30}">${fmtEnd(a,mainLabel)}</text><text class="mem-end" x="${w-margin}" y="${railY+30}" text-anchor="end">${fmtEnd(b,endLabel)}</text></svg>`;
      frame.dataset.railKey=rail.label+(near?' The ruler shows a cropped interval. The readouts give the full areas.':'');
    }
    draw();
    if(typeof ResizeObserver!=='undefined') {
      observer=new ResizeObserver(draw);observer.observe(canvas);
      if(pane)observer.observe(pane);
      if(inspector)observer.observe(inspector);
    }
    if(focus)frame.querySelector('[data-membrane-action="'+focus+'"]')?.focus({preventScroll:true});
  }
  frame.addEventListener('click',event=>{
    const target=event.target.closest('[data-membrane-action],[data-pulse],[data-cell-path]');
    if(!target)return;
    const action=target.dataset.membraneAction;
    if(action==='details'){showDetails();return;}
    if(action==='copies'){ctx.openPane?.('copies');return;}
    if(target.dataset.pulse){ctx.select(target.dataset.pulse);return;}
    if(target.dataset.membraneAction==='lobe' || (odd && target.dataset.cellPath && /^[LR]/.test(target.dataset.cellPath))){
      ctx.select(String((n-1n)/2n)); return;
    }
    if(target.hasAttribute('data-cell-path')){
      if(target.dataset.cellPath!=='N')return;
      nucleus=!nucleus;toScale=false;persist();paint();return;
    }
    if(action==='scale'){toScale=!toScale;if(toScale){nucleus=false;near=false;}}
    else if(action==='nucleus'){nucleus=!nucleus;toScale=false;}
    else if(target.dataset.membraneAction==='near')near=!near;
    else if(target.dataset.membraneAction==='last') {
      const p=previousPrime(X); if(p!==null)ctx.select(String(p));return;
    }
    persist();paint();
  });
  paint();
  return ()=>{disposed=true;observer?.disconnect();};
}

export function renderCopies(host,ctx) {
  const k=BigInt(ctx.state.selected), X=BigInt(ctx.state.cutoff || 10n**BigInt(ctx.state.r));
  const frame=document.createElement('section');
  frame.className='mem-copies';
  frame.setAttribute('aria-label','Compare copies');
  host.replaceChildren(frame);
  if(k===0n) {
    frame.innerHTML='<h2>Compare copies</h2><p>The origin has no reciprocal width. Select a positive tick to compare its cell unit with a grid step.</p>';
    return ()=>{};
  }
  const saved=ctx.state.cell?.membrane || {};
  let m=saved.copyOwner===String(k) && /^\d{1,25}$/.test(saved.copyCount || '') ? BigInt(saved.copyCount):1n;
  if(m<1n || m>k)m=1n;
  let membrane=saved.copyScale==='membrane', fit=saved.copyFit===true;
  const power=powerOfPrime(k), odd=power?.exponent===1 && k!==2n;
  const unitName=odd?'Nucleus':'Cell unit';
  const large=String(k).length>11;
  const formId='mem-copy-count';
  frame.innerHTML=`<header class="mem-head"><h2>Compare copies</h2>${button('explain','How it works','aria-haspopup="dialog"')}</header>
    <div class="mem-copy-scale"><label for="mem-copy-scale">Cell scale</label><select id="mem-copy-scale"><option value="unit">Unit-width cell</option><option value="membrane">Membrane scale</option></select>${button('fit','Fit rows')}</div>
    <div class="mem-copy-chart" role="group"></div><div class="mem-copy-difference" aria-live="polite"></div>
    <form class="mem-copy-controls"><label for="${formId}">Copies</label><input id="${formId}" aria-label="Number of copies" inputmode="numeric" pattern="[0-9]+" autocomplete="off" maxlength="25" required>
    ${button('decrement','−','aria-label="Remove one copy"')}${button('increment','+','aria-label="Add one copy"')}
    ${button('one','1','aria-label="Use one copy"')}${button('all',large?'All':String(k),'aria-label="Use all '+k+' copies"')}<button type="submit" class="mem-apply">Apply count</button></form>
    <div class="mem-copy-outcome"><p></p>${ctx.openPane?button('lifts','See theta lifts →'):''}</div>`;
  const select=frame.querySelector('select'), input=frame.querySelector('input'), chart=frame.querySelector('.mem-copy-chart');
  select.value=membrane?'membrane':'unit';
  input.value=String(m);
  function save() {saveMembrane(ctx,{copyOwner:String(k),copyCount:String(m),copyScale:membrane?'membrane':'unit',copyFit:fit});}
  function draw() {
    const d=membrane?X:k, top=fraction(m,d), bottom=fraction(m,X);
    const change=membrane?0n:m*(X-k);
    const diff=fraction(change,k*X), steps=fraction(change,k);
    const w=Math.max(190,chart.clientWidth), left=13, right=w-13, span=right-left;
    const short=w<=580 && window.innerHeight<=700;
    const barTop=short?8:12, barBottom=short?37:56, axisY=short?27:40, chartH=short?53:78;
    // Both rows always share one horizontal unit. The full ruler stays fixed as copies accumulate.
    const longest=d<X?d:X;
    const axisNum=fit?m:(k>X?k:1n), axisDen=fit?longest:(k>X?X:1n);
    const endPx=den=>left+span*Number(m*axisDen)/Number(den*axisNum);
    const topPx=endPx(d), bottomPx=endPx(X), deltaPx=Math.abs(topPx-bottomPx);
    const stride=(m+47n)/48n;
    function bar(den,y,end,which) {
      let marks='';
      for(let j=stride;j<m;j+=stride) {
        const x=left+span*Number(j*axisDen)/Number(den*axisNum);
        if(x-left>=2 && end-x>=2)marks+=`<path d="M${x} ${y-3}v6"/>`;
      }
      return `<g class="mem-copy-${which}"><path class="mem-copy-track" d="M${left} ${y}H${right}"/><path class="mem-copy-bar" d="M${left} ${y}H${end}"/><g class="mem-copy-divisions">${marks}</g><path class="mem-copy-cap" d="M${end} ${y-5}v10"/></g>`;
    }
    const axisLabel=fraction(axisNum,axisDen);
    const countLabel=short && String(m).length>10?'m':String(m);
    const unit=large?'k':String(k), grid=String(X).length>11?'X':String(X);
    const exact=(label,value,formula)=>short && value.length>18?button('explain',formula,`class="mem-exact" aria-label="Read exact ${label}, ${value}" aria-haspopup="dialog"`):value;
    const bracket=deltaPx>=1?`<path class="mem-tail" d="M${Math.min(topPx,bottomPx)} ${barBottom+8}v4H${Math.max(topPx,bottomPx)}v-4"/>`:'';
    chart.setAttribute('aria-label',`${m} copies. ${unitName} row ends at ${top}, grid row at ${bottom}. Signed difference ${diff}. Ruler from 0 to ${axisLabel}.`);
    chart.innerHTML=`<div class="mem-row-label"><span>${unitName} × ${countLabel}</span><output>${exact('cell row',top,countLabel+'/'+(membrane?grid:unit))}</output></div>
      <svg class="mem-copy-svg" aria-hidden="true" viewBox="0 0 ${w} ${chartH}" style="height:${chartH}px"><path class="mem-copy-origin" d="M${left} ${barTop-5}V${barBottom+5}"/><text x="${left+3}" y="${axisY}">0</text><text x="${right}" y="${axisY}" text-anchor="end">${axisLabel.length<=20?axisLabel:'Ruler end'}</text>${bar(d,barTop,topPx,'top')}${bar(X,barBottom,bottomPx,'bottom')}${bracket}</svg>
      <div class="mem-row-label mem-copy-grid-label"><span>Grid step × ${countLabel}</span><output>${exact('grid row',bottom,countLabel+'/'+grid)}</output></div>`;
    frame.querySelector('.mem-copy-difference').innerHTML=`<span>Difference</span><strong>${exact('difference',diff,'m(1/k − 1/X)')}</strong><span>${exact('grid steps',steps,'m(X − k)/k')} ${steps==='1'?'grid step':'grid steps'}</span>`;
    const gap=k<X?X-k:k-X;
    const total=String(gap).length>12?(k<X?'X − k':'k − X'):String(gap);
    const when=large?'With all copies':'At '+k+' '+(k===1n?'copy':'copies');
    const sentence=membrane?(short?'The rows align at every count. Each unit is one grid step.':'At membrane scale each unit spans one grid step. The two rows line up at every count.'):k===X?'Here the tick equals the endpoint. Both unit widths already equal one grid step.':short?
      `${when}, the ${k<X?'cell':'grid'} row leads by ${total} grid ${gap===1n?'step':'steps'}.`:
      `Each copy adds 1/${unit} − 1/${grid}. ${when}, the ${k<X?'cell':'grid'} row leads by ${total} grid ${gap===1n?'step':'steps'}.`;
    frame.querySelector('.mem-copy-outcome p').textContent=sentence;
    const fitButton=frame.querySelector('.mem-copy-scale [data-membrane-action="fit"]');
    fitButton.textContent=fit?'Full ruler':'Fit rows';
    fitButton.setAttribute('aria-pressed',String(fit));
    for(const action of ['decrement','one'])frame.querySelector('[data-membrane-action="'+action+'"]').disabled=m===1n;
    for(const action of ['increment','all'])frame.querySelector('[data-membrane-action="'+action+'"]').disabled=m===k;
  }
  function setCount(value) {
    m=value<1n?1n:value>k?k:value;
    input.setCustomValidity('');input.value=String(m);save();draw();
  }
  function commit() {
    const raw=input.value.trim();
    if(!/^\d{1,25}$/.test(raw) || BigInt(raw)<1n || BigInt(raw)>k) {
      input.setCustomValidity('Enter a whole number from 1 to '+k+'.');input.reportValidity();return;
    }
    setCount(BigInt(raw));
  }
  input.oninput=()=>input.setCustomValidity('');
  input.onchange=commit;
  frame.querySelector('form').onsubmit=event=>{event.preventDefault();commit();};
  select.onchange=()=>{membrane=select.value==='membrane';save();draw();};
  frame.addEventListener('click',event=>{
    const action=event.target.closest('[data-membrane-action]')?.dataset.membraneAction;
    if(action==='one')setCount(1n);
    else if(action==='all')setCount(k);
    else if(action==='increment')setCount(m+1n);
    else if(action==='decrement')setCount(m-1n);
    else if(action==='fit'){
      fit=!fit;save();frame.querySelector('dialog')?.close();draw();
    } else if(action==='lifts')ctx.openPane?.('lifts');
    else if(action==='explain'){
      const part=odd?'The central nucleus':k===1n?'The single unit':'One of the cell’s '+k+' units';
      const first=membrane?fraction(1n,X):fraction(1n,k);
      const change=membrane?0n:m*(X-k);
      openDetails(frame,'Comparing two lengths',`<p>The copy count is m = ${m}, the selected tick is k = ${k}, and the grid endpoint is X = ${X}.</p><p>${part} spans 1/${k} of a unit-width cell. Draw that cell at its membrane width, ${fraction(k,X)}, and its unit spans (1/${k}) × (${k}/${X}) = ${fraction(1n,X)}. A grid step stays ${fraction(1n,X)} in either drawing.</p><dl class="mem-detail-values"><div><dt>Top row</dt><dd>${m} × ${first} = ${fraction(m,membrane?X:k)}</dd></div><div><dt>Bottom row</dt><dd>${m} × 1/${X} = ${fraction(m,X)}</dd></div><div><dt>Top minus bottom</dt><dd>${fraction(change,k*X)} = ${fraction(change,k)} grid steps</dd></div></dl>
      <p>${membrane?'On the membrane scale both rows line up for every count.':'Each copy adds the same signed difference. At '+k+' copies the unit-width cell row reaches 1.'} ${k>X?'The selected tick is outside the membrane. The signed difference is negative on the unit-cell scale.':''} ${power?.exponent===1?'':power?'A prime power has a reciprocal arithmetic height. Its cell is a row of units.':'This comparison measures ordinary units. The selected tick has no prime pulse.'}</p>
      <p>Both rows share a ruler. ${fit?'It is fitted to the longer row at this count.':'Its scale stays fixed as copies are added.'} At most 48 subdivisions are drawn per row. The readouts retain the exact fractions.</p><div class="mem-detail-actions">${button('fit',fit?'Restore fixed ruler':'Fit ruler to current rows')}${ctx.openPane?button('lifts','Compare with theta lifts'):''}</div>`);
    }
  });
  draw();
  const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(draw);
  observer?.observe(chart);
  return ()=>observer?.disconnect();
}
