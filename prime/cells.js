import { isPrime, previousPrime, nextPrime } from './math.js';

const LIMIT = 10n ** 24n;
const palettes = {
  instrument: ['#588c75', '#b07b53', '#668ba4', '#b49250', '#927d99', '#8c9772', '#c27b6b'],
  original: ['#ffc0cb', '#00ff00', '#ffa500', '#0000ff', '#800080', '#ff0000', '#ffff00'],
  pastel: ['#f8c4d0', '#c4e0e5', '#f5e4a4', '#d0c4f8', '#c4f8d0', '#f8d0c4', '#d0f8c4'],
  neon: ['#ff0055', '#55ff00', '#00ffee', '#ff00ff', '#ffff00', '#00ff88', '#ff8800'],
  earth: ['#a0522d', '#8b4513', '#deb887', '#556b2f', '#2f4f4f', '#228b22', '#c0a080'],
  alchemy: ['#003366', '#006699', '#3399cc', '#66cccc', '#99ffcc', '#ccffcc', '#ffffff']
};
const hex = value => typeof value === 'string' && /^#[a-f\d]{6}$/i.test(value);
const clampZoom = z => Number.isFinite(z) && z >= .01 && z <= 1e27 ? z : 100;
const typeOf = n => n === 0n ? 'Zero' : n === 1n ? 'Unit' : isPrime(n) ? 'Prime' : 'Composite';
const descend = n => (n - 1n) / 2n;
const formatPercent = n => Number(n.toPrecision(8)).toString();
const attr = s => String(s).replace(/[&<>"']/g, k => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;'}[k]));
const integerText = s => /^\d{1,25}$/.test(String(s)) && BigInt(s) <= LIMIT;
const validPalette = value => Array.isArray(value) && value.length === 7 && value.every(hex);
const styleColor = (styles, name, fallback) => styles.getPropertyValue(name).trim() || fallback;

function anatomy(n) {
  const kind = typeOf(n), chain = [n], ancestors = [];
  if (kind !== 'Prime') return { kind, chain, ancestors, depth: 0, splits: 0, leaf: n, lobes: n === 0n ? 0n : 1n, nuclei: 0n };
  let leaf = n;
  while (leaf > 2n) {
    const sub = descend(leaf);
    if (!isPrime(sub)) break;
    chain.push(sub);
    leaf = sub;
  }
  const depth = chain.length - 1, splits = depth + Number(leaf !== 2n);
  const end = leaf === 2n ? 2n : descend(leaf);
  const lobes = 2n ** BigInt(splits);
  let ancestor = 2n * n + 1n;
  while (ancestor <= LIMIT && isPrime(ancestor)) {
    ancestors.push(ancestor);
    ancestor = 2n * ancestor + 1n;
  }
  return { kind, chain, ancestors, ancestryLimited: ancestor > LIMIT, depth, splits, leaf: end, lobes, nuclei: lobes - 1n };
}

function nodeAt(root, requested) {
  let n = root, center = 0n, path = '', parent = null;
  for (const step of requested) {
    if (!isPrime(n) || n === 2n) break;
    parent = n;
    n = descend(n);
    if (step === 'N') return { n: 1n, center, path: path + step, parent, nucleus: true };
    if (step !== 'L' && step !== 'R') break;
    center += (step === 'L' ? -1n : 1n) * (n + 1n);
    path += step;
  }
  return { n, center, path, parent, nucleus: false };
}

function factorSmall(n) {
  const result = [];
  let remain = n;
  for (let p = 2n; p * p <= remain; p = p === 2n ? 3n : p + 2n) {
    while (remain % p === 0n) { result.push(p); remain /= p; }
  }
  if (remain > 1n) result.push(remain);
  return result;
}

// Factoring a composite is an explicit, cancellable job in a separate worker.
function factorLarge(n) {
  const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };
  const count = { steps: 0 };
  function split(value) {
    if (value < 1000000n) return factorSmall(value);
    if (isPrime(value)) return [value];
    for (const p of [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n]) {
      if (value % p === 0n) return [p, ...split(value / p)];
    }
    for (let c = 1n; ; c++) {
      const step = t => (t * t + c) % value;
      let a = 2n, b = 2n, divisor = 1n;
      while (divisor === 1n) {
        a = step(a); b = step(step(b));
        divisor = gcd(a >= b ? a - b : b - a, value);
        if (++count.steps > 4000000) throw new Error('The factor search reached its work limit.');
        if (count.steps % 65536 === 0) self.postMessage({ steps: count.steps });
      }
      if (divisor !== value) return [...split(divisor), ...split(value / divisor)];
    }
  }
  return split(n).sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = ({ data }) => {
    try { self.postMessage({ factors: factorLarge(BigInt(data)).map(String) }); }
    catch (error) { self.postMessage({ error: error.message }); }
  };
}

function divisorList(factors) {
  let vals = [1n];
  for (let i = 0; i < factors.length;) {
    const p = factors[i], base = vals.slice();
    let power = 1n;
    while (i < factors.length && factors[i] === p) {
      power *= p;
      for (const d of base) vals.push(d * power);
      i++;
    }
  }
  return vals.sort((a,b) => a < b ? -1 : a > b ? 1 : 0);
}

function button(action, label, options = '') {
  return `<button type="button" data-cell-action="${action}" data-command="${action}" ${options}>${label}</button>`;
}
function chosen(value, target) { return value === target ? ' selected' : ''; }

function makeScene(root, inspected, opts, width, height, ink) {
  const shapes = [], cx = width / 2, cy = height / 2;
  const gradient = opts.embedded ? 'mem-depth-' : 'pc-fill-';
  const diameter = Math.min(width * .76, height * .82);
  const basis = opts.mode === 'relative' ? BigInt(opts.basis) : root;
  const unit = diameter * (opts.zoom / 100) / Math.max(1, Number(basis));
  const x = center => cx + Number(center - opts.anchor) * unit / 2;
  const index = new Map();
  function colorIndex(n) {
    if (!index.has(n)) index.set(n, !isPrime(n) ? Number(n % 2n) : n < 4n ? Number(n - 2n) : 1 + colorIndex(descend(n)));
    return index.get(n);
  }
  const c = (x,y,r,attrs) => `<circle cx="${x}" cy="${y}" r="${r}" ${attrs}/>`;
  const line = (x1,y1,x2,y2,attrs) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${attrs}/>`;
  const drawMembrane = (n, center, r, path, color) => {
    const left = x(center - n), right = x(center + n);
    const active = path === inspected.path && path.length;
    const edge = active ? ink.selection : color;
    const attrs = `stroke="${edge}" stroke-width="${active ? 2.4 : 1.35}" data-cell-path="${path}"`;
    if (r <= 12000) {
      shapes.push(c(x(center),cy,r,`fill="url(#${gradient}${Math.min(6,colorIndex(n))})" ${attrs}`));
    } else {
      // Compute the visible edge relative to its integer endpoint before display projection.
      for (const [side, dir] of [[left,1],[right,-1]]) {
        if (side < -4 || side > width + 4) continue;
        let d = '';
        for (let j = 0; j <= 24; j++) {
          const y = height * j / 24, dy = y - cy;
          const sagitta = dy * dy / (r + Math.sqrt(r * r - dy * dy));
          d += (j ? 'L' : 'M') + (side + dir * sagitta) + ' ' + y;
        }
        shapes.push(`<path d="${d}" fill="none" ${attrs}/>`);
      }
    }
  };
  function draw(n, center, path) {
    const r = Number(n) * unit / 2, left = x(center - n), right = x(center + n);
    if (right < 0 || left > width || n === 0n) return;
    const prime = isPrime(n);
    const col = opts.colors[Math.min(6,colorIndex(n))];
    if (n > 1n && (prime || path)) drawMembrane(n,center,r,path,col);
    if (r < 2.1) {
      // A glyph below unit resolution retains its extent and midpoint.
      shapes.push(line(left,cy,right,cy,`stroke="${col}" stroke-width="1.6" data-cell-path="${path}"`));
      return;
    }
    if (prime && n > 2n) {
      const sub = descend(n), off = sub + 1n;
      draw(sub,center-off,path+'L');
      draw(sub,center+off,path+'R');
      const mid = x(center);
      if (mid > -unit && mid < width + unit) {
        const rr = Math.min(unit/2, Math.hypot(width,height)*2);
        const active = inspected.path === path+'N';
        shapes.push(c(mid,cy,Math.max(.65,rr),`fill="${ink.nucleus}" stroke="${active ? ink.selection : ink.edge}" stroke-width="${active ? 2.2 : .7}" data-cell-path="${path}N"`));
      }
      return;
    }
    if (unit < (opts.embedded ? 1.35 : 3)) {
      shapes.push(line(Math.max(-1,left),cy,Math.min(width+1,right),cy,`stroke="${ink.edge}" stroke-width="1.7" data-cell-path="${path}"`));
      return;
    }
    // Only iterate units whose exact integer offsets project into the viewport.
    const start2 = center - n + 1n;
    const first = (opts.anchor - start2) / 2n;
    const visible = BigInt(Math.ceil(width / unit) + 3);
    const lo = first - visible > 0n ? first - visible : 0n, hi = first + visible < n ? first + visible : n-1n;
    for (let i = lo; i <= hi; i++) {
      const pos = x(start2 + 2n * i);
      shapes.push(c(pos,cy,Math.min(unit/2, Math.hypot(width,height)*2),`fill="${ink.base}" stroke="${ink.edge}" stroke-width=".95" data-cell-path="${path}"`));
    }
  }

  const title = 'Prime Cells · ' + root;
  const desc = root === 0n ? 'Zero has no units.' : `${typeOf(root)} ${root}. ${opts.mode} scale, zoom ${formatPercent(opts.zoom)} percent. Selection ${inspected.path || 'outer cell'}: ${inspected.n}.`;
  let grid = '';
  for (let tx = cx % 32; tx < width; tx += 32) grid += line(tx,0,tx,height,`stroke="${ink.grid}" stroke-opacity=".45" stroke-width=".55"`);
  for (let ty = cy % 32; ty < height; ty += 32) grid += line(0,ty,width,ty,`stroke="${ink.grid}" stroke-opacity=".45" stroke-width=".55"`);
  grid += line(0,cy,width,cy,`stroke="${ink.grid}" stroke-width=".9" stroke-dasharray="4 4"`);
  grid += line(cx,0,cx,height,`stroke="${ink.grid}" stroke-width=".9" stroke-dasharray="4 4"`);
  draw(root,0n,'');
  if (!root) shapes.push(`<text x="${cx}" y="${cy}" fill="${ink.edge}" text-anchor="middle" font-family="system-ui,sans-serif">0 units</text>`);
  const defs = opts.colors.map((color,i)=>`<radialGradient id="${gradient}${i}"><stop offset="0" stop-color="${color}" stop-opacity=".015"/><stop offset=".78" stop-color="${color}" stop-opacity=".075"/><stop offset="1" stop-color="${color}" stop-opacity=".32"/></radialGradient>`).join('');
  if (opts.embedded) return `<defs>${defs}</defs>${shapes.join('')}`;
  return `<svg class="pc-plot" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${attr(desc)}" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><title>${title}</title><desc>${desc}</desc><defs>${defs}</defs><rect width="100%" height="100%" fill="${ink.base}"/>${grid}${shapes.join('')}</svg>`;
}

// Identical unit placement and display reduction in the workbench and on its rail.
export function membraneGlyph(n, size, ink, nucleus, colors) {
  return makeScene(n, nodeAt(n, nucleus ? 'N' : ''), {
    embedded: true, anchor: 0n, mode: 'recursive',
    zoom: nucleus ? Math.max(100, Number(n) * 11) : 100,
    colors: validPalette(colors) ? colors : palettes.instrument
  }, size, size, ink);
}

export function renderCells(host, ctx) {
  const root = integerText(ctx.state.selected) ? BigInt(ctx.state.selected) : 47n;
  const old = ctx.state.cell || {};
  const same = old.owner === String(root);
  const opts = {
    owner: String(root),
    mode: old.mode === 'relative' ? 'relative' : 'recursive',
    basis: integerText(old.basis) && BigInt(old.basis) > 0n ? String(BigInt(old.basis)) : String(root || 1n),
    zoom: clampZoom(Number(old.zoom)),
    path: same && typeof old.path === 'string' && /^[LR]*N?$/.test(old.path) ? old.path : '',
    anchorPath: same && typeof old.anchorPath === 'string' && /^[LR]*$/.test(old.anchorPath) ? old.anchorPath : '',
    diagnostics: old.diagnostics !== false,
    appearance: old.appearance === true,
    palette: Object.hasOwn(palettes,old.palette) || old.palette === 'custom' ? old.palette : 'instrument',
    colors: validPalette(old.colors) ? old.colors.slice() : palettes.instrument.slice(),
    customColors: validPalette(old.customColors) ? old.customColors.slice() : palettes.instrument.slice(),
    background: hex(old.background) ? old.background : ''
  };
  const session = document.createElement('section');
  session.className = 'pc-workspace';
  host.replaceChildren(session);
  let disposed = false, observer, factorWorker, factorTarget, factorStatus = '', svgMarkup = '';
  const factorsByValue = new Map();
  const factorCache = old.factorization;
  if (factorCache && integerText(factorCache.n) && Array.isArray(factorCache.f) && factorCache.f.length <= 80 && factorCache.f.every(x => integerText(x) && BigInt(x)>1n)) {
    const values = factorCache.f.map(BigInt).sort((a,b) => a < b ? -1 : a > b ? 1 : 0);
    if (values.reduce((a,b)=>a*b,1n) === BigInt(factorCache.n) && values.every(isPrime)) factorsByValue.set(String(BigInt(factorCache.n)),values);
  }
  function persist() {
    const cache = [...factorsByValue.entries()].at(-1);
    ctx.state.cell = {...ctx.state.cell, ...opts, factorization: cache && {n:cache[0], f:cache[1].map(String)}};
    ctx.save();
  }
  function colors() {
    const style = getComputedStyle(session);
    const custom = opts.background;
    const lum = custom ? [1,3,5].reduce((s,i,j)=>s+parseInt(custom.slice(i,i+2),16)*[.21,.72,.07][j],0) : 128;
    const edge = custom ? (lum > 140 ? '#26332d' : '#deded0') : styleColor(style,'--ink','#25382d');
    return {
      base: custom || styleColor(style,'--paper','#f7f8f1'), grid: custom ? (lum > 140 ? '#8c948c' : '#6c756d') : styleColor(style,'--grid','#c2c9bc'),
      edge, nucleus: edge, selection: custom ? (lum > 140 ? '#095b44' : '#ead79e') : styleColor(style,'--accent','#16654e')
    };
  }
  function plot() {
    const holder = session.querySelector('.pc-chart');
    if (!holder || disposed) return;
    const info = nodeAt(root, opts.path);
    const width = Math.max(240, Math.round(holder.clientWidth || 600));
    const height = Math.max(210, Math.round(holder.clientHeight || 365));
    svgMarkup = makeScene(root, info, {...opts, anchor:nodeAt(root,opts.anchorPath).center}, width, height, colors());
    holder.innerHTML = svgMarkup;
  }
  function stopFactor(message = '') {
    factorWorker?.terminate(); factorWorker = null;
    factorStatus = message; factorTarget = null;
  }
  function inspect(path) {
    if (factorWorker) stopFactor();
    opts.path = nodeAt(root, path).path;
    factorStatus = '';
    paint(true);
  }
  function choose(value, view) {
    if (value === null || value < 0n || value > LIMIT) { ctx.notify('No prime in the requested direction within 0–10²⁴.'); return; }
    const focus = document.activeElement;
    const restore = !view && session.contains(focus) && (focus.name === 'integer' ? '[name="integer"]' : focus.dataset.cellAction ? '[data-cell-action="'+focus.dataset.cellAction+'"]' : null);
    persist(); ctx.select(String(value),view);
    if (restore) host.querySelector(restore)?.focus({preventScroll:true});
  }
  function metric(label, value) {
    return `<div><dt>${label}</dt><dd>${value}</dd></div>`;
  }
  function inspector(info, model) {
    const n = info.n, isOddPrime = model.kind === 'Prime' && n > 2n;
    const linked = info.nucleus ? info.parent : n;
    const x = 10n ** BigInt(ctx.state.r);
    const parentEquation = info.parent !== null ? `${info.parent} = ${descend(info.parent)} + 1 + ${descend(info.parent)}` : '';
    const chain = model.chain.map((p,i)=>i ? `<button type="button" data-node="${p}" aria-label="Open cell ${p}">${p}</button>` : `<span>${p}</span>`).join('<i aria-hidden="true">→</i>');
    const path = [...info.path].map(k => ({L:'Left',R:'Right',N:'Nucleus'}[k])).join(' / ');
    const nodeName = info.nucleus ? 'Nucleus' : info.path ? 'Lobe' : 'Outer cell';
    const equation = isOddPrime ? `${descend(n)} + 1 + ${descend(n)}` : n === 2n ? '1 + 1' : n === 1n ? '1 unit' : n === 0n ? '0 units' : `${n} × 1`;
    let details = '';
    if (model.kind === 'Prime') {
      const ancestor = model.ancestors.length ? model.ancestors.map(v=>`<button type="button" data-node="${v}" aria-label="Open ancestor ${v}">${v}</button>`).join('<i aria-hidden="true">→</i>') : model.ancestryLimited ? 'Outside supported range' : 'None';
      details = `<dl class="pc-readings">${metric('Prime-to-prime steps', model.depth)}${metric('Additive splits',model.splits)}${metric('Terminal lobes',model.lobes)}${metric('Units per lobe',model.leaf)}${metric('Nuclei',model.nuclei)}</dl>
        <div class="pc-account">${model.lobes} × ${model.leaf} + ${model.nuclei} = ${n}</div>
        <div class="pc-subhead">Prime chain · terminal ${model.chain.at(-1)}</div><div class="pc-chain">${chain}</div>
        <div class="pc-subhead">Prime ancestors</div><div class="pc-chain">${ancestor}</div>`;
    } else if (model.kind === 'Composite') {
      if (n <= 1000000n && !factorsByValue.has(String(n))) factorsByValue.set(String(n),factorSmall(n));
      const f = factorsByValue.get(String(n));
      const ds = f ? divisorList(f) : null;
      details = `<p>Flat run of ${n} units.</p>${ds ?
        `<div class="pc-subhead">Prime factorization</div><div class="pc-account">${f.join(' × ')}</div><details class="pc-divisors"><summary>Positive divisors (${ds.length})</summary><p>${ds.slice(0,160).join(', ')}${ds.length>160 ? ', …' : ''}</p>${ds.length>160 ? button('export-divisors','Export all divisors') : ''}</details>` :
        factorWorker ? button('stop-factor','Stop factor search') : button('factor','Factor integer')}<p class="pc-factor-state" role="status">${attr(factorStatus)}</p>`;
    } else {
      details = `<p>${n ? 'The unit has one positive divisor, 1.' : 'Zero has no units. Every positive integer divides zero.'}</p>`;
    }
    return `<aside class="pc-inspector panel" aria-label="Cell inspector">
      <div class="pc-panel-label">Cell inspector</div><h3>${n} <small>${model.kind}</small></h3>
      <div class="pc-formula">${equation}</div>
      <div class="pc-path">${nodeName}${path ? ' · '+path : ''}</div>${parentEquation ? `<div class="pc-parent">In ${parentEquation}</div>` : ''}
      <div class="pc-inspect-actions">${isOddPrime ? button('left','Left lobe')+button('nucleus','Inspect nucleus')+button('right','Right lobe') : ''}${info.path ? button('parent','Parent')+button('frame','Frame selection')+button('open','Open as cell') : ''}</div>
      ${details}
      ${info.nucleus ? `<div class="pc-subhead">Nucleus width</div><p>1/${info.parent} of its parent diameter.${linked < x ? ' At Epsilon address '+linked+'/'+x+', this width scales to exactly one tick.' : ''}</p>` : ''}
      <div class="pc-linked">${button('epsilon','View on Epsilon ↗',`aria-label="View ${linked} on Epsilon"`)}${button('proof','View in Proof ↗',`aria-label="View ${linked} in Proof"`)}</div></aside>`;
  }

  function ruler(info) {
    let p = info.nucleus ? info.parent : info.n;
    if (p === 2n) return '<div class="pc-ruler"><span>Paired cell</span><span class="pc-ratio">1 : 1</span><span>Two equal units</span></div>';
    if (!isPrime(p) || p < 3n) return '';
    const lobe = descend(p);
    return `<div class="pc-ruler"><span>Diameter ruler</span><span class="pc-ratio">${lobe} : 1 : ${lobe}</span><span>Nucleus <b>1/${p}</b> of diameter</span>
      <svg viewBox="0 0 1000 12" preserveAspectRatio="none" role="img" aria-label="Common diameter scale, left lobe ${lobe}, nucleus 1, right lobe ${lobe}">
      <path d="M1 1v10 M1 6h998 M999 1v10 M${1000*Number(lobe)/Number(p)} 1v10 M${1000*(Number(lobe)+1)/Number(p)} 1v10" vector-effect="non-scaling-stroke" fill="none" stroke="currentColor"/></svg></div>`;
  }
  function paint(store = false) {
    if (disposed) return;
    const focusKey = session.contains(document.activeElement) && document.activeElement?.getAttribute('data-cell-action');
    observer?.disconnect();
    const info = nodeAt(root,opts.path), model = anatomy(info.n), rootType = typeOf(root);
    const expanded = opts.diagnostics;
    session.innerHTML = `<header class="pc-heading"><h1>Prime cells</h1><div class="pc-heading-actions">${button('diagnostics', expanded?'Hide inspector':'Show inspector', `aria-expanded="${expanded}"`)}${button('export','Export SVG')}</div></header>
    <form class="pc-controls" aria-label="Choose an integer">
      <label class="pc-integer">Integer <input name="integer" aria-label="Cell integer" inputmode="numeric" autocomplete="off" value="${root}" required></label>
      <button type="submit" data-command="Open integer">Open</button>
      ${button('prev','‹ Previous prime', root<=2n?'disabled':'')}${button('next','Next prime ›', root===LIMIT?'disabled':'')}
      <div class="pc-samples"><span>Try</span>${[2,5,13,23,47,83].map(p=>`<button type="button" data-node="${p}" aria-pressed="${BigInt(p)===root}">${p}</button>`).join('')}</div>
    </form>
    <div class="pc-layout${expanded?'':' pc-wide'}">
    <section class="pc-field panel" aria-label="Cell drawing"><header class="pc-field-head"><div><span class="pc-panel-label">Cell structure</span><strong>${root}</strong><span>${rootType}</span></div>
      <select data-cell-select="mode" aria-label="Drawing scale"><option value="recursive"${chosen(opts.mode,'recursive')}>Recursive fit</option><option value="relative"${chosen(opts.mode,'relative')}>Relative size</option></select></header>
      <div class="pc-chart" aria-label="Prime cell geometry"></div>
      <div class="pc-scale"><span>Zoom</span>${button('zoom-out','−','aria-label="Zoom out"')}<label><input type="text" inputmode="decimal" aria-label="Zoom percent" data-cell-input="zoom" value="${formatPercent(opts.zoom)}">%</label>${button('zoom-in','+','aria-label="Zoom in"')}${button('reset','Reset view')}
      <span class="pc-mode-caption">${opts.mode==='relative' ? 'Unit width anchored at '+opts.basis : 'Diameter fitted to field'}</span></div>
      ${ruler(info)}</section>${expanded?inspector(info,model):''}</div>
      <details class="pc-options" ${opts.appearance?'open':''}><summary>Drawing and navigation</summary><div class="pc-options-body">
      <div class="pc-option-set"><span>Step integer</span>${button('minus-one','−1',root===0n?'disabled':'')}${button('plus-one','+1',root===LIMIT?'disabled':'')}${button('random-number','Random integer')}${button('random-prime','Random prime')}</div>
      <div class="pc-option-set"><label>Membrane palette <select data-cell-select="palette">${[...Object.keys(palettes),'custom'].map(v=>`<option value="${v}"${chosen(opts.palette,v)}>${v[0].toUpperCase()+v.slice(1)}</option>`).join('')}</select></label>
      ${opts.colors.map((v,i)=>`<label class="pc-swatch" title="Membrane color ${i+1}"><input type="color" value="${v}" data-color-index="${i}" aria-label="Membrane color ${i+1}"></label>`).join('')}${button('reset-colors','Reset colors')}</div>
      <div class="pc-option-set"><label>Field background <input type="color" data-cell-input="background" aria-label="Field background" value="${opts.background || '#f7f8f1'}"></label>${button('auto-bg','Use theme background')}</div>
      <p class="pc-shortcuts"><kbd>[</kbd> <kbd>]</kbd> prime · <kbd>↑</kbd> <kbd>↓</kbd> integer · <kbd>{</kbd> <kbd>}</kbd> zoom · <kbd>I</kbd> inspector · <kbd>M</kbd> scale</p></div></details>`;
    session.querySelector('.pc-options').ontoggle = e => { if (opts.appearance !== e.currentTarget.open) { opts.appearance=e.currentTarget.open; persist(); } };
    plot();
    if (typeof ResizeObserver !== 'undefined') { observer = new ResizeObserver(plot); observer.observe(session.querySelector('.pc-chart')); }
    if (store) persist();
    if (focusKey) session.querySelector(`[data-cell-action="${CSS.escape(focusKey)}"]`)?.focus({preventScroll:true});
  }

  function fitToPath(path, nucleus = false) {
    const item = nodeAt(root,path);
    const basis = opts.mode === 'relative' ? BigInt(opts.basis) : root || 1n;
    const ratio = nucleus ? Math.max(1,Number(basis)/8) : Number(basis)/Math.max(1,Number(item.n));
    opts.anchorPath = path; opts.zoom = clampZoom(100*ratio);
  }
  function action(id) {
    const item = nodeAt(root,opts.path);
    switch(id) {
      case 'prev': return choose(previousPrime(root));
      case 'next': return choose(nextPrime(root));
      case 'minus-one': return choose(root>0n?root-1n:0n);
      case 'plus-one': return choose(root<LIMIT?root+1n:LIMIT);
      case 'random-number': return choose(BigInt(Math.floor(Math.random()*10000)));
      case 'random-prime': { let n; do { n=BigInt(Math.floor(Math.random()*10000)); } while(!isPrime(n)); return choose(n); }
      case 'left': case 'right':
        if (isPrime(item.n) && item.n>2n) inspect(opts.path + (id==='left'?'L':'R')); return;
      case 'nucleus': if (isPrime(item.n) && item.n>2n) { fitToPath(opts.path,true); inspect(opts.path+'N'); } return;
      case 'parent': return inspect(opts.path.slice(0,-1));
      case 'open': return choose(item.n);
      case 'frame': fitToPath(opts.path.replace(/N$/,''),item.nucleus); break;
      case 'epsilon': return choose(item.nucleus ? item.parent : item.n,'epsilon');
      case 'proof': return choose(item.nucleus ? item.parent : item.n,'proof');
      case 'zoom-out': opts.zoom=Math.max(.01,opts.zoom/1.25); break;
      case 'zoom-in': opts.zoom=Math.min(1e27,opts.zoom*1.25); break;
      case 'reset': opts.zoom=100; opts.anchorPath=''; if(opts.mode==='relative')opts.basis=String(root||1n); break;
      case 'diagnostics': opts.diagnostics=!opts.diagnostics; break;
      case 'toggle-mode': opts.mode=opts.mode==='recursive'?'relative':'recursive'; if(opts.mode==='relative') opts.basis=String(root||1n); break;
      case 'auto-bg': opts.background=''; break;
      case 'reset-colors': opts.palette='instrument'; opts.colors=palettes.instrument.slice(); break;
      case 'export': plot(); ctx.download('prime-cell-'+root+'.svg',svgMarkup,'image/svg+xml'); return;
      case 'factor': {
        stopFactor(); factorStatus='Searching for prime factors…'; factorTarget=String(item.n);
        try { factorWorker=new Worker(new URL('./cells.js',import.meta.url),{type:'module'}); }
        catch { stopFactor('Factor worker unavailable in this browser.'); break; }
        factorWorker.onmessage = ({data}) => {
          if (disposed || String(nodeAt(root,opts.path).n)!==factorTarget) return;
          if(data.steps) { factorStatus=data.steps.toLocaleString()+' factor search iterations'; const el=session.querySelector('.pc-factor-state'); if(el) el.textContent=factorStatus; return; }
          if(data.factors) factorsByValue.set(factorTarget,data.factors.map(BigInt));
          stopFactor(data.error||''); paint(true);
        };
        factorWorker.onerror = () => { stopFactor('The factor search failed.'); paint(); };
        factorWorker.postMessage(factorTarget); break;
      }
      case 'stop-factor': stopFactor('Factor search stopped.'); break;
      case 'export-divisors': { const list=divisorList(factorsByValue.get(String(item.n))); ctx.download('divisors-'+item.n+'.csv','integer,positive_divisor\n'+list.map(d=>item.n+','+d).join('\n'),'text/csv'); return; }
      default: return;
    }
    paint(true);
  }
  session.addEventListener('submit',e=>{
    e.preventDefault(); const input=e.target.elements.integer;
    const s=input.value.trim();
    if(!integerText(s)) { input.setCustomValidity('Enter a whole number from 0 through 10²⁴.'); input.reportValidity(); return; }
    choose(BigInt(s));
  });
  session.addEventListener('input',e=>{ if(e.target.matches('[name="integer"],[data-cell-input="zoom"]')) e.target.setCustomValidity(''); });
  session.addEventListener('click',e=>{
    const target=e.target.closest('[data-cell-action],[data-cell-path],[data-node]');
    if(!target) return;
    if(target.hasAttribute('data-node')) choose(BigInt(target.dataset.node));
    else if(target.hasAttribute('data-cell-path')) { opts.diagnostics=true; inspect(target.dataset.cellPath); }
    else action(target.dataset.cellAction);
  });
  session.addEventListener('change',e=>{
    const el=e.target;
    if(el.dataset.cellSelect==='mode') { if(opts.mode!==el.value) action('toggle-mode'); return; }
    if(el.dataset.cellSelect==='palette') { opts.palette=el.value; opts.colors=(palettes[el.value] || opts.customColors).slice(); }
    else if(el.dataset.colorIndex!==undefined) { opts.colors[Number(el.dataset.colorIndex)]=el.value; opts.customColors=opts.colors.slice(); opts.palette='custom'; }
    else if(el.dataset.cellInput==='background') opts.background=el.value;
    else if(el.dataset.cellInput==='zoom') {
      const n=Number(el.value);
      if(!Number.isFinite(n)||n<.01||n>1e27) { el.setCustomValidity('Use a zoom from 0.01% through 10²⁷%.'); el.reportValidity(); return; }
      opts.zoom=n;
    } else return;
    paint(true);
  });
  function onKey(e) {
    if (disposed || !session.isConnected || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open],[aria-modal="true"]:not([hidden])')) return;
    if(e.target.closest?.('input,textarea,select,[contenteditable="true"],[role="textbox"]')) return;
    const key = {'[':'prev',']':'next','{':'zoom-out','}':'zoom-in',ArrowUp:'plus-one',ArrowDown:'minus-one',i:'diagnostics',m:'toggle-mode'}[e.key];
    if (key) { e.preventDefault(); action(key); }
  }
  window.addEventListener('keydown',onKey);
  paint();
  return () => { disposed=true; observer?.disconnect(); stopFactor(); window.removeEventListener('keydown',onKey); };
}
