// Header: solid as soon as the large wordmark slides under it, then showing the small one once it has gone
const top_ = document.querySelector('.top');
new IntersectionObserver(es => {
  const e = es.pop();
  top_.classList.toggle('solid', e.intersectionRatio < .99);
  top_.classList.toggle('past', !e.isIntersecting);
}, { root: document, rootMargin: '-72px 0px 0px', threshold: [0, .99] }).observe(document.querySelector('.mark'));

// Menu on small screens
const menu = document.querySelector('.menu');
const setMenu = open => { top_.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); menu.textContent = open ? 'Close' : 'Menu'; };
menu.addEventListener('click', () => setMenu(!top_.classList.contains('open')));
document.querySelector('#nav').addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
top_.addEventListener('focusout', e => { if (e.relatedTarget && !top_.contains(e.relatedTarget)) setMenu(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && top_.classList.contains('open')) { setMenu(false); menu.focus(); } });

// Underline the section being read
const links = new Map([...document.querySelectorAll('#nav a')].map(a => [a.hash.slice(1), a]));
const spy = new IntersectionObserver(es => { for (const e of es) links.get(e.target.id)?.classList.toggle('here', e.isIntersecting); }, { root: document, rootMargin: '-20% 0px -79.9%' });
for (const id of links.keys()) spy.observe(document.getElementById(id));

// Nothing happens until someone presses the button. Pressing again puts it back.
const said = document.querySelector('[role=status]');
for (const b of document.querySelectorAll('.ask button')) {
  const li = b.closest('li'), note = li.querySelector('small'), was = { b: b.textContent, n: note.textContent };
  b.addEventListener('click', e => {
    if (e.detail > 1) return; // a double-click counts once
    const done = li.classList.toggle('done');
    b.textContent = done ? b.dataset.done : was.b;
    note.textContent = done ? b.dataset.said : was.n;
    said.textContent = `${li.querySelector('b').textContent}: ${note.textContent}`;
  });
}
