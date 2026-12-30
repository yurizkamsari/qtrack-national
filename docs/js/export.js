/* UNESA Q-TRACK NATIONAL | export.js: Excel, CSV, PDF, PNG, ICS, dan pembacaan berkas impor */
'use strict';
const Export = {
  downloads: undefined,
  ready() { return Store.adapter?.kind === 'supabase' || !window.claude || !!this.downloads; },
  async init() { if (window.claude) this.downloads = await window.claude.use('downloads'); },
  async save(name, blob) {
    name = name.replace(/[^\p{L}\p{N} ._-]+/gu, ' ').replace(/\s+/g, ' ').trim();
    if (window.claude) { if (!this.downloads) throw new Error('Unduhan tidak tersedia untuk akun ini.'); try { await this.downloads.save({ filename: name, data: blob }); } catch (e) { if (/declin|cancel|denied/i.test(e.code + e.message)) return; throw new Error('Berkas belum terunduh: ' + (e.message || e.code)); } return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2e4);
  },
  lib(src) { return this['l:' + src] ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete this['l:' + src]; no(new Error('Komponen ekspor gagal dimuat. Coba lagi.')); }; document.head.append(s); }); },
  async excel() { await this.lib('vendor/exceljs.min.js'); return new ExcelJS.Workbook(); },
  async pdf(o) { await this.lib('vendor/jspdf.umd.min.js'); await this.lib('vendor/jspdf.plugin.autotable.min.js'); return new jspdf.jsPDF({ unit: 'mm', format: 'a4', ...o }); },

  /** rep: {title, period, cols:[{l,x:nilai}], rows, source, charts:[{title,def}], summary:[[k,v]]} */
  async xlsx(rep) {
    const wb = await this.excel(); wb.creator = 'UNESA Q-TRACK NATIONAL'; wb.created = new Date();
    const ws = wb.addWorksheet('Laporan', { views: [{ state: 'frozen', ySplit: 6 }], pageSetup: { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '6:6' } });
    const n = Math.max(rep.cols.length, 2);
    ws.addRow([rep.title]).font = { bold: true, size: 14, color: { argb: 'FF0B2A5B' } };
    ws.addRow([setting('identity').unit]); ws.addRow([`Periode: ${rep.period}`]); ws.addRow([`Dibuat: ${fmtTs(new Date())} | ${demoTag()}Sumber: ${rep.source}`]); ws.addRow([]);
    for (let i = 1; i < 5; i++) ws.mergeCells(i, 1, i, n);
    const hd = ws.addRow(rep.cols.map(c => c.l)); hd.eachCell(c => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B2A5B' } }; c.alignment = { vertical: 'middle', wrapText: true }; });
    for (const r of rep.rows) { const row = ws.addRow(rep.cols.map(c => { const v = c.x(r); return c.date && v ? new Date(v.slice(0, 10) + 'T00:00:00Z') : v ?? ''; })); rep.cols.forEach((c, i) => { const k = row.getCell(i + 1); k.alignment = { vertical: 'top', wrapText: true }; if (c.date) k.numFmt = 'dd-mm-yyyy'; if (c.pct) k.numFmt = '0.0"%"'; k.border = { bottom: { style: 'hair', color: { argb: 'FFC9CED8' } } }; }); }
    rep.cols.forEach((c, i) => { ws.getColumn(i + 1).width = c.date ? 13 : Math.min(46, Math.max(10, c.l.length + 3, ...rep.rows.slice(0, 200).map(r => String(c.x(r) ?? '').length + 2))); });
    if (rep.rows.length) ws.autoFilter = { from: { row: 6, column: 1 }, to: { row: 6, column: rep.cols.length } };
    for (const ch of rep.charts || []) if (sum(ch.def.series, s => sum(s.data))) { const w2 = wb.addWorksheet(ch.title.replace(/[\\/*?:[\]]/g, ' ').slice(0, 31)); w2.addRow([ch.def.axis || 'Kategori', ...ch.def.series.map(s => s.name)]).font = { bold: true }; ch.def.labels.forEach((l, i) => w2.addRow([l, ...ch.def.series.map(s => s.data[i])])); w2.getColumn(1).width = 28;
      w2.addImage(wb.addImage({ base64: chartPng(ch.def, ch.title), extension: 'png' }), { tl: { col: ch.def.series.length + 2, row: 1 }, ext: { width: 760, height: 387 } }); }
    await this.save(rep.title + '.xlsx', new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  },
  async csv(rep) {
    const q = v => { let s = typeof v === 'number' ? String(v).replace('.', ',') : String(v ?? ''); // desimal koma untuk Excel berbahasa Indonesia
      if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[";\n,]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    await this.save(rep.title + '.csv', new Blob(['\ufeff' + [rep.cols.map(c => q(c.l)), ...rep.rows.map(r => rep.cols.map(c => q(c.x(r))))].map(r => r.join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  },
  head(doc, title, sub) {
    const w = doc.internal.pageSize.getWidth(), logo = setting('identity').logo; let x = 14;
    doc.setFillColor(11, 42, 91).rect(0, 0, w, 26, 'F').setFillColor(242, 183, 5).rect(0, 26, w, 1.2, 'F');
    if (logo) try { doc.setFillColor(255, 255, 255).roundedRect(12, 4, 18, 18, 2, 2, 'F'); doc.addImage(logo, 'PNG', 13, 5, 16, 16, undefined, 'FAST'); x = 35; } catch { x = 14; }
    doc.setTextColor(255).setFont('helvetica', 'bold').setFontSize(13).text('UNESA Q-TRACK NATIONAL', x, 11.5); doc.setFont('helvetica', 'normal').setFontSize(9).text(setting('identity').unit, x, 18);
    doc.setTextColor(11, 42, 91).setFont('helvetica', 'bold').setFontSize(15); const tl = doc.splitTextToSize(title, w - 28); doc.text(tl, 14, 37);
    let y = 37 + tl.length * 6; doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(60); for (const s of sub) { const l = doc.splitTextToSize(s, w - 28); doc.text(l, 14, y); y += l.length * 4.4; } return y + 2;
  },
  foot(doc, source) { const n = doc.getNumberOfPages(), w = doc.internal.pageSize.getWidth(), hh = doc.internal.pageSize.getHeight(); for (let i = 1; i <= n; i++) { doc.setPage(i).setFont('helvetica', 'normal').setFontSize(8).setTextColor(90); doc.text(doc.splitTextToSize(`${demoTag()}Sumber data: ${source}`, w - 60)[0], 14, hh - 8); doc.text(`Halaman ${i} dari ${n}`, w - 14, hh - 8, { align: 'right' }); } },
  async report(rep) {
    const doc = await this.pdf({ orientation: rep.cols.length > 6 ? 'landscape' : 'portrait' }), w = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    let y = this.head(doc, rep.title, [`Periode: ${rep.period}`, `Dibuat: ${fmtTs(new Date())} oleh ${Store.me.full_name}`, ...(rep.summary || []).map(([k, v]) => `${k}: ${v}`)]);
    for (const ch of rep.charts || []) if (sum(ch.def.series, s => sum(s.data))) { const cw = Math.min(w - 28, 180), hh = cw * .5; if (y + hh > H - 16) { doc.addPage(); y = 16; } doc.addImage(chartPng(ch.def, ch.title), 'PNG', 14, y, cw, hh, undefined, 'FAST'); y += hh + 4; }
    if (y > H - 40) { doc.addPage(); y = 16; }
    doc.autoTable({ startY: y, head: [rep.cols.map(c => c.l)], body: rep.rows.length ? rep.rows.map(r => rep.cols.map(c => { const v = c.x(r); return c.date ? fmtDate(v) : c.pct && v != null && v !== '' ? nfmt(v) + '%' : String(v ?? '-'); })) : [[{ content: 'Tidak ada data pada periode dan filter ini.', colSpan: rep.cols.length }]],
      styles: { fontSize: 8, cellPadding: 1.8, overflow: 'linebreak', textColor: 30 }, headStyles: { fillColor: [11, 42, 91], textColor: 255 }, alternateRowStyles: { fillColor: [246, 247, 250] }, margin: { left: 14, right: 14, bottom: 16, top: 14 } });
    this.foot(doc, rep.source); await this.save(rep.title + '.pdf', doc.output('blob'));
  },
  /** Dokumen naratif: blocks [[judul, isi]] */
  async docPdf(title, sub, blocks, name = title) {
    const doc = await this.pdf(), w = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(); let y = this.head(doc, title, sub) + 4;
    for (const [t, b] of blocks) { const ls = doc.setFontSize(10.5).splitTextToSize(String(b || '-'), w - 28); if (y + 14 > H - 18) { doc.addPage(); y = 18; } doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(11, 42, 91).text(t, 14, y); y += 6; doc.setFont('helvetica', 'normal').setFontSize(10.5).setTextColor(30); for (const l of ls) { if (y > H - 18) { doc.addPage(); y = 18; } doc.text(l, 14, y); y += 5; } y += 4; }
    this.foot(doc, 'Database UNESA Q-TRACK NATIONAL'); await this.save(name + '.pdf', doc.output('blob'));
  },
  async ics(list, name) {
    const e = s => String(s || '').replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n'), dt = (d, t) => d.replace(/-/g, '') + 'T' + t.replace(':', '') + '00', stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
    await this.save(name + '.ics', new Blob([['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BPM UNESA//Q-TRACK NATIONAL//ID', 'BEGIN:VTIMEZONE', 'TZID:Asia/Jakarta', 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0700', 'TZOFFSETTO:+0700', 'TZNAME:WIB', 'END:STANDARD', 'END:VTIMEZONE',
      ...list.flatMap(x => ['BEGIN:VEVENT', `UID:${x.id}@qtrack`, `DTSTAMP:${stamp}`, `DTSTART;TZID=Asia/Jakarta:${dt(x.date, x.start_time)}`, `DTEND;TZID=Asia/Jakarta:${dt(x.date, x.end_time)}`, `SUMMARY:${e(x.title)}`, `LOCATION:${e(x.location || x.meeting_url)}`, `DESCRIPTION:${e([x.program_id && progName(x.program_id), x.purpose, x.preparation].filter(Boolean).join('\n'))}`, `STATUS:${x.status === 'Dibatalkan' ? 'CANCELLED' : 'CONFIRMED'}`, 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n')], { type: 'text/calendar' }));
  },
  dataUrlBlob(u) { const [m, b] = u.split(','), s = atob(b), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Blob([a], { type: m.slice(5, m.indexOf(';')) }); },
};
const demoTag = () => Store.adapter?.kind === 'demo' ? 'DATA SIMULASI, BUKAN DATA RESMI | ' : '';

/* ===== Impor Excel ===== */
const IMPORT = {
  programs: { sheet: 'Program Studi', cols: [['code', 'Kode Prodi*'], ['name', 'Nama Program Studi*'], ['faculty', 'Kode Fakultas*'], ['level', 'Jenjang*'], ['program_type', 'Jenis Program'], ['status', 'Status Prodi'], ['agency', 'Lembaga Akreditasi'], ['basis', 'Dasar Pemetaan'], ['head_name', 'Ketua Prodi'], ['pic_name', 'PIC Prodi'], ['official_contact', 'Kontak Resmi']] },
  history: { sheet: 'Riwayat Akreditasi', cols: [['code', 'Kode Prodi*'], ['agency', 'Lembaga Akreditasi*'], ['rank', 'Peringkat*'], ['sk_number', 'Nomor SK'], ['decision_date', 'Tanggal Penetapan*'], ['start_date', 'Mulai Berlaku'], ['end_date', 'Kedaluwarsa'], ['submission_type', 'Jenis Pengajuan'], ['support_url', 'Tautan SK'], ['notes', 'Catatan']] },
  async template() {
    const wb = await Export.excel(), ref = wb.addWorksheet('Referensi'), lists = { faculty: T('faculties').map(f => f.code), level: LEVELS, program_type: ['Akademik', 'Vokasi', 'Profesi'], status: ['Aktif', 'Nonaktif'], agency: T('accreditation_agencies').filter(a => a.active).map(a => a.abbr), rank: setting('ranks').list, submission_type: SUBMISSIONS };
    const keys = Object.keys(lists); ref.addRow(['Fakultas', 'Jenjang', 'Jenis', 'Status', 'Lembaga', 'Peringkat', 'Pengajuan']).font = { bold: true };
    for (let i = 0; i < Math.max(...keys.map(k => lists[k].length)); i++) ref.addRow(keys.map(k => lists[k][i] || '')); ref.columns.forEach(c => c.width = 22);
    for (const d of [this.programs, this.history]) {
      const ws = wb.addWorksheet(d.sheet, { views: [{ state: 'frozen', ySplit: 1 }] }); const r = ws.addRow(d.cols.map(c => c[1])); r.eachCell(c => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B2A5B' } }; });
      d.cols.forEach(([k, l], i) => { const col = ws.getColumn(i + 1); col.width = Math.max(16, l.length + 4); if (/date/.test(k)) col.numFmt = 'dd-mm-yyyy'; if (k === 'code' || k === 'sk_number') col.numFmt = '@';
        if (lists[k]?.length) for (let n = 2; n <= 400; n++) ws.getCell(n, i + 1).dataValidation = { type: 'list', allowBlank: true, formulae: [`Referensi!$${String.fromCharCode(65 + keys.indexOf(k))}$2:$${String.fromCharCode(65 + keys.indexOf(k))}$${lists[k].length + 1}`] }; });
    }
    wb.worksheets[0].orderNo = 9; await Export.save('Template Impor Q-TRACK.xlsx', new Blob([await wb.xlsx.writeBuffer()]));
  },
  cell(v) { if (v == null) return null; if (v instanceof Date) return `${v.getUTCFullYear()}-${pad(v.getUTCMonth() + 1)}-${pad(v.getUTCDate())}`; if (typeof v === 'object') return this.cell(v.result ?? v.text ?? v.richText?.map(x => x.text).join('') ?? null); const s = String(v).trim(); return s || null; },
  date(s) { if (!s) return null; let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (!m) { const x = s.match(/^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4})$/); if (x) m = [0, x[3], x[2], x[1]]; } if (!m) return undefined; const d = new Date(+m[1], m[2] - 1, +m[3]); return d.getMonth() === m[2] - 1 && d.getDate() === +m[3] ? iso(d) : undefined; },
  async read(file) {
    const wb = await Export.excel(); try { await wb.xlsx.load(await file.arrayBuffer()); } catch { throw new Error('Berkas tidak terbaca. Gunakan format .xlsx dari template.'); }
    const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''), take = d => {
      const ws = wb.getWorksheet(d.sheet); if (!ws) return []; const map = {}; ws.getRow(1).eachCell((c, i) => { const k = d.cols.find(x => norm(x[1]) === norm(this.cell(c.value)))?.[0]; if (k) map[i] = k; });
      const out = []; ws.eachRow((r, n) => { if (n === 1) return; const o = { _n: n }; for (const i in map) o[map[i]] = this.cell(r.getCell(+i).value); if (Object.keys(o).some(k => k !== '_n' && o[k])) out.push(o); }); return out; };
    const res = { programs: take(this.programs), history: take(this.history) };
    if (!res.programs.length && !res.history.length) throw new Error('Tidak ada baris data. Pastikan nama lembar kerja dan judul kolom sesuai template.');
    return this.validate(res);
  },
  validate({ programs, history }) {
    const low = s => String(s || '').trim().toLowerCase(), codes = new Map(T('study_programs').map(p => [low(p.code), p])), fac = new Map(T('faculties').flatMap(f => [[low(f.code), f], [low(f.name), f]])), ag = new Map(T('accreditation_agencies').map(a => [low(a.abbr).replace(/[^a-z]/g, ''), a])), seen = new Set(), newCodes = new Map();
    const agency = s => ag.get(low(s).replace(/[^a-z]/g, ''));
    const P = programs.map(r => { const e = [], w = [], ex = codes.get(low(r.code)), f = fac.get(low(r.faculty)), a = r.agency && agency(r.agency), lv = LEVELS.find(l => low(l) === low(r.level).replace('-', '').replace('iv', '4').replace('iii', '3'));
      if (!r.code) e.push('kode kosong'); if (!r.name) e.push('nama kosong'); if (!f) e.push(`fakultas "${r.faculty || ''}" tidak dikenal`); if (!lv) e.push(`jenjang "${r.level || ''}" tidak dikenal`); if (r.agency && !a) e.push(`lembaga "${r.agency}" tidak dikenal`);
      if (seen.has(low(r.code))) e.push('kode ganda dalam berkas'); seen.add(low(r.code)); if (a && !r.basis) w.push('dasar pemetaan kosong, pemetaan akan ditandai belum diverifikasi');
      if (!ex && f && lv && T('study_programs').some(p => low(p.name) === low(r.name) && p.level === lv && p.faculty_id === f.id)) e.push('prodi yang sama sudah ada dengan kode lain');
      const row = { id: ex?.id || uuid(), code: r.code, name: r.name, faculty_id: f?.id, level: lv, program_type: ['Akademik', 'Vokasi', 'Profesi'].find(x => low(x) === low(r.program_type)) || (['D3', 'D4'].includes(lv) ? 'Vokasi' : lv === 'Profesi' ? 'Profesi' : 'Akademik'), status: low(r.status) === 'nonaktif' ? 'Nonaktif' : 'Aktif', head_name: r.head_name || ex?.head_name || null, pic_name: r.pic_name || ex?.pic_name || null, official_contact: r.official_contact || ex?.official_contact || null };
      if (!e.length) newCodes.set(low(r.code), row); return { n: r._n, kind: ex ? 'Perbarui' : 'Baru', label: `${r.code || '?'} ${r.level || ''} ${r.name || ''}`, errors: e, warns: w, row, agency: a, basis: r.basis }; });
    const sk = new Set();
    const H = history.map(r => { const e = [], p = codes.get(low(r.code)) || newCodes.get(low(r.code)), a = agency(r.agency), rk = setting('ranks').list.find(x => low(x) === low(r.rank)), dd = this.date(r.decision_date), sd = this.date(r.start_date), ed = this.date(r.end_date);
      if (!p) e.push(`kode prodi "${r.code || ''}" tidak ditemukan`); if (!a) e.push(`lembaga "${r.agency || ''}" tidak dikenal`); if (!rk) e.push(`peringkat "${r.rank || ''}" tidak dikenal`); if (!dd) e.push('tanggal penetapan kosong atau tidak valid'); if (sd === undefined || ed === undefined) e.push('format tanggal harus dd-mm-yyyy'); if ((sd || dd) && ed && ed < (sd || dd)) e.push('kedaluwarsa lebih awal dari mulai berlaku');
      const key = low(r.code) + '|' + (low(r.sk_number) || dd + rk); if (sk.has(key) || (p && T('accreditation_history').some(x => x.program_id === p.id && (r.sk_number ? low(x.sk_number) === low(r.sk_number) : x.decision_date === dd && x.rank === rk)))) e.push('hasil ini sudah tercatat'); sk.add(key);
      return { n: r._n, kind: 'Baru', label: `${r.code || '?'} ${r.rank || ''} ${r.sk_number || ''}`, errors: e, warns: ed ? [] : ['tanggal kedaluwarsa kosong'], row: { id: uuid(), program_id: p?.id, agency_id: a?.id, rank: rk, sk_number: r.sk_number || null, decision_date: dd, start_date: sd || dd, end_date: ed || null, year: dd ? +dd.slice(0, 4) : null, submission_type: r.submission_type || null, support_url: safeUrl(r.support_url), notes: r.notes || null, verified: false } }; });
    return { programs: P, history: H };
  },
  async commit({ programs, history }, verified, tick) {
    const P = programs.filter(x => !x.errors.length), H = history.filter(x => !x.errors.length);
    if (P.length) await Store.saveMany('study_programs', P.map(x => x.row), (a, b) => tick(`Program studi ${a} dari ${b}`));
    const M = P.filter(x => x.agency && mapping(x.row.id)?.agency_id !== x.agency.id);
    for (const x of M) { const m = mapping(x.row.id); if (m) await Store.save('program_agency_mappings', { id: m.id, active: false }); }
    if (M.length) await Store.saveMany('program_agency_mappings', M.map(x => ({ id: uuid(), program_id: x.row.id, agency_id: x.agency.id, basis: x.basis || 'Belum diisi (impor)', verified: false, active: true })), (a, b) => tick(`Pemetaan ${a} dari ${b}`));
    if (H.length) await Store.saveMany('accreditation_history', H.map(x => ({ ...x.row, verified })), (a, b) => tick(`Riwayat ${a} dari ${b}`));
    return { programs: P.length, mappings: M.length, history: H.length };
  } };
