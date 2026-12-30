/* UNESA Q-TRACK NATIONAL | store.js: penyimpanan data dengan tiga adaptor (Supabase, Claude, simulasi) */
'use strict';
const Store = {
  data: Object.fromEntries(TABLES.map(t => [t, new Map()])), adapter: null, me: null, onchange: () => {},
  all(t) { return [...this.data[t].values()]; },
  raw(t, id) { return this.data[t].get(id); },
  rows(t) { return memo('rows:' + t, () => this.all(t).filter(r => !r.deleted_at && canRead(t, r))); },
  get(t, id) { const r = this.data[t].get(id); return r && canRead(t, r) ? r : undefined; },
  put(t, r) { for (const k of ['start_time', 'end_time']) if (r[k]?.length > 5) r = { ...r, [k]: r[k].slice(0, 5) }; this.data[t].set(r.id, r); },
  touch() { for (const k in cache) delete cache[k]; this.onchange(); },
  clear() { for (const t of TABLES) this.data[t].clear(); for (const k in cache) delete cache[k]; },
  /** Simpan satu baris. Dengan id yang sudah ada = ubah, tanpa id = tambah. Mengembalikan baris tersimpan. */
  async save(t, patch, opt) { const r = await this.adapter.save(t, patch, opt); this.touch(); return r; },
  /** Simpan banyak baris satu tabel sekaligus (impor). */
  async saveMany(t, list, onprogress) { const r = await this.adapter.saveMany(t, list, onprogress); this.touch(); return r; },
  remove(t, id) { return this.save(t, { id, deleted_at: new Date().toISOString() }); },
  conflicts(ev) { return this.adapter.conflicts ? this.adapter.conflicts(ev) : Promise.resolve(findConflicts(ev, this.all('calendar_events').filter(e => !e.deleted_at)).map(c => c)); },
};

/* ===== Adaptor lokal dasar: aturan dijalankan di aplikasi ===== */
class LocalAdapter {
  async persist() {}
  async save(t, patch, opt) {
    const { row, writes } = applyWrite(t, patch, opt);
    await this.persist(writes);
    for (const [k, r] of writes) Store.put(k, r);
    return row;
  }
  async saveMany(t, list, onprogress) {
    const out = []; let i = 0;
    for (const p of list) { out.push(await this.save(t, p, { quiet: true })); onprogress?.(++i, list.length); }
    if (list.length) await this.log({ table_name: t, row_id: 'impor', action: 'Impor', label: `${list.length} baris ${TABLE_LABEL[t].toLowerCase()}`, changes: { id: [null, out.map(r => r.id).slice(0, 500)] } });
    return out;
  }
  async log(r) { const now = new Date().toISOString(), w = [['audit_logs', { id: uuid(), created_at: now, updated_at: now, actor_id: Store.me?.id || null, actor_name: Store.me?.full_name || 'Sistem', ...r }]]; await this.persist(w); Store.put(...w[0]); }
}

/* ===== Mode simulasi: hanya di memori browser, tidak pernah menyentuh data resmi ===== */
class DemoAdapter extends LocalAdapter {
  kind = 'demo'; label = 'Mode simulasi'; files = new Map();
  async start(role = 'super') { Store.clear(); buildDemo(); this.as(role); }
  as(role) { Store.me = Store.all('users').find(u => u.role === role); Store.touch(); }
  async upload(pid, file) { const path = `${pid || 'umum'}/${uuid()}`; this.files.set(path, URL.createObjectURL(file)); return { file_path: path, file_name: file.name, mime: file.type, size: file.size }; }
  async fileUrl(d) { return this.files.get(d.file_path) || null; }
}

/* ===== Mode Claude: database bersama milik artifact ===== */
class ClaudeAdapter extends LocalAdapter {
  kind = 'claude'; label = 'Database tim BPM';
  async start() {
    this.data = Store.data; // tetap memperbarui data resmi walaupun mode simulasi sedang dibuka
    const [db, user, assets] = await Promise.all(['db', 'user', 'assets'].map(n => window.claude.use(n)));
    if (!db) throw new Error('Masuk ke akun Claude Anda untuk membuka database BPM.');
    Object.assign(this, { db, user, assets });
    this.uid = await user?.id(); this.owner = await user?.isOwner() ?? false; this.editor = await user?.canEdit() ?? false;
    this.canWrite = await user?.can?.('data.write') ?? null;
    let left = TABLES.length; const seen = new Set();
    await new Promise((ok, fail) => {
      const timer = setTimeout(() => fail(new Error('Data belum dapat dimuat. Periksa koneksi, lalu buka ulang halaman ini.')), 25000);
      for (const t of TABLES) this.db.collection(t).onSnapshot(s => {
        for (const c of s.docChanges()) c.type === 'removed' ? this.data[t].delete(c.doc.id) : this.data[t].set(c.doc.id, { ...c.doc.data(), id: c.doc.id });
        if (!s.metadata.fromCache && !seen.has(t)) { seen.add(t); if (!--left) { clearTimeout(timer); ok(); } }
        if (!left && Store.adapter === this) { this.identify(); Store.touch(); }
      }, e => { clearTimeout(timer); fail(new Error(e.code === 'revoked' ? 'Akses ke database ini telah berakhir.' : 'Database tidak dapat dibuka: ' + e.message)); });
    });
    this.identify();
  }
  identify() {
    const u = Store.all('users').find(x => x.claude_id === this.uid && x.active && !x.deleted_at);
    Store.me = u ? (this.owner ? { ...u, role: 'super' } : u) : (this.owner ? { id: 'owner', role: 'super', full_name: 'Pemilik aplikasi', virtual: true } : this.editor ? { id: 'editor', role: 'admin', full_name: 'Administrator BPM', virtual: true } : null);
  }
  async requestAccess(name, email) { await this.db.doc('access_requests/' + this.uid).set({ name, email, at: new Date().toISOString() }); }
  async requests() { const s = await this.db.collection('access_requests').get(); return s.docs.map(d => ({ ...d.data(), id: d.id })).filter(r => !Store.all('users').some(u => u.claude_id === r.id && !u.deleted_at)); }
  async write(t, r) {
    const { id, ...body } = r; for (const k in body) if (body[k] === undefined) delete body[k];
    for (let n = 0; ; n++) try { return await this.db.doc(`${t}/${id}`).set(body); }
    catch (e) {
      if (['unavailable', 'resource_exhausted'].includes(e.code) && n < 5) { await new Promise(z => setTimeout(z, 600 * 2 ** n + Math.random() * 400)); continue; }
      throw new Error(e.code === 'quota_exceeded' ? 'Kapasitas database penuh. Buat cadangan, lalu hubungi pengelola.' : e.code === 'invalid_argument' ? 'Akun Claude Anda hanya memiliki akses baca pada data ini.' : 'Perubahan belum tersimpan: ' + (e.message || e.code));
    }
  }
  async persist(writes) { for (const [t, r] of writes) await this.write(t, r); }
  async upload(pid, file) {
    if (!this.assets) throw new Error('Unggah berkas membutuhkan akses Editor. Gunakan tautan dokumen.');
    try { const a = await this.assets.upload(file); return { file_path: a.id, file_name: file.name, mime: a.contentType, size: a.sizeBytes }; }
    catch (e) { throw new Error(e.message || 'Berkas tidak dapat diunggah. Gunakan PDF atau gambar, atau isi tautan dokumen.'); }
  }
  async fileUrl(d) { return '/_blob/' + encodeURIComponent(d.file_path); }
}

/* ===== Mode Supabase: hak akses ditegakkan PostgreSQL (Row Level Security) ===== */
class SupabaseAdapter {
  kind = 'supabase'; label = 'Server UNESA'; since = {};
  constructor(cfg) { this.sb = supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey); }
  msg(e) {
    const m = e?.message || String(e);
    if (e?.code === '42501' || /row-level security/.test(m)) return 'Akun Anda tidak berwenang melakukan perubahan ini.';
    if (e?.code === '23505') return 'Data yang sama sudah terdaftar (kode, email, nomor SK, atau catatan ganda).';
    if (/Failed to fetch|NetworkError/.test(m)) return 'Server tidak dapat dihubungi. Periksa koneksi internet.';
    return m;
  }
  chk({ data, error }) { if (error) throw Object.assign(new Error(this.msg(error)), { code: error.code }); return data; }
  async session() { return (await this.sb.auth.getSession()).data.session; }
  async signIn(email, password) { const { error } = await this.sb.auth.signInWithPassword({ email, password }); if (error) throw new Error(/invalid login/i.test(error.message) ? 'Email atau kata sandi salah.' : /not confirmed/i.test(error.message) ? 'Email belum dikonfirmasi. Buka tautan pada email aktivasi.' : this.msg(error)); }
  async signUp(email, password) { this.chk(await this.sb.auth.signUp({ email, password, options: { emailRedirectTo: location.href.split('#')[0] } })); }
  async resetPassword(email) { this.chk(await this.sb.auth.resetPasswordForEmail(email, { redirectTo: location.href.split('#')[0] })); }
  async setPassword(password) { this.chk(await this.sb.auth.updateUser({ password })); }
  async signOut() { await this.sb.auth.signOut(); }
  async fetch(t, since) {
    const out = [], size = 1000;
    for (let i = 0; ; i += size) {
      let q = this.sb.from(t).select('*').order('updated_at').order('id').range(i, i + size - 1);
      if (since) q = q.gte('updated_at', new Date(new Date(since) - 5000).toISOString()); // tumpang tindih 5 detik agar transaksi yang selesai belakangan tidak terlewat
      if (t === 'audit_logs' && !since) { q = this.sb.from(t).select('*').order('updated_at', { ascending: false }).limit(1000); }
      const d = this.chk(await q); out.push(...d); if (d.length < size || t === 'audit_logs') break;
    }
    return out;
  }
  async start() {
    const s = await this.session(); if (!s) return false;
    const me = this.chk(await this.sb.from('users').select('*').eq('auth_id', s.user.id).maybeSingle());
    if (!me || !me.active) { await this.signOut(); throw new Error('Email ini belum didaftarkan oleh Super Administrator, atau akunnya dinonaktifkan.'); }
    Store.clear(); Store.me = me; await this.pull();
    this.timer ??= setInterval(() => document.visibilityState === 'visible' && Store.adapter === this && this.pull().catch(() => {}), 45000);
    return true;
  }
  async pull(tables = TABLES) {
    let n = 0;
    await Promise.all(tables.map(async t => { const d = await this.fetch(t, this.since[t]); for (const r of d) { if (Store.raw(t, r.id)?.updated_at === r.updated_at) continue; Store.put(t, r); n++; if (!this.since[t] || r.updated_at > this.since[t]) this.since[t] = r.updated_at; } }));
    if (n) { Store.me = Store.raw('users', Store.me.id) || Store.me; Store.touch(); }
  }
  async save(t, patch) {
    const clean = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
    let row;
    if (patch.id && Store.raw(t, patch.id)) {
      const { id, ...body } = clean, d = this.chk(await this.sb.from(t).update(body).eq('id', id).select());
      if (!d.length) throw new Error('Akun Anda tidak berwenang melakukan perubahan ini.'); row = d[0];
    } else row = this.chk(await this.sb.from(t).insert(clean).select())[0];
    Store.put(t, row); await this.pull(['tasks', 'recommendations', 'progress_logs', 'notifications', ...(Can.lead() ? ['audit_logs'] : [])]);
    return Store.raw(t, row.id);
  }
  async saveMany(t, list, onprogress) {
    const out = [], news = list.filter(r => !(r.id && Store.raw(t, r.id)));
    for (let i = 0; i < news.length; i += 200) { out.push(...this.chk(await this.sb.from(t).insert(news.slice(i, i + 200), { defaultToNull: false }).select())); onprogress?.(out.length, list.length); }
    for (const r of list) if (!news.includes(r)) { const { id, ...b } = r; out.push(...this.chk(await this.sb.from(t).update(b).eq('id', id).select())); onprogress?.(out.length, list.length); }
    for (const r of out) Store.put(t, r); await this.pull(); return out;
  }
  async conflicts(ev) { return this.chk(await this.sb.rpc('check_conflicts', { d: ev.date, s: ev.start_time, e: ev.end_time, members: ev.team || [], pid: ev.program_id || null, skip: ev.id || null })); }
  async upload(pid, file) {
    const path = `${pid || 'umum'}/${uuid()}-${file.name.replace(/[^\w.-]+/g, '_').slice(-80)}`;
    const { error } = await this.sb.storage.from('dokumen').upload(path, file, { contentType: file.type || 'application/octet-stream' });
    if (error) throw new Error(this.msg(error)); return { file_path: path, file_name: file.name, mime: file.type, size: file.size };
  }
  async fileUrl(d) { const { data, error } = await this.sb.storage.from('dokumen').createSignedUrl(d.file_path, 600); if (error) throw new Error(this.msg(error)); return data.signedUrl; }
}
