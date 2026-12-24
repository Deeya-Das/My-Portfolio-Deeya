import { sb } from '../services/supabase.js';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const O = [['sort','num'], ['visible','bool']];
// One config drives the whole dashboard: field = [column, type]. Types: text, area, num, bool, img, pdf, date.
const C = {
  profile: {one:1, f:[['name'],['tagline'],['intro','area'],['photo_url','img'],['resume_url','pdf'],['email']]},
  about: {one:1, f:[['body','area']]},
  skills: {l:r=>`${r.name} (${r.category||'-'})`, f:[['name'],['category'],['icon','img','Upload a logo (PNG/WebP), or type an emoji. Leave empty for automatic.'],['level'],...O]},
  projects: {l:r=>r.title, f:[['title'],['summary','area'],['details','area'],['tech'],['category'],['github_url'],['live_url'],['status'],['started','date'],['finished','date'],['featured','bool'],['cover_url','img'],...O]},
  education: {l:r=>`${r.institution}`, f:[['institution'],['degree'],['department'],['duration'],['grade'],['details','area'],...O]},
  experience: {l:r=>`${r.position||''} @ ${r.organization}`, f:[['organization'],['position'],['type'],['duration'],['description','area'],['tech'],['certificate_url','pdf'],...O]},
  certifications: {l:r=>r.title, f:[['title'],['issuer'],['kind'],['date_text'],['image_url','img'],['link_url'],...O]},
  social_links: {l:r=>`${r.label}: ${r.url}`, f:[['label'],['url'],...O]},
  website_settings: {pk:'key', o:'key', l:r=>`${r.key} = ${r.value}`, f:[['key'],['value']]},
  contact_messages: {ro:1, o:'created_at', asc:false, l:r=>`${r.name} <${r.email}> | ${r.subject||'(no subject)'}\n${r.message}`, f:[]}
};
let cur = 'profile';
const say = (t, bad) => { const m = $('#msg'); m.textContent = t; m.style.color = bad ? '#b3294e' : 'var(--link)'; };

const loginBtn = $('#login-btn'), lmsg = $('#lmsg');
$('#pw-toggle').onclick = () => { const p = $('#pw'), show = p.type === 'password'; p.type = show ? 'text' : 'password';
  $('#pw-toggle').textContent = show ? 'Hide' : 'Show'; $('#pw-toggle').setAttribute('aria-label', show ? 'Hide password' : 'Show password'); };
const setTheme = t => { document.documentElement.dataset.theme = t; const b = $('#login-theme'); b.textContent = t === 'day' ? '\u263E' : '\u2600';
  b.setAttribute('aria-label', t === 'day' ? 'Switch to night theme' : 'Switch to day theme'); };
setTheme(document.documentElement.dataset.theme);
$('#login-theme').onclick = () => { const t = document.documentElement.dataset.theme === 'day' ? 'night' : 'day'; try { localStorage.setItem('theme', t); } catch (x) {} setTheme(t); };
$('#login').onsubmit = async e => { e.preventDefault(); lmsg.textContent = '';
  if (!$('#em').value.trim() || !$('#pw').value) { lmsg.textContent = 'Please enter your email and password.'; return; }
  loginBtn.disabled = true; loginBtn.textContent = 'Signing in...';
  const {error} = await sb.auth.signInWithPassword({email: $('#em').value.trim(), password: $('#pw').value});
  loginBtn.disabled = false; loginBtn.textContent = 'Sign in';
  if (error) lmsg.textContent = 'Sign-in failed: ' + error.message; else boot(); };

async function boot() {
  const {data: {session}} = await sb.auth.getSession();
  if (!session) return;
  const {data} = await sb.from('admins').select('user_id').eq('user_id', session.user.id).maybeSingle();
  if (!data) { await sb.auth.signOut(); $('#lmsg').textContent = 'This account is not an administrator.'; return; }
  $('#login-screen').style.display = 'none'; $('#app').hidden = false; $('#pw').value = '';
  $('#nav').innerHTML = ['overview', ...Object.keys(C)].map(t => `<button data-t="${t}">${t.replace('_',' ')}${t === 'contact_messages' ? ' <span class="badge" id="badge" hidden>0</span>' : ''}</button>`).join('') +
    '<a class="btn ghost sm" href="index.html" target="_blank">Preview site</a><button id="out">Sign out</button>';
  $('#nav').onclick = e => { const nb = e.target.closest('[data-t]'); if (nb) show(nb.dataset.t); if (e.target.id === 'out') sb.auth.signOut().then(() => location.reload()); };
  show('overview'); refreshUnread(); setInterval(refreshUnread, 60000);
}

async function show(t, row) {
  cur = t; const c = C[t]; say('');
  document.querySelectorAll('#nav button[data-t]').forEach(b => b.setAttribute('aria-current', String(b.dataset.t === t)));
  if (t === 'overview') return overview();
  if (t === 'contact_messages') return messages();
  if (c.one) { const {data} = await sb.from(t).select('*').eq('id', 1).maybeSingle(); return form(t, data || {}); }
  if (row) return form(t, row);
  const {data, error} = await sb.from(t).select('*').order(c.o || 'sort', {ascending: c.asc ?? true});
  if (error) return say(error.message, 1);
  $('#view').innerHTML = `<h1 style="text-transform:capitalize;margin-bottom:1rem">${t.replace('_',' ')}</h1>` +
    (c.ro ? '' : '<button class="btn" id="add" style="margin-bottom:1rem">+ Add new</button>') +
    (data.length ? data.map((r, i) => `<div class="card"><span style="white-space:pre-line">${esc(c.l(r))}${r.visible === false ? ' (hidden)' : ''}</span><span class="row" style="margin:0">${c.ro ? '' : `<button class="btn sm" data-e="${i}">Edit</button>`}<button class="btn sm danger" data-d="${i}">Delete</button></span></div>`).join('') : '<p class="muted">Nothing here yet.</p>');
  const add = $('#add'); if (add) add.onclick = () => form(t, {visible: true, sort: 0});
  $('#view').onclick = async e => {
    const pk = c.pk || 'id';
    if (e.target.dataset.e !== undefined) form(t, data[e.target.dataset.e]);
    if (e.target.dataset.d !== undefined && confirm('Delete this permanently?')) {
      const {error} = await sb.from(t).delete().eq(pk, data[e.target.dataset.d][pk]);
      error ? say(error.message, 1) : (say('Deleted.'), show(t)); } };
}

function form(t, r) {
  const c = C[t], pk = c.pk || 'id', isNew = !c.one && !r[pk];
  $('#view').innerHTML = `<h1 style="text-transform:capitalize;margin-bottom:1rem">${t.replace('_',' ')}</h1><form id="f">` +
    c.f.map(([k, ty = 'text', ph]) => {
      const lab = `<label for="x-${k}">${k.replace('_', ' ')}</label>`, v = esc(r[k]);
      if (ty === 'area') return `<div>${lab}<textarea id="x-${k}" name="${k}" rows="6">${v}</textarea></div>`;
      if (ty === 'bool') return `<div><label><input type="checkbox" name="${k}" style="width:auto" ${r[k] ? 'checked' : ''}> ${k}</label></div>`;
      if (ty === 'img' || ty === 'pdf') return `<div>${lab}<input id="x-${k}" name="${k}" value="${v}" placeholder="${esc(ph || 'Upload below or paste a URL')}"><input type="file" data-k="${k}" accept="${ty === 'pdf' ? 'application/pdf' : 'image/jpeg,image/png,image/webp'}" style="margin-top:.4rem"><small class="muted" data-s="${k}"></small></div>`;
      return `<div>${lab}<input id="x-${k}" name="${k}" ${ty === 'num' ? 'type="number"' : ty === 'date' ? 'type="date"' : ''} value="${v}" ${isNew || k !== pk ? '' : 'readonly'}></div>`;
    }).join('') + `<div class="row"><button class="btn" type="submit">Save</button>${c.one ? '' : '<button class="btn ghost" type="button" id="cancel">Cancel</button>'}</div></form>`;
  const cancel = $('#cancel'); if (cancel) cancel.onclick = () => show(t);
  $('#view').onchange = async e => { const k = e.target.dataset.k; if (!k || !e.target.files[0]) return;
    const f = e.target.files[0], s = document.querySelector(`[data-s="${k}"]`); s.textContent = 'Uploading...';
    const path = `${t}/${Date.now()}-${f.name.replace(/[^\w.\-]/g, '_')}`;
    const {error} = await sb.storage.from('portfolio').upload(path, f);
    if (error) { s.textContent = 'Upload failed: ' + error.message; return; }
    $(`#x-${k}`).value = sb.storage.from('portfolio').getPublicUrl(path).data.publicUrl; s.textContent = 'Uploaded. Click Save to apply.'; };
  $('#f').onsubmit = async e => { e.preventDefault();
    const fd = new FormData(e.target), body = {};
    c.f.forEach(([k, ty = 'text']) => { body[k] = ty === 'bool' ? e.target.elements[k].checked : ty === 'num' ? Number(fd.get(k)) || 0 : (fd.get(k) || '').trim() || null; });
    let q;
    if (c.one) q = sb.from(t).upsert({id: 1, ...body});
    else if (isNew) q = sb.from(t).insert(body);
    else { delete body[pk]; q = sb.from(t).update(body).eq(pk, r[pk]); }
    const {error} = await q;
    if (error) return say('Not saved: ' + error.message, 1);
    say('Saved. The public site updates on next load.'); if (!c.one) show(t); };
}
// ---------- Overview: real counts only ----------
async function overview() {
  const v = $('#view'); v.onclick = null; v.onchange = null; v.innerHTML = '<h1>Overview</h1><p class="muted">Loading...</p>';
  const cnt = (t, f) => { let q = sb.from(t).select('*', {count: 'exact', head: true}); if (f) q = f(q); return q.then(r => { if (r.error) throw r.error; return r.count ?? 0; }); };
  try {
    const [projects, published, skills, education, experience, certs, unread, total] = await Promise.all([cnt('projects'), cnt('projects', q => q.eq('visible', true)),
      cnt('skills'), cnt('education'), cnt('experience'), cnt('certifications'), cnt('contact_messages', q => q.or('is_read.eq.false,is_read.is.null')), cnt('contact_messages')]);
    v.innerHTML = '<h1>Overview</h1><div class="stats"></div>';
    [['Projects', projects, 'projects'], ['Published projects', published, 'projects'], ['Skills', skills, 'skills'], ['Education entries', education, 'education'],
     ['Experience entries', experience, 'experience'], ['Certifications', certs, 'certifications'], ['Unread messages', unread, 'contact_messages'], ['Total messages', total, 'contact_messages']]
      .forEach(([label, n, t]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'stat'; b.onclick = () => show(t);
        const num = document.createElement('strong'); num.textContent = n; const l = document.createElement('span'); l.textContent = label; b.append(num, l); $('.stats').appendChild(b); });
  } catch (err) { v.innerHTML = '<h1>Overview</h1>'; say('Could not load counts: ' + err.message, 1); }
}

// ---------- Contact messages: read, search, reply, mark read, delete ----------
let msgs = [], msgFilter = 'all', msgQuery = '';
const fmt = d => new Date(d).toLocaleString(undefined, {dateStyle: 'medium', timeStyle: 'short'});
const isUnread = m => m.is_read !== true;
const mkBtn = (text, cls, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text; b.onclick = fn; return b; };
async function messages() {
  const v = $('#view'); v.onclick = null; v.onchange = null;
  const {data, error} = await sb.from('contact_messages').select('*').order('created_at', {ascending: false}).limit(500);
  if (error) return say(error.message, 1);
  msgs = data; refreshUnread(); msgList();
}
function msgList() {
  const v = $('#view'); v.innerHTML = '';
  const h = document.createElement('h1'); h.textContent = 'Contact messages';
  const bar = document.createElement('div'); bar.className = 'msg-bar';
  const search = document.createElement('input'); search.type = 'search'; search.placeholder = 'Search name, email, subject or message'; search.value = msgQuery; search.setAttribute('aria-label', 'Search messages');
  const sel = document.createElement('select'); sel.setAttribute('aria-label', 'Filter messages');
  [['all', 'All messages'], ['unread', 'Unread only']].forEach(([val, txt]) => { const o = document.createElement('option'); o.value = val; o.textContent = txt; sel.appendChild(o); });
  sel.value = msgFilter;
  const list = document.createElement('div'); bar.append(search, sel); v.append(h, bar, list);
  const draw = () => {
    msgQuery = search.value; msgFilter = sel.value; const q = msgQuery.toLowerCase().trim(); list.innerHTML = '';
    const rows = msgs.filter(m => (msgFilter === 'all' || isUnread(m)) && (!q || [m.name, m.email, m.subject, m.message].some(x => (x || '').toLowerCase().includes(q))));
    if (!rows.length) { const p = document.createElement('p'); p.className = 'muted'; p.textContent = msgs.length ? 'No messages match.' : 'No messages yet.'; list.appendChild(p); return; }
    rows.forEach(m => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'msg-row' + (isUnread(m) ? ' unread' : '');
      const who = document.createElement('strong'); who.textContent = m.name;
      const when = document.createElement('time'); when.textContent = fmt(m.created_at);
      const sub = document.createElement('span'); sub.textContent = m.subject || '(no subject)';
      const snip = document.createElement('small'); snip.textContent = (m.message || '').slice(0, 90);
      b.append(who, when, sub, snip); b.onclick = () => msgDetail(m.id); list.appendChild(b); });
  };
  search.oninput = draw; sel.onchange = draw; draw();
}
async function msgDetail(id) {
  const m = msgs.find(x => x.id === id); if (!m) return msgList();
  if (isUnread(m)) await setRead(m, true);
  const v = $('#view'); v.innerHTML = '';
  const h = document.createElement('h1'); h.textContent = m.subject || '(no subject)';
  const meta = document.createElement('p'); meta.className = 'muted'; meta.textContent = `${m.name} <${m.email}> | ${fmt(m.created_at)}`;
  const body = document.createElement('div'); body.className = 'msg-body'; body.textContent = m.message;
  const quote = (m.message || '').slice(0, 500).split('\n').map(l => '> ' + l).join('\n');
  const reply = document.createElement('a'); reply.className = 'btn'; reply.textContent = 'Reply by email';
  reply.href = `mailto:${encodeURIComponent(m.email).replace('%40', '@')}?subject=${encodeURIComponent('Re: ' + (m.subject || 'your message'))}&body=${encodeURIComponent(`\n\nOn ${fmt(m.created_at)}, ${m.name} wrote:\n${quote}`)}`;
  const row = document.createElement('div'); row.className = 'row';
  row.append(reply,
    mkBtn('Copy email', 'btn ghost', async () => { try { await navigator.clipboard.writeText(m.email); say('Email copied.'); } catch (x) { say('Could not copy. Select the address above instead.', 1); } }),
    mkBtn('Mark as unread', 'btn ghost', async () => { await setRead(m, false); msgList(); }),
    mkBtn('Delete', 'btn danger', async () => { if (!confirm('Delete this message permanently?')) return;
      const {error} = await sb.from('contact_messages').delete().eq('id', m.id); if (error) return say(error.message, 1);
      msgs = msgs.filter(x => x.id !== m.id); say('Deleted.'); refreshUnread(); msgList(); }));
  v.append(mkBtn('\u2190 Back to messages', 'btn ghost sm', msgList), h, meta, body, row);
}
async function setRead(m, val) {
  const {error} = await sb.from('contact_messages').update({is_read: val}).eq('id', m.id);
  if (error) return say(error.message, 1); m.is_read = val; refreshUnread();
}
async function refreshUnread() {
  const {count} = await sb.from('contact_messages').select('id', {count: 'exact', head: true}).or('is_read.eq.false,is_read.is.null');
  const n = count || 0, b = $('#badge'); if (b) { b.textContent = n; b.hidden = !n; } document.title = n ? `(${n}) Admin` : 'Admin';
}

boot();