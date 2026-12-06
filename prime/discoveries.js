import {MAX_INTEGER} from './math.js';
import {SUM_LIMIT,validD} from './proof-worker.js';
import {sumModels} from './proof-data.js';

const endpoints = new Map();
const sums = new Map();
const format = value => BigInt(value).toLocaleString('en-US');
const element = (tag, cls, text) => {
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(text!==undefined)el.textContent=text;
  return el;
};

// Selection changes immediately rerender the workspace. Keep a running job
// while the next render still wants its inputs, and cancel it when it loses
// its last subscriber. Caches retain only the small arrays needed for choices.
function observe(cache,key,workerURL,request,read,listener) {
  let entry=cache.get(key);
  if(!entry) {
    entry={state:'pending',worker:null,subscribers:new Set()};
    if(cache.size>=32) {
      const oldest=[...cache].find(([,item])=>item.state==='done' && !item.subscribers.size);
      if(oldest)cache.delete(oldest[0]);
    }
    cache.set(key,entry);
    const finish=(state,value)=>{
      if(cache.get(key)!==entry || entry.state!=='pending')return;
      entry.state=state;entry.value=value;
      entry.worker?.terminate();entry.worker=null;
      for(const update of entry.subscribers)update(entry);
    };
    try {
      const worker=new Worker(workerURL,{type:'module'});
      entry.worker=worker;
      worker.onmessage=({data})=>{
        if(data.type==='progress')return;
        if(data.error || data.type==='error')finish('error',data.error || data.message);
        else finish('done',read(data.result));
      };
      worker.onerror=()=>finish('error','The local calculation worker could not run.');
      worker.postMessage(request);
    } catch {finish('error','The local calculation worker could not start.');}
  }
  entry.subscribers.add(listener);
  listener(entry);
  return ()=>{
    entry.subscribers.delete(listener);
    queueMicrotask(()=>{
      if(entry.subscribers.size || entry.state==='done' || cache.get(key)!==entry)return;
      entry.worker?.terminate();cache.delete(key);
    });
  };
}

function selectedGrid(state) {
  const raw=state.cutoff || (10n**BigInt(state.r)).toString();
  if(!/^\d{1,25}$/.test(String(raw)))throw new RangeError();
  const X=BigInt(raw);
  if(X<1n || X>MAX_INTEGER)throw new RangeError();
  return X;
}
const million=1000000;
const example=258721;
const subjects={
  short:'the shortened proof sum',original:'the original ramp sum',gaussian:'the Gaussian example',
  char3:'the example modulo 3',char5:'the example modulo 5',char8:'the real-field example modulo 8',
  charNeg8:'the imaginary-field example modulo 8'
};
const choiceLimit=4;
function startExample(ctx,model) {
  const first=model==='short'?example:2;
  ctx.update({r:6,cutoff:String(million),selected:String(first),proof:{
    ...ctx.state.proof,tab:'sum',model,y:million,termY:million,termK:first,d:9239,page:0
  }});
}

// This panel shares its number and cutoff with the investigation above it.
// All labels and callouts are derived from the actual two arithmetic workers.
export function renderChoices(host,ctx) {
  let X;
  try {X=selectedGrid(ctx.state);} catch {
    host.replaceChildren(element('p','choices-note','Choose a grid size between 1 and 10²⁴ to compare its numbers.'));
    return ()=>{};
  }
  const field=ctx.state.proof?.d??9239;
  const d=typeof field==='string'||typeof field==='number'?Number(field):NaN;
  const rawModel=ctx.state.proof?.model??'short';
  const model=typeof rawModel==='string'?rawModel:'';
  const current=String(ctx.state.selected);
  const panel=element('section','choices-panel');
  panel.setAttribute('aria-label','Compare pulses and contributions');
  const heading=element('h2','','Compare pulses and contributions');
  const grid=element('div','choices-groups');
  const endBlock=element('section','choices-group');
  const sumBlock=element('section','choices-group');
  const edgeTitle=element('h3','','Last prime pulses');
  const sumTitle=element('h3','',model==='short'?'Counted by the proof':model==='original'?'Counted in the original proof':Object.hasOwn(sumModels,model)?'Counted in the teaching example':'Proof contributions');
  const endContent=element('div','choices-content');
  const sumContent=element('div','choices-content');
  endContent.setAttribute('aria-live','polite');sumContent.setAttribute('aria-live','polite');
  endBlock.append(edgeTitle,endContent);sumBlock.append(sumTitle,sumContent);
  grid.append(endBlock,sumBlock);panel.append(heading,grid);host.replaceChildren(panel);
  const unsub=[];
  function pick(k,description,extra) {
    const value=String(k);
    const b=element('button','choices-number');
    b.type='button';b.dataset.choice=value;
    b.setAttribute('aria-pressed',String(current===value));
    b.setAttribute('aria-label',description+', '+format(value)+(extra?', '+extra:''));
    b.append(element('span','choices-value',format(value)));
    if(extra)b.append(element('span','choices-caption',extra));
    b.onclick=event=>{
      const restore=document.activeElement===b, name=b.getAttribute('aria-label');
      ctx.select(value);
      if(event.detail>0 && matchMedia('(max-width:800px)').matches) {ctx.focusVerdict?.();return;}
      if(restore)queueMicrotask(()=>{
        if(document.activeElement!==document.body)return;
        const replacement=[...document.querySelectorAll('.choices-number')].find(button=>button.getAttribute('aria-label')===name);
        replacement?.focus({preventScroll:true});
      });
    };
    return b;
  }
  function tryExample(container) {
    const b=element('button','choices-example',model==='short'?'Try 258,721 at one million steps':'Try a million-step grid');
    b.type='button';b.onclick=event=>{
      startExample(ctx,model);
      if(event.detail>0 && matchMedia('(max-width:800px)').matches)ctx.focusVerdict?.();
    };container.append(b);
  }
  function detailButton(total) {
    const b=element('button','choices-example','See all terms');
    b.type='button';
    b.onclick=()=>ctx.openTool('proof',{tab:'sum',model,...(model==='short'?{d}:{}),y:Number(X),page:0,filter:total?'positive':'all'});
    return b;
  }
  function failed(container,cache,key,retry) {
    const b=element('button','choices-example','Retry calculation');
    b.type='button';b.onclick=()=>{cache.delete(key);retry();};
    container.replaceChildren(element('p','choices-note','Calculation unavailable.'),b);
  }
  function loadEdges() {
    const key=String(X);
    unsub.push(observe(endpoints,key,new URL('./epsilon-worker.js',import.meta.url),{cutoff:key},
      result=>({last:result.ordinary[0],odd:result.gaussian[0]}),entry=>{
        if(entry.state==='pending') {endContent.replaceChildren(element('p','choices-note','Finding the nearest primes…'));return;}
        if(entry.state==='error') {failed(endContent,endpoints,key,loadEdges);return;}
        const {last,odd}=entry.value;
        if(!last) {endContent.replaceChildren(element('p','choices-note','There are no prime numbers below '+format(X)+'.'));return;}
        const list=element('div','choices-pulses');
        const add=(k,description)=>{
          const gap=X-BigInt(k);
          const group=element('div','choices-pulse');
          group.append(element('span','choices-label',description),
            pick(k,description,format(gap)+(gap===1n?' step':' steps')+' from the endpoint'));
          list.append(group);
        };
        if(odd===last) add(last,'Last prime · also has odd lobes');
        else {
          add(last,'Last prime');
          if(odd) add(odd,'Last prime with odd lobes');
          else list.append(element('p','choices-note','No odd-lobe prime lies below this edge.'));
        }
        endContent.replaceChildren(list);
      }));
  }
  function loadSum() {
    if(!Object.hasOwn(sumModels,model)) {
      sumContent.replaceChildren(element('p','choices-note','Choose a supported calculation to compare its contributing numbers.'));
      return;
    }
    if(model==='short') {
      try {
        if(!Number.isSafeInteger(d)||!/^\d+$/.test(String(field)))throw new RangeError();
        validD(d);
      } catch {
        sumContent.replaceChildren(element('p','choices-note','Contributions are unavailable for this auxiliary prime. Choose a prime d of the form 18,480k + 9,239, up to one million.'));
        return;
      }
    }
    if(X>BigInt(SUM_LIMIT)) {
      sumContent.replaceChildren(element('p','choices-note','Complete sums run through 1,000,000 steps. You can still inspect one tick here.'));
      tryExample(sumContent);return;
    }
    const key=[X,model,model==='short'?d:''].join('/');
    unsub.push(observe(sums,key,new URL('./proof-worker.js',import.meta.url),
      {action:'sum',id:'grid',model,d,y:Number(X),filter:'positive',page:0},
      result=>({total:result.positive,sum:result.sum,rows:result.rows.slice(0,choiceLimit).map(({k,p,h})=>({k,p,h}))}),entry=>{
        if(entry.state==='pending'){sumContent.replaceChildren(element('p','choices-note','Checking this grid for contributing terms…'));return;}
        if(entry.state==='error'){failed(sumContent,sums,key,loadSum);return;}
        const {total,sum,rows}=entry.value;
        if(!total){
          sumContent.replaceChildren(element('p','choices-note','No number on this grid contributes to '+subjects[model]+'.'));
          const actions=element('div','choices-actions');tryExample(actions);actions.append(detailButton(total));sumContent.append(actions);return;
        }
        const list=element('div','choices-terms');
        for(const {k,p,h} of rows)list.append(pick(k,'Contributing '+(h===1?'prime':'prime power'),h===1?'':p+' to the power '+h));
        const count=total===1?'One number adds to this sum.':format(total)+' numbers add to this sum.';
        const more=total>rows.length?' The first '+rows.length+' are shown.':'';
        const amount=element('p','choices-sum','Sum of contributions ≈ '+Number(sum.toPrecision(7)));
        sumContent.replaceChildren(element('p','choices-note',count+more),list,amount,detailButton(total));
      }));
  }
  loadEdges();loadSum();
  return ()=>unsub.forEach(release=>release());
}
