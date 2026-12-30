/* ==========================================================================
   PAGE INTERACTIONS: menu, theme, typed words, scroll effects, conference
   filter, project pop-up, copy buttons, contact form. The only thing you need to edit is the access key below.
   ========================================================================== */

// Get a free key at https://web3forms.com (type your email, the key arrives
// in your inbox) and paste it between the quotes. Until you do, the form
// opens the visitor's own email app with the message already written.
const WEB3FORMS_KEY = '2bbb414f-9ac0-4c9f-9561-188d30685d04';

const CONTACT_EMAIL = 'sushilc.calcgen@gmail.com';

const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

/* Menu on small screens ---------------------------------------------------- */
const menuButton = $('.menu-button'), nav = $('#site-nav');
const setMenu = open => {
  menuButton.setAttribute('aria-expanded', open);
  nav.classList.toggle('is-open', open);
};
menuButton.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
nav.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

/* Highlight the section you are reading ------------------------------------ */
const spy = new IntersectionObserver(entries => {
  for (const e of entries) {
    const link = $(`a[href="#${e.target.id}"]`, nav);
    if (!link) continue;
    if (e.isIntersecting) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
}, { rootMargin: '-35% 0px -60% 0px' });
$$('main section[id]').forEach(s => spy.observe(s));

/* Dark and light theme ----------------------------------------------------- */
$('.theme-button').addEventListener('click', () => {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('theme', theme); } catch { /* private window */ }
  document.dispatchEvent(new Event('themechange'));
});

/* Typed words at the top --------------------------------------------------- */
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const typed = $('.typed');
if (typed && !calm) {
  const words = typed.dataset.words.split('|');
  const hidden = document.createElement('span'), shown = document.createElement('span');
  hidden.className = 'sr-only'; hidden.textContent = typed.textContent;
  shown.className = 'typed-live'; shown.setAttribute('aria-hidden', 'true');
  typed.replaceChildren(hidden, shown);
  let w = 0, n = 0, step = 1;
  (function type() {
    n += step;
    shown.textContent = words[w].slice(0, n);
    let wait = step > 0 ? 62 : 28;
    if (n === words[w].length) { step = -1; wait = 1900; }
    if (n === 0) { step = 1; w = (w + 1) % words.length; wait = 260; }
    setTimeout(type, wait);
  })();
}

/* Scroll effects ----------------------------------------------------------- */
// blocks appear as you reach them
const appear = new IntersectionObserver(entries => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); appear.unobserve(e.target); }
}, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
$$('.reveal').forEach(el => appear.observe(el));

// numbers count up once
const counting = new IntersectionObserver(entries => {
  for (const e of entries) if (e.isIntersecting) {
    counting.unobserve(e.target);
    const end = Number(e.target.dataset.count), t0 = performance.now();
    (function tick(t) {
      const f = Math.min(1, Math.max(0, (t - t0) / 900));
      e.target.textContent = Math.round(end * f);
      if (f < 1) requestAnimationFrame(tick);
    })(t0);
  }
}, { threshold: 1 });
if (!calm) $$('[data-count]').forEach(el => counting.observe(el));

// progress bar, timeline line, back-to-top button
const progress = $('.progress'), timeline = $('.timeline'), toTop = $('.to-top');
function onScroll() {
  const max = document.documentElement.scrollHeight - innerHeight;
  progress.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
  const r = timeline.getBoundingClientRect();
  timeline.style.setProperty('--fill', Math.max(0, Math.min(1, (innerHeight * 0.62 - r.top) / r.height)));
  toTop.classList.toggle('is-on', scrollY > innerHeight * 0.8);
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll);
onScroll();

/* Conferences: counts and filter come from data-status in the HTML --------- */
const talks = $$('.talk');
$$('.filter button').forEach(button => {
  const want = button.dataset.filter;
  const matches = t => want === 'all' || t.dataset.status === want;
  $('.count', button).textContent = talks.filter(matches).length;
  button.addEventListener('click', () => {
    $$('.filter button').forEach(b => b.setAttribute('aria-pressed', b === button));
    talks.forEach(t => { t.hidden = !matches(t); });
  });
});

/* Project pop-up ----------------------------------------------------------- */
const viewer = $('.viewer');
$$('.project').forEach(card => $('.open-project', card).addEventListener('click', () => {
  const img = $('img', card);
  $('img', viewer).src = img.src;
  $('img', viewer).alt = img.alt;
  $('h2', viewer).textContent = $('h3', card).textContent;
  $('.project-sub', viewer).textContent = $('.project-sub', card).textContent;
  $('.viewer-more', viewer).replaceChildren($('template', card).content.cloneNode(true));
  viewer.showModal();
  viewer.scrollTop = 0;
}));
viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });

/* Copy buttons ------------------------------------------------------------- */
async function copyText(text, button) {
  const label = button.textContent;
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = 'Copied';
  } catch {
    button.textContent = 'Could not copy';
  }
  setTimeout(() => { button.textContent = label; }, 1800);
}
$$('.copy-citation').forEach(b => b.addEventListener('click', () =>
  copyText($('pre', b.closest('.paper')).textContent.trim(), b)));
$('.copy-email').addEventListener('click', e => copyText(CONTACT_EMAIL, e.currentTarget));

/* Contact form ------------------------------------------------------------- */
const form = $('.contact-form'), status = $('.form-status'), sendButton = $('button[type="submit"]', form);

const mailtoLink = d => `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Message from ' + d.name)}` +
  `&body=${encodeURIComponent(`${d.message}\n\n${d.name}\n${d.email}`)}`;

function say(text, kind, link) {
  status.className = 'form-status ' + (kind || '');
  status.textContent = text;
  if (link) {
    const a = document.createElement('a');
    a.href = link; a.textContent = 'Send it from your email app';
    status.append(' ', a);
  }
}

function checkField(field) {
  const error = $('#' + field.id + '-error');
  let text = '';
  if (field.validity.valueMissing) text = field.dataset.missing;
  else if (field.validity.typeMismatch) text = 'This email address looks incomplete. Example: name@university.edu';
  error.textContent = text;
  field.setAttribute('aria-invalid', Boolean(text));
  return !text;
}
const fields = $$('[required]', form);
fields.forEach(f => {
  f.addEventListener('blur', () => { if (f.value) checkField(f); });
  f.addEventListener('input', () => { if (f.getAttribute('aria-invalid') === 'true') checkField(f); });
});

form.addEventListener('submit', async e => {
  e.preventDefault();
  const wrong = fields.filter(f => !checkField(f));
  if (wrong.length) { wrong[0].focus(); return; }
  const data = Object.fromEntries(new FormData(form));

  if (!WEB3FORMS_KEY) {
    window.location.href = mailtoLink(data);
    say('Your email app should open with this message ready to send. If it does not, write to ' + CONTACT_EMAIL + '.');
    return;
  }

  sendButton.disabled = true;
  sendButton.textContent = 'Sending';
  say('');
  try {
    const res = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ access_key: WEB3FORMS_KEY, subject: 'Website message from ' + data.name, ...data })
    });
    const reply = await res.json();
    if (!res.ok || !reply.success) throw new Error();
    form.reset();
    say('Message sent. I will reply to ' + data.email + '.', 'is-good');
  } catch {
    say('The message was not sent. Your text is still here, so you can try again.', 'is-bad', mailtoLink(data));
  }
  sendButton.disabled = false;
  sendButton.textContent = 'Send message';
});

$('.year').textContent = new Date().getFullYear();
