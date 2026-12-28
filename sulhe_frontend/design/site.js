import { BOOK, COPY } from './copy.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], root = document.documentElement, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, STOPS = 6;
let lang = root.lang === 'ar' ? 'ar' : 'en', T = COPY[lang], city = null, dwell = u => u;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/* ---------- wording ---------- */
let win = 0, stage = 0, page = 0, q = 0, turn = 0, signRole = '';
const SHUTTER = `<svg viewBox="0 0 300 324" preserveAspectRatio="none" aria-hidden="true"><g clip-path="url(#gulfpx)"><path fill="#17868a" d="M0 0h300v324H0z"/><path fill="url(#girih)" d="M0 0h300v324H0z"/><path fill="#0b545b" d="M146 0h8v324h-8z"/><path d="M4 324V122C4 70 100 62 150 4c50 58 146 66 146 118v202" fill="none" stroke="#0b545b" stroke-width="14"/><circle cx="136" cy="200" r="5" fill="#f2a53a"/><circle cx="164" cy="200" r="5" fill="#f2a53a"/></g></svg>`;
document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><clipPath id="gulf" clipPathUnits="objectBoundingBox"><path d="M0 1V.38C0 .2.33.2.5 0 .67.2 1 .2 1 .38V1z"/></clipPath><clipPath id="gulfpx"><path d="M0 324V123C0 65 99 65 150 0c51 65 150 65 150 123v201z"/></clipPath><pattern id="girih" width="50" height="54" patternUnits="userSpaceOnUse"><g fill="none" stroke="#a9dcd6" stroke-width="2"><path d="M12 14h26v26H12z"/><path d="M25 8.600L43.400 27 25 45.400 6.600 27z"/><path d="M25 0v8.600M25 45.400V54M0 27h6.600M43.400 27H50M0 0l12 14M50 0L38 14M0 54l12-14M50 54L38 40"/></g></pattern></defs></svg>`);
const get = k => k.split('.').reduce((o, p) => o?.[p], T);
function words() {
  T = COPY[lang]; root.lang = lang; root.dir = T.dir; $$('[data-t]').forEach(e => { e.textContent = get(e.dataset.t) ?? ''; });
  const L = $('#lang'); L.textContent = T.other; L.lang = lang === 'en' ? 'ar' : 'en';
  $('#nav').innerHTML = $('#fnav').innerHTML = T.nav.map(([h, t]) => `<a href="${h}">${t}</a>`).join('');
  $('#steps').innerHTML = T.stops.map(s => `<div class="step wrap"><div><p class="at">${s.what}${lang === 'ar' ? '، في' : ', at'} ${lang === 'en' ? s.at.replace(/^The /, 'the ').replace(/^(Museum|Dubai Frame)/, 'the $1') : s.at}</p><h2>${s.h}</h2><p>${s.p}</p><ul>${s.li.map(l => `<li>${l}</li>`).join('')}</ul></div></div>`).join('');
  $('#ticks').innerHTML = T.stops.map((s, i) => `<li><button type="button" data-go="${i + 1}">${s.at}</button></li>`).join('');
  $('#facts').innerHTML = T.state.facts.map(([n, t]) => `<div><dt>${t}</dt><dd>${n}</dd></div>`).join('');
  $('#windows').innerHTML = T.practice.items.map(([h, p, more], i) => `<li><button type="button" data-w="${i}" aria-expanded="${i === win}" aria-label="${T.practice.open}: ${h}"><span class="arch"><span class="fr"></span><span class="in">${more}</span><span class="lf a">${SHUTTER}</span><span class="lf b">${SHUTTER}</span></span><span class="sill"></span></button><h3>${h}</h3><p>${p}</p></li>`).join('');
  $('#stages').innerHTML = T.path.steps.map(([h, p, t], i) => `<li><button type="button" data-s="${i}" aria-current="${i === stage}"><b>${h}</b>${p}<small>${t}</small></button></li>`).join('');
  $('#chapters').innerHTML = BOOK.map((b, i) => `<button type="button" data-c="${i}">${b[lang === 'ar' ? 1 : 0][0]}</button>`).join('');
  $('#prev').ariaLabel = T.law.prev; $('#next').ariaLabel = T.law.next; $('#copy').textContent = T.law.copy;
  $('#qs').innerHTML = T.faq.items.map(([h], i) => `<li><button type="button" data-q="${i}"><b>${i + 1}</b>${h}</button></li>`).join(''); $$('#rim button').forEach((b, i) => { b.ariaLabel = T.faq.items[i][0]; });
  const tp = $('#f-topic'), was = Math.max(0, tp.selectedIndex); tp.innerHTML = T.contact.topics.map((t, i) => `<option value="${i}">${t}</option>`).join(''); tp.selectedIndex = was; $('#said').textContent = '';
  $('#info').innerHTML = T.contact.info.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  $('#doors').innerHTML = T.sign.doors.map(([r, h, p]) => `<button type="button" data-r="${r}" aria-pressed="false"><b>${h}</b><span>${p}</span></button>`).join(''); $('#signn').textContent = ''; $('#signx').ariaLabel = T.close; $('#menub').textContent = T.menu;
  spread(); ask(q); steps = $$('.step'); ticks = $$('#ticks button'); city?.setRtl(lang === 'ar'); shown = -9;
}
let steps = [], ticks = [], shown = -9;

/* ---------- small objects ---------- */
$('#spokes').innerHTML = `<g fill="none" stroke="#0b3f47"><circle cx="200" cy="200" r="166" stroke-width="9"/><circle cx="200" cy="200" r="148" stroke-width="2.500"/><path stroke-width="1.500" d="${Array.from({ length: 32 }, (_, i) => { const a = i / 32 * 6.2832; return `M200 200L${(200 + 164 * Math.cos(a)).toFixed(1)} ${(200 + 164 * Math.sin(a)).toFixed(1)}`; }).join('')}"/></g>`;
$('#rim').insertAdjacentHTML('beforeend', Array.from({ length: 8 }, (_, i) => `<button type="button" data-q="${i}" style="--t:${i * 45}deg">${i + 1}</button>`).join(''));
new ResizeObserver(([e]) => $('#rim').style.setProperty('--r', e.contentRect.width * 0.415 + 'px')).observe($('#rim'));
function ask(i) { q = i; let a = -i * 45; a += Math.round((turn - a) / 360) * 360; turn = a; $('#rim').style.setProperty('--a', a + 'deg'); $('#aq').textContent = T.faq.items[i][0]; $('#aa').textContent = T.faq.items[i][1]; $$('[data-q]').forEach(b => b.setAttribute('aria-current', +b.dataset.q === i)); }
const pageHtml = ([h, p, li, src]) => `<h3>${h}</h3><p>${p}</p>${li ? `<ul>${li.map(l => `<li>${l}</li>`).join('')}</ul>` : ''}<p class="src">${src}</p>`;
function spread() { const b = $('#book'); b.querySelector('.pg.l').innerHTML = pageHtml(BOOK[page][0]); b.querySelector('.pg.r').innerHTML = pageHtml(BOOK[page][1]); $('#folio').textContent = `${page + 1} / ${BOOK.length}`; $('#prev').disabled = page === 0; $('#next').disabled = page === BOOK.length - 1; $('#copy').hidden = page !== BOOK.length - 1; $('#copy').textContent = T.law.copy; $$('#chapters button').forEach((c, i) => c.setAttribute('aria-current', i === page)); }
let flipping = false;
function flip(to) {
  if (flipping || to === page || to < 0 || to >= BOOK.length) return; const fwd = to > page, old = page; page = to; if (calm || innerWidth <= 820) return spread();
  // an Arabic reader's book turns the other way: the leaf lifts from the left
  const fromRight = fwd === (lang === 'en'), leaf = $('.leaf'), f = leaf.querySelector('.f'), b = leaf.querySelector('.b'), L = $('.book>.pg.l'), R = $('.book>.pg.r'); flipping = true; const [a, z] = fromRight ? [old, to] : [to, old];
  f.lang = 'ar'; f.dir = 'rtl'; f.innerHTML = pageHtml(BOOK[a][1]); b.lang = 'en'; b.dir = 'ltr'; b.innerHTML = pageHtml(BOOK[z][0]); spread(); L.innerHTML = pageHtml(BOOK[a][0]); R.innerHTML = pageHtml(BOOK[z][1]); leaf.hidden = false;
  leaf.animate(fromRight ? [{ transform: 'rotateY(0)' }, { transform: 'rotateY(-180deg)' }] : [{ transform: 'rotateY(-180deg)' }, { transform: 'rotateY(0)' }], { duration: 950, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'both' }).finished.then(x => { spread(); leaf.hidden = true; x.cancel(); flipping = false; });
}
const boat = i => { stage = i; $('#boat').style.setProperty('--at', i); $$('#stages button').forEach((b, j) => b.setAttribute('aria-current', j === i)); };

/* ---------- clicks ---------- */
const goStop = i => { const j = $('.journey'); scrollTo({ top: j.offsetTop + (j.offsetHeight - innerHeight) * i / STOPS, behavior: calm ? 'auto' : 'smooth' }); };
document.addEventListener('click', e => {
  const b = e.target.closest('button,a'); if (!b) return; const d = b.dataset;
  if (d.go) goStop(+d.go); else if (d.w) { const on = b.getAttribute('aria-expanded') === 'true'; b.setAttribute('aria-expanded', !on); win = on ? -1 : +d.w; } else if (d.s) { boat(+d.s); held = performance.now(); } else if (d.q) ask(+d.q); else if (d.c) flip(+d.c);
  else if (d.r) { $$('#doors button').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#signn').textContent = T.sign.note(`/${lang}/signin/${d.r}`); }
  if (b.closest('#nav')) menu(false);
});
let held = 0; const menu = v => { $('#head').classList.toggle('open', v); $('#menub').setAttribute('aria-expanded', v); $('#menub').textContent = v ? T.close : T.menu; };
$('#menub').onclick = () => menu(!$('#head').classList.contains('open')); $('#fly').onclick = () => goStop(1); $('#prev').onclick = () => flip(page - 1); $('#next').onclick = () => flip(page + 1);
$('#signin').onclick = () => $('#sign').showModal(); $('#signx').onclick = () => $('#sign').close(); $('#sign').onclick = e => { if (e.target === e.currentTarget) e.currentTarget.close(); };
$('#lang').onclick = () => { lang = lang === 'en' ? 'ar' : 'en'; try { localStorage.setItem('sulhe-lang', lang); } catch {} menu(false); words(); };
$('#copy').onclick = async () => { try { await navigator.clipboard.writeText(BOOK.at(-1)[lang === 'ar' ? 1 : 0][1]); $('#copy').textContent = T.law.copied; } catch { $('#copy').textContent = T.law.fail; } };
$('#law').addEventListener('keydown', e => { if (e.key === 'ArrowRight') flip(page + (lang === 'en' ? 1 : -1)); if (e.key === 'ArrowLeft') flip(page + (lang === 'en' ? -1 : 1)); });
$('#form').onsubmit = e => { e.preventDefault(); const ok = $('#f-name').value.trim() && /^\S+@\S+\.\S+$/.test($('#f-email').value) && $('#f-msg').value.trim(); $('#said').textContent = ok ? T.contact.sent : T.contact.need; };

/* ---------- the journey ---------- */
const journey = $('.journey'), pin = $('#pin'), night = $('#night'), hero = $('.hero'), shade = $('.pin .shade'), tickbar = $('#ticks'), head = $('#head'), path = $('#path'); let cur = -1, still = -1;
const show = (e, o, y) => { e.style.opacity = o; e.style.visibility = o < 0.02 ? 'hidden' : 'visible'; e.style.transform = `translateY(${y}px)`; };
function captions(u) {
  const phone = innerWidth / innerHeight < 1.05; show(hero, 1 - smooth(u, 0.12, 0.4), -u * 160); steps.forEach((s, i) => { const d = u - (i + 1), last = i === STOPS - 1 && d > 0; show(s, last ? 1 : 1 - smooth(Math.abs(d), 0.17, 0.36), calm || phone ? 0 : -d * 150); });
  const near = Math.abs(u - Math.round(u)); shade.style.opacity = u < 0.5 ? smooth(u, 0.55, 0.9) : 1 - 0.75 * smooth(near, 0.2, 0.45); tickbar.style.opacity = u > 0.6 ? 1 : 0; tickbar.style.pointerEvents = u > 0.6 ? 'auto' : 'none'; const n = Math.round(u); if (n !== shown) { shown = n; ticks.forEach((t, i) => t.setAttribute('aria-current', i + 1 === n)); }
}
function tick(now) {
  requestAnimationFrame(tick); const vh = innerHeight, J = journey.getBoundingClientRect(), N = night.getBoundingClientRect(), t = clamp(-J.top / (J.height - vh)) * STOPS;
  const mid = 38, sec = $$('[data-tone]').find(s => { const r = s.getBoundingClientRect(); return r.top <= mid && r.bottom > mid; }); const inJ = J.bottom > mid; head.classList.toggle('dark', inJ ? t > 0.7 : sec?.dataset.tone === 'dark'); head.classList.toggle('solid', !inJ);
  if (now - held > 6000) { const P = path.getBoundingClientRect(); if (P.top < vh && P.bottom > 0) { const i = Math.round(clamp((vh * 0.62 - P.top) / (P.height * 0.72)) * 5); if (i !== stage) boat(i); } }
  if (J.bottom > 0) { cur = cur < 0 || calm ? (calm ? Math.round(t) : t) : cur + (t - cur) * 0.085; if (Math.abs(cur - t) < 0.0004) cur = t; captions(cur); if (city) { city.move(pin); if (!calm || still !== cur) { city.frame(dwell(cur), calm ? 20000 : now); still = cur; } } else poster(pin, Math.round(cur)); }
  else { cur = STOPS; if (N.top < vh && N.bottom > 0) { if (city) { city.move(night); if (!calm || still !== 7) { city.frame(7, calm ? 20000 : now); still = 7; } } else poster(night, 7); } }
}
const poster = (e, i) => { const s = `url(img/s${i}.webp)`; if (e.dataset.p !== s) { e.dataset.p = s; e.style.backgroundImage = s; } };
words(); boat(0); poster(pin, 0); requestAnimationFrame(tick);
addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !calm) city?.point(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5); }, { passive: true });

(async () => {
  try {
    const [m] = await Promise.all([import('./scene.js'), Promise.race([document.fonts.load('700 40px "Aref Ruqaa"', 'صلح'), new Promise(r => setTimeout(r, 2500))])]);
    const low = Math.min(screen.width, screen.height) < 700 || (navigator.hardwareConcurrency || 8) <= 4; const c = m.createScene($('#city'), { low }); c.setRtl(lang === 'ar'); dwell = m.dwell; let id = 0; new ResizeObserver(() => { cancelAnimationFrame(id); id = requestAnimationFrame(() => { c.size(); still = -1; }); }).observe(pin); city = c; window.__city = c; pin.style.backgroundImage = 'none';
    $('#city').addEventListener('webglcontextlost', () => { city = null; $('#city').hidden = true; delete pin.dataset.p; });
  } catch (e) { console.warn('3D view unavailable, showing pictures', e); $('#city').hidden = true; }
})();

/* keep what someone typed if the page updates while open */
{ const h = self.claude?.hot, ids = ['f-name', 'f-email', 'f-topic', 'f-msg']; h?.snapshot?.(() => ({ v: ids.map(i => $('#' + i).value) })); h?.ready?.(d => d?.v?.forEach((v, i) => { if (v) $('#' + ids[i]).value = v; })); }
