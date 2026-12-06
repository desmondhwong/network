import { readTerm } from './term-reading.js';
import { EDITION, sources, ordinates, determinant, LIFT_LIMIT, liftCounts, shortSteps, originalSteps, developments, formalFiles, sumModels as MODELS } from './proof-data.js';
import { SUM_LIMIT, TERM_LIMIT, csvRows, validD } from './proof-worker.js';

const TABS = {sum:'Prime sums',counts:'Prime counts',zeros:'Zeta zeros',lifts:'Theta lifts',route:'Proof navigator',sources:'Sources'};
const FORMULAS = {
  short:'S<sub>d</sub>(y) = ∑ Λ(k)(1 − χ<sub>d</sub>(k))(1/k − 1/y),  k ≤ y,  k ≡ 1 (mod 18480)',
  original:'F(y) = ∑ Λ(k)(y/k − 1) − y log y + (1 + γ)y',
  teaching:'Sχ(y) = ∑ Λ(k)(1 − χ(k))(1/k − 1/y),  k ≤ y'
};
const cache = new Map();
const fmt = n => Number(n).toLocaleString('en-US');
const sci = n => n===0 ? '0' : Number(n.toPrecision(9)).toString();
const esc = str => String(str).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const okInt = (v,min,max,def) => Number.isSafeInteger(v) && v>=min && v<=max ? v : def;
const choice = (v,opts,def) => Object.hasOwn(opts,v) ? v : def;
const link = (id, page='') => '<a class="proof-ref" href="'+sources[id][1]+(page?'#page='+page:'')+'" target="_blank" rel="noopener">'+sources[id][0]+' ↗</a>';
const opts = (list,cur) => Object.entries(list).map(([k,v])=>'<option value="'+k+'"'+(k===cur?' selected':'')+'>'+v+'</option>').join('');
const button = (action,label,attrs='') => '<button type="button" class="btn" data-pact="'+action+'" '+attrs+'>'+label+'</button>';
const metric = (label,value) => '<div class="metric"><span>'+label+'</span><strong>'+value+'</strong></div>';
const table = (heads,rows,cap='') => '<div class="proof-scroll"><table>'+ (cap?'<caption>'+cap+'</caption>':'')+'<thead><tr>'+heads.map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div>';
const tr = values => '<tr>'+values.map(v=>'<td>'+v+'</td>').join('')+'</tr>';
const field = (label,input) => '<label class="proof-control"><span>'+label+'</span>'+input+'</label>';
const num = (name,v,min,max,step=1) => '<input name="'+name+'" type="number" required min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'">';
export { LIFT_LIMIT };
function glyph(x,y,r,p,style='') {
  const lobe=r*(p-1)/(2*p), offset=r-lobe;
  return '<g class="'+style+'" fill="none" stroke="currentColor"><circle cx="'+x+'" cy="'+y+'" r="'+r+'"/><circle cx="'+(x-offset)+'" cy="'+y+'" r="'+lobe+'"/><circle cx="'+(x+offset)+'" cy="'+y+'" r="'+lobe+'"/></g>';
}

function plot(lines, title, labels, domain, zero=false) {
  const [xmin,xmax,ymin,ymax] = domain;
  const W=690,H=216,L=60,R=22,T=18,B=35;
  const X=x=>L+(x-xmin)/(xmax-xmin||1)*(W-L-R),Y=y=>H-B-(y-ymin)/(ymax-ymin||1)*(H-B-T);
  const ticks=[0,.25,.5,.75,1];
  const axis=ticks.map(t=>{const x=xmin+t*(xmax-xmin);return '<line x1="'+X(x)+'" y1="'+T+'" x2="'+X(x)+'" y2="'+(H-B)+'"/><text x="'+X(x)+'" y="'+(H-10)+'" text-anchor="middle">'+sci(Number(x.toPrecision(4)))+'</text>';}).join('');
  const yaxis=[0,.5,1].map(t=>{const y=ymin+t*(ymax-ymin);return '<line x1="'+L+'" y1="'+Y(y)+'" x2="'+(W-R)+'" y2="'+Y(y)+'"/><text x="'+(L-6)+'" y="'+(Y(y)+4)+'" text-anchor="end">'+sci(Number(y.toPrecision(3)))+'</text>';}).join('');
  const curves=lines.map(line=>'<polyline class="proof-line '+(line.style||'')+'" points="'+line.points.map(([x,y])=>X(x).toFixed(2)+','+Y(y).toFixed(2)).join(' ')+'"><title>'+line.name+'</title></polyline>').join('');
  return '<figure class="proof-chart"><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(title)+'"><title>'+esc(title)+'</title><g class="proof-grid">'+axis+yaxis+'</g>'+(zero&&ymin<0&&ymax>0?'<path class="proof-mid" d="M'+L+' '+Y(0)+'H'+(W-R)+'"/>':'')+curves+'</svg><figcaption>'+labels+'</figcaption>'+button('svg','Export plot SVG')+'<details class="proof-chart-values"><summary>Plotted values</summary>'+lines.map(line=>table(['x','Value'],line.points.map(([x,v])=>tr([sci(x),sci(v)])).join(''),line.name)).join('')+'</details></figure>';
}

function strip(b,g) {
  const X=v=>44+v*275, Y=t=>187-t*3.22;
  return '<svg class="proof-strip" viewBox="0 0 355 214" role="img" aria-label="Critical strip. Eight sourced zeta zeros lie on the vertical critical line. An outlined diamond marks the hypothetical zero."><g class="proof-grid">'+[0,.5,1].map(t=>'<line x1="'+X(t)+'" y1="12" x2="'+X(t)+'" y2="187"/><text x="'+X(t)+'" y="207" text-anchor="middle">'+t+'</text>').join('')+[0,20,40].map(t=>'<line x1="44" x2="319" y1="'+Y(t)+'" y2="'+Y(t)+'"/><text x="36" y="'+(Y(t)+4)+'" text-anchor="end">'+t+'</text>').join('')+'</g><line class="proof-axis" x1="'+X(.5)+'" x2="'+X(.5)+'" y1="12" y2="187"/>'+ordinates.map((t,i)=>'<circle class="proof-dot" cx="'+X(.5)+'" cy="'+Y(t)+'" r="3.3"><title>Zero '+(i+1)+' · '+t+'</title></circle>').join('')+'<path class="proof-diamond" d="M'+X(b)+' '+(Y(g)-5)+'l5 5 -5 5 -5 -5Z"><title>Counterfactual β = '+b+', γ = '+g+'</title></path></svg>';
}

function zeros(p) {
  const b=Number.isFinite(p.beta)?Math.max(.5,Math.min(.99,p.beta)):.65;
  const g=Number.isFinite(p.gamma)?Math.max(1,Math.min(50,p.gamma)):14;
  const count=okInt(p.zeroCount,1,ordinates.length,3);
  const known=[], hypo=[];
  const pair=(x,beta,gamma)=>-2*Math.pow(x,beta)*(beta*Math.cos(gamma*Math.log(x))+gamma*Math.sin(gamma*Math.log(x)))/(beta*beta+gamma*gamma);
  for(let j=0;j<=850;j++){
    const u=j/850*Math.log(10000),x=Math.exp(u);
    known.push([u,ordinates.slice(0,count).reduce((s,t)=>s+pair(x,.5,t),0)]);
    hypo.push([u,pair(x,b,g)]);
  }
  const max=Math.max(1,...known.concat(hypo).map(pt=>Math.abs(pt[1])));
  return '<div class="proof-visual-grid"><section class="panel"><div class="panel-head"><h2>Critical strip</h2></div>'+strip(b,g)+button('svg','Export strip SVG')+'<p class="proof-note">Re(s) runs horizontally. Im(s) runs vertically. Dots are measured zeros; the diamond is the hypothetical input.</p></section><section class="panel"><div class="panel-head"><h2>Zero contributions to ψ(x) − x</h2></div>'+plot([{name:'Known pairs',points:known},{name:'Hypothetical pair',points:hypo,style:'alt'}],'Finite explicit-formula zero contributions','Solid · first '+count+' conjugate pairs. Dashed · one hypothetical pair. Horizontal axis ln x, 1 ≤ x ≤ 10000.',[0,Math.log(10000),-max,max],true)+'</section></div>'+
  '<section class="panel proof-body"><form data-form="zero" class="proof-controls">'+field('Hypothetical β',num('beta',b,.5,.99,.01))+field('Hypothetical γ',num('gamma',g,1,50,.01))+field('Known pairs',num('zeroCount',count,1,8))+'<button class="primary">Plot zeros</button></form><p class="proof-formula">−2 Re(x<sup>ρ</sup>/ρ), ρ = β + iγ</p><p>β controls growth and γ sets the oscillation rate on the log axis. The finite trace omits higher zeros, the constant and trivial-zero terms; the calculator supplies no certified truncation error. The diamond changes only the dashed comparison.</p>'+button('open-route','Inspect cancellation in step 3','data-step="2"')+'<details><summary>Eight tabulated ordinates</summary>'+table(['Index','Re ρ','Im ρ (rounded)'],ordinates.map((t,i)=>tr([i+1,'½',t.toFixed(9)])).join(''))+link('zeros')+link('zeroSource')+'</details></section>';
}

function factorLayers(counts) {
  const {m,prime,first,increment,actual}=counts;
  const start=Math.max(1,m-3), last=Math.max(3,m);
  const stages=Array.from({length:last-start+1},(_,i)=>start+i);
  const additions=stages.map(i=>i===1?first:increment);
  const columns=Math.min(24,Math.max(...additions));
  const left=m>999?102:60, pitch=Math.min(15,(280-left)/columns);
  let y=start===1?2:24;
  const lead=start===1?'':'<text class="lift-carried" x="1" y="15">Earlier lifts: '+fmt(first+(start-2)*increment)+' factors</text>';
  const rows=additions.map((added,i)=>{
    const stage=stages[i], active=stage<=m, height=Math.ceil(added/columns)*pitch+8;
    const center=y+height/2;
    let tokens='';
    if(active) {
      for(let j=0;j<added;j++) {
        const forced=j<(stage===1?counts.floorFirst:counts.floorIncrement);
        tokens+=glyph(left+(j%columns+.5)*pitch,y+4+(Math.floor(j/columns)+.5)*pitch,pitch*.39,prime,forced?'lift-forced':'lift-additional');
      }
    }
    const separator='<path d="M0 '+y+'H320" class="lift-rule"/>';
    const line='<g class="lift-row'+(stage===m?' current':'')+'">'+separator+
      '<text x="1" y="'+center+'">'+(m>99?'#':'Lift ')+stage+'</text>'+tokens+
      '<text x="319" y="'+center+'" text-anchor="end">'+(active?'+'+added:'—')+'</text></g>';
    y+=height;
    return line;
  }).join('');
  const label=actual+' factors of '+prime+' after '+m+(m===1?' lift.':' lifts.')+' First lift '+first+', then '+increment+' per lift.';
  return '<svg class="lift-layers" viewBox="0 0 320 '+(y+2)+'" role="img" aria-label="'+label+'"><title>'+label+'</title>'+lead+rows+'<path d="M0 '+y+'H320" class="lift-rule"/></svg>';
}

const liftSelect=prime=>'<select aria-label="Prime factor" data-change="liftPrime">'+opts(Object.fromEntries(determinant.map(row=>[row.p,row.p])),String(prime))+'</select>';

export function liftObservation(p) {
  const {m,prime,actual,added}=liftCounts(p);
  return m===1?'Each whole cell counts a factor of '+prime+'. The first lift supplies '+actual+'.':
    'Lift '+fmt(m)+' adds '+added+' factors of '+prime+', bringing the total to '+fmt(actual)+'. Each whole cell is one factor.';
}

export function liftExplanation(p) {
  const {prime,m,actual,guaranteed,first,increment,floorFirst,floorIncrement,tabulated}=liftCounts(p);
  const source=tabulated?'This count appears in Rubinstein’s table.':'This count follows from Rubinstein’s recurrence (A.23). His table covers lifts 1–3.';
  return '<p>Each whole cell here counts one factor of '+prime+' in the determinant. After '+fmt(m)+(m===1?' lift':' lifts')+' that count is exactly '+fmt(actual)+'. '+source+' '+link('outline',46)+'</p>'+
    '<p>On the ruler, one gap is already exact. Stacking makes it easier to see. If you read the whole stack once to within one grid step, dividing by m gives the gap per copy to within 1/m of a step. Copying a rounded reading repeats its error.</p>'+
    '<p>The proof uses an independent ceiling. Call the surplus of forced divisibility per lift D. The lift chain repeats this surplus m times. A separate size estimate bounds the total by B.</p>'+
    '<p class="lift-equation">mD ≤ B &nbsp; ⇒ &nbsp; D ≤ B/m</p>'+
    '<p>B can grow with m. The gain depends on controlling B/m. Key costs grow like m², and the construction controls them for roughly √x lifts at scale x. '+link('outline',33)+'</p>'+
    '<details class="lift-details"><summary>How does this locate the zeros?</summary><p>The surplus involves contributions from all the eligible prime powers. Comparing two cutoffs gives a ceiling on how far their weighted sum can rise above its expected value at large cutoffs.</p><p>A zeta zero to the right of ½ would produce oscillations. The proof chooses a quadratic field that keeps the zero’s contribution from being cancelled. The sum would then rise above the ceiling. This rules out such a zero, and the functional equation rules out its reflection on the left. '+link('outline',2)+link('checkShort')+'</p></details>'+
    '<details class="lift-details"><summary>Remove common baseline</summary><p>The upper and lower volume estimates share a baseline h. Its coefficient in their difference is nonpositive because the number of independent vectors is at most the dimension of the space. Since h ≥ 0, this term can be dropped from the upper bound. After normalizing and controlling the costs, the proof obtains m · rem ≤ f a (log b)⁵. Here rem plays the role of the surplus D above. '+link('outline',33)+link('inequality')+'</p></details>'+
    '<details class="lift-details"><summary>How were these factors counted?</summary><p>In the ℚ(√−23) example, nine lifted vectors have a squared volume called a Gram determinant. We count factors in its reduced numerator. The first lift supplies '+first+' factors of '+prime+' and each later lift adds '+increment+', because H<sub>m</sub> = H₁(det Π)<sup>3(m−1)</sup>.</p>'+
    '<p>Solid cells mark guaranteed factors, dashed cells the extra factors. The guarantee is '+floorFirst+' initially and '+floorIncrement+' per later lift, giving '+fmt(guaranteed)+' here. Later lifts use derivatives of degrees 25 and 27. For each Gram entry, take twice the guaranteed derivative exponent, subtract the factorial exponent, and take the smaller result over those degrees. Each determinant product uses nine entries. '+link('outline',46)+'</p></details>';
}

export function renderLiftOverlay(host,ctx) {
  const c=liftCounts(ctx.state.proof);
  // Keep each token countable. Beyond three rows, carry earlier lifts as
  // an exact subtotal and draw just the current layer at the same scale.
  const carry=c.actual>90?c.actual-c.added:0;
  const visible=c.actual-carry, columns=30, pitch=9.8;
  let cells='';
  for(let i=0;i<visible;i++) {
    const x=3+(i%columns+.5)*pitch,y=3+(Math.floor(i/columns)+.5)*pitch;
    const index=i+carry;
    const first=index<c.first, offset=first?index:(index-c.first)%c.increment;
    const required=offset<(first?c.floorFirst:c.floorIncrement);
    const previous=index<c.actual-c.added;
    cells+=glyph(x,y,pitch*.41,c.prime,(previous?'lift-earlier ':'')+(required?'lift-forced':'lift-additional'));
  }
  const height=6+Math.ceil(visible/columns)*pitch;
  const label=c.actual+' factors of '+c.prime+'. This lift adds '+c.added+', with '+c.forced+' guaranteed. '+(carry?carry+' earlier factors are carried as a subtotal.':'Every factor is drawn.');
  host.innerHTML='<section class="lift-overlay" aria-label="Determinant factor count"><div class="lift-model"><span>ℚ(√−23) determinant</span><label>Factor '+liftSelect(c.prime)+'</label></div>'+
    (carry?'<div class="lift-carry">'+fmt(carry)+' earlier factors + '+c.added+' shown</div>':'')+
    '<svg class="lift-new-layer" viewBox="0 0 300 '+height+'" preserveAspectRatio="xMinYMid meet" role="img" aria-label="'+label+'"><title>'+label+'</title>'+cells+'</svg>'+
    '<div class="lift-overlay-counts"><span>Exact <b>'+fmt(c.actual)+'</b></span><span>Guaranteed <b>'+fmt(c.guaranteed)+'</b></span></div>'+
    '<a class="lift-source" href="'+sources.outline[1]+'#page=46" target="_blank" rel="noopener">'+(c.tabulated?'Tabulated · Appendix A.4':'Derived · Appendix A.4, eq. A.23')+' ↗</a></section>';
  const selector=host.querySelector('[data-change="liftPrime"]');
  const choose=()=>{
    ctx.update({proof:{...ctx.state.proof,liftPrime:Number(selector.value)}});
    host.querySelector('[data-change="liftPrime"]')?.focus({preventScroll:true});
  };
  selector.addEventListener('change',choose);
  return ()=>selector.removeEventListener('change',choose);
}

function liftFactors(p) {
  const c=liftCounts(p);
  const stages=[1,2,3,4].map(i=>button('lift-stage',i,'data-stage="'+i+'" aria-label="Show '+i+(i===1?' lift':' lifts')+'" aria-pressed="'+(c.m===i)+'"')).join('');
  const controls='<label>Factor '+liftSelect(c.prime)+'</label><div class="lift-stages" role="group" aria-label="Number of lifts"><span>Lifts</span>'+stages+'</div>';
  return '<div class="lift-inputs">'+controls+'</div><p>'+liftObservation(p)+' Each cell counts one whole factor.</p>'+
    '<figure>'+factorLayers(c)+'<figcaption class="lift-totals" aria-live="polite"><span>'+(c.tabulated?'Measured':'Derived')+' <b>'+fmt(c.actual)+'</b></span><span>Guaranteed <b>'+fmt(c.guaranteed)+'</b></span></figcaption></figure>'+
    '<details class="lift-details"><summary>What changes with each lift?</summary>'+liftExplanation(p)+
    table(['Prime','Exact','Guaranteed'],determinant.map(row=>{const r=liftCounts({m:c.m,liftPrime:row.p});return tr([row.p,fmt(r.actual),fmt(r.guaranteed)]);}).join(''),'Nine vectors after '+fmt(c.m)+(c.m===1?' lift':' lifts'))+
    button('svg','Export factor SVG')+'</details>';
}

function liftBound(p) {
  const cancelled=!!p.cancelMain;
  const comparison=cancelled
    ? '<p>(n − D)h ≤ 0. Dropping it, dividing by n and bounding the costs gives</p><p class="lift-equation">m · rem ≤ f a (log b)⁵</p>'
    : '<p>The two volume estimates share a baseline h. Comparing them gives</p><p class="lift-equation">n m · rem ≤ <b>(n − D)h</b> + (3D + n)E + 2δ</p>';
  return '<p>Each lift repeats the surplus in the weighted pulse sum. A bound on the volume limits how large m copies of that surplus can be.</p>'+
    comparison+button('cancel-main',cancelled?'Restore baseline':'Remove common baseline','aria-pressed="'+cancelled+'"')+
    '<details class="lift-details" '+(p.matrixShown?'open':'')+'><summary>Why about √x lifts?</summary><p>One lift adds the divisibility gain once. After m lifts the gain is m times as large. Key costs can grow like m². The construction controls those costs for √x ≤ m ≤ 2√x. Dividing by m then gives a square-root saving.</p>'+
    '<p>Comparing two cutoffs turns that saving into an eventual upper bound on the centered pulse sum. A suitable quadratic twist would make an off-line zero violate that bound.</p>'+
    '<p>'+link('outline',33)+link('remark',1)+'</p>'+
    '<details class="lift-details"><summary>Read the inequality</summary><p>rem combines prime-sum errors. The n independent forms nearly fill D dimensions, so n ≤ D. The common baseline h is nonnegative. E bounds errors in squared lengths, and δ accounts for the index correction. Here a = xb, b is an auxiliary weight, and f counts infinite places.</p><p>Theorems A and B control the volume from above. Theorem C bounds it from below. The three-lift example measures factors in a specific determinant. The bound uses all the selected primes and the losses across the whole chain.</p>'+link('inequality')+link('eto')+'</details>'+planat(p)+'</details>';
}

function liftView(p) {
  const bound=p.liftView==='bound';
  const pane=(key,label)=>button('lift-view',label,'data-lift-view="'+key+'" aria-pressed="'+(bound===(key==='bound'))+'"');
  return '<section class="lift-bench"><nav class="lift-tabs" aria-label="Theta lifts">'+pane('factors','Count factors')+pane('bound','Bound the sum')+'</nav>'+
    (bound?liftBound(p):liftFactors(p))+
    '<details class="lift-details"><summary>How does this relate to grid copies?</summary><p>Each copy on the ruler extends two lengths. Their gap accumulates while one grid step stays fixed. Each lift in the proof adds divisibility. A bound on the resulting volume gives that repetition its force.</p>'+button('copy-ruler','Compare ruler copies')+'</details></section>';
}

export function renderLifts(host,ctx) {
  return renderProof(host,ctx,true);
}

function planat(p) {
  const prime=okInt(p.matrixPrime,2,7,3), primeOptions=[2,3,5,7], q=primeOptions.includes(prime)?prime:3;
  const exponent=okInt(p.matrixPower,1,24,3), det=BigInt(q)**BigInt(exponent);
  return '<details class="panel proof-body" '+(p.matrixShown?'open':'')+'><summary>Rational matrices · Planat’s examples</summary><h3>Correct the denominator</h3><p>The vectors (1, 2)/5 and (4, −2)/5 have Gram determinant 4/25. Applying the row correction U = [[5, 0], [1, 1]] multiplies their squared covolume by det(U)² = 25. The corrected Gram matrix [[5, 1], [1, 1]] has determinant 4.</p><h3>Measure cancellation</h3><form data-form="matrix" class="proof-controls">'+field('Prime p','<select name="matrixPrime">'+opts(Object.fromEntries(primeOptions.map(x=>[x,x])),String(q))+'</select>')+field('Exponent N',num('matrixPower',exponent,1,24))+'<button class="primary">Calculate determinant</button></form><p class="proof-formula">B = [[1, 1], [1, '+String(1n+det)+']]</p><div class="metrics">'+metric('det B',String(det))+metric('Gram determinant',String(det*det))+metric('Entry valuations','0, 0, 0, 0')+'</div><p>All entries are units at '+q+'. Subtraction in the determinant leaves '+q+'<sup>'+exponent+'</sup>. These are exact integer calculations.</p>'+link('planat')+'</details>';
}

function routeSelection(p,ctx,step,edition) {
  let t;
  try { t=readTerm(ctx.state.selected,ctx.state.r,p.d??9239,ctx.state.cutoff,edition); } catch { return ''; }
  const n=fmtBig(t.n), cutoff=fmtBig(t.x);
  let text;
  if(edition==='original') {
    text=step===1?'In the original announcement the ramp X/k − 1 is X times the Epsilon area. At the selected edge '+cutoff+', tick '+n+' adds '+(t.status==='admitted'?'('+t.coefficient+') × log '+t.power.base:'zero')+' to the uncentered sum. The full ramp counts every prime power in range.'
      :step===3?'A chain of lifts repeats divisibility by a prime. The two lobes inside a Prime Cell describe addition. Repeating whole cells in the lift model represents an exponent in a determinant.'
      :'The selected cell is a finite example. This original route controls a family of character sums on long windows of cutoffs before drawing its conclusion about zeros.';
  } else if(step===1) {
    text=t.status==='admitted'?'Tick '+n+' survives both filters. At the edge '+cutoff+', it adds ('+t.coefficient+') × log '+t.power.base+' to the sum.'
      :'Tick '+n+' contributes zero at the edge '+cutoff+'. '+(t.status==='residue'?'Its remainder is '+t.residue+'; the sum requires 1.':t.status==='outside'?'It falls past the edge.':t.status==='endpoint'?'The smoothing rectangle has zero width.':t.status==='character'?'Its character multiplier is zero.':'It has no eligible prime-power weight.');
  } else if([4,5,6,7,10,11,12,13].includes(step)) {
    text='A prime cell identifies a base prime. In the lift example, repeating an entire 11-cell counts factors of 11 in the Gram determinant. The two lobes inside each cell keep their additive meaning.';
  } else if([8,9].includes(step)) {
    text='The membrane lets you measure individual terms and add them at a finite cutoff. The proof compares two estimates for the same volume to control the sum after its expected trend is removed, even as the cutoff grows.';
  } else {
    text='A zero away from the critical line would force a disturbance in weighted prime counts. The proof chooses a quadratic field to keep that signal from cancelling, then shows the disturbance is incompatible with the eventual bound.';
  }
  return '<p class="proof-connection"><strong>Connection to the instrument.</strong> '+text+'</p>';
}

const fmtBig=n=>n.toLocaleString('en-US');

function route(p,ctx) {
  const edition=p.edition==='original'?'original':'short', list=edition==='short'?shortSteps:originalSteps;
  const i=okInt(p.step,0,list.length-1,0), row=list[i];
  const diagrams=edition==='short'?['Prime sums and twists','CM derivatives','Lifted forms A + B','Covolume bound C','One-sided bound','Zero exclusion']:['Analytic windows','Theta chain','Cohomological bound','Stepanov balance','Dirichlet GRH'];
  const active=edition==='short'?[5,0,5,0,1,1,1,3,3,4,2,2,2,3,5][i]:[4,0,3,1,2][i];
  return '<section class="panel proof-body"><div class="proof-controls">'+field('Proof edition','<select data-change="edition">'+opts({short:'Shortened · 25 November',original:'Original · 20 November'},edition)+'</select>')+field('Step','<select data-change="step">'+opts(Object.fromEntries(list.map((x,j)=>[j,(j+1)+'. '+x[0]])),String(i))+'</select>')+'</div><div class="proof-path" role="img" aria-label="Conceptual reading map">'+diagrams.map((x,j)=>'<span class="'+(j===active?'current':'')+'">'+x+'</span>').join('<i>→</i>')+'</div><div class="proof-route-body"><div><small>Step '+(i+1)+' of '+list.length+'</small><h2>'+row[0]+'</h2><p>'+row[1]+'</p>'+routeSelection(p,ctx,i,edition)+'<div class="proof-controls">'+button('step-prev','Previous',''+(i===0?'disabled':''))+button('step-next','Next',''+(i===list.length-1?'disabled':''))+button('to-tool','Open '+TABS[row[5]],'data-tool="'+row[5]+'"')+'</div></div><aside class="proof-route-meta"><div>'+row[3]+'</div><div>Related steps '+row[4]+'</div>'+link(edition==='short'?'outline':'roadmap',row[2])+(edition==='short'?'<a class="proof-ref" href="'+formalFiles[i].url+'" target="_blank" rel="noopener">Lean · '+formalFiles[i].name+' ↗</a>':link('checkOriginal'))+'</aside></div></section>'+
  '<details class="panel proof-body"><summary>All '+list.length+' steps</summary><ol class="proof-index">'+list.map((s,j)=>'<li>'+button('set-step',s[0],'data-step="'+j+'"')+'</li>').join('')+'</ol></details>';
}

function sourceView() {
  return '<section class="panel proof-body"><h2>Proof editions and evidence</h2><p>Source edition '+EDITION+'. The proved statements cover ζ and Dirichlet L-functions. Inside 0 &lt; Re(s) &lt; 1, zeros have real part ½. The nonvanishing statement to the right excludes the principal-character pole at s = 1.</p>'+developments.map(([date,title,status,desc,ids])=>'<article class="proof-source"><span>'+date+'</span><div><h3>'+title+'</h3><small>'+status+'</small><p>'+desc+'</p>'+ids.map(id=>link(id)).join('')+'</div></article>').join('')+'</section>';
}

function gcd(a,b) { while(b) [a,b]=[b,a%b];return a; }
function fraction(a,b) { const g=gcd(a,b);return b/g===1n?String(a/g):String(a/g)+'/'+String(b/g); }

function rectangle(t) {
  const {k,y}=t;
  if(k>y) return '';
  const x=30+290*k/y, wide=320-x;
  return '<svg viewBox="0 0 350 96" class="proof-rectangle" role="img" aria-label="Smoothing rectangle, horizontal width one minus k over y, vertical height one over k shown normalized"><path class="proof-area" d="M'+x+' 18h'+wide+'v48H'+x+'Z"/><path class="proof-axis" d="M30 66H320"/><path class="proof-mid" d="M'+x+' 14V70"/><text x="30" y="87">0</text><text x="320" y="87" text-anchor="end">1</text><text x="32" y="12">Height 1/k · normalized vertically</text></svg>';
}

function inspected(t,model) {
  const k=BigInt(t.k),y=BigInt(t.y);
  const rational=t.k<=t.y?fraction(y-k,k*y):'0 (above cutoff)';
  const code=t.p ? t.p+(t.h>1?'^'+t.h:''):'Λ = 0';
  const reason=t.reason || (t.chi===0?'Admitted · ramified prime power':'Admitted');
  return '<h3>Tick '+fmt(t.k)+'</h3><div class="proof-readout">'+
    metric('Prime-power form',code)+metric('k mod 18480',t.residue)+
    (t.chi===null?'':metric('Character χ(k)',t.chi===1?'+1':t.chi))+
    metric(model==='original'?'Ramp (y − k)/k':'Membrane area',model==='original'? (k<=y?fraction(y-k,k):'0'):rational)+
    metric('Weighted term',sci(t.contribution))+'</div><p>'+reason+' · cutoff '+fmt(t.y)+'</p>'+
    (t.k<=t.y?rectangle(t):'')+button('cell','Open cell '+t.k,'data-k="'+t.k+'"')+
    (t.p&&t.h>1?button('cell','Open base prime '+t.p,'data-k="'+t.p+'"'):'');
}

function calculatorFrame(p,tab,ctx) {
  const model=tab==='counts'?'counts':choice(p.model,MODELS,'short');
  const y=okInt(p.y,1,SUM_LIMIT,1000000), d=okInt(p.d,9239,SUM_LIMIT,9239);
  const filter=choice(p.filter,{positive:1,excluded:1,all:1},'positive');
  const counts=model==='counts';
  const sharedCutoff=Number(ctx.state.cutoff||10**ctx.state.r);
  const formula=counts?'π(x) counts primes · θ(x) = ∑ log p · ψ(x) = ∑ Λ(k)':model==='original'?FORMULAS.original:model==='short'?FORMULAS.short:FORMULAS.teaching;
  const selected=Number(ctx.state.selected);
  const k=okInt(p.termK,1,TERM_LIMIT,okInt(selected,1,TERM_LIMIT,258721)), ty=okInt(p.termY,1,TERM_LIMIT,y);
  return '<div class="proof-sum-top"><section class="panel proof-body"><h2>'+(counts?'Counting primes and prime powers':'Weighted prime-power sum')+'</h2><form data-form="calc" class="proof-controls">'+
    (counts?'':field('Sum','<select name="model" data-change="model">'+opts(MODELS,model)+'</select>'))+field(counts?'Cutoff x':'Cutoff y',num('y',y,1,SUM_LIMIT))+
    (model==='short'?field('Auxiliary prime d',num('d',d,9239,SUM_LIMIT)):'')+'<button class="primary">Calculate</button></form>'+
    '<p class="proof-formula">'+formula+'</p><div class="proof-presets">'+button('preset','10','data-y="10"')+button('preset','100','data-y="100"')+button('preset','258721','data-y="258721"')+button('preset','258722','data-y="258722"')+button('preset','10⁶','data-y="1000000"')+
    (Number.isSafeInteger(sharedCutoff)&&sharedCutoff>=1&&sharedCutoff<=SUM_LIMIT?button('preset','Use membrane cutoff','data-y="'+sharedCutoff+'"'):'')+'</div></section></div>'+
    '<div data-result aria-live="polite"><p>Calculating… '+button('cancel-job','Cancel calculation')+'</p></div>'+
    '<section class="panel proof-body"><h2>Inspect a single tick</h2><form data-form="term" class="proof-controls">'+field('Tick k',num('k',k,1,TERM_LIMIT))+field('Inspector cutoff',num('termY',ty,1,TERM_LIMIT))+'<button class="primary">Inspect tick</button>'+button('selected-term','Use workspace selection')+button('cube','21121³')+'</form><p class="proof-note">Single terms support exact integer inputs through 10¹⁴. Calculated logarithms use binary64. The main sum covers integer cutoffs through 10⁶.</p><div data-term aria-live="polite"></div></section>'+
    '<div class="proof-links">'+(model==='short'?link('outline',7):model==='original'?link('remark',3):counts?link('checkShort'):link('planat'))+'</div>';
}

function sumResult(r,p,tab) {
  const counts=tab==='counts', model=r.model, y=r.y;
  const obs=choice(p.observable,{pi:1,theta:1,psi:1,error:1},'error');
  const powers=r.rows.map(t=>tr([button('inspect-row',fmt(t.k),'data-k="'+t.k+'"'),t.p+(t.h>1?'<sup>'+t.h+'</sup>':''),t.residue,t.chi===null?'—':t.chi,sci(t.contribution),t.reason||'Contributes'])).join('');
  const metrics=counts?metric('π(x)',fmt(r.pi))+metric('θ(x)',sci(r.theta))+metric('ψ(x)',sci(r.psi)):
    model==='original'?metric('Raw ramp',sci(r.sum))+metric('−y log y',sci(-y*Math.log(y)))+metric('(1 + γ)y',sci((1+r.euler)*y))+metric('F(y)',sci(r.center)):
    metric('Weighted sum',sci(r.sum))+metric('Contributing powers',fmt(r.positive))+(model==='short'?metric('Centered R<sub>d</sub>(y)',sci(r.sum-Math.log(y)/3840)+' − c<sub>d</sub>'):'');
  let lines=[{name:'Finite sum',points:r.points.map(t=>[t.x,counts?t[obs]:t.ramp])}];
  let bound='';
  if(counts&&obs==='error'&&p.envelope!==false) {
    const boundary=r.points.filter(t=>t.x>=73.2).map(t=>[t.x,Math.sqrt(t.x)*Math.log(t.x)**2/(8*Math.PI)]);
    if(y>=73.2 && (!boundary.length||boundary[0][0]>73.2)) boundary.unshift([73.2,Math.sqrt(73.2)*Math.log(73.2)**2/(8*Math.PI)]);
    if(boundary.length) lines.push({name:'Schoenfeld upper',points:boundary,style:'alt'},{name:'Schoenfeld lower',points:boundary.map(([x,v])=>[x,-v]),style:'alt'});
    bound=y<73.2?'The Schoenfeld range begins at x = 73.2.':'Dashed bounds · ±√x log²(x)/(8π), x ≥ 73.2.';
  }
  const ys=lines.flatMap(line=>line.points.map(pt=>pt[1]));
  let ymin=Math.min(0,...ys),ymax=Math.max(0,...ys);if(ymin===ymax)ymax=ymin+1;
  const title=counts?{pi:'Prime count π(x)',theta:'Chebyshev θ(x)',psi:'Chebyshev ψ(x)',error:'Chebyshev error ψ(x) − x'}[obs]:model==='original'?'Centered ramp F(x)':'Smoothed sum up to x';
  const filter=choice(p.filter,{positive:1,excluded:1,all:1},'positive');
  return '<section class="panel proof-body"><div class="proof-titleline"><h2>'+title+'</h2>'+(counts?field('Observable','<select data-change="observable">'+opts({pi:'π(x)',theta:'θ(x)',psi:'ψ(x)',error:'ψ(x) − x'},obs)+'</select>'):'')+'</div>'+
   plot(lines,title,'Horizontal axis · integer cutoff x. '+fmt(r.points.length)+' sampled cutoffs. '+bound,[1,Math.max(2,y),ymin,ymax],true)+
   (counts&&obs==='error'?'<label><input type="checkbox" data-change="envelope" '+(p.envelope!==false?'checked':'')+'> Show Schoenfeld envelope</label>':'')+
   '<div class="metrics">'+metrics+'</div>'+
   (model==='short'?'<p class="proof-note">R<sub>d</sub>(y) = S<sub>d</sub>(y) − log(y)/3840 − c<sub>d</sub>. The validated logarithmic-derivative constant is unavailable for this edition. The displayed offset is rounded.</p>':
    model==='original'?'<p class="proof-note">Euler’s constant γ ≈ 0.577215664902. The original ramp and its centering terms are shown at the selected cutoff.</p>':
    model==='counts'?'<p class="proof-note">Counts are exact. θ and ψ are compensated sums of rounded log p. Each row below shows a ψ jump.</p>':
    '<p class="proof-note">Worked Dirichlet character · no residue filter. Inert odd powers contribute twice; ramified powers once. Split powers and even inert powers contribute zero.</p>')+'</section>'+
   '<section class="panel proof-body"><div class="proof-titleline"><h2>Prime-power terms</h2>'+field('Rows','<select data-change="filter">'+opts({positive:'Contributing',excluded:'Excluded',all:'All prime powers'},filter)+'</select>')+'</div>'+
   table(['Tick k','pʰ','k mod Q','χ(k)',counts?'Jump log p':'Contribution','Result'],powers||tr(['No matching rows','—','—','—','—','—']),'Q = 18480 · '+fmt(r.matches)+' matching prime powers')+
   '<div class="proof-controls">'+button('page-prev','Previous page',r.page>0?'':'disabled')+'<span>'+ (r.pages?'Page '+(r.page+1)+' / '+r.pages:'0 pages')+'</span>'+button('page-next','Next page',r.page+1<r.pages?'':'disabled')+button('csv','Export displayed rows')+button('all-csv','Export all matching rows')+'<span role="status" data-export-status></span>'+'</div></section>';
}

export function renderProof(host,ctx,directLifts=false) {
  const p=ctx.state.proof || {}, tab=directLifts?'lifts':choice(p.tab,TABS,'sum');
  const sumTab=tab==='counts'||tab==='sum';
  const model=tab==='counts'?'counts':choice(p.model,MODELS,'short'), y=okInt(p.y,1,SUM_LIMIT,1000000), d=okInt(p.d,9239,SUM_LIMIT,9239);
  const page=okInt(p.page,0,SUM_LIMIT,0), filter=choice(p.filter,{positive:1,excluded:1,all:1},'positive');
  const key=[model,y,d,filter,page].join('/');
  const tabs=Object.entries(TABS).map(([k,name])=>button('tab',name,'data-tab="'+k+'" aria-pressed="'+(tab===k)+'"')).join('');
  const titles={sum:'Inspect each term in the prime sum used to bound zeros.',counts:'Compare three ways to count primes on a common scale.',zeros:'Compare measured ordinates with a hypothetical off-line zero.',lifts:'Measure repeated prime factors in a three-lift model.',route:'Follow the argument from a prime sum to the critical line.',sources:'Inspect editions, formal checks and written reconstructions.'};
  host.innerHTML='<section class="proof-work">'+(directLifts?'':'<header class="proof-heading"><h2>Proof tools</h2><p>'+titles[tab]+'</p></header><nav class="proof-tabs" aria-label="Proof tools">'+tabs+'</nav>')+
    (sumTab?calculatorFrame(p,tab,ctx):tab==='zeros'?zeros(p):tab==='lifts'?liftView(p):tab==='route'?route(p,ctx):sourceView())+'</section>';
  const root=host.querySelector('.proof-work');
  let worker=null, disposed=false, calcResult=null;
  const change=(patch,focus='',shared={})=>{
    ctx.update({...shared,proof:{...ctx.state.proof,...patch}});
    if(focus) host.querySelector(focus)?.focus({preventScroll:true});
  };
  const needWorker=()=>{
    if(worker)return worker;
    worker=new Worker(new URL('./proof-worker.js',import.meta.url),{type:'module'});
    worker.onmessage=({data})=>{
      if(disposed)return;
      if(data.id==='csv') {
        const status=root.querySelector('[data-export-status]');
        if(data.error){status.textContent=data.error;return;}
        ctx.download('prime-proof-'+model+'-'+filter+'.csv',data.result,'text/csv');
        if(status)status.textContent='Exported all matching rows.';
        return;
      }
      const el=root.querySelector(data.id==='sum'?'[data-result]':'[data-term]');
      if(!el)return;
      if(data.error){el.textContent=data.error;return;}
      if(data.id==='sum') {
        calcResult=data.result;
        if(cache.size>=16)cache.delete(cache.keys().next().value);
        cache.set(key,calcResult);el.innerHTML=sumResult(calcResult,p,tab);
      } else el.innerHTML=inspected(data.result,model);
    };
    worker.onerror=()=>{
      if(disposed)return;
      root.querySelector('[data-result]').textContent='Calculation worker failed. Reload the instrument or retry.';
      root.querySelector('[data-term]').textContent='Calculation worker unavailable.';
    };
    return worker;
  };
  function send(msg) {
    try { needWorker().postMessage(msg); }
    catch(error){const el=root.querySelector(msg.id==='sum'?'[data-result]':'[data-term]');if(el)el.textContent='Worker unavailable. '+error.message;}
  }
  function selectTerm(k,cutoff,commitCutoff=false) {
    const patch={selected:String(k)};
    if(commitCutoff)patch.cutoff=String(cutoff);
    ctx.update({...patch,proof:{...ctx.state.proof,termK:k,termY:cutoff,...(commitCutoff&&cutoff<=SUM_LIMIT?{y:cutoff,page:0}:{})}});
  }
  if(sumTab) {
    if(cache.has(key)){calcResult=cache.get(key); root.querySelector('[data-result]').innerHTML=sumResult(calcResult,p,tab);}
    else send({id:'sum',action:'sum',model,y,d,page,filter});
    const selected=Number(ctx.state.selected);
    const termY=okInt(p.termY,1,TERM_LIMIT,y);
    if(Number.isSafeInteger(selected)&&selected>=1&&selected<=TERM_LIMIT) {
      root.querySelector('[name="k"]').value=String(selected);
      send({id:'term',action:'term',model,y:termY,d,k:selected});
    } else root.querySelector('[data-term]').textContent='The workspace selection is outside the single-term range 1 through 10¹⁴. Enter a tick to inspect.';
  }
  root.addEventListener('submit',e=>{
    e.preventDefault();
    const data=new FormData(e.target), number=name=>Number(data.get(name));
    switch(e.target.dataset.form) {
      case 'calc': {
        const cutoff=number('y'), proposedD=data.has('d')?number('d'):d;
        if(model==='short') {
          try { validD(proposedD); } catch(error) {const input=e.target.elements.d;input.setCustomValidity(error.message);input.reportValidity();input.setCustomValidity('');return;}
        }
        change({model:data.get('model')||p.model,y:cutoff,d:proposedD,page:0,termY:cutoff},'[name="y"]',{cutoff:String(cutoff)});break;
      }
      case 'term': selectTerm(number('k'),number('termY'),true);break;
      case 'matrix': change({matrixPrime:number('matrixPrime'),matrixPower:number('matrixPower'),matrixShown:true},'[name="matrixPower"]');break;
      case 'zero': change({beta:number('beta'),gamma:number('gamma'),zeroCount:number('zeroCount')},'[name="beta"]');break;
    }
  });
  root.addEventListener('change',e=>{
    const el=e.target, action=el.dataset.change;
    if(!action)return;
    if(action==='edition') {
      const list=p.edition==='original'?originalSteps:shortSteps;
      const i=okInt(p.step,0,list.length-1,0);
      change({edition:el.value,step:list[i][6]},'[data-change="edition"]');return;
    }
    if(action==='step'){change({step:Number(el.value)},'[data-change="step"]');return;}
    if(action==='liftPrime'){change({liftPrime:Number(el.value)},'[data-change="liftPrime"]');return;}
    if(action==='envelope'){change({envelope:el.checked},'[data-change="envelope"]');return;}
    change({[action]:el.value,page:0},'[data-change="'+action+'"]');
  });
  root.addEventListener('click',e=>{
    const el=e.target.closest('[data-pact]');
    if(!el)return;
    const list=p.edition==='original'?originalSteps:shortSteps;
    const step=okInt(p.step,0,list.length-1,0);
    switch(el.dataset.pact) {
      case 'tab':change({tab:el.dataset.tab,page:0},'[data-tab="'+el.dataset.tab+'"]');break;
      case 'preset':change({y:Number(el.dataset.y),termY:Number(el.dataset.y),page:0},'[name="y"]',{cutoff:el.dataset.y});break;
      case 'inspect-row':selectTerm(Number(el.dataset.k),y);host.querySelector('[data-form="term"]')?.scrollIntoView({block:'center'});break;
      case 'cell':ctx.select(el.dataset.k,'cells');break;
      case 'cube':selectTerm(21121**3,21121**3+1,true);break;
      case 'selected-term':{
        const k=Number(ctx.state.selected);
        if(!Number.isSafeInteger(k)||k<1||k>TERM_LIMIT)ctx.notify('Select an integer from 1 to 10¹⁴.');
        else selectTerm(k,y);
        break;
      }
      case 'page-prev':change({page:Math.max(0,page-1)});break;
      case 'page-next':if(calcResult && page+1<calcResult.pages)change({page:page+1});break;
      case 'cancel-main':change({cancelMain:!p.cancelMain},'[data-pact="cancel-main"]');break;
      case 'lift-view':change({liftView:el.dataset.liftView},'[data-lift-view="'+el.dataset.liftView+'"]');break;
      case 'lift-stage':change({m:Number(el.dataset.stage)},'[data-stage="'+el.dataset.stage+'"]');break;
      case 'copy-ruler':ctx.openPane('copies');break;
      case 'set-step':change({step:Number(el.dataset.step)},'[data-change="step"]');break;
      case 'step-prev':change({step:Math.max(0,step-1)},'[data-change="step"]');break;
      case 'step-next':change({step:Math.min(list.length-1,step+1)},'[data-change="step"]');break;
      case 'open-route':change({tab:'route',edition:'short',step:Number(el.dataset.step)},'[data-change="step"]');break;
      case 'to-tool':change({tab:el.dataset.tool,model:p.edition==='original'?'original':'short',page:0},'[data-tab="'+el.dataset.tool+'"]');break;
      case 'cancel-job':
        worker?.terminate();worker=null;
        root.querySelector('[data-result]').innerHTML='<p>Calculation cancelled. '+button('retry','Run again')+'</p>';
        if(!root.querySelector('[data-term]').textContent)root.querySelector('[data-term]').textContent='Term calculation cancelled.';
        break;
      case 'retry':change({});break;
      case 'svg':{
        const graphic=el.closest('figure,section')?.querySelector('svg');
        if(!graphic)break;
        const copy=graphic.cloneNode(true);
        const orig=[graphic,...graphic.querySelectorAll('*')],dest=[copy,...copy.querySelectorAll('*')];
        const attributes=['fill','stroke','stroke-width','stroke-dasharray','stroke-linecap','stroke-linejoin','font-size','font-family','color','dominant-baseline'];
        for(let i=0;i<orig.length;i++){
          const computed=getComputedStyle(orig[i]);
          for(const attr of attributes)dest[i].setAttribute(attr,computed.getPropertyValue(attr));
        }
        copy.setAttribute('xmlns','http://www.w3.org/2000/svg');
        const v=graphic.viewBox.baseVal;copy.setAttribute('width',String(v.width));copy.setAttribute('height',String(v.height));
        const ns='http://www.w3.org/2000/svg', bg=document.createElementNS(ns,'rect');
        bg.setAttribute('width','100%');bg.setAttribute('height','100%');bg.setAttribute('fill',getComputedStyle(root).getPropertyValue('--surface'));
        copy.insertBefore(bg,copy.firstChild);
        const desc=document.createElementNS(ns,'desc');
        const sourceId=tab==='zeros'?'zeros':tab==='lifts'?'outline':model==='original'?'remark':model==='short'?'outline':model==='counts'?'checkShort':'planat';
        desc.textContent=[EDITION,tab,TABS[tab],graphic.getAttribute('aria-label'),el.closest('figure')?.querySelector('figcaption')?.textContent,'cutoff '+y,'d '+d,sources[sourceId][1],JSON.stringify(p)].filter(Boolean).join(' · ');
        copy.insertBefore(desc,bg);
        if(!copy.querySelector('title')) {const title=document.createElementNS(ns,'title');title.textContent=graphic.getAttribute('aria-label')||TABS[tab];copy.prepend(title);}
        ctx.download('prime-proof-'+tab+'.svg',new XMLSerializer().serializeToString(copy),'image/svg+xml');break;
      }
      case 'csv':
      case 'all-csv':{
        if(!calcResult)break;
        const sourceId=model==='counts'?'checkShort':model==='original'?'remark':model==='short'?'outline':'planat';
        const url=sources[sourceId][1]+(sourceId==='outline'?'#page=7':sourceId==='remark'?'#page=3':'');
        if(el.dataset.pact==='csv'){
          ctx.download('prime-proof-'+model+'-page-'+(page+1)+'.csv',csvRows(calcResult.rows,{edition:EDITION,url,y,d,model}),'text/csv');
        } else {
          root.querySelector('[data-export-status]').textContent='Preparing '+fmt(calcResult.matches)+' rows…';
          send({id:'csv',action:'csv',model,y,d,filter,edition:EDITION,url});
        }
        break;
      }
    }
  });
  return ()=>{disposed=true;worker?.terminate();};
}
