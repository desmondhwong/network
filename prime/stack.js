import { MAX_INTEGER } from './math.js';
const lengths={size:96,groups:96,step:128,ticks:2048};
const allowed={size:/^\d*$/,groups:/^\d*$/,step:/^[\d./ \t]*$/,ticks:/^[\d,;\s]*$/};

function fraction(n,d=1n) {
  let a=n<0n?-n:n,b=d;
  while(b)[a,b]=[b,a%b];
  return {n:n/a,d:d/a};
}
const times=(q,m)=>fraction(q.n*m,q.d);
const divide=(q,m)=>fraction(q.n,q.d*m);
const plus=(a,b)=>fraction(a.n*b.d+b.n*a.d,a.d*b.d);
const print=q=>q.d===1n?String(q.n):q.n+'/'+q.d;
function positive(text,label) {
  if(text.length>lengths.size)throw new RangeError('Counts support up to 96 decimal digits.');
  if(!/^\d+$/.test(text.trim()) || BigInt(text.trim())<1n)throw new RangeError('Enter a positive whole number for '+label+'.');
  return BigInt(text.trim());
}
function increment(text) {
  if(text.length>lengths.step)throw new RangeError('Use at most 128 characters for the rounding increment.');
  const source=text.trim(), ratio=source.match(/^(\d+)\s*\/\s*(\d+)$/);
  if(ratio && BigInt(ratio[1])>0n && BigInt(ratio[2])>0n)return fraction(BigInt(ratio[1]),BigInt(ratio[2]));
  if(/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(source)){
    const [whole,dec='']=source.split('.');
    const n=BigInt((whole||'0')+dec), d=10n**BigInt(dec.length);
    if(n>0n)return fraction(n,d);
  }
  throw new RangeError('Enter a positive rounding increment, such as 1, 0.1, or 1/4.');
}
function rounded(q,interval) {
  const sign=q.n<0n?-1n:1n;
  const n=sign*q.n*interval.d,d=q.d*interval.n;
  return times(interval,sign*((2n*n+d)/(2n*d)));
}
function measurement(X,quantity,groups,step,membrane) {
  let groupGap=fraction(0n),groupRounded=fraction(0n),items=0n;
  for(const [tick,count] of quantity){
    const gap=fraction(membrane?0n:X-tick,tick);
    groupGap=plus(groupGap,times(gap,count));
    groupRounded=plus(groupRounded,times(rounded(gap,step),count));
    items+=count;
  }
  const totalItems=items*groups,totalGap=times(groupGap,groups);
  const once=rounded(totalGap,step),separate=times(groupRounded,groups);
  return {items,totalItems,groupGap,totalGap,normalized:divide(totalGap,X),
    mean:divide(totalGap,totalItems),once,separate,onceMean:divide(once,totalItems),
    separateMean:divide(separate,totalItems),onceBound:divide(step,2n*totalItems),singleBound:divide(step,2n)};
}
function groupDiagram(total,groups) {
  const reversed=total.n<0n;
  const length=total.n===0n?0:100;
  const line=(percent,y,cls)=>{
    const x=reversed?100:0,end=x+(reversed?-percent:percent);
    return '<line x1="'+x+'" x2="'+end+'" y1="'+y+'" y2="'+y+'" class="'+cls+'"/>';
  };
  const one=length/Number(groups);
  let divisions='';
  if(groups<=20n && length)for(let j=1n;j<groups;j++){
    const x=Number(j)*100/Number(groups);
    divisions+='<line x1="'+x+'" x2="'+x+'" y1="5" y2="11" class="stack-division"/>';
  }
  return `<div class="stack-bars" role="img" aria-label="One group and ${groups} groups shown on the same scale. ${reversed?'Negative differences extend left.':''}"><span>One group</span><svg aria-hidden="true" viewBox="0 0 100 16" preserveAspectRatio="none">${line(100,8,'stack-track')}${line(one,8,'stack-line')}</svg><span>All groups</span><svg aria-hidden="true" viewBox="0 0 100 16" preserveAspectRatio="none">${line(100,8,'stack-track')}${line(length,8,'stack-line')}${divisions}</svg></div>`;
}

export function renderStack(host,ctx) {
  const state=ctx.state, k=BigInt(state.selected), X=BigInt(state.cutoff), membrane=state.scene?.scale==='membrane';
  const selectedCount=String(state.scene?.copies || '1'), old=state.cell?.stack || {};
  const same=old.owner===String(k);
  const frame=document.createElement('section');frame.className='group-measure';
  frame.setAttribute('aria-label','Stack and measure');
  frame.innerHTML=`<style>
    .group-measure {margin-block:1rem 0;border-block-start:1px solid var(--line);padding-block-start:.65rem;color:var(--ink);min-width:0;overflow-wrap:anywhere}
    .group-measure h3,.group-measure h4 {margin:.15rem 0 .45rem;font-weight:650}
    .group-measure p {margin:.35rem 0;line-height:1.4}
    .group-measure * {box-sizing:border-box}
    .group-measure .stack-bars {display:grid;grid-template-columns:max-content minmax(0,1fr);align-items:center;gap:1px 8px}
    .group-measure .stack-bars svg {width:100%;height:16px}
    .group-measure .stack-track {stroke:var(--line);stroke-width:1}
    .group-measure .stack-line {stroke:var(--accent);stroke-width:6}
    .group-measure .stack-division {stroke:var(--surface);stroke-width:1;vector-effect:non-scaling-stroke}
    .group-measure .stack-fields {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,9rem),1fr));gap:.45rem .6rem;margin-block:.65rem}
    .group-measure label {display:grid;align-content:start;gap:3px;font-weight:500}
    .group-measure input,.group-measure select {min-width:0;width:100%;font:inherit}
    .group-measure [hidden] {display:none!important}
    .group-measure table {border-collapse:collapse;width:100%;table-layout:fixed;text-align:start;margin:.55rem 0}
    .group-measure th,.group-measure td {text-align:start;vertical-align:top;border-block-end:1px solid var(--line);padding:.3rem .35rem .3rem 0;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
    .group-measure th {font-weight:600}
    .group-measure :is(th,td):first-child {width:38%}
    .group-measure .stack-summary {border-block-start:1px solid var(--line);padding-block-start:.4rem}
    .group-measure .stack-error {color:var(--ink);font-weight:600}
    .group-measure summary {color:var(--accent);cursor:pointer}
  </style>
  <h3>Stack and measure</h3><p class="stack-scale"></p>
  <div class="stack-fields">
    <label>Group contents<select name="kind"><option value="same">Identical ticks</option><option value="mixed">Mixed ticks</option></select></label>
    <label data-stack-input="same">Copies in one group<input name="size" type="text" inputmode="numeric" autocomplete="off"></label>
    <label data-stack-input="mixed">Ticks in one group<input name="ticks" type="text" placeholder="7, 11, 13" autocomplete="off"></label>
    <label>Number of groups<input name="groups" type="text" inputmode="numeric" autocomplete="off"></label>
    <label>Rounding increment (steps)<input name="step" type="text" autocomplete="off"></label>
  </div>
  <p class="stack-error" role="status" hidden></p><div class="stack-result"></div>`;
  host.replaceChildren(frame);
  const input=name=>frame.querySelector('[name="'+name+'"]');
  input('kind').value=old.kind==='mixed'?'mixed':'same';
  input('size').value=same && old.sourceCopies===selectedCount && typeof old.size==='string'?old.size:selectedCount;
  const seed=k>0n && k<=X?k:minTick(X);
  const other=seed!==2n && X>=2n?2n:X>=3n?3n:null;
  input('ticks').value=same && typeof old.ticks==='string'?old.ticks:other!==null?seed+', '+other:String(seed);
  input('groups').value=typeof old.groups==='string'?old.groups:'2';
  input('step').value=typeof old.step==='string'?old.step:'1';
  const draft={};
  for(const name of Object.keys(lengths)){
    const field=input(name);
    field.maxLength=lengths[name];
    if(!allowed[name].test(field.value) || field.value.length>lengths[name])field.value='';
    draft[name]=field.value;
  }
  frame.querySelector('.stack-scale').textContent=membrane?
    'At membrane scale each unit matches one grid step. Repeating it keeps the difference at zero.':
    'One unit-width cell contributes the difference 1/k − 1/X. A group may contain any positive ticks. Readings below use grid steps.';
  const out=frame.querySelector('.stack-result'),error=frame.querySelector('.stack-error');
  let precisionOpen=old.precisionOpen===true;
  function persist() {
    const current=ctx.state;
    for(const name of Object.keys(lengths)){
      const value=input(name).value;
      if(value.length<=lengths[name] && allowed[name].test(value))draft[name]=value;
    }
    current.cell={...current.cell,stack:{owner:String(k),sourceCopies:selectedCount,kind:input('kind').value,...draft,precisionOpen}};
    ctx.save?.();
  }
  function calculate(){
    const mixed=input('kind').value==='mixed';
    frame.querySelector('[data-stack-input=same]').hidden=mixed;
    frame.querySelector('[data-stack-input=mixed]').hidden=!mixed;
    try{
      const qty=new Map();
      if(mixed){
        if(input('ticks').value.length>lengths.ticks)throw new RangeError('Use at most 2,048 characters for the tick list.');
        const entries=input('ticks').value.trim().split(/[\s,;]+/).filter(Boolean);
        if(!entries.length)throw new RangeError('Enter positive ticks separated by commas or spaces.');
        if(entries.length>64)throw new RangeError('Choose at most 64 entries in a mixed group. Repeat the group to increase the stack.');
        for(const entry of entries){
          const v=positive(entry,'each tick');
          if(v>MAX_INTEGER)throw new RangeError('Each tick must be at most 10²⁴.');
          qty.set(v,(qty.get(v)||0n)+1n);
        }
      } else {
        if(k===0n)throw new RangeError('Zero has no reciprocal unit. Choose mixed ticks or select a positive tick on the ruler.');
        qty.set(k,positive(input('size').value,'copies per group'));
      }
      const groups=positive(input('groups').value,'number of groups'), step=increment(input('step').value);
      const v=measurement(X,qty,groups,step,membrane), noun=v.totalItems===1n?'item':'items';
      error.hidden=true;out.hidden=false;
      const aggregate='One group spans <strong>'+print(v.groupGap)+'</strong> grid steps. '+groups+' '+(groups===1n?'group spans':'groups span')+' <strong>'+print(v.totalGap)+'</strong> steps across '+v.totalItems+' '+noun+'.';
      out.innerHTML=`<p class="stack-summary">${aggregate}</p>${groupDiagram(v.totalGap,groups)}
        <table aria-label="Comparison of rounding methods in grid steps"><thead><tr><th scope="col">When rounded</th><th scope="col">Total steps</th><th scope="col">Mean per item</th></tr></thead><tbody>
        <tr><th scope="row">Exact</th><td>${print(v.totalGap)}</td><td>${print(v.mean)}</td></tr>
        <tr><th scope="row">Once, at the end</th><td>${print(v.once)}</td><td>${print(v.onceMean)}</td></tr>
        <tr><th scope="row">Each item first</th><td>${print(v.separate)}</td><td>${print(v.separateMean)}</td></tr></tbody></table>
        <p>For the mean gap per item, one final reading gives an error of at most <strong>${print(v.onceBound)}</strong> grid steps. Rounding each item first gives a bound of <strong>${print(v.singleBound)}</strong>.</p>
        <details ${precisionOpen?'open':''}><summary>Measurement arithmetic</summary>
        <p>The normalized gap of the whole stack is ${print(v.normalized)} on a ruler of length 1. Multiplying by ${X} gives the total in grid steps.</p>
        <p>Round to the nearest multiple of ${print(step)} grid steps. Halfway values round away from zero. A single reading has at most half an increment of error. Dividing it by ${v.totalItems} gives the error bound for the mean. ${mixed?'For different ticks this estimates their average gap.':'Repeating an already rounded item repeats its rounding error.'}</p><p>Counts accept 96 digits. A mixed group accepts up to 64 ticks through 10²⁴.</p></details>`;
      out.querySelector('details').ontoggle=event=>{if(event.currentTarget.isConnected && event.currentTarget.open!==precisionOpen){precisionOpen=event.currentTarget.open;persist();}};
    } catch(e){
      out.hidden=true;error.hidden=false;error.textContent=e.message;
    }
  }
  const change=()=>{persist();calculate();};
  frame.addEventListener('input',change);
  calculate();
  return ()=>frame.removeEventListener('input',change);
}
function minTick(X){return X>=2n?2n:1n;}
