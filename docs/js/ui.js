/* UNESA Q-TRACK NATIONAL | ui.js: komponen tampilan (ikon, tabel, formulir, dialog, grafik) */
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ICONS = {
  dash: 'M3 3h8v10H3zM13 3h8v6h-8zM13 11h8v10h-8zM3 15h8v6H3z', db: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
  book: 'M4 5a2 2 0 0 1 2-2h14v15H6a2 2 0 0 0-2 2zM4 20a2 2 0 0 0 2 1h14v-3', agency: 'M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6', history: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2',
  track: 'M5 6h14M5 12h9M5 18h5M3 6h.01M3 12h.01M3 18h.01M18 15l3 3-3 3', cal: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4', mentor: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a6 6 0 0 1 12 0v1M16 3.5a4 4 0 0 1 0 7M18 14.5a6 6 0 0 1 4 5.5v1',
  progress: 'M4 20V10M10 20V4M16 20v-7M22 20H2', task: 'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9', warn: 'M12 3l10 18H2zM12 10v5M12 18h.01', doc: 'M6 3h8l5 5v13H6zM14 3v5h5M9 13h7M9 17h7',
  report: 'M4 4h16v16H4zM8 16v-4M12 16V8M16 16v-6', work: 'M3 8h18v12H3zM8 8V5h8v3M3 13h18', users: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0', gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2-1-1-3-2 .3-1.600-1.600.3-2-3-1-1 2h-2.400l-1-2-3 1 .3 2L6 8.300 4 8l-1 3 2 1v1l-2 1 1 3 2-.3 1.600 1.600-.3 2 3 1 1-2h2.400l1 2 3-1-.3-2 1.600-1.600 2 .3 1-3-2-1z',
  bell: 'M6 9a6 6 0 0 1 12 0c0 7 3 7 3 9H3c0-2 3-2 3-9M10 21h4', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5', menu: 'M4 6h16M4 12h16M4 18h16', x: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  down: 'M12 4v11M7 11l5 5 5-5M4 20h16', up: 'M12 16V5M7 9l5-5 5 5M4 20h16', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', check: 'M5 12l5 5 9-10', lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4', table: 'M3 5h18v14H3zM3 10h18M9 5v14', image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4' };
const ico = (n, c = '') => raw(`<svg class="ico ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`);

const UI = { state: {}, charts: {}, pending: [], tables: {}, forms: {}, draft: null };
/** Status filter per halaman; bertahan selama aplikasi terbuka. */
const st = (page, def = {}) => { const s = UI.state[page] ??= {}; for (const k in def) if (!(k in s)) s[k] = def[k]; return s; };

// ---------- Elemen kecil ----------
const btn = (label, act, { id = '', icon, kind = '', extra = '', title } = {}) => h`<button type="button" class="btn ${kind}" data-act="${act}" data-id="${id}" ${raw(extra)} ${raw(title ? `title="${esc(title)}"` : '')}>${icon && ico(icon)}${label && h`<span>${label}</span>`}</button>`;
const iconBtn = (icon, act, id, label) => h`<button type="button" class="icon-btn" data-act="${act}" data-id="${id}" aria-label="${label}" title="${label}">${ico(icon)}</button>`;
const chip = (text, color, solid) => h`<span class="chip ${solid ? 'solid' : ''}" style="--c:${color}">${text}</span>`;
const rankChip = (r, expired) => r ? chip(expired ? `${r} (kedaluwarsa)` : r, expired ? '#c92a2a' : RANK_COLOR[rankGroup(r)]) : h`<span class="muted">Belum ada data</span>`;
const ewsChip = e => chip(EWS[e.key][0], EWS[e.key][1], e.key === 'merah');
const STATUS_COLOR = { 'To Do': '#5b6577', 'In Progress': '#1550a8', 'Under Review': '#8c4bc4', Completed: '#2b8a3e', Overdue: '#c92a2a', Terjadwal: '#1550a8', Selesai: '#2b8a3e', 'Perlu dijadwal ulang': '#b56b00', Dibatalkan: '#8a93a3',
  Belum: '#5b6577', Berjalan: '#1550a8', Sebagian: '#b56b00', Siap: '#2b8a3e', Baru: '#1550a8', 'Perlu revisi': '#c92a2a', Disetujui: '#2b8a3e', Terbuka: '#b56b00', 'Menjadi tugas': '#1550a8', Draf: '#5b6577', Final: '#2b8a3e', Aktif: '#2b8a3e', Nonaktif: '#8a93a3', Tinggi: '#c92a2a', Sedang: '#b56b00', Rendah: '#5b6577' };
const stChip = s => chip(s, STATUS_COLOR[s] || '#5b6577');
const verChip = v => v ? chip('Terverifikasi', '#2b8a3e') : chip('Belum diverifikasi', '#b56b00');
const bar = (v, label) => v == null ? h`<span class="muted">Belum ada</span>` : h`<div class="bar" role="img" aria-label="${label || 'Progress'} ${v} persen"><i style="width:${Math.min(100, v)}%"></i><b>${nfmt(v)}%</b></div>`;
const progLink = id => get('study_programs', id) ? h`<a href="#prodi-${id}">${progName(id)}</a>` : h`<span class="muted">Umum</span>`;
const empty = (title, text, action) => h`<div class="empty"><strong>${title}</strong><p>${text}</p>${action}</div>`;
const panel = (title, body, { tools, cls = '', note } = {}) => h`<section class="panel ${cls}"><header><h2>${title}</h2>${tools && h`<div class="tools">${tools}</div>`}</header>${note && h`<p class="note">${note}</p>`}${body}</section>`;
const pageHead = (title, sub, tools) => h`<div class="page-head"><div><h1>${title}</h1><p>${sub}</p></div><div class="tools">${tools}</div></div>`;
const tabs = (page, list, cur) => h`<nav class="tabs" role="tablist">${list.map(([k, l]) => h`<button role="tab" aria-selected="${k === cur ? 'true' : 'false'}" data-act="tab" data-id="${page}:${k}">${l}</button>`)}</nav>`;
const kv = list => h`<dl class="kv">${list.filter(Boolean).map(([k, v]) => h`<div><dt>${k}</dt><dd>${v == null || v === '' ? '-' : v}</dd></div>`)}</dl>`;
const lines = s => (s || '').split('\n').map(x => x.trim()).filter(Boolean);
const para = s => s ? h`<div class="pre">${s}</div>` : h`<span class="muted">-</span>`;
const link = (url, label = 'Buka tautan') => safeUrl(url) ? h`<a href="${url}" target="_blank" rel="noopener">${label}</a>` : '';

// ---------- Filter ----------
const opt = (v, l, cur) => h`<option value="${v}" ${raw(String(v) === String(cur ?? '') ? 'selected' : '')}>${l}</option>`;
const sel = (key, label, cur, list) => h`<label class="f"><span>${label}</span><select id="f-${key.replace('.', '-')}" data-f="${key}">${list.map(([v, l]) => opt(v, l, cur))}</select></label>`;
const FILTERS = {
  year: s => ['Tahun', uniq([new Date().getFullYear(), ...achievementYears()]).sort((a, b) => b - a).map(y => [y, y])],
  faculty: () => ['Fakultas', [['', 'Semua fakultas'], ...T('faculties').filter(f => f.active).sort(by('code')).map(f => [f.id, f.code])]],
  level: () => ['Jenjang', [['', 'Semua jenjang'], ...LEVELS.map(l => [l, l])]],
  agency: () => ['Lembaga', [['', 'Semua lembaga'], ...T('accreditation_agencies').sort(by('abbr')).map(a => [a.id, a.abbr])]],
  rank: () => ['Status', [['', 'Semua status'], ...RANK_GROUPS.map(r => [r, r]), ['Belum ada data', 'Belum ada data']]],
  program: () => ['Program studi', [['', 'Semua prodi'], ...T('study_programs').sort(by(p => p.name + p.level)).map(p => [p.id, `${p.level} ${p.name}`])]],
  mentor: () => ['Pendamping', [['', 'Semua pendamping'], ...bpmTeam().map(u => [u.id, u.full_name])]],
  etype: () => ['Jenis kegiatan', [['', 'Semua jenis'], ...Object.keys(EVENT_TYPES).map(t => [t, t])]] };
const bpmTeam = () => T('users').filter(u => u.active && ['super', 'admin', 'secretary', 'mentor'].includes(u.role)).sort(by('full_name'));
const filters = (page, keys, extra) => { const s = st(page); return h`<div class="filters">${keys.map(k => k === 'q'
  ? h`<label class="f grow"><span>Cari</span><input id="f-${page}-q" type="search" data-f="${page}.q" value="${s.q || ''}" placeholder="Ketik kata kunci"></label>`
  : (([l, o]) => sel(`${page}.${k}`, l, s[k], o))(FILTERS[k](s)))}${extra}${keys.some(k => k !== 'year' && s[k]) && btn('Hapus filter', 'clear-filter', { id: page, kind: 'ghost' })}</div>`; };

// ---------- Tabel: urut, halaman, tumpuk pada layar kecil ----------
/** cols: [{l:label, v:nilai untuk urut, r:render, cls}] */
function table(id, cols, rows, { size = 25, blank = 'Tidak ada data untuk filter ini.', sort } = {}) {
  const s = UI.tables[id] ??= { page: 0, sort: null, dir: 1 };
  if (!rows.length) return h`<div class="empty small"><p>${blank}</p></div>`;
  if (s.sort != null && cols[s.sort]) rows = rows.slice().sort(by(cols[s.sort].v, s.dir)); else if (sort) rows = rows.slice().sort(sort);
  const pages = Math.ceil(rows.length / size); s.page = Math.min(s.page, pages - 1);
  const cell = (c, r) => c.r ? c.r(r) : c.v(r) ?? '-';
  return h`<div class="scroll"><table class="stack"><thead><tr>${cols.map((c, i) => h`<th class="${c.cls}" aria-sort="${s.sort === i ? (s.dir > 0 ? 'ascending' : 'descending') : 'none'}">${c.v ? h`<button data-act="sort" data-id="${id}:${i}">${c.l}</button>` : c.l}</th>`)}</tr></thead>
    <tbody>${rows.slice(s.page * size, (s.page + 1) * size).map(r => h`<tr>${cols.map(c => h`<td class="${c.cls}" data-l="${c.l}">${cell(c, r)}</td>`)}</tr>`)}</tbody></table></div>
    ${pages > 1 && h`<div class="pager">${btn('', 'page', { id: `${id}:-1`, icon: 'left', kind: 'ghost', title: 'Halaman sebelumnya' })}<span>Halaman ${s.page + 1} dari ${pages}, ${rows.length} baris</span>${btn('', 'page', { id: `${id}:1`, icon: 'right', kind: 'ghost', title: 'Halaman berikutnya' })}</div>`}`;
}

// ---------- Dialog dan pemberitahuan ----------
function toast(msg, bad) { const e = document.createElement('div'); e.className = 'toast' + (bad ? ' bad' : ''); e.setAttribute('role', bad ? 'alert' : 'status'); e.textContent = msg; $('#toasts').append(e); setTimeout(() => e.remove(), bad ? 8000 : 3500); }
const Modal = {
  stack: [],
  open(title, body, foot, { wide, onclose } = {}) {
    const d = document.createElement('dialog'); d.className = 'modal' + (wide ? ' wide' : '');
    d.innerHTML = show(h`<div class="m-head"><h2>${title}</h2><button type="button" class="icon-btn" data-act="close" aria-label="Tutup">${ico('x')}</button></div><div class="m-body">${body}</div>${foot && h`<div class="m-foot">${foot}</div>`}`);
    document.body.append(d); d.addEventListener('close', () => { d.remove(); this.stack = this.stack.filter(x => x !== d); onclose?.(); }); d.showModal(); this.stack.push(d); return d;
  },
  close() { this.stack[this.stack.length - 1]?.close(); }, closeAll() { [...this.stack].reverse().forEach(d => d.close()); } };
const ask = (title, text, { ok = 'Lanjutkan', danger, list } = {}) => new Promise(res => {
  let v = false; const d = Modal.open(title, h`<p>${text}</p>${list && h`<ul class="list">${list.map(x => h`<li>${x}</li>`)}</ul>`}`, h`<button type="button" class="btn ghost" data-act="close">Kembali</button><button type="button" class="btn ${danger ? 'danger' : 'primary'}" id="ask-ok">${ok}</button>`, { onclose: () => res(v) });
  $('#ask-ok', d).onclick = () => { v = true; d.close(); }; });
const run = async (f, okMsg) => { try { const r = await f(); if (okMsg) toast(okMsg); return r ?? true; } catch (e) { console.error(e); toast(e.message || 'Terjadi kesalahan.', true); return false; } };

// ---------- Formulir ----------
/** fields: {k,l,t:type,o:options,req,full,hint,when} */
function field(f, v) {
  const id = 'fld-' + f.k, val = v ?? f.d ?? '', a = raw(`id="${id}" name="${f.k}" ${f.req ? 'required' : ''} ${f.min != null ? `min="${f.min}"` : ''} ${f.max != null ? `max="${f.max}"` : ''} ${f.ph ? `placeholder="${esc(f.ph)}"` : ''}`);
  const o = typeof f.o === 'function' ? f.o() : f.o || [], os = o.map(x => Array.isArray(x) ? x : [x, x]);
  const inp = { textarea: () => h`<textarea ${a} rows="${f.rows || 3}">${val}</textarea>`,
    select: () => h`<select ${a}>${!f.req || val === '' ? opt('', f.none || 'Pilih', val) : ''}${os.map(([x, l]) => opt(x, l, val))}</select>`,
    multi: () => h`<div class="checks" id="${id}">${os.length ? os.map(([x, l]) => h`<label><input type="checkbox" name="${f.k}" value="${x}" ${raw((val || []).includes(x) ? 'checked' : '')}>${l}</label>`) : h`<span class="muted">Belum ada pilihan</span>`}</div>`,
    check: () => h`<label class="switch"><input type="checkbox" ${a} ${raw(val ? 'checked' : '')}><span>${f.cl || 'Ya'}</span></label>`,
    file: () => h`<input type="file" ${a} accept="${f.accept || ''}">`, info: () => h`<div class="info">${val}</div>` }[f.t]?.() || h`<input type="${f.t || 'text'}" ${a} value="${val}" ${raw(f.t === 'number' ? 'step="any" inputmode="decimal"' : '')}>`;
  return h`<div class="field ${f.full || ['textarea', 'multi', 'info'].includes(f.t) ? 'full' : ''}"><label for="${id}">${f.l}${f.req && h`<em> wajib</em>`}</label>${inp}${f.hint && h`<small>${f.hint}</small>`}</div>`;
}
function readForm(form, fields) {
  const o = {};
  for (const f of fields) { if (f.t === 'info') continue; const e = form.elements[f.k];
    if (f.t === 'multi') o[f.k] = $$(`input[name="${f.k}"]:checked`, form).map(x => x.value);
    else if (f.t === 'check') o[f.k] = e.checked; else if (f.t === 'file') o[f.k] = e.files[0] || null;
    else if (f.t === 'number') o[f.k] = e.value === '' ? null : Number(e.value); else o[f.k] = e.value.trim() === '' ? null : e.value.trim(); }
  return o;
}
/** Buka formulir dalam dialog. onSave boleh async; dialog menutup hanya bila berhasil. */
function openForm({ title, fields, value = {}, onSave, submit = 'Simpan', intro, wide, extra }) {
  fields = fields.filter(Boolean);
  if (UI.draft?.title === title) { value = { ...value, ...UI.draft.values }; UI.draft = null; toast('Isian yang belum tersimpan dipulihkan.'); }
  const d = Modal.open(title, h`<form id="form" novalidate>${intro && h`<p class="note">${intro}</p>`}<div class="grid">${fields.map(f => field(f, value[f.k]))}</div>${extra}<p class="err" role="alert" hidden></p></form>`,
    h`<button type="button" class="btn ghost" data-act="close">Batal</button><button type="submit" form="form" class="btn primary">${submit}</button>`, { wide });
  const form = $('form', d), err = $('.err', d), go = $('.m-foot .primary', d); form.id = 'form' + Modal.stack.length; go.setAttribute('form', form.id);
  UI.live = () => ({ title, values: readForm(form, fields.filter(f => f.t !== 'file')) });
  form.addEventListener('submit', async e => {
    e.preventDefault(); err.hidden = true;
    const bad = fields.find(f => f.req && f.t !== 'info' && (f.t === 'multi' ? !$$(`input[name="${f.k}"]:checked`, form).length : !form.elements[f.k].value)) || fields.find(f => !['multi', 'info'].includes(f.t) && !form.elements[f.k].checkValidity());
    if (bad) { err.textContent = bad.req && !form.elements[bad.k]?.value ? `${bad.l} wajib diisi.` : `Isian ${bad.l} belum sesuai format.`; err.hidden = false; form.elements[bad.k]?.focus?.(); return; }
    go.disabled = true; const t = go.textContent; go.textContent = 'Menyimpan';
    try { const r = await onSave(readForm(form, fields), d); if (r !== false) d.close(); } catch (x) { console.error(x); err.textContent = x.message; err.hidden = false; err.scrollIntoView({ block: 'nearest' }); }
    go.disabled = false; go.textContent = t;
  });
  return d;
}

// ---------- Grafik (Chart.js). Setiap grafik punya tampilan tabel dan unduhan PNG ----------
const NAVY = '#0b2a5b', BLUE = '#1550a8';
/** def: {type:'bar'|'line'|'doughnut', labels, series:[{name,data,color|colors}], stacked, horizontal, unit, max} */
function chart(id, title, def, { note, height = 260, cls = '' } = {}) {
  const s = st('chart:' + id), total = sum(def.series, x => sum(x.data)), has = total > 0;
  if (has && !s.table) UI.pending.push([id, title, def]);
  UI.charts[id] = { ...(UI.charts[id] || {}), title, def };
  const body = !has ? h`<div class="empty small"><p>Belum ada data untuk ditampilkan.</p></div>`
    : s.table ? h`<div class="scroll"><table><thead><tr><th>${def.axis || 'Kategori'}</th>${def.series.map(x => h`<th class="num">${x.name}</th>`)}</tr></thead><tbody>${def.labels.map((l, i) => h`<tr><td>${l}</td>${def.series.map(x => h`<td class="num">${nfmt(x.data[i])}</td>`)}</tr>`)}</tbody></table></div>`
      : h`<div class="chart" style="height:${def.horizontal ? Math.max(140, def.labels.length * 30 + 50) : height}px"><canvas id="c-${id}" role="img" aria-label="${title}"></canvas></div>`;
  return panel(title, body, { note, cls, tools: has && h`${iconBtn(s.table ? 'report' : 'table', 'chart-table', id, s.table ? 'Lihat grafik' : 'Lihat tabel')}${!s.table && Export.ready() && iconBtn('image', 'chart-png', id, 'Unduh PNG')}` });
}
function chartConfig(def, title, print) {
  const pie = def.type === 'doughnut', font = { family: getComputedStyle(document.body).fontFamily, size: 12 };
  const val = { grid: { color: '#e9ecf1' }, border: { display: false }, ticks: { precision: 0, color: '#4a5468', font }, beginAtZero: true, max: def.max, stacked: !!def.stacked }, cat = { grid: { display: false }, ticks: { color: '#1b2436', font, autoSkip: !def.horizontal }, stacked: !!def.stacked };
  return { type: def.type, data: { labels: def.labels, datasets: def.series.map(s => ({ label: s.name, data: s.data, backgroundColor: s.colors || s.color || BLUE, borderColor: def.type === 'line' ? s.color || BLUE : '#fff', borderWidth: def.type === 'line' ? 2 : pie ? 2 : def.stacked ? { right: def.horizontal ? 2 : 0, top: def.horizontal ? 0 : 2 } : 0,
    borderRadius: def.type === 'bar' && !def.stacked ? 4 : 0, maxBarThickness: 34, pointRadius: 4, tension: 0 })) },
    options: { responsive: !print, maintainAspectRatio: false, animation: false, indexAxis: def.horizontal ? 'y' : 'x', cutout: pie ? '62%' : undefined, interaction: { mode: pie ? 'nearest' : 'index', intersect: pie, axis: def.horizontal ? 'y' : 'x' },
      scales: pie ? {} : def.horizontal ? { x: val, y: cat } : { x: cat, y: val },
      plugins: { legend: { display: pie || def.series.length > 1, position: pie ? 'right' : 'top', align: pie ? 'center' : 'start', labels: { boxWidth: 12, boxHeight: 12, color: '#1b2436', font,
        ...(pie ? { generateLabels: c => def.labels.map((l, i) => ({ text: `${l}: ${nfmt(def.series[0].data[i])}`, fillStyle: def.series[0].colors[i], strokeStyle: '#fff', index: i, hidden: !c.getDataVisibility(i) })) } : {}) } },
        title: { display: !!print, text: title, color: NAVY, font: { ...font, size: 16, weight: 600 }, align: 'start', padding: { bottom: 14 } },
        tooltip: { callbacks: { label: c => { const v = pie ? c.parsed : def.horizontal ? c.parsed.x : c.parsed.y; return ` ${pie ? c.label : c.dataset.label}: ${nfmt(v)}${def.unit || ''}${pie ? ` (${nfmt(pct(v, sum(def.series[0].data)))}%)` : ''}`; } } } } },
    plugins: [{ id: 'bg', beforeDraw: c => { if (!print) return; c.ctx.save(); c.ctx.fillStyle = '#fff'; c.ctx.fillRect(0, 0, c.width, c.height); c.ctx.restore(); } },
      { id: 'labels', afterDatasetsDraw: c => { if (pie || def.type === 'line' && def.series.length > 1 || def.stacked && def.labels.length > 14) return; const x = c.ctx; x.save(); x.font = `600 12px ${font.family}`; x.fillStyle = '#1b2436';
        const last = c.data.datasets.length - 1; if (!def.stacked && c.data.datasets.length > 1) { x.restore(); return; }
        def.labels.forEach((_, i) => { let v = 0, el; c.data.datasets.forEach((d, k) => { if (c.isDatasetVisible(k)) { v += Number(d.data[i] || 0); const e = c.getDatasetMeta(k).data[i]; if (!el || (def.horizontal ? e.x > el.x : e.y < el.y)) el = e; } });
          if (!el || !v) return; const t = nfmt(v) + (def.unit || ''); if (def.horizontal) { x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(t, Math.min(el.x + 6, c.width - x.measureText(t).width - 2), el.y); } else { x.textAlign = 'center'; x.textBaseline = 'bottom'; x.fillText(t, el.x, el.y - 5); } }); x.restore(); } }] };
}
function drawCharts() {
  for (const [id, title, def] of UI.pending) { const c = $('#c-' + id); if (!c || !window.Chart) continue; const cfg = chartConfig(def, title); if (!def.horizontal && def.type !== 'doughnut') cfg.options.layout = { padding: { top: 18 } }; else if (def.horizontal) cfg.options.layout = { padding: { right: 40 } }; UI.charts[id].inst = new Chart(c, cfg); }
  UI.pending = [];
}
const killCharts = () => { for (const k in UI.charts) { UI.charts[k].inst?.destroy(); delete UI.charts[k].inst; } UI.pending = []; };
/** Render grafik ke PNG resolusi tinggi di luar layar. */
function chartPng(def, title, w = 1100, ht = 560) {
  const c = document.createElement('canvas'); c.width = w; c.height = ht; const cfg = chartConfig(def, title, true); cfg.options.layout = { padding: { top: 16, right: 46, bottom: 12, left: 12 } }; cfg.options.devicePixelRatio = 2;
  const i = new Chart(c, cfg), url = c.toDataURL('image/png'); i.destroy(); return url;
}
