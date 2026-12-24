import { sb } from '../services/supabase.js';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const url = u => /^https?:\/\//i.test(u || '') ? esc(u) : '';
const paras = t => esc(t).split(/\n{2,}/).filter(Boolean).map(p => `<p>${p.replace(/\n/g,'<br>')}</p>`).join('');
const tags = t => (t || '').split(',').map(x => x.trim()).filter(Boolean).map(x => `<span class="tag-chip">${esc(x)}</span>`).join('');
const list = t => sb.from(t).select('*').order('sort', {ascending: true});
function fill(id, html) { const s = $('#' + id); s.hidden = !html; if (html) $('#' + id + '-body').innerHTML = html; }

// theme
const themeBtn = $('#theme');
function setTheme(t) { document.documentElement.dataset.theme = t; themeBtn.textContent = t === 'day' ? '☾' : '☀';
  themeBtn.setAttribute('aria-label', t === 'day' ? 'Switch to Sakura Night' : 'Switch to Sakura Day'); }
setTheme(document.documentElement.dataset.theme);
themeBtn.onclick = () => { const t = document.documentElement.dataset.theme === 'day' ? 'night' : 'day';
  try { localStorage.setItem('theme', t); } catch (e) {} setTheme(t); };

// petals (hidden by CSS when reduced motion is on)
const petalBox = $('#petals');
const petalCount = innerWidth < 700 ? 8 : 16;
for (let i = 0; i < petalCount; i++) {
  const el = document.createElement('i'), size = 8 + Math.random() * 12; // varied size = depth
  el.style.cssText = `left:${Math.random() * 100}%;--s:${size}px;--o:${(.25 + Math.random() * .4).toFixed(2)};--b:${size < 11 ? 1.2 : 0}px;animation-duration:${(30 - size) + Math.random() * 8}s;animation-delay:-${Math.random() * 24}s`;
  if (Math.random() < .4) el.className = 'l'; // drifts left instead of right
  petalBox.appendChild(el);
}
document.addEventListener('visibilitychange', () => petalBox.classList.toggle('paused', document.hidden));

// ---- icons (Lucide-style stroke paths, MIT/ISC licensed designs). Static strings only, no user data. ----
const ICON = {
  github: '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/>',
  linkedin: '<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect width="4" height="12" x="2" y="9"/><circle cx="4" cy="4" r="2"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  instagram: '<rect width="20" height="20" x="2" y="2" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/>',
  youtube: '<path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17"/><path d="m10 15 5-3-5-3z"/>',
  twitter: '<path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z"/>',
  link: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>'
};
function iconFor(s) {
  const t = (s.url + ' ' + s.label).toLowerCase();
  const k = t.includes('github') ? 'github' : t.includes('linkedin') ? 'linkedin' : t.startsWith('mailto') || /e-?mail/.test(t) ? 'mail'
    : t.includes('instagram') ? 'instagram' : t.includes('youtube') ? 'youtube' : /twitter|x\.com/.test(t) ? 'twitter' : 'link';
  return `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
}
// Fallback emoji for skills whose "icon" field is empty in the database. A value you set in admin always wins.
const SKILL_EMOJI = [[/^c\+\+|^c$|^c ?lang/, '⚙️'], [/python/, '🐍'], [/javascript|^js$/, '🟨'], [/typescript|^ts$/, '🔷'], [/html/, '🌐'], [/css|tailwind|sass/, '🎨'],
  [/react|next|vue|angular|svelte/, '⚛️'], [/node|express/, '🟢'], [/java$|java /, '☕'], [/sql|postgres|mysql|database|mongo/, '🗄️'], [/supabase|firebase/, '⚡'],
  [/github|git$|^git /, '🐙'], [/linux|bash|shell/, '🐧'], [/docker/, '🐳'], [/figma|design|ui/, '✏️'], [/algorithm|data struct|dsa|network|os$|operating/, '🧠']];
const skillIcon = n => { const k = (n || '').toLowerCase().trim(); const m = SKILL_EMOJI.find(([r]) => r.test(k)); return m ? m[1] : '✿'; };

const projCard = p => `<article class="card proj">${url(p.cover_url) ? `<img src="${url(p.cover_url)}" alt="${esc(p.title)} screenshot" loading="lazy">` : ''}
  <div class="pad"><h3>${esc(p.title)}</h3>
  <div class="tags">${p.featured ? '<span class="tag-chip">Featured</span>' : ''}${p.status ? `<span class="tag-chip">${esc(p.status)}</span>` : ''}${tags(p.tech)}</div>
  <p class="muted">${esc(p.summary)}</p>
  <div class="row" style="margin-top:auto">${url(p.github_url) ? `<a class="btn sm ghost" target="_blank" rel="noopener" href="${url(p.github_url)}">GitHub</a>` : ''}${url(p.live_url) ? `<a class="btn sm" target="_blank" rel="noopener" href="${url(p.live_url)}">Live Demo</a>` : ''}</div>
  ${p.details ? `<details><summary>View details</summary><div>${paras(p.details)}</div></details>` : ''}</div></article>`;

async function load() {
  const [pr, ab, sk, pj, ed, ex, ce, so] = await Promise.all([sb.from('profile').select('*').maybeSingle(),
    sb.from('about').select('*').maybeSingle(), list('skills'), list('projects'), list('education'), list('experience'),
    list('certifications'), list('social_links')]);
  const P = pr.data || {};
  const name = P.name || 'Your Name';
  document.title = P.name ? `${P.name} | Portfolio` : 'Portfolio';
  $('meta[property="og:title"]').content = document.title;
  $('#brand').textContent = name; $('#f-name').textContent = name; $('#yr').textContent = new Date().getFullYear();
  $('#h-name').textContent = name; $('#h-tag').textContent = P.tagline || ''; $('#h-intro').textContent = P.intro || '';
  if (url(P.photo_url)) { const i = $('#h-photo'); i.src = P.photo_url; i.hidden = false; }
  if (url(P.resume_url)) { const r = $('#h-resume'); r.href = P.resume_url; r.target = '_blank'; r.hidden = false; }
  const socials = [...(so.data || []), ...(P.email ? [{label: 'Email', url: 'mailto:' + P.email}] : [])];
  const socialHtml = socials.filter(x => /^(https?:|mailto:)/i.test(x.url)).map(x => `<a class="social" href="${esc(x.url)}" ${x.url.toLowerCase().startsWith('mailto:') ? '' : 'target="_blank" rel="noopener"'} aria-label="${esc(x.label)}" title="${esc(x.label)}">${iconFor(x)}</a>`).join('');
  $('#h-social').innerHTML = socialHtml; $('#f-social').innerHTML = socialHtml;

  fill('about', ab.data?.body ? paras(ab.data.body) : '');
  const groups = {}; (sk.data || []).forEach(s => (groups[s.category || 'Other'] ||= []).push(s));
  fill('skills', Object.entries(groups).map(([c, arr]) => `<div class="skillgrp"><h3>${esc(c)}</h3><div class="skills-grid">${arr.map(x => `<div class="skill" title="${esc(x.level || '')}">${url(x.icon) ? `<img class="sk-img" src="${url(x.icon)}" alt="" loading="lazy" width="36" height="36">` : `<span class="sk-ico" aria-hidden="true">${esc(x.icon || skillIcon(x.name))}</span>`}<span class="sk-name">${esc(x.name)}</span>${x.level ? `<small class="sk-lvl">${esc(x.level)}</small>` : ''}</div>`).join('')}</div></div>`).join(''));

  const projects = (pj.data || []).sort((a, b) => b.featured - a.featured);
  $('#projects').hidden = !projects.length;
  const cats = [...new Set(projects.map(p => p.category).filter(Boolean))];
  const draw = c => { $('#p-grid').innerHTML = projects.filter(p => !c || p.category === c).map(projCard).join('');
    document.querySelectorAll('#p-filter button').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.c || '') === (c || '')))); };
  $('#p-filter').innerHTML = cats.length ? ['', ...cats].map(c => `<button type="button" data-c="${esc(c)}">${c ? esc(c) : 'All'}</button>`).join('') : '';
  $('#p-filter').onclick = e => e.target.dataset && 'c' in e.target.dataset && draw(e.target.dataset.c);
  draw('');

  fill('education', (ed.data || []).map(e => `<div class="card item"><div><h3>${esc(e.degree)}${e.department ? ', ' + esc(e.department) : ''}</h3><p>${esc(e.institution)}</p><p class="muted">${esc(e.duration)}${e.grade ? ' | ' + esc(e.grade) : ''}</p>${paras(e.details)}</div></div>`).join(''));
  fill('experience', (ex.data || []).map(e => `<div class="card item"><div><h3>${esc(e.position)}, ${esc(e.organization)}</h3><p class="muted">${esc(e.type)} ${esc(e.duration)}</p>${paras(e.description)}<div class="tags">${tags(e.tech)}</div>${url(e.certificate_url) ? `<p><a href="${url(e.certificate_url)}" target="_blank" rel="noopener">View certificate</a></p>` : ''}</div></div>`).join(''));
  fill('achievements', (ce.data || []).map(c => `<div class="card">${url(c.image_url) ? `<img src="${url(c.image_url)}" alt="${esc(c.title)} certificate" loading="lazy" style="width:100%;border-radius:10px;margin-bottom:.6rem">` : ''}<h3>${esc(c.title)}</h3><p class="muted">${esc(c.issuer)} ${esc(c.kind)} ${esc(c.date_text)}</p>${url(c.link_url) ? `<a href="${url(c.link_url)}" target="_blank" rel="noopener">View</a>` : ''}</div>`).join(''));
}
load().catch(() => { $('#h-name').textContent = 'Could not load content. Check config.js.'; });

// contact form
$('#cform').addEventListener('submit', async e => {
  e.preventDefault();
  const st = $('#c-status'), btn = $('#c-send');
  const d = {name: $('#c-name').value.trim(), email: $('#c-email').value.trim(), subject: $('#c-subject').value.trim() || null, message: $('#c-msg').value.trim()};
  if (!d.name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email) || d.message.length < 5) { st.textContent = 'Please enter your name, a valid email and a message of at least 5 characters.'; return; }
  const last = +localStorage.getItem('lastMsg') || 0;
  if (Date.now() - last < 30000) { st.textContent = 'Please wait a few seconds before sending again.'; return; }
  btn.disabled = true; st.textContent = 'Sending...';
  if ($('#c-hp').value) { st.textContent = 'Thanks! Your message was sent.'; return; } // bot caught: pretend success
  const {error} = await sb.functions.invoke('contact-submit', {body: {...d, website: $('#c-hp').value}});
  btn.disabled = false;
  if (error) {
    let msg = 'Sorry, something went wrong. Please try again or email me directly.';
    const res = error.context; // the HTTP response when the function answered
    try { if (res && (res.status === 422 || res.status === 429)) msg = (await res.json()).error || msg; } catch (x) {}
    console.error('Contact form failed. HTTP status:', res && res.status ? res.status : 'network or CORS error');
    st.textContent = msg; return;
  }
  try { localStorage.setItem('lastMsg', Date.now()); } catch (x) {}
  e.target.reset(); st.textContent = 'Thanks! Your message was sent.';
});
addEventListener('scroll', () => { $('#totop').style.display = scrollY > 600 ? 'block' : 'none'; });
$('#totop').onclick = () => scrollTo({top: 0});

// Entrance animations: sections fade/slide in once. CSS disables this for reduced-motion users.
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), {threshold: .1});
  document.querySelectorAll('main section:not(.hero) .wrap').forEach(el => { el.classList.add('reveal'); io.observe(el); });
}

// Mobile menu
const menuBtn = $('#menu'), nav = $('#nav');
function closeMenu() { nav.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); menuBtn.textContent = '☰'; menuBtn.setAttribute('aria-label', 'Open menu'); }
menuBtn.onclick = () => { const o = nav.classList.toggle('open'); menuBtn.setAttribute('aria-expanded', String(o)); menuBtn.textContent = o ? '✕' : '☰'; menuBtn.setAttribute('aria-label', o ? 'Close menu' : 'Open menu'); };
nav.addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
matchMedia('(min-width: 901px)').addEventListener('change', closeMenu);