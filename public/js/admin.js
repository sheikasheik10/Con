// STRATA admin — reads and writes the local SQLite database through /api/admin/*
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => (n == null ? '—' : '$' + Math.round(n).toLocaleString('en-US'));
const when = (s) => {
  const d = new Date(String(s).replace(' ', 'T') + 'Z');
  return isNaN(d) ? esc(s) : d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const KEY = 'strata:admin';
let token = (() => { try { return sessionStorage.getItem(KEY) || ''; } catch { return ''; } })();
const saveToken = (t) => { token = t; try { t ? sessionStorage.setItem(KEY, t) : sessionStorage.removeItem(KEY); } catch { /* ignore */ } };

async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/api/admin/login') { logout(); throw new Error('Signed out'); }
  if (!res.ok) throw Object.assign(new Error('Request failed'), { data });
  return data;
}

let tt;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2600); }

// ---------- auth ----------
$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('#loginErr').textContent = '';
  try {
    const { token: t } = await api('/api/admin/login', { method: 'POST', body: { password: e.target.password.value } });
    saveToken(t);
    start();
  } catch (err) {
    $('#loginErr').textContent = err.data?.errors?.password || err.data?.errors?._ || 'Could not sign in.';
  }
});
function logout() { saveToken(''); $('#app').hidden = true; $('#login').hidden = false; }
$('#logout').addEventListener('click', logout);

// ---------- views ----------
let view = 'overview';
let cache = {};
const TITLES = { overview: 'Overview', inquiries: 'Inquiries', viewings: 'Viewings', quotes: 'Quotes', properties: 'Properties', subscribers: 'Subscribers' };

$('#sideNav').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-view]');
  if (b) show(b.dataset.view);
});

async function refreshBadges() {
  try {
    const o = await api('/api/admin/overview');
    cache.overview = o;
    for (const el of $$('[data-badge]')) el.textContent = o.counts[el.dataset.badge] || '';
    return o;
  } catch { return null; }
}

async function show(v) {
  view = v;
  $$('#sideNav button').forEach((b) => b.classList.toggle('is-on', b.dataset.view === v));
  $('#viewTitle').textContent = TITLES[v];
  $('#topActions').innerHTML = '';
  $('#view').innerHTML = '<p class="muted">Loading…</p>';
  try { await RENDER[v](); } catch (err) { if (err.message !== 'Signed out') $('#view').innerHTML = '<p class="err">Could not load data.</p>'; }
}

const statusSelect = (table, row) => `
  <select class="status" data-v="${row.status}" data-table="${table}" data-id="${row.id}" aria-label="Status">
    ${['new', 'contacted', 'closed'].map((s) => `<option value="${s}" ${row.status === s ? 'selected' : ''}>${s[0].toUpperCase() + s.slice(1)}</option>`).join('')}
  </select>`;
const delBtn = (table, id) => `<button class="btn btn--ghost btn--sm btn--danger" data-del="${table}" data-id="${id}">Delete</button>`;

function table(cols, rows, empty = 'Nothing here yet. Submissions from the website appear here.') {
  if (!rows.length) return `<div class="panel"><p class="empty">${empty}</p></div>`;
  return `<div class="panel"><div class="table-wrap"><table>
    <thead><tr>${cols.map((c) => `<th>${c}</th>`).join('')}</tr></thead>
    <tbody>${rows.join('')}</tbody></table></div></div>`;
}

function searchBox(onInput) {
  $('#topActions').insertAdjacentHTML('afterbegin', '<input type="search" id="q" placeholder="Search…" aria-label="Search" />');
  $('#q').addEventListener('input', (e) => onInput(e.target.value.trim().toLowerCase()));
}
function csvButton(name, rows) {
  $('#topActions').insertAdjacentHTML('beforeend', '<button class="btn btn--ghost" id="csv">Export CSV</button>');
  $('#csv').addEventListener('click', () => {
    if (!rows.length) return toast('Nothing to export');
    const keys = Object.keys(rows[0]);
    const csv = [keys.join(','), ...rows.map((r) => keys.map((k) => `"${String(r[k] ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: `strata-${name}.csv` });
    a.click();
    URL.revokeObjectURL(a.href);
  });
}
const match = (q, ...f) => !q || f.some((x) => String(x ?? '').toLowerCase().includes(q));

const RENDER = {
  async overview() {
    const o = await refreshBadges();
    const c = o.counts;
    $('#view').innerHTML = `
      <div class="kpis">
        <div class="kpi kpi--accent"><p>Quote pipeline</p><p>${o.pipeline >= 1e6 ? '$' + (o.pipeline / 1e6).toFixed(1) + 'M' : o.pipeline >= 1e3 ? '$' + Math.round(o.pipeline / 1e3) + 'K' : money(o.pipeline)}</p><small>upper estimates, all quotes</small></div>
        <div class="kpi"><p>Inquiries</p><p>${c.inquiries}</p><small>${c.inquiriesNew} new</small></div>
        <div class="kpi"><p>Viewings</p><p>${c.viewings}</p><small>${c.viewingsNew} new</small></div>
        <div class="kpi"><p>Quotes</p><p>${c.quotes}</p><small>${c.quotesNew} new</small></div>
        <div class="kpi"><p>Subscribers</p><p>${c.subscribers}</p><small>${c.properties} listings live</small></div>
      </div>
      <div class="panel"><h2>Latest activity</h2>
      ${o.recent.length ? `<div class="table-wrap"><table><tbody>${o.recent.map((r) => `
        <tr><td><span class="kind kind--${r.kind}">${r.kind}</span></td>
        <td><b>${esc(r.name)}</b><span class="sub">${esc(r.email)}</span></td>
        <td>${esc(r.detail || '—')}</td><td class="muted">${when(r.created_at)}</td>
        <td><span class="pill">${esc(r.status)}</span></td></tr>`).join('')}</tbody></table></div>`
        : '<p class="empty">No activity yet. Submit the contact form on the website to see it here.</p>'}</div>`;
  },

  async inquiries() {
    const { items } = await api('/api/admin/inquiries');
    const draw = (q = '') => {
      $('#view').innerHTML = table(['Received', 'Contact', 'Interest', 'Message', 'Status', ''],
        items.filter((r) => match(q, r.name, r.email, r.company, r.message, r.interest)).map((r) => `
        <tr><td class="muted">${when(r.created_at)}</td>
        <td><b>${esc(r.name)}</b><span class="sub"><a href="mailto:${esc(r.email)}">${esc(r.email)}</a></span><span class="sub">${esc(r.phone)} ${r.company ? '· ' + esc(r.company) : ''}</span></td>
        <td>${esc(r.interest || '—')}<span class="sub">${esc(r.budget || '')}</span></td>
        <td class="msg">${esc(r.message)}</td>
        <td>${statusSelect('inquiries', r)}</td><td><div class="row-actions">${delBtn('inquiries', r.id)}</div></td></tr>`));
    };
    searchBox(draw); csvButton('inquiries', items); draw();
  },

  async viewings() {
    const { items } = await api('/api/admin/viewings');
    const draw = (q = '') => {
      $('#view').innerHTML = table(['Requested', 'Property', 'Visitor', 'Slot', 'Status', ''],
        items.filter((r) => match(q, r.name, r.email, r.property_title)).map((r) => `
        <tr><td class="muted">${when(r.created_at)}</td>
        <td>${r.property_slug ? `<a href="/#property/${esc(r.property_slug)}" target="_blank" rel="noopener">${esc(r.property_title)}</a>` : '<span class="muted">Deleted listing</span>'}</td>
        <td><b>${esc(r.name)}</b><span class="sub"><a href="mailto:${esc(r.email)}">${esc(r.email)}</a></span><span class="sub">${esc(r.phone)}</span></td>
        <td><b>${esc(r.date)}</b><span class="sub">${esc(r.time || '')}</span></td>
        <td>${statusSelect('viewings', r)}</td><td><div class="row-actions">${delBtn('viewings', r.id)}</div></td></tr>`));
    };
    searchBox(draw); csvButton('viewings', items); draw();
  },

  async quotes() {
    const { items } = await api('/api/admin/quotes');
    const draw = (q = '') => {
      $('#view').innerHTML = table(['Received', 'Contact', 'Project', 'Estimate', 'Status', ''],
        items.filter((r) => match(q, r.name, r.email, r.project_type)).map((r) => `
        <tr><td class="muted">${when(r.created_at)}</td>
        <td><b>${esc(r.name)}</b><span class="sub"><a href="mailto:${esc(r.email)}">${esc(r.email)}</a></span><span class="sub">${esc(r.phone)}</span></td>
        <td><b style="text-transform:capitalize">${esc(r.project_type)}</b><span class="sub">${Number(r.area).toLocaleString('en-US')} sq ft · ${r.floors} floor(s) · ${esc(r.finish)} · ${esc(r.timeline)}</span></td>
        <td>${money(r.estimate_low)} – ${money(r.estimate_high)}</td>
        <td>${statusSelect('quotes', r)}</td><td><div class="row-actions">${delBtn('quotes', r.id)}</div></td></tr>`));
    };
    searchBox(draw); csvButton('quotes', items); draw();
  },

  async subscribers() {
    const { items } = await api('/api/admin/subscribers');
    const draw = (q = '') => {
      $('#view').innerHTML = table(['Email', 'Subscribed', ''], items.filter((r) => match(q, r.email)).map((r) => `
        <tr><td><a href="mailto:${esc(r.email)}">${esc(r.email)}</a></td><td class="muted">${when(r.created_at)}</td>
        <td><div class="row-actions">${delBtn('subscribers', r.id)}</div></td></tr>`), 'No subscribers yet.');
    };
    searchBox(draw); csvButton('subscribers', items); draw();
  },

  async properties() {
    const { items } = await api('/api/admin/properties');
    cache.properties = items;
    $('#topActions').innerHTML = '<button class="btn" id="newProp">+ New property</button>';
    $('#newProp').addEventListener('click', () => openEditor());
    const draw = (q = '') => {
      $('#view').innerHTML = table(['', 'Property', 'Type', 'Price', 'Size', 'Flags', ''],
        items.filter((r) => match(q, r.title, r.city, r.location)).map((r) => `
        <tr><td><img class="thumb" src="${esc(r.cover)}" alt="" /></td>
        <td><b>${esc(r.title)}</b><span class="sub">${esc(r.location)}, ${esc(r.city)}</span></td>
        <td style="text-transform:capitalize">${esc(r.type)}<span class="sub">${r.status === 'offplan' ? 'Off-plan' : r.status === 'rent' ? 'For rent' : 'For sale'}</span></td>
        <td>${money(r.price)}${r.status === 'rent' ? '<span class="sub">/ month</span>' : ''}</td>
        <td>${r.beds} bd · ${r.baths} ba<span class="sub">${Number(r.area).toLocaleString('en-US')} sq ft</span></td>
        <td>${r.featured ? '<span class="pill pill--on">Featured</span> ' : ''}${r.published ? '<span class="pill">Live</span>' : '<span class="pill">Hidden</span>'}</td>
        <td><div class="row-actions"><button class="btn btn--ghost btn--sm" data-edit="${r.id}">Edit</button>${delBtn('properties', r.id)}</div></td></tr>`), 'No properties yet.');
    };
    searchBox(draw); draw();
  },
};

// status change + delete + edit (delegated)
$('#view').addEventListener('change', async (e) => {
  const s = e.target.closest('select.status');
  if (!s) return;
  await api(`/api/admin/${s.dataset.table}/${s.dataset.id}`, { method: 'PATCH', body: { status: s.value } });
  s.dataset.v = s.value;
  toast('Status updated');
  refreshBadges();
});
$('#view').addEventListener('click', async (e) => {
  const d = e.target.closest('[data-del]');
  if (d) {
    if (!confirm('Delete this record permanently?')) return;
    await api(`/api/admin/${d.dataset.del}/${d.dataset.id}`, { method: 'DELETE' });
    toast('Deleted');
    show(view);
    refreshBadges();
    return;
  }
  const ed = e.target.closest('[data-edit]');
  if (ed) openEditor(cache.properties.find((p) => p.id === Number(ed.dataset.edit)));
});

// ---------- property editor ----------
const modal = $('#propModal');
const form = $('#propForm');
let editing = null;
function openEditor(p = null) {
  editing = p;
  form.reset();
  $('#propErr').textContent = '';
  $$('.fld.bad', form).forEach((f) => f.classList.remove('bad'));
  $('#propModalTitle').textContent = p ? 'Edit property' : 'New property';
  if (p) {
    for (const [k, v] of Object.entries(p)) {
      const el = form.elements[k];
      if (!el) continue;
      if (el.type === 'checkbox') el.checked = !!v;
      else el.value = Array.isArray(v) ? v.join('\n') : v ?? '';
    }
  }
  modal.showModal();
}
modal.addEventListener('click', (e) => { if (e.target.closest('[data-close]') || e.target === modal) modal.close(); });
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(form);
  const body = Object.fromEntries(fd);
  body.featured = form.elements.featured.checked;
  body.published = form.elements.published.checked;
  $$('.fld.bad', form).forEach((f) => f.classList.remove('bad'));
  try {
    await api(editing ? `/api/admin/properties/${editing.id}` : '/api/admin/properties', { method: editing ? 'PUT' : 'POST', body });
    modal.close();
    toast(editing ? 'Property updated' : 'Property created');
    show('properties');
  } catch (err) {
    const errs = err.data?.errors || {};
    for (const k of Object.keys(errs)) form.elements[k]?.closest('.fld')?.classList.add('bad');
    $('#propErr').textContent = Object.values(errs).join(' ') || 'Could not save.';
  }
});

// ---------- boot ----------
async function start() {
  $('#login').hidden = true;
  $('#app').hidden = false;
  await show('overview');
}
if (token) start();
