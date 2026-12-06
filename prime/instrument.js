import { isPrime, MAX_INTEGER, previousPrime } from './math.js';
import { mountRuler, localRange } from './ruler.js';
import { pulseAt, pulseJob } from './pulse-rules.js';
import { renderLiftOverlay, liftExplanation, liftObservation, LIFT_LIMIT } from './proof.js';
import { renderChoices } from './discoveries.js';
import { renderStack } from './stack.js';
import { renderReading } from './term-reading.js';

export const objects={number:'Move the number',endpoint:'Move the endpoint',cell:'Inspect a cell part',copies:'Repeat a unit',gap:'Weigh the gap',lifts:'Why is the sum limited?'};
const counts={primes:'prime',powers:'power',proof:'proof'};
const $=s=>document.querySelector(s);
const minimum=(a,b)=>a<b?a:b, maximum=(a,b)=>a>b?a:b;
const clamp=(n,a,b)=>maximum(a,minimum(n,b));
const digits=v=>/^\d{1,25}$/.test(String(v)) && BigInt(v)<=MAX_INTEGER;
const scale=v=>v==='unit'?'unit':'membrane';
export function sceneState(s={},k='5') {
  const focus=Object.hasOwn(objects,s.focus)?s.focus:'number';
  const origin=s.origin;
  return {focus,part:typeof s.part==='string' && /^[LR]{0,79}N?$/.test(s.part)?s.part:'',
    copies:String(clamp(digits(s.copies)?BigInt(s.copies):1n,1n,maximum(1n,BigInt(k)))),
    scale:scale(s.scale),copyScale:s.copyScale==='membrane'?'membrane':'unit',cellScale:scale(s.cellScale),
    near:s.near===true,rule:Object.hasOwn(counts,s.rule)?s.rule:'primes',
    stride:['integer','prime','power','term'].includes(s.stride)?s.stride:'integer',
    why:s.why===true,follow:s.follow===true,touched:s.touched===true,
    origin:origin && digits(origin.k) && digits(origin.x) && BigInt(origin.x)>0n ? {k:String(origin.k),x:String(origin.x),scene:sceneState({...origin.scene,origin:null},origin.k)} : null};
}
function ratio(a,b) {
  let x=a<0n?-a:a,y=b;
  while(y) [x,y]=[y,x%y];
  return b===x?String(a/x):(a/x)+'/'+(b/x);
}
function partValue(k,path) {
  let v=k,depth=0;
  for(const letter of path){
    if(v<=2n || !isPrime(v))break;
    v=letter==='N'?1n:(v-1n)/2n;
    depth++;
  }
  return {v,path:path.slice(0,depth)};
}
function numberText(k,touched) {
  if(!touched && k===5n) return 'Drag the number.';
  if(k===0n)return 'Zero marks the start of the ruler.';
  if(k===1n)return 'One unit is the distance between neighboring marks.';
  if(k===2n)return 'Two is the first prime. Its cell is a pair of units.';
  if(isPrime(k))return k+' is prime. Its only whole-number rectangle is 1 × '+k+'.';
  for(let d=2n;d<=97n && d*d<=k;d++)if(k%d===0n)return k+' units make '+d+' equal groups of '+(k/d)+'.';
  return k+' is composite. Its units can be arranged in equal groups.';
}
const firstWholeStep=(k,x)=>(x-1n)/(x-k);
function boundaries(k,x) {
  const stops=[1n,k];
  if(x>k && k>0n)stops.push(firstWholeStep(k,x));
  return [...new Set(stops.filter(c=>c>0n && c<=k))].sort((a,b)=>a<b?-1:a>b?1:0);
}

export function createInstrument(ctx) {
  const area=$('#ruler'), target=$('#target'), movement=$('#movement'), mode=$('#mode-control');
  const back=$('#previous'), next=$('#next'), landmarks=$('#landmarks'), why=$('#why');
  let modeKey, whyKey, whyCleanup, liftKey, liftCleanup, totalsKey, total, totalJob, stepJob, frozen, currentBounds, lastMessage='', lastJobInputs='';
  function change(values,method='replace') {
    const scene={...ctx.state.scene,...values,touched:true};
    if(values.scale) scene[scene.focus==='copies'?'copyScale':'cellScale']=values.scale;
    ctx.update({scene},method);
  }
  function focus(name,patch={}) {
    if(!Object.hasOwn(objects,name))return;
    const s=ctx.state.scene;
    const selected=BigInt(ctx.state.selected);
    const sc=name==='copies'?s.copyScale:name==='cell'?s.cellScale:s.scale;
    const entry=name==='cell' && s.focus!=='cell' && !s.part && selected>2n && isPrime(selected)?{part:'N'}:{};
    change({focus:name,scale:sc,...entry,...patch},'push');
  }
  function move(value,phase='commit') {
    if(phase==='cancel')return ctx.cancelPreview();
    if(!digits(value))return;
    ctx.update({selected:String(value),scene:{...ctx.state.scene,touched:true,part:value===ctx.state.selected?ctx.state.scene.part:''}},phase==='preview'?'preview':'replace');
  }
  const drawing=mountRuler(area,{move,focus,change,why:()=>toggleWhy(true)});
  function cutoff(v,method='replace') {
    if(v<1n || v>MAX_INTEGER)return;
    const p=ctx.state.scene.follow?previousPrime(v):null;
    ctx.update({cutoff:String(v),...(p!==null?{selected:String(p)}:{}),scene:{...ctx.state.scene,touched:true}},method);
  }
  function toggleWhy(force) {
    const open=force??!ctx.state.scene.why;
    change({why:open});
    if(open)$('#explanation').focus({preventScroll:true});
    else why.focus({preventScroll:true});
  }
  why.onclick=()=>toggleWhy();
  $('#explanation').tabIndex=-1;
  target.onchange=()=>focus(target.value);
  $('#zoom').onclick=()=>change({near:!ctx.state.scene.near});
  function opts(items){return items.map(([value,label])=>'<option value="'+value+'">'+label+'</option>').join('');}
  function modes(s) {
    const f=s.scene.focus;
    if(modeKey!==f) {
      modeKey=f;
      const select=(id,label,items)=>'<select id="'+id+'" aria-label="'+label+'">'+opts(items)+'</select>';
      const exact=(id,label)=>'<label class="exact-quantity"><span>'+label+'</span> <input id="'+id+'" aria-label="Exact '+label.toLowerCase()+'" type="text" inputmode="numeric" maxlength="25"></label>';
      let html='';
      if(f==='number')html=select('stride','Number stepping rule',[['integer','By integer'],['prime','By prime'],['power','By prime power'],['term','By contributing term']]);
      if(f==='gap')html=select('count-rule','Counting rule',[['primes','Count primes'],['powers','Count prime powers'],['proof','Use the proof’s rule']]);
      if(f==='cell'||f==='copies')html=select('unit-scale','Cell scale',[['membrane','Membrane scale'],['unit','Unit-width cell']]);
      if(f==='copies')html+=exact('copy-count','Copies');
      if(f==='lifts')html=exact('lift-count','Lifts');
      if(f==='endpoint')html='<label><input id="follow" type="checkbox"> Follow last prime</label>';
      mode.innerHTML=html;
    }
    for(const [id,value] of [['stride',s.scene.stride],['count-rule',s.scene.rule],['unit-scale',s.scene.scale],['copy-count',s.scene.copies],['lift-count',String(s.proof.m||1)]]) {
      const input=$('#'+id);
      if(input && (document.activeElement!==input || input.tagName==='SELECT') && input.value!==value)input.value=value;
    }
    if($('#follow'))$('#follow').checked=s.scene.follow;
  }
  mode.onchange=e=>{
    const input=e.target;
    if(input.id==='stride')change({stride:input.value,rule:({integer:'primes',prime:'primes',power:'powers',term:'proof'})[input.value]});
    else if(input.id==='count-rule')change({rule:input.value});
    else if(input.id==='unit-scale')change({scale:input.value});
    else if(input.id==='follow'){
      const p=input.checked?previousPrime(ctx.state.cutoff):null;
      ctx.update({scene:{...ctx.state.scene,follow:input.checked,touched:true},...(p!==null?{selected:String(p)}:{})});
    }
  };
  function exactValue(input) {
    const s=ctx.state,copy=input.id==='copy-count',limit=copy?maximum(1n,BigInt(s.selected)):BigInt(LIFT_LIMIT);
    const raw=input.value.trim(),valid=digits(raw)&&BigInt(raw)>=1n&&BigInt(raw)<=limit;
    input.setCustomValidity(valid?'':'Choose a whole number from 1 to '+limit+'.');
    if(valid) {
      if(copy)change({copies:String(BigInt(raw))});
      else ctx.update({proof:{...s.proof,m:Number(raw)}});
    }
  }
  mode.oninput=e=>{if(['copy-count','lift-count'].includes(e.target.id))exactValue(e.target);};
  mode.addEventListener('focusout',e=>{
    const input=e.target;
    if(!['copy-count','lift-count'].includes(input.id))return;
    if(!input.validity.valid){ctx.notify(input.validationMessage);input.setCustomValidity('');}
    input.value=input.id==='copy-count'?ctx.state.scene.copies:String(ctx.state.proof.m||1);
  });
  mode.onkeydown=e=>{if(e.key==='Enter' && e.target.tagName==='INPUT' && e.target.reportValidity())e.target.blur();};
  function setButtons(items) {
    const wanted=items.filter(Boolean),ids=new Set(wanted.map(x=>x[0]));
    for(const b of [...landmarks.children])if(!ids.has(b.dataset.id))b.remove();
    wanted.forEach(([id,label,run,disabled],index)=>{
      let b=landmarks.querySelector('[data-id="'+id+'"]');
      if(!b){b=document.createElement('button');b.type='button';b.dataset.id=id;}
      if(b.textContent!==label)b.textContent=label;
      b.disabled=Boolean(disabled);b.onclick=run;
      if(b!==landmarks.children[index])landmarks.insertBefore(b,landmarks.children[index]||null);
    });
  }
  function params(s){return {k:s.selected,x:s.cutoff,count:counts[s.scene.rule],model:s.proof.model||'short',d:s.proof.d??9239};}
  function loadTotal(s,preview) {
    const req=params(s);
    const key=s.scene.focus==='gap'?[req.x,req.count,req.model,req.d].join('/'):'';
    if(key===totalsKey)return;
    totalJob?.abort();totalJob=null;total=null;totalsKey=null;
    if(!key || preview)return;
    totalsKey=key;
    totalJob=new AbortController();
    pulseJob({...req,action:'totals'},{signal:totalJob.signal}).then(r=>{
      if(key===totalsKey){total=r;render(ctx.state);}
    }).catch(error=>{if(error.name!=='AbortError' && key===totalsKey){total={status:'error',display:error.message};render(ctx.state);}});
  }
  function stopSearch() {if(stepJob){stepJob.abort();stepJob=null;}lastMessage='';}
  async function search(request,done) {
    stopSearch();
    const job=new AbortController();stepJob=job;lastMessage='Searching…';render(ctx.state);
    try{
      const result=await pulseJob(request,{signal:job.signal});
      if(stepJob!==job)return;
      stepJob=null;
      if(result.status==='found'){lastMessage='';render(ctx.state);done(result);}
      else {lastMessage=result.message;render(ctx.state);ctx.announce(lastMessage);}
    }catch(e){if(stepJob===job){stepJob=null;lastMessage=e.name==='AbortError'?'Search cancelled.':e.message;render(ctx.state);}}
  }
  function firstBoundary() {
    const s=ctx.state;
    search({...params(s),action:'boundary'},r=>{
      const k=String(r.k);
      ctx.previewBoundary(k,()=>{
        const origin={k:s.selected,x:s.cutoff,scene:{...s.scene,origin:null}};
        ctx.update({selected:k,cutoff:k,scene:{...s.scene,focus:'gap',rule:'proof',origin,follow:false,near:true,touched:true}},'push');
      });
    });
  }
  function partCycle(k,path) {
    const p=partValue(k,path);
    const stem=p.path.slice(0,-1);
    return k>2n && isPrime(k) ? [...new Set([stem,stem+'L',stem+'N',stem+'R'])] : [''];
  }
  function applyQuantity(value,phase='replace') {
    const s=ctx.state,k=BigInt(s.selected);
    switch(s.scene.focus){
      case 'number':case 'gap':move(String(value),phase==='preview'?'preview':'commit');break;
      case 'endpoint':cutoff(value,phase);break;
      case 'copies':change({copies:String(value)},phase);break;
      case 'lifts':ctx.update({proof:{...s.proof,m:Number(value)}},phase);break;
      case 'cell':{const parts=partCycle(k,s.scene.part);change({part:parts[Number(value)]||''},phase);break;}
    }
  }
  function tick(direction) {
    const s=ctx.state,sc=s.scene,k=BigInt(s.selected),x=BigInt(s.cutoff);
    if(sc.focus==='number'||sc.focus==='gap'){
      const rule=sc.focus==='gap'?'contributor':({power:'power',term:'contributor',prime:'prime',integer:'integer'})[sc.stride];
      if(rule==='integer'){move(String(clamp(k+BigInt(direction),0n,maximum(k,x))));return;}
      const count=sc.focus==='number' && sc.stride==='term'?'proof':counts[sc.rule];
      search({...params(s),count,action:'step',rule,direction},r=>move(r.k));
    } else {
      const [a,b,q]=rangeFor(s);applyQuantity(clamp(q+BigInt(direction),a,b));
    }
  }
  back.onclick=()=>tick(-1);next.onclick=()=>tick(1);
  function rangeFor(s) {
    const sc=s.scene,k=BigInt(s.selected),x=BigInt(s.cutoff);
    if(sc.focus==='copies')return [1n,maximum(1n,k),BigInt(sc.copies)];
    if(sc.focus==='lifts'){const m=BigInt(s.proof.m||1);return [1n,minimum(BigInt(LIFT_LIMIT),maximum(12n,m*2n)),m];}
    if(sc.focus==='endpoint')return [1n,minimum(MAX_INTEGER,10n**BigInt(String(x).length)),x];
    if(sc.focus==='cell'){const parts=partCycle(k,sc.part);return [0n,BigInt(parts.length-1),BigInt(Math.max(0,parts.indexOf(partValue(k,sc.part).path)))];}
    const [a,b]=sc.near && k<=x?localRange(k,x):[0n,maximum(k,x)];
    return [a,b,k];
  }
  function slider(s) {
    const [lo,hi,value]=rangeFor(s),[a,b]=frozen||[lo,hi];
    currentBounds=[a,b];
    const span=b-a,steps=minimum(1000n,maximum(1n,span));
    movement.max=String(steps);
    movement.value=span?String(clamp(((value-a)*steps+span/2n)/span,0n,steps)):'0';
    movement.disabled=hi===lo;
    movement.setAttribute('aria-label',({number:'Move number',endpoint:'Move endpoint',copies:'Copy count',cell:'Cell part',gap:'Inspect tick',lifts:'Lift count'})[s.scene.focus]);
    movement.setAttribute('aria-valuetext',s.scene.focus==='cell'?s.scene.part||'Whole cell':String(value));
  }
  movement.onpointerdown=()=>{frozen=currentBounds;};
  const scrub=(preview)=>{
    const [a,b]=frozen||currentBounds,steps=BigInt(movement.max);
    const value=a+(BigInt(movement.value)*(b-a)+steps/2n)/steps;
    if(!preview)frozen=null;
    applyQuantity(value,preview?'preview':'replace');
  };
  movement.oninput=()=>{frozen??=currentBounds;scrub(true);};
  movement.onchange=()=>scrub(false);
  movement.onpointercancel=()=>{frozen=null;ctx.cancelPreview();};
  movement.onpointerup=()=>{if(frozen)setTimeout(()=>{if(!movement.matches(':active'))frozen=null;},0);};
  movement.onkeydown=e=>{
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault();tick(e.key==='ArrowRight'||e.key==='ArrowUp'?1:-1);
    }
  };
  function controls(s,k,x) {
    const sc=s.scene,f=sc.focus;
    const noun={integer:'number',prime:'prime',power:'prime power',term:'term'}[sc.stride];
    const labels={number:['Previous '+noun,'Next '+noun],endpoint:['Decrease endpoint','Increase endpoint'],cell:['Previous part','Next part'],copies:['Remove one copy','Add one copy'],gap:['Previous term','Next term'],lifts:['Previous lift','Next lift']}[f];
    back.textContent=labels[0];next.textContent=labels[1];
    const [lo,hi,v]=rangeFor(s);
    back.disabled=f==='number'||f==='gap'?k===0n:v<=lo;
    next.disabled=f==='number'||f==='gap'?k>=x:f==='endpoint'?x===MAX_INTEGER:f==='lifts'?v>=BigInt(LIFT_LIMIT):v>=hi;
    let actions=[];
    if(f==='number')actions.push(['cell',k>2n && isPrime(k)?'Inspect middle unit':'Inspect cell',()=>focus('cell')]);
    if(f==='endpoint'){
      const decimal=10n**BigInt(String(x).length);
      actions.push(['pin','End at '+k,()=>cutoff(k),k===0n||k===x],decimal<=MAX_INTEGER && ['decimal','Next decimal grid',()=>cutoff(decimal)]);
    }
    if(f==='cell'){
      const p=partValue(k,sc.part);
      if(p.v>2n && isPrime(p.v))actions.push(['open','Open left lobe',()=>change({part:p.path+'L'})]);
      if(p.path)actions.push(['parent','Parent cell',()=>change({part:p.path.slice(0,-1)})]);
      if(k>0n)actions.push(['repeat','Repeat this unit',()=>focus('copies')]);
    }
    if(f==='copies'&&k>0n){
      const stops=boundaries(k,x),c=BigInt(sc.copies);
      actions.push(['one','One copy',()=>change({copies:'1'}),c===1n]);
      if(x>k && sc.scale==='unit'){const h=firstWholeStep(k,x);if(h>1n && h<k && stops.includes(h))actions.push(['whole','First whole step',()=>change({copies:String(h)}),c===h]);}
      if(k>1n)actions.push(['fill','Fill the cell',()=>change({copies:String(k)}),c===k]);
      actions.push(['weight','Weigh the gap',()=>focus('gap',{rule:'proof'})]);
    }
    if(f==='gap'){
      if(sc.rule==='proof' && k===x && x<MAX_INTEGER)actions.push(['increase','Increase endpoint',()=>cutoff(x+1n)]);
      if(sc.rule==='proof' && total?.count===0 && total.status==='complete' && !sc.origin)actions.push(['boundary','Find the first contribution',firstBoundary]);
      actions.push(['bound','Why is the sum limited?',()=>focus('lifts')]);
    }
    if(f==='lifts')actions.push(['bound','Compare the bounds',()=>toggleWhy(true)],['gap','Back to the gap',()=>focus('gap')]);
    if(sc.origin)actions.push(['return','Return to '+sc.origin.k+' of '+sc.origin.x,()=>ctx.update({selected:sc.origin.k,cutoff:sc.origin.x,scene:sc.origin.scene},'push')]);
    if(stepJob)actions=[['cancel','Cancel search',()=>{stopSearch();lastMessage='Search cancelled.';render(ctx.state);}]];
    setButtons(actions);
  }
  function observation(s,k,x) {
    const sc=s.scene;
    if(lastMessage)return lastMessage;
    if(sc.focus==='number'){
      if(sc.stride==='integer')return numberText(k,sc.touched);
      const result=pulseAt({...params(s),count:sc.stride==='term'?'proof':sc.stride});
      const flags=result.reasons;
      return result.observation+(flags.length>1?' Also qualifies as '+flags.filter(r=>r!==({power:'prime power',prime:'prime',term:'positive proof term'})[sc.stride]).join(' and ')+'.':'');
    }
    if(sc.focus==='endpoint')return 'One grid step is 1/'+x+'. '+(k>x?'The selected number lies beyond this endpoint.':'Number '+k+' is at '+ratio(k,x)+' of the ruler.');
    if(sc.focus==='cell'){
      const {v,path}=partValue(k,sc.part);
      if(path.endsWith('N'))return 'The middle unit spans 1 of '+k+' cell units and 1 of '+x+' ruler steps when the cell is drawn to scale.';
      if(path)return 'This lobe holds '+v+(v===1n?' unit':' units')+' of the '+k+' in the whole cell.';
      return numberText(k,true);
    }
    if(sc.focus==='copies'){
      if(!k)return 'Choose a positive number to compare its unit with one grid step.';
      const c=BigInt(sc.copies),d=c*(x-k);
      if(k>x && sc.scale==='unit')return 'The grid row extends farther. The cell row minus the grid row is '+ratio(d,k)+' grid steps.';
      if(sc.scale==='membrane')return 'Both rows end at '+ratio(c,x)+'. On this scale every cell unit is exactly one grid step.';
      return c===k?'The cell row reaches 1. The grid row reaches '+ratio(k,x)+', leaving '+String(x>k?x-k:k-x)+' grid steps between them.':
        c+' '+(c===1n?'copy leaves':'copies leave')+' a difference of '+ratio(d,k*x)+' ruler lengths, or '+ratio(d,k)+' grid steps.';
    }
    if(sc.focus==='lifts')return liftObservation(s.proof);
    const step=pulseAt(params(s));
    return step.observation;
  }
  function explain(s,k,x) {
    const sc=s.scene;
    const key=sc.why?JSON.stringify([k.toString(),x.toString(),sc.focus,sc.scale,sc.part,sc.copies,sc.rule,s.proof.m,s.proof.liftPrime,s.proof.model,s.proof.d]):'';
    if(key===whyKey)return;
    whyKey=key;whyCleanup?.();whyCleanup=null;
    const host=$('#why-body'),actions=$('#why-actions');host.replaceChildren();actions.replaceChildren();
    $('#explanation').hidden=!key;why.setAttribute('aria-expanded',String(Boolean(key)));why.textContent=key?'Close':sc.focus==='copies'?'Stack groups':'Why?';
    if(!key)return;
    const para=text=>{const p=document.createElement('p');p.textContent=text;host.append(p);};
    const act=(label,cb)=>{const b=document.createElement('button');b.textContent=label;b.onclick=cb;actions.append(b);};
    if(sc.focus==='gap'){
      if(sc.rule==='proof')whyCleanup=renderReading(host,ctx,'evidence');
      else para(sc.rule==='primes'?'The prime count increases by one at each prime tick.':'Every power of a single prime p adds log p. The tick 8 is 2 × 2 × 2, so its increment is log 2.');
      act('Full calculation',()=>ctx.openTool('proof',{tab:sc.rule==='proof'?'sum':'counts'}));
      const related=document.createElement('details'),label=document.createElement('summary'),list=document.createElement('div');
      label.textContent='Compare nearby primes and contributing terms';
      related.append(label,list);host.append(related);
      const releaseReading=whyCleanup;let releaseChoices;
      related.ontoggle=()=>{
        if(related.open && related.isConnected)releaseChoices=renderChoices(list,ctx);
        else {releaseChoices?.();releaseChoices=null;list.replaceChildren();}
      };
      whyCleanup=()=>{related.ontoggle=null;releaseReading?.();releaseChoices?.();};
    }else if(sc.focus==='lifts'){
      host.innerHTML=liftExplanation(s.proof);act('Follow the proof',()=>ctx.openTool('proof',{tab:'route'}));
    }else if(sc.focus==='copies'){
      if(k)para('In the enlarged cell, each unit spans 1/'+k+'. One step of this ruler spans 1/'+x+'. Placing copies end to end repeats their difference. Drawing the cell at its ruler width makes the two lengths equal.');
      if(k>0n&&x>k)para('The first whole-step gap occurs at '+String(firstWholeStep(k,x))+' copies. This is the smallest integer c for which c × ('+x+' − '+k+') / '+k+' reaches 1.');
      const stack=document.createElement('div');host.append(stack);whyCleanup=renderStack(stack,ctx);
      act('Weigh the gap',()=>focus('gap',{rule:'proof'}));
    }else if(sc.focus==='endpoint'){
      para('The endpoint is the number of equal steps from 0 to 1. Changing it changes the length of every step. Nearby ticks magnifies the view at the same endpoint.');
      act('Decimal intervals',()=>ctx.openTool('epsilon'));
    }else{
      para(numberText(k,true));
      if(k>2n && isPrime(k))para('The two lobes each hold '+(k-1n)/2n+' units around a single central unit, the nucleus. The width of one step on the normalized ruler is called grid epsilon.');
      else para('A prime pulse marks a prime number on the ruler. Multiplication gives one way to recognize a composite. The cell keeps one unit for each count.');
      act('Cell layers and divisors',()=>ctx.openTool('cells'));
    }
  }
  function render(s,preview=false) {
    const k=BigInt(s.selected),x=BigInt(s.cutoff),sc=s.scene;
    const jobInputs=[s.selected,s.cutoff,sc.focus,sc.rule,sc.stride,s.proof.model,s.proof.d,s.pane].join('/');
    if(lastJobInputs!==jobInputs){stopSearch();lastJobInputs=jobInputs;}
    target.value=sc.focus;area.parentElement.dataset.focus=sc.focus;
    $('#zoom').disabled=x<=8n || k>x;
    $('#zoom').setAttribute('aria-pressed',String(sc.near && !$('#zoom').disabled));
    modes(s);slider(s);
    const lk=sc.focus==='lifts'?JSON.stringify([s.proof.m,s.proof.liftPrime,s.theme]):'';
    if(lk!==liftKey){liftCleanup?.();liftKey=lk;const h=$('#factor-overlay');h.replaceChildren();h.hidden=!lk;if(lk)liftCleanup=renderLiftOverlay(h,ctx);}
    drawing.render(s);loadTotal(s,preview);controls(s,k,x);
    let message;
    try{message=observation(s,k,x);}catch(e){message=e.message;}
    const obs=$('#observation');obs.textContent=message;
    if(sc.focus==='gap'){
      const label=document.createElement('span');label.className='total-reading';
      label.textContent=total ? total.display : preview?'Release to total the grid.':'Calculating total…';obs.append(label);
    }
    explain(s,k,x);
  }
  return {render,focus,move,cutoff,toggleWhy,stopSearch,step:tick,settle:()=>{frozen=null;}};
}
