/* LangkahKecil: masuk, akun, dan sambungan ke ruang tim (Supabase). */
(function () {
  'use strict';
  const LK = window.LK, D = LK.data, K = LK.k, h = LK.h, ikon = LK.ikon, B = LK.baris;
  const N = (LK.tim = {}), KONF = window.LK_KONFIGURASI || {}, KUNCI = 'langkahkecil.masuk', SAYA = 'langkahkecil.saya', PESAN = 'langkahkecil.pesan';
  const adaKonfigurasi = !!(KONF.alamat && KONF.kunciPublik), contoh = new URLSearchParams(location.search).has('contoh');
  /* Dibuka langsung dari berkas, atau memakai ?contoh: tanpa login, data di browser saja. */
  N.aktif = adaKonfigurasi && location.protocol !== 'file:' && !contoh;
  N.modeContoh = adaKonfigurasi && contoh;
  N.PERAN = { admin: ['Super Admin', 'Semua hal, termasuk mengurus akun'], anggota: ['Anggota', 'Menambah dan mengubah project, task, mind map, dan papan catatan'], pelihat: ['Hanya melihat', 'Membuka semua project, mind map, dan catatan tanpa bisa mengubah'] };
  N.saya = null;
  N.admin = () => !!N.saya && N.saya.peran === 'admin';

  let sb = null, mesin = null, saluran = null, status = { menunggu: 0, putus: false };
  const baca = (g, k) => { try { return JSON.parse(g.getItem(k)); } catch (e) { return null; } };
  const tulis = (g, k, v) => { try { if (v == null) g.removeItem(k); else g.setItem(k, JSON.stringify(v)); } catch (e) { /* diblokir */ } };

  /* ---------- Jaringan ---------- */
  function jaringan(url, o) {
    o = o || {};
    const c = new AbortController(), t = setTimeout(() => c.abort(), 25000);
    if (o.signal) o.signal.addEventListener('abort', () => c.abort());
    /* keepalive: simpan terakhir tetap terkirim walau halaman langsung ditutup. */
    const kecil = typeof o.body === 'string' && o.body.length < 50000 && String(url).includes('/rpc/simpan_isi');
    return fetch(url, Object.assign({}, o, { signal: c.signal, keepalive: kecil })).finally(() => clearTimeout(t));
  }
  const klien = (simpan) => window.supabase.createClient(KONF.alamat, KONF.kunciPublik, { auth: { storageKey: simpan ? KUNCI : KUNCI + '.cek', persistSession: simpan, autoRefreshToken: simpan, detectSessionInUrl: false }, global: { fetch: jaringan } });
  const TERJEMAH = [
    [/invalid login credentials/i, 'Username atau kata sandi salah.'], [/failed to fetch|networkerror|load failed|aborted|fetch/i, 'Tidak bisa terhubung. Periksa koneksi internet.'],
    [/rate limit|too many/i, 'Terlalu banyak percobaan. Tunggu sebentar, lalu coba lagi.'], [/different from the old/i, 'Kata sandi baru harus berbeda dari yang sekarang.'],
    [/password should|weak/i, 'Kata sandi terlalu lemah. Pakai minimal 6 karakter.'], [/jwt|session/i, 'Sesi sudah habis. Keluar, lalu masuk lagi.'], [/isi_data_check|violates check/i, 'Satu perubahan ditolak karena isinya terlalu panjang.']
  ];
  const pesan = (e) => { const t = (e && e.message) || String(e), x = TERJEMAH.find(([p]) => p.test(t)); return x ? x[1] : t; };
  const periksa = ({ data, error }) => { if (error) throw error; return data; };
  const rpc = async (nama, isi) => periksa(await sb.rpc(nama, isi));
  /* Membuat, mereset, dan menghapus akun: lewat fungsi server, karena butuh kunci rahasia. */
  async function akun(isi) {
    const { error } = await sb.functions.invoke('akun', { body: isi });
    if (!error) return;
    let p = null; try { p = (await error.context.json()).pesan; } catch (e) { /* bukan jawaban fungsi */ }
    throw new Error(p || pesan(error));
  }
  /* Username disimpan sebagai alamat .invalid, sama seperti di server/akun/index.ts. */
  const alamat = (m) => { m = m.trim().toLowerCase(); return m.includes('@') ? m : m + '@pengguna.invalid'; };
  N.namaMasuk = (email) => String(email || '').replace(/@pengguna\.invalid$/, '');

  /* ---------- Isian ---------- */
  const bidang = (label, el, ket) => h('div.bidang', null, h('label', { for: (el.matches('input, select') ? el : el.querySelector('input')).id }, label, ket && h('small', null, ket)), el);
  const isian = (id, o) => h('input.isian', Object.assign({ id, name: id, autocapitalize: 'none', spellcheck: 'false' }, o));
  /* Kata sandi dengan tombol mata untuk melihat isinya. */
  N.sandi = function (id, o) {
    const m = isian(id, Object.assign({ type: 'password', maxlength: '72' }, o));
    const b = h('button.tombol-ikon', { type: 'button', title: 'Lihat kata sandi', 'aria-label': 'Lihat kata sandi', 'aria-pressed': 'false', onClick: () => {
      const lihat = m.type === 'password'; m.type = lihat ? 'text' : 'password';
      b.setAttribute('aria-pressed', String(lihat)); b.title = lihat ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'; b.setAttribute('aria-label', b.title);
      b.replaceChildren(ikon(lihat ? 'mataTutup' : 'mata', 19)); m.focus();
    } }, ikon('mata', 19));
    const w = h('div.isian-sandi', null, m, b); w.isian = m;
    return w;
  };
  const el = (id) => document.getElementById(id);

  /* ---------- Halaman masuk ---------- */
  function luar(isi) {
    document.body.classList.add('luar'); el('masuk').hidden = false;
    el('masuk').replaceChildren(
      h('div.masuk-isi', null, h('div.masuk-merek', null, h('img', { src: 'aset/logo-ikon.png', alt: '', width: '46', height: '41' }), h('img', { src: 'aset/logo-teks.png', alt: 'LangkahKecil', width: '168', height: '28' })), h('div.masuk-kotak', null, isi)),
      slogan());
  }
  /* Sisi kanan: slogan, dan tangga yang tiap anaknya makin besar. */
  function slogan() {
    const [, sub1, sub2] = K.SLOGAN, tangga = LK.svg('svg', { viewBox: '0 0 640 250', preserveAspectRatio: 'xMaxYMax meet', class: 'masuk-tangga', 'aria-hidden': 'true' });
    let x = 0; [[46, 12], [58, 28], [72, 50], [90, 80], [108, 120], [126, 172], [140, 236]].forEach(([w, t], i) => { tangga.append(LK.svg('rect', { x, y: 250 - t, width: w + 1, height: t, class: 'anak-' + (i + 1) })); x += w; });
    return h('div.masuk-slogan', null, h('div.masuk-kata', null, h('h2', null, K.taglineDua()), h('p.masuk-sub', null, sub1),
      h('p.masuk-sub2', null, sub2.split(/(Mind Map|Kanban|Gantt Chart)/).map((s, i) => (i % 2 ? h('b', null, s) : s)))), tangga);
  }
  const tutupLuar = () => { document.body.classList.remove('luar'); el('masuk').hidden = true; el('masuk').replaceChildren(); };

  /* Formulir dengan tombol yang menunggu jawaban server. */
  function formulir(judul, ket, isi, label, kirim, kaki) {
    const salah = h('p.salah', { role: 'alert', hidden: true }), tombol = h('button.tombol.utama.lebar', { type: 'submit' }, label);
    return h('form', { novalidate: true, onSubmit: async (e) => {
      e.preventDefault(); if (tombol.disabled) return;
      salah.hidden = true; tombol.disabled = true; tombol.textContent = 'Sebentar…';
      try { await kirim(); } catch (x) { salah.textContent = pesan(x); salah.hidden = false; }
      tombol.disabled = false; tombol.textContent = label;
    } }, h('h1', null, judul), ket && h('p.masuk-ket', null, ket), isi, salah, tombol, kaki);
  }
  const wajib = (...d) => { const k = d.find((m) => !m.value.trim()); if (k) { k.focus(); throw new Error('Isi semua kolom dulu.'); } };
  const masukDengan = async (nama, sandi) => { const { user } = periksa(await sb.auth.signInWithPassword({ email: alamat(nama), password: sandi })); await buka(user.id); };
  const linkContoh = () => h('p.masuk-kaki', null, h('a.tautan', { href: '?contoh' }, 'Lihat contoh tanpa akun'));

  function halamanMasuk(kabar) {
    const nama = isian('username', { autocomplete: 'username', autofocus: true }), sandi = N.sandi('password', { autocomplete: 'current-password' });
    luar(formulir('Masuk', kabar || 'Project, mind map, dan catatan tim Anda, sama di semua perangkat.', [bidang('Username atau email', nama), bidang('Kata sandi', sandi)], 'Masuk', async () => { wajib(nama, sandi.isian); await masukDengan(nama.value, sandi.isian.value); },
      [h('p.masuk-ket.kecil', null, 'Lupa kata sandi atau belum punya akun? Hubungi Super Admin tim Anda.'), linkContoh()]));
    nama.focus();
  }
  function halamanSiapkan() {
    const ruang = isian('ruang', { value: 'LangkahKecil', maxlength: '80', autocapitalize: 'words' }), nama = isian('nama', { autocomplete: 'name', maxlength: '60', autocapitalize: 'words' }), masuk = isian('username', { autocomplete: 'username', maxlength: '200' });
    const sandi = N.sandi('sandi-baru', { autocomplete: 'new-password' }), ulang = N.sandi('sandi-ulang', { autocomplete: 'new-password' });
    luar(formulir('Buat akun Super Admin', 'Langkah ini hanya sekali. Akun lain dibuat dari Pengaturan sesudah masuk.', [bidang('Nama tim', ruang), bidang('Nama Anda', nama), bidang('Username atau email', masuk), bidang('Kata sandi', sandi, 'minimal 6 karakter'), bidang('Ulangi kata sandi', ulang)], 'Buat akun dan masuk', async () => {
      wajib(ruang, nama, masuk, sandi.isian, ulang.isian); cocok(sandi, ulang);
      await akun({ aksi: 'siapkan', nama_ruang: ruang.value, nama: nama.value, masuk: masuk.value, sandi: sandi.isian.value });
      await masukDengan(masuk.value, sandi.isian.value);
    }, linkContoh()));
    nama.focus();
  }
  const cocok = (a, b) => { if (a.isian.value.length < 6) { a.isian.focus(); throw new Error('Kata sandi minimal 6 karakter.'); } if (a.isian.value !== b.isian.value) { b.isian.focus(); throw new Error('Kedua kata sandi tidak sama.'); } };
  const halamanTunggu = (judul, teks, tombol) => luar([h('div.masuk-tunggu', { role: 'status' }, !tombol && h('span.putar'), h('h1', null, judul), teks && h('p.masuk-ket', null, teks)), tombol]);

  /* ---------- Mulai ---------- */
  N.mulai = async function () {
    if (!window.supabase) { halamanTunggu('Aplikasi belum lengkap dimuat', 'Periksa koneksi internet, lalu muat ulang halaman ini.', h('button.tombol.utama.lebar', { type: 'button', onClick: () => location.reload() }, 'Muat ulang')); return; }
    sb = klien(true);
    sb.auth.onAuthStateChange((kejadian, sesi) => {
      if (kejadian === 'SIGNED_OUT' && N.saya) setTimeout(() => pergi('Sesi berakhir. Silakan masuk lagi.'), 0); /* sandi diganti, akun dihapus, atau keluar dari tab lain */
      else if (kejadian === 'SIGNED_IN' && sesi && N.saya && sesi.user.id !== N.saya.pengguna) location.reload(); /* tab lain masuk sebagai orang lain */
    });
    const sesi = baca(localStorage, KUNCI), simpanan = baca(localStorage, SAYA), kabar = baca(sessionStorage, PESAN);
    if (kabar) tulis(sessionStorage, PESAN, null);
    if (sesi && sesi.user) { await buka(sesi.user.id, simpanan && simpanan.pengguna === sesi.user.id ? simpanan : null); return; }
    let siap = true;
    halamanTunggu('Menyambungkan…');
    try { siap = await rpc('ruang_siap'); } catch (e) { /* tampilkan halaman masuk; pesan muncul saat mencoba masuk */ }
    if (siap) halamanMasuk(kabar); else halamanSiapkan();
  };

  async function buka(pengguna, simpanan) {
    let s = simpanan;
    if (!s) {
      halamanTunggu('Membuka data tim…');
      try { s = await rpc('saya'); }
      catch (e) { halamanTunggu('Belum bisa terhubung', pesan(e), [h('button.tombol.utama.lebar', { type: 'button', onClick: () => buka(pengguna) }, 'Coba lagi'), h('p.masuk-kaki', null, h('button.tautan', { type: 'button', onClick: () => pergi() }, 'Keluar'))]); return; }
      if (!s) { await pergi('Akun ini tidak punya akses ke ruang tim. Hubungi Super Admin.'); return; }
      s.pengguna = pengguna;
    }
    N.saya = s; tulis(localStorage, SAYA, s); peran();
    let terbuka = false;
    const tampilkan = () => { if (terbuka) return; terbuka = true; tutupLuar(); LK.app.gambar(); };
    mesin = LK.sinkron({
      nama: s.ruang + '.' + pengguna,
      server: { ambil: (sejak) => rpc('ambil_isi', { p_ruang: s.ruang, p_sejak: sejak }), simpan: (ubahan) => rpc('simpan_isi', { p_ruang: s.ruang, p_ubah: ubahan }) },
      tampil: (peta) => { D.muatPeta(peta); tampilkan(); },
      info: (r, kosong) => {
        setTimeout(() => { if (!N.saya || !D.boleh()) return; const t = D.ambilTambalan(); if (t.ubahan.length) mesin.catat(t.ubahan, t.peta); }, 0); /* sesudah isi terbaru tampil */
        const beda = ['peran', 'nama', 'nama_ruang'].filter((f) => N.saya[f] !== r[f]);
        if (beda.length) { beda.forEach((f) => { N.saya[f] = r[f]; }); tulis(localStorage, SAYA, N.saya); peran(); LK.app.gambar(); }
        if (kosong && D.boleh()) { const p = B.pecah(D.kosong()); mesin.catat(B.beda(new Map(), p), p); }
      },
      status: (x) => { const tadi = status; status = x; N.tulisStatus(); if (x.siap) tampilkan(); if (terbuka && x.putus !== tadi.putus) kabarPutus(x); },
      gangguan: (e) => { if (!terbuka) halamanTunggu('Belum bisa terhubung', pesan(e), h('button.tombol.utama.lebar', { type: 'button', onClick: () => { halamanTunggu('Membuka data tim…'); mesin.periksa(); } }, 'Coba lagi')); },
      ditolak: (e) => K.kabar(pesan(e) + ' Tampilan dikembalikan ke isi terakhir di database.', { lama: 9000 }),
      terusir: () => pergi('Akun ini tidak lagi punya akses ke ruang tim.')
    });
    D.pakaiTim({ nama: s.ruang + '.' + pengguna, boleh: () => N.saya.peran !== 'pelihat', oleh: () => N.saya.nama, catat: (u, p) => mesin.catat(u, p) });
    await mesin.mulai();
    if (!N.saya) return;
    /* Kabar langsung: satu baris "ruang" berubah setiap ada yang menyimpan. Bila putus, mesin tetap mengecek berkala. */
    saluran = sb.channel('ruang-' + s.ruang).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'ruang', filter: 'id=eq.' + s.ruang }, (x) => mesin.kabarVersi(x.new.versi))
      .subscribe((st) => { if (st === 'SUBSCRIBED') mesin.periksa(); });
  }
  const peran = () => document.body.classList.toggle('pelihat', N.saya.peran === 'pelihat');
  let waktuPutus = 0, pernahPutus = false;
  function kabarPutus(x) {
    clearTimeout(waktuPutus);
    if (x.putus) waktuPutus = setTimeout(() => { pernahPutus = true; K.kabar(D.boleh() ? 'Sedang offline. Perubahan disimpan di perangkat ini dan terkirim saat tersambung lagi.' : 'Sedang offline. Yang tampil adalah isi terakhir.', { lama: 6000 }); }, 2500);
    else if (pernahPutus) { pernahPutus = false; K.kabar('Tersambung lagi.'); }
  }

  /* Membuang salinan data di perangkat ini, lalu kembali ke halaman masuk. */
  async function pergi(kabar) {
    if (mesin) mesin.berhenti(true);
    N.saya = null; tulis(localStorage, SAYA, null); if (kabar) tulis(sessionStorage, PESAN, kabar);
    try { if (saluran) sb.removeChannel(saluran); await sb.auth.signOut({ scope: 'local' }); } catch (e) { /* tetap keluar */ }
    tulis(localStorage, KUNCI, null); location.reload();
  }
  N.keluar = async function () {
    if (mesin.menunggu()) { K.kabar('Mengirim perubahan terakhir…'); await Promise.race([mesin.periksa(), new Promise((r) => setTimeout(r, 5000))]); }
    const n = mesin.menunggu();
    if (n) K.yakin('Keluar tanpa menyimpan?', n + ' perubahan belum terkirim karena perangkat ini sedang offline. Bila keluar sekarang, perubahan itu hilang.', 'Keluar', () => { pergi(); });
    else pergi();
  };

  /* ---------- Status simpan dan menu pengguna (di sidebar) ---------- */
  N.status = () => status;
  N.tulisStatus = function () {
    if (LK.note) LK.note.tulisStatus();
    const s = el('sinkron'); if (!s) return;
    const n = status.menunggu;
    s.className = 'sinkron' + (status.putus ? ' putus' : n ? ' jalan' : '');
    s.textContent = status.putus ? 'Offline' + (n ? ', ' + n + ' perubahan menunggu' : '') : n ? 'Menyimpan…' : D.boleh() ? 'Semua perubahan tersimpan' : 'Data terbaru';
    s.title = s.textContent;
  };
  N.sisi = function () {
    const s = N.saya;
    setTimeout(N.tulisStatus, 0);
    return [h('p.sinkron', { id: 'sinkron' }), h('button.sisi-isi.sisi-akun', { type: 'button', 'aria-haspopup': 'menu', 'aria-label': 'Akun ' + s.nama, data: { jangkar: 'akun', fokus: 'akun' }, onClick: (e) => K.menu(e.currentTarget, [
      { label: 'Ganti kata sandi', ikon: 'kunci', aksi: N.gantiSandi }, { label: N.admin() ? 'Akun dan tim' : 'Akun saya', ikon: 'orang', aksi: () => LK.app.pengaturan('tim') }, LK.pasang.bisa() && { label: 'Pasang aplikasi', ikon: 'hp', aksi: LK.pasang.mulai }, '-', { label: 'Keluar', ikon: 'keluar', aksi: N.keluar }
    ]) }, h('b.avatar', null, LK.inisial(s.nama)), h('span', null, s.nama, h('small', null, N.PERAN[s.peran][0])), ikon('bawah', 16))];
  };

  /* ---------- Dialog akun ---------- */
  function dialogKirim(judul, isi, label, kirim) {
    const salah = h('p.salah', { role: 'alert', hidden: true }); let jalan = false;
    const d = K.dialog(judul, [isi, salah], [{ label: 'Batal' }, { label, utama: true, aksi: () => {
      if (jalan) return false;
      const b = d.el.querySelector('button[type=submit]'); jalan = true; b.disabled = true; salah.hidden = true;
      Promise.resolve().then(kirim).then(() => d.tutup(), (e) => { salah.textContent = pesan(e); salah.hidden = false; }).finally(() => { jalan = false; b.disabled = false; });
      return false;
    } }]);
  }
  N.gantiSandi = function () {
    const kini = N.sandi('sandi-kini', { autocomplete: 'current-password', data: { awal: '1' } }), baru = N.sandi('sandi-baru', { autocomplete: 'new-password' }), ulang = N.sandi('sandi-ulang', { autocomplete: 'new-password' });
    dialogKirim('Ganti kata sandi', [bidang('Kata sandi sekarang', kini), bidang('Kata sandi baru', baru, 'minimal 6 karakter'), bidang('Ulangi kata sandi baru', ulang)], 'Ganti kata sandi', async () => {
      wajib(kini.isian, baru.isian, ulang.isian); cocok(baru, ulang);
      const { data: { user } } = await sb.auth.getUser(); if (!user) throw new Error('Sesi sudah habis. Keluar, lalu masuk lagi.');
      const cek = await klien(false).auth.signInWithPassword({ email: user.email, password: kini.isian.value });
      if (cek.error) { kini.isian.focus(); throw /invalid login/i.test(cek.error.message) ? new Error('Kata sandi sekarang salah.') : cek.error; }
      periksa(await sb.auth.updateUser({ password: baru.isian.value }));
      K.kabar('Kata sandi sudah diganti.');
    });
  };
  /* Sandi yang mudah ditebak tetap boleh, tetapi akibatnya dijelaskan. */
  const ukur = (sandi, nama) => {
    const p = h('p.petunjuk', null), cek = () => { const v = sandi.isian.value.toLowerCase(), n = nama().trim().toLowerCase().split('@')[0]; const lemah = v && (v === n || v.length < 8 || /^\d+$/.test(v)); p.className = 'petunjuk' + (lemah ? ' awas' : ''); p.textContent = lemah ? 'Mudah ditebak. Siapa pun yang tahu alamat web ini bisa mencoba masuk dengan sandi ini.' : 'Minimal 6 karakter. Sampaikan ke orangnya secara langsung.'; };
    sandi.isian.addEventListener('input', cek); cek();
    return [p, cek];
  };
  const pilihPeran = (nilai) => h('div.pilih-peran', { role: 'radiogroup', 'aria-label': 'Peran' }, Object.keys(N.PERAN).map((p) => h('label', null, h('input', { type: 'radio', name: 'peran', value: p, checked: p === nilai }), h('span', null, h('b', null, N.PERAN[p][0]), N.PERAN[p][1]))));
  N.akunBaru = function (usai) {
    const nama = isian('akun-nama', { maxlength: '60', autocapitalize: 'words', autocomplete: 'off', data: { awal: '1' } }), masuk = isian('akun-masuk', { maxlength: '200', autocomplete: 'off' }), sandi = N.sandi('akun-sandi', { autocomplete: 'new-password' }), peran = pilihPeran('anggota'), [info, cek] = ukur(sandi, () => masuk.value);
    masuk.addEventListener('input', cek);
    dialogKirim('Akun baru', [bidang('Nama', nama), bidang('Username atau email', masuk, 'untuk masuk'), bidang('Kata sandi', sandi), info, h('div.bidang.atas', null, h('span.label', null, 'Peran'), peran)], 'Buat akun', async () => {
      wajib(nama, masuk, sandi.isian);
      await akun({ aksi: 'buat', nama: nama.value, masuk: masuk.value, sandi: sandi.isian.value, peran: peran.querySelector('input:checked').value });
      K.kabar('Akun ' + nama.value.trim() + ' dibuat.'); usai();
    });
  };
  N.resetSandi = function (a) {
    const sandi = N.sandi('akun-sandi', { autocomplete: 'new-password', data: { awal: '1' } }), [info] = ukur(sandi, () => N.namaMasuk(a.email));
    dialogKirim('Kata sandi baru untuk ' + a.nama, [bidang('Kata sandi baru', sandi), info], 'Simpan', async () => { wajib(sandi.isian); await akun({ aksi: 'sandi', pengguna: a.pengguna, sandi: sandi.isian.value }); K.kabar('Kata sandi ' + a.nama + ' sudah diganti.'); });
  };
  N.hapusAkun = (a, usai) => K.yakin('Hapus akun ' + a.nama + '?', 'Orang ini langsung kehilangan akses. Project dan task yang pernah dibuatnya tetap ada.', 'Hapus akun', () => { akun({ aksi: 'hapus', pengguna: a.pengguna }).then(() => { K.kabar('Akun ' + a.nama + ' dihapus.'); usai(); }, (e) => K.kabar(pesan(e), { lama: 7000 })); });
  N.daftar = () => rpc('daftar_anggota', { p_ruang: N.saya.ruang });
  N.aturPeran = (a, p) => rpc('atur_anggota', { p_ruang: N.saya.ruang, p_pengguna: a, p_peran: p });
  N.gantiNama = (a, nama) => rpc('ganti_nama', { p_ruang: N.saya.ruang, p_pengguna: a, p_nama: nama });
  N.gantiNamaRuang = (nama) => rpc('ganti_nama_ruang', { p_ruang: N.saya.ruang, p_nama: nama });
  N.segarkan = () => mesin.periksa();
  N.pesan = pesan;
  N.emailSaya = () => { const s = baca(localStorage, KUNCI); return N.namaMasuk(s && s.user && s.user.email); };
})();
