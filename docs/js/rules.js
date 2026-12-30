/* UNESA Q-TRACK NATIONAL | rules.js: aturan hak akses dan efek otomatis.
   Pada mode Supabase, aturan yang sama ditegakkan di server (database/02_security.sql); berkas ini hanya menyesuaikan tampilan.
   Pada mode Claude dan mode simulasi, efek otomatis (audit, progress, notifikasi) dijalankan dari sini. */
'use strict';
const Can = {
  get role() { return Store.me?.role; },
  admin: () => ['super', 'admin'].includes(Can.role),
  super: () => Can.role === 'super',
  lead: () => ['super', 'admin', 'secretary'].includes(Can.role),
  staff: () => ['super', 'admin', 'secretary', 'mentor'].includes(Can.role),
  see(pid) {
    const me = Store.me; if (!me) return false; if (Can.lead()) return true;
    if (me.role === 'mentor') return Store.all('program_mentors').some(m => m.program_id === pid && m.user_id === me.id && !m.deleted_at);
    if (me.role === 'faculty') return Store.raw('study_programs', pid)?.faculty_id === me.faculty_id;
    return me.role === 'program' && pid === me.program_id;
  },
  staffOn: pid => Can.lead() || (Can.role === 'mentor' && !!pid && Can.see(pid)),
  upload: pid => !pid ? Can.lead() : Can.staffOn(pid) || (['faculty', 'program'].includes(Can.role) && Can.see(pid)),
  update: pid => Can.staffOn(pid) || (Can.role === 'program' && pid === Store.me.program_id),
};

/** Boleh membaca baris ini? (cermin dari policy SELECT) */
function canRead(table, r) {
  const me = Store.me; if (!me) return false; if (me.role === 'super') return true;
  switch (table) {
    case 'notifications': return r.user_id === me.id;
    case 'audit_logs': return Can.lead();
    case 'users': return Can.lead() || r.id === me.id || ['super', 'admin', 'secretary', 'mentor'].includes(r.role) || (['mentor', 'faculty'].includes(me.role) && r.program_id && Can.see(r.program_id)) || (me.role === 'program' && r.program_id === me.program_id);
    case 'study_programs': return Can.see(r.id);
    case 'calendar_events': return Can.lead() || (r.program_id ? Can.see(r.program_id) : Can.staff()) || (r.team || []).includes(me.id);
    case 'meeting_minutes': return Can.lead() || (r.program_id ? Can.see(r.program_id) && (r.status === 'Final' || Can.staff()) : Can.staff());
    case 'documents': return Can.lead() || (r.program_id ? Can.see(r.program_id) && (me.role === 'mentor' || r.access === 'Prodi' || (r.access === 'Fakultas' && me.role === 'faculty')) : Can.staff());
    case 'program_mentors': case 'program_agency_mappings': case 'accreditation_history': case 'accreditation_processes': case 'process_stages': case 'readiness_assessments':
    case 'mentoring_sessions': case 'recommendations': case 'tasks': case 'task_comments': case 'task_evidence': case 'progress_logs': return Can.see(r.program_id);
    default: return true;
  }
}
const EXTERNAL_COLS = { tasks: ['status', 'completed_at'], process_stages: ['status', 'progress', 'start_date', 'actual_date', 'pic_name', 'obstacle', 'evidence_url'], readiness_assessments: ['status', 'evidence_url', 'program_note'], documents: ['title', 'deleted_at'] };

/** Boleh menulis? Melempar Error bila tidak. (cermin dari policy INSERT/UPDATE dan trigger pembatas) */
function checkWrite(table, row, old, changed) {
  const no = m => { throw new Error(m || 'Akun Anda tidak berwenang melakukan perubahan ini.'); };
  const p = row.program_id, me = Store.me; if (!me) no();
  if (table === 'notifications') { if (row.user_id !== me.id) no(); return; }
  if (table === 'users') { if (!(Can.super() || (old && row.id === me.id && changed.every(k => ['full_name', 'phone'].includes(k))))) no('Peran dan akun hanya dapat diubah Super Administrator.'); return; }
  if (table === 'program_mentors') { if (!Can.lead()) no(); return; }
  if (['accreditation_processes', 'mentoring_sessions', 'recommendations'].includes(table)) { if (!Can.staffOn(p)) no(); return; }
  if (['calendar_events', 'meeting_minutes'].includes(table)) { if (!(Can.lead() || (p && Can.staffOn(p)))) no(); return; }
  if (['tasks', 'process_stages', 'readiness_assessments'].includes(table)) {
    if (Can.staffOn(p)) return; if (!old || !Can.update(p)) no();
    if (old.verified) no('Data sudah diverifikasi BPM dan terkunci.');
    if (changed.some(k => !EXTERNAL_COLS[table].includes(k))) no('Kolom ini hanya dapat diubah oleh BPM.');
    if (table === 'tasks' && row.status === 'Completed') no('Status Completed ditetapkan oleh BPM. Ajukan melalui Under Review.');
    return;
  }
  if (table === 'task_comments') { if (old || !Can.see(p)) no(); return; }
  if (table === 'task_evidence') { if (old || !Can.update(p)) no(); return; }
  if (table === 'documents') {
    if (Can.staffOn(p) || (!p && Can.lead())) return;
    if (!old) { if (!Can.upload(p) || row.access === 'BPM' || (row.access === 'Fakultas' && me.role !== 'faculty')) no(); return; }
    if (old.created_by !== me.id || changed.some(k => !EXTERNAL_COLS.documents.includes(k))) no(); return;
  }
  if (!Can.admin()) no();
}

/** Keunikan dan integritas (cermin constraint SQL). */
function checkUnique(table, row) {
  if (row.deleted_at) return;
  const low = s => String(s || '').trim().toLowerCase(), others = f => Store.all(table).some(r => r.id !== row.id && !r.deleted_at && f(r));
  const dup = m => { throw new Error(m); };
  if (table === 'study_programs') {
    if (others(r => low(r.code) === low(row.code))) dup(`Kode program studi ${row.code} sudah digunakan.`);
    if (others(r => low(r.name) === low(row.name) && r.level === row.level && r.faculty_id === row.faculty_id)) dup(`${row.level} ${row.name} sudah terdaftar di fakultas yang sama.`);
  }
  if (table === 'faculties' && others(r => low(r.code) === low(row.code))) dup('Kode fakultas sudah digunakan.');
  if (table === 'users' && others(r => low(r.email) === low(row.email))) dup('Email sudah terdaftar.');
  if (table === 'accreditation_agencies' && others(r => low(r.abbr) === low(row.abbr))) dup('Singkatan lembaga sudah digunakan.');
  if (table === 'accreditation_history' && row.sk_number && others(r => r.program_id === row.program_id && low(r.sk_number) === low(row.sk_number))) dup(`Nomor SK ${row.sk_number} sudah tercatat untuk prodi ini.`);
  if (table === 'accreditation_processes' && row.status === 'Aktif' && others(r => r.program_id === row.program_id && r.status === 'Aktif')) dup('Program studi ini masih memiliki proses akreditasi aktif.');
  if (table === 'program_mentors' && others(r => r.program_id === row.program_id && r.user_id === row.user_id)) dup('Pendamping sudah ditugaskan.');
  if (table === 'achievement_summaries' && others(r => r.year === row.year && r.quarter === row.quarter)) dup('Rekap untuk triwulan ini sudah ada.');
  if (['mentoring_sessions', 'meeting_minutes'].includes(table) && others(r => r.event_id === row.event_id)) dup('Agenda ini sudah memiliki catatan.');
  if (table === 'calendar_events') { if (row.end_time <= row.start_time) dup('Waktu selesai harus setelah waktu mulai.'); if (!row.program_id && !['Rapat koordinasi BPM', 'Kegiatan lainnya'].includes(row.type)) dup('Pilih program studi untuk jenis kegiatan ini.'); }
  if (row.start_date && row.end_date && row.end_date < row.start_date) dup('Tanggal kedaluwarsa harus setelah tanggal mulai berlaku.');
}
const KEY_HISTORY = ['program_id', 'agency_id', 'rank', 'sk_number', 'decision_date', 'start_date', 'end_date'];

/** Terapkan satu penulisan beserta efeknya. Mengembalikan daftar baris yang harus disimpan [[tabel, baris], ...]. */
function applyWrite(table, patch, { system = false, quiet = false } = {}) {
  const old = patch.id ? Store.raw(table, patch.id) : null, now = new Date().toISOString(), me = Store.me;
  const row = { ...(old || { id: patch.id || uuid(), created_at: now, created_by: me?.id || null }), ...patch };
  const changed = Object.keys(patch).filter(k => JSON.stringify(old?.[k] ?? null) !== JSON.stringify(row[k] ?? null));
  if (old && !changed.length) return { row: old, writes: [] };
  if (!system) checkWrite(table, row, old, changed);
  checkUnique(table, row);
  if (table === 'accreditation_history' && old?.verified && changed.some(k => KEY_HISTORY.includes(k)) && (!row.correction_note || row.correction_note === old.correction_note))
    throw new Error('Riwayat terverifikasi hanya dapat dikoreksi dengan mengisi alasan koreksi yang baru.');
  if (table === 'tasks') {
    if (row.verified && !old?.verified) row.status = 'Completed';
    if (row.status !== 'Completed') { row.verified = false; row.completed_at = null; } else if (old?.status !== 'Completed') row.completed_at = now;
  }
  if ('verified' in row && table !== 'accreditation_agencies') { if (!row.verified) { row.verified_by = null; row.verified_at = null; } else if (!old?.verified) { row.verified_by = me?.id || null; row.verified_at = now; } }
  row.updated_at = now; row.updated_by = me?.id || null;
  const writes = [[table, row]], put = (t, r) => writes.push([t, { id: uuid(), created_at: now, updated_at: now, ...r }]);
  if (table !== 'notifications') {
    const ch = {}; if (old) for (const k of Object.keys(row)) if (!['updated_at', 'updated_by'].includes(k) && JSON.stringify(old[k] ?? null) !== JSON.stringify(row[k] ?? null)) ch[k] = [old[k] ?? null, row[k] ?? null];
    const action = !old ? 'Tambah' : !old.deleted_at && row.deleted_at ? 'Hapus' : old.deleted_at && !row.deleted_at ? 'Pulihkan' : ch.verified && row.verified ? 'Verifikasi' : 'Ubah';
    if (!quiet) put('audit_logs', { table_name: table, row_id: row.id, action, label: String(row.title || row.name || row.full_name || row.sk_number || row.text || row.abbr || row.body || row.id).slice(0, 160), changes: ch, actor_id: me?.id || null, actor_name: me?.full_name || 'Sistem' });
  }
  const pn = row.program_id ? (p => p ? `${p.level} ${p.name}` : '')(Store.raw('study_programs', row.program_id)) : '';
  const pu = Store.all('users').filter(u => u.role === 'program' && u.program_id === row.program_id && row.program_id).map(u => u.id);
  const mu = Store.all('program_mentors').filter(m => m.program_id === row.program_id && !m.deleted_at).map(m => m.user_id);
  const notify = (ids, type, title, body, link) => { if (!quiet) uniq(ids).filter(i => i && i !== me?.id && Store.raw('users', i)?.active).forEach(user_id => put('notifications', { user_id, type, title: String(title).slice(0, 200), body, link, read_at: null })); };
  if (table === 'calendar_events') {
    if (!old) notify([...row.team, ...pu], 'Jadwal baru', row.title, `${fmtDate(row.date)} ${row.start_time}${pn ? ' | ' + pn : ''}`, 'calendar');
    else if (row.status !== 'Selesai' && ['date', 'start_time', 'end_time', 'status'].some(k => old[k] !== row[k])) notify([...row.team, ...pu], 'Perubahan jadwal', row.title, `${row.status}: ${fmtDate(row.date)} ${row.start_time}`, 'calendar');
  }
  if (table === 'documents') {
    if (!old) notify([...mu, ...(row.access === 'Prodi' ? pu : [])], 'Dokumen baru', row.title, pn, 'documents');
    else if (row.status === 'Perlu revisi' && old.status !== 'Perlu revisi') notify([...pu, row.created_by], 'Dokumen perlu direvisi', row.title, row.review_note, 'documents');
  }
  if (table === 'recommendations' && !old) notify(pu, 'Rekomendasi BPM', row.text, pn, 'program');
  if (table === 'accreditation_history' && row.verified && !old?.verified) notify([...pu, ...mu], 'Perubahan status akreditasi', `${pn}: ${row.rank}`, `SK ${row.sk_number || '-'}`, 'program');
  if (table === 'tasks') {
    if (!old) notify([...pu, row.pic_id, row.mentor_id], 'Tugas baru', row.title, `${pn}${row.deadline ? ' | tenggat ' + fmtDate(row.deadline) : ''}`, 'tasks');
    else if (row.status === 'Under Review' && old.status !== 'Under Review') notify([...mu, row.mentor_id], 'Verifikasi tugas', row.title, `${pn} mengajukan tugas untuk diverifikasi`, 'tasks');
    else if (row.verified && !old.verified) notify([...pu, row.pic_id], 'Verifikasi tugas', row.title, 'Tugas telah diverifikasi BPM', 'tasks');
    const list = Store.all('tasks').filter(t => t.program_id === row.program_id && t.id !== row.id && !t.deleted_at).concat(row.deleted_at ? [] : [row]);
    const after = taskProgress(list), before = Store.all('progress_logs').filter(l => l.program_id === row.program_id).sort(by('created_at')).pop()?.after ?? 0;
    if (before !== after) put('progress_logs', { program_id: row.program_id, before, after, reason: `${!old ? 'Tugas baru' : row.verified ? 'Tugas diverifikasi' : 'Tugas diperbarui'}: ${row.title}`.slice(0, 200), actor_name: me?.full_name || 'Sistem' });
    const rec = row.recommendation_id && Store.raw('recommendations', row.recommendation_id);
    if (rec) { const status = row.status === 'Completed' && row.verified ? 'Selesai' : 'Menjadi tugas'; if (rec.status !== status || (!rec.task_id && !old)) writes.push(['recommendations', { ...rec, status, task_id: rec.task_id || row.id, updated_at: now }]); }
  }
  return { row, writes };
}
