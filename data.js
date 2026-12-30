/* LangkahKecil: data, penyimpanan, dan aturan.
   Dua tempat simpan: browser ini saja (D.muat, D.simpan), atau ruang tim (D.pakaiTim, lihat tim.js).
   Halaman lain tidak perlu tahu bedanya: semua perubahan lewat D.ubah. */
(function () {
  'use strict';
  const LK = window.LK, T = LK.tgl, B = LK.baris;
  const D = (LK.data = { S: null });
  const KUNCI = 'langkahkecil.data', KUNCI_UI = 'langkahkecil.tampilan';

  D.WARNA_LABEL = ['#0063cc', '#0f766e', '#7c3aed', '#be185d', '#c2410c', '#15803d', '#0369a1', '#a21caf', '#b45309', '#b91c1c', '#4d7c0f', '#475569'];
  D.JENIS = { belum: 'Belum mulai', jalan: 'Berjalan', selesai: 'Selesai' };

  D.WARNA_IDE = '#fdefd8';
  D.RATA = ['kiri', 'tengah', 'kanan', 'penuh']; /* kosong berarti bawaan: tengah, atau kiri bila kotaknya berisi poin atau nomor */ /* warna kotak mind map yang baru dibuat */

  /* Papan catatan: paling banyak delapan sticky note per papan, supaya tetap rapi. */
  D.MAKS_NOTE = 8;
  D.TEMA = { gabus: 'Gabus kayu', biru: 'Putih bingkai biru' };
  D.WARNA_NOTE = [['#ffe066', 'Kuning'], ['#ffbb70', 'Oranye'], ['#ffa197', 'Koral'], ['#ffabd2', 'Pink'], ['#d0b8ff', 'Ungu'], ['#9acdff', 'Biru'], ['#86e0d2', 'Toska'], ['#b9e492', 'Hijau'], ['#d3dae0', 'Abu-abu']];

  const kertasBawaan = () => [
    ['kuning', '#ffe066', 'Kuning'], ['oranye', '#ffbb70', 'Oranye'], ['koral', '#ffa197', 'Koral'],
    ['pink', '#ffabd2', 'Pink'], ['ungu', '#d0b8ff', 'Ungu'], ['biru', '#9acdff', 'Biru'],
    ['toska', '#86e0d2', 'Toska'], ['hijau', '#b9e492', 'Hijau'], ['abu', '#d3dae0', 'Abu-abu']
  ].map(([id, warna, nama]) => ({ id, warna, nama, arti: '' }));

  D.kosong = () => ({
    versi: 1,
    contoh: false,
    proyek: [],
    status: [
      { id: 'backlog', nama: 'Backlog', warna: '#5b6f8c', jenis: 'belum', batas: null },
      { id: 'todo', nama: 'To Do', warna: '#0063cc', jenis: 'belum', batas: null },
      { id: 'progress', nama: 'In Progress', warna: '#b45309', jenis: 'jalan', batas: null },
      { id: 'review', nama: 'Review', warna: '#7c3aed', jenis: 'jalan', batas: null },
      { id: 'done', nama: 'Done', warna: '#15803d', jenis: 'selesai', batas: null }
    ],
    kelompok: [
      { id: 'pic', nama: 'PIC', bawaan: true, banyak: true, diSticky: true, label: [] },
      { id: 'departemen', nama: 'Departemen', bawaan: true, banyak: false, diSticky: true, label: [] },
      { id: 'divisi', nama: 'Divisi', bawaan: true, banyak: false, diSticky: false, label: [] },
      { id: 'label', nama: 'Label', bawaan: true, banyak: true, diSticky: true, label: [] }
    ],
    kertas: kertasBawaan(),
    task: [],
    tampilan: [],
    mindmap: [],
    ide: [],
    papan: [],
    note: []
  });

  /* ---------- Potongan teks catatan ---------- */
  /* p paragraf, h judul bagian, ul poin, ol bernomor, cl checklist, cx checklist yang sudah dicentang.
     Angka 1 atau 2 di belakangnya berarti sub-poin. */
  D.JENIS_BLOK = ['p', 'h'].concat(...['ul', 'ol', 'cl', 'cx'].map((j) => [j, j + 1, j + 2]));
  D.jenis = (j) => j.replace(/\d$/, '');
  D.dalam = (j) => +(/\d$/.exec(j) || 0);
  D.SOROT = [['Kuning', '#ffe873'], ['Hijau', '#c5f0ab'], ['Biru', '#cbe6ff'], ['Merah muda', '#ffd3e5']];
  /* Gaya: 1 tebal, 2 miring, 4 garis bawah, 8 coret, ditambah 16 x nomor warna sorot. */
  const gayaSah = (g) => (g & 15) | (((g >> 4) & 7) <= D.SOROT.length ? g & 112 : 0);
  D.potong = (t) => (typeof t === 'string' ? [[t, 0]] : Array.isArray(t) ? t.map((x) => (typeof x === 'string' ? [x, 0] : Array.isArray(x) && typeof x[0] === 'string' ? [x[0], gayaSah(x[1])] : ['', 0])) : []);
  /* Kebalikannya, dalam bentuk paling ringkas: potongan bergaya sama digabung, teks tanpa gaya disimpan sebagai teks biasa. */
  D.padat = function (potongan) {
    const p = [];
    potongan.forEach(([t, g]) => { t = t.replace(/\r/g, ''); if (!t) return; const a = p[p.length - 1]; if (a && a[1] === g) a[0] += t; else p.push([t, g]); });
    return !p.length ? '' : p.length === 1 && !p[0][1] ? p[0][0] : p.map((x) => (x[1] ? x : x[0]));
  };
  D.teksBlok = (t) => D.potong(t).map((x) => x[0]).join('');
  /* Nomor tiap baris bernomor: 1. 2. 3., sub-poinnya a. b. c., di bawahnya lagi i. ii. iii. Sama dengan hitungan di gaya.css. */
  const abjad = (n) => (n > 26 ? abjad(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(97 + ((n - 1) % 26));
  const romawi = (n) => [[100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']].reduce((s, [v, r]) => { while (n >= v) { s += r; n -= v; } return s; }, '');
  D.nomorBlok = function (isi) {
    const n = [0, 0, 0];
    return isi.map((b) => { const j = D.jenis(b.j), d = D.dalam(b.j); n.fill(0, j === 'ol' ? d + 1 : d); return j === 'ol' ? [String, abjad, romawi][d](++n[d]) + '.' : ''; });
  };

  /* Catatan tanpa papan (dibuat sebelum ada papan, atau papannya baru saja dihapus orang lain) ditempel ke “Catatan Lama”,
     delapan per papan. Id papannya tetap, jadi dua perangkat yang memindahkannya bersamaan menghasilkan papan yang sama. */
  function tempelkan(papan, note) {
    const isi = new Map(papan.map((p) => [p.id, 0])), lepas = [];
    note.forEach((n) => { if (isi.has(n.papan)) isi.set(n.papan, isi.get(n.papan) + 1); else lepas.push(n); });
    let k = 1;
    lepas.forEach((n) => {
      while ((isi.get('lama-' + k) || 0) >= D.MAKS_NOTE) k++;
      const id = 'lama-' + k; if (!isi.has(id)) { papan.push({ id, nama: 'Catatan Lama' + (k > 1 ? ' ' + k : ''), tema: 'gabus', dibuat: n.dibuat }); isi.set(id, 0); }
      n.papan = id; isi.set(id, isi.get(id) + 1);
    });
  }

  /* ---------- Merapikan data yang dimuat ----------
     Dipakai untuk data lama dan berkas cadangan: isian yang tidak dikenal
     dibuang, isian yang kurang dilengkapi, rujukan mati dilepas. */
  D.rapikan = function (m) {
    if (!m || typeof m !== 'object' || !Array.isArray(m.task) || !Array.isArray(m.proyek)) throw new Error('Isi berkas bukan cadangan LangkahKecil.');
    const b = D.kosong(), teks = (v, d) => (typeof v === 'string' ? v : d || ''), daftar = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
    const warna = (v, d) => (LK.warna.sah(v) ? v.toLowerCase() : d);
    const unik = () => { const s = new Set(); /* id label harus unik di semua kelompok */ return (x) => typeof x.id === 'string' && x.id !== '' && !s.has(x.id) && s.add(x.id); };

    const proyek = daftar(m.proyek).filter(unik()).map((p) => ({
      id: p.id, nama: teks(p.nama, 'Tanpa nama').slice(0, 120), warna: warna(p.warna, '#0063cc'), ket: teks(p.ket),
      target: T.sah(p.target) ? p.target : null, arsip: !!p.arsip, dibuat: +p.dibuat || Date.now()
    }));
    let status = daftar(m.status).filter(unik()).map((s) => ({
      id: s.id, nama: teks(s.nama, 'Status'), warna: warna(s.warna, '#64748b'), jenis: D.JENIS[s.jenis] ? s.jenis : 'jalan',
      batas: Number.isInteger(s.batas) && s.batas > 0 ? s.batas : null
    }));
    if (!status.some((s) => s.jenis === 'selesai') || !status.some((s) => s.jenis !== 'selesai')) status = b.status;
    let kertas = daftar(m.kertas).filter(unik()).map((k) => ({ id: k.id, warna: warna(k.warna, '#ffe066'), nama: teks(k.nama, 'Warna'), arti: teks(k.arti) }));
    if (!kertas.length) kertas = b.kertas;
    const labelUnik = unik();
    const kelompok = daftar(m.kelompok).filter(unik()).map((k) => {
      const label = daftar(k.label).filter(labelUnik).map((l) => ({ id: l.id, induk: typeof l.induk === 'string' ? l.induk : null, nama: teks(l.nama, 'Label'), warna: warna(l.warna, '#475569') }));
      const per = new Map(label.map((l) => [l.id, l]));
      label.forEach((l) => {
        if (l.induk && !per.has(l.induk)) l.induk = null;
        const jejak = new Set([l.id]);
        for (let i = l.induk; i; i = per.get(i).induk) { if (jejak.has(i)) { l.induk = null; break; } jejak.add(i); }
      });
      return { id: k.id, nama: teks(k.nama, 'Kelompok'), bawaan: !!k.bawaan, banyak: !!k.banyak, diSticky: k.diSticky !== false, label };
    });
    b.kelompok.forEach((k, i) => { if (!kelompok.some((x) => x.id === k.id)) kelompok.splice(i, 0, k); });

    const adaP = new Set(proyek.map((p) => p.id)), adaS = new Set(status.map((s) => s.id)), adaK = new Set(kertas.map((k) => k.id));
    const task = daftar(m.task).filter(unik()).filter((t) => adaP.has(t.proyek)).map((t, i) => {
      const label = {};
      kelompok.forEach((k) => {
        const ada = new Set(k.label.map((l) => l.id));
        let ids = t.label && Array.isArray(t.label[k.id]) ? [...new Set(t.label[k.id].filter((x) => ada.has(x)))] : [];
        if (!k.banyak) ids = ids.slice(0, 1);
        if (ids.length) label[k.id] = ids;
      });
      let mulai = T.sah(t.mulai) ? t.mulai : null, selesai = T.sah(t.selesai) ? t.selesai : null;
      if (mulai && selesai && mulai > selesai) [mulai, selesai] = [selesai, mulai];
      return {
        id: t.id, proyek: t.proyek, judul: teks(t.judul, 'Tanpa judul'), kertas: adaK.has(t.kertas) ? t.kertas : kertas[0].id,
        status: adaS.has(t.status) ? t.status : status[0].id, urut: Number.isFinite(t.urut) ? t.urut : i, label, mulai, selesai,
        progres: LK.jepit(Math.round(+t.progres || 0), 0, 100),
        langkah: daftar(t.langkah).map((l) => ({ id: teks(l.id) || LK.id(), teks: teks(l.teks), beres: !!l.beres })),
        tertahan: !!t.tertahan, alasan: teks(t.alasan), tonggak: !!t.tonggak,
        menunggu: Array.isArray(t.menunggu) ? t.menunggu.filter((x) => typeof x === 'string' && x !== t.id) : [],
        catatan: teks(t.catatan), dibuat: +t.dibuat || Date.now(), beresPada: +t.beresPada || null,
        riwayat: daftar(t.riwayat).slice(-40).map((r) => ({ w: +r.w || 0, j: teks(r.j), teks: teks(r.teks), oleh: teks(r.oleh) }))
      };
    });
    const adaT = new Set(task.map((t) => t.id));
    task.forEach((t) => { t.menunggu = t.menunggu.filter((x) => adaT.has(x)); });
    const tampilan = daftar(m.tampilan).filter(unik()).map((v) => ({
      id: v.id, nama: teks(v.nama, 'Tampilan'), view: v.view === 'gantt' ? 'gantt' : 'kanban', baris: teks(v.baris),
      warnaDari: teks(v.warnaDari, 'kertas'), saring: D.rapikanSaring(v.saring)
    }));
    const mindmap = daftar(m.mindmap).filter(unik()).map((x) => ({ id: x.id, nama: teks(x.nama).trim().slice(0, 120) || 'Mind map', dibuat: +x.dibuat || Date.now() }));
    const adaM = new Set(mindmap.map((x) => x.id));
    const ide = daftar(m.ide).filter(unik()).filter((x) => adaM.has(x.mindmap) && !adaM.has(x.id)).map((x, i) => ({
      id: x.id, mindmap: x.mindmap, induk: typeof x.induk === 'string' ? x.induk : null, teks: teks(x.teks).slice(0, 500),
      warna: warna(x.warna, D.WARNA_IDE), rata: D.RATA.includes(x.rata) ? x.rata : null, link: LK.linkSah(x.link), urut: Number.isFinite(x.urut) ? x.urut : i
    }));
    /* Kotak yang induknya sudah dihapus orang lain menempel ke kepala utama, supaya idenya tidak hilang diam-diam. */
    const perIde = new Map(ide.map((x) => [x.id, x])), aman = new Set();
    ide.forEach((x) => {
      if (x.induk && (!perIde.has(x.induk) || perIde.get(x.induk).mindmap !== x.mindmap)) x.induk = null;
      const jejak = new Set();
      for (let y = x; y && !aman.has(y.id); y = perIde.get(y.induk)) { if (jejak.has(y.id)) { y.induk = null; break; } jejak.add(y.id); }
      jejak.forEach((i) => aman.add(i));
    });
    const papan = daftar(m.papan).filter(unik()).map((x) => ({ id: x.id, nama: teks(x.nama).replace(/\s+/g, ' ').trim().slice(0, 120) || 'Papan catatan', tema: D.TEMA[x.tema] ? x.tema : 'gabus', dibuat: +x.dibuat || Date.now() }));
    const note = daftar(m.note).filter(unik()).map((x) => ({
      id: x.id, papan: teks(x.papan), warna: warna(x.warna, D.WARNA_NOTE[0][0]), judul: teks(x.judul).replace(/\s+/g, ' ').trim().slice(0, 200), dibuat: +x.dibuat || Date.now(),
      isi: daftar(x.isi).filter(unik()).map((p) => ({ id: p.id, j: D.JENIS_BLOK.includes(p.j) ? p.j : 'p', t: D.padat(D.potong(p.t)) }))
    }));
    tempelkan(papan, note);
    return { versi: 1, contoh: !!m.contoh, proyek, status, kelompok, kertas, task, tampilan, mindmap, ide, papan, note };
  };

  /* ---------- Muat dan simpan ---------- */
  D.gagalSimpan = null;
  D.simpan = function () {
    if (tim) return;
    try { localStorage.setItem(KUNCI, JSON.stringify(D.S)); D.gagalSimpan = null; }
    catch (e) { D.gagalSimpan = e; if (LK.k) LK.k.kabar('Perubahan belum tersimpan: penyimpanan browser penuh atau diblokir. Unduh cadangan dari Pengaturan > Data.', { lama: 9000 }); }
  };
  D.muat = function () {
    let isi = null;
    try { isi = localStorage.getItem(KUNCI); } catch (e) { D.gagalSimpan = e; }
    if (isi) {
      try { D.S = D.rapikan(JSON.parse(isi)); }
      catch (e) {
        /* Jangan timpa data yang gagal dibaca: simpan salinannya dulu. */
        try { localStorage.setItem(KUNCI + '.rusak', isi); } catch (_) { /* penuh */ }
        D.S = D.kosong();
      }
    } else D.S = LK.contoh();
    indeks(); peta = B.pecah(D.S);
    D.muatUi();
  };
  D.muatUi = function () {
    try { D.ui = JSON.parse(localStorage.getItem(kunciUi())) || {}; } catch (e) { D.ui = {}; }
    D.ui = Object.assign({ lokasi: 'semua', per: {}, skala: 'minggu', ringkas: false, barisKosong: false, lipat: {}, kertasAkhir: 'kuning', bagian: 'label', kelompok: 'pic' }, D.ui);
    if (!D.ui.per || typeof D.ui.per !== 'object') D.ui.per = {};
    if (!D.ui.lipat || typeof D.ui.lipat !== 'object') D.ui.lipat = {};
  };
  const kunciUi = () => KUNCI_UI + (tim ? '.' + tim.nama : '');
  D.simpanUi = () => { try { localStorage.setItem(kunciUi(), JSON.stringify(D.ui)); } catch (e) { /* tidak penting */ } };

  /* Tab lain mengubah data: ikuti, supaya dua tab tidak saling menimpa. */
  window.addEventListener('storage', (e) => {
    if (tim || e.key !== KUNCI || !e.newValue) return;
    try { D.S = D.rapikan(JSON.parse(e.newValue)); } catch (_) { return; }
    mundur.length = maju.length = 0;
    peta = B.pecah(D.S, peta); indeks(); siar({ asal: 'tab' });
  });

  /* ---------- Ruang tim ----------
     tim: { nama, boleh(), oleh(), catat(ubahan, peta) } */
  let tim = null, peta = new Map();
  D.pakaiTim = (t) => { tim = t; D.S = D.kosong(); peta = B.pecah(D.S); indeks(); D.muatUi(); };
  D.boleh = () => !tim || tim.boleh();
  D.adaTim = () => !!tim;
  /* Isi terbaru dari tim. Hanya yang benar-benar berubah yang dikabarkan, supaya halaman tidak digambar ulang percuma. */
  D.muatPeta = function (baru) {
    const lama = peta;
    D.S = D.rapikan(B.rakit(baru)); peta = B.pecah(D.S, baru); indeks();
    tambalan = B.beda(baru, peta).filter((u) => (u.j === 'papan' ? u.b : u.j === 'note' && !u.b && !u.h && u.d.papan)).map((u) => (u.b ? u : { j: u.j, i: u.i, d: { papan: u.d.papan, warna: u.d.warna || peta.get('note/' + u.i).warna } }));
    const ubahan = B.beda(lama, peta);
    if (ubahan.length) siar({ asal: 'tim', ubahan });
  };

  /* Penempatan catatan lama ke papan yang belum tercatat di database. Dikirim sekali oleh tim.js, di luar riwayat urungkan. */
  let tambalan = [];
  D.ambilTambalan = () => { const t = tambalan.filter((u) => peta.has(u.j + '/' + u.i)); tambalan = []; return { ubahan: t, peta }; };

  /* ---------- Ubah, urungkan, ulangi ----------
     Riwayat urungkan menyimpan ubahan kebalikannya saja, bukan seluruh data,
     jadi mengurungkan tidak ikut membatalkan pekerjaan orang lain. */
  const mundur = [], maju = [], pendengar = [];
  let gabungAkhir = null, gabungWaktu = 0;
  D.dengar = (f) => pendengar.push(f);
  const siar = (o) => pendengar.forEach((f) => f(o || {}));
  const kirim = (ubahan) => {
    if (!tim) { D.simpan(); return; }
    if (tim.catat(ubahan, peta) === false && LK.k) LK.k.kabar('Penyimpanan browser penuh atau diblokir. Jangan tutup halaman ini sebelum tertulis “Tersimpan”.', { lama: 9000 });
  };
  /* o.gabung: ketikan beruntun pada isian yang sama dihitung satu langkah urungkan. */
  D.ubah = function (fn, o) {
    o = o || {};
    if (!D.boleh()) { LK.k.kabar('Akun ini hanya bisa melihat.'); siar({}); return undefined; }
    let hasil;
    try { hasil = fn(D.S); }
    catch (e) {
      /* Misalnya task yang sedang digeser baru saja dihapus orang lain: kembalikan keadaan sebelum perubahan. */
      console.error(e); D.S = D.rapikan(B.rakit(peta)); indeks(); siar({});
      LK.k.kabar('Perubahan tidak jadi, karena datanya baru saja berubah. Coba sekali lagi.'); return undefined;
    }
    if (tim) D.S.contoh = false;
    const lama = peta, kini = Date.now(); peta = B.pecah(D.S, lama);
    const ubahan = B.beda(lama, peta), balik = B.beda(peta, lama);
    if (ubahan.length) {
      if (o.gabung && o.gabung === gabungAkhir && kini - gabungWaktu < 2500 && mundur.length) mundur.push(B.gabung(balik, mundur.pop()));
      else { mundur.push(balik); if (mundur.length > 100) mundur.shift(); }
      gabungAkhir = o.gabung || null; gabungWaktu = kini; maju.length = 0;
    }
    indeks(); if (ubahan.length) kirim(ubahan); siar(o);
    return hasil;
  };
  const pindah = (dari, ke) => {
    if (!dari.length || !D.boleh()) return false;
    const lama = peta, mentah = B.terapkan(peta, dari.pop());
    ke.push(B.beda(mentah, lama)); gabungAkhir = null;
    D.S = D.rapikan(B.rakit(mentah)); peta = B.pecah(D.S, mentah); indeks();
    const ubahan = B.beda(lama, peta); if (ubahan.length) kirim(ubahan);
    siar({ asal: 'urung' });
    return true;
  };
  D.urung = () => pindah(mundur, maju);
  D.ulang = () => pindah(maju, mundur);
  D.bisaUrung = () => mundur.length > 0;
  D.bisaUlang = () => maju.length > 0;
  /* Apakah langkah berikutnya hanya mengubah isi satu baris ini? Dipakai Notes, supaya Ctrl+Z di sana tidak membatalkan pekerjaan di halaman lain. */
  const hanya = (dari, j, i) => dari.length > 0 && dari[dari.length - 1].every((u) => u.j === j && u.i === i && !u.h && !u.b);
  D.urungKena = (j, i) => hanya(mundur, j, i);
  D.ulangKena = (j, i) => hanya(maju, j, i);
  D.ganti = (baru) => D.ubah(() => { D.S = baru; });

  /* ---------- Indeks ---------- */
  let ix = {};
  function indeks() {
    const S = D.S;
    ix = { task: new Map(S.task.map((t) => [t.id, t])), proyek: new Map(S.proyek.map((p) => [p.id, p])), status: new Map(S.status.map((s) => [s.id, s])), kertas: new Map(S.kertas.map((k) => [k.id, k])), kelompok: new Map(S.kelompok.map((k) => [k.id, k])), label: new Map(), pohon: new Map(), turunan: new Map(), mindmap: new Map(S.mindmap.map((x) => [x.id, x])), ide: new Map(S.ide.map((x) => [x.id, x])), cabang: new Map(), papan: new Map(S.papan.map((x) => [x.id, x])), note: new Map(S.note.map((x) => [x.id, x])), notePapan: new Map() };
    S.note.forEach((x) => { if (!ix.notePapan.has(x.papan)) ix.notePapan.set(x.papan, []); ix.notePapan.get(x.papan).push(x); });
    S.ide.forEach((x) => { const i = x.induk || x.mindmap; if (!ix.cabang.has(i)) ix.cabang.set(i, []); ix.cabang.get(i).push(x); });
    ix.cabang.forEach((c) => c.sort((a, b) => a.urut - b.urut || (a.id < b.id ? -1 : 1)));
    S.kelompok.forEach((k) => {
      const anak = new Map(), hasil = [];
      k.label.forEach((l) => { const i = l.induk || ''; if (!anak.has(i)) anak.set(i, []); anak.get(i).push(l); });
      const telusur = (l, dalam, akar, jalur) => {
        const j = jalur.concat(l.nama), isi = { l, dalam, akar: akar || l, jalur: j, kelompok: k };
        ix.label.set(l.id, isi); hasil.push(isi);
        const t = new Set([l.id]);
        (anak.get(l.id) || []).forEach((c) => telusur(c, dalam + 1, akar || l, j).forEach((x) => t.add(x)));
        ix.turunan.set(l.id, t);
        return t;
      };
      (anak.get('') || []).forEach((l) => telusur(l, 0, null, []));
      ix.pohon.set(k.id, hasil);
    });
  }
  D.task = (id) => ix.task.get(id);
  D.proyek = (id) => ix.proyek.get(id);
  D.status = (id) => ix.status.get(id) || D.S.status[0];
  D.kertas = (id) => ix.kertas.get(id) || D.S.kertas[0];
  D.kelompok = (id) => ix.kelompok.get(id);
  D.label = (id) => ix.label.get(id);
  D.pohon = (kid) => ix.pohon.get(kid) || [];
  D.turunan = (id) => ix.turunan.get(id) || new Set([id]);
  D.proyekAktif = () => D.S.proyek.filter((p) => !p.arsip);
  D.labelTask = (t, kid) => (t.label[kid] || []).map((id) => ix.label.get(id)).filter(Boolean);
  D.namaKertas = (k) => k.arti || k.nama;

  /* ---------- Hitungan pada task ---------- */
  D.selesai = (t) => D.status(t.status).jenis === 'selesai';
  D.progres = (t) => {
    if (D.selesai(t)) return 100;
    if (t.langkah.length) return Math.round((t.langkah.filter((l) => l.beres).length / t.langkah.length) * 100);
    return t.progres;
  };
  D.rentang = (t) => {
    const a = t.mulai || t.selesai, b = t.selesai || t.mulai;
    if (!a) return null;
    return t.tonggak ? { a: T.no(b), b: T.no(b) } : { a: T.no(a), b: T.no(b) };
  };
  D.telat = (t) => {
    if (D.selesai(t) || !(t.selesai || t.mulai)) return 0;
    return Math.max(0, T.hariIni() - D.rentang(t).b);
  };
  D.sisa = (t) => (t.selesai || t.mulai ? D.rentang(t).b - T.hariIni() : null);
  D.bentrok = (t) => {
    const r = D.rentang(t); if (!r) return [];
    return t.menunggu.map(D.task).filter((p) => { const q = p && D.rentang(p); return q && !D.selesai(p) && r.a <= q.b; });
  };
  D.rataProgres = (daftar) => (daftar.length ? Math.round(daftar.reduce((n, t) => n + D.progres(t), 0) / daftar.length) : 0);

  /* ---------- Saringan ---------- */
  D.saringKosong = () => ({ cari: '', label: {}, status: [], kertas: [], waktu: [], dari: '', sampai: '', tertahan: false });
  D.rapikanSaring = (s) => {
    const b = D.saringKosong(); if (!s || typeof s !== 'object') return b;
    const daftar = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
    b.cari = typeof s.cari === 'string' ? s.cari : '';
    if (s.label && typeof s.label === 'object') for (const k in s.label) { const v = daftar(s.label[k]); if (v.length) b.label[k] = v; }
    b.status = daftar(s.status); b.kertas = daftar(s.kertas); b.waktu = daftar(s.waktu);
    b.dari = T.sah(s.dari) ? s.dari : ''; b.sampai = T.sah(s.sampai) ? s.sampai : ''; b.tertahan = !!s.tertahan;
    return b;
  };
  D.WAKTU = { telat: 'Terlambat', dekat: 'Berakhir dalam 7 hari', tanpa: 'Belum dijadwalkan' };
  const waktuCocok = {
    telat: (t) => D.telat(t) > 0,
    dekat: (t) => { const s = D.sisa(t); return !D.selesai(t) && s !== null && s >= 0 && s <= 7; },
    tanpa: (t) => !D.rentang(t)
  };
  D.cocok = function (t, f) {
    if (f.cari) {
      const kata = f.cari.toLowerCase().split(/\s+/).filter(Boolean);
      const isi = [t.judul, t.catatan, t.alasan, (D.proyek(t.proyek) || {}).nama, ...t.langkah.map((l) => l.teks)];
      for (const k in t.label) t.label[k].forEach((id) => { const l = D.label(id); if (l) isi.push(...l.jalur); });
      const gabung = isi.join(' ').toLowerCase();
      if (!kata.every((k) => gabung.includes(k))) return false;
    }
    for (const kid in f.label) {
      /* Rujukan ke label yang sudah dihapus diabaikan. */
      const pilih = f.label[kid].filter((id) => id === '-' || D.label(id));
      if (!pilih.length) continue;
      const punya = (t.label[kid] || []);
      if (!pilih.some((id) => (id === '-' ? !punya.length : punya.some((p) => D.turunan(id).has(p))))) return false;
    }
    if (f.status.length && !f.status.includes(t.status)) return false;
    if (f.kertas.length && !f.kertas.includes(t.kertas)) return false;
    if (f.tertahan && !t.tertahan) return false;
    if (f.waktu.length && !f.waktu.some((w) => waktuCocok[w] && waktuCocok[w](t))) return false;
    if (f.dari || f.sampai) {
      const r = D.rentang(t); if (!r) return false;
      if (f.dari && r.b < T.no(f.dari)) return false;
      if (f.sampai && r.a > T.no(f.sampai)) return false;
    }
    return true;
  };
  D.jumlahSaring = (f) => Object.keys(f.label).filter((k) => f.label[k].length).length + (f.status.length || f.tertahan ? 1 : 0) + (f.kertas.length ? 1 : 0) + (f.waktu.length || f.dari || f.sampai ? 1 : 0) + (f.cari ? 1 : 0);

  D.taskLokasi = (lokasi) => {
    const aktif = new Set(D.proyekAktif().map((p) => p.id));
    return D.S.task.filter((t) => (lokasi === 'semua' ? aktif.has(t.proyek) : t.proyek === lokasi)).sort((a, b) => a.urut - b.urut);
  };

  /* ---------- Baris (swimlane) dan warna ----------
     Kunci: '' | 'proyek' | 'status' | 'k:<id kelompok>'. Sublabel ikut baris
     label induknya. Task dengan dua PIC tampil di kedua baris PIC itu. */
  D.pilihanBaris = (lokasi, view) => {
    const p = [{ nilai: '', label: 'Tanpa baris' }];
    if (lokasi === 'semua') p.push({ nilai: 'proyek', label: 'Project' });
    if (view === 'gantt') p.push({ nilai: 'status', label: 'Status' });
    return p.concat(D.S.kelompok.map((k) => ({ nilai: 'k:' + k.id, label: k.nama })));
  };
  D.barisSah = (baris, lokasi, view) => (D.pilihanBaris(lokasi, view).some((p) => p.nilai === baris) ? baris : lokasi === 'semua' ? 'proyek' : '');
  D.bagiBaris = function (daftar, baris, tampilKosong) {
    if (!baris) return [{ id: '', nama: '', warna: null, task: daftar }];
    let hasil;
    if (baris === 'proyek') hasil = D.proyekAktif().map((p) => ({ id: p.id, nama: p.nama, warna: p.warna, task: daftar.filter((t) => t.proyek === p.id) }));
    else if (baris === 'status') hasil = D.S.status.map((s) => ({ id: s.id, nama: s.nama, warna: s.warna, task: daftar.filter((t) => t.status === s.id) }));
    else {
      const k = D.kelompok(baris.slice(2)); if (!k) return D.bagiBaris(daftar, '', tampilKosong);
      hasil = k.label.filter((l) => !l.induk).map((l) => { const t = D.turunan(l.id); return { id: l.id, nama: l.nama, warna: l.warna, task: daftar.filter((x) => (x.label[k.id] || []).some((i) => t.has(i))) }; });
      const tanpa = daftar.filter((x) => !(x.label[k.id] || []).length);
      if (tanpa.length || !hasil.length) hasil.push({ id: '-', nama: 'Tanpa ' + k.nama, warna: '#64748b', task: tanpa });
    }
    const isi = tampilKosong ? hasil : hasil.filter((b) => b.task.length);
    return isi.length ? isi : hasil.slice(0, 1);
  };
  D.warnaTask = function (t, dari) {
    if (dari === 'status') { const s = D.status(t.status); return { kunci: s.id, nama: s.nama, warna: LK.warna.campur(s.warna, '#ffffff', 0.55) }; }
    if (dari === 'proyek') { const p = D.proyek(t.proyek); return { kunci: p.id, nama: p.nama, warna: LK.warna.campur(p.warna, '#ffffff', 0.55) }; }
    if (dari && dari.startsWith('k:')) {
      const k = D.kelompok(dari.slice(2)), l = k && D.labelTask(t, k.id)[0];
      if (l) return { kunci: l.akar.id, nama: l.akar.nama, warna: LK.warna.campur(l.akar.warna, '#ffffff', 0.55) };
      if (k) return { kunci: '-', nama: 'Tanpa ' + k.nama, warna: '#d3dae0' };
    }
    const k = D.kertas(t.kertas);
    return { kunci: k.id, nama: D.namaKertas(k), warna: k.warna };
  };

  /* ---------- Perubahan task ---------- */
  const catat = (t, j, teks) => {
    const akhir = t.riwayat[t.riwayat.length - 1], kini = Date.now(), oleh = tim ? tim.oleh() : '';
    if (akhir && akhir.j === j && j !== 'status' && (akhir.oleh || '') === oleh && kini - akhir.w < 6e5) { akhir.w = kini; akhir.teks = teks; }
    else t.riwayat.push({ w: kini, j, teks, oleh });
    if (t.riwayat.length > 40) t.riwayat.shift();
  };
  D.aturStatus = function (t, id) {
    if (t.status === id) return;
    t.status = id; t.beresPada = D.selesai(t) ? Date.now() : null;
    if (D.selesai(t)) t.tertahan = false;
    catat(t, 'status', 'Status menjadi ' + D.status(id).nama);
  };
  D.aturJadwal = function (t, a, b) {
    t.mulai = a == null ? null : T.teks(a); t.selesai = b == null ? null : T.teks(b);
    const r = D.rentang(t);
    catat(t, 'jadwal', r ? 'Jadwal menjadi ' + T.rentang(r.a, r.b) : 'Jadwal dikosongkan');
  };
  D.catatProgres = (t) => catat(t, 'progres', 'Progres menjadi ' + D.progres(t) + '%');
  D.catatTahan = (t) => catat(t, 'tahan', t.tertahan ? 'Ditandai tertahan' : 'Tidak lagi tertahan');
  D.taskBaru = function (isi) {
    const h = T.hariIni();
    return Object.assign({
      id: LK.id(), proyek: null, judul: '', kertas: D.S.kertas.some((k) => k.id === D.ui.kertasAkhir) ? D.ui.kertasAkhir : D.S.kertas[0].id,
      status: D.S.status[0].id, urut: 0, label: {}, mulai: T.teks(h), selesai: T.teks(h + 3), progres: 0, langkah: [], tertahan: false, alasan: '',
      tonggak: false, menunggu: [], catatan: '', dibuat: Date.now(), beresPada: null, riwayat: []
    }, isi || {});
  };
  D.tambahTask = function (S, t) {
    t.urut = S.task.reduce((n, x) => Math.max(n, x.urut), 0) + 1;
    t.riwayat = [{ w: Date.now(), j: 'buat', teks: 'Task dibuat di ' + D.status(t.status).nama, oleh: tim ? tim.oleh() : '' }];
    if (D.selesai(t)) t.beresPada = Date.now();
    S.task.push(t);
  };
  D.hapusTask = (S, id) => { S.task = S.task.filter((t) => t.id !== id); S.task.forEach((t) => { t.menunggu = t.menunggu.filter((x) => x !== id); }); };

  /* Memindah task ke baris lain mengganti label pada kelompok baris itu. */
  D.aturBaris = function (t, baris, dari, ke) {
    if (!baris || dari === ke) return;
    if (baris === 'proyek') { t.proyek = ke; return; }
    if (baris === 'status') { D.aturStatus(t, ke); return; }
    const k = D.kelompok(baris.slice(2)); let ids = t.label[k.id] || [];
    if (ke === '-') ids = [];
    else if (!k.banyak) ids = [ke];
    else {
      const lepas = dari && dari !== '-' ? D.turunan(dari) : new Set(), t2 = D.turunan(ke);
      ids = ids.filter((i) => !lepas.has(i));
      if (!ids.some((i) => t2.has(i))) ids.push(ke);
    }
    if (ids.length) t.label[k.id] = ids; else delete t.label[k.id];
  };
  /* Menyisipkan task di antara dua tetangga pada kolom yang sama. */
  D.aturUrut = function (S, t, sebelum, sesudah) {
    const a = sebelum && D.task(sebelum), b = sesudah && D.task(sesudah);
    if (a && b) t.urut = (a.urut + b.urut) / 2;
    else if (a) t.urut = a.urut + 0.5;
    else if (b) t.urut = b.urut - 0.5;
    /* Cukup task ini yang berubah. Semua dinomori ulang hanya bila celah di antara dua tetangga sudah terlalu sempit. */
    if (!a || !b || b.urut - a.urut > 1e-6) return;
    const semua = S.task.filter((x) => x !== t).sort((x, y) => x.urut - y.urut);
    semua.splice(semua.indexOf(a) + 1, 0, t); semua.forEach((x, i) => { x.urut = i + 1; });
  };

  /* ---------- Ketergantungan ---------- */
  D.lanjutan = (id) => D.S.task.filter((t) => t.menunggu.includes(id));
  D.bergantung = function (id, pada) {
    /* Apakah task id (langsung atau tidak) menunggu task pada? */
    const lihat = new Set(), antre = [id];
    while (antre.length) { const x = D.task(antre.pop()); if (!x || lihat.has(x.id)) continue; lihat.add(x.id); if (x.menunggu.includes(pada)) return true; antre.push(...x.menunggu); }
    return false;
  };
  D.geserLanjutan = function (id) {
    /* Geser semua task lanjutan yang bentrok ke hari setelah pendahulunya selesai. */
    let n = 0; const antre = [id], batas = D.S.task.length * 4;
    for (let i = 0; antre.length && i < batas; i++) {
      const p = D.task(antre.shift()), q = p && D.rentang(p); if (!q) continue;
      D.lanjutan(p.id).forEach((t) => {
        const r = D.rentang(t); if (!r || D.selesai(t) || r.a > q.b) return;
        const g = q.b + 1 - r.a; D.aturJadwal(t, r.a + g, r.b + g); n++; antre.push(t.id);
      });
    }
    return n;
  };

  /* ---------- Label ---------- */
  D.tambahLabel = function (S, kid, nama, induk) {
    const k = S.kelompok.find((x) => x.id === kid), i = induk ? k.label.find((l) => l.id === induk) : null;
    const l = { id: LK.id(), induk: induk || null, nama: nama.trim(), warna: i ? i.warna : D.WARNA_LABEL[k.label.filter((x) => !x.induk).length % D.WARNA_LABEL.length] };
    k.label.push(l);
    return l;
  };
  D.pakaiLabel = (id) => { const t = D.turunan(id), k = D.label(id).kelompok.id; return D.S.task.filter((x) => (x.label[k] || []).some((i) => t.has(i))).length; };
  D.hapusLabel = function (S, id) {
    const buang = D.turunan(id), k = D.label(id).kelompok;
    k.label = k.label.filter((l) => !buang.has(l.id));
    S.task.forEach((t) => { if (t.label[k.id]) { t.label[k.id] = t.label[k.id].filter((x) => !buang.has(x)); if (!t.label[k.id].length) delete t.label[k.id]; } });
  };

  /* ---------- Mind Map ----------
     Kepala utama memakai id mind map-nya, jadi cabang tingkat pertama adalah D.cabang(id mind map). */
  D.mindmap = (id) => ix.mindmap.get(id);
  D.ide = (id) => ix.ide.get(id);
  D.cabang = (id) => ix.cabang.get(id) || [];
  D.diMindmap = () => (D.ui.lokasi.startsWith('m:') ? D.mindmap(D.ui.lokasi.slice(2)) || null : null);
  /* Semua kotak di bawah id, tanpa id itu sendiri. */
  D.turunanIde = (id) => { const hasil = []; const telusur = (i) => D.cabang(i).forEach((x) => { hasil.push(x.id); telusur(x.id); }); telusur(id); return hasil; };
  D.tambahMindmap = (S, nama) => { const m = { id: LK.id(), nama, dibuat: Date.now() }; S.mindmap.push(m); return m.id; };
  D.hapusMindmap = (S, id) => { S.mindmap = S.mindmap.filter((x) => x.id !== id); S.ide = S.ide.filter((x) => x.mindmap !== id); };
  /* induk: id kotak atau id mind map. sesudah: kotak sejajar yang mendahului; kosong berarti paling bawah. */
  D.tambahIde = function (S, mindmap, induk, sesudah) {
    const c = D.cabang(induk), i = sesudah ? c.findIndex((x) => x.id === sesudah) : c.length - 1, a = c[i], b = c[i + 1];
    const x = { id: LK.id(), mindmap, induk: induk === mindmap ? null : induk, teks: '', warna: D.WARNA_IDE, rata: null, link: null, urut: a && b ? (a.urut + b.urut) / 2 : a ? a.urut + 1 : 1 };
    if (a && b && !(b.urut - a.urut > 1e-6)) c.concat(x).sort((p, q) => (p === x ? i + 0.5 : c.indexOf(p)) - (q === x ? i + 0.5 : c.indexOf(q))).forEach((p, n) => { p.urut = n + 1; });
    S.ide.push(x);
    return x.id;
  };
  D.hapusIde = (S, id) => { const buang = new Set(D.turunanIde(id).concat(id)); S.ide = S.ide.filter((x) => !buang.has(x.id)); };

  /* ---------- Notes ----------
     Satu papan berisi paling banyak delapan catatan (sticky note). Urutannya sama dengan urutan di S.note.
     Isi catatan = daftar paragraf {id, j: jenis, t: teks}. t berupa teks biasa, atau daftar potongan [teks, gaya]
     bila ada yang tebal (1), miring (2), bergaris bawah (4), atau dicoret (8). Tidak pernah berupa HTML. */
  D.note = (id) => ix.note.get(id);
  D.papan = (id) => ix.papan.get(id);
  D.notePapan = (id) => ix.notePapan.get(id) || [];
  D.diPapan = () => (D.ui.lokasi.startsWith('n:') ? D.papan(D.ui.lokasi.slice(2)) || null : null);
  D.namaNote = (n) => { if (n.judul) return n.judul; for (const b of n.isi) { const t = D.teksBlok(b.t).trim(); if (t) return t.replace(/\s+/g, ' ').slice(0, 80); } return 'Tanpa judul'; };
  /* Yang tampil di sticky note: judul, beberapa baris pertama, dan hitungan checklist. */
  D.ringkasNote = function (n) {
    const baris = n.isi.map((b) => ({ j: D.jenis(b.j), t: D.teksBlok(b.t).replace(/\s+/g, ' ').trim() })).filter((b) => b.t), judul = n.judul || (baris.length ? baris.shift().t : '');
    const cek = n.isi.filter((b) => /^c/.test(b.j) && D.teksBlok(b.t).trim());
    return { judul, isi: baris.slice(0, 6).map((b) => (b.j === 'ul' ? '• ' : '') + b.t).join('\n').slice(0, 260), beres: cek.filter((b) => D.jenis(b.j) === 'cx').length, total: cek.length };
  };
  D.tambahPapan = function (S) {
    const p = { id: LK.id(), nama: 'Papan Catatan Baru', tema: 'gabus', dibuat: Date.now() };
    S.papan.push(p); D.tambahNote(S, p.id); return p.id;
  };
  D.hapusPapan = (S, id) => { S.papan = S.papan.filter((x) => x.id !== id); S.note = S.note.filter((x) => x.papan !== id); };
  /* Warnanya: yang belum dipakai di papan itu, mulai dari kuning. null bila papannya sudah penuh. */
  D.tambahNote = function (S, papan) {
    const ada = S.note.filter((x) => x.papan === papan); if (ada.length >= D.MAKS_NOTE) return null;
    const w = D.WARNA_NOTE.find(([k]) => !ada.some((x) => x.warna === k)) || D.WARNA_NOTE[0];
    const n = { id: LK.id(), papan, warna: w[0], judul: '', dibuat: Date.now(), isi: [] }; S.note.push(n); return n.id;
  };
  D.hapusNote = (S, id) => { S.note = S.note.filter((x) => x.id !== id); };
  /* ids: urutan baru di satu papan. Catatan di papan lain tidak bergeser. */
  D.urutkanNote = function (S, papan, ids) {
    const milik = S.note.filter((x) => x.papan === papan), ke = (x) => { const i = ids.indexOf(x.id); return i < 0 ? ids.length : i; }, baru = milik.slice().sort((a, b) => ke(a) - ke(b)); let i = 0;
    S.note = S.note.map((x) => (x.papan === papan ? baru[i++] : x));
  };

  /* ---------- Ekspor tabel ---------- */
  D.csv = function (daftar) {
    /* Isian yang diawali = + - @ diberi petik supaya Excel tidak membacanya sebagai rumus. */
    const sel = (v) => { let s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const kop = ['Project', 'Task', 'Status', 'Progres (%)', 'Mulai', 'Estimasi berakhir', 'Durasi (hari)', 'Terlambat (hari)', 'Tertahan', ...D.S.kelompok.map((k) => k.nama), 'Warna', 'Langkah', 'Catatan'];
    const isi = daftar.map((t) => {
      const r = D.rentang(t);
      return [D.proyek(t.proyek).nama, t.judul, D.status(t.status).nama, D.progres(t), t.mulai || '', t.selesai || '', r ? r.b - r.a + 1 : '', D.telat(t) || '', t.tertahan ? t.alasan || 'Ya' : '',
        ...D.S.kelompok.map((k) => D.labelTask(t, k.id).map((l) => l.jalur.join(' > ')).join('; ')), D.namaKertas(D.kertas(t.kertas)),
        t.langkah.map((l) => (l.beres ? '[x] ' : '[ ] ') + l.teks).join('; '), t.catatan];
    });
    return '\ufeff' + [kop, ...isi].map((b) => b.map(sel).join(',')).join('\r\n');
  };
})();
