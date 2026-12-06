const menu = document.querySelector('.mobile-menu');
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.open) {
    menu.open = false;
    menu.querySelector('summary').focus();
  }
});
document.addEventListener('pointerdown', event => {
  if (menu.open && !menu.contains(event.target)) menu.open = false;
});
window.addEventListener('pageshow', () => { menu.open = false; });

const target = document.querySelector('#experiment');
try {
  const lesson = await import('./' + target.dataset.module + '.js');
  lesson[target.dataset.function](target);
} catch (error) {
  console.error(error);
  const notice = document.createElement('p');
  notice.setAttribute('role', 'alert');
  notice.textContent = 'The drawing could not load. Reload this page to try again.';
  target.replaceChildren(notice);
}
