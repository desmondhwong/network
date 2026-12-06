import { renderCells } from './cells.js';
import { renderEpsilon } from './epsilon.js';
import { renderProof } from './proof.js';

const EDITION = '2026-12-06';
const STORE = 'prime.workspace.1';
const FORMAT = 'prime-workspace';
const EXAMPLES = {
  '47-cell':'Trace the 47-cell',
  '83-at-100':'Inspect 83 at 100 ticks',
  'million-ticks':'Compare the last prime and the four proof terms'
};
const TITLES = {cells:'Cells',epsilon:'Epsilon',proof:'Proof'};
const VIEWS = {cells:renderCells,epsilon:renderEpsilon,proof:renderProof};
const $ = selector => document.querySelector(selector);
const work = $('#work'), dialog = $('#utility'), body = $('#dialog-body');
const limits = {bytes:420000,depth:8,entries:6000};
const initial = () => ({view:'cells',selected:'47',r:6,cell:{},epsilon:{},proof:{},theme:'system',frame:'ordinary'});
const validInteger = v => typeof v === 'string' && /^\d{1,25}$/.test(v) && BigInt(v) <= 10n**24n;
const viewName = v => v === 'cell' ? 'cells' : Object.hasOwn(VIEWS,v) ? v : null;
let state = initial(), cleanup, timer, paletteOpener, canSave = true;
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
  if (!plain(data) || data.format!==FORMAT || data.version!==1) throw Error('Unsupported workspace format or version.');
  if (data.edition!==EDITION) throw Error('This workspace needs a different proof edition.');
  const s=data.workspace;
  if (!plain(s) || !viewName(s.view) || !validInteger(s.selected) || !Number.isInteger(s.r) || s.r<1 || s.r>24 ||
    !['system','light','dark'].includes(s.theme) || !['ordinary','reduced','zen'].includes(s.frame) ||
    ![s.cell,s.epsilon,s.proof].every(v=>plain(v)&&safeTree(v))) throw Error('Invalid workspace settings or arithmetic inputs.');
  return {view:viewName(s.view),selected:BigInt(s.selected).toString(),r:s.r,theme:s.theme,frame:s.frame,cell:s.cell,epsilon:s.epsilon,proof:s.proof};
}
function record() { return {format:FORMAT,version:1,edition:EDITION,workspace:state}; }
function parseRecord(raw) {
  if (typeof raw!=='string'||raw.length>limits.bytes) throw Error('Workspace exceeds the supported size.');
  return readRecord(JSON.parse(raw));
}
function restoreAddress(restoreLocal) {
  let s = state;
  if (restoreLocal) {
    try { const local=localStorage.getItem(STORE); if(local) s=parseRecord(local); }
    catch { openingIssue='Saved workspace could not be restored.'; }
  }
  const u = new URL(location.href);
  if (u.hash.startsWith('#workspace=')) {
    try { s=parseRecord(decodeURIComponent(u.hash.slice(11))); }
    catch { openingIssue='This workspace link could not be restored.'; }
  }
  if (viewName(u.searchParams.get('view'))) s={...s,view:viewName(u.searchParams.get('view'))};
  if (validInteger(u.searchParams.get('n'))) s={...s,selected:BigInt(u.searchParams.get('n')).toString()};
  const r=Number(u.searchParams.get('r'));
  if(Number.isInteger(r)&&r>0&&r<=24) s={...s,r};
  return s;
}
function persist() {
  try { localStorage.setItem(STORE,JSON.stringify(record())); canSave=true; }
  catch { canSave=false; }
  $('#workspace-status').textContent=canSave?'Saved on this device':'Device storage unavailable · export to save';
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
  u.hash=''; u.searchParams.set('view',state.view); u.searchParams.set('n',state.selected); u.searchParams.set('r',state.r);
  history[replace?'replaceState':'pushState'](JSON.parse(JSON.stringify(record())),'',u);
}
const media = matchMedia('(prefers-color-scheme: dark)');
function appearance() {
  document.documentElement.dataset.theme=state.theme==='system'?(media.matches?'dark':'light'):state.theme;
  document.body.dataset.frame=state.frame;
  $('#reveal').hidden=state.frame!=='zen';
}
function render() {
  cleanup?.(); cleanup=null;
  appearance();
  document.title=TITLES[state.view]+' · Prime';
  for (const a of document.querySelectorAll('[data-view]')) {
    if (a.dataset.view===state.view) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current');
  }
  work.replaceChildren();
  cleanup=VIEWS[state.view](work,ctx);
  persist();
}
function update(patch, historyMode) {
  const old=state.view;
  if (patch.view) patch={...patch,view:viewName(patch.view)||old};
  if ((patch.view && patch.view!==old) || historyMode==='push') address(true);
  state={...state,...patch};
  const navigates=old!==state.view;
  address(historyMode==='replace'||(!navigates && historyMode!=='push'));
  render();
  if(navigates){window.scrollTo(0,0);work.focus({preventScroll:true});}
}
function select(value,view) {
  const text=String(value);
  if(!validInteger(text)) return notify('Integer is outside the supported range of 0 to 10²⁴.');
  update({selected:BigInt(text).toString(),view:viewName(view)||state.view});
}
const ctx={get state(){return state;},update,select,save:persist,download,notify};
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
  heading('Reference');
  actions([['Help and sources',help]]);
}
function help(){
  openDialog('Help and sources');
  body.append(textElement('p','Explore an integer in Cells, follow its decimal address in Epsilon, or inspect its term in Proof. Each instrument has its own controls and inspectors.'));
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
  return {...example,theme:state.theme};
}
function exampleCommands(){
  return Object.entries(EXAMPLES).map(([id,label])=>({
    label,scope:'Example',run:async()=>{
      try { update(await readExample(id),'push'); }
      catch(error) { notify(error.message); }
    }
  }));
}
function allCommands(){
  const cmds=Object.keys(VIEWS).map(v=>({label:'Open '+TITLES[v],scope:'View',run:()=>update({view:v})}));
  cmds.push(...exampleCommands(),{label:'Workspace options',scope:'Workspace',run:menu},{label:'Help and sources',scope:'Workspace',run:help},{label:'Export workspace',scope:'Workspace',run:fileExport},{label:'Import workspace',scope:'Workspace',run:()=>$('#file-import').click()},{label:'Copy workspace link',scope:'Workspace',run:share},{label:'Show full controls',scope:'Workspace',run:()=>update({frame:'ordinary'})});
  const seen=new Set();
  for(const button of work.querySelectorAll('button:not(:disabled)')){
    const label=(button.getAttribute('aria-label')||button.textContent.trim()||button.title).trim();
    if(!label||seen.has(label)||(!button.getClientRects().length&&!button.closest('details')&&state.frame==='ordinary'))continue;
    seen.add(label);
    cmds.push({label,scope:TITLES[state.view],run:()=>{for(let d=button.parentElement?.closest('details');d;d=d.parentElement?.closest('details'))d.open=true;button.click();}});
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
    if(validInteger(query))filtered.unshift({label:'Inspect integer '+query,scope:'Cells',run:()=>select(query,'cells')});
    for(const c of filtered.slice(0,80)){const b=commandButton(c.label,()=>{closeDialog();c.run();});b.append(textElement('small',c.scope));list.append(b);}
    if(!filtered.length)list.append(textElement('p','No matching commands.'));
  }
  field.oninput=filter;field.onkeydown=e=>{if(e.isComposing)return;if(e.key==='ArrowDown'){e.preventDefault();list.querySelector('button')?.focus();}else if(e.key==='Enter'){e.preventDefault();list.querySelector('button')?.click();}};
  list.onkeydown=e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const b=e.target;if(e.key==='ArrowDown')(b.nextElementSibling||list.firstElementChild)?.focus();else(b.previousElementSibling||field).focus();}};
  filter();field.focus();
}
$('#commands').onclick=commands;$('#workspace-menu').onclick=menu;$('#help').onclick=help;$('#dismiss').onclick=closeDialog;
$('#reveal').onclick=()=>update({frame:'ordinary'});
dialog.addEventListener('close',()=>{if(!dialog.open&&paletteOpener?.isConnected)paletteOpener.focus({preventScroll:true});});
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog();}});
$('.mast').addEventListener('click',e=>{const a=e.target.closest('a');if(!a||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();update({view:a.dataset.view||'cells'});});
$('#file-import').addEventListener('change',async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  const before=state;
  try {
    if(file.size>limits.bytes)throw Error('Workspace exceeds the supported size.');
    const restored=parseRecord(await file.text());address(true);if(dialog.open)closeDialog();
    state=restored;render();address(false);notify('Workspace imported.');
  } catch(error){if(state!==before){state=before;render();}notify('Import failed. '+error.message);}
});
window.addEventListener('popstate',e=>{
  try { state=e.state ? readRecord(e.state) : restoreAddress(false); }
  catch { state=restoreAddress(false); }
  render();
});
window.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.isComposing)return;
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();dialog.open?closeDialog():commands();return;}
  if(dialog.open||e.metaKey||e.ctrlKey||e.altKey||e.target.closest?.('input,textarea,select,[contenteditable=true]'))return;
  if(e.key==='?'){e.preventDefault();help();}
  else if(e.key.toLowerCase()==='c'){e.preventDefault();update({frame:state.frame==='ordinary'?'zen':'ordinary'});}
});
media.addEventListener('change',()=>{if(state.theme==='system')render();});
$('#cmd-key').textContent=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘ K':'Ctrl K';
state=restoreAddress(true);
const entry=new URL(location.href);
if(entry.searchParams.has('example') && !entry.hash.startsWith('#workspace=')) {
  try { state=await readExample(entry.searchParams.get('example')); }
  catch(error) { openingIssue=error.message; }
}
render();
if(entry.searchParams.has('example') || entry.hash.startsWith('#workspace=')) address(true);
if(openingIssue) notify(openingIssue);
