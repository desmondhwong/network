import { isPrime, primeCount } from './counts.js';

const ink = 'var(--ink)';
const accent = 'var(--accent)';
const muted = 'var(--muted)';
const warn = 'var(--warn)';
const line = 'var(--line)';
const tint = 'var(--tint)';
const surface = 'var(--surface)';
const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const fmt = n => number.format(n);

function fraction(a, b) {
  let x = Math.abs(a), y = b;
  while (y) [x, y] = [y, x % y];
  return b === x ? String(a / x) : (a / x) + '/' + (b / x);
}

function rule(x1, y1, x2, y2, color = ink, width = 1, dash = '') {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}" stroke-dasharray="${dash}"/>`;
}
function box(x, y, width, height, fill, edge = line) {
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}" stroke="${edge}"/>`;
}
function label(x, y, text, anchor = 'start', color = ink) {
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${color}" font-size="14">${text}</text>`;
}
function drawing(description, scene, interactive = false) {
  return `<svg viewBox="0 0 340 190" role="${interactive ? 'group' : 'img'}" aria-label="${description}">
    <title>${description}</title>
    <defs><pattern id="wood" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M-1 1l2 -2 M0 7l7 -7 M6 8l2 -2" fill="none" stroke="${muted}" stroke-width=".7"/></pattern></defs>
    ${scene}</svg>`;
}
function stack(x, floor, width, height, sheets, color = accent) {
  if (!sheets || !height) return rule(x, floor, x + width, floor, line);
  let scene = box(x, floor - height, width, height, tint, color);
  const layers = Math.min(sheets, Math.floor(height / 4));
  for (let j = 1; j < layers; j++) {
    const y = floor - height * j / layers;
    scene += rule(x, y, x + width, y, color, .7);
  }
  return scene;
}
function slider(name, caption, min, max, initial) {
  return `<label class="meter"><span>${caption}</span><input type="range" name="${name}" min="${min}" max="${max}" value="${initial}"><output data-value="${name}"></output></label>`;
}
function menu(name, caption, choices, initial) {
  const options = choices.map(([value, text]) => `<option value="${value}"${String(value) === String(initial) ? ' selected' : ''}>${text}</option>`);
  return `<label class="field"><span>${caption}</span><select name="${name}">${options.join('')}</select></label>`;
}
function experiment(host, controls, notes) {
  host.innerHTML = `<figure class="figure"></figure><div class="controls">${controls}</div>
    <p class="readout" aria-live="polite"></p><details class="notes"><summary>Notes</summary>${notes}</details>`;
  const figure = host.querySelector('figure');
  const result = host.querySelector('.readout');
  const fields = Object.fromEntries([...host.querySelectorAll('[name]')].map(input => [input.name, input]));
  const outputs = Object.fromEntries([...host.querySelectorAll('[data-value]')].map(o => [o.dataset.value, o]));
  return { figure, fields, outputs, show(scene, text) { figure.innerHTML = scene; result.textContent = text; } };
}

export function pile(host) {
  const sizes = [20, 121, 1000, 1000000];
  const ui = experiment(host,
    menu('scale', 'Ruler ends at', sizes.map(x => [x, fmt(x)]), 20) + slider('n', 'Count through', 1, 20, 5),
    '<p>Each step on this ruler is one sheet thick. A prime mark adds one sheet. At 11 you add a sheet because only 1 and 11 divide it evenly. At 121 you skip a sheet because 11 × 11 also makes 121. The number 1 has only one positive divisor.</p>' +
    '<p>The small paper symbols mark the primes. Tap a number to count through it. On a long ruler, the pile drawing groups thin layers together and the sheet count stays exact.</p>');
  const { scale, n } = ui.fields;
  function render() {
    const end = Number(scale.value), mark = Number(n.value);
    const count = primeCount(mark), prime = isPrime(mark);
    ui.outputs.n.textContent = fmt(mark);
    const first = Math.max(1, Math.min(mark - 1, end - 2));
    let scene = label(21, 27, 'Numbered marks') + label(273, 27, 'Paper pile', 'middle');
    scene += rule(18, 92, 211, 92, ink, 1.8);
    for (let i = 0; i < 3; i++) {
      const k = first + i, x = 51 + 64 * i, current = k === mark;
      scene += `<g data-mark="${k}" role="button" tabindex="0" aria-label="Count through ${fmt(k)}" aria-pressed="${current}">`;
      scene += `<rect class="mark-target" x="${x - 32}" y="44" width="64" height="92" rx="3" fill="${current ? tint : 'transparent'}" stroke="${current ? accent : 'none'}"/>`;
      if (isPrime(k)) {
        scene += `<path d="M${x - 10} 54h14l6 6v13h-20z M${x + 4} 54v6h6" fill="${surface}" stroke="${accent}" stroke-width="1.4"/>`;
      }
      scene += rule(x - 31, 92, x + 31, 92, muted) + rule(x, 81, x, 98, ink, 1.4);
      scene += label(x, 115, k === 1000000 ? '1M' : fmt(k), 'middle', current ? accent : ink);
      scene += '</g>';
    }
    const floor = 145, shelf = 55;
    scene += rule(221, shelf, 327, shelf, ink, 2) + rule(320, shelf, 320, floor, line);
    scene += stack(235, floor, 75, (floor - shelf) * count / end, count) + rule(220, floor, 328, floor, ink, 2);
    scene += label(273, 170, fmt(count) + (count === 1 ? ' sheet' : ' sheets'), 'middle', accent);
    const what = prime ? fmt(mark) + ' is prime. Add one sheet.' : mark === 1 ? '1 has only one divisor. Skip it.' : fmt(mark) + ' has more than two divisors. Skip it.';
    ui.show(drawing('Counting through ' + fmt(mark) + ' gives ' + fmt(count) + ' sheets on a ' + fmt(end) + '-step shelf.', scene, true),
      what + ' The pile stands ' + fmt(count) + (count === 1 ? ' step' : ' steps') + ' high.');
  }
  function choose(event) {
    const target = event.target.closest('[data-mark]');
    if (!target || (event.type === 'keydown' && ![' ', 'Enter'].includes(event.key))) return;
    event.preventDefault();
    n.value = target.dataset.mark;
    render();
    if (event.type === 'keydown') ui.figure.querySelector(`[data-mark="${n.value}"]`).focus({ preventScroll: true });
  }
  ui.figure.addEventListener('click', choose);
  ui.figure.addEventListener('keydown', choose);
  scale.onchange = () => { n.max = scale.value; n.value = scale.value; render(); };
  n.oninput = render;
  render();
}

export function papers(host) {
  const pairs = [[83, 100], [97, 100], [997, 1000], [9973, 10000], [13, 20]];
  const ui = experiment(host,
    menu('pair', 'Sheets to fill shelf', pairs.map(([k, x]) => [k + ',' + x, fmt(k) + ' / ' + fmt(x)]), '83,100') +
    slider('copies', 'Each pile', 1, 83, 40),
    '<p data-gap></p><p>In the 83-and-100 example, one thick sheet represents the middle unit of a prime cell. Imagine dividing a strip into 83 equal lengths and marking its middle one. There are 41 parts on either side. That middle part is called the nucleus. A thin sheet represents one ruler step, sometimes called epsilon.</p>' +
    '<p>If both whole strips fill the shelf, one pair differs by 1/83 − 1/100 = 17/8300 of the shelf. If the 83-part strip is drawn only 83 ruler steps wide, each part spans precisely one step.</p>' +
    '<label><input type="checkbox" name="aligned"> Give both papers the thickness of one ruler step</label>' +
    '<p><button type="button" data-first>Find the first whole step of difference</button></p>');
  const { pair, copies, aligned } = ui.fields;
  const first = host.querySelector('[data-first]');
  const exactGap = host.querySelector('[data-gap]');
  function render() {
    const [k, x] = pair.value.split(',').map(Number);
    const a = aligned.checked ? x : k, c = Number(copies.value);
    const floor = 146, height = 103, leftTop = floor - height * c / a, rightTop = floor - height * c / x;
    ui.outputs.copies.textContent = fmt(c);
    first.disabled = aligned.checked;
    let scene = label(20, 26, 'Top of shelf', 'start', muted) + rule(20, floor - height, 320, floor - height, ink, 2);
    scene += stack(49, floor, 84, floor - leftTop, c) + stack(207, floor, 84, floor - rightTop, c);
    scene += rule(20, floor, 320, floor, ink, 2);
    scene += rule(133, leftTop, 173, leftTop, accent, 1, '3 3') + rule(167, rightTop, 207, rightTop, accent, 1, '3 3');
    scene += rule(170, leftTop, 170, rightTop, accent, 2);
    scene += label(91, 173, fmt(a) + ' fill shelf', 'middle') + label(249, 173, fmt(x) + ' fill shelf', 'middle');
    const gap = fraction(c * (x - a), a);
    const units = gap === '1' ? ' ruler step' : ' ruler steps';
    const distance = c * (x - a) / a;
    const reading = distance < .01 ? 'less than 0.01' : Number.isInteger(distance) ? fmt(distance) : 'about ' + fmt(distance);
    exactGap.textContent = 'At this setting the exact difference is ' + gap + units + ', or ' + fraction(c * (x - a), a * x) + ' of the whole shelf.';
    const result = aligned.checked ? 'Both piles reach the same mark. Each sheet is one ruler step thick.' :
      fmt(c) + (c === 1 ? ' sheet' : ' sheets') + ' per pile. The left stack stands ' + reading + units + ' higher.';
    ui.show(drawing('Left pile ' + fraction(c, a) + ' of the shelf. Right pile ' + fraction(c, x) + '. Gap ' + gap + units + '.', scene), result);
  }
  pair.onchange = () => { const [k] = pair.value.split(','); copies.max = k; copies.value = 1; render(); };
  aligned.onchange = render;
  copies.oninput = render;
  first.onclick = () => {
    const [k, x] = pair.value.split(',').map(Number);
    copies.value = Math.ceil(k / (x - k));
    render();
  };
  render();
}

export function gauge(host) {
  const choices = [[1, '1 step'], [1.25, '1¼ steps'], [1.5, '1½ steps'], [2, '2 steps']];
  const stocks = [11, 50, 83, 997];
  const ui = experiment(host,
    menu('claim', 'Try a sheet', choices, 1.5) + slider('gauge', 'Block height', 0, 100, 50),
    '<p>The shelf is 100 steps high. Each hatched block hangs down from the shelf. The left pile is measured paper. The right pile shows how tall the same number of sheets would be at the thickness you propose.</p>' +
    '<p>With a 50-step opening for 40 sheets, each sheet averages at most 50 ÷ 40 = 1¼ steps. Knowing the pile fits is enough to rule out a thickness of 1½ steps.</p>' +
    menu('stock', 'Measured sheets to fill shelf', stocks.map(x => [x, x]), 83) + slider('sheets', 'Sheets per pile', 1, 83, 40));
  const { claim, gauge, stock, sheets } = ui.fields;
  function render() {
    const n = Number(sheets.value), g = Number(gauge.value), stockSize = Number(stock.value);
    const space = 100 - g, actual = 100 * n / stockSize, proposed = n * Number(claim.value);
    ui.outputs.gauge.textContent = fmt(g); ui.outputs.sheets.textContent = fmt(n);
    const floor = 148, factor = 101 / Math.max(100, proposed, actual), y = v => floor - v * factor;
    let scene = label(90, 24, 'Measured pile', 'middle') + label(251, 24, 'Proposed pile', 'middle');
    for (const [x, v] of [[46, actual], [207, proposed]]) {
      if (g) scene += box(x - 9, y(100), 106, g * factor, 'url(#wood)', muted);
      scene += stack(x, floor, 88, v * factor, n);
      if (v > space) scene += box(x, y(v), 88, (v - space) * factor, 'var(--soft-warn)', warn);
      scene += rule(x - 12, y(100), x + 100, y(100), ink, 2);
      scene += rule(x - 12, floor, x + 100, floor, ink, 2);
      const rounded = Math.round(v * 100) / 100 !== v;
      scene += label(x + 44, 173, (rounded ? '≈ ' : '') + fmt(v) + ' steps', 'middle', v > space ? warn : ink);
    }
    scene += rule(33, y(space), 307, y(space), muted, 1, '3 3');
    const gap = fmt(proposed - space);
    const outcome = actual > space ? 'The measured pile jams. Only ' + Math.floor(stockSize * space / 100) + ' whole sheets fit.' :
      proposed > space ? 'The real pile fits. The proposed pile jams by ' + gap + (proposed - space === 1 ? ' step.' : ' steps.') :
      proposed === space ? 'The real pile fits. The proposed pile just touches the block.' : 'Both piles fit. The opening allows either thickness.';
    ui.show(drawing('Block ' + g + ' steps. Measured pile ' + fmt(actual) + ' steps. Proposed pile ' + fmt(proposed) + ' steps.', scene),
      n + ' sheets, ' + space + ' steps of room. ' + outcome);
  }
  stock.onchange = () => {
    sheets.max = stock.value; sheets.value = Math.max(1, Math.floor(Number(stock.value) / 2)); render();
  };
  gauge.oninput = render; sheets.oninput = render; claim.onchange = render;
  render();
}

export function zeros(host) {
  const scales = [1, 10, 100, 1000, 10000];
  const ui = experiment(host,
    menu('shape', 'Test ruler', [['straight', 'Straight'], ['bent', 'Bent']], 'bent') +
    slider('size', 'Pile scale', 0, 4, 1),
    '<p>This model shows only the extra paper above a reference mark. Each opening is drawn the same height to compare fits. At scale N its allowance is 2√N. The straight ruler predicts an extra √N. The bent one predicts N raised to the power 0.65. The numbers were chosen to let you watch the crossing.</p>' +
    '<p>A zeta zero is a point where a function tied to prime counts has value zero. The Riemann hypothesis places the relevant zeros on a line halfway across a strip. A hypothetical zero to its right would sometimes force a weighted count above its ceiling, even at arbitrarily large scales. The proof chooses which marks to weigh so the effect would be visible. An independent bound guarantees the fit there. A zero to the left would have a partner to the right by symmetry.</p>' +
    '<p><a href="https://math.uwaterloo.ca/~mrubinst/alpoge_claude_grh/rh-outline.pdf#page=1">Rubinstein, outline of steps 1–4</a></p>');
  const { shape, size } = ui.fields;
  function render() {
    const index = Number(size.value), bent = shape.value === 'bent';
    ui.outputs.size.textContent = '×' + fmt(scales[index]);
    const floor = 139, unit = 44, ceiling = floor - unit;
    const xs = [40, 100, 160, 220, 280];
    const ratio = scale => bent ? Math.pow(scale, .15) / 2 : .5;
    let scene = label(19, 24, 'Extra paper above the pencil mark', 'start', ink);
    scene += box(20, 34, 300, ceiling - 34, 'url(#wood)', muted);
    scene += box(144, 40, 52, 24, surface, 'none') + label(170, 57, 'Block', 'middle');
    scene += rule(18, ceiling, 322, ceiling, ink, 2) + rule(18, floor, 322, floor, ink, 2);
    for (let i = 0; i < scales.length; i++) {
      const x = xs[i];
      if (i <= index) {
        const height = unit * ratio(scales[i]);
        scene += stack(x - 15, floor, 30, height, 16);
        if (height > unit) scene += box(x - 15, floor - height, 30, height - unit, 'var(--soft-warn)', warn);
      } else {
        scene += rule(x - 15, floor - 2, x + 15, floor - 2, line, 2);
      }
      scene += label(x, 164, scales[i] > 999 ? scales[i] / 1000 + 'k' : scales[i], 'middle', i === index ? ink : muted);
    }
    const points = xs.slice(0, index + 1).map((x, i) => x + ',' + (floor - unit * ratio(scales[i]))).join(' ');
    scene += `<polyline points="${points}" fill="none" stroke="${bent ? warn : accent}" stroke-width="2" stroke-dasharray="3 2"/>`;
    const result = bent ? ratio(scales[index]) > 1 ? 'The bent reading jams. A zero off the halfway line would also require a jam where a fit is guaranteed.' :
      'The bent reading still fits. Try a larger pile and watch the gap above the paper.' :
      'The straight reading fills half the opening at every size in this model.';
    ui.show(drawing('Illustrative ruler at scale ' + fmt(scales[index]) + '. The predicted excess occupies ' + fmt(100 * ratio(scales[index])) + '% of the allowance.', scene), result);
  }
  size.oninput = render;
  shape.onchange = render;
  render();
}
