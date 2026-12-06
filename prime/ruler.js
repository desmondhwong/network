import { isPrime } from './math.js';
import { powerOfPrime, readTerm } from './term-reading.js';
import { teachingCharacters } from './proof-worker.js';

const NS='http://www.w3.org/2000/svg';
const min=(a,b)=>a<b?a:b, max=(a,b)=>a>b?a:b;
const clamp=(n,a,b)=>min(b,max(a,n));
const primeCache=new Map(), powerCache=new Map();
function cached(cache,key,fn) {
  if(cache.has(key))return cache.get(key);
  if(cache.size>8192)cache.clear();
  const value=fn(key);cache.set(key,value);return value;
}
const prime=n=>cached(primeCache,n,isPrime);
const power=n=>cached(powerCache,n,powerOfPrime);
const abs=n=>n<0n?-n:n;
function fraction(a,b) {
  let x=abs(a),y=b;
  while(y)[x,y]=[y,x%y];
  return b===x?String(a/x):a/x+'/'+b/x;
}
const ratio=(a,b)=>Number(a)/Number(b);
const short=(value,fallback,limit=14)=>String(value).length>limit?fallback:String(value);
export function localRange(k,X) {
  k=BigInt(k);X=BigInt(X);
  const width=min(X<=32n?8n:32n,X), a=clamp(k-width/2n,0n,X-width);
  return [a,a+width];
}
function box(x,y,w,h){return {x,y,w:max(0,w),h:max(0,h)};}
function svgEl(name,attrs={}) {
  const e=document.createElementNS(NS,name);
  for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);
  return e;
}
function text(x,y,s,cls='',anchor='start') {
  return '<text x="'+x+'" y="'+y+'" class="'+cls+'" text-anchor="'+anchor+'">'+s+'</text>';
}
const path=(d,cls)=>'<path d="'+d+'" class="'+cls+'"/>';
const ellipse=(cx,cy,rx,ry,cls)=>'<ellipse cx="'+cx+'" cy="'+cy+'" rx="'+rx+'" ry="'+ry+'" class="'+cls+'"/>';
const rect=(x,y,w,h,cls,r=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" class="'+cls+'"/>';
const bracket=(x1,x2,y,cls)=>path('M'+x1+' '+(y-4)+'v4H'+x2+'v-4',cls);
function branch(n,requested) {
  let from=0n, size=n, part='';
  for(const step of String(requested || '')) {
    if(size<3n || !prime(size))break;
    const half=(size-1n)/2n;
    if(step==='N'){from+=half;size=1n;part+='N';break;}
    if(step==='R')from+=half+1n;else if(step!=='L')break;
    size=half;part+=step;
  }
  return {from,size,part};
}
function factorGroups(k) {
  if(k<4n || prime(k))return null;
  for(let f=2n;f<=37n && f*f<=k;f++)if(k%f===0n)return [f,k/f];
  const p=power(k);
  return p && p.exponent>1?[p.base,k/p.base]:null;
}

let smallNumbers;
function enumerated(rule) {
  if(!smallNumbers) {
    const flags=new Uint8Array(1000001);flags.fill(1,2);
    for(let i=2;i*i<flags.length;i++)if(flags[i])for(let j=i*i;j<flags.length;j+=i)flags[j]=0;
    const primes=[], powers=[];
    for(let i=2;i<flags.length;i++)if(flags[i]){
      primes.push(i);for(let v=i;v<flags.length;v*=i)powers.push(v);
    }
    powers.sort((a,b)=>a-b);
    smallNumbers={primes,powers};
  }
  return rule==='primes'?smallNumbers.primes:smallNumbers.powers;
}
function lowerBound(sorted,n) {
  let a=0,b=sorted.length;
  while(a<b){const m=(a+b)>>1;if(sorted[m]<n)a=m+1;else b=m;}
  return a;
}
function qualifies(k,X,rule,proof) {
  if(k<2n)return false;
  if(rule==='primes')return prime(k);
  if(rule==='powers')return !!power(k);
  const model=proof?.model || 'short';
  if(k>=X || (model==='short' && k%18480n!==1n))return false;
  return readTerm(String(k),2,proof?.d || 9239,String(X),model).status==='admitted';
}
function intervalMarks(a,b,X,rule,proof,width) {
  const span=b-a, complete=span<=BigInt(Math.max(64,Math.floor(width*.8)));
  const marks=[], bins=[];
  if(complete){
    for(let k=max(2n,a);k<=b;k++)if(qualifies(k,X,rule,proof))marks.push(k);
  } else if(b<=1000000n) {
    const slots=Math.max(16,Math.floor(width/6)), counts=new Uint32Array(slots);
    const list=enumerated(rule);
    for(let i=lowerBound(list,Number(a));i<list.length && list[i]<=Number(b);i++){
      const k=BigInt(list[i]);
      if(rule==='proof'){
        const model=proof?.model || 'short';
        if(k>=X)continue;
        if(model==='short' && !qualifies(k,X,rule,proof))continue;
        if(teachingCharacters[model]){
          const residues=teachingCharacters[model];
          if(residues[list[i]%residues.length]===1)continue;
        }
      }
      counts[Math.min(slots-1,Math.floor(Number(k-a)*slots/Number(span)))]+=1;
    }
    const peak=Math.max(1,...counts);
    counts.forEach((v,i)=>{if(v)bins.push([(i+.5)/slots,v/peak]);});
  }
  return {marks,bins,complete};
}
const axisProjection=(a,b,left,width)=>n=>left+ratio(n-a,b-a)*width;
function qualifierName(rule) {return rule==='primes'?'Prime':rule==='powers'?'Prime power':'Contributing term';}

export function mountRuler(host,context) {
  const wrapper=document.createElement('div');wrapper.className='ruler-surface';
  const svg=svgEl('svg',{class:'ruler-svg',role:'group','aria-label':'Interactive prime cell and ruler'});
  const desc=svgEl('desc',{id:'prime-ruler-description'});
  svg.setAttribute('aria-describedby',desc.id);
  const visible=svgEl('g',{'aria-hidden':'true'});
  const active=svgEl('g');
  const announce=document.createElement('span');announce.className='ruler-sr';announce.setAttribute('aria-live','polite');
  svg.append(desc,visible,active);wrapper.append(svg,announce);host.replaceChildren(wrapper);
  const hit=new Map();
  for(const id of ['number','local','root','L','R','N','gap','endpoint','copies']) {
    const e=svgEl('g',{class:'ruler-target','data-ruler-hit':id,tabindex:'-1',role:id==='number'||id==='local'?'slider':'button'});
    e.append(svgEl('rect',{rx:3}));active.append(e);hit.set(id,e);
  }
  let state,drag=null, drawing=null, disposed=false, renderedKey='';
  const markCache=new Map();
  function marks(a,b,X,rule,p,w) {
    const key=[a,b,X,rule,p?.model,p?.d,w].join('/');
    if(!markCache.has(key)){
      if(markCache.size>=22)markCache.clear();
      markCache.set(key,intervalMarks(a,b,X,rule,p,w));
    }
    return markCache.get(key);
  }
  function locate(id,where,label,part='') {
    const node=hit.get(id);
    node.style.display=where?'':'none';node.setAttribute('tabindex',where?'0':'-1');
    if(!where)return;
    const r=node.firstElementChild;
    for(const [a,v] of Object.entries({x:where.x,y:where.y,width:where.w,height:where.h}))r.setAttribute(a,v);
    node.setAttribute('aria-label',label);node.dataset.part=part;
  }
  function measureCell(k,X,s,w,top,railY,left,width,project,hitBoxes) {
    const isOdd=k>2n && prime(k), groups=factorGroups(k);
    const unitWidth=s.focus==='cell' && s.scale==='unit';
    const basis=unitWidth?k:X;
    const projectUnit=n=>left+ratio(n,basis || 1n)*width;
    const stop=projectUnit(k), end=Math.min(left+width,stop);
    const span=end-left;
    const title=k===0n?'0 units':isOdd?short(k+' = '+((k-1n)/2n)+' + 1 + '+((k-1n)/2n),'Odd prime cell',w<430?28:48):groups?short(k+' = '+groups[0]+' × '+groups[1],'Composite cell',w<430?24:46):k===2n?'2 = 1 + 1':k===1n?'1 unit':short(k+' units','Composite cell');
    const focused=branch(k,s.focus==='cell'?s.part:'');
    const room=Math.max(22,railY-top-37),cy=top+room/2+5;
    const maxRY=room/2, outside=k>X;
    const notes=[];
    if(k===0n)return text(left,cy,'The origin has no units.','ruler-muted');
    if(outside && !unitWidth)return text(left,cy,'Cell extends beyond this ruler','ruler-muted');
    const yRadius=r=>Math.max(.6,Math.min(r,maxRY*2*r/Math.max(span,.001)));
    const leftX=left;
    let shapes='';
    function child(from,size,at,depth) {
      const x1=projectUnit(from),x2=projectUnit(from+size),cx=(x1+x2)/2,rx=(x2-x1)/2;
      const ry=yRadius(rx), chosen=s.focus==='cell' && at===focused.part;
      const cls=at.endsWith('N')?'ruler-nucleus':at?'ruler-lobe':'ruler-shell';
      if(rx<=.65){shapes+=path('M'+cx+' '+(cy-3)+'v6',at.endsWith('N')?'ruler-fine-nucleus':'ruler-outline');return;}
      if(rx<2 || depth>7){shapes+=path('M'+x1+' '+cy+'H'+x2,'ruler-outline');return;}
      if(size===1n){shapes+=ellipse(cx,cy,rx,ry,at.endsWith('N')?'ruler-nucleus':'ruler-unit');return;}
      const p=prime(size);
      if(p || at)shapes+=ellipse(cx,cy,rx,ry,cls+(chosen?' ruler-chosen':''));
      if(p && size>2n) {
        const h=(size-1n)/2n;
        child(from,h,at+'L',depth+1);child(from+h,1n,at+'N',depth+1);child(from+h+1n,h,at+'R',depth+1);
      } else if(size<=60n && (x2-x1)/Number(size)>=3.5) {
        for(let j=0n;j<size;j++){
          const x=projectUnit(from+j), next=projectUnit(from+j+1n), rr=(next-x)/2;
          shapes+=ellipse((x+next)/2,cy,Math.max(.45,rr-.55),Math.max(.65,yRadius(rr)-.55),'ruler-unit');
        }
      } else shapes+=path('M'+x1+' '+cy+'H'+x2,'ruler-outline');
    }
    child(0n,k,'',0);
    if(groups && groups[0]<=12n && span>20) {
      const cellGap=width/Number(basis), h=Math.max(6,Math.min(maxRY-1,cellGap*.72));
      for(let j=0n;j<groups[0];j++){
        const x1=projectUnit(j*groups[1]), x2=projectUnit((j+1n)*groups[1]);
        if(x2-x1>4)shapes+=rect(x1+1.4,cy-h,x2-x1-2.8,h*2,'ruler-factor',Math.min(8,h));
      }
    }
    const hroot=yRadius(span/2);
    if(s.focus!=='cell' && s.focus!=='copies')shapes+=path('M'+end+' '+cy+'V'+(railY-7),'ruler-drop');
    if(k<=24n && X<=36n && s.focus!=='copies'){
      for(let j=0n;j<=k;j++){
        const x=projectUnit(j);shapes+=path('M'+x+' '+(cy+Math.min(hroot,8)+2)+'V'+(railY-6),'ruler-project');
      }
    }
    hitBoxes.root=[box(leftX,cy-hroot,Math.max(16,span),Math.max(20,hroot*2)),'Select whole cell',''];
    let parent=focused;
    if(focused.part.endsWith('N') || !prime(focused.size) || focused.size<=2n) {
      parent=branch(k,focused.part.slice(0,-1));
    }
    if(parent.size>2n && prime(parent.size)) {
      const h=(parent.size-1n)/2n;
      for(const [id,from,count] of [['L',parent.from,h],['R',parent.from+h+1n,h],['N',parent.from+h,1n]]){
        const start=projectUnit(from), finish=projectUnit(from+count), mid=(start+finish)/2;
        const clickWidth=Math.max(id==='N'?15:8,finish-start);
        const area=box(mid-clickWidth/2,cy-Math.max(10,hroot*.47),clickWidth,Math.max(24,hroot*.94));
        hitBoxes[id]=[area,id==='N'?'Inspect middle unit':id==='L'?'Inspect left lobe':'Inspect right lobe',parent.part+id];
      }
    }
    if(s.focus==='cell'){
      const start=projectUnit(focused.from),finish=projectUnit(focused.from+focused.size);
      const y=Math.min(railY-18,cy+Math.max(hroot+7,15));
      shapes+=bracket(start,finish,y,'ruler-bracket');
      const lbl=unitWidth?short(focused.size+' of '+k+' cell units','Selected cell units',30):short(focused.size+' of '+X+' ruler steps','Selected ruler steps',30);
      const anchorX=clamp((start+finish)/2,left+Math.min(width/2,lbl.length*3.5),left+width-Math.min(width/2,lbl.length*3.5));
      notes.push(text(anchorX,y+15,lbl,'ruler-callout','middle'));
    }
    return text(left,top-5,title,'ruler-expression')+shapes+notes.join('');
  }

  function render(next=state) {
    if(disposed || !next)return;
    state=next;
    const s=state.scene || {},k=BigInt(state.selected),X=BigInt(state.cutoff);
    const focus=s.focus || 'number',rule=s.rule || 'primes', lifts=focus==='lifts';
    wrapper.dataset.focus=focus;
    const w=Math.max(200,Math.floor(wrapper.clientWidth)), h=Math.max(lifts?82:140,Math.floor(wrapper.clientHeight));
    const local=Boolean(s.near) && X>8n && !lifts;
    const key=[w,h,focus,rule,k,X,s.part,s.scale,s.copies,s.near,state.proof?.model,state.proof?.d,drag?.a,drag?.b].join('|');
    if(key===renderedKey)return;renderedKey=key;
    const left=w<500?23:38, width=w-2*left, right=left+width;
    const railY=Math.max(lifts?24:60,h-(lifts?29:local?90:54));
    const top=lifts?7:25, proj=axisProjection(0n,X,left,width);
    const px=proj(clamp(k,0n,X)), active=k<=X;
    const coordinate=active?fraction(k,X):k+'/'+X+' (outside)';
    const boxes={number:[box(left-10,railY-13,width+20,30),'Selected number']};
    let content='', chartDesc='',copyAlt='';
    const gap=X-k;
    const completeMarks=marks(0n,X,X,rule,state.proof,width);
    const divisions=X<=BigInt(Math.floor(width/18))?Number(X):Math.max(2,Math.min(10,Math.floor(width/51)));
    for(let j=0;j<=divisions;j++){
      const v=X*BigInt(j)/BigInt(divisions), x=proj(v);
      content+=path('M'+x+' '+(railY-4)+'v9','ruler-tick');
      const ticksFit=X<=BigInt(Math.floor(width/18));
      if(ticksFit || j===0 || j===divisions){
        const label=v===0n?'0':v===X?short(X,'X'):String(v);
        content+=text(x,railY+22,label,'ruler-tick-label','middle');
      }
    }
    const names=qualifierName(rule);
    const mark=(x,y,kind,small=false)=>{
      const size=small?2.4:3.9;
      if(kind==='powers')return rect(x-size,y-size,2*size,2*size,'ruler-pulse-square');
      if(kind==='proof')return path('M'+(x-size)+' '+(y+size)+'l'+size+' '+(-2*size)+'l'+size+' '+(2*size)+'Z','ruler-pulse');
      return path('M'+x+' '+(y-size)+'l'+size+' '+size+'l-'+size+' '+size+'l-'+size+' -'+size+'Z','ruler-pulse');
    };
    const tickMarks=(ms,at,py,small=false)=>ms.map(t=>mark(at(t),py,rule,small)).join('');
    content+=path('M'+left+' '+railY+'H'+right,'ruler-baseline');
    content+=tickMarks(completeMarks.marks,proj,railY-5);
    for(const [pos,intensity] of completeMarks.bins){
      const x=left+width*pos;content+=path('M'+x+' '+railY+'v-'+(2+10*intensity),'ruler-bin');
    }
    if(!completeMarks.complete && !completeMarks.bins.length && active && qualifies(k,X,rule,state.proof))content+=mark(px,railY-5,rule);
    const ruleNames=completeMarks.complete?completeMarks.marks.map(String):[];
    const exampleMarks=ruleNames.length>0 && X<=24n?names+(ruleNames.length===1?'':'s')+'  '+ruleNames.join(' · '):'';
    if(!lifts && focus!=='copies'){
      const cellRail=focus==='gap' && active && k>0n?Math.max(58,railY*.61):railY;
      content+=measureCell(k,X,s,w,top,cellRail,left,width,proj,boxes);
      const legend=rule==='primes'?'Prime pulses':rule==='powers'?'Prime powers':'Proof terms';
      if(w>280){
        content+=text(right,top-5,legend,'ruler-muted','end');
        content+= '<g class="ruler-legend-icon">'+mark(right-legend.length*7.2-9,top-10,rule)+'</g>';
      }
    }
    if(focus==='gap' && active && k>0n) {
      const rectH=clamp(railY*.31,18,54);
      content+=rect(px,railY-rectH,Math.max(0,right-px),rectH,'ruler-gap-fill');
      if(gap>0n)content+=bracket(px,right,railY-rectH,'ruler-gap-top');
      const label='Height '+short('1/'+k,'1/k')+' (enlarged)';
      content+=text(right,railY-rectH-7,label,'ruler-callout','end');
      content+=text(left,railY-rectH-7,'Area '+short(fraction(gap,k*X),'1/k − 1/X',w<430?11:25),'ruler-copy-label');
      chartDesc='The enlarged height is 1/'+k+'. The exact area is '+fraction(gap,k*X)+'.';
    }
    if(focus==='copies' && k>0n) {
      const c=clamp(BigInt(s.copies || 1),1n,k), mem=s.scale==='membrane', d=mem?X:k;
      const r1=left+width*ratio(c,d), r2=left+width*ratio(c,X);
      const v1=min(right,r1),v2=min(right,r2);
      const y1=Math.max(25,railY*.32),y2=Math.max(y1+24,railY*.66);
      if(active && y1>=35){
        const y=Math.min(18,y1-23), span=px-left;
        content+=rect(left,y-4,span,8,'ruler-cell-trace',4);
        if(k>2n && prime(k)){
          const half=(k-1n)/2n, p=proj(half), q=proj(half+1n);
          content+=rect(p,y-4,Math.max(.7,q-p),8,'ruler-trace-nucleus');
        }
        if(k<=40n && span/Number(k)>3){
          for(let j=1n;j<k;j++){const x=proj(j);content+=path('M'+x+' '+(y-3)+'v6','ruler-trace-unit');}
        }
        if(right-px>98)content+=text(px+7,y+4,'Selected cell','ruler-muted');
        boxes.root=[box(left,y-8,Math.max(10,span),16),'Inspect cell at ruler scale',''];
      }
      const drawRow=(end,y,label,cls,den)=>{
        let line=path('M'+left+' '+y+'H'+right,'ruler-row-track')+path('M'+left+' '+y+'H'+end,cls)+path('M'+end+' '+(y-6)+'v12',cls+'-cap');
        const stride=max(1n,(c+31n)/32n);
        for(let j=stride;j<c;j+=stride){
          const x=left+width*ratio(j,den);
          if(x>right-2)break;
          if(x>left+2)line+=path('M'+x+' '+(y-2.3)+'v4.6','ruler-row-unit');
        }
        return text(left,y-9,label,'ruler-copy-label')+line;
      };
      content+=drawRow(v1,y1,(k>2n&&prime(k)?'Nucleus':'Cell unit')+' × '+short(c,'c',6)+' = '+short(fraction(c,d),mem?'c/X':'c/k',w<500?13:30),'ruler-row-a',d);
      content+=drawRow(v2,y2,'Grid step × '+short(c,'c',6)+' = '+short(fraction(c,X),'c/X',w<500?13:30)+(r2>right?' →':''),'ruler-row-b',X);
      if(Math.abs(v1-v2)>.45)content+=bracket(min(v1,v2),max(v1,v2),y2+10,'ruler-bracket');
      if(active)content+=path('M'+px+' '+(y2+12)+'V'+(railY-5),'ruler-project');
      const difference=mem?'0':fraction(c*(X-k),k*X);
      content+=text(right,y1+16,'Δ '+short(difference,'c(1/k − 1/X)',w<430?14:30),'ruler-callout','end');
      boxes.copies=[box(left,y1-15,width,y2-y1+24),'Inspect repeated units'];
      copyAlt=c+(c===1n?' copy':' copies')+'. Cell row '+fraction(c,d)+', grid row '+fraction(c,X)+'. Difference '+difference+'.';
    } else if(focus==='copies')content+=text(left,Math.max(28,railY/2),'Zero has no reciprocal unit.','ruler-muted');
    if(active) {
      content+=path('M'+px+' '+(railY-13)+'V'+(railY+4),'ruler-pointer')+ellipse(px,railY,5,5,'ruler-selected');
      if(qualifies(k,X,rule,state.proof))content+=mark(px,railY,rule,true);
      if(X>BigInt(divisions) && k!==0n && k!==X){
        const tag=short(k,'Selected tick',w<430?10:22);
        content+=text(clamp(px,left+tag.length*3.7,right-tag.length*3.7),railY-16,tag,'ruler-callout','middle');
      }
    } else if(lifts)content+=text(left,Math.max(13,railY-13),'Selected tick is beyond X','ruler-muted');
    boxes.endpoint=[box(right-12,railY+6,27,23),'Inspect grid endpoint'];
    if(active && !lifts) {
      const by=railY+32;
      content+=bracket(px,right,by,focus==='gap'?'ruler-bracket':'ruler-gap-bracket');
      const span=right-px, measure=short(gap,'X − k',9)+' '+(gap===1n?'step':'steps');
      if(span>measure.length*7.8+6)content+=text((px+right)/2,by+15,measure,'ruler-gap-label','middle');
      boxes.gap=[box(Math.max(left,Math.min(px,right-29)),by-5,Math.max(29,span),20),'Inspect gap to endpoint'];
    }
    if(exampleMarks && exampleMarks.length*6.8<px-left-10 && !local && !lifts){
      content+=text(left,railY+46,exampleMarks,'ruler-muted');
    }
    let [a,b]=drag?.mode==='local'?[drag.a,drag.b]:localRange(k,X);
    if(local) {
      const y=h-15, lp=axisProjection(a,b,left,width), step=width/Number(b-a);
      const localMarks=marks(a,b,X,rule,state.proof,width);
      content+=text(left,y-14,'Nearby ticks','ruler-muted');
      content+=text(right,y-14,short(a+'–'+b,'−'+(k<a?0n:k-a)+' / +'+(b<k?0n:b-k)+' ticks',w<430?18:35),'ruler-muted','end');
      if(focus==='gap' && k>0n && k>=a && k<b && k<X)
        content+=rect(lp(k),y-9,Math.max(0,lp(b)-lp(k)),9,'ruler-gap-fill');
      content+=path('M'+left+' '+y+'H'+right,'ruler-local-axis');
      for(let j=a;j<=b;j++){const x=lp(j);content+=path('M'+x+' '+y+'v'+(j===a||j===b?5:3),'ruler-tick');}
      content+=tickMarks(localMarks.marks,lp,y-3,true);
      if(k>=a && k<=b)content+=ellipse(lp(k),y,4.5,4.5,'ruler-selected');
      boxes.local=[box(left-step/2,y-9,width+step,20),'Exact nearby ticks'];
    }
    if(lifts)content+=text(left,Math.max(14,railY-19),'Grid · '+short(k,'k')+' of '+short(X,'X'),'ruler-muted');
    svg.setAttribute('viewBox','0 0 '+w+' '+h);
    visible.innerHTML='<defs><pattern id="ruler-hatch" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M-1 1l2 -2M0 6l6 -6M5 7l2 -2" class="ruler-hatch-line"/></pattern></defs>'+content;
    for(const [id] of hit){const v=boxes[id];locate(id,...(v||[null,'']));}
    for(const id of ['number','local']){
      const el=hit.get(id);
      el.setAttribute('aria-valuemin',id==='local'?String(a):'0');
      el.setAttribute('aria-valuemax',id==='local'?String(b):String(X));
      el.setAttribute('aria-valuenow',String(id==='local'?clamp(k,a,b):min(k,X)));
      el.setAttribute('aria-valuetext',String(k)+(active?' of '+X:' outside endpoint '+X));
    }
    const plain=ruleNames.length && ruleNames.length<=10?names+' marks at '+ruleNames.join(', ')+'.':completeMarks.bins.length?'Stroke height shows counts per equal interval.':local?'Nearby ticks show exact matching marks.':'';
    desc.textContent='Selected tick '+k+', endpoint '+X+', address '+coordinate+'. '+(k>2n&&prime(k)?'Cell '+((k-1n)/2n)+' plus one plus '+((k-1n)/2n)+'. ':'')+plain+' '+chartDesc+' '+copyAlt;
    drawing={a,b,X,left,width,w};
  }
  function moveTo(value,phase) {
    context.move(String(value),phase);
    if(phase==='commit')announce.textContent='Selected tick '+value+'.';
  }
  function scrub(clientX,phase) {
    if(!drag || !drawing)return;
    const bounds=svg.getBoundingClientRect();
    const px=(clientX-bounds.left)*drawing.w/Math.max(1,bounds.width);
    const den=BigInt(Math.round(drawing.width*1024));
    const num=BigInt(Math.round(clamp(px-drawing.left,0,drawing.width)*1024));
    const tick=drag.a+((drag.b-drag.a)*num+den/2n)/den;
    if(phase==='commit' || tick!==drag.value){drag.value=tick;moveTo(tick,phase);}
  }
  function invoke(id) {
    if(id==='root'){context.focus('cell',{part:''});return;}
    if(['L','N','R'].includes(id)){
      const part=hit.get(id).dataset.part;
      if(state.scene?.focus==='cell' && state.scene.part===part)
        context.change({scale:state.scene.scale==='unit'?'membrane':'unit'});
      else context.focus('cell',{part});
      return;
    }
    if(id==='gap'||id==='endpoint'||id==='copies')context.focus(id);
  }
  svg.addEventListener('pointerdown',e=>{
    if(!drawing || drag || !e.isPrimary || e.button!==0)return;
    const target=e.target.closest('[data-ruler-hit]'), mode=target?.dataset.rulerHit;
    if(mode!=='number' && mode!=='local')return;
    e.preventDefault();target.focus({preventScroll:true});
    const [a,b]=mode==='local'?[drawing.a,drawing.b]:[0n,drawing.X];
    drag={mode,a,b,pid:e.pointerId,start:BigInt(state.selected),value:null};
    svg.setPointerCapture(e.pointerId);scrub(e.clientX,'preview');
  });
  svg.addEventListener('pointermove',e=>{if(e.pointerId===drag?.pid){e.preventDefault();scrub(e.clientX,'preview');}});
  svg.addEventListener('pointerup',e=>{
    if(e.pointerId!==drag?.pid)return;
    e.preventDefault();scrub(e.clientX,'commit');drag=null;
    if(svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId);
    render();
  });
  function cancel(e) {
    if(!drag || (e?.pointerId!=null && drag.pid!==e.pointerId))return;
    const {pid,start}=drag;drag=null;
    if(svg.hasPointerCapture(pid))svg.releasePointerCapture(pid);
    moveTo(start,'cancel');render();
  }
  svg.addEventListener('pointercancel',cancel);
  svg.addEventListener('lostpointercapture',cancel);
  svg.addEventListener('click',e=>{
    const mode=e.target.closest('[data-ruler-hit]')?.dataset.rulerHit;
    if(mode && mode!=='number' && mode!=='local')invoke(mode);
  });
  svg.addEventListener('keydown',e=>{
    if(e.altKey || e.ctrlKey || e.metaKey || !state)return;
    const mode=e.target.closest('[data-ruler-hit]')?.dataset.rulerHit;
    if(e.key==='Escape' && drag){e.preventDefault();cancel();return;}
    if(mode==='number' || mode==='local'){
      const k=BigInt(state.selected),X=BigInt(state.cutoff);
      const [a,b]=mode==='local'?localRange(k,X):[0n,X];
      let next;
      if(e.key==='ArrowLeft'||e.key==='ArrowDown')next=clamp(k-1n,0n,X);
      else if(e.key==='ArrowRight'||e.key==='ArrowUp')next=min(X,k+1n);
      else if(e.key==='Home')next=a;
      else if(e.key==='End')next=b;
      else if(e.key==='PageDown')next=max(a,k-10n);
      else if(e.key==='PageUp')next=min(b,k+10n);
      if(next!==undefined){e.preventDefault();e.stopPropagation();moveTo(next,'commit');}
    } else if(mode && (e.key==='Enter'||e.key===' ')){
      e.preventDefault();e.stopPropagation();invoke(mode);
    }
  });
  const resize=typeof ResizeObserver==='undefined'?null:new ResizeObserver(()=>render());
  resize?.observe(wrapper);
  function destroy(){
    disposed=true;resize?.disconnect();
    const pid=drag?.pid;drag=null;
    if(pid!=null && svg.hasPointerCapture(pid))svg.releasePointerCapture(pid);
    wrapper.remove();
  }
  return {render,destroy};
}
