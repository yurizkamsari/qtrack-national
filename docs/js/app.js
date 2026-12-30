/* UNESA Q-TRACK NATIONAL | app.js: kerangka aplikasi, navigasi, login, dan notifikasi */
'use strict';
const CFG = window.QTRACK_CONFIG || {};
const NAV = [['Ringkasan', ['dashboard', 'mywork']], ['Data akreditasi', ['database', 'programs', 'agencies', 'history']], ['Pelaksanaan', ['tracking', 'calendar', 'mentoring', 'progress', 'tasks', 'warning', 'documents']], ['Pelaporan dan sistem', ['reports', 'users', 'system']]];
const canShow = k => !P[k].show || P[k].show();
const root = () => $('#app');

function shell() {
  const me = Store.me, k = Store.adapter.kind, logo = setting('identity').logo;
  root().innerHTML = show(h`<a class="skip" href="#view">Lewati menu</a>
  <aside id="side"><div class="brand">${logo ? h`<img src="${logo}" alt="">` : h`<i aria-hidden="true">Q</i>`}<div><b>Q-TRACK NATIONAL</b><span>BPM Universitas Negeri Surabaya</span></div></div>
    <nav aria-label="Menu utama">${NAV.map(([g, l]) => h`<h2>${g}</h2>${l.filter(canShow).map(p => h`<a href="#${p}" data-nav="${p}">${ico(P[p].icon)}<span>${P[p].title}</span></a>`)}`)}</nav></aside><div id="scrim" data-act="menu"></div>
  <div id="main"><header id="top"><button class="icon-btn menu" data-act="menu" aria-label="Buka menu">${ico('menu')}</button>
    <div class="gs"><label class="sr" for="gsearch">Pencarian global</label>${ico('search')}<input id="gsearch" type="search" placeholder="Cari prodi, SK, agenda, tugas, dokumen" autocomplete="off"><div id="gres" hidden></div></div>
    ${k === 'claude' && raw('<claude-people></claude-people><claude-share></claude-share>')}
    <button class="icon-btn bellb" data-act="notif" aria-label="Notifikasi">${ico('bell')}<b id="nbadge" hidden></b></button>
    <button class="me" data-act="me"><i aria-hidden="true">${me.full_name.replace(/^(Dr|Prof|Drs|Dra)\.?\s+/i, '').split(/\s+/).slice(0, 2).map(x => x[0]).join('')}</i><span><b>${me.full_name}</b><small>${ROLES[me.role][0]}</small></span></button></header>
    ${k === 'demo' && h`<div class="demo"><b>Data simulasi.</b> Seluruhnya fiktif dan tidak tersimpan. <label>Coba sebagai <select id="demo-role">${Object.entries(ROLES).map(([r, v]) => opt(r, v[0], me.role))}</select></label> ${btn('Keluar dari simulasi', 'demo-off', { kind: 'ghost' })}</div>`}
    <main id="view" tabindex="-1"></main></div>`);
  $('#gsearch').addEventListener('input', gsearch); $('#gsearch').addEventListener('focus', gsearch);
  $('#demo-role')?.addEventListener('change', e => { UI.state = {}; Store.adapter.as(e.target.value); shell(); render(); });
}
let raf = 0; const refresh = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (Store.me && $('#view')) render(true); }); };
Store.onchange = refresh;

function render(soft) {
  const v = $('#view'); if (!v) return;
  const hash = decodeURIComponent(location.hash.slice(1)) || (['program'].includes(Store.me.role) ? 'mywork' : 'dashboard'), [key, id] = hash.startsWith('prodi-') ? ['program', hash.slice(6)] : [hash in P ? hash : 'dashboard'];
  const page = canShow(key) ? key : 'dashboard', act = document.activeElement, fid = act && v.contains(act) ? act.id : null, pos = fid && 'selectionStart' in act ? act.selectionStart : null, same = UI.route === hash, y = $('#main').scrollTop, opened = same ? $$('details.grp', v).map(d => d.open) : null;
  if (!same) { UI.state.program && (UI.state.program.tab = UI.navTab || UI.state.program.tab); }
  killCharts(); UI.route = hash;
  try { v.innerHTML = show(P[page].render(id)); } catch (e) { console.error(e); v.innerHTML = show(empty('Halaman ini gagal ditampilkan', e.message, btn('Muat ulang tampilan', 'reload'))); }
  if (opened) $$('details.grp', v).forEach((d, i) => { if (i < opened.length) d.open = opened[i]; });
  drawCharts(); document.title = `${P[page].title} | Q-TRACK NATIONAL`; $$('[data-nav]').forEach(a => a.toggleAttribute('aria-current', a.dataset.nav === (page === 'program' ? 'database' : page))); $$('[aria-current]').forEach(a => a.setAttribute('aria-current', 'page'));
  if (fid) { const e = document.getElementById(fid); e?.focus({ preventScroll: true }); if (pos != null) try { e.setSelectionRange(pos, pos); } catch { /* jenis input tanpa kursor */ } }
  $('#main').scrollTop = same ? y : 0; if (!same) document.body.classList.remove('nav');
  const n = alerts().filter(x => x.unread).length, b = $('#nbadge'); b.hidden = !n; b.textContent = n > 99 ? '99+' : n;
}
// ---------- Notifikasi: tersimpan + pengingat yang dihitung langsung ----------
function alerts() { return memo('alerts:' + Store.me.id, () => {
  const t = today(), me = Store.me, ext = ['program', 'faculty'].includes(me.role), rem = setting('reminders').days.map(Number), out = T('notifications').map(n => ({ id: n.id, type: n.type, title: n.title, body: n.body, at: n.created_at, link: n.link, unread: !n.read_at }));
  for (const k of T('tasks')) if (k.status !== 'Completed' && k.deadline && (ext || k.pic_id === me.id || k.mentor_id === me.id)) { const d = diffDays(k.deadline, t); if (d < 0 || rem.includes(d)) out.push({ type: d < 0 ? 'Tugas terlambat' : 'Tenggat mendekat', title: k.title, body: `${progName(k.program_id)}, ${daysText(d)}`, at: t, act: ['task', k.id], unread: true }); }
  for (const e of T('calendar_events')) if (e.status === 'Terjadwal' && (e.date === t || e.date === addDays(t, 1)) && (ext || e.team.includes(me.id) || e.pic_id === me.id)) out.push({ type: 'Pengingat kegiatan', title: e.title, body: `${e.date === t ? 'Hari ini' : 'Besok'} ${e.start_time}`, at: t, act: ['event', e.id], unread: true });
  return out.sort((a, b) => String(b.at).localeCompare(String(a.at))); }); }
A.notif = () => { const l = alerts(); Modal.open('Notifikasi', l.length ? h`<ul class="rows notif">${l.slice(0, 80).map(n => h`<li class="${n.unread ? 'new' : ''}"><button class="lnk" data-act="${n.act ? n.act[0] : 'notif-go'}" data-id="${n.act ? n.act[1] : n.id}"><b>${n.type}</b><span>${n.title}</span><small>${n.body}</small></button></li>`)}</ul>` : h`<p class="muted">Belum ada notifikasi.</p>`, l.some(n => n.id && n.unread) && btn('Tandai semua dibaca', 'notif-read')); };
A['notif-go'] = async id => { const n = get('notifications', id); Modal.closeAll(); if (!n.read_at) await run(() => Store.save('notifications', { id, read_at: new Date().toISOString() })); if (n.link) location.hash = n.link; };
A['notif-read'] = async () => { for (const n of T('notifications').filter(x => !x.read_at)) if (!(await run(() => Store.save('notifications', { id: n.id, read_at: new Date().toISOString() })))) break; Modal.closeAll(); };
// ---------- Pencarian global ----------
function gsearch() { const q = $('#gsearch').value.trim().toLowerCase(), box = $('#gres'); if (q.length < 2) { box.hidden = true; return; }
  const m = s => String(s || '').toLowerCase().includes(q), take = (l, f) => l.filter(f).slice(0, 5);
  const g = [['Program studi', take(T('study_programs'), p => m(`${p.code} ${p.level} ${p.name}`)).map(p => h`<a href="#prodi-${p.id}">${p.level} ${p.name}<small>${p.code}, ${facCode(p.faculty_id)}</small></a>`)], ['Riwayat akreditasi', take(T('accreditation_history'), r => m(r.sk_number)).map(r => h`<button data-act="hist-view" data-id="${r.id}">${r.sk_number}<small>${progName(r.program_id)}, ${r.rank}</small></button>`)], ['Agenda', take(T('calendar_events'), e => m(e.title)).map(e => h`<button data-act="event" data-id="${e.id}">${e.title}<small>${fmtDate(e.date)}</small></button>`)], ['Tugas', take(T('tasks'), k => m(k.title)).map(k => h`<button data-act="task" data-id="${k.id}">${k.title}<small>${progName(k.program_id)}</small></button>`)], ['Dokumen', take(T('documents'), d => m(d.title)).map(d => h`<button data-act="doc" data-id="${d.id}">${d.title}<small>${d.type}</small></button>`)], ['Pengguna', take(T('users'), u => m(u.full_name)).map(u => h`<a href="#users">${u.full_name}<small>${ROLES[u.role][0]}</small></a>`)]].filter(x => x[1].length);
  box.innerHTML = show(g.length ? g.map(([t, l]) => h`<h3>${t}</h3>${l}`) : h`<p class="muted">Tidak ada hasil untuk "${q}".</p>`); box.hidden = false; }
// ---------- Aksi umum ----------
A.menu = () => document.body.classList.toggle('nav');
A.close = () => Modal.close(); A.reload = () => render();
A.tab = k => { const [p, t] = k.split(':'), s = st(p); s[['tasks', 'calendar'].includes(p) ? 'view' : 'tab'] = t; render(); };
A.sort = k => { const i = k.lastIndexOf(':'), id = k.slice(0, i), n = +k.slice(i + 1), s = UI.tables[id]; if (s.sort === n) s.dir = -s.dir; else { s.sort = n; s.dir = 1; } redraw(); };
A.page = k => { const i = k.lastIndexOf(':'), s = UI.tables[k.slice(0, i)]; s.page = Math.max(0, s.page + +k.slice(i + 1)); redraw(); };
const redraw = () => Modal.stack.length ? null : render();
A['clear-filter'] = p => { const s = st(p); for (const k of Object.keys(s)) if (!['tab', 'view', 'month', 'year', 'by', 'r', 'status'].includes(k)) delete s[k]; render(); };
A['chart-table'] = id => { const s = st('chart:' + id); s.table = !s.table; render(); };
A['chart-png'] = id => run(() => { const x = UI.charts[id]; return Export.save(x.title + '.png', Export.dataUrlBlob(chartPng(x.def, x.title))); });
A.me = () => { const me = Store.me, k = Store.adapter.kind; Modal.open('Profil pengguna', kv([['Nama', me.full_name], ['Email', me.email], ['Peran', ROLES[me.role][0]], ['Kewenangan', ROLES[me.role][1]], ['Penyimpanan', Store.adapter.label]]), h`${!me.virtual && k !== 'demo' && btn('Ubah profil', 'me-edit', { icon: 'edit' })}${k !== 'demo' && btn('Buka mode simulasi', 'demo-on')}${k === 'supabase' && h`${btn('Ganti kata sandi', 'me-pass', { icon: 'lock' })}${btn('Keluar', 'logout')}`}`); };
A['me-edit'] = () => openForm({ title: 'Ubah profil', value: Store.me, fields: [{ k: 'full_name', l: 'Nama lengkap', req: 1 }, { k: 'phone', l: 'Telepon' }], onSave: async v => { Store.me = await Store.save('users', { id: Store.me.id, ...v }); Modal.closeAll(); shell(); render(); } });
A.logout = async () => { await Store.adapter.signOut(); location.hash = ''; location.reload(); };
A['demo-on'] = () => { Modal.closeAll(); UI.back = Store.me ? { adapter: Store.adapter, data: Store.data, me: Store.me } : null; startDemo(); };
A['demo-off'] = () => { const b = UI.back; UI.back = null; UI.state = {}; location.hash = 'dashboard'; Store.me = null; if (!b) return boot(); Object.assign(Store, b); Store.touch(); shell(); render(); };
async function startDemo() { UI.state = {}; Store.adapter = new DemoAdapter(); Store.data = Object.fromEntries(TABLES.map(t => [t, new Map()])); // data asli tidak tersentuh
  await Store.adapter.start(); shell(); location.hash = 'dashboard'; render(); }

document.addEventListener('click', e => {
  if (!e.target.closest('.gs')) { const b = $('#gres'); if (b) b.hidden = true; }
  const el = e.target.closest('[data-act]'); if (el) { e.preventDefault(); if (el.closest('#gres')) $('#gres').hidden = true; const f = A[el.dataset.act]; if (f) f(el.dataset.id || undefined, el, e); else console.error('Aksi tidak dikenal:', el.dataset.act); return; }
  if (e.target.closest('dialog a[href^="#"]')) Modal.closeAll(); if (e.target.closest('#gres a')) $('#gres').hidden = true;
});
const onFilter = e => { const k = e.target.dataset?.f; if (!k) return; const i = k.lastIndexOf('.'), pg = k.slice(0, i), s = st(pg); s[k.slice(i + 1)] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; for (const t in UI.tables) UI.tables[t].page = 0; clearTimeout(UI.deb); UI.deb = setTimeout(render, e.target.type === 'search' ? 220 : 0); };
document.addEventListener('input', e => e.target.type === 'search' && onFilter(e)); document.addEventListener('change', e => { if (e.target.id === 'restore') { const f = e.target.files[0]; if (f) run(() => restoreBackup(f)); return; } e.target.type !== 'search' && onFilter(e); });
document.addEventListener('dragstart', e => { const a = e.target.closest?.('[data-task]'); if (a) { e.dataTransfer.setData('text/plain', a.dataset.task); e.dataTransfer.effectAllowed = 'move'; } });
document.addEventListener('dragover', e => { const z = e.target.closest?.('[data-drop]'); if (z) { e.preventDefault(); $$('.over').forEach(x => x !== z && x.classList.remove('over')); z.classList.add('over'); } });
document.addEventListener('drop', e => { const z = e.target.closest?.('[data-drop]'); $$('.over').forEach(x => x.classList.remove('over')); if (z) { e.preventDefault(); const id = e.dataTransfer.getData('text/plain'), k = get('tasks', id); if (k && k.status !== z.dataset.drop) run(() => Store.save('tasks', { id, status: z.dataset.drop }), 'Status tugas: ' + z.dataset.drop); } });
addEventListener('hashchange', () => Store.me && render());

// ---------- Layar masuk ----------
function screen(body) { root().innerHTML = show(h`<main class="gate"><section><p class="gt">Q-TRACK NATIONAL</p><h1>Akreditasi nasional UNESA dalam satu sistem</h1><p>Badan Penjaminan Mutu, Universitas Negeri Surabaya</p></section><section>${body}</section></main>`); }
function loginScreen(mode = 'in', msg) {
  const t = { in: ['Masuk', 'Masuk'], up: ['Aktifkan akun', 'Daftar'], reset: ['Atur ulang kata sandi', 'Kirim tautan'], set: ['Buat kata sandi baru', 'Simpan kata sandi'] }[mode];
  screen(h`<form id="login"><h2>${t[0]}</h2>${mode === 'up' && h`<p class="note">Gunakan email yang sudah didaftarkan administrator. Tautan konfirmasi akan dikirim ke email tersebut.</p>`}<p class="err" role="alert" ${raw(msg ? '' : 'hidden')}>${msg}</p>${mode !== 'set' && h`<div class="field"><label for="em">Email</label><input id="em" type="email" required autocomplete="username"></div>`}${mode !== 'reset' && h`<div class="field"><label for="pw">Kata sandi</label><input id="pw" type="password" required minlength="8" autocomplete="${mode === 'in' ? 'current-password' : 'new-password'}">${mode !== 'in' && h`<small>Minimal 8 karakter</small>`}</div>`}<button class="btn primary">${t[1]}</button><p class="alt">${mode === 'in' ? h`<button type="button" data-go="up">Aktifkan akun</button><button type="button" data-go="reset">Lupa kata sandi</button><button type="button" data-act="demo-on">Coba mode simulasi</button>` : h`<button type="button" data-go="in">Kembali ke halaman masuk</button>`}</p></form>`);
  $$('[data-go]').forEach(b => b.onclick = () => loginScreen(b.dataset.go));
  $('#login').onsubmit = async e => { e.preventDefault(); const b = $('#login .primary'), er = $('#login .err'); b.disabled = true; er.hidden = true; try {
    const a = Store.adapter, em = $('#em')?.value.trim(), pw = $('#pw')?.value;
    if (mode === 'up') { await a.signUp(em, pw); return loginScreen('in', 'Pendaftaran diterima. Buka email Anda untuk konfirmasi, lalu masuk.'); } if (mode === 'reset') { await a.resetPassword(em); return loginScreen('in', 'Bila email terdaftar, tautan pengaturan ulang sudah dikirim.'); }
    if (mode === 'set') { await a.setPassword(pw); location.hash = ''; } else await a.signIn(em, pw); if (await a.start()) { shell(); render(); }
  } catch (x) { er.textContent = x.message; er.hidden = false; } b.disabled = false; };
}
A['me-pass'] = () => openForm({ title: 'Ganti kata sandi', fields: [{ k: 'pw', l: 'Kata sandi baru', t: 'password', req: 1, hint: 'Minimal 8 karakter' }], onSave: async v => { if (v.pw.length < 8) throw new Error('Kata sandi minimal 8 karakter.'); await Store.adapter.setPassword(v.pw); toast('Kata sandi diganti.'); } });
function requestScreen() { screen(h`<form id="req"><h2>Minta akses</h2><p class="note">Aplikasi ini khusus tim BPM. Pemilik aplikasi perlu menyetujui akun Anda dan menentukan perannya.</p><p class="err" role="alert" hidden></p><div class="field"><label for="rn">Nama lengkap</label><input id="rn" required></div><div class="field"><label for="re">Email</label><input id="re" type="email" required></div><button class="btn primary">Kirim permintaan</button><p class="alt"><button type="button" data-act="demo-on">Coba mode simulasi</button></p></form>`);
  $('#req').onsubmit = async e => { e.preventDefault(); try { await Store.adapter.requestAccess($('#rn').value.trim(), $('#re').value.trim()); screen(h`<h2>Permintaan terkirim</h2><p>Halaman ini terbuka otomatis setelah akun Anda disetujui.</p>`); } catch { const er = $('#req .err'); er.textContent = 'Permintaan belum terkirim. Mintalah akses Contributor kepada pemilik aplikasi, lalu coba lagi.'; er.hidden = false; } }; }

async function boot() {
  const hot = window.claude?.hot; const d = hot?.data; if (d?.draft) UI.draft = d.draft; if (d?.state) UI.state = d.state; hot?.snapshot?.(() => ({ state: UI.state, draft: Modal.stack.length && UI.live ? UI.live() : null }));
  Export.init().catch(() => {}).then(() => Store.me && refresh());
  Store.data = Object.fromEntries(TABLES.map(t => [t, new Map()]));
  if (CFG.supabaseUrl && CFG.supabaseAnonKey) {
    await Export.lib('vendor/supabase.js'); const a = Store.adapter = new SupabaseAdapter(CFG);
    a.sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') setTimeout(() => loginScreen('set')); });
    try { if (/type=recovery/.test(location.hash)) return loginScreen('set'); if (await a.start()) { shell(); render(); } else loginScreen(); } catch (e) { loginScreen('in', e.message); }
  } else if (window.claude) {
    screen(h`<h2>Memuat database</h2><p class="muted">Menghubungkan ke data BPM.</p>`); const a = Store.adapter = new ClaudeAdapter(); let on = null;
    Store.onchange = () => { if (Store.adapter !== a) return refresh(); const r = Store.me?.id + Store.me?.role; if (Store.me && on !== r) { on = r; shell(); render(); } else if (Store.me) refresh(); };
    try { await a.start(); if (!Store.me) requestScreen(); else { on = Store.me.id + Store.me.role; shell(); render(); } } catch (e) { screen(h`<h2>Data belum dapat dibuka</h2><p>${e.message}</p><p>${btn('Coba mode simulasi', 'demo-on', { kind: 'primary' })}</p>`); }
  } else startDemo();
}
boot();
