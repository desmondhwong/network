import { primeCount } from './counts.js';

const maximum = 1_000_000;
const threshold = 2657;
const whole = n => n.toLocaleString('en-US');
const decimal = n => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const percent = value => (100 * value).toLocaleString('en-US', { maximumSignificantDigits: 3 }) + '%';
const source = '<a href="https://dlmf.nist.gov/27.12#E7">NIST Digital Library of Mathematical Functions, 27.12.7</a>';
const bandMath = 'For a shelf of X steps, the pencil mark is li(X), the logarithmic integral. The distance to each edge is √X × ln(X) / (8π) sheets. Under the Riemann hypothesis, the actual pile lies strictly between these edges at every X from 2,657 upward.';
const ink = 'var(--ink)', muted = 'var(--muted)', line = 'var(--line)';
const accent = 'var(--accent)', tint = 'var(--tint)', warn = 'var(--warn)';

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

function label(x, y, content, align = 'start', color = ink) {
  return `<text x="${x}" y="${y}" text-anchor="${align}" font-size="15" fill="${color}">${content}</text>`;
}

function stroke(x1, y1, x2, y2, color = line, extra = '') {
  return `<line x1="${x1}" x2="${x2}" y1="${y1}" y2="${y2}" stroke="${color}" ${extra}/>`;
}

function rect(x, y, width, height, fill, outline = 'none', extra = '') {
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}" stroke="${outline}" ${extra}/>`;
}

function graphic(description, parts) {
  return `<svg viewBox="0 0 340 180" role="img" aria-label="${description}"><title>${description}</title>
    <defs><pattern id="wood" width="14" height="14" patternUnits="userSpaceOnUse">
      <rect width="14" height="14" fill="var(--tint)"/>
      <path d="M-1 1L1 -1M0 14L14 0M13 15L15 13" stroke="var(--accent)" opacity=".35" fill="none"/>
    </pattern><pattern id="paper-edges" width="8" height="4" patternUnits="userSpaceOnUse">
      <rect width="8" height="4" fill="var(--surface)"/><path d="M0 4H8" stroke="var(--muted)"/>
    </pattern></defs>${parts}</svg>`;
}

function mount(host, controls, notes) {
  host.innerHTML = `<figure class="figure"></figure><div class="controls">${controls}</div>
    <p class="readout" aria-live="polite"></p><details class="notes"><summary>How it works</summary>${notes}</details>`;
  return {drawing: host.querySelector('.figure'), readout: host.querySelector('.readout')};
}

function fromURL(key, min, max, fallback) {
  const raw = new URLSearchParams(location.search).get(key);
  if (!raw || !/^\d+$/.test(raw)) return fallback;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n >= min && n <= max ? n : fallback;
}

// Carry the measured shelf and actual cut through ordinary links, including keyboard navigation.
function passTo(slug, values) {
  for (const anchor of document.querySelectorAll('a[href]')) {
    const url = new URL(anchor.href);
    if (url.origin !== location.origin || !url.pathname.endsWith('/' + slug + '/')) continue;
    for (const [key, value] of Object.entries(values)) {
      if (value == null) url.searchParams.delete(key);
      else url.searchParams.set(key, String(value));
    }
    anchor.href = url.href;
  }
}

function selectShelf(host, extra = []) {
  const select = host.querySelector('[name=divisions]');
  const selected = fromURL('shelf', 2, maximum, maximum);
  const values = [...new Set([1000, 10_000, 100_000, maximum, selected, ...extra])].sort((a,b) => a-b);
  select.innerHTML = values.map(x => `<option value="${x}">${whole(x)}</option>`).join('');
  select.value = String(selected);
  return select;
}

const shelfPicker = '<label>Ruler steps <select name="divisions"></select></label>';
const boldLine = 'stroke-width="2.4"';
const dotted = 'stroke-dasharray="4 3"';

function shelfFrame(x, width) {
  const roof = 36, floor = 154;
  let parts = stroke(x, roof, x + width, roof, ink, boldLine) +
    stroke(x, floor, x + width, floor, ink, boldLine) + stroke(x, roof, x, floor, muted);
  for (let i = 1; i < 10; i++) {
    const y = roof + (floor - roof) * i / 10;
    parts += stroke(x, y, x + (i === 5 ? 10 : 5), y, muted);
  }
  return parts;
}

function bandDrawing(p, wide) {
  const mid = 95, yHigh = 49, yLow = 141;
  const shelfMark = 154 - 118 * p.mark / p.x;
  const edge = 118 * p.allowance / p.x;
  let parts = label(12, 19, 'Whole shelf') + label(144, 19, 'Pencil mark, enlarged') + shelfFrame(16, 82);
  if (wide) {
    parts += rect(28, shelfMark-edge, 67, 2*edge, tint, accent) +
      rect(144, yHigh, 52, yLow-yHigh, tint) +
      stroke(144, yHigh, 204, yHigh, accent) + stroke(144, yLow, 204, yLow, accent) +
      label(212, yHigh+5, decimal(p.high)) + label(212, yLow+5, decimal(p.low));
  }
  parts += stroke(23, shelfMark, 99, shelfMark, muted, dotted) +
    stroke(100, shelfMark, 139, mid, muted, dotted) + stroke(144, mid, 204, mid, ink, boldLine) +
    label(212, mid+5, decimal(p.mark)) + label(144, 170, 'Height in sheets', 'start', muted);
  return graphic(`Shelf of ${whole(p.x)} steps. Pencil mark at ${decimal(p.mark)} sheets.` +
    (wide ? ` Band from ${decimal(p.low)} to ${decimal(p.high)} sheets.` : ''), parts);
}

export function band(host) {
  const {drawing, readout} = mount(host, shelfPicker + '<button type="button" data-band></button>',
    `<p>${bandMath} On a 1,000-step ruler the lower edge is about 168.92 sheets, while counting gives 168. This smaller ruler shows why the starting size matters.</p><p>A partial sheet can mark a predicted height. A counted pile always has a whole number of sheets. ${source}</p>`);
  const select = selectShelf(host), button = host.querySelector('[data-band]');
  let wide = false;
  function draw() {
    const p = pencil(Number(select.value));
    drawing.innerHTML = bandDrawing(p, wide);
    button.textContent = wide ? 'Erase band' : 'Draw band';
    button.setAttribute('aria-pressed', String(wide));
    if (!wide) readout.textContent = `The pencil marks a predicted pile of about ${whole(Math.round(p.mark))} sheets.`;
    else if (p.x < threshold) readout.textContent = 'This trial band is below the guaranteed range. The ruler needs at least 2,657 steps.';
    else readout.textContent = `Allow ${decimal(p.allowance)} sheets either way. The tallest whole pile inside is ${whole(p.last)} sheets.`;
    passTo('thinner-sheets', {shelf: p.x});
  }
  button.addEventListener('click', () => { wide = !wide; draw(); });
  select.addEventListener('change', draw);
  draw();
}

function bandComparison(base, chosen, asShelf) {
  const measure = p => asShelf ? p.allowance/p.x : p.allowance;
  const longest = Math.max(measure(base), measure(chosen));
  let parts = label(12, 22, asShelf ? 'Width on the shelf, enlarged' : 'Width counted in sheets');
  for (const [idx, p] of [base, chosen].entries()) {
    const y = 69 + idx * 67, cx = 171;
    const half = 108 * measure(p) / longest;
    parts += label(12, y-16, `${whole(p.x)} steps`) +
      label(326,y-16,asShelf ? `±${percent(measure(p))}` : `±${decimal(p.allowance)}`, 'end', muted) +
      stroke(12, y+4, 326, y+4, muted) + rect(cx-half, y-3, 2*half, 14, tint, accent) +
      stroke(cx,y-7,cx,y+15,ink, boldLine);
  }
  return graphic(`Band width in ${asShelf ? 'fractions of shelf height' : 'number of sheets'} on two rulers. Both center lines are aligned.`, parts);
}

export function grain(host) {
  const {drawing, readout} = mount(host, shelfPicker + '<button type="button" data-units></button>',
    `<p>Each drawing aligns the pencil marks to compare just the two bands. A whole shelf is the same physical height on both rulers. One sheet is one ruler step thick.</p><p>Going from 10,000 to 1,000,000 marks, the side of a square of marks grows from 100 to 1,000. The natural logarithm grows by a factor of six fourths. Multiply the two changes and the allowance grows fifteenfold in sheets. Each sheet is one hundred times thinner.</p><p>${bandMath} ${source}</p>`);
  const base = pencil(10_000), select = selectShelf(host), button = host.querySelector('[data-units]');
  let asShelf = false;
  function draw() {
    const p = pencil(Number(select.value));
    drawing.innerHTML = bandComparison(base, p, asShelf);
    button.textContent = asShelf ? 'Measure in sheets' : 'Measure on shelf';
    button.setAttribute('aria-pressed', String(asShelf));
    const direction = p.x > base.x ? 'thinner' : 'thicker';
    if (p.x === base.x) readout.textContent = 'The rulers have equal steps. The two bands have the same width.';
    else if (asShelf) readout.textContent = `Each sheet is ${direction}. One side of its band spans ${percent(p.allowance/p.x)} of the shelf.`;
    else readout.textContent = `From pencil to edge takes ${decimal(base.allowance)} sheets on the first ruler and ${decimal(p.allowance)} on the second.`;
    passTo('cut-the-gauge', {shelf: p.x, block: null, cut: null});
  }
  select.addEventListener('change', draw);
  button.addEventListener('click', () => { asShelf = !asShelf; draw(); });
  draw();
}

function cutGraphic(p, block, cutMade) {
  const limit = 154 - 118 * p.last / p.x, blockBottom = 36 + 118 * block / p.x;
  const parts = label(12, 19, 'Shelf') + shelfFrame(16, 105) +
    rect(31, limit, 73, 154-limit, 'url(#paper-edges)', muted, dotted) +
    rect(31, 36, 73, blockBottom-36, cutMade ? 'url(#wood)' : 'none', accent, cutMade ? '' : dotted) +
    stroke(107, 36, 126, 36, accent) + stroke(119, 36, 119, blockBottom, accent) +
    stroke(107, blockBottom, 126, blockBottom, accent) +
    label(143, 54, cutMade ? 'Cut block' : 'Block to cut', 'start', muted) +
    label(143, 76, `${whole(block)} steps`) +
    label(143, 117, p.x >= threshold ? 'Tallest allowed pile' : 'Trial pile limit', 'start', muted) +
    label(143, 139, `${whole(p.last)} sheets`);
  return graphic(`Shelf of ${whole(p.x)} steps. ${cutMade ? 'Cut' : 'Proposed'} block of ${whole(block)} steps. Top of the band allows ${whole(p.last)} whole sheets.`, parts);
}

export function cut(host) {
  const {drawing, readout} = mount(host,
    `<label>Shelf steps <input name="cutoff" type="number" style="width:9ch" min="2" max="${maximum}" step="1" inputmode="numeric" required></label>
     <label>Block steps <input name="gauge" type="number" style="width:9ch" min="0" step="1" inputmode="numeric" required></label>
     <button type="button" data-cut>Cut block</button>`,
    `<p>The outlined pile reaches the highest whole sheet inside the band. The shelf height minus that many sheets gives the suggested block thickness. A thinner block will fit too. A thicker block may fit after counting.</p><p>${bandMath} ${source}</p>`);
  const n = host.querySelector('[name=cutoff]'), g = host.querySelector('[name=gauge]'), button = host.querySelector('[data-cut]');
  let p = pencil(fromURL('shelf', 2, maximum, maximum));
  n.value = String(p.x);
  g.max = n.value;
  g.value = String(fromURL('block', 0, p.x, p.clearance));
  let cutMade = fromURL('cut', 0, 1, 0) === 1;
  function draw() {
    const block = g.valueAsNumber;
    const validN = n.validity.valid && Number.isInteger(n.valueAsNumber);
    const validBlock = g.validity.valid && Number.isInteger(block);
    button.disabled = !validN || !validBlock || cutMade;
    button.textContent = cutMade ? 'Block cut' : 'Cut block';
    if (!validN || !validBlock) {
      drawing.replaceChildren();
      const range = validN ? `Block steps must be whole, from 0 to ${whole(p.x)}.` : 'Shelf steps must be whole, from 2 to 1,000,000.';
      readout.textContent = range + ' Next uses your last valid shelf and block.';
      return;
    }
    drawing.innerHTML = cutGraphic(p, block, cutMade);
    if (cutMade) readout.textContent = `The ${whole(block)}-step block is cut. Take it to the next slide to count the sheets.`;
    else if (p.x < threshold) readout.textContent = 'Below 2,657 steps this is a trial cut. Count the sheets to find out whether it fits.';
    else if (block > p.clearance) readout.textContent = `Only ${whole(p.clearance)} steps are guaranteed free. Counting will settle this thicker cut.`;
    else readout.textContent = `${whole(p.x)} shelf steps minus ${whole(p.last)} sheets leaves ${whole(p.clearance)} steps for a block.`;
    passTo('test-the-fit', {shelf:p.x, block, cut: Number(cutMade)});
  }
  n.addEventListener('input', () => {
    cutMade = false;
    if (n.validity.valid && Number.isInteger(n.valueAsNumber)) {
      p = pencil(n.valueAsNumber); g.max = n.value; g.value = String(p.clearance);
    }
    draw();
  });
  g.addEventListener('input', () => { cutMade = false; draw(); });
  button.addEventListener('click', () => { cutMade = true; draw(); });
  draw();
}

function fitGraphic(p, block, count, tested) {
  const h = 118 * block / p.x, sheetH = count === null ? 0 : 118 * count / p.x;
  const spare = count === null ? null : p.x - count - block;
  const jammed = tested && spare < 0;
  const blockLeft = tested ? (jammed ? 108 : 33) : 188;
  const blockY = tested ? 36 : 154-h;
  let parts = label(12,19,'Shelf') + shelfFrame(16,105);
  parts += rect(blockLeft, blockY, 71, h, 'url(#wood)', jammed ? warn : accent);
  if (count === null) parts += label(69,140,'?', 'middle',muted);
  else parts += rect(31, 154-sheetH, 77, sheetH, 'url(#paper-edges)', ink);
  if (!tested) {
    parts += label(224,173,'Block', 'middle', muted) + stroke(132,91,175,91,accent,boldLine) +
      `<path d="M141 84L133 91L141 98" fill="none" stroke="${accent}" stroke-width="2"/>`;
  } else {
    // Magnify the meeting edges. A single surplus step vanishes at whole-shelf scale.
    const blockEdge = spare === 0 ? 94 : jammed ? 111 : 72;
    const edgeLeft = jammed ? 251 : 197;
    const status = spare === 0 ? 'Edges touch' : jammed ? 'Too thick by' : 'Gap';
    parts += label(197,19,'Edge detail') +
      rect(197,94,jammed ? 54 : 116,30,'url(#paper-edges)',ink) +
      (block > 0 ? rect(edgeLeft,44,jammed ? 62 : 116,blockEdge-44,'url(#wood)',jammed ? warn : accent) : '') +
      label(16,176,`${whole(count)} sheets`, 'start', muted) +
      label(197,149,status,'start',jammed ? warn : muted) +
      label(197,170,`${whole(Math.abs(spare))} ${Math.abs(spare)===1?'step':'steps'}`);
  }
  return graphic(`${whole(p.x)}-step shelf and a ${whole(block)}-step block. ${count === null ? 'The sheets have not been counted.' : whole(count)+' prime sheets.'}${tested ? ' Signed clearance: '+spare+' steps.' : ''}`,parts);
}

export function fit(host) {
  const {drawing, readout} = mount(host,
    `<button type="button" data-action></button>
     <label data-trials hidden>Block <select name="trial"><option value="cut">Original cut</option><option value="exact">Exact fit</option><option value="extra">One step thicker</option></select></label>`,
    `<p>One prime earns one equal sheet. Count them with a sieve, which crosses out multiples of primes on the ruler. Subtract the number of sheets from the total steps to get the largest block that fits.</p><p>The shelf shows the actual proportions. The edge detail enlarges the contact point to show a gap, a touch, or a blocked edge. Each size uses its own magnification.</p>`);
  const p = pencil(fromURL('shelf', 2, maximum, maximum));
  const original = fromURL('block', 0, p.x, p.clearance);
  let cutMade = fromURL('cut', 0, 1, 1) === 1, count = null, tested = false;
  const button = host.querySelector('[data-action]'), trial = host.querySelector('[name=trial]');
  function draw() {
    let block = original;
    if (count !== null && trial.value !== 'cut') block = p.x - count + (trial.value === 'extra' ? 1 : 0);
    drawing.innerHTML = fitGraphic(p, block, count, tested);
    host.querySelector('[data-trials]').hidden = count === null;
    button.textContent = !cutMade ? 'Cut block' : count === null ? 'Count sheets' : tested ? 'Pull block out' : 'Slide block in';
    if (!cutMade) readout.textContent = `Cut the proposed ${whole(block)}-step block before counting.`;
    else if (count === null) readout.textContent = `Your block is ${whole(block)} steps thick. How much room will the prime sheets leave?`;
    else if (!tested) readout.textContent = `${whole(count)} sheets leave room for a block up to ${whole(p.x-count)} steps thick.`;
    else {
      const spare = p.x - count - block;
      readout.textContent = spare === 0 ? `The ${whole(block)}-step block touches the pile exactly.` :
        spare < 0 ? `The block jams. It needs ${whole(-spare)} more ${spare === -1 ? 'step' : 'steps'} than the shelf has.` :
        `The block slides in with ${whole(spare)} ${spare === 1 ? 'step' : 'steps'} to spare.`;
    }
    passTo('cut-the-gauge', {shelf: p.x, block: original, cut: Number(cutMade)});
  }
  button.addEventListener('click', () => {
    if (!cutMade) cutMade = true;
    else if (count === null) count = primeCount(p.x);
    else tested = !tested;
    draw();
  });
  trial.addEventListener('change', () => { tested = false; draw(); });
  draw();
}
