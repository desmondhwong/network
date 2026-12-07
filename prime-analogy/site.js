const host = document.querySelector('#experiment');
const chooser = document.querySelector('#chooser');
const notebook = document.querySelector('#notebook');
const choose = document.querySelector('#choose');
const showNotes = document.querySelector('#show-notes');
const chapter = chooser.querySelector('select');

function showChapter() {
  for (const section of chooser.querySelectorAll('.chapter')) {
    section.hidden = section.dataset.group !== chapter.value;
  }
}
chapter.addEventListener('change', showChapter);
choose.addEventListener('click', () => {
  showChapter();
  chooser.showModal();
});
// Page long notes in a short window. Keep the original controls and their state.
const pager = notebook.querySelector('#note-pages');
let notePages = [], notePage = 0;
function displayNotePage() {
  for (const [index, blocks] of notePages.entries()) {
    for (const block of blocks) block.classList.toggle('other-page', index !== notePage);
  }
  pager.querySelector('span').textContent = 'Part ' + (notePage+1) + ' of ' + notePages.length;
  pager.querySelector('[data-earlier]').disabled = notePage === 0;
  pager.querySelector('[data-more]').disabled = notePage === notePages.length-1;
}
function fitNotes() {
  if (!notebook.open) return;
  const notes = notebook.querySelector('.notes');
  notes.querySelectorAll('.other-page').forEach(block => block.classList.remove('other-page'));
  pager.hidden = true;
  notePages = [];
  if (notebook.scrollHeight <= notebook.clientHeight + 1) { notePage = 0; return; }
  pager.hidden = false;
  const blocks = Array.from(notes.children).flatMap(el => {
    if (el.hidden || el.tagName === 'SUMMARY' || el.querySelector('[data-topic]')) return [];
    return el.tagName === 'SECTION' ? Array.from(el.children) : [el];
  });
  for (const el of blocks) el.classList.add('other-page');
  let group = [];
  for (const el of blocks) {
    el.classList.remove('other-page');
    if (group.length && notebook.scrollHeight > notebook.clientHeight + 1) {
      notePages.push(group);
      for (const previous of group) previous.classList.add('other-page');
      group = [];
    }
    group.push(el);
  }
  if (group.length) notePages.push(group);
  notePage = Math.min(notePage, notePages.length-1);
  displayNotePage();
}
pager.querySelector('[data-earlier]').onclick = () => { notePage--; displayNotePage(); };
pager.querySelector('[data-more]').onclick = () => { notePage++; displayNotePage(); };
showNotes.addEventListener('click', () => {
  notePage = 0;
  notebook.showModal();
  fitNotes();
});
notebook.addEventListener('change', event => {
  if (event.target.matches('[data-topic]')) notePage = 0;
  fitNotes();
});
notebook.addEventListener('input', () => requestAnimationFrame(fitNotes));
notebook.addEventListener('click', event => {
  if (event.target.closest('.notes button')) requestAnimationFrame(fitNotes);
});
window.addEventListener('resize', () => requestAnimationFrame(fitNotes));
for (const dialog of [chooser, notebook]) {
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
}
function go(direction) {
  document.getElementById(direction)?.click();
}
document.addEventListener('keydown', event => {
  if (chooser.open || notebook.open || event.defaultPrevented || event.repeat ||
      event.metaKey || event.ctrlKey || event.altKey || event.shiftKey ||
      event.target.closest('input, select, textarea, [contenteditable=true], [role=slider]')) return;
  const direction = {ArrowLeft:'previous', PageUp:'previous', ArrowRight:'next', PageDown:'next'}[event.key];
  if (direction) {
    event.preventDefault();
    go(direction);
  }
});
let start;
host.addEventListener('touchstart', event => {
  start = undefined;
  if (event.touches.length !== 1 || !event.target.closest('.figure') ||
      event.target.closest('button, a, input, [role=button], [tabindex]')?.closest('.figure')) return;
  start = [event.touches[0].clientX, event.touches[0].clientY];
}, {passive:true});
host.addEventListener('touchcancel', () => { start = undefined; });
host.addEventListener('touchend', event => {
  if (!start || event.touches.length) return;
  const dx = event.changedTouches[0].clientX - start[0];
  const dy = event.changedTouches[0].clientY - start[1];
  start = undefined;
  if (Math.abs(dx) > 65 && Math.abs(dy) < Math.abs(dx) * 0.45) go(dx < 0 ? 'next' : 'previous');
}, {passive:true});

try {
  const module = await import('./' + host.dataset.module + '.js');
  module[host.dataset.function](host);
  const notes = host.querySelector('.notes');
  if (notes) {
    // Keep live notes inside the renderer's host so its controls can still update them.
    host.append(notebook);
    notebook.querySelector('.note-body').append(notes);
    notes.open = true;
    showNotes.disabled = false;
  }
} catch (error) {
  console.error(error);
  const notice = document.createElement('p');
  notice.setAttribute('role', 'alert');
  notice.textContent = 'The drawing could not load. Reload the slide to try again.';
  host.replaceChildren(notice);
}
