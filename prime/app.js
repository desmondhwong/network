import { renderCells } from './cells.js';
import { renderEpsilon } from './epsilon.js';
import { renderProof, renderLifts } from './proof.js';
import { renderMembrane, renderCopies } from './membrane.js';
import { renderReading } from './term-reading.js';
import { renderChoices } from './discoveries.js';
import { previousPrime, nextPrime, MAX_INTEGER } from './math.js';

const EDITION = '2026-12-06';
const STORE = 'prime.workspace.2';
const FORMAT = 'prime-workspace';
const EXAMPLES = {
  '83-at-100':'83 · a prime with zero weight',
  'first-term':'258721 · the first term that counts',
  'million-ticks':'999983 · the last prime below a million',
  '47-cell':'47 · a cell with four layers',
  'prime-power':'8 · a power of a prime'
};
const TITLES = {cells:'Cells',epsilon:'Epsilon',proof:'Proof'};
const VIEWS = {cells:renderCells,epsilon:renderEpsilon,proof:renderProof};
const $ = selector => document.querySelector(selector);
const work = $('#work'), dialog = $('#utility'), body = $('#dialog-body');
const limits = {bytes:420000,depth:8,entries:6000};
const panes = {field:'Pulse',copies:'Copies',lifts:'Theta lifts',inspect:'Inspect',tools:'Tools'};
const initial = () => ({pane:'field',view:'proof',detail:null,selected:'83',cutoff:'100',r:2,cell:{},epsilon:{},proof:{},theme:'system',frame:'ordinary'});
const validInteger = v => typeof v === 'string' && /^\d{1,25}$/.test(v) && BigInt(v) <= 10n**24n;
const viewName = v => v === 'cell' ? 'cells' : Object.hasOwn(VIEWS,v) ? v : null;
let state = initial(), timer, paletteOpener, canSave = true;
const parts = new Map();
let lastOperands = {}, exampleSequence = 0;
const validCutoff = v => validInteger(v) && BigInt(v)>0n;
const canonical = v => BigInt(v).toString();
const decimalPlaces = x => /^10{1,24}$/.test(String(x)) ? String(x).length-1 : null;
const powerOfTen = r => String(10n**BigInt(r));
const proofTabs = ['sum','counts','zeros','lifts','route','sources'];
function activeTool(s) {
  if (!s.detail) return '';
  if (s.detail!=='proof') return s.detail;
  return proofTabs.includes(s.proof.tab) ? s.proof.tab : 'sum';
}
let openingIssue = '';
const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;
function safeTree(v,depth=0,counter={n:0}) {
  if (++counter.n>limits.entries || depth>limits.depth) return false;
  if (v===null || typeof v==='boolean') return true;
  if (typeof v==='string') return v.length<4096 && !/[<>\u0000-\u0008\u000e-\u001f]/.test(v);
  if (typeof v==='number') return Number.isFinite(v);
  if (Array.isArray(v)) return v.every(i=>safeTree(i,depth+1,counter));
  return plain(v) && Object.entries(v).every(([k,i])=>/^[a-zA-Z0-9_-]{1,64}$/.test(k) && !['constructor','prototype','__proto__'].includes(k) && safeTree(i,depth+1,counter));
}
function readRecord(data) {
  if (!plain(data) || data.format!==FORMAT || ![1,2].includes(data.version)) throw Error('Unsupported workspace format or version.');
  if (data.edition!==EDITION) throw Error('This workspace needs a different proof edition.');
  const s=data.workspace;
  if (!plain(s) || !viewName(s.view) || !validInteger(s.selected) || !Number.isInteger(s.r) || s.r<1 || s.r>24 ||
    !['system','light','dark'].includes(s.theme) || !['ordinary','reduced','zen'].includes(s.frame) ||
    ![s.cell,s.epsilon,s.proof].every(v=>plain(v)&&safeTree(v))) throw Error('Invalid workspace settings or arithmetic inputs.');
  let cutoff,detail;
  if (data.version===2) {
    if (!validCutoff(s.cutoff) || !(s.detail===null || viewName(s.detail))) throw Error('Invalid endpoint or tool selection.');
    cutoff=canonical(s.cutoff);
    detail=s.detail && viewName(s.detail);
  } else {
    const oldY=s.view==='proof' ? s.proof.termY ?? s.proof.y : undefined;
    cutoff=Number.isSafeInteger(oldY) && oldY>0 ? String(oldY) : powerOfTen(s.r);
    detail=viewName(s.view);
  }
  const pane=Object.hasOwn(panes,s.pane) ? s.pane : detail==='proof' && s.proof.tab==='lifts' ? 'lifts' : detail ? 'tools' : 'field';
  return {pane,view:detail||viewName(s.view),detail,selected:canonical(s.selected),cutoff,r:decimalPlaces(cutoff)??s.r,theme:s.theme,frame:s.frame,cell:s.cell,epsilon:s.epsilon,proof:s.proof};
}
function record() { return {format:FORMAT,version:2,edition:EDITION,workspace:state}; }
function parseRecord(raw) {
  if (typeof raw!=='string'||raw.length>limits.bytes) throw Error('Workspace exceeds the supported size.');
  return readRecord(JSON.parse(raw));
}
function restoreAddress(restoreLocal) {
  let s = state;
  if (restoreLocal) {
    try { const local=localStorage.getItem(STORE) ?? localStorage.getItem('prime.workspace.1'); if(local) s=parseRecord(local); }
    catch { openingIssue='Saved workspace could not be restored.'; }
  }
  const u = new URL(location.href);
  if (u.hash.startsWith('#workspace=')) {
    try { s=parseRecord(decodeURIComponent(u.hash.slice(11))); }
    catch { openingIssue='This workspace link could not be restored.'; }
  }
  const params=u.searchParams;
  const explicitView=viewName(params.get('view'));
  if (explicitView) s={...s,pane:'tools',view:explicitView,detail:explicitView};
  if (params.has('tool')) {
    const tool=params.get('tool');
    const detail=proofTabs.includes(tool) ? 'proof' : viewName(tool);
    s={...s,pane:tool==='lifts'?'lifts':detail?'tools':'field',detail,view:detail||s.view,proof:proofTabs.includes(tool)?{...s.proof,tab:tool}:s.proof};
  } else if(!explicitView && !params.has('pane') && (params.has('x') || params.has('n'))) s={...s,pane:'field',detail:null};
  const pane=params.get('pane');
  if(Object.hasOwn(panes,pane)) s={...s,pane};
  if (validInteger(params.get('n'))) s={...s,selected:canonical(params.get('n'))};
  const r=Number(params.get('r'));
  if(Number.isInteger(r)&&r>0&&r<=24) s={...s,r,cutoff:powerOfTen(r)};
  if(validCutoff(params.get('x'))) {
    const cutoff=canonical(params.get('x'));
    s={...s,cutoff,r:decimalPlaces(cutoff)??s.r};
  }
  return {...s,proof:proofAtSelection(s)};
}
function persist() {
  try { localStorage.setItem(STORE,JSON.stringify(record())); canSave=true; }
  catch { canSave=false; }
  const label=canSave?'Saved on this device':'Device storage unavailable · export to save';
  if($('#workspace-status').textContent!==label) $('#workspace-status').textContent=label;
}
function notify(text) {
  clearTimeout(timer); $('#notice').textContent=String(text);
  timer=setTimeout(()=>{ $('#notice').textContent=''; },3700);
}
function download(name,content,type='text/plain') {
  const href=URL.createObjectURL(content instanceof Blob?content:new Blob([content],{type}));
  const a=document.createElement('a'); a.href=href; a.download=name; document.body.append(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(href),30000);
}
function address(replace) {
  const u=new URL(location.href);
  u.searchParams.delete('example');
  u.hash=''; u.searchParams.delete('view'); u.searchParams.delete('r');
  u.searchParams.set('n',state.selected); u.searchParams.set('x',state.cutoff);
  if (state.pane==='field') u.searchParams.delete('pane');
  else u.searchParams.set('pane',state.pane);
  if (state.pane==='tools' && state.detail) u.searchParams.set('tool',activeTool(state));
  else u.searchParams.delete('tool');
  history[replace?'replaceState':'pushState'](JSON.parse(JSON.stringify(record())),'',u);
}
const media = matchMedia('(prefers-color-scheme: dark)');
const narrow = matchMedia('(max-width:780px)');
function appearance() {
  document.documentElement.dataset.theme=state.theme==='system'?(media.matches?'dark':'light'):state.theme;
  document.body.dataset.frame=state.frame;
  $('#reveal').hidden=state.frame!=='zen';
}
function part(id, key, fn) {
  const old=parts.get(id);
  if (old?.key===key) return;
  old?.cleanup?.();
  const host=$('#'+id);
  host.replaceChildren();
  const cleanup=fn?.(host,ctx);
  parts.set(id,{key,cleanup});
}
function proofAtSelection(s) {
  const p={...s.proof};
  if(BigInt(s.cutoff)<=1000000n) p.y=Number(s.cutoff);
  if(BigInt(s.cutoff)<=100000000000000n) p.termY=Number(s.cutoff);
  if(BigInt(s.selected)<=100000000000000n) p.termK=Number(s.selected);
  return p;
}
function render(force=false) {
  if(force) {
    for(const {cleanup} of parts.values()) cleanup?.();
    parts.clear();
    lastOperands={};
  }
  appearance();
  document.title='Prime · '+state.selected+' of '+state.cutoff;
  const values={ 'selected-number':state.selected,endpoint:state.cutoff };
  for(const [id,value] of Object.entries(values)) {
    if(lastOperands[id]!==value) $('#'+id).value=value;
  }
  lastOperands=values;
  const spec=[state.selected,state.cutoff,state.r];
  const appearanceKey=[state.theme,document.documentElement.dataset.theme,state.frame];
  for (const pane of Object.keys(panes)) {
    const active=pane===state.pane;
    $('#pane-'+pane).hidden=!active;
    const button=$('.dock [data-pane="'+pane+'"]');
    if(active) button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  }
  const sceneKey=JSON.stringify([...spec,...appearanceKey,state.cell.palette,state.cell.colors,state.cell.background,state.cell.membrane]);
  const termKey=JSON.stringify([...spec,state.proof.d,state.proof.model]);
  function mount(pane,id,key,draw,enabled=true) {
    const active=enabled && state.pane===pane;
    part(id,active?key:null,active?draw:null);
  }
  mount('field','membrane',sceneKey,renderMembrane);
  mount('field','reading',termKey,(host,c)=>renderReading(host,c,'verdict'));
  const showRelated=state.pane==='field' && !narrow.matches;
  part('field-choices',showRelated?termKey:null,showRelated?renderChoices:null);
  mount('copies','copies',sceneKey,renderCopies);
  mount('lifts','lifts',JSON.stringify([state.proof,...appearanceKey]),renderLifts);
  const inspector=state.proof.inspector==='nearby'?'nearby':'term';
  const showingTerm=!narrow.matches || inspector==='term';
  const showingNearby=!narrow.matches || inspector==='nearby';
  $('#evidence').hidden=!showingTerm;
  $('#choices').hidden=!showingNearby;
  for(const b of $('.inspect-switch').children) b.setAttribute('aria-pressed',String(b.dataset.inspector===inspector));
  mount('inspect','evidence',termKey,(host,c)=>renderReading(host,c,'evidence'),showingTerm);
  mount('inspect','choices',termKey,renderChoices,showingNearby);
  const tool=activeTool(state);
  $('#detail-tool').value=tool;
  $('#tool-list').hidden=Boolean(tool);
  const decimalMismatch=state.detail==='epsilon' && decimalPlaces(state.cutoff)===null;
  const sumLimit=state.detail==='proof' && ['counts','sum'].includes(tool) && BigInt(state.cutoff)>1000000n;
  const note=$('#detail-note');
  note.replaceChildren();
  note.hidden=!(decimalMismatch||sumLimit);
  if(decimalMismatch) {
    note.append(textElement('p','This comparison uses powers of ten. Your investigation currently ends at '+state.cutoff+'.'));
    note.append(commandButton('Use a grid of '+powerOfTen(state.r)+' ticks',()=>update({cutoff:powerOfTen(state.r)})));
  } else if(sumLimit) {
    note.append(textElement('p','The complete sum runs through 1,000,000. The calculator below uses a smaller cutoff. The number above is inspected at '+state.cutoff+'.'));
  }
  const detail=state.detail;
  const featureState=detail==='cells'?state.cell:detail==='epsilon'?state.epsilon:state.proof;
  const key=state.pane==='tools' && detail && !decimalMismatch ? JSON.stringify([detail,...spec,...appearanceKey,featureState]) : '';
  part('detail-host',key,key?VIEWS[detail]:null);
  persist();
}
function update(patch,mode='replace') {
  ++exampleSequence;
  const old=state;
  const next={...old,...patch};
  if (patch.view && !Object.hasOwn(patch,'detail')) next.detail=viewName(patch.view);
  if (patch.view && !patch.pane) next.pane=next.detail==='proof' && next.proof.tab==='lifts'?'lifts':'tools';
  if(next.detail) next.view=viewName(next.detail)||old.view;
  if (Object.hasOwn(patch,'r') && !Object.hasOwn(patch,'cutoff')) next.cutoff=powerOfTen(next.r);
  if(!validCutoff(next.cutoff)||!validInteger(next.selected)) return notify('Choose whole numbers up to 10²⁴ and an endpoint of at least 1.');
  next.cutoff=canonical(next.cutoff); next.selected=canonical(next.selected);
  next.r=decimalPlaces(next.cutoff)??next.r;
  if(old.cutoff!==next.cutoff && next.epsilon===old.epsilon)
    next.epsilon={...next.epsilon,path:[],window:'origin',computedR:null,radixPlaces:next.r};
  if(old.cutoff!==next.cutoff || old.selected!==next.selected) {
    next.proof={...proofAtSelection(next),page:0};
  }
  const pushed=mode==='push' || next.pane!==old.pane || (next.pane==='tools' && activeTool(next)!==activeTool(old));
  if(pushed) address(true);
  state=next;
  address(!pushed);
  render(Object.hasOwn(patch,'cell') && Object.hasOwn(patch,'epsilon') && Object.hasOwn(patch,'proof'));
  if(old.selected!==state.selected || old.cutoff!==state.cutoff || old.proof.model!==state.proof.model) {
    $('#live-selection').textContent='Tick '+state.selected+' at endpoint '+state.cutoff+'. '+($('#reading h2')?.textContent||'');
  }
}
function focusArea(id) {
  const area=id==='reading' ? $('#reading .reading-verdict') || $('#reading') :
    id==='further' ? $('#pane-'+state.pane) : $('#'+id);
  if(!area) return;
  if(!area.hasAttribute('tabindex')) area.tabIndex=-1;
  area.focus({preventScroll:true});
}
function openPane(pane,focus=true) {
  if(!Object.hasOwn(panes,pane)) return;
  if(state.pane!==pane) update({pane},'push');
  if(focus) focusArea('pane-'+pane);
}
function openTool(view,options={}) {
  if(!viewName(view)) return;
  const key=view==='cells'?'cell':view;
  let settings={...state[key],...options};
  if(view==='proof') {
    if(BigInt(state.cutoff)<=1000000n) settings.y=Number(state.cutoff);
    if(BigInt(state.cutoff)<=100000000000000n) settings.termY=Number(state.cutoff);
    if(BigInt(state.selected)<=100000000000000n) settings.termK=Number(state.selected);
  }
  if(view==='proof' && settings.tab==='lifts') return openPane('lifts');
  update({pane:'tools',detail:view,view,[key]:settings},'push');
  $('.tool-content').scrollTop=0;
  focusArea('further');
}
function select(value,view) {
  const selected=String(value);
  if(!validInteger(selected)) return notify('Choose a whole number from 0 through 10²⁴.');
  if(view && (view!==state.detail || state.pane!=='tools')) {
    update({selected,detail:viewName(view),view:viewName(view)||state.view},'push');
    if(viewName(view)) focusArea('further');
  } else {
    update({selected});
  }
}
const ctx={get state(){return state;},update,select,openTool,openPane,focusVerdict:()=>{openPane('field',false);focusArea('reading');},save:persist,download,notify};
function textElement(tag,text){const e=document.createElement(tag);e.textContent=text;return e;}
function commandButton(label,callback){
  const b=textElement('button',label); b.type='button';
  b.addEventListener('click',callback);return b;
}
function closeDialog() {dialog.close();}
function openDialog(title) {
  if(!dialog.open){paletteOpener=document.activeElement;dialog.showModal();}
  $('#utility-title').textContent=title;body.replaceChildren();dialog.scrollTop=0;
}
function share() {
  const u=new URL(location.href);u.search='';u.hash='workspace='+encodeURIComponent(JSON.stringify(record()));
  const show=()=>{openDialog('Workspace link');const input=document.createElement('textarea');input.value=u.href;input.rows=5;input.style.width='100%';input.setAttribute('aria-label','Workspace link');body.append(input);input.focus();input.select();};
  if (!navigator.clipboard?.writeText) return show();
  navigator.clipboard.writeText(u.href).then(()=>notify('Workspace link copied.'),show);
}
function fileExport(){download('prime-workspace.json',JSON.stringify(record(),null,2),'application/json');}
function heading(s){body.append(textElement('h3',s));}
function actions(list){const box=document.createElement('div');box.className='utility-actions';for(const [name,fn] of list)box.append(commandButton(name,fn));body.append(box);}
function menu(){
  openDialog('Workspace');
  body.append(textElement('p',$('#workspace-status').textContent));
  heading('Save and share');
  actions([['Export workspace',fileExport],['Import workspace',()=>$('#file-import').click()],['Copy workspace link',share],['Download app',()=>{const a=document.createElement('a');a.href=new URL('./prime.zip',import.meta.url);a.download='prime.zip';a.click();}]]);
  heading('Appearance');
  const theme=document.createElement('select'); theme.setAttribute('aria-label','Theme');
  for(const value of ['system','light','dark']) {const opt=textElement('option',value==='system'?'Device theme':value[0].toUpperCase()+value.slice(1));opt.value=value;theme.append(opt);}
  theme.value=state.theme; theme.onchange=()=>{update({theme:theme.value});};
  const frame=document.createElement('select');frame.setAttribute('aria-label','Workspace framing');
  for(const [value,label] of [['ordinary','Full controls'],['reduced','Reduced controls'],['zen','Zen · hide workspace controls']]){const opt=textElement('option',label);opt.value=value;frame.append(opt);}
  frame.value=state.frame; frame.onchange=()=>{const v=frame.value;closeDialog();update({frame:v});if(v==='zen')notify('Use Show workspace controls or press C to restore.');};
  const controls=document.createElement('div');controls.className='utility-actions';controls.append(theme,frame);body.append(controls);
  heading('Worked examples');
  actions(exampleCommands().map(c=>[c.label,()=>{closeDialog();c.run();}]));
  heading('Step through the investigation');
  actions(stepCommands().map(c=>[c.label,()=>{closeDialog();c.run();}]));
  heading('Reference');
  actions([['Commands',commands],['Help and sources',help]]);
}
function help(){
  openDialog('Help and sources');
  body.append(textElement('p','Choose a tick and endpoint, then press Apply. Pulse locates the tick on the membrane. Copies compares one fraction of the cell with one grid step. Theta lifts counts prime factors through successive lifts. Inspect shows what the selected tick contributes to the proof. Tools opens the full calculators and proof sources.'));
  heading('Terms in the drawing and proof');
  const definitions=document.createElement('dl');definitions.className='guide-definitions';
  const terms=[
    ['Prime cell','For an odd prime, divide its units into two equal groups around one central unit. Each group is a lobe. The central unit is the nucleus.'],
    ['Tick and prime pulse','A tick is a numbered mark on the ruler. A prime pulse occurs at a tick with a prime number.'],
    ['Grid step (epsilon)','The distance between adjacent ticks is 1 divided by the endpoint. When an odd prime cell is drawn on this ruler, its central unit spans one grid step.'],
    ['Prime power','A number made by multiplying copies of a single prime. For example, 8 is 2 × 2 × 2. The counting weight at 8 is the natural logarithm of 2.'],
    ['Quadratic character','A test of the remainder after division by the chosen prime. A nonzero square remainder gives +1, a nonsquare gives −1, and a multiple of that prime gives 0.'],
    ['Zeta zero','A complex number at which the Riemann zeta function equals zero. The Riemann hypothesis locates every zero inside the critical strip on the line with real part ½.']
  ];
  for(const [term,meaning] of terms) definitions.append(textElement('dt',term),textElement('dd',meaning));
  body.append(definitions);
  heading('Keyboard');body.append(textElement('p','Use Tab to reach controls. Open Commands with ⌘K or Ctrl+K. Use the arrow keys to browse results and Enter to run one. Escape closes a dialog. Press C to change framing and ? for help.'));
  heading('Data and saving');body.append(textElement('p','The calculators run in your browser. Workspace export stores exact integers as decimal strings. The downloadable app includes the source and local serving instructions. External papers and verification logs require an internet connection.'));
  heading('Source edition · 6 December 2026');
  const links=[
    ['Original Prime Cells','https://desmond.network/primecells/'],['Original Epsilon','https://desmond.network/epsilon/'],
    ['Alpöge’s remarks','https://alpo.ge/remark.pdf'],['Shortened proof outline','https://math.uwaterloo.ca/~mrubinst/alpoge_claude_grh/rh-outline.pdf'],
    ['Verification of the original proof','https://math.mit.edu/~drew/grh/'],['Verification of the shortened proof','https://math.mit.edu/~drew/shortgrh/'],
    ['Decimal endpoint sequence','https://oeis.org/A033874'],['Deterministic primality range','https://arxiv.org/abs/1509.00864']];
  const ul=document.createElement('ul');for(const [label,href] of links){const a=textElement('a',label);a.href=href;a.target='_blank';a.rel='noopener';const li=document.createElement('li');li.append(a);ul.append(li);}body.append(ul);
}
async function readExample(id) {
  if (!Object.hasOwn(EXAMPLES,id)) throw Error('Unknown worked example.');
  const res=await fetch(new URL('./examples/'+id+'.json',import.meta.url));
  if(!res.ok) throw Error('Example could not be loaded.');
  const example=parseRecord(await res.text());
  return {...example,pane:'field',proof:proofAtSelection(example),detail:null,theme:state.theme};
}
function exampleCommands(){
  return Object.entries(EXAMPLES).map(([id,label])=>({
    label,scope:'Example',run:async()=>{
      await loadExample(id);
    }
  }));
}
function stepCommands() {
  return Array.from($('#operands').querySelectorAll('[data-step]'),button=>({
    label:button.getAttribute('aria-label'),scope:'Inputs',run:()=>button.click()
  }));
}
function allCommands(){
  const cmds=Array.from($('#detail-tool').options).slice(1).map(o=>({
    label:o.textContent,scope:'Tools',run:()=>openTool(proofTabs.includes(o.value)?'proof':o.value,proofTabs.includes(o.value)?{tab:o.value}:{})
  }));
  cmds.push(...Object.entries(panes).map(([id,label])=>({label,scope:'Work surface',run:()=>openPane(id)})),...stepCommands(),...exampleCommands(),{label:'Workspace options',scope:'Workspace',run:menu},{label:'Help and sources',scope:'Workspace',run:help},{label:'Export workspace',scope:'Workspace',run:fileExport},{label:'Import workspace',scope:'Workspace',run:()=>$('#file-import').click()},{label:'Copy workspace link',scope:'Workspace',run:share},{label:'Show full controls',scope:'Workspace',run:()=>update({frame:'ordinary'})});
  const seen=new Set(cmds.map(c=>c.label));
  for(const button of work.querySelectorAll('button:not(:disabled)')){
    const label=(button.getAttribute('aria-label')||button.textContent.trim()||button.title).trim();
    if(!label||seen.has(label)||button.closest('[hidden]'))continue;
    seen.add(label);
    cmds.push({label,scope:button.closest('#detail-host') ? TITLES[state.view] : 'Investigation',run:()=>{for(let d=button.parentElement?.closest('details');d;d=d.parentElement?.closest('details'))d.open=true;button.click();}});
  }
  return cmds;
}
function commands(){
  const items=allCommands();openDialog('Commands');
  const field=document.createElement('input');field.type='search';field.placeholder='Find a command or enter an integer';field.className='cmd-search';field.setAttribute('aria-label','Find a command or enter an integer');
  const list=document.createElement('div');list.className='cmd-list';body.append(field,list);
  function filter(){
    list.replaceChildren();const query=field.value.trim().toLowerCase();
    const filtered=items.filter(c=>(c.label+' '+c.scope).toLowerCase().includes(query));
    if(validInteger(query))filtered.unshift({label:'Inspect integer '+query,scope:'Investigation',run:()=>{select(query);focusArea('work');}});
    for(const c of filtered.slice(0,80)){const b=commandButton(c.label,()=>{closeDialog();c.run();});b.append(textElement('small',c.scope));list.append(b);}
    if(!filtered.length)list.append(textElement('p','No matching commands.'));
  }
  field.oninput=filter;field.onkeydown=e=>{if(e.isComposing)return;if(e.key==='ArrowDown'){e.preventDefault();list.querySelector('button')?.focus();}else if(e.key==='Enter'){e.preventDefault();list.querySelector('button')?.click();}};
  list.onkeydown=e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const b=e.target;if(e.key==='ArrowDown')(b.nextElementSibling||list.firstElementChild)?.focus();else(b.previousElementSibling||field).focus();}};
  filter();field.focus();
}
$('#commands').onclick=commands;$('#workspace-menu').onclick=menu;$('#dismiss').onclick=closeDialog;
$('#inspect-term').onclick=()=>{update({pane:'inspect',proof:{...state.proof,inspector:'term'}},'push');focusArea('pane-inspect');};
$('.inspect-switch').onclick=e=>{
  const inspector=e.target.closest('[data-inspector]')?.dataset.inspector;
  if(!inspector) return;
  update({proof:{...state.proof,inspector}});
  $('.inspect-layout').scrollTop=0;
};
$('.brand').onclick=e=>{e.preventDefault();openPane('field');};
$('.dock').onclick=e=>{const b=e.target.closest('[data-pane]');if(b)openPane(b.dataset.pane,false);};
$('#reveal').onclick=()=>update({frame:'ordinary'});
dialog.addEventListener('close',()=>{if(!dialog.open&&document.activeElement===document.body&&paletteOpener?.isConnected)paletteOpener.focus({preventScroll:true});});
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog();}});
async function loadExample(id) {
  const sequence=++exampleSequence;
  try {
    const next=await readExample(id);
    if(sequence===exampleSequence){update(next,'push');focusArea('work');}
  } catch(error) { if(sequence===exampleSequence) notify(error.message); }
}
$('#examples').onclick=()=>{
  openDialog('Worked examples');
  const list=document.createElement('div');
  list.className='example-list';
  for(const [id,label] of Object.entries(EXAMPLES)) list.append(commandButton(label,()=>{closeDialog();loadExample(id);}));
  body.append(list);
  list.firstElementChild?.focus();
};
function chooseTool(tool) {
  if(!tool) return update({detail:null,pane:'tools'},'push');
  if(proofTabs.includes(tool)) openTool('proof',{tab:tool});
  else openTool(tool);
}
$('#detail-tool').onchange=e=>chooseTool(e.target.value);
for(const option of Array.from($('#detail-tool').options).slice(1))
  $('#tool-list').append(commandButton(option.textContent,()=>chooseTool(option.value)));
function enteredOperands() {
  const number=$('#selected-number'),endpoint=$('#endpoint');
  const k=number.value.trim(), x=endpoint.value.trim();
  number.setCustomValidity(validInteger(k)?'':'Enter a whole number from 0 through 10²⁴.');
  endpoint.setCustomValidity(validCutoff(x)?'':'Enter a whole number from 1 through 10²⁴.');
  if(!$('#operands').reportValidity()) return null;
  return {selected:canonical(k),cutoff:canonical(x)};
}
function applyOperands(values) {
  update(values,'push');
  $('#selected-number').value=state.selected;
  $('#endpoint').value=state.cutoff;
}
$('#operands').oninput=e=>{e.target.setCustomValidity('');};
$('#operands').onsubmit=e=>{
  e.preventDefault();const values=enteredOperands();
  if(!values) return;
  applyOperands(values);
  if(matchMedia('(pointer:coarse)').matches && document.activeElement?.matches('#operands input'))
    focusArea('pane-'+state.pane);
};
$('#operands').onclick=e=>{
  const op=e.target.closest('[data-step]')?.dataset.step;
  if(!op)return;
  const values=enteredOperands();if(!values)return;
  if(op==='previous' || op==='next') {
    const n=(op==='previous'?previousPrime:nextPrime)(BigInt(values.selected));
    if(n===null)return notify('There is no '+op+' prime in the supported range.');
    values.selected=String(n);
  } else {
    const x=BigInt(values.cutoff)+(op==='higher'?1n:-1n);
    if(x<1n||x>MAX_INTEGER)return notify('The endpoint must be between 1 and 10²⁴.');
    values.cutoff=String(x);
  }
  applyOperands(values);
};
$('#file-import').addEventListener('change',async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  const before=state;
  try {
    if(file.size>limits.bytes)throw Error('Workspace exceeds the supported size.');
    const restored=parseRecord(await file.text());address(true);if(dialog.open)closeDialog();
    state={...restored,proof:proofAtSelection(restored)};render(true);address(false);notify('Workspace imported.');
  } catch(error){if(state!==before){state=before;render();}notify('Import failed. '+error.message);}
});
window.addEventListener('popstate',e=>{
  try { state=e.state ? readRecord(e.state) : restoreAddress(false); }
  catch { state=restoreAddress(false); }
  render(true);
});
window.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.isComposing)return;
  if(document.querySelector('dialog[open]:not(#utility)'))return;
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();dialog.open?closeDialog():commands();return;}
  if(dialog.open||e.metaKey||e.ctrlKey||e.altKey||e.target.closest?.('input,textarea,select,[contenteditable=true]'))return;
  if(e.key==='?'){e.preventDefault();help();}
  else if(e.key.toLowerCase()==='c'){e.preventDefault();update({frame:state.frame==='ordinary'?'zen':'ordinary'});}
});
media.addEventListener('change',()=>{if(state.theme==='system')render();});
narrow.addEventListener('change',()=>render());
$('#cmd-key').textContent=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘ K':'Ctrl K';
state=restoreAddress(true);
const entry=new URL(location.href);
if(entry.searchParams.has('example') && !entry.hash.startsWith('#workspace=')) {
  try { state=await readExample(entry.searchParams.get('example')); const pane=entry.searchParams.get('pane'); if(Object.hasOwn(panes,pane))state.pane=pane; }
  catch(error) { openingIssue=error.message; }
}
render();
if(entry.searchParams.has('example') || entry.hash.startsWith('#workspace=')) address(true);
if(openingIssue) notify(openingIssue);
