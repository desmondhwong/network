import { isPrime, primeCount } from './counts.js';

const nfmt = n => n.toLocaleString('en-US');
const ink = 'var(--ink)', line = 'var(--line)', accent = 'var(--accent)', muted = 'var(--muted)', warn = 'var(--warn)';
function exact(a,b) {
  let u=Math.abs(a), v=b;
  while(v) [u,v]=[v,u%v];
  return b===u ? String(a/u) : a/u+'/'+b/u;
}
const stroke = (x1,y1,x2,y2,color=ink,width=1,dash='') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}" ${dash?'stroke-dasharray="'+dash+'"':''}/>`;
const box = (x,y,w,h,fill,border=line) => `<rect x="${x}" y="${y}" width="${w}" height="${Math.max(0,h)}" fill="${fill}" stroke="${border}" />`;
const label = (x,y,txt,anchor='start',color=ink,weight=450) => `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${color}" font-size="14.5" font-weight="${weight}">${txt}</text>`;
const svg = (w,h,alt,body) => `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${alt}"><title>${alt}</title><defs><pattern id="hatch" patternUnits="userSpaceOnUse" width="7" height="7"><path d="M-2 2L2 -2M0 7L7 0M5 9L9 5" stroke="${muted}" stroke-width="1" opacity=".65"/></pattern></defs>${body}</svg>`;
function stack(x,floor,width,height,sheets) {
  if(!sheets) return stroke(x,floor,x+width,floor,line);
  const y=floor-height;
  let shape=box(x,y,width,height,'var(--tint)',accent);
  const layers=Math.min(sheets,Math.floor(height/4));
  for(let j=1;j<layers;j++)shape+=stroke(x+1,floor-height*j/layers,x+width-1,floor-height*j/layers,accent,.8);
  return shape;
}
const figure = caption => `<figure class="figure"><div data-drawing></div><figcaption>${caption}</figcaption></figure>`;
const meter = (name,caption,min,max,step=1) => `<label class="meter"><span>${caption}</span><input type="range" name="${name}" min="${min}" max="${max}" step="${step}"><output data-value="${name}"></output></label>`;
const button = (name,caption) => `<button type="button" data-act="${name}">${caption}</button>`;
function plate(host,markup) {
  host.innerHTML='<section class="plate">'+markup+'</section>';
  const get=q=>host.querySelector(q);
  return {
    get, input:n=>get('[name="'+n+'"]'),
    set(n,value){const field=get('[name="'+n+'"]');field.value=value;const o=get('[data-value="'+n+'"]');if(o)o.textContent=nfmt(value);},
    draw(content){get('[data-drawing]').innerHTML=content;},
    observe(content){get('.readout').textContent=content;},
    button(n,fn){get('[data-act="'+n+'"]').onclick=fn;}
  };
}

export function pile(host) {
  const ui=plate(host,figure('Tap a mark or move the slider. Each diamond is a prime and adds one sheet to the pile.')+
    '<div class="controls"><label class="field">Shelf divisions <select name="scale"><option>20</option><option>121</option><option>1000</option><option>1000000</option></select></label><label><input type="checkbox" name="block"> Insert a half-shelf block</label></div>'+
    meter('n','Count through',1,20)+'<div class="actions">'+button('back','Previous mark')+button('next','Next mark')+button('end','Count to the end')+'</div>'+
    '<p class="readout" aria-live="polite"></p><details><summary>Why does 121 add nothing?</summary><p>A prime has exactly two positive divisors. At 11 you can divide by 1 or 11, so you put down a sheet. At 121 you can also divide by 11. Making a separate bundle of 11 packets, each containing 11 sheets, explains that extra divisor.</p></details>');
  let n=11,X=20;
  function render(){
    const total=primeCount(n), qualifies=isPrime(n), block=ui.input('block').checked;
    ui.set('n',n);
    ui.get('[data-act="back"]').disabled=n===1;ui.get('[data-act="next"]').disabled=n===X;
    const start=Math.max(1,Math.min(n-3,X-6)),floor=167,top=38,height=floor-top;
    let scene=label(20,24,'Counting marks')+label(285,24,'Paper pile','middle');
    for(let j=0;j<7;j++){
      const k=start+j,x=25+(j%4)*47,y=43+Math.floor(j/4)*48;
      scene+='<g data-mark="'+k+'" role="button" tabindex="0" aria-label="Count through '+nfmt(k)+'" aria-pressed="'+(k===n)+'"><rect class="mark-target" x="'+(x-7)+'" y="'+(y-7)+'" width="44" height="42" fill="transparent"/>';
      if(k===n)scene+=box(x-5,y-5,42,38,'var(--tint)',accent);
      if(isPrime(k))scene+=`<path d="M${x+15} ${y+1}l4 4-4 4-4-4z" fill="${accent}"/>`;
      const tick=k>999?String(k%1000).padStart(3,'0'):String(k);
      scene+=label(x+15,y+25,tick,'middle',k>n?muted:ink,k===n?700:450)+'</g>';
    }
    scene+=label(20,163,nfmt(n)+(qualifies?' is prime':n===1?' is the unit':' is composite'));
    scene+=stroke(208,top,361,top,ink,3)+stroke(215,top,215,floor,line,1.5)+stroke(208,floor,361,floor,ink,2);
    scene+=stack(230,floor,102,height*total/X,total);
    if(block)scene+=box(230,top,102,height/2,'url(#hatch)',muted);
    scene+=label(285,190,nfmt(total)+' sheets','middle',accent,600);
    const note=start+6>999?'Window '+nfmt(start)+'–'+nfmt(start+6)+' · last 3 digits shown':'Window '+start+'–'+(start+6);
    scene+=label(20,213,note,'start',muted);
    ui.draw(svg(386,228,'Counted through '+nfmt(n)+', yielding '+nfmt(total)+' sheets on a '+nfmt(X)+'-step shelf.',scene).replace('role="img"','role="group"'));
    ui.observe((qualifies?'Add one sheet. ':'Skip this mark. ')+nfmt(total)+' prime sheet'+(total===1?'':'s')+' so far. '+nfmt(X-total)+' steps remain.'+(block?' The half-shelf block '+(X/2+total<=X?'fits.':'jams.'):''));
  }
  function chooseMark(event){
    const tile=event.target.closest('[data-mark]');
    if(!tile || (event.type==='keydown' && !['Enter',' '].includes(event.key)))return;
    event.preventDefault();n=Number(tile.dataset.mark);render();
    if(event.type==='keydown')ui.get('[data-mark="'+n+'"]').focus({preventScroll:true});
  }
  ui.get('[data-drawing]').addEventListener('click',chooseMark);
  ui.get('[data-drawing]').addEventListener('keydown',chooseMark);
  ui.input('n').oninput=e=>{n=Number(e.target.value);render();};
  ui.input('scale').onchange=e=>{X=Number(e.target.value);n=X;ui.input('n').max=X;render();};
  ui.input('block').onchange=render;
  ui.button('back',()=>{n=Math.max(1,n-1);render();});ui.button('next',()=>{n=Math.min(X,n+1);render();});
  ui.button('end',()=>{n=X;render();});render();
}

export function papers(host) {
  const ui=plate(host,figure('Both piles start on the same table. The ruler measures the distance between their tops.')+
    '<div class="controls"><label class="field">Paper and ruler <select name="pair"><option value="83,100">83 of 100</option><option value="97,100">97 of 100</option><option value="997,1000">997 of 1,000</option><option value="9973,10000">9,973 of 10,000</option><option value="13,20">13 of 20</option></select></label><label><input type="checkbox" name="aligned"> Draw the cell at its ruler width</label></div>'+
    meter('copies','Sheets per pile',1,83)+'<div class="actions">'+button('one','One pair')+button('first','First whole step')+button('fill','Fill the cell')+'</div>'+
    '<p class="readout" aria-live="polite"></p><details><summary>What is one unit of paper?</summary><p>Each odd prime cell has two equal lobes around one middle unit, its nucleus. If the entire cell fills the shelf, one nucleus takes up one cell unit. One grid step is called epsilon. Draw the cell at its ruler width and its nucleus spans exactly one grid step.</p><p><a href="/prime/?example=83-at-100&amp;pane=copies&amp;c=5&amp;groups=2">Repeat groups and compare rounding in the Prime workbench</a></p></details>');
  let k=83,X=100,c=5;
  function render(){
    const aligned=ui.input('aligned').checked,div=aligned?X:k,h=138,base=182;
    ui.set('copies',c);const threshold=Math.ceil(k/(X-k));
    ui.get('[data-act="first"]').disabled=aligned || c===threshold;
    ui.get('[data-act="one"]').disabled=c===1;ui.get('[data-act="fill"]').disabled=c===k;
    const a=base-h*c/div,b=base-h*c/X;
    let d=label(25,23,'Shelf height = 1')+stroke(26,44,237,44,muted,1,'4 4')+stroke(24,base,239,base,ink,1.7);
    d+=stack(38,base,70,base-a,c)+stack(148,base,70,base-b,c);
    d+=stroke(110,a,133,a,accent)+stroke(131,a,131,b,accent)+stroke(130,b,147,b,accent);
    d+=label(73,204,'Cell paper','middle')+label(184,204,'Grid paper','middle');
    d+=stroke(249,34,249,182,line)+label(262,56,'One sheet','start',muted)+label(262,82,'Cell   1/'+nfmt(div))+label(262,108,'Grid  1/'+nfmt(X));
    d+=label(262,151,'Gap in steps','start',muted)+label(262,175,exact(c*(X-div),div),'start',accent,650);
    ui.draw(svg(394,218,'Cell height '+exact(c,div)+', grid height '+exact(c,X)+'. Difference '+exact(c*(X-div),div)+' grid steps.',d));
    ui.observe(aligned?'Both piles reach '+exact(c,X)+' of the shelf. Their sheets have equal thickness on this scale.':
      c===k?'The cell pile fills the shelf. The other stops at '+nfmt(k)+' of '+nfmt(X)+' steps, leaving exactly '+nfmt(X-k)+' steps between them.':
      (c===1?'One pair gives':nfmt(c)+' pairs give')+' a gap of '+exact(c*(X-k),k*X)+' shelf heights, or '+exact(c*(X-k),k)+' grid steps.');
  }
  ui.input('pair').onchange=e=>{[k,X]=e.target.value.split(',').map(Number);c=1;ui.input('copies').max=k;render();};
  ui.input('copies').oninput=e=>{c=Number(e.target.value);render();};ui.input('aligned').onchange=render;
  ui.button('one',()=>{c=1;render();});ui.button('first',()=>{c=Math.ceil(k/(X-k));render();});ui.button('fill',()=>{c=k;render();});render();
}

export function gauge(host) {
  const ui=plate(host,figure('Hatching shows the gauge block. The left pile uses the measured paper. The right pile tests your claim.')+
    '<div class="controls"><label class="field">Sheets to fill the shelf <select name="stock"><option>11</option><option>50</option><option selected>83</option><option>997</option></select></label>'+button('half','Use half-shelf capacity')+'</div>'+
    meter('sheets','Sheets in the pile',1,83)+meter('gauge','Block height (steps)',0,100)+
    '<label class="field">Claimed thickness per sheet <select name="claim"><option value="1">1 step</option><option value="1.25">1¼ steps</option><option value="1.5" selected>1½ steps</option><option value="2">2 steps</option></select></label>'+
    '<p class="readout" aria-live="polite"></p><details><summary>How does a fit bound one sheet?</summary><p>Subtract the block from the shelf height to get the opening. Divide the opening by the number of sheets. If the measured pile fits, its average thickness can be at most that quotient. Sheets of different thicknesses can have the same average.</p></details>');
  let stock=83,n=40,g=50;
  function render(){
    ui.set('sheets',n);ui.set('gauge',g);
    const opening=100-g,claim=Number(ui.input('claim').value),actual=n*100/stock,test=n*claim;
    const max=Math.max(100,Math.ceil(test/25)*25),floor=195,scale=145/max,y=v=>floor-scale*v;
    let shape=label(22,24,'100-step shelf')+stroke(30,y(100),364,y(100),ink,2.4)+stroke(30,floor,364,floor,ink,2);
    for(const [left,height,title] of [[55,actual,'Measured pile'],[222,test,'Claimed pile']]){
      shape+=stack(left,floor,98,scale*height,n);
      if(g)shape+=box(left-5,y(100),108,g*scale,'url(#hatch)',muted);
      if(height>opening)shape+=box(left,y(height),98,(height-opening)*scale,'none',warn);
      shape+=label(left+49,216,title,'middle')+label(left+49,238,height.toLocaleString('en-US',{maximumFractionDigits:2})+' steps','middle',height>opening?warn:accent,650);
    }
    ui.draw(svg(386,250,'The block leaves '+opening+' steps. Measured stack '+actual.toFixed(2)+' steps. Proposed stack '+test+' steps.',shape));
    ui.observe(actual<=opening?'The measured pile fits. Its average sheet is at most '+exact(opening,n)+' steps thick. '+(test>opening?'The claim would need '+nfmt(test)+' steps. It jams by '+nfmt(test-opening)+', so the fit rules it out.':'The claim fits within the opening. This gauge alone cannot rule it out.'):
      'The measured pile jams. With this stock and block you can fit at most '+Math.floor(stock*opening/100)+' whole sheets.');
  }
  ui.input('stock').onchange=e=>{stock=Number(e.target.value);ui.input('sheets').max=stock;n=Math.max(1,Math.floor(stock/2));render();};
  ui.input('sheets').oninput=e=>{n=Number(e.target.value);render();};
  ui.input('gauge').oninput=e=>{g=Number(e.target.value);render();};ui.input('claim').onchange=render;
  ui.button('half',()=>{g=50;n=Math.floor(stock/2);render();});render();
}

export function zeros(host) {
  const ui=plate(host,figure('The horizontal coordinate is the real part of a proposed zero. Height stands for its imaginary part. The diagram tests a hypothetical location.')+
    meter('real','Real part',.1,.9,.05)+'<div class="actions">'+button('mirror','Reflect across ½')+button('advance','Follow the argument')+button('reset','Start again')+'</div>'+
    '<p class="readout" aria-live="polite"></p><details><summary>Which bound does the argument use?</summary><p>For a proposed zero to the right of ½, the proof chooses a quadratic twist to prevent cancellation. Landau’s positivity argument makes the surviving zero incompatible with the eventual one-sided bound on the weighted remainder. Symmetry then covers the left half of the strip.</p><p><a href="https://math.uwaterloo.ca/~mrubinst/alpoge_claude_grh/rh-outline.pdf#page=10">Rubinstein, Corollary 3.3</a> · <a href="https://math.mit.edu/~drew/shortgrh/">Formal verification records</a></p></details>');
  let beta=.7,step=0;
  const stages=['Place the proposed zero','Select a revealing count','Compare with the ceiling','Test the proposed fit'];
  function render(){
    ui.set('real',beta);const centered=beta===.5, test=Math.max(beta,1-beta);
    ui.get('[data-act="advance"]').disabled=centered||step===3;
    ui.get('[data-act="advance"]').textContent=step===3?'Argument complete':stages[step+1];
    ui.get('[data-act="mirror"]').disabled=centered;
    const map=b=>39+320*b, py=84, mirrored=1-beta;
    let d=box(39,43,320,111,'var(--surface)',line)+stroke(map(.5),43,map(.5),154,accent,2,'4 4');
    for(const value of [0,.25,.5,.75,1])d+=stroke(map(value),154,map(value),161,muted)+label(map(value),181,value===.5?'½':String(value),'middle');
    if(!centered)d+=stroke(map(beta),py,map(mirrored),py,line,1,'3 3')+`<circle cx="${map(mirrored)}" cy="${py}" r="6" fill="var(--surface)" stroke="${muted}" stroke-width="1.5"/>`;
    d+=`<circle cx="${map(beta)}" cy="${py}" r="6" fill="${accent}"/>`+label(map(beta),py-15,beta.toFixed(2),'middle',accent,650);
    d+=label(39,26,'Critical strip')+label(359,26,'Proposed zero','end',muted)+label(199,207,'Real part','middle');
    if(!centered && step>0){
      d+=stroke(38,221,360,221,line)+label(40,244,'Weighted count','start',muted);
      const effect=step===1?'A twist exposes the proposed zero':step===2?'Proposed zero requires an overshoot':'The upper bound excludes that overshoot';
      d+=label(40,267,effect,'start',step===2?warn:accent,600);
      const floor=308,limit=281,top=step===1?300:274;
      d+=stroke(42,floor,356,floor,line)+box(75,top,43,floor-top,'var(--tint)',step>1?warn:accent);
      if(step>=2)d+=stroke(42,limit,356,limit,accent,1.8,'4 4')+label(355,limit+18,'Eventual ceiling','end',muted);
      if(step===3)d+=stroke(79,top-2,113,limit+5,warn,2)+stroke(79,limit+5,113,top-2,warn,2);
      d+=label(40,329,'Schematic · heights have no numerical scale','start',muted);
    }
    ui.draw(svg(398,!centered&&step>0?340:220,'Proposed real part '+beta+'. Reflection '+mirrored.toFixed(2)+'. '+(centered?'On the critical line.':stages[step]+'.'),d));
    const explanations=[
      'A point at '+beta.toFixed(2)+' has a reflected partner at '+mirrored.toFixed(2)+'. Test the one on the right, at '+test.toFixed(2)+'.',
      'Different prime-power contributions can cancel. The proof chooses a weighted count that would reveal this proposed zero.',
      'The proposed zero would force the weighted count above its ceiling somewhere beyond any chosen starting point. In the shelf analogy, that would jam the gauge.',
      'The independent bound makes the gauge fit for this same count at every sufficiently large scale. That contradiction rules out the proposed zero and its reflected partner.'
    ];
    ui.observe(centered?'A zero on the halfway line agrees with RH. The contradiction applies to a proposed zero away from that line.':explanations[step]);
  }
  ui.input('real').oninput=e=>{beta=Number(e.target.value);step=0;render();};
  ui.button('mirror',()=>{beta=Number((1-beta).toFixed(2));step=0;render();});
  ui.button('advance',()=>{step=Math.min(3,step+1);render();});
  ui.button('reset',()=>{beta=.7;step=0;render();});render();
}
