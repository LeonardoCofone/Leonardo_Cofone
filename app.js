const VIEWS = [...document.querySelectorAll('main .view')].map(v => v.id);
const BASE_TITLE = document.title;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(.16, 1, .3, 1)';

const nav = document.querySelector('nav');
const ind = document.createElement('span');
ind.className = 'ind';
nav.appendChild(ind);

let placed = false;
function moveIndicator() {
  const a = nav.querySelector('a.active');
  if (!a || !a.offsetWidth) { ind.style.width = '0'; return; }
  if (!placed) { ind.style.transition = 'none'; requestAnimationFrame(() => { ind.style.transition = ''; }); placed = true; }
  ind.style.left = a.offsetLeft + 'px';
  ind.style.top = (a.offsetTop + a.offsetHeight + 3) + 'px';
  ind.style.width = a.offsetWidth + 'px';
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
function scramble(el, { speed = 100, step = 0.3 } = {}) {
  if (reduced || !el || el.dataset.animating === 'true') return;
  el.dataset.animating = 'true';
  const text = el.dataset.text || (el.dataset.text = el.textContent);
  let iterations = 0;
  el.style.display = 'inline-block';
  el.style.minWidth = '';
  el.style.minWidth = Math.min(el.getBoundingClientRect().width, el.parentElement.clientWidth) + 'px';
  function animate() {
    el.textContent = text.split('')
      .map((ch, i) => (i < iterations || ch === ' ') ? ch : LETTERS[Math.floor(Math.random() * LETTERS.length)])
      .join('');
    iterations += step;
    if (iterations < text.length) {
      setTimeout(() => requestAnimationFrame(animate), speed / 3);
    } else {
      el.textContent = text;
      el.style.minWidth = '';
      el.dataset.animating = 'false';
    }
  }
  requestAnimationFrame(animate);
}
const hackingText = (id, speed) => scramble(document.getElementById(id), { speed });

let current = null;
let busy = null;

function animateIn(view) {
  if (reduced) return;
  const title = view.querySelector(':scope > h2 > span');
  if (title) {
    title.animate([{ transform: 'translateY(110%)' }, { transform: 'none' }],
      { duration: 650, easing: EASE });
    scramble(title, { speed: 45, step: 0.45 });
  }
  const blocks = [...view.children].filter(el => el.tagName !== 'H2');
  const items = blocks.flatMap(el => (el.matches('ol, ul, dl') ? [...el.children] : [el])).slice(0, 10);
  items.forEach((el, i) => el.animate(
    [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }],
    { duration: 700, delay: 120 + i * 60, easing: EASE, fill: 'backwards' }));
}

let origin = null;
document.addEventListener('pointerdown', e => { origin = [e.clientX, e.clientY]; }, { passive: true });

function showView() {
  const id = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : VIEWS[0];
  const next = document.getElementById(id);
  const prev = current;
  current = next;

  nav.querySelectorAll('a[href^="#"]').forEach(a => {
    const on = a.getAttribute('href') === '#' + id;
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  const label = nav.querySelector(`a[href="#${id}"]`);
  document.title = id === VIEWS[0] || !label ? BASE_TITLE : label.textContent;
  moveIndicator();

  if (prev === next) return;

  const swap = () => {
    document.querySelectorAll('main .view').forEach(v => v.classList.toggle('active', v === next));
    window.scrollTo(0, 0);
    if (prev) animateIn(next);
    if (id === VIEWS[0] && prev) hackingText('hackingNameTitle', 90);
  };

  if (busy) { busy.cancel(); busy = null; }
  if (prev && !reduced) {
    let o = origin;
    if (!o && label) { const r = label.getBoundingClientRect(); o = [r.left + r.width / 2, r.top + r.height / 2]; }
    if (window.bgPulse) window.bgPulse(...(o || [innerWidth / 2, innerHeight / 3]));
    origin = null;
    busy = prev.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-10px)' }],
      { duration: 200, easing: 'cubic-bezier(.4, 0, 1, 1)' });
    busy.onfinish = () => { busy = null; swap(); };
    busy.oncancel = () => { prev.classList.remove('active'); };
  } else {
    swap();
  }
}

function initMenu() {
  const top = document.querySelector('.top');
  const btn = top.querySelector('.menu');
  const setOpen = open => {
    top.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (open && !reduced) {
      [...nav.querySelectorAll('a')].forEach((a, i) => a.animate(
        [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }],
        { duration: 380, delay: i * 30, easing: EASE, fill: 'backwards' }));
    }
  };
  btn.addEventListener('click', () => setOpen(!top.classList.contains('open')));
  top.querySelectorAll('nav a').forEach(a => a.addEventListener('click', () => setOpen(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setOpen(false); });
}

function monthStart(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1);
}

function updateEndDates() {
  const now = new Date();
  document.querySelectorAll('span[data-end]').forEach(el => {
    if (now < monthStart(el.dataset.end)) return;
    const [ey, em] = el.dataset.end.split('-').map(Number);
    el.textContent = new Date(ey, em - 1, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' });
    if (el.dataset.start) {
      const [sy, sm] = el.dataset.start.split('-').map(Number);
      const months = (ey - sy) * 12 + (em - sm) + 1;
      const dur = document.createElement('span');
      dur.className = 'dur';
      dur.textContent = `${months} month${months === 1 ? '' : 's'}`;
      (el.closest('.when') || el).after(' · ', dur);
    }
  });
}

document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  const id = a.getAttribute('href').slice(1);
  if (!VIEWS.includes(id)) return;
  e.preventDefault();
  if (location.hash !== '#' + id) {
    try { history.pushState(null, '', '#' + id); } catch (err) { location.hash = id; return; }
  }
  showView();
});
window.addEventListener('popstate', showView);
window.addEventListener('hashchange', showView);
window.addEventListener('resize', moveIndicator);
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.addEventListener('load', () => { window.scrollTo(0, 0); moveIndicator(); });
if (document.fonts) document.fonts.ready.then(moveIndicator);

function initForm() {
  const form = document.querySelector('form.form');
  if (!form || !window.fetch) return;
  const status = form.querySelector('.form-status');
  const btn = form.querySelector('button[type="submit"]');
  const next = form.querySelector('input[name="_next"]');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    btn.disabled = true;
    status.textContent = 'Sending...';
    try {
      const res = await fetch(form.action.replace('formsubmit.co/', 'formsubmit.co/ajax/'), {
        method: 'POST', headers: { Accept: 'application/json' }, body: new FormData(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || String(data.success) === 'false') throw new Error(data.message || res.status);
      location.href = next ? next.value : 'thanks.html';
    } catch (err) {
      HTMLFormElement.prototype.submit.call(form);
    }
  });
}

function initLinksHint() {
  const hint = document.querySelector('.links-hint');
  const row = document.querySelector('.socials');
  if (!hint || !row) return;
  const initial = hint.innerHTML;
  const show = a => {
    const name = document.createElement('strong');
    name.textContent = a.getAttribute('aria-label');
    hint.replaceChildren(name, a.dataset.desc ? ' · ' + a.dataset.desc : '');
  };
  const reset = () => { hint.innerHTML = initial; };
  row.querySelectorAll('a').forEach(a => {
    a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') show(a); });
    a.addEventListener('focus', () => { if (a.matches(':focus-visible')) show(a); });
    a.addEventListener('blur', reset);
  });
  row.addEventListener('pointerleave', reset);
}

updateEndDates();
initMenu();
initForm();
initLinksHint();
showView();

const nameEl = document.getElementById('hackingNameTitle');
if (nameEl) {
  if (current && current.id === VIEWS[0]) {
    if (document.fonts) document.fonts.ready.then(() => hackingText('hackingNameTitle', 100));
    else hackingText('hackingNameTitle', 100);
  }
  nameEl.addEventListener('click', () => hackingText('hackingNameTitle', 100));
}
