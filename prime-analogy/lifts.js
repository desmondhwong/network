const outline = 'https://math.uwaterloo.ca/~mrubinst/alpoge_claude_grh/rh-outline.pdf';
const source = (page, label) => '<a href="' + outline + '#page=' + page + '">' + label + '</a>';
const fmt = n => n.toLocaleString('en-US');
const ink = 'var(--ink)', muted = 'var(--muted)', accent = 'var(--accent)';
const face = 'var(--surface)', tint = 'var(--tint)', border = 'var(--line)', warn = 'var(--warn)';
const maxTick = 1000000;

function label(x, y, text, align = 'middle', fill = ink) {
  return '<text x="'+x+'" y="'+y+'" text-anchor="'+align+'" fill="'+fill+'" font-size="15">'+text+'</text>';
}
function rect(x, y, width, height, fill = face, stroke = muted) {
  return '<rect x="'+x+'" y="'+y+'" width="'+width+'" height="'+height+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.4"/>';
}
function path(d, stroke = muted, width = 1.5) {
  return '<path d="'+d+'" fill="none" stroke="'+stroke+'" stroke-width="'+width+'"/>';
}
function slide(host, controls, notes) {
  host.innerHTML = '<figure class="figure"><svg viewBox="0 0 360 200" role="img"></svg></figure>'+
    '<div class="controls">'+controls+'</div><p class="readout" aria-live="polite"></p>'+
    '<details class="notes"><summary>How this works</summary>'+notes+'</details>';
  const graphic = host.querySelector('svg');
  const output = host.querySelector('.readout');
  return (description, drawing) => {
    graphic.setAttribute('aria-label', description);
    graphic.innerHTML = drawing;
    output.textContent = description;
  };
}
function ratio(n, denominator) {
  let a = n, b = denominator;
  while (b) [a, b] = [b, a % b];
  return denominator === a ? String(n / a) : (n / a) + '/' + (denominator / a);
}
function primesOf(n) {
  const primes = [];
  for (let p = 2; p * p <= n; p += p === 2 ? 1 : 2) {
    while (n % p === 0) { primes.push(p); n /= p; }
  }
  if (n > 1) primes.push(n);
  return primes;
}

const fieldPrime = 9239, modulus = 18480;
const squares = new Set();
for (let n = 1; n <= (fieldPrime - 1) / 2; n++) squares.add(n * n % fieldPrime);

const slips = [
  [11, 150], [121, 150], [8, 10], [12, 20], [83, 100], [258721, 258721]
];

function ledgerDrawing(k, isPrime, base, included) {
  const left = included && isPrime;
  const right = included && base;
  const card = rect(116, 9, 128, 42, face, ink) + label(180, 36, 'Slip '+fmt(k));
  const fork = path('M180 51v20 H90v21 M180 71h90v21') +
    path('m85 86 5 6 5 -6 m170 0 5 6 5 -6');
  const paper = left ? rect(51, 103, 78, 29, tint, accent) + path('M58 112h45 m-45 9h29', accent) : '';
  const tray = path('M28 124v17h125v-17', ink, 2);
  const list = rect(215, 97, 113, 47) + path('M227 115h88 M227 130h88', border);
  const stamp = right ? rect(241, 102, 63, 27, tint, accent) + label(273, 121, fmt(base),'middle',accent) : '';
  return card + fork + paper + tray + list + stamp +
    label(90, 172, 'Prime pile') + label(271, 172, 'Packing list') +
    label(90, 192, left ? '+1 sheet' : '+0 sheets', 'middle', muted) +
    label(271, 192, right ? 'Write '+fmt(base) : 'Leave blank', 'middle', muted);
}

export function ledger(host) {
  const controls = '<label>Slip <select data-example>'+
    slips.map(([n],i) => '<option value="'+i+'">'+fmt(n)+'</option>').join('')+
    '<option value="custom" hidden>Custom</option></select></label> <button type="button" data-next>Next number</button>';
  const notes = '<p>A prime is a whole number greater than one that can only be divided evenly by one and itself. A packing-list entry names the single prime used to make a number. The proof gives that entry the natural logarithm of its prime as a weight.</p>'+
    '<label>Slip number <input type="number" data-k min="1" max="1000000" value="11" inputmode="numeric"></label> '+
    '<label>End of ruler <input type="number" data-x min="1" max="1000000" value="150" inputmode="numeric"></label> '+
    '<button type="button" data-widen>Add one ruler step</button><p data-proof></p>'+
    '<p>For the one-step test, choose slip 258,721 and add one ruler step. '+source(7,'Rubinstein, weighted sum (2.3)')+'.</p>';
  const show = slide(host, controls, notes);
  const example = host.querySelector('[data-example]'), tick = host.querySelector('[data-k]');
  const end = host.querySelector('[data-x]'), widen = host.querySelector('[data-widen]');
  const next = host.querySelector('[data-next]'), proof = host.querySelector('[data-proof]');
  function render() {
    const k = tick.valueAsNumber, x = end.valueAsNumber;
    if (!Number.isInteger(k) || !Number.isInteger(x) || k < 1 || x < 1 || k > maxTick || x > maxTick) {
      show('Choose whole numbers from 1 to 1,000,000.', label(180, 105, 'Waiting for a ruler and slip'));
      proof.textContent = '';
      next.disabled = widen.disabled = true;
      return;
    }
    const factors = primesOf(k), prime = factors.length === 1;
    const base = factors.length && factors[0] === factors.at(-1) ? factors[0] : 0;
    const within = k <= x;
    let result;
    if (!within) result = 'The ruler ends at '+fmt(x)+'. Slip '+fmt(k)+' goes beyond the last mark.';
    else if (prime) result = 'Slip '+fmt(k)+' adds one sheet to the pile. Write '+fmt(k)+' on the packing list.';
    else if (base) result = (factors.length < 5 ? factors.join(' × ')+' makes '+fmt(k) : fmt(k)+' is made entirely of '+base+'s')+
      '. Write '+fmt(base)+' once. The pile stays put.';
    else if (k === 1) result = 'One has no prime factors. Both the pile and the list stay as they were.';
    else result = fmt(k)+' uses both '+factors[0]+' and '+fmt(factors.at(-1))+'. Leave the pile and the list as they are.';
    show(result, ledgerDrawing(k, prime, base, within));
    const r = k % modulus, f = k % fieldPrime;
    const chi = f === 0 ? 0 : squares.has(f) ? 1 : -1;
    const active = within && base && r === 1 && chi !== 1 && k !== x;
    const entry = active ? ratio((1-chi)*(x-k), k*x)+' × log '+fmt(base) : '0';
    const smoothing = within ? ratio(x-k,k*x) : 'outside the ruler';
    proof.textContent = 'Slip '+fmt(k)+' has starting weight '+(base ? 'log '+fmt(base) : '0')+
      '. Dividing the slip number by 18,480 leaves '+fmt(r)+' (only remainder 1 passes). The square test modulo 9,239 gives multiplier '+(1-chi)+
      '. Distance to the endpoint supplies the taper 1/k − 1/X = '+smoothing+'. Final contribution: '+entry+'.';
    next.disabled = k === maxTick;
    widen.disabled = x === maxTick;
  }
  example.onchange = () => {
    const preset = slips[Number(example.value)];
    if (!preset) return;
    [tick.value, end.value] = preset;
    render();
  };
  tick.oninput = end.oninput = () => { example.value = 'custom'; render(); };
  next.onclick = () => { tick.stepUp(); example.value = 'custom'; render(); };
  widen.onclick = () => { end.stepUp(); render(); };
  render();
}

function buttonPair(back, forward) {
  return '<button type="button" data-back>'+back+'</button> <button type="button" data-forward>'+forward+'</button>';
}

function sequence(host, minimum, maximum, render) {
  const back = host.querySelector('[data-back]'), forward = host.querySelector('[data-forward]');
  let step = minimum;
  function update() {
    back.disabled = step === minimum;
    forward.disabled = step === maximum;
    render(step);
  }
  back.onclick = () => { if (step > minimum) step--; update(); };
  forward.onclick = () => { if (step < maximum) step++; update(); };
  update();
  return update;
}

function packet(x, y, width, height, bound) {
  return rect(x,y,width,height,face,ink) +
    (bound ? rect(x+width*.6,y,width*.14,height,tint,accent) : '');
}

function noteChoices(exampleTitle, explanation, example) {
  return '<label>Read <select data-topic><option value="proof">From paper to proof</option>'+
    '<option value="example">'+exampleTitle+'</option></select></label>'+
    '<section data-narrative>'+explanation+'</section><section data-demonstration hidden>'+example+'</section>';
}
function connectNoteChoices(host) {
  const topic = host.querySelector('[data-topic]');
  const narrative = host.querySelector('[data-narrative]'), example = host.querySelector('[data-demonstration]');
  topic.onchange = () => {
    narrative.hidden = topic.value === 'example';
    example.hidden = !narrative.hidden;
  };
}
export function lifts(host) {
  const notes = noteChoices('Try two paper trays',
    '<p>The band adds zero thickness. Start with fresh sheets for this test. Each pass makes eleven copies of the previous packet, so another factor of 11 enters the count.</p>'+
    '<p>In the proof a pass is a theta lift. It combines earlier results with weights, feeds the result forward, and forces certain prime factors to occur again. The proof builds this object separately from the ordinary pile of prime sheets. '+source(46,'Rubinstein, chain of lifts')+'.</p>',
    '<p>Start with one sheet in the left tray and two in the right. For each sheet, send one packet of copies straight ahead and two such packets across to the other tray. The two full trays become the next inputs.</p>'+
    '<label>Copies per packet <select data-tray-prime><option>11</option><option>7</option></select></label> '+
    '<label>Pass <select data-tray-pass><option>1</option><option>2</option><option>3</option><option>4</option></select></label>'+
    '<p aria-live="polite" data-trays></p>');
  const show = slide(host, buttonPair('Unwrap', 'Wrap 11 copies'), notes);
  connectNoteChoices(host);
  const prime = host.querySelector('[data-tray-prime]'), pass = host.querySelector('[data-tray-pass]');
  const trayResult = host.querySelector('[data-trays]');
  function fillTrays() {
    const p = Number(prime.value), m = Number(pass.value);
    let left = 1, right = 2;
    for (let step = 1; step <= m; step++) {
      const nextLeft = p*left + 2*p*right, nextRight = 2*p*left + p*right;
      if (step === m) {
        trayResult.textContent = 'Pass '+m+' starts with '+fmt(left)+' and '+fmt(right)+' sheets. It fills the new trays with '+
          fmt(nextLeft)+' and '+fmt(nextRight)+'. Both totals divide evenly by '+fmt(p ** m)+'.';
      }
      left = nextLeft;
      right = nextRight;
    }
  }
  prime.onchange = pass.onchange = fillTrays;
  fillTrays();
  sequence(host, 1, 4, step => {
    const old = 11 ** (step-1), total = 11 * old;
    const name = old === 1 ? '1 sheet' : fmt(old)+' sheets';
    let drawing = label(80, 27, 'Make 11 copies') + label(270, 27, 'Wrap one bundle');
    for (let i = 0; i < 11; i++) drawing += packet(34, 53+i*8, 92, 6, step > 1);
    drawing += path('M142 98h49 m-8 -7 8 7 -8 7', accent, 2);
    drawing += rect(214,52,108,86,face,ink);
    for (let i = 1; i < 11; i++) drawing += path('M214 '+(52+i*7.8)+'h108', muted, 1);
    drawing += rect(265,50,23,90,tint,accent) + label(79, 170, name+' each') + label(269,170,fmt(total)+' sheets');
    const result = step === 1 ? 'Wrap 11 single sheets. This whole packet goes into the next pass.' :
      'Each copy holds '+fmt(old)+' sheets. Eleven copies make '+fmt(total)+' sheets under one band.';
    show(result, drawing);
  });
}

const factorIncrements = {
  7: {first:38, later:33, minimumFirst:30, minimumLater:27},
  11: {first:18, later:18, minimumFirst:18, minimumLater:18}
};

export function factors(host) {
  const controls = '<label>Factor <select data-factor><option>11</option><option>7</option></select></label> '+buttonPair('Back', 'Punch next strip');
  const notes = '<p>Each hole stands for one copy of the chosen prime in the numerator of a Gram determinant, a number that measures squared volume. Filled marks show the guaranteed count. Open marks record additional factors found by calculation.</p>'+
    '<p data-counts></p><p>The first three passes are tabulated. Later counts follow from the rule (A.23). '+source(46,'Rubinstein, Appendix A.4')+'.</p>';
  const show = slide(host, controls, notes);
  const selector = host.querySelector('[data-factor]'), counts = host.querySelector('[data-counts]');
  const update = sequence(host, 1, 8, step => {
    const p = Number(selector.value), f = factorIncrements[p];
    const punched = step === 1 ? f.first : f.later;
    const minimum = step === 1 ? f.minimumFirst : f.minimumLater;
    const total = f.first + (step-1)*f.later, previous = total-punched;
    const minTotal = f.minimumFirst + (step-1)*f.minimumLater;
    let drawing = label(20,29,'Strip '+step+' · factor '+p,'start') + rect(19,45,322,91,face,ink);
    const columns = Math.ceil(punched/2);
    const gap = Math.min(27,290/(columns-1));
    const start = 180 - (columns-1)*gap/2;
    for (let i = 0; i < punched; i++) {
      const x = start+(i%columns)*gap, y = 74+33*Math.floor(i/columns);
      drawing += '<circle cx="'+x+'" cy="'+y+'" r="5" fill="'+(i<minimum?accent:face)+'" stroke="'+accent+'" stroke-width="1.5"/>';
    }
    drawing += label(19,169,fmt(previous)+' before','start',muted)+label(180,169,'+ '+punched+' here')+
      label(341,169,'= '+fmt(total)+' total','end',accent);
    show('Each punch stands for a ×'+p+' in the same product. This strip adds '+punched+' punches, bringing the total to '+total+'.', drawing);
    counts.textContent = 'At pass '+step+', the construction guarantees '+minTotal+' factors of '+p+' altogether. The measured count is '+total+'.';
  });
  selector.onchange = update;
}

export function limit(host) {
  const controls = '<label>Extra per packet <select data-extra><option value="0.5">½ step</option><option value="1" selected>1 step</option><option value="2">2 steps</option></select></label> '+
    '<label>Packets <select data-packets>'+Array.from({length:8}, (_,i) => '<option'+(i===3?' selected':'')+'>'+(i+1)+'</option>').join('')+'</select></label>';
  const notes = noteChoices('Compare wrapping costs',
    '<p>The block measures the six spare steps independently. Divide that space equally among the packets. If packets differ, this limits their average extra thickness.</p>'+
    '<p>In the proof, each pass repeats the amount by which the weighted packing list runs above its predicted total. Two estimates of the same quantity put a ceiling on this repeated excess. The ceiling changes with the number of passes. Doubling the passes doubles the repeated excess, while some costs can grow fourfold. '+source(33,'Rubinstein, comparison of the estimates')+'.</p>',
    '<p>Suppose setup costs X steps of stock. Wrapping m packets costs another m × m steps. Divide both costs among the packets. Each gets a share of X/m + m.</p>'+
    '<label>Setup cost <select data-budget><option value="10000">10,000 steps</option><option value="1000000" selected>1,000,000 steps</option></select></label>'+
    '<table><thead><tr><th>Packets</th><th>Steps per packet</th></tr></thead><tbody data-cost-rows></tbody></table>'+
    '<p data-cost-reading></p><p><a href="https://alpo.ge/remark.pdf#page=1">Alpöge on the square-root choice</a></p>');
  const show = slide(host, controls, notes);
  connectNoteChoices(host);
  const packets = host.querySelector('[data-packets]'), extra = host.querySelector('[data-extra]');
  const setup = host.querySelector('[data-budget]'), rows = host.querySelector('[data-cost-rows]');
  const costReading = host.querySelector('[data-cost-reading]');
  function compareCosts() {
    const x = Number(setup.value), root = Math.sqrt(x);
    rows.innerHTML = [root/2,root,root*2].map(m =>
      '<tr><td>'+fmt(m)+'</td><td>'+fmt(x/m+m)+'</td></tr>').join('');
    costReading.textContent = 'The smallest share comes at '+fmt(root)+' packets, the square root of '+fmt(x)+'. The proof uses roughly this many passes at that scale.';
  }
  setup.onchange = compareCosts;
  compareCosts();
  function render() {
    const m = Number(packets.value), thickness = Number(extra.value), room = 6;
    const length = m*thickness, spare = room-length;
    const unit = 297 / Math.max(8,length+1), left = 31, stop = left+room*unit;
    let drawing = label(left,26,'Extra from '+m+(m===1?' packet':' packets'),'start');
    for (let i = 0; i < m; i++) {
      const x = left+i*thickness*unit;
      const tooLong = i*thickness>=room;
      drawing += rect(x, 43, thickness*unit, 37, tooLong?'var(--soft-warn)':tint,tooLong?warn:accent);
    }
    drawing += rect(stop,103,337-stop,24,'var(--paper)',muted);
    for (let x = stop+5; x <= 329; x += 10) drawing += path('M'+x+' 123l6 -12',border,1);
    drawing += path('M'+stop+' 35v101',ink,2)+path('M'+left+' 131h306',muted);
    for (let i=0;i<=Math.max(8,length+1);i++) drawing += path('M'+(left+i*unit)+' 131v'+(i===6?10:5));
    drawing += label(left,159,'0','middle',muted)+label(stop,159,'6','middle')+
      label(337,190,'Block starts at step 6','end',muted);
    const bound = ratio(room,m);
    const status = spare === 0 ? 'Exact fit.' : spare > 0 ? fmt(spare)+(spare===1?' step left.':' steps left.') :
      'Jams by '+fmt(-spare)+(spare===-1?' step.':' steps.');
    show(status+' Six free steps allow at most '+bound+(bound==='1'?' step':' steps')+' extra per packet.',drawing);
  }
  extra.onchange = packets.onchange = render;
  render();
}
