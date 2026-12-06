const outline = 'https://math.uwaterloo.ca/~mrubinst/alpoge_claude_grh/rh-outline.pdf';
const fmt = n => n.toLocaleString('en-US');
const source = (page, label) => '<a href="'+outline+'#page='+page+'">'+label+'</a>';
const ink = 'var(--ink)', accent = 'var(--accent)', muted = 'var(--muted)', line = 'var(--line)';
const d = 9239, q = 18480, maxTick = 1000000;

// For this fixed prime field every nonzero square occurs twice.
const squares = new Set();
for (let j = 1; j <= (d - 1) / 2; j++) squares.add(j * j % d);

function primePower(n) {
  if (n < 2) return null;
  let p = 2;
  while (p*p <= n && n%p !== 0) p = p === 2 ? 3 : p+2;
  if (p*p > n) p = n;
  let m = n, h = 0;
  while (m%p === 0) { m /= p; h++; }
  return m === 1 ? {p,h} : null;
}

function ratio(n,den) {
  let a = n, b = den;
  while (b) [a,b] = [b,a%b];
  const top = n/a, bot = den/a;
  return bot === 1 ? String(top) : top+'/'+bot;
}

function row(k,x) {
  const power = primePower(k);
  const residue = k%q, field = k%d;
  const chi = field === 0 ? 0 : squares.has(field) ? 1 : -1;
  const active = k <= x && power && residue === 1 && chi !== 1;
  const coefficient = active ? ratio((1-chi)*(x-k),k*x) : '0';
  return {power,residue,chi,coefficient};
}

function svg(title,body,height) {
  return '<svg class="diagram" width="100%" viewBox="0 0 400 '+height+'" role="img" aria-label="'+title+'" style="display:block;font-family:inherit">'+body+'</svg>';
}
function label(x,y,value,anchor='start',color=ink,bold=false) {
  return '<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" fill="'+color+'" font-size="16" font-weight="'+(bold?650:450)+'">'+value+'</text>';
}
function rule(x1,y1,x2,y2,color=line,dash='') {
  return '<line x1="'+x1+'" x2="'+x2+'" y1="'+y1+'" y2="'+y2+'" stroke="'+color+'" stroke-width="1.5" '+(dash?'stroke-dasharray="'+dash+'"':'')+'/>';
}

function ledgerDrawing(k,x) {
  let marks='';
  const first=Math.max(1,k-2);
  for (let i=0;i<5;i++) {
    const n=first+i, y=66+i*27;
    const {power}=row(n,x), picked=n===k;
    if(picked)marks+='<rect x="8" y="'+(y-18)+'" width="384" height="25" fill="var(--tint)"/>'+rule(8,y-18,8,y+7,accent);
    marks+=label(22,y,fmt(n),'start',picked?accent:ink,picked);
    const sheet=n>x?'outside':power?.h===1?'1 sheet':'0';
    marks+=label(174,y,sheet,'middle',n>x?muted:ink,picked);
    marks+=label(375,y,n>x?'outside':power?'log '+fmt(power.p):'0','end',n>x?muted:ink,picked);
    marks+=rule(8,y+8,392,y+8);
  }
  const a=25,b=371,px=a+(b-a)*Math.min(k/x,1), y=232;
  let rail=label(a,y-15,'Ruler position')+label(b,y-15,'Endpoint '+fmt(x),'end');
  rail+=rule(a,y,b,y)+rule(a,y-4,a,y+4)+rule(b,y-6,b,y+6);
  if(k<=x)rail+=rule(px,y,b,y,accent)+'<circle cx="'+px+'" cy="'+y+'" r="5" fill="'+accent+'"/>';
  rail+=label(a,y+22,'0','start',muted)+label(b,y+22,k<=x?fmt(x-k)+' steps left':'Selected row beyond the endpoint','end',muted);
  return svg('Ledger at row '+k+', with the ordinary count and prime-power weight on adjacent rows',
    label(22,30,'Row')+label(174,30,'Prime pile','middle')+label(375,30,'Prime-power weight','end')+rule(8,41,392,41)+marks+rail,268);
}

const rowPresets = [
  [11,150,'Prime 11'],[121,150,'11 × 11'],[8,10,'2 × 2 × 2'],[12,20,'2 × 2 × 3'],
  [83,100,'83 of 100'],[258721,258721,'First passing row']
];

export function ledger(host) {
  host.innerHTML = '<figure class="figure"><div data-picture></div><figcaption>Each row belongs to one integer. The green mark locates the selected row on the ruler.</figcaption></figure>'+
    '<div class="controls"><label class="field">Row number <input data-k type="number" min="1" max="1000000" value="11" inputmode="numeric"></label>'+
    '<label class="field">Ruler endpoint <input data-x type="number" min="1" max="1000000" value="150" inputmode="numeric"></label>'+
    '<div class="actions"><button type="button" data-next>Next row</button><button type="button" data-widen>Add one ruler step</button></div>'+
    '<div class="field"><label>Try a row <select data-example><option value="">Choose an example</option>'+rowPresets.map((v,i)=>'<option value="'+i+'">'+v[2]+'</option>').join('')+'</select></label></div></div>'+
    '<div data-result class="readout" aria-live="polite"></div>'+
    '<details class="explain"><summary>Follow this row through the proof</summary><div data-proof></div></details>'+
    '<p class="explain">The ordinary pile counts each prime once. The proof keeps a second ledger of prime powers. Its logarithms turn products into sums. '+source(7,'Definition of the weighted sum')+'.</p>';
  const $=s=>host.querySelector(s);
  const tick=$('[data-k]'), end=$('[data-x]'), example=$('[data-example]');
  function render() {
    const k=tick.valueAsNumber,x=end.valueAsNumber;
    if(!tick.value || !end.value || !tick.checkValidity() || !end.checkValidity()) {
      $('[data-result]').textContent='Choose whole numbers from 1 through 1,000,000.';
      $('[data-picture]').replaceChildren();$('[data-proof]').replaceChildren();
      $('[data-next]').disabled=true;$('[data-widen]').disabled=true;
      return;
    }
    const {power,residue,chi,coefficient}=row(k,x);
    const primality=power?.h===1;
    const included=k<=x;
    const name=power?.h>1?fmt(k)+' is '+Array(power.h).fill(fmt(power.p)).join(' × ')+'. ':primality?fmt(k)+' is prime. ':k===1?'One has no prime factors. ':fmt(k)+' contains more than one distinct prime factor. ';
    const raw=power?'log '+fmt(power.p):'0';
    let outcome;
    if(!included) outcome='The endpoint comes before this row.';
    else if(!power) outcome='There is no prime-power weight to carry forward.';
    else if(residue!==1) outcome='The remainder test excludes this row.';
    else if(chi===1) outcome='The field multiplier is zero.';
    else if(x===k) outcome='The row passes both arithmetic tests. Its width reaches zero at the endpoint. Add one ruler step to give it positive weight.';
    else outcome='The row passes both arithmetic tests and has positive width.';
    const reading=coefficient==='0'?'0':coefficient+' × log '+fmt(power.p);
    $('[data-picture]').innerHTML=ledgerDrawing(k,x);
    $('[data-result]').innerHTML='<strong>'+name+'</strong> '+(included?(primality?'Add one sheet to the ordinary pile.':'Add zero sheets to the ordinary pile.'):'The ordinary pile stops before this row.')+' The prime-power rule writes '+raw+'.<p>Proof entry: <strong>'+reading+'</strong>. '+outcome+'</p>';
    const smoothing=included?ratio(x-k,k*x):'outside this ruler';
    $('[data-proof]').innerHTML='<ol><li>Start with '+raw+', the entry for this integer alone.</li><li>Divide '+fmt(k)+' by 18,480. The remainder is '+fmt(residue)+'. Only remainder 1 passes.</li><li>Sort by square remainders modulo 9,239. The character here is '+chi+', so the multiplier is '+(1-chi)+'.</li><li>Measure the remaining part of the ruler and divide it by the row number. The smoothing factor is '+smoothing+'.</li></ol><p>After applying the filters, this row contributes '+reading+'. The proof bounds the amount by which the full ledger can run above its predicted total at large endpoints.</p>';
    $('[data-next]').disabled=k>=maxTick;$('[data-widen]').disabled=x>=maxTick;
  }
  tick.oninput=end.oninput=()=>{example.value='';render();};
  example.onchange=()=>{if(example.value==='')return;const [k,x]=rowPresets[Number(example.value)];tick.value=k;end.value=x;render();};
  $('[data-next]').onclick=()=>{tick.stepUp();example.value='';render();};
  $('[data-widen]').onclick=()=>{end.stepUp();example.value='';render();};
  render();
}

// The first three rows appear in A.4. The exact increment is 3 v_p(det Π)
// in (A.23); the repeated entry bound follows from (A.21)–(A.22).
const factors = {
  7:{first:38,addition:33,firstFloor:30,floorAddition:27},
  11:{first:18,addition:18,firstFloor:18,floorAddition:18}
};
function tally(p,m) {
  const f=factors[p];
  return {total:f.first+(m-1)*f.addition, least:f.firstFloor+(m-1)*f.floorAddition};
}

function factorDrawing(p,m) {
  const n=Math.max(4,m), left=78, right=360;
  const scale=(right-left)/tally(p,n).total;
  const y=i=>34+i*24;
  let drawing=label(14,21,'Lift')+label(left,21,'Occurrences of '+p,'start',ink,true);
  for(let i=1;i<=n;i++){
    const {total,least}=tally(p,i);
    drawing+=label(20,y(i)+1,i,'start',i===m?accent:muted,i===m);
    if(i>m){drawing+=rule(left,y(i)-4,right,y(i)-4,line,'2 5');continue;}
    drawing+='<rect x="'+left+'" y="'+(y(i)-12)+'" height="11" width="'+(least*scale)+'" fill="'+accent+'"/>';
    if(total>least)drawing+='<rect x="'+(left+least*scale)+'" y="'+(y(i)-12)+'" width="'+((total-least)*scale)+'" height="11" fill="url(#extra-factors)" stroke="'+accent+'"/>';
    drawing+=label(left+total*scale+4,y(i)-1,total,'start',i===m?accent:muted,i===m);
  }
  const h=y(n)+43;
  drawing+=label(left,h-11,'Solid bars show the guaranteed count','start',muted);
  return svg('Factors of '+p+' after lift '+m+': '+tally(p,m).total+' actual, '+tally(p,m).least+' guaranteed',
    '<defs><pattern id="extra-factors" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M-1 1l2 -2M0 5l5 -5M4 6l2 -2" stroke="'+accent+'" fill="none"/></pattern></defs>'+drawing,h);
}
function trayValues(p,m) {
  let a=1,b=2;
  for(let i=0;i<m;i++)[a,b]=[p*a+2*p*b,2*p*a+p*b];
  return [a,b];
}
function trays(p,m) {
  const [a,b]=trayValues(p,m-1),[nextA,nextB]=trayValues(p,m);
  const tray=(y,x,v)=>'<rect x="'+x+'" y="'+y+'" width="114" height="36" rx="2" fill="var(--surface)" stroke="'+accent+'"/>'+label(x+57,y+23,fmt(v),'middle',ink,true);
  const diagram=label(67,26,'Inputs','middle')+label(329,26,'After pass '+m,'middle')+
    rule(124,70,271,70)+rule(124,70,271,144,accent)+rule(124,144,271,70,accent)+rule(124,144,271,144)+
    label(196,60,'× '+p,'middle',muted)+label(196,164,'× '+p,'middle',muted)+
    '<rect x="175" y="95" width="44" height="20" fill="var(--surface)"/>'+label(197,110,'× '+(2*p),'middle',accent,true)+
    tray(52,10,a)+tray(126,10,b)+tray(52,272,nextA)+tray(126,272,nextB);
  return svg('Two input trays with values '+a+' and '+b+' give outputs '+nextA+' and '+nextB,diagram,188);
}

function budgetDrawing(x) {
  const root=Math.sqrt(x);
  let drawing=label(12,23,'Passes')+label(115,23,'Example allowance per pass','start',ink,true);
  for(const [i,m] of [root/2,root,2*root].entries()) {
    const costs=x/m+m, bar=195*costs/(2.5*root), y=55+34*i;
    drawing+=label(12,y,fmt(m),'start',i===1?accent:ink,i===1)+
      '<rect x="111" y="'+(y-10)+'" height="10" width="'+bar+'" fill="'+(i===1?accent:line)+'"/>'+
      label(116+bar,y,fmt(costs),'start',i===1?accent:ink,i===1);
  }
  return svg('Example allowances compared at half the square root, the square root, and twice the square root',drawing,150);
}

export function lifts(host) {
  host.innerHTML='<figure class="figure"><div data-picture></div><figcaption data-caption></figcaption></figure>'+
    '<div class="controls"><label class="field">Experiment <select data-mode><option value="model">Count factors in a determinant</option><option value="tray">Feed two trays forward</option><option value="cost">Compare chain lengths</option></select></label>'+
    '<label class="field" data-prime-label>Prime factor <select data-p><option>11</option><option>7</option></select></label>'+
    '<label class="field" data-scale-label hidden>Counting scale <select data-x><option value="10000">10,000</option><option value="1000000" selected>1,000,000</option></select></label>'+
    '<div class="actions" data-steps><button type="button" data-prev>Previous pass</button><button type="button" data-next>Add a pass</button></div></div>'+
    '<div class="readout" data-reading aria-live="polite"></div>'+
    '<details class="explain"><summary>How does this put a ceiling on prime counts?</summary><p>Each lift repeats some forced prime divisibility. A positive excess in the weighted ledger uses up room in an upper estimate for the size of a collection of vectors. A second calculation gives a lower limit on that same size. Comparing them limits the total excess.</p><p>Call the excess per pass D. If m passes give mD and the independent allowance is B, then D ≤ B/m. The proof has to control how B grows with m. At counting scale X it uses roughly √X passes.</p><p>A zeta zero to the right of the halfway line would force excesses too large for this ceiling at some arbitrarily large cutoffs. The proof chooses a field that exposes that zero’s contribution. The symmetry of the zeros rules out its reflection on the left as well. '+source(2,'The argument from the ceiling to RH')+'.</p></details>'+
    '<p class="explain">'+source(46,'Rubinstein’s determinant and recurrence (A.23)')+' · '+source(33,'The two estimates')+' · <a href="https://alpo.ge/remark.pdf">Alpöge on the choice of chain length</a></p>';
  const $=s=>host.querySelector(s), mode=$('[data-mode]'),pr=$('[data-p]'),sc=$('[data-x]');
  const stage={model:1,tray:1};
  function render() {
    const t=mode.value,m=stage[t],p=Number(pr.value), x=Number(sc.value);
    $('[data-prime-label]').hidden=t==='cost';$('[data-steps]').hidden=t==='cost';$('[data-scale-label]').hidden=t!=='cost';
    $('[data-prev]').disabled=m===1;$('[data-next]').disabled=m===(t==='model'?8:4);
    let drawing,caption,reading;
    if(t==='model'){
      const {total,least}=tally(p,m), f=factors[p];
      drawing=factorDrawing(p,m);
      caption='Each row counts copies of '+p+' in the numerator of a Gram determinant. Hatching marks factors beyond the guaranteed minimum.';
      reading='<strong>Pass '+m+' gives '+total+' factors of '+p+'.</strong> The packing instructions guarantee at least '+least+'. '+(m===1?'Add a pass and count what changes.':'The first pass gives '+f.first+' factors. Each later pass adds '+f.addition+'.')+'<p>This example follows nine vectors over ℚ(√−23). Their Gram determinant measures the squared volume they span. '+(m<=3?'Rubinstein tabulates this pass.':'This count follows from the recurrence after the three tabulated passes.')+'</p>';
    }else if(t==='tray'){
      const [a,b]=trayValues(p,m-1), [na,nb]=trayValues(p,m);
      drawing=trays(p,m);caption='Each straight route multiplies by '+p+'. Each crossing route multiplies by '+2*p+'. Add both arrivals in each output tray.';
      reading='<strong>Pass '+m+' puts '+fmt(na)+' and '+fmt(nb)+' in the trays.</strong> The first tray receives '+p+' × '+fmt(a)+' + '+2*p+' × '+fmt(b)+'. Every route adds a factor of '+p+', so both outputs are multiples of '+fmt(p**m)+'.<p>This is an invented packing rule. A theta lift also combines inputs with weights and feeds the result forward. Its guaranteed factors come from the arithmetic of its weights.</p>';
    }else{
      drawing=budgetDrawing(x);caption='Each bar shows total allowance divided by the number of passes. Shorter bars give a tighter limit.';
      const r=Math.sqrt(x);
      reading='<strong>'+fmt(r)+' passes give the smallest allowance in this toy model.</strong> Give the setup '+fmt(x)+' units of cost. Give m passes an extra m × m units. Spreading both costs over the passes gives an allowance of '+fmt(x)+'/m + m.<p>Increasing m spreads the setup cost thinner and raises the second cost. They balance at √'+fmt(x)+' = '+fmt(r)+'. In the proof the estimates have additional terms. Repetition grows linearly, some costs grow quadratically, and the chain has roughly square-root length. The paper pile’s pencil band measures a different quantity.</p>';
    }
    $('[data-picture]').innerHTML=drawing;$('[data-caption]').textContent=caption;$('[data-reading]').innerHTML=reading;
  }
  mode.onchange=pr.onchange=sc.onchange=render;
  $('[data-prev]').onclick=()=>{stage[mode.value]--;render();};
  $('[data-next]').onclick=()=>{stage[mode.value]++;render();};
  render();
}
