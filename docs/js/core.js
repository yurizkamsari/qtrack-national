/* UNESA Q-TRACK NATIONAL | core.js: utilitas, konstanta, dan logika akreditasi (murni, tanpa tampilan) */
'use strict';

// ---------- Templat HTML aman: semua nilai di-escape kecuali Raw ----------
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
const raw = s => new Raw(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const show = v => v == null || v === false || v === true ? '' : v instanceof Raw ? v.s : Array.isArray(v) ? v.map(show).join('') : esc(v);
const h = (st, ...v) => raw(st.reduce((a, s, i) => a + s + (i < v.length ? show(v[i]) : ''), ''));
const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : null;

// ---------- Tanggal (lokal, format YYYY-MM-DD) ----------
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => iso(new Date());
const D = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d); };
const addMonths = (s, n) => { const d = D(s), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return iso(d); };
const diffDays = (a, b) => Math.round((D(a) - D(b)) / 864e5);
const fmtDate = s => s ? D(s).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';
const fmtLong = s => s ? D(s).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '-';
const fmtMonth = s => D(s).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
const fmtTs = s => s ? new Date(s).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';
const weekStart = s => addDays(s, -((D(s).getDay() + 6) % 7));
const quarterOf = s => Math.floor((+s.slice(5, 7) - 1) / 3) + 1;
const nfmt = n => Number(n || 0).toLocaleString('id-ID', { maximumFractionDigits: 1 });
const uuid = () => crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
const by = (k, dir = 1) => (a, b) => { const x = typeof k === 'function' ? k(a) : a[k], y = typeof k === 'function' ? k(b) : b[k]; return (x == null) - (y == null) || (x > y ? 1 : x < y ? -1 : 0) * dir; };
const uniq = a => [...new Set(a)];
const countBy = (a, f) => a.reduce((m, x) => { const k = f(x); m[k] = (m[k] || 0) + 1; return m; }, {});
const sum = (a, f = x => x) => a.reduce((s, x) => s + Number(f(x) || 0), 0);

// ---------- Konstanta ----------
const TABLES = ['faculties', 'users', 'study_programs', 'program_mentors', 'accreditation_agencies', 'program_agency_mappings', 'documents',
  'accreditation_history', 'achievement_summaries', 'accreditation_instruments', 'accreditation_stages', 'accreditation_processes', 'process_stages',
  'readiness_indicators', 'readiness_assessments', 'calendar_events', 'mentoring_sessions', 'recommendations', 'meeting_minutes', 'tasks',
  'task_comments', 'task_evidence', 'notifications', 'progress_logs', 'audit_logs', 'app_settings'];
const TABLE_LABEL = { faculties: 'Fakultas', users: 'Pengguna', study_programs: 'Program studi', program_mentors: 'Penugasan pendamping', accreditation_agencies: 'Lembaga akreditasi',
  program_agency_mappings: 'Pemetaan prodi dan lembaga', documents: 'Dokumen', accreditation_history: 'Riwayat akreditasi', achievement_summaries: 'Rekap capaian', accreditation_instruments: 'Instrumen',
  accreditation_stages: 'Template tahapan', accreditation_processes: 'Proses akreditasi', process_stages: 'Tahapan proses', readiness_indicators: 'Indikator kesiapan', readiness_assessments: 'Penilaian kesiapan',
  calendar_events: 'Agenda', mentoring_sessions: 'Pendampingan', recommendations: 'Rekomendasi', meeting_minutes: 'Notulen', tasks: 'Tugas', task_comments: 'Komentar tugas', task_evidence: 'Bukti tugas', app_settings: 'Pengaturan' };
const ROLES = {
  super: ['Super Administrator', 'Akses seluruh sistem, akun, konfigurasi, dan hak akses'],
  admin: ['Administrator BPM', 'Mengelola master data, riwayat, lembaga, verifikasi, dan laporan'],
  secretary: ['Sekretaris Divisi Akreditasi Nasional', 'Memantau proses, kalender, pendampingan, tugas, dan beban kerja tim'],
  mentor: ['Tim Pendamping BPM', 'Mengelola pendampingan pada program studi yang ditugaskan'],
  faculty: ['Admin Fakultas/GPM', 'Memantau program studi di fakultasnya dan mengelola dokumen'],
  program: ['Program Studi', 'Memperbarui progress, mengunggah dokumen, dan menyelesaikan tugas'] };
const RANK_GROUPS = ['Unggul', 'Baik Sekali', 'Baik', 'Terakreditasi', 'Lainnya'];
const RANK_COLOR = { Unggul: '#1550a8', 'Baik Sekali': '#d99a00', Baik: '#169384', Terakreditasi: '#8c4bc4', Lainnya: '#c8552b', 'Belum ada data': '#c9ced8' };
const LEVELS = ['D3', 'D4', 'S1', 'S2', 'S3', 'Profesi', 'Spesialis'];
const EVENT_TYPES = { 'Rapat koordinasi BPM': '#33415c', 'Konsultasi program studi': '#1550a8', 'Pendampingan LED': '#169384', 'Pendampingan LKPS/DKPS': '#0b7285', 'Review dokumen': '#8c4bc4',
  'Validasi data': '#5f3dc4', 'Simulasi asesmen': '#b56b00', 'Evaluasi kesiapan': '#a61e4d', 'Asesmen lapangan': '#c92a2a', 'Tindak lanjut hasil asesmen': '#c8552b', 'Monitoring progress': '#2b8a3e', 'Kegiatan lainnya': '#6b7280' };
const EVENT_STATUS = ['Terjadwal', 'Selesai', 'Perlu dijadwal ulang', 'Dibatalkan'];
const TASK_STATUS = ['To Do', 'In Progress', 'Under Review', 'Completed'];
const TASK_CATEGORIES = ['LED', 'LKPS/DKPS', 'Bukti pendukung', 'Tindak lanjut rekomendasi', 'Lainnya'];
const PRIORITIES = ['Tinggi', 'Sedang', 'Rendah'];
const DOC_TYPES = ['SK akreditasi', 'LED', 'LKPS/DKPS', 'Dokumen evaluasi diri', 'Dokumen pendukung', 'Notulen pendampingan', 'Berita acara', 'Hasil asesmen', 'Rencana tindak lanjut', 'Bukti penyelesaian rekomendasi'];
const SUBMISSIONS = ['Akreditasi pertama', 'Reakreditasi', 'Konversi peringkat', 'Perpanjangan', 'Banding', 'Lainnya'];
const EWS = { merah: ['Merah', '#c92a2a'], oranye: ['Oranye', '#d9620b'], kuning: ['Kuning', '#b58900'], hijau: ['Hijau', '#2b8a3e'], tanpa: ['Belum ada data', '#8a93a3'] };
const DEFAULT_SETTINGS = {
  ews: { red: 6, orange: 12, yellow: 18 },
  reminders: { days: [14, 7, 3, 0] },
  progress: { require_verification: true, stale_days: 21 },
  ranks: { list: ['Unggul', 'Baik Sekali', 'Baik', 'Terakreditasi', 'Terakreditasi Pertama', 'Terakreditasi Sementara', 'A', 'B', 'C', 'Tidak Terakreditasi'] },
  required_docs: { list: ['LED', 'LKPS/DKPS'] },
  identity: { unit: 'Badan Penjaminan Mutu Universitas Negeri Surabaya', logo: '' } };

// ---------- Logika bisnis (membaca Store) ----------
const T = n => Store.rows(n);
const get = (n, id) => id ? Store.get(n, id) : undefined;
const setting = id => ({ ...DEFAULT_SETTINGS[id], ...(get('app_settings', id)?.value || {}) });
const cache = {}; // dibersihkan Store setiap ada perubahan data
const memo = (k, f) => k in cache ? cache[k] : (cache[k] = f());
const group = (table, key = 'program_id') => memo(`g:${table}:${key}`, () => { const m = {}; for (const r of T(table)) (m[r[key]] ??= []).push(r); return m; });
const of = (table, id, key = 'program_id') => group(table, key)[id] || [];

const progName = id => { const p = get('study_programs', id); return p ? `${p.level} ${p.name}` : '-'; };
const facCode = id => get('faculties', id)?.code || '-';
const agencyAbbr = id => get('accreditation_agencies', id)?.abbr || '-';
const userName = id => get('users', id)?.full_name || (id ? 'Pengguna lain' : '-');
const rankGroup = r => ['Unggul', 'Baik Sekali', 'Baik', 'Terakreditasi'].includes(r) ? r : 'Lainnya';
const RANK_SCALE = [{ Unggul: 3, 'Baik Sekali': 2, Baik: 1 }, { A: 3, B: 2, C: 1 }];
const rankDelta = (prev, next) => { for (const s of RANK_SCALE) if (s[prev] && s[next]) return s[next] - s[prev]; return null; };

/** Status terkini: hasil terakhir yang SUDAH diverifikasi dan sudah berlaku. */
const current = pid => memo('cur:' + pid, () => {
  const t = today();
  const r = of('accreditation_history', pid).filter(x => x.verified && (x.start_date || x.decision_date) <= t)
    .sort((a, b) => b.decision_date.localeCompare(a.decision_date) || String(b.created_at).localeCompare(String(a.created_at)))[0];
  return r ? { ...r, expired: !!r.end_date && r.end_date < t } : null;
});
/** Kelompok status sebuah prodi untuk kartu dan grafik. Hasil kedaluwarsa masuk "Lainnya". */
const statusGroup = pid => { const c = current(pid); return !c ? 'Belum ada data' : c.expired ? 'Lainnya' : rankGroup(c.rank); };
const mapping = pid => of('program_agency_mappings', pid).find(m => m.active);
const agencyOf = pid => mapping(pid)?.agency_id || null;
const activeProcess = pid => of('accreditation_processes', pid).find(p => p.status === 'Aktif');
const mentorsOf = pid => of('program_mentors', pid).map(m => m.user_id);

const expiry = pid => {
  const c = current(pid), t = today(), s = setting('ews');
  if (!c?.end_date) return { key: 'tanpa', date: null, days: null };
  const key = c.end_date < addMonths(t, +s.red) ? 'merah' : c.end_date < addMonths(t, +s.orange) ? 'oranye' : c.end_date <= addMonths(t, +s.yellow) ? 'kuning' : 'hijau';
  return { key, date: c.end_date, days: diffDays(c.end_date, t) };
};
const daysText = n => n == null ? '-' : n < 0 ? `lewat ${nfmt(-n)} hari` : n === 0 ? 'hari ini' : n > 60 ? `${nfmt(Math.floor(n / 30.44))} bulan lagi` : `${n} hari lagi`;

// Progress (%) = bobot tugas selesai / total bobot x 100
const taskDone = t => t.status === 'Completed' && (t.verified || !setting('progress').require_verification);
const pct = (a, b) => b ? Math.round(1000 * a / b) / 10 : 0;
const taskProgress = list => pct(sum(list.filter(taskDone), t => t.weight), sum(list, t => t.weight));
const isOverdue = t => t.status !== 'Completed' && t.deadline && t.deadline < today();
const taskState = t => isOverdue(t) ? 'Overdue' : t.status;
const progressOf = pid => memo('prg:' + pid, () => {
  const ts = of('tasks', pid), pr = activeProcess(pid), as = pr ? assessmentsOf(pr) : [];
  const recs = of('recommendations', pid);
  const cat = c => { const l = ts.filter(t => t.category === c); return l.length ? taskProgress(l) : null; };
  return { total: taskProgress(ts), led: cat('LED'), lkps: cat('LKPS/DKPS'), docs: as.length ? readinessPct(as) : null,
    recs: recs.length ? pct(recs.filter(r => r.status === 'Selesai').length, recs.length) : null,
    tasks: ts.length, done: ts.filter(taskDone).length, open: ts.filter(t => !taskDone(t)).length, late: ts.filter(isOverdue).length,
    sessions: of('mentoring_sessions', pid).length };
});
const stagesOf = prId => of('process_stages', prId, 'process_id').slice().sort(by('seq'));
const currentStage = pr => { const s = stagesOf(pr.id); return s.find(x => x.status === 'Berjalan') || s.find(x => x.status === 'Belum') || s[s.length - 1]; };
const stagePct = pr => { const s = stagesOf(pr.id); return s.length ? Math.round(sum(s, x => x.status === 'Selesai' ? 100 : x.progress) / s.length) : 0; };
const isSubmitted = pr => { const s = currentStage(pr), i = stagesOf(pr.id).findIndex(x => /pengajuan/i.test(x.name)); return !!s && i >= 0 && stagesOf(pr.id).indexOf(s) >= i; };
const processState = pid => { const pr = activeProcess(pid); return !pr ? 'Tidak ada proses aktif' : isSubmitted(pr) ? 'Dalam proses akreditasi' : 'Persiapan'; };
const assessmentsOf = pr => of('readiness_assessments', pr.id, 'process_id').map(a => ({ ...a, ind: get('readiness_indicators', a.indicator_id) })).filter(a => a.ind);
const readinessPct = as => pct(sum(as, a => a.ind.weight * (a.status === 'Siap' ? 1 : a.status === 'Sebagian' ? .5 : 0)), sum(as, a => a.ind.weight));

/** Capaian per periode. Rekap agregat dipakai bila tersedia dan tidak ada filter dimensi; jika tidak, dari riwayat rinci terverifikasi. */
function achievements(year, f = {}, source = 'auto') {
  const dim = f.faculty || f.level || f.agency;
  const rec = T('achievement_summaries').filter(r => r.year === year);
  const det = T('accreditation_history').filter(r => r.verified && r.year === year && histMatch(r, f));
  const recTotal = sum(rec, r => r.unggul + r.baik_sekali + r.baik + r.terakreditasi);
  const use = source === 'rekap' ? 'rekap' : source === 'rinci' ? 'rinci' : rec.length && !dim && recTotal >= det.length ? 'rekap' : 'rinci';
  const q = [1, 2, 3, 4].map(n => {
    const r = rec.find(x => x.quarter === n), d = det.filter(x => quarterOf(x.decision_date) === n);
    const o = use === 'rekap' ? { Unggul: r?.unggul || 0, 'Baik Sekali': r?.baik_sekali || 0, Baik: r?.baik || 0, Terakreditasi: r?.terakreditasi || 0, Lainnya: 0 }
      : Object.fromEntries(RANK_GROUPS.map(g => [g, d.filter(x => rankGroup(x.rank) === g).length]));
    if (f.rank) for (const g of RANK_GROUPS) if (g !== f.rank) o[g] = 0;
    return o;
  });
  const total = Object.fromEntries(RANK_GROUPS.map(g => [g, sum(q, x => x[g])]));
  return { year, source: use, q, total, all: sum(Object.values(total)), detail: det.length, recap: recTotal };
}
const achievementYears = () => uniq([...T('achievement_summaries').map(r => r.year), ...T('accreditation_history').filter(r => r.verified).map(r => r.year)]).sort();
const histMatch = (r, f) => { const p = get('study_programs', r.program_id); return !!p && (!f.faculty || p.faculty_id === f.faculty) && (!f.level || p.level === f.level) && (!f.agency || r.agency_id === f.agency) && (!f.program || p.id === f.program); };
const progMatch = (p, f) => (!f.faculty || p.faculty_id === f.faculty) && (!f.level || p.level === f.level) && (!f.agency || agencyOf(p.id) === f.agency) &&
  (!f.rank || statusGroup(p.id) === f.rank) && (!f.program || p.id === f.program) && (!f.q || `${p.code} ${p.level} ${p.name} ${p.head_name || ''}`.toLowerCase().includes(f.q.toLowerCase()));
const activePrograms = () => T('study_programs').filter(p => p.status === 'Aktif');

/** Peringatan dini: kedaluwarsa, tenggat tugas, dan progress. */
function warnings(f = {}) {
  const t = today(), out = [], rem = setting('reminders').days.map(Number), pg = setting('progress'), req = setting('required_docs').list;
  const maxR = Math.max(...rem, 0);
  for (const p of activePrograms()) {
    if (!progMatch(p, f)) continue;
    const add = (kind, level, text, due) => out.push({ kind, level, text, due, program_id: p.id });
    const e = expiry(p.id), pr = activeProcess(p.id);
    if (['merah', 'oranye', 'kuning'].includes(e.key)) add('Kedaluwarsa akreditasi', e.key, `${e.days < 0 ? 'Akreditasi sudah kedaluwarsa sejak' : 'Akreditasi berakhir'} ${fmtDate(e.date)} (${daysText(e.days)})`, e.date);
    if (['merah', 'oranye'].includes(e.key) && !pr) add('Progress', e.key, 'Belum ada proses persiapan akreditasi yang aktif', e.date);
    for (const k of of('tasks', p.id)) {
      if (k.status === 'Completed' || !k.deadline) continue;
      const d = diffDays(k.deadline, t);
      if (d < 0) add('Tenggat tugas', 'merah', `Tugas terlambat ${-d} hari: ${k.title}`, k.deadline);
      else if (d <= maxR) add('Tenggat tugas', d <= 3 ? 'oranye' : 'kuning', `Tenggat ${d === 0 ? 'hari ini' : d + ' hari lagi'}: ${k.title}`, k.deadline);
    }
    if (!pr) continue;
    const logs = of('progress_logs', p.id), last = logs.map(l => l.created_at).sort().pop() || pr.start_date || pr.created_at;
    const idle = last ? diffDays(t, iso(new Date(last.length > 10 ? last : last + 'T00:00'))) : 0;
    if (idle >= +pg.stale_days && progressOf(p.id).total < 100) add('Progress', 'oranye', `Progress tidak berubah selama ${idle} hari`, null);
    for (const s of stagesOf(pr.id)) if (s.status !== 'Selesai' && s.target_date && s.target_date < t) add('Progress', 'merah', `Tahap "${s.name}" melewati target ${fmtDate(s.target_date)}`, s.target_date);
    for (const dt of req) if (!of('documents', p.id).some(d => d.type === dt)) add('Progress', 'kuning', `Dokumen ${dt} belum diunggah`, null);
    if (!of('calendar_events', p.id).some(x => x.date >= t && x.status === 'Terjadwal')) add('Progress', 'kuning', 'Belum ada jadwal pendampingan berikutnya', null);
    for (const s of of('mentoring_sessions', p.id)) if (s.followup_status !== 'Selesai' && s.deadline && s.deadline < t) add('Progress', 'oranye', `Tindak lanjut pendampingan ${fmtDate(s.date)} belum selesai`, s.deadline);
  }
  const o = { merah: 0, oranye: 1, kuning: 2 };
  return out.sort((a, b) => o[a.level] - o[b.level] || String(a.due || '9').localeCompare(String(b.due || '9')));
}

/** Bentrok: rentang waktu beririsan pada tanggal sama dan berbagi pendamping atau prodi. */
function findConflicts(ev, list) {
  return list.filter(x => x.id !== ev.id && x.date === ev.date && ['Terjadwal', 'Perlu dijadwal ulang'].includes(x.status) && x.start_time < ev.end_time && x.end_time > ev.start_time)
    .flatMap(x => { const m = (x.team || []).filter(u => (ev.team || []).includes(u)).map(user_id => ({ user_id, title: x.title, start_time: x.start_time, end_time: x.end_time }));
      return m.length ? m : x.program_id && x.program_id === ev.program_id ? [{ user_id: null, title: x.title, start_time: x.start_time, end_time: x.end_time }] : []; });
}
