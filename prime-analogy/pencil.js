import { primeCount } from './counts.js';

const threshold = 2657;
const reference = 10_000;
const format = new Intl.NumberFormat('en-US');
const twoPlaces = new Intl.NumberFormat('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const whole = n => format.format(n);
const steps = n => whole(n)+(n===1?' step':' steps');
const decimal = n => twoPlaces.format(n);
const compact = n => Number(n.toPrecision(4)).toLocaleString('en-US', {maximumFractionDigits: 5});
const source = '<a href="https://dlmf.nist.gov/27.12#E7">NIST DLMF, equation 27.12.7</a>';
const ink = 'var(--ink)', muted = 'var(--muted)', line = 'var(--line)', accent = 'var(--accent)';
const hatch = '<defs><pattern id="pencil-hatch" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M-1 1L1 -1M0 7L7 0M6 8L8 6" fill="none" stroke="var(--accent)" stroke-width=".8" opacity=".65"/></pattern></defs>';

function pencil(x) {
  // li(x) = Ei(log x) = gamma + log(log x) + sum of log(x)^k/(k*k!).
  // Positive terms throughout this instrument's range: 2 <= x <= 1,000,000.
  const log = Math.log(x);
  let mark = 0.5772156649015329 + Math.log(log), factorialTerm = 1;
  for (let k = 1; k <= 96; k++) {
    factorialTerm *= log / k;
    const term = factorialTerm / k;
    mark += term;
    if (k > log && term < 1e-15) break;
  }
  const allowance = Math.sqrt(x) * log / (8 * Math.PI);
  const low = mark - allowance, high = mark + allowance;
  // The inequality is strict. Round outward before converting to whole sheets.
  const guard = 1e-7;
  const first = Math.max(0, Math.floor(low - guard) + 1);
  const last = Math.min(x, Math.ceil(high + guard) - 1);
  return {x, mark, allowance, low, high, first, last, clearance: x - last};
}

function svgText(x, y, content, color = ink, align = 'start', size = 14) {
  return '<text x="'+x+'" y="'+y+'" fill="'+color+'" text-anchor="'+align+'" font-size="'+size+'">'+content+'</text>';
}
function rule(x1, y1, x2, y2, color = line, extra = '') {
  return '<line x1="'+x1+'" x2="'+x2+'" y1="'+y1+'" y2="'+y2+'" stroke="'+color+'" '+extra+'/>';
}
function graphic(height, label, parts) {
  return '<svg class="diagram" viewBox="0 0 380 '+height+'" role="img" aria-label="'+label+'" style="display:block;width:100%;height:auto;font-family:inherit;font-variant-numeric:tabular-nums"><title>'+label+'</title>'+parts+'</svg>';
}

function compareBars(y, title, baseline, current, limit, suffix, x) {
  const start = 111, length = 173;
  let parts = svgText(8,y,title) + rule(start,y+9,start+length,y+9);
  const row = (offset, n, value, paint) => {
    const width = length * value / limit;
    return svgText(8,y+offset+4,whole(n),muted) +
      '<rect x="'+start+'" y="'+(y+offset-5)+'" width="'+width+'" height="9" fill="'+paint+'"/>' +
      svgText(372,y+offset+4,(suffix ? compact(value) : decimal(value))+suffix,paint,'end');
  };
  parts += row(29, reference, baseline, muted);
  parts += row(54, x, current, accent);
  return parts;
}

function factorsGraphic(x) {
  const side = Math.sqrt(x), oldSide = Math.sqrt(reference);
  const factor = 66 / Math.max(side,oldSide);
  let parts = svgText(8,21,'Lay the marks out in a square') + svgText(193,21,'Powers of ten');
  for(const [n,at,paint] of [[reference,8,muted],[x,86,accent]]) {
    const size = Math.sqrt(n)*factor, bottom = 126;
    parts += '<rect x="'+at+'" y="'+(bottom-size)+'" width="'+size+'" height="'+size+'" fill="none" stroke="'+paint+'"/>' +
      svgText(at,bottom+21,compact(Math.sqrt(n)),paint);
  }
  for(const [n,y,paint] of [[reference,55,muted],[x,110,accent]]) {
    const exponent=Math.round(Math.log10(n));
    parts += svgText(193,y,whole(n)+' steps',paint);
    for(let j=0;j<exponent;j++) parts += '<rect x="'+(193+j*27)+'" y="'+(y+7)+'" width="23" height="8" fill="'+paint+'"/>';
  }
  return graphic(160,'Square sides are '+compact(oldSide)+' and '+compact(side)+' marks. The two cutoffs need 4 and '+Math.round(Math.log10(x))+' powers of ten.',parts);
}

export function band(host) {
  host.innerHTML = `<div class="figure"></div>
    <div class="controls"><label class="field">Compare with a 10,000-step ruler
      <select name="divisions"><option value="1000">1,000 steps</option><option value="10000">10,000 steps</option>
      <option value="100000">100,000 steps</option><option value="1000000" selected>1,000,000 steps</option></select></label></div>
    <div class="readout" aria-live="polite"></div>
    <details class="explain"><summary>Where the two widths come from</summary><p>The prediction is a pencil line through the expected top of the pile. Draw the same allowance above and below it. Both charts measure the distance from the line to one edge.</p>
    <div data-factors></div><p>Multiply the square root of the number of steps by its natural logarithm, then divide by 8π. This gives the allowance in sheets. Divide once more by the number of steps to get its share of the shelf. Under RH the band contains the prime count at every cutoff from 2,657 onward. ${source}</p></details>`;
  const picker = host.querySelector('select');
  const base = pencil(reference);
  function draw() {
    const current = pencil(Number(picker.value));
    const x = current.x, selected = whole(x);
    const fromReference = current.allowance / base.allowance;
    const physical = (current.allowance / x) / (base.allowance / reference);
    const sideRatio = Math.sqrt(x / reference), logRatio = Math.log(x) / Math.log(reference);
    host.querySelector('.figure').innerHTML = graphic(185, 'One-sided pencil allowance for '+whole(reference)+' and '+selected+' steps, in sheets and as a percentage of shelf height.',
      compareBars(21, 'Allowance in sheets', base.allowance, current.allowance, 600, '', x) +
      compareBars(112,'Same allowance as a share of the shelf',100*base.allowance/reference,100*current.allowance/x,1,'%',x));
    host.querySelector('[data-factors]').innerHTML = factorsGraphic(x);
    const factors = 'Lay 10,000 marks in a square, 100 along each side. At '+selected+' steps the side measures '+compact(Math.sqrt(x))+' (×'+compact(sideRatio)+'). Multiplying by ten adds one equal length to the logarithm. Moving from 4 powers of ten to '+Math.round(Math.log10(x))+' changes that length by a factor of '+compact(logRatio)+'.';
    const outcome = x === reference ? 'Both rulers have the same divisions, so their bands coincide.' :
      'The allowance is '+compact(fromReference)+' times the old count of sheets. Each new sheet is 1/'+selected+' of the shelf, so the physical allowance is '+compact(physical)+' times its old height.';
    host.querySelector('.readout').innerHTML = '<p><strong>'+decimal(current.allowance)+' sheets on either side of the pencil line.</strong> '+outcome+'</p><p>'+factors+'</p>'+
      (x < threshold ? '<p>At 1,000 steps this band is an extrapolation. The prime count is 168. It falls below the lower edge at '+decimal(current.low)+'.</p>' : '');
  }
  picker.addEventListener('change',draw);
  draw();
}

function shelfGraphic(p, block, cutMade, count) {
  const roof = 26, floor = 212, stackLeft = 46, stackWidth = 57;
  const topAt = height => floor - (floor-roof) * height / p.x;
  const pencilY = topAt(p.mark), blockEnd = topAt(p.x - block);
  let parts = hatch + svgText(8,15,'Whole shelf') + svgText(156,15,'Pencil band · enlarged');
  parts += rule(36,roof,123,roof,ink,'stroke-width="3"') + rule(36,floor,123,floor,ink,'stroke-width="3"');
  const fill = cutMade ? 'url(#pencil-hatch)' : 'var(--tint)';
  parts += '<rect x="'+stackLeft+'" y="'+roof+'" width="'+stackWidth+'" height="'+Math.max(0,blockEnd-roof)+'" fill="'+fill+'" stroke="'+accent+'" '+(cutMade?'':'stroke-dasharray="3 3"')+'/>';
  parts += rule(stackLeft-6,pencilY,124,pencilY,muted,'stroke-dasharray="3 2"');
  if (count !== null) {
    const countY = topAt(count);
    parts += '<rect x="'+(stackLeft+12)+'" y="'+countY+'" width="33" height="'+(floor-countY)+'" fill="'+ink+'" opacity=".87"/>';
  }
  parts += svgText(37,235, cutMade?'Cut block':'Proposed block',accent);
  // Fix the inset scale to the band so revealing the pile leaves the pencil mark in place.
  const mid = 120;
  const zoomY = value => mid - (value-p.mark)/p.allowance*63;
  const highY=zoomY(p.high), lowY=zoomY(p.low);
  parts += '<rect x="155" y="'+highY+'" width="59" height="'+(lowY-highY)+'" fill="var(--tint)" stroke="'+accent+'"/>';
  for (const [y,label] of [[highY,'Upper edge'],[lowY,'Lower edge']]) {
    parts += rule(155,y,224,y,accent) + svgText(230,y+(y===highY?-6:15),label,muted) +
      svgText(230,y+(y===highY?12:33),decimal(y===highY?p.high:p.low),ink);
  }
  parts += rule(151,mid,224,mid,muted,'stroke-dasharray="3 2"') + svgText(230,mid-5,'Pencil mark',muted)+svgText(230,mid+13,decimal(p.mark));
  if (count !== null) {
    const y = zoomY(count);
    if(y>=31 && y<=212) {
      parts += rule(157,y,210,y,ink,'stroke-width="3"')+'<circle cx="182" cy="'+y+'" r="3.5" fill="'+ink+'"/>';
    } else {
      const edge = y<31?31:212, inside=edge+(y<31?8:-8);
      parts += '<path d="M177 '+inside+'L183 '+edge+'L189 '+inside+'" fill="none" stroke="'+ink+'" stroke-width="2"/>';
    }
    parts += svgText(156,235,'Counted '+whole(count)+(y<31?' · above view':y>212?' · below view':''),ink);
  }
  return graphic(246, 'Shelf divided into '+whole(p.x)+' steps. '+(cutMade?'Cut':'Proposed')+' block '+whole(block)+' steps. Pencil mark '+decimal(p.mark)+', upper edge '+decimal(p.high)+', lower edge '+decimal(p.low)+'.'+(count===null?'':' Counted '+whole(count)+' prime sheets.'),parts);
}

export function cut(host) {
  host.innerHTML = `<div class="figure"></div><div class="controls">
    <label class="field">Shelf divisions <input name="cutoff" type="number" min="2" max="1000000" step="1" inputmode="numeric" value="1000000" required></label>
    <label class="field">Try a ruler <select name="preset">
      <option value="">Custom</option><option value="1000">1,000</option><option value="2657">2,657</option><option value="10000">10,000</option><option value="1000000" selected>1,000,000</option></select></label>
    <label class="field">Block thickness in steps <input name="gauge" type="number" min="0" max="1000000" step="1" inputmode="numeric" required></label>
    <div class="actions"><button type="button" data-cut>Cut this block</button><button type="button" data-count disabled>Count the prime sheets</button></div></div>
    <div class="readout" aria-live="polite"></div>
    <details class="explain"><summary>Read the pencil mark</summary><p>Each prime up to the last mark contributes one equal sheet. The pencil mark is the logarithmic integral li(X), an estimate you can calculate from the shelf divisions alone. The allowance above and below it is √X × ln(X) / (8π). Read the upper edge before rounding the displayed decimals. Only whole sheets go on the shelf.</p>
    <p>Schoenfeld’s bound assumes RH and applies at every cutoff X ≥ 2,657. This calculator accepts whole cutoffs from 2 through 1,000,000. The sheet count uses a sieve after you choose to count. ${source}</p></details>`;
  const sel = host.querySelector('[name=preset]'), n = host.querySelector('[name=cutoff]'), g = host.querySelector('[name=gauge]');
  const cutButton = host.querySelector('[data-cut]'), countButton = host.querySelector('[data-count]');
  const chart = host.querySelector('.figure'), out = host.querySelector('.readout');
  let model, cutMade = false, exact = null;
  function draw() {
    const block = g.valueAsNumber;
    const validN = n.validity.valid && Number.isInteger(n.valueAsNumber);
    const validBlock = g.validity.valid && Number.isInteger(block);
    const valid = validN && validBlock;
    cutButton.disabled = !valid || cutMade;
    countButton.disabled = !valid || !cutMade || exact !== null;
    if (!valid) {
      out.textContent = !validN?'Choose a whole shelf size from 2 through 1,000,000.':'Choose a whole block thickness from 0 through '+whole(model.x)+'.';
      chart.replaceChildren();
      return;
    }
    chart.innerHTML = shelfGraphic(model,block,cutMade,exact);
    const p = model;
    let verdict;
    if (exact !== null) {
      const spare = p.x - exact - block, fits = spare >= 0;
      verdict = '<strong>'+whole(exact)+(exact===1?' prime sheet. ':' prime sheets. ')+(fits?'The block fits.':'The block jams.')+'</strong> '+
        (spare===0?'It fills the shelf exactly.':fits?steps(spare)+(spare===1?' remains':' remain')+' between the pile and the block.':'The pile and block need '+steps(-spare)+' of extra room.')+
        ' The thickest block that fits is '+whole(p.x-exact)+' steps.';
      if (p.x<threshold) verdict += ' The counted pile falls '+(exact>p.low && exact<p.high?'inside':'outside')+' the pencil band at this cutoff.';
    } else if (p.x < threshold) {
      verdict = '<strong>This cutoff is below 2,657.</strong> The formula puts the pencil mark at '+decimal(p.mark)+' ± '+decimal(p.allowance)+' sheets. On this shelf it supplies a trial cut, with no guarantee of fit.';
    } else {
      verdict = '<strong>The band permits at most '+whole(p.last)+' whole sheets.</strong> Its lower edge allows a pile as small as '+whole(p.first)+'. Subtract the upper count from '+whole(p.x)+' and '+whole(p.clearance)+' steps are guaranteed free. ';
      if (block>p.clearance) verdict += 'This thicker block needs a count to settle the fit.';
      else verdict += 'Your '+whole(block)+'-step block fits within that clearance.';
    }
    if (cutMade && exact===null) verdict += ' The block is cut. Count the primes to check its fit.';
    out.innerHTML = '<p>'+verdict+'</p>';
  }
  function resetShelf() {
    cutMade=false;exact=null;
    if(n.validity.valid && Number.isInteger(n.valueAsNumber)){
      model=pencil(n.valueAsNumber);
      sel.value=['1000','2657','10000','1000000'].includes(String(model.x))?String(model.x):'';
      g.max=String(model.x);g.value=String(model.clearance);
    } else sel.value='';
    draw();
  }
  n.addEventListener('input',resetShelf);
  sel.addEventListener('change',()=>{
    if(sel.value){n.value=sel.value;resetShelf();}
    else {n.focus();n.select();}
  });
  g.addEventListener('input',()=>{cutMade=false;exact=null;draw();});
  cutButton.addEventListener('click',()=>{cutMade=true;draw();countButton.focus();});
  countButton.addEventListener('click',()=>{exact=primeCount(model.x);draw();});
  resetShelf();
}
