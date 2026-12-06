const ink = 'var(--ink)';
const muted = 'var(--muted)';
const accent = 'var(--accent)';
const tint = 'var(--tint)';
const line = 'var(--line)';
const warn = 'var(--warn)';
const surface = 'var(--surface)';
const number = new Intl.NumberFormat('en-US');
const fmt = n => number.format(n);
const noun = (n, unit) => fmt(n) + ' ' + unit + (n === 1 ? '' : 's');

function text(x, y, value, color = ink, anchor = 'start', size = 13) {
  return `<text x="${x}" y="${y}" fill="${color}" text-anchor="${anchor}" font-size="${size}">${value}</text>`;
}
function stroke(x1, y1, x2, y2, color = line, extra = '') {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" ${extra}/>`;
}
function box(x, y, w, h, fill, outline = 'none', extra = '') {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${outline}" ${extra}/>`;
}
function svg(label, drawing, h = 210) {
  return `<svg class="diagram" viewBox="0 0 380 ${h}" role="img" aria-label="${label}" width="100%" style="display:block;max-height:340px">
    <defs><pattern id="gauge-hatch" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M-1 1l2 -2M0 6l6 -6M5 7l2 -2" fill="none" stroke="${muted}" stroke-opacity=".55"/></pattern></defs>${drawing}</svg>`;
}
function mount(host, controls) {
  host.innerHTML = `<figure class="figure"><div data-drawing></div><figcaption></figcaption></figure>
    <div class="controls">${controls}</div><p class="readout" aria-live="polite" aria-atomic="true"></p><p class="explain"></p>`;
  return {
    find: s => host.querySelector(s),
    paint(graphic, caption, outcome, explanation) {
      host.querySelector('[data-drawing]').innerHTML = graphic;
      host.querySelector('figcaption').textContent = caption;
      host.querySelector('.readout').textContent = outcome;
      host.querySelector('.explain').textContent = explanation;
    }
  };
}

function fit(pile, opening) {
  const left = opening - pile;
  if (left === 0) return 'Exact fit.';
  return left > 0 ? noun(left, 'step') + ' to spare.' : noun(-left, 'step') + ' too tall.';
}

// Both drawings sit on the same baseline. The left-hand cutaway shows how
// paper is grouped. Only the stack on the right is drawn to the gauge scale.
function detailPacket(x, baseline, width, height, sheetCount, banded, extraSheet = false) {
  const top = baseline - height;
  let drawing = box(x, top, width, height, surface, accent);
  const divisions = Math.min(sheetCount, 15);
  for (let i = 1; i < divisions; i++) {
    const y = top + i * height / divisions;
    drawing += stroke(x + 1, y, x + width - 1, y, muted, 'stroke-opacity=".65"');
  }
  if (banded) drawing += box(x + width * .42, top, Math.max(6, width * .14), height, tint, accent);
  if (extraSheet) drawing += box(x, top, width, height / sheetCount, warn);
  return drawing;
}

function stackAgainstGauge(quantity, groupSize, opening = 50, tied = false) {
  const bottom = 166, stackHeight = 120;
  const span = Math.max(opening * 1.24, quantity * 1.06);
  const y = value => bottom - value * stackHeight / span;
  let drawing = box(204, y(quantity), 53, bottom - y(quantity), tint, accent);
  const divisions = Math.ceil(quantity / groupSize);
  if (divisions <= 22) {
    for (let i = 1; i < divisions; i++) {
      const at = y(i * groupSize);
      drawing += stroke(204, at, 257, at, accent);
    }
  }
  if (tied) drawing += box(224, y(quantity), 9, bottom - y(quantity), surface, accent);
  drawing += stroke(190, bottom, 364, bottom, ink, 'stroke-width="2"');
  drawing += stroke(191, y(opening), 355, y(opening), ink, 'stroke-dasharray="3 3"');
  drawing += box(286, y(opening) - 9, 67, 9, 'url(#gauge-hatch)', ink);
  drawing += text(353, y(opening) - 15, fmt(opening) + ' open', ink, 'end');
  const color = quantity > opening ? warn : accent;
  drawing += stroke(201, y(quantity), 259, y(quantity), color, 'stroke-width="2"');
  drawing += text(230, 188, noun(quantity, 'sheet'), color, 'middle');
  return drawing;
}

export function eleven(host) {
  const ui = mount(host, `<label class="field">Packing stage <input type="range" min="1" max="24" value="1" data-stage></label>
    <div class="actions"><button type="button" data-prev>Back one step</button><button type="button" data-next>Add a sheet</button></div>
    <label class="field">Jump to a stage <select data-jump><option value="">Choose a stage</option><option value="1">One loose sheet</option><option value="11">Eleven loose sheets</option><option value="12">Tie one packet</option><option value="15">Four packets</option><option value="16">Try the fifth packet</option><option value="23">Wrap eleven packets</option><option value="24">Stack eleven bundles</option></select></label>`);
  const slider = ui.find('[data-stage]'), back = ui.find('[data-prev]'), next = ui.find('[data-next]'), jump = ui.find('[data-jump]');
  function render() {
    const stage = Number(slider.value);
    const loose = stage <= 11;
    const packets = loose ? 0 : Math.min(11, stage - 11);
    const bundle = stage >= 23;
    const sheets = loose ? stage : stage === 24 ? 1331 : packets * 11;
    const description = loose ? noun(stage, 'loose sheet') : stage === 24 ? '11 bundles of 121' :
      bundle ? '11 packets in a bundle' : noun(packets, 'packet') + ' of 11';
    let drawing = text(14, 24, loose ? 'Loose paper' : bundle ? 'Inside one bundle' : 'Inside one packet');
    drawing += text(200, 24, 'Test the whole stack');
    drawing += stroke(179, 15, 179, 192);
    if (bundle) {
      for (let i = 0; i < 11; i++) {
        const y = 166 - i * 10;
        drawing += box(28, y - 9, 102, 9, surface, accent);
        drawing += box(55, y - 9, 8, 9, tint, accent);
      }
      drawing += box(93, 57, 8, 109, tint, ink);
      drawing += text(80, 188, '11 × 11 sheets', ink, 'middle');
    } else {
      const n = loose ? stage : 11;
      drawing += detailPacket(25, 166, 112, n * 7, n, !loose);
      drawing += text(82, 188, noun(n, 'sheet'), ink, 'middle');
    }
    drawing += stackAgainstGauge(sheets, loose ? 1 : stage === 24 ? 121 : 11, 50, bundle);
    const action = loose ? stage === 11 ? 'Put a band around these eleven sheets. The band holds them together and adds no thickness.' :
      'Each fresh sheet is one step thick. Count out eleven, then tie them together.' :
      stage === 12 ? 'The band turns eleven sheets into one packet. Add a second packet made from eleven fresh sheets.' :
      stage === 15 ? 'Four packets use 44 of the 50 steps. Predict whether a fifth packet can slide under the gauge.' :
      stage === 16 ? 'A fifth whole packet needs 11 steps where only 6 were free. Keep assembling packets on the table.' :
      stage === 22 ? 'There are eleven packets on the table. Wrap them with a single outer band to make one bundle.' :
      stage === 23 ? 'The inner bands each hold eleven sheets. The outer band holds eleven packets. Now try eleven copies of this entire bundle.' :
      stage === 24 ? 'Each of the eleven bundles contains eleven packets, and each packet holds eleven sheets. The three grouping levels multiply.' :
      'Each additional packet shifts the top of the stack up by eleven steps.';
    ui.paint(svg(description + ', ' + noun(sheets, 'sheet') + '. ' + fit(sheets, 50), drawing),
      'The cutaway on the left is enlarged. On the right, the hatched gauge leaves 50 sheet thicknesses open.',
      `${description} · ${noun(sheets, 'step')}. ${fit(sheets, 50)}`, action);
    back.disabled = stage === 1;
    next.disabled = stage === 24;
    next.textContent = stage < 11 ? 'Add a sheet' : stage === 11 ? 'Tie the packet' : stage < 22 ? 'Add a packet' : stage === 22 ? 'Wrap the bundle' : 'Stack 11 bundles';
    slider.setAttribute('aria-valuetext', description);
    jump.value = [...jump.options].some(o => o.value === slider.value) ? slider.value : '';
  }
  slider.oninput = render;
  back.onclick = () => { slider.stepDown(); render(); };
  next.onclick = () => { slider.stepUp(); render(); };
  jump.onchange = () => { if (jump.value) { slider.value = jump.value; render(); } };
  render();
}

function bindInteger(input, minimum, maximum, apply) {
  let last = Number(input.value);
  input.oninput = () => {
    const value = input.valueAsNumber;
    const ok = Number.isInteger(value) && value >= minimum && value <= maximum;
    input.setCustomValidity(ok ? '' : `Enter a whole number from ${fmt(minimum)} to ${fmt(maximum)}.`);
    input.setAttribute('aria-invalid', String(!ok));
    if (ok) { last = value; apply(value); }
  };
  input.onblur = () => {
    input.value = String(last);
    input.setCustomValidity('');
    input.removeAttribute('aria-invalid');
  };
}

export function seven(host) {
  const ui = mount(host, `<label class="field">Group size <input type="number" required inputmode="numeric" min="1" max="1000" value="7" data-size></label>
    <label class="field">Change the packets <select data-claim><option value="plain">Keep them identical</option><option value="all">Add one sheet to each</option><option value="one">Add one sheet to the first</option><option value="swap">Move one from second to first</option></select></label>`);
  const sizeInput = ui.find('[data-size]'), select = ui.find('[data-claim]');
  let size = 7;
  function render() {
    select.querySelector('[value="swap"]').disabled = size === 1;
    if (size === 1 && select.value === 'swap') select.value = 'plain';
    const mode = select.value;
    const total = size * size + (mode === 'all' ? size : mode === 'one' ? 1 : 0);
    const packet = i => size + (mode === 'all' || (mode === 'one' || mode === 'swap') && i === 0 ? 1 : mode === 'swap' && i === 1 ? -1 : 0);
    let drawing = text(14, 24, 'Inside the packets') + text(200, 24, 'Test the whole stack') + stroke(179, 15, 179, 192);
    const show = Math.min(size, 7), width = Math.min(49, (143 - (show - 1) * 3) / show);
    const sheetHeight = Math.min(10, 101 / (size + 1));
    for (let i = 0; i < show; i++) {
      const x = 18 + i * (width + 3), n = packet(i);
      drawing += detailPacket(x, 161, width, n * sheetHeight, n, true, n > size);
    }
    drawing += text(16, 188, size > show ? 'First 7 packets shown' : noun(size, 'packet'), ink);
    // Individually sized packets retain their true cumulative boundaries.
    drawing += stackAgainstGauge(total, total, 50);
    if (size <= 22) {
      let height = 0;
      const extent = Math.max(62, total * 1.06);
      for (let i = 0; i < size - 1; i++) {
        height += packet(i);
        const y = 166 - height * 120 / extent;
        drawing += stroke(204, y, 257, y, accent);
      }
    }
    const claim = mode === 'all' ? `${size} × ${size + 1}` : mode === 'one' ? `${size} × ${size} + 1` : mode === 'swap' ? `${size} × ${size} + 1 − 1` : `${size} × ${size}`;
    const detail = mode === 'swap' ? `The first packet holds ${size + 1} sheets and the second holds ${size - 1}. Moving a sheet within the stack preserves its total. ` :
      mode === 'all' ? `One extra sheet in each packet uses ${noun(size, 'extra step')}. ` : mode === 'one' ? 'Only the first packet gets an extra sheet. The whole stack grows by one step. ' :
      'Each packet begins with as many sheets as there are packets. Try adding a sheet to each packet, then to only one. ';
    const floor = Math.floor(50 / size), rest = 50 % size;
    const average = rest ? (floor ? floor + ' + ' : '') + rest + '/' + size : String(floor);
    ui.paint(svg(claim + ' sheets. ' + fit(total, 50), drawing),
      'A band marks each packet. The hatched gauge leaves 50 steps open.',
      `${claim} = ${noun(total, 'sheet')}. ${fit(total, 50)}`,
      detail + `To fit ${noun(size, 'packet')}, their average can be at most ${average} sheets. If every packet has the same whole number of sheets, each may hold at most ${floor}. Seven packets of seven fit. Eight of eight need 64 steps.`);
  }
  bindInteger(sizeInput, 1, 1000, n => { size = n; render(); });
  select.onchange = render;
  render();
}

function rulerShelf(x, steps, paper, block, title) {
  const top = 50, bottom = 173, height = bottom - top, width = 105;
  const opening = steps - block;
  const gaugeY = top + height * block / steps;
  const paperY = bottom - height * Math.min(1, paper / steps);
  let out = text(x, 26, title);
  out += box(x, top, width, height, surface, line);
  out += box(x + 5, paperY, width - 10, bottom - paperY, tint, accent);
  if (block) {
    out += box(x, top, width, gaugeY - top, 'url(#gauge-hatch)', ink);
    if (paper > opening) out += box(x + 5, paperY, width - 10, gaugeY - paperY, 'none', warn, 'stroke-dasharray="4 3"');
  }
  for (let i = 0; i <= 10; i++) {
    const y = top + i * height / 10;
    out += stroke(x - (i % 5 === 0 ? 8 : 4), y, x, y, muted);
  }
  out += stroke(x - 7, bottom, x + width + 5, bottom, ink, 'stroke-width="2"');
  out += stroke(x + 4, paperY, x + width - 4, paperY, paper > opening ? warn : accent, 'stroke-width="2"');
  if (paper > steps) out += `<path d="M${x + width / 2} ${top + 8}v-20m-4 5 4-5 4 5" fill="none" stroke="${warn}" stroke-width="2"/>`;
  return out + text(x + width / 2, 194, noun(paper, 'sheet'), paper > opening ? warn : ink, 'middle');
}

export function scale(host) {
  const ui = mount(host, `<label class="field">Steps on the shelf <input type="number" required min="1" max="1000000" inputmode="numeric" value="1000" data-ruler></label>
    <label class="field">Sheets per packet <input type="number" required min="1" max="1000" inputmode="numeric" value="997" data-paper></label>
    <label class="field">Gauge block <select data-block><option value="0">Empty shelf</option><option value="1">Block half the shelf</option></select></label>
    <div class="actions"><button type="button" data-steps="1000">1,000 steps</button><button type="button" data-steps="1000000">1,000,000 steps</button></div>`);
  const ruler = ui.find('[data-ruler]'), paper = ui.find('[data-paper]'), gauge = ui.find('[data-block]');
  let steps = 1000, size = 997;
  function render() {
    const block = gauge.value === '1' ? steps / 2 : 0, opening = steps - block;
    const bundled = size * size;
    const drawing = rulerShelf(31, steps, size, block, 'One packet') + rulerShelf(231, steps, bundled, block, 'Whole bundle');
    const status = noun(size, 'sheet') + ' in one packet. ' + fit(size, opening) +
      ' The bundle holds ' + fmt(bundled) + '. ' + fit(bundled, opening);
    const half = block ? `The half-shelf block leaves ${noun(opening, 'step')} open. ` : '';
    ui.paint(svg(status, drawing, 210),
      `The shelves have the same physical height. Each small ruler division shown spans one tenth of a shelf. An arrow marks a stack that continues above the shelf.`,
      status,
      `Each fresh sheet is 1/${fmt(steps)} of this shelf. Tie ${noun(size, 'sheet')} per packet, then tie ${noun(size, 'packet')} into a bundle. ${half}A million-step shelf is convenient because 1,000 × 1,000 fills it exactly. You can enter another ruler size to test the same packing rule.`);
    for (const button of host.querySelectorAll('[data-steps]')) button.setAttribute('aria-pressed', String(Number(button.dataset.steps) === steps));
  }
  bindInteger(ruler, 1, 1000000, n => { steps = n; render(); });
  bindInteger(paper, 1, 1000, n => { size = n; render(); });
  gauge.onchange = render;
  for (const button of host.querySelectorAll('[data-steps]')) button.onclick = () => {
    ruler.value = button.dataset.steps;
    ruler.dispatchEvent(new Event('input'));
  };
  render();
}
