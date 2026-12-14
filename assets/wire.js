/* Dost& Co toolkit — shared helpers: tool registry, icons, mascot, sign-in gate, toast, copy. */
(function(){
const $ = (s, r=document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ROOT = document.currentScript.src.replace(/assets\/wire\.js.*$/, '');

/* ---------- the catalogue: one entry per tool ---------- */
const TOOLS = [
  { id:'finance',  name:'Financial dashboard', sub:'Revenue, margins, cash in and out', group:'Run the business', icon:'rupee',  status:'next' },
  { id:'leads',    name:'Leads',               sub:'Every pitch, from first call to won', group:'Win work',        icon:'target', status:'next' },
  { id:'projects', name:'Live projects',       sub:'What’s in production and what’s due', group:'Do the work',     icon:'layers', status:'next' },
  { id:'talent',   name:'Talent',              sub:'Our bench of freelancers and studios', group:'Do the work',     icon:'people', status:'next' },
  { id:'brand',    name:'Brand kit',           sub:'Logo, colours and type, ready to copy', group:'Brand',          icon:'swatch', status:'live', yellow:true },
  { id:'pitch',    name:'Pitch deck creator',  sub:'Turn a brief into an on-brand deck', group:'Brand',             icon:'deck',   status:'next', yellow:true },
];
const GROUPS = ['Run the business','Win work','Do the work','Brand'];

const ICON = {
  rupee:'<path d="M6 4h12M6 9h12M14.5 4c3 0 4 2.5 4 5s-2 5-6 5H7l8 6"/>',
  target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5 9-5z"/><path d="m3 13 9 5 9-5"/>',
  people:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14.6c3 .2 5 1.9 5.5 5"/>',
  swatch:'<path d="M4 4h6v14a3 3 0 0 1-6 0z"/><path d="m10 8 4.5-4.5 4 4L10 16"/><path d="M10 20h10v-6h-3.5"/><circle cx="7" cy="17.5" r=".6" fill="currentColor"/>',
  deck:'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v4M8 20h8M7 12l3-3 2 2 4-4"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  back:'<path d="m15 18-6-6 6-6"/>',
  pin:'<path d="M9 4h6l-1 6 3 3H7l3-3z"/><path d="M12 13v7"/>',
  arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',
  copy:'<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/>',
  down:'<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
};
const ico = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]||''}</svg>`;

/* ---------- mascot ---------- */
const K = '#1E1E1C', EYE = '#EDBE58', COL = '#5633F5';
const EARS = (a,b) => `<path d="${a}" fill="${K}"/><path d="${b}" fill="${K}"/>`;
function cat(pose='sit', cls='cat'){
  const P = {
    sit: `<svg viewBox="0 0 120 140" class="${cls}" aria-hidden="true"><path d="M86 122c24-4 28-32 12-46" stroke="${K}" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M36 132c-9-36 4-64 24-64s33 28 24 64z" fill="${K}"/><ellipse cx="47" cy="131" rx="10" ry="5.5" fill="${K}"/><ellipse cx="73" cy="131" rx="10" ry="5.5" fill="${K}"/>${EARS('M35 42 37 12 59 29Z','M85 42 83 12 61 29Z')}<circle cx="60" cy="51" r="27" fill="${K}"/><rect x="42" y="48" width="13" height="4.5" rx="2.25" fill="${EYE}"/><rect x="65" y="48" width="13" height="4.5" rx="2.25" fill="${EYE}"/></svg>`,
    sleep: `<svg viewBox="0 0 150 96" class="${cls}" aria-hidden="true"><path d="M126 70c12 18-30 26-62 18" stroke="${K}" stroke-width="9" fill="none" stroke-linecap="round"/><ellipse cx="82" cy="64" rx="50" ry="25" fill="${K}"/>${EARS('M25 50 22 26 41 41Z','M55 43 62 22 66 46Z')}<circle cx="43" cy="61" r="22" fill="${K}"/><path d="M32 61q4 4 9 0M46 61q4 4 9 0" stroke="${EYE}" stroke-width="2.6" fill="none" stroke-linecap="round"/><text x="72" y="30" font-family="Space Mono,monospace" font-size="20" fill="${COL}">z</text><text x="88" y="16" font-family="Space Mono,monospace" font-size="14" fill="${COL}">z</text></svg>`,
    walk: `<svg viewBox="0 0 170 112" class="${cls}" aria-hidden="true"><path d="M42 50c-20-6-24-32-8-42" stroke="${K}" stroke-width="9" fill="none" stroke-linecap="round"/><rect x="50" y="60" width="10" height="40" rx="5" fill="${K}"/><rect x="68" y="58" width="10" height="38" rx="5" fill="${K}"/><rect x="100" y="58" width="10" height="40" rx="5" fill="${K}"/><rect x="118" y="60" width="10" height="38" rx="5" fill="${K}"/><ellipse cx="88" cy="56" rx="48" ry="21" fill="${K}"/>${EARS('M118 30 116 6 133 21Z','M148 30 152 6 137 21Z')}<circle cx="134" cy="41" r="21" fill="${K}"/><rect x="136" y="37" width="11" height="4" rx="2" fill="${EYE}"/></svg>`,
    yay: `<svg viewBox="0 0 140 150" class="${cls}" aria-hidden="true"><g transform="translate(10 12)"><path d="M86 122c24-4 28-32 12-46" stroke="${K}" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M36 132c-9-36 4-64 24-64s33 28 24 64z" fill="${K}"/><path d="M42 90 22 58M78 90 98 58" stroke="${K}" stroke-width="11" stroke-linecap="round"/><circle cx="22" cy="56" r="7.5" fill="${K}"/><circle cx="98" cy="56" r="7.5" fill="${K}"/><ellipse cx="47" cy="131" rx="10" ry="5.5" fill="${K}"/><ellipse cx="73" cy="131" rx="10" ry="5.5" fill="${K}"/>${EARS('M35 42 37 12 59 29Z','M85 42 83 12 61 29Z')}<circle cx="60" cy="51" r="27" fill="${K}"/><path d="M44 51q5.5-8 11 0M65 51q5.5-8 11 0" stroke="${EYE}" stroke-width="3.4" fill="none" stroke-linecap="round"/></g><path d="M14 30l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="${COL}"/><path d="M128 70l2 4.5 4.5 2-4.5 2-2 4.5-2-4.5-4.5-2 4.5-2z" fill="${COL}"/></svg>`,
    peek: `<svg viewBox="0 0 160 84" class="${cls}" aria-hidden="true">${EARS('M50 46 52 10 78 32Z','M110 46 108 10 82 32Z')}<circle cx="80" cy="62" r="34" fill="${K}"/><rect x="57" y="56" width="16" height="5" rx="2.5" fill="${EYE}"/><rect x="87" y="56" width="16" height="5" rx="2.5" fill="${EYE}"/><ellipse cx="46" cy="80" rx="15" ry="8" fill="${K}"/><ellipse cx="114" cy="80" rx="15" ry="8" fill="${K}"/></svg>`,
  };
  return P[pose] || P.sit;
}

/* ---------- api + sign-in gate ---------- */
async function api(path, opts={}){
  const r = await fetch(ROOT + path, { credentials:'same-origin', cache:'no-store', ...opts, headers:{ 'Content-Type':'application/json', ...(opts.headers||{}) } });
  const ct = r.headers.get('content-type') || '';
  if (!ct.includes('json')) { const e = new Error('no-api'); e.noApi = true; throw e }
  const b = await r.json(); b._status = r.status; return b;
}
const W = { user:null, demo:false };
/* resolves with the signed-in user; shows the sign-in screen first if needed.
   With no server (a preview), runs in demo mode. */
function gate(){
  return new Promise(async resolve => {
    try{
      const a = await api('api/auth');
      if (a._status === 200){ W.user = a.user; return resolve(W.user) }
      showLogin(a, resolve);
    }catch(e){ W.demo = true; W.user = { name:'Demo', email:'' }; resolve(W.user) }
  });
}
function showLogin(opts, done){
  const L = document.createElement('div'); L.className = 'login on';
  L.innerHTML = `<div class="box">${cat('peek','peek')}<div class="card">
    <img src="${ROOT}assets/brand/wordmark-ink.png" alt="Dost& Co" style="height:44px">
    <h2>Toolkit</h2><p class="lede" style="margin:0 0 6px">Sign in with your Dost& Co email.</p>
    <div id="gbtn" style="margin-top:12px"></div>
    <form id="pwForm" ${opts.passwordLogin === false ? 'hidden' : ''}>
      <div class="fld"><label for="lgEmail">Work email</label><input id="lgEmail" type="email" autocomplete="email" required placeholder="you@dostandco.in"></div>
      <div class="fld"><label for="lgPass">Team password</label><input id="lgPass" type="password" autocomplete="current-password" required></div>
      <button class="btn" style="width:100%;justify-content:center;margin-top:16px">Sign in</button>
    </form><div class="err" id="lgErr"></div></div></div>`;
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

/* ---------- toast + copy ---------- */
let tT;
function toast(msg){
  let t = $('.toast'); if (!t){ t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role','status'); document.body.appendChild(t) }
  t.textContent = msg; t.classList.add('on'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('on'), 1600);
}
async function copy(text, label){
  try{ await navigator.clipboard.writeText(text) }
  catch(e){ const a = document.createElement('textarea'); a.value = text; a.style.position='fixed'; a.style.opacity='0'; document.body.appendChild(a); a.select(); try{ document.execCommand('copy') }catch(_){} a.remove() }
  toast(`Copied ${label || text}`);
}

/* ---------- standard header for a tool page ---------- */
function toolHeader(id){
  const t = TOOLS.find(x => x.id === id);
  return `<div class="top"><a class="back" href="${ROOT}">${ico('back')}Toolkit</a><span class="sp"></span>${W.demo?'<span class="demo">preview</span>':''}<button class="ava" id="ava" title="${esc(W.user?.email||'')}">${esc((W.user?.name||'·').trim()[0].toUpperCase())}</button></div>
  <div class="eyebrow">${esc(t.group)}</div><h1>${esc(t.name)}</h1><p class="lede">${esc(t.sub)}</p>`;
}
document.addEventListener('click', e => {
  const m = $('#avaMenu');
  if (e.target.closest('#signoutBtn')) return signOut();
  if (e.target.closest('#ava')){
    if (m) return m.remove();
    const b = e.target.closest('#ava').getBoundingClientRect(), d = document.createElement('div');
    d.id = 'avaMenu'; d.className = 'avamenu'; d.style.top = (b.bottom + scrollY + 8) + 'px'; d.style.right = (innerWidth - b.right) + 'px';
    d.innerHTML = `<b>${esc(W.user?.name || 'You')}</b><span>${esc(W.demo ? 'Preview — no sign-in here' : W.user?.email || '')}</span>${W.demo ? '' : '<button class="btn small" id="signoutBtn">Sign out</button>'}`;
    document.body.appendChild(d); return;
  }
  if (m && !e.target.closest('#avaMenu')) m.remove();
});

window.DC = { $, esc, ROOT, TOOLS, GROUPS, ico, cat, api, gate, W, toast, copy, toolHeader, signOut };
})();
