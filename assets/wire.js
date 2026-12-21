/* Dost& Co portal — shared helpers: tool list, icons, sign-in, sheets (upload + read), line-item list, toast, copy. */
(function(){
const $ = (s, r=document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ROOT = document.currentScript.src.replace(/assets\/wire\.js.*$/, '');

/* ---------- the tools ---------- */
const TOOLS = [
  { id:'leads',    name:'Lead repository',     sub:'Every brand and contact, with LinkedIn and details', group:'Our work', icon:'target', airtable:true },
  { id:'projects', name:'Live projects',       sub:'Work we are doing right now',         group:'Our work', icon:'layers', sheet:true },
  { id:'talent',   name:'Talent',              sub:'Freelancers and studios we work with', group:'Our work', icon:'people', sheet:true },
  { id:'proposals', name:'Cost proposals',     sub:'Every cost proposal we have sent', group:'Our work', icon:'doc', airtable:true },
  { id:'finance',  name:'Financial dashboard', sub:'Money in and money out',              group:'Our work', icon:'rupee',  sheet:true },
  { id:'brand',    name:'Brand kit',           sub:'Logo, colours and fonts to copy',     group:'Brand',    icon:'swatch', yellow:true },
  { id:'pitch',    name:'Pitch deck maker',    sub:'Make a deck in our brand (coming soon)', group:'Brand', icon:'deck', yellow:true },
  { id:'upload',   name:'Upload a sheet',      sub:'Add an Excel file to any list',       group:'Add data', icon:'upload' },
];
const GROUPS = ['Our work','Brand','Add data'];
// Lead reach-out (tools/reachout.html) is built but hidden for now; add it back here to show it.
const REACHOUT = { id:'reachout', name:'Lead reach-out', sub:'Who to message today, with ready messages', group:'Our work', icon:'send', airtable:true };
const SHEET_TOOLS = TOOLS.filter(t => t.sheet);

const ICON = {
  rupee:'<path d="M6 4h12M6 9h12M14.5 4c3 0 4 2.5 4 5s-2 5-6 5H7l8 6"/>',
  target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5 9-5z"/><path d="m3 13 9 5 9-5"/>',
  people:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14.6c3 .2 5 1.9 5.5 5"/>',
  swatch:'<circle cx="13.5" cy="6.5" r="1.5"/><circle cx="17.5" cy="10.5" r="1.5"/><circle cx="8.5" cy="7.5" r="1.5"/><circle cx="6.5" cy="12.5" r="1.5"/><path d="M12 2a10 10 0 0 0 0 20c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4A5.6 5.6 0 0 0 22 9.8C22 5.5 17.5 2 12 2z"/>',
  deck:'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v4M8 20h8M7 12l3-3 2 2 4-4"/>',
  doc:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  send:'<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
  linkedin:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  upload:'<path d="M12 16V4M7 9l5-5 5 5"/><path d="M5 15v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3"/>',
  sheet:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M4 15h16M10 3v18"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  back:'<path d="m15 18-6-6 6-6"/>',
  pin:'<path d="M9 4h6l-1 6 3 3H7l3-3z"/><path d="M12 13v7"/>',
  chev:'<path d="m9 6 6 6-6 6"/>',
  copy:'<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/>',
  down:'<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  check:'<path d="m5 12 5 5 9-10"/>',
};
const ico = (k, cls='') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]||''}</svg>`;

/* ---------- server + sign-in ---------- */
async function api(path, opts={}){
  const r = await fetch(ROOT + path, { credentials:'same-origin', cache:'no-store', ...opts, headers:{ 'Content-Type':'application/json', ...(opts.headers||{}) } });
  const ct = r.headers.get('content-type') || '';
  if (!ct.includes('json')) { const e = new Error('no-api'); e.noApi = true; throw e }
  const b = await r.json(); b._status = r.status; return b;
}
const W = { user:null, demo:false };
function gate(){
  return new Promise(async resolve => {
    try{
      const a = await api('api/auth');
      if (a._status === 200){ W.user = a.user; return resolve(W.user) }
      showLogin(a, resolve);
    }catch(e){ W.demo = true; W.user = { name:'Preview', email:'' }; resolve(W.user) }
  });
}
function showLogin(opts, done){
  const L = document.createElement('div'); L.className = 'login';
  L.innerHTML = `<div class="box"><img src="${ROOT}assets/brand/logo-square.png" alt="Dost& Co" style="width:56px;height:56px;border-radius:14px">
    <h2>Dost& Co portal</h2><p class="lede" style="margin:0 0 6px">Sign in with your work email.</p>
    <div id="gbtn" style="margin-top:12px"></div>
    <form id="pwForm" ${opts.passwordLogin === false ? 'hidden' : ''}>
      <div class="fld"><label for="lgEmail">Work email</label><input id="lgEmail" type="email" autocomplete="email" required placeholder="you@dostandco.in"></div>
      <div class="fld"><label for="lgPass">Team password</label><input id="lgPass" type="password" autocomplete="current-password" required></div>
      <button class="btn" style="width:100%;justify-content:center;margin-top:16px">Sign in</button>
    </form><div class="err" id="lgErr" role="alert"></div></div>`;
  document.body.appendChild(L);
  const submit = async body => {
    $('#lgErr', L).textContent = '';
    try{ const r = await api('api/auth', { method:'POST', body: JSON.stringify(body) });
      if (r._status !== 200){ $('#lgErr', L).textContent = r.error || 'Sign-in failed'; return }
      W.user = r.user; L.remove(); done(W.user);
    }catch(e){ $('#lgErr', L).textContent = e.message }
  };
  $('#pwForm', L).addEventListener('submit', e => { e.preventDefault(); submit({ method:'password', email: $('#lgEmail', L).value.trim(), passcode: $('#lgPass', L).value }) });
  if (opts.googleClientId){
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => { google.accounts.id.initialize({ client_id: opts.googleClientId, callback: r => submit({ method:'google', credential: r.credential }) });
      google.accounts.id.renderButton($('#gbtn', L), { theme:'filled_black', size:'large', shape:'pill', text:'continue_with', width: 300 }) };
    document.head.appendChild(s);
  }
}
function signOut(){ api('api/auth', { method:'DELETE' }).finally(() => location.href = ROOT) }

/* ---------- sheets: saved in Airtable; in a preview with no server, saved in this browser ---------- */
const LS = k => 'dc_sheet_' + k;
const lsGet = k => { try{ return JSON.parse(localStorage.getItem(LS(k))) }catch(e){ return null } };
async function sheetSummary(){
  if (W.demo){ const o = {}; SHEET_TOOLS.forEach(t => { const s = lsGet(t.id); if (s) o[t.id] = { file:s.file, rows:s.rows.length, at:s.at, by:s.by } }); return o }
  const r = await api('api/sheets'); return r.sheets || {};
}
async function getSheet(tool){
  if (W.demo){ const s = lsGet(tool); return s ? { ...s } : null }
  const r = await api('api/sheets?tool=' + tool);
  if (r._status !== 200) throw new Error(r.error || 'Could not load the sheet');
  return r.sheet;
}
async function saveSheet(tool, file, columns, rows){
  const at = new Date().toISOString();
  if (W.demo){ try{ localStorage.setItem(LS(tool), JSON.stringify({ file, columns, rows, at, by:'You (preview)' })) }catch(e){ throw new Error('This sheet is too big to keep in the preview.') } return { ok:true } }
  const body = JSON.stringify({ tool, file, columns, rows });
  if (body.length > 4e6) throw new Error('This sheet is too big (over 4 MB). Remove unused columns or split it.');
  const r = await api('api/sheets', { method:'POST', body });
  if (r._status !== 200) throw new Error(r.error || 'Could not save');
  return r;
}

/* ---------- leads: live from the Airtable Leads table; in a preview, kept in this browser ---------- */
const STAGES = ['New','Contacted','Discovery Scheduled','Discovery Done','Brief Received','Proposal in Progress','Proposal Sent','Negotiation','Won','Lost','Nurture'];
const DEMO_TEAM = [['recDemoGaurav00001','Gaurav Dasgupta'],['recDemoSaurav00001','Saurav Arya'],['recDemoMallika0001','Mallika Garg'],['recDemoTammana0001','Tammana Punjabi'],['recDemoKartik00001','Kartik Mallapur']].map(([id,name]) => ({ id, name, active:true }));
const demoLeads = () => { try{ return JSON.parse(localStorage.getItem('dc_leads')) || [] }catch(e){ return [] } };
const demoSave = l => { try{ localStorage.setItem('dc_leads', JSON.stringify(l)) }catch(e){} };
function demoOwner(o){ if (!o) return undefined; const list = Array.isArray(o) ? o : String(o).split(/[,&/]| and /i);
  const ids = list.map(x => String(x).trim().toLowerCase()).filter(Boolean).map(x => (DEMO_TEAM.find(t => t.id.toLowerCase() === x || t.name.toLowerCase() === x || t.name.split(' ')[0].toLowerCase() === x || (x === 'gd' && /gaurav/i.test(t.name))) || {}).id).filter(Boolean);
  return ids.length ? ids : undefined }
async function getLeads(){
  if (W.demo) return { leads: demoLeads(), team: DEMO_TEAM, stages: STAGES };
  const r = await api('api/leads'); if (r._status !== 200) throw new Error(r.error || 'Could not load leads'); return r;
}
async function leadAction(body){
  if (W.demo){
    const L = demoLeads(), today = new Date().toISOString().slice(0,10);
    const prep = f => { const o = { ...f }; Object.keys(o).forEach(k => (o[k] === '' || o[k] == null) && delete o[k]); if (o.Owner) o.Owner = demoOwner(o.Owner); if (!o.Owner) delete o.Owner;
      ['Estimated Value','Monthly Budget','Retainer Months'].forEach(k => { if (o[k] != null){ const n = num(o[k]); n == null ? delete o[k] : o[k] = n } });
      if (o.Stage){ const m = STAGES.find(x => x.toLowerCase() === String(o.Stage).toLowerCase()); m ? o.Stage = m : delete o.Stage } return o };
    if (body.action === 'add'){ const f = prep(body.fields); if (!f.Company && !f['Contact Name']) throw new Error('Add at least a company or a contact name.');
      const rec = { id:'recDemo' + Math.random().toString(36).slice(2,12), fields:{ Stage:'New', 'Date Received':today, Owner:[DEMO_TEAM[0].id], ...f } }; L.unshift(rec); demoSave(L); return { ok:true, lead:rec } }
    if (body.action === 'update'){ const r = L.find(x => x.id === body.id); if (!r) throw new Error('Lead not found');
      const f = prep(body.fields); Object.keys(body.fields).forEach(k => { if (body.fields[k] === '' || body.fields[k] == null) delete r.fields[k] }); Object.assign(r.fields, f); demoSave(L); return { ok:true, lead:r } }
    if (body.action === 'reach'){ const r = L.find(x => x.id === body.id); if (!r) throw new Error('Lead not found');
      const st = body.fields.status, nice = new Date().toLocaleDateString('en-IN', { day:'numeric', month:'short' });
      r.fields['Reach-out Status'] = st; r.fields['Last Reach-out'] = today;
      r.fields['Reach-out Notes'] = [`${nice}: ${st}${body.fields.channel ? ' (' + body.fields.channel + ')' : ''} — You (preview)`, r.fields['Reach-out Notes'] || ''].filter(Boolean).join('\n');
      const sg = r.fields.Stage || 'New';
      if (st === 'Not interested' && sg !== 'Won') r.fields.Stage = 'Lost'; else if (st === 'Meeting booked' && ['New','Contacted'].includes(sg)) r.fields.Stage = 'Discovery Scheduled'; else if (st !== 'Not contacted' && sg === 'New') r.fields.Stage = 'Contacted';
      demoSave(L); return { ok:true, lead:r } }
    if (body.action === 'import'){ const seen = new Set(L.map(r => `${(r.fields.Company||'').toLowerCase()}|${(r.fields['Contact Name']||'').toLowerCase()}`)); let added = 0, dupes = 0, blank = 0;
      body.rows.forEach(x => { const f = prep(x); if (!f.Company && !f['Contact Name']){ blank++; return } const k = `${(f.Company||'').toLowerCase()}|${(f['Contact Name']||'').toLowerCase()}`;
        if (seen.has(k)){ dupes++; return } seen.add(k); L.push({ id:'recDemo' + Math.random().toString(36).slice(2,12), fields:{ Stage:'New', 'Date Received':today, ...f } }); added++ });
      demoSave(L); return { ok:true, added, dupes, blank, failed:[] } }
  }
  const r = await api('api/leads', { method:'POST', body: JSON.stringify(body) });
  if (r._status !== 200) throw new Error(r.error || 'Could not save'); return r;
}

/* ---------- small helpers ---------- */
function ago(iso){
  if (!iso) return ''; const m = Math.round((Date.now() - new Date(iso)) / 60000);
  if (m < 1) return 'just now'; if (m < 60) return m + 'm ago'; const h = Math.round(m/60); if (h < 24) return h + 'h ago';
  const d = Math.round(h/24); if (d < 30) return d + 'd ago';
  return new Date(iso).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' });
}
function num(v){
  if (v == null || v === '') return null; if (typeof v === 'number') return v;
  let s = String(v).trim().replace(/₹|rs\.?|inr|,|\s/gi, ''); let neg = false;
  if (/^\(.*\)$/.test(s)){ neg = true; s = s.slice(1,-1) }
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return neg ? -parseFloat(s) : parseFloat(s);
}
const inr = n => n.toLocaleString('en-IN', { maximumFractionDigits: 0 });
let tT;
function toast(msg){
  let t = $('.toast'); if (!t){ t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role','status'); document.body.appendChild(t) }
  t.textContent = msg; t.classList.add('on'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('on'), 1800);
}
async function copy(text, label){
  try{ await navigator.clipboard.writeText(text) }
  catch(e){ const a = document.createElement('textarea'); a.value = text; a.style.position='fixed'; a.style.opacity='0'; document.body.appendChild(a); a.select(); try{ document.execCommand('copy') }catch(_){} a.remove() }
  toast(`Copied ${label || text}`);
}

/* ---------- page header ---------- */
function avatar(){ return `${W.demo?'<span class="demo">preview</span>':''}<button class="ava" id="ava" aria-label="Account">${esc((W.user?.name||'·').trim()[0].toUpperCase())}</button>` }
function toolHeader(id, extra=''){
  const t = TOOLS.find(x => x.id === id) || (id === 'reachout' ? REACHOUT : null);
  return `<header class="strip" data-big="${esc(t.name)}"><div class="top"><a class="pill" href="${ROOT}">${ico('back')}All tools</a><span class="sp"></span>${avatar()}</div>
  <h1>${esc(t.name)}</h1><p class="lede">${esc(t.sub)}</p></header>${extra}`;
}
document.addEventListener('click', e => {
  const m = $('#avaMenu');
  if (e.target.closest('#signoutBtn')) return signOut();
  if (e.target.closest('#ava')){
    if (m) return m.remove();
    const b = e.target.closest('#ava').getBoundingClientRect(), d = document.createElement('div');
    d.id = 'avaMenu'; d.className = 'avamenu'; d.style.top = (b.bottom + scrollY + 8) + 'px'; d.style.right = (innerWidth - b.right) + 'px';
    d.innerHTML = `<b>${esc(W.user?.name || 'You')}</b><span>${esc(W.demo ? 'Preview — uploads stay in this browser' : W.user?.email || '')}</span>${W.demo ? '' : '<button class="btn small line" id="signoutBtn">Sign out</button>'}`;
    document.body.appendChild(d); return;
  }
  if (m && !e.target.closest('#avaMenu')) m.remove();
});

/* ---------- line-item list for a sheet tool ---------- */
const RX = {
  title: /name|company|client|brand|project|lead|title|talent|freelancer|vendor|party|person|item|particular|description/i,
  status:/status|stage|health|state|priority|availability/i,
  money: /amount|value|total|budget|fee|rate|cost|revenue|paid|balance|price|invoice|payout|expense|income|₹|inr/i,
};
function listPage(toolId){
  const t = TOOLS.find(x => x.id === toolId);
  const S = { sheet:null, q:'', f:{}, sort:'', open:new Set(), shown:100 };
  const root = $('#app');
  root.innerHTML = toolHeader(toolId) + '<div class="loading">Loading…</div>';
  getSheet(toolId).then(sh => { S.sheet = sh; setup(); draw() }).catch(e => { root.innerHTML = toolHeader(toolId) + `<div class="blank"><h2>Couldn’t load this list</h2><p>${esc(e.message)}</p></div>` });

  let C;
  function setup(){
    if (!S.sheet) return;
    const { columns, rows } = S.sheet;
    const filled = i => rows.filter(r => r[i] != null && String(r[i]).trim() !== '').length;
    const idx = columns.map((c,i) => i);
    const title = idx.find(i => RX.title.test(columns[i]) && filled(i) > rows.length*.5) ?? 0;
    const status = idx.find(i => i !== title && RX.status.test(columns[i]) && filled(i));
    const isNum = i => { const v = rows.map(r => r[i]).filter(x => x != null && String(x).trim() !== ''); return v.length && v.filter(x => num(x) != null).length / v.length > .8 };
    const money = idx.filter(i => i !== title && RX.money.test(columns[i]) && isNum(i));
    const right = status != null ? status : money[0];
    const sub = idx.filter(i => i !== title && i !== right);
    const filters = idx.filter(i => i !== title).map(i => ({ i, vals:[...new Set(rows.map(r => String(r[i] ?? '').trim()).filter(Boolean))] }))
      .filter(x => !isNum(x.i) && x.vals.length >= 2 && x.vals.length <= 15 && filled(x.i) >= rows.length*.4)
      .sort((a,b) => (RX.status.test(columns[b.i]) - RX.status.test(columns[a.i])) || a.vals.length - b.vals.length).slice(0,3);
    C = { title, status, right, sub, money, filters, isNum };
  }
  function visible(){
    const { columns, rows } = S.sheet; const q = S.q.toLowerCase();
    let out = rows.map((r,i) => ({ r, i })).filter(({r}) => (!q || r.join(' ').toLowerCase().includes(q)) && Object.entries(S.f).every(([k,v]) => !v || String(r[k] ?? '').trim() === v));
    if (S.sort){ const [k, dir] = S.sort.split(':'), i = +k, n = C.isNum(i);
      out.sort((a,b) => { const x = a.r[i], y = b.r[i];
        if (n){ return ((num(y) ?? -Infinity) - (num(x) ?? -Infinity)) * (dir === 'asc' ? -1 : 1) }
        return String(x ?? '').localeCompare(String(y ?? ''), 'en', { numeric:true }) * (dir === 'desc' ? -1 : 1) }) }
    return out;
  }
  function draw(){
    if (!S.sheet){
      root.innerHTML = toolHeader(toolId) + `<div class="blank"><h2>Nothing here yet</h2><p>Upload an Excel sheet and every row will show up here as a simple line item.</p>
        <a class="btn" href="${ROOT}tools/upload.html?to=${toolId}">${ico('upload')}Upload a sheet</a></div>`; return }
    const { columns, rows, file, at, by } = S.sheet;
    const list = visible();
    const totals = C.money.slice(0,2).map(i => [columns[i], list.reduce((s,{r}) => s + (num(r[i]) || 0), 0)]);
    const sortOpts = columns.map((c,i) => C.isNum(i) ? `<option value="${i}:desc">${esc(c)} — high to low</option><option value="${i}:asc">${esc(c)} — low to high</option>` : `<option value="${i}:asc">${esc(c)} — A to Z</option>`).join('');
    root.innerHTML = toolHeader(toolId, `<div class="src">${ico('sheet','')}<span>From <b>${esc(file)}</b> · ${esc(ago(at))}${by ? ' by ' + esc(by) : ''}</span><a class="btn small ghost" href="${ROOT}tools/upload.html?to=${toolId}">${ico('upload')}Upload new</a></div>`) + `
      <div style="margin-top:20px"><label class="search">${ico('search')}<input id="q" type="search" placeholder="Search ${esc(t.name.toLowerCase())}" value="${esc(S.q)}" autocomplete="off" aria-label="Search"></label></div>
      <div class="bar">${C.filters.map(x => `<select class="sel ${S.f[x.i]?'on':''}" data-f="${x.i}" aria-label="Filter by ${esc(columns[x.i])}"><option value="">${esc(columns[x.i])}: all</option>${x.vals.map(v => `<option value="${esc(v)}" ${S.f[x.i]===v?'selected':''}>${esc(columns[x.i])}: ${esc(v)}</option>`).join('')}</select>`).join('')}
        <select class="sel ${S.sort?'on':''}" id="sort" aria-label="Sort"><option value="">Sheet order</option>${sortOpts}</select></div>
      <div class="summary"><b>${list.length}</b> of ${rows.length} ${rows.length===1?'row':'rows'}${totals.map(([c,v]) => ` · ${esc(c)} total <b>${inr(v)}</b>`).join('')}</div>
      <div class="rows items">${list.length ? list.slice(0, S.shown).map(({r,i}) => item(r,i)).join('') : '<div class="empty">No rows match.</div>'}</div>
      ${list.length > S.shown ? `<button class="btn line more" id="more">Show ${Math.min(100, list.length - S.shown)} more</button>` : ''}`;
  }
  function item(r, i){
    const { columns } = S.sheet;
    const val = k => (k == null || r[k] == null) ? '' : String(r[k]).trim();
    const subs = C.sub.map(val).filter(Boolean).slice(0,2).join(' · ');
    const rv = val(C.right);
    const right = rv ? (C.right === C.status ? `<span class="tag">${esc(rv)}</span>` : esc(C.isNum(C.right) && num(rv) != null ? inr(num(rv)) : rv)) : '';
    const open = S.open.has(i);
    return `<div class="item ${open?'open':''}"><button data-row="${i}" aria-expanded="${open}"><span class="t"><b>${esc(val(C.title) || 'Untitled')}</b>${subs?`<span>${esc(subs)}</span>`:''}</span><span class="r">${right}</span>${ico('chev','chev')}</button>
      ${open ? `<div class="detail"><dl class="kv">${columns.map((c,k) => val(k) ? `<dt>${esc(c)}</dt><dd>${esc(val(k))}</dd>` : '').join('')}</dl></div>` : '<div class="detail"></div>'}</div>`;
  }
  root.addEventListener('input', e => { if (e.target.id === 'q'){ S.q = e.target.value; S.shown = 100; const p = e.target.selectionStart; draw(); const i = $('#q'); i.focus(); i.setSelectionRange(p,p) } });
  root.addEventListener('change', e => {
    if (e.target.dataset.f != null){ S.f[e.target.dataset.f] = e.target.value; S.shown = 100; draw() }
    if (e.target.id === 'sort'){ S.sort = e.target.value; draw() }
  });
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-row]'); if (b){ const i = +b.dataset.row; S.open.has(i) ? S.open.delete(i) : S.open.add(i); draw(); return }
    if (e.target.closest('#more')){ S.shown += 100; draw() }
  });
}

window.DC = { STAGES, getLeads, leadAction, $, esc, ROOT, TOOLS, GROUPS, SHEET_TOOLS, ico, api, gate, W, toast, copy, toolHeader, avatar, signOut, sheetSummary, getSheet, saveSheet, listPage, ago, num, inr };
})();
