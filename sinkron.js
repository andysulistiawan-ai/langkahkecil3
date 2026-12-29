/* LangkahKecil: data sebagai baris-baris kecil, dan pengirimannya ke ruang tim.

   LK.baris mengubah seluruh data (S) menjadi peta "jenis/id" -> isi, lalu membandingkan dua peta.
   Hasilnya daftar ubahan kecil {j: jenis, i: id, b: baru, h: hapus, d: bagian yang berubah}. Daftar yang sama
   dipakai untuk urungkan/ulangi dan untuk dikirim ke database, jadi mengubah tanggal tidak menimpa catatan
   yang sedang diketik orang lain pada task yang sama. */
(function () {
  'use strict';
  const LK = window.LK, B = (LK.baris = {});
  const DAFTAR = ['proyek', 'status', 'kelompok', 'kertas', 'tampilan', 'mindmap', 'papan', 'note']; /* urutannya disimpan di isian "no" */
  const kunci = (j, i) => j + '/' + i;
  const belah = (k) => { const n = k.indexOf('/'); return [k.slice(0, n), k.slice(n + 1)]; };
  const sama = (a, b) => a === b || (a == null && b == null) || (a != null && b != null && typeof a === 'object' && typeof b === 'object' && JSON.stringify(a) === JSON.stringify(b));
  const tiru = (v) => (v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v);
  const bersih = (d) => { const x = {}; for (const f in d) if (d[f] != null) x[f] = d[f]; return x; };

  /* Nomor urut. Yang tidak pindah tetap memakai nomor lamanya, sehingga memindah satu baris hanya mengubah satu baris. */
  function nomori(ids, lama) {
    const n = ids.map((id) => { const v = lama(id); return Number.isFinite(v) ? v : null; });
    const urut = (a, b) => n[a] < n[b] || (n[a] === n[b] && ids[a] < ids[b]);
    if (n.every((v, i) => v !== null && (!i || urut(i - 1, i)))) return n;
    const panjang = [], dari = [], tetap = new Set(); let ujung = -1;
    ids.forEach((_, i) => {
      panjang[i] = 0; dari[i] = -1; if (n[i] === null) return;
      panjang[i] = 1;
      for (let k = 0; k < i; k++) if (panjang[k] && urut(k, i) && panjang[k] + 1 > panjang[i]) { panjang[i] = panjang[k] + 1; dari[i] = k; }
      if (ujung < 0 || panjang[i] > panjang[ujung]) ujung = i;
    });
    for (let i = ujung; i >= 0; i = dari[i]) tetap.add(i);
    const hasil = [];
    for (let i = 0; i < ids.length;) {
      if (tetap.has(i)) { hasil.push(n[i++]); continue; }
      let j = i; while (j < ids.length && !tetap.has(j)) j++;
      const a = i ? hasil[i - 1] : j < ids.length ? n[j] - (j - i) - 1 : 0, langkah = j < ids.length ? (n[j] - a) / (j - i + 1) : 1;
      for (let k = 1; i < j; i++, k++) hasil.push(a + langkah * k);
    }
    const rapat = hasil.some((v, i) => i && !(v - hasil[i - 1] > 1e-7) && !(tetap.has(i) && tetap.has(i - 1)));
    return rapat ? ids.map((_, i) => i + 1) : hasil;
  }

  /* Catatan: tiap paragraf menjadi bagian sendiri, jadi dua orang bisa menulis di catatan yang sama. */
  function paragraf(x, d, r) {
    delete d.isi;
    const urut = nomori(x.isi.map((b) => b.id), (id) => (r && r['b:' + id] ? r['b:' + id][0] : null));
    x.isi.forEach((b, i) => { d['b:' + b.id] = [urut[i], b.j, tiru(b.t)]; });
  }

  /* lama: peta sebelumnya, sumber nomor urut. */
  B.pecah = function (S, lama) {
    const p = new Map(), no = (j) => (id) => { const r = lama && lama.get(kunci(j, id)); return r ? r.no : null; };
    p.set('meta/meta', { contoh: !!S.contoh });
    DAFTAR.forEach((j) => {
      const urut = nomori(S[j].map((x) => x.id), no(j));
      S[j].forEach((x, i) => { const d = { no: urut[i] }; for (const f in x) if (f !== 'id' && f !== 'label') d[f] = tiru(x[f]); if (j === 'note') paragraf(x, d, lama && lama.get(kunci(j, x.id))); p.set(kunci(j, x.id), d); });
    });
    S.kelompok.forEach((k) => {
      const urut = nomori(k.label.map((l) => l.id), no('label'));
      k.label.forEach((l, i) => p.set(kunci('label', l.id), { kelompok: k.id, induk: l.induk, nama: l.nama, warna: l.warna, no: urut[i] }));
    });
    S.task.forEach((t) => {
      const d = {}, r = (lama && lama.get(kunci('task', t.id))) || {};
      for (const f in t) if (!['id', 'label', 'langkah', 'riwayat', 'menunggu'].includes(f)) d[f] = t[f];
      for (const k in t.label) d['l:' + k] = t.label[k].slice();
      t.menunggu.forEach((x) => { d['m:' + x] = 1; });
      const urut = nomori(t.langkah.map((l) => l.id), (id) => (r['g:' + id] ? r['g:' + id][0] : null));
      t.langkah.forEach((l, i) => { d['g:' + l.id] = [urut[i], l.teks, l.beres ? 1 : 0]; });
      t.riwayat.forEach((x) => { d['r:' + x.w + '-' + x.j] = [x.teks, x.oleh || '']; });
      p.set(kunci('task', t.id), d);
    });
    S.ide.forEach((x) => { const d = Object.assign({}, x); delete d.id; p.set(kunci('ide', x.id), d); });
    return p;
  };

  /* Kebalikan pecah. Hasilnya selalu dilewatkan D.rapikan. */
  B.rakit = function (p) {
    const S = { versi: 1, contoh: false, task: [], ide: [] }, label = [], urutkan = (d) => d.sort((a, b) => (a.no || 0) - (b.no || 0) || (a.id < b.id ? -1 : 1));
    DAFTAR.forEach((j) => { S[j] = []; });
    p.forEach((d, k) => {
      const [j, id] = belah(k);
      if (j === 'meta') S.contoh = !!d.contoh;
      else if (j === 'label') label.push(Object.assign({ id }, d));
      else if (j === 'ide') S.ide.push(Object.assign({ id }, d));
      else if (j === 'note') {
        const n = { id, isi: [] };
        for (const f in d) if (!f.startsWith('b:')) n[f] = tiru(d[f]); else if (Array.isArray(d[f])) n.isi.push({ id: f.slice(2), no: d[f][0], j: d[f][1], t: tiru(d[f][2]) });
        urutkan(n.isi); S.note.push(n);
      }
      else if (j === 'task') {
        const t = { id, label: {}, langkah: [], menunggu: [], riwayat: [] };
        for (const f in d) {
          const v = d[f], x = f.slice(2);
          if (f[1] !== ':') t[f] = tiru(v);
          else if (v == null) continue;
          else if (f[0] === 'l' && Array.isArray(v)) t.label[x] = v.slice();
          else if (f[0] === 'm') t.menunggu.push(x);
          else if (f[0] === 'g' && Array.isArray(v)) t.langkah.push({ id: x, no: v[0], teks: v[1], beres: !!v[2] });
          else if (f[0] === 'r' && Array.isArray(v)) { const n = x.indexOf('-'); t.riwayat.push({ w: +x.slice(0, n), j: x.slice(n + 1), teks: v[0], oleh: v[1] }); }
        }
        urutkan(t.langkah); t.riwayat.sort((a, b) => a.w - b.w); t.menunggu.sort();
        S.task.push(t);
      } else if (S[j]) S[j].push(Object.assign({ id }, tiru(d)));
    });
    DAFTAR.forEach((j) => urutkan(S[j]));
    urutkan(label);
    S.kelompok.forEach((k) => { k.label = label.filter((l) => l.kelompok === k.id); });
    S.task.sort((a, b) => (a.dibuat || 0) - (b.dibuat || 0) || (a.id < b.id ? -1 : 1));
    S.ide.sort((a, b) => (a.id < b.id ? -1 : 1));
    return S;
  };

  B.beda = function (A, Z) {
    const hasil = [];
    Z.forEach((z, k) => {
      const a = A.get(k), [j, i] = belah(k); let d = null;
      if (a === z) return;
      if (!a) { hasil.push({ j, i, b: true, d: z }); return; }
      for (const f in z) if (!sama(a[f], z[f])) (d = d || {})[f] = z[f] === undefined ? null : z[f];
      for (const f in a) if (a[f] != null && !(f in z)) (d = d || {})[f] = null;
      if (d) hasil.push({ j, i, d });
    });
    A.forEach((_, k) => { if (!Z.has(k)) { const [j, i] = belah(k); hasil.push({ j, i, h: true }); } });
    return hasil;
  };
  B.terapkan = function (p, ubahan) {
    if (!ubahan.length) return p;
    const m = new Map(p);
    ubahan.forEach((u) => {
      const k = kunci(u.j, u.i);
      if (u.h) m.delete(k);
      else if (u.b) m.set(k, bersih(u.d));
      else if (m.has(k)) m.set(k, bersih(Object.assign({}, m.get(k), u.d))); /* baris yang sudah dihapus orang lain tidak dihidupkan lagi */
    });
    return m;
  };
  /* Dua daftar ubahan berurutan menjadi satu. */
  B.gabung = function (a, b) {
    const m = new Map(a.map((u) => [kunci(u.j, u.i), u]));
    b.forEach((u) => {
      const k = kunci(u.j, u.i), l = m.get(k);
      if (!l || u.h || u.b) { m.delete(k); m.set(k, u); }
      else if (!l.h) m.set(k, Object.assign({}, l, { d: Object.assign({}, l.d, u.d) }));
    });
    return [...m.values()];
  };

  /* ---------- Mesin sinkron ----------
     dasar  = isi terakhir yang diketahui dari database, sampai versi "kursor"
     antre  = ubahan di perangkat ini yang belum terkirim (tetap ada walau halaman ditutup atau internet putus)
     Yang tampil = dasar + kirim + antre.

     o: { nama, server: {ambil(sejak), simpan(ubahan)}, tampil(peta), info(hasil), status(s), ditolak(e), terusir() } */
  LK.sinkron = function (o) {
    const DASAR = 'langkahkecil.tim.' + o.nama, ANTRE = 'langkahkecil.antre.' + o.nama + '.', milikku = ANTRE + LK.id(), BANYAK = 400;
    let dasar = new Map(), kursor = 0, kirim = [], antre = [], bolehTulis = true, tutup = false;
    let sibuk = false, tarik = true, pernah = false, jadwal = 0, gagal = 0, banyak = BANYAK, terakhir = '';
    const lihat = () => B.terapkan(B.terapkan(dasar, kirim), antre);
    const tulis = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
    const baca = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
    const simpanDasar = () => { if (!tulis(DASAR, { k: kursor, d: [...dasar] })) tulis(DASAR, null); };
    const simpanAntre = () => { const semua = B.gabung(kirim, antre); return tulis(milikku, semua.length ? semua : null); };
    const kabari = () => {
      const s = { menunggu: kirim.length + antre.length, putus: gagal > 0 || navigator.onLine === false, siap: pernah || kursor > 0 }, k = JSON.stringify(s);
      if (k !== terakhir) { terakhir = k; o.status(s); }
    };

    /* Ubahan yang tertinggal dari tab atau kunjungan sebelumnya. Kunci (lock) menandai tab yang masih hidup. */
    async function pungut() {
      let ada = false;
      const ambil = (k) => { const u = baca(k); if (Array.isArray(u) && u.length) { antre = B.gabung(u, antre); ada = true; } if (simpanAntre()) tulis(k, null); };
      const semua = Object.keys(localStorage).filter((k) => k.startsWith(ANTRE) && k !== milikku);
      for (const k of semua) { if (navigator.locks) await navigator.locks.request(k, { ifAvailable: true }, (l) => { if (l) ambil(k); }); else ambil(k); }
      if (ada) o.tampil(lihat());
      return ada;
    }

    /* Tetap = ditolak database, mengulang tidak ada gunanya. Selain itu dianggap gangguan sementara. */
    const tetap = (e) => /^(22|23|42|54|P0)/.test(e.code || '');

    async function dorong() {
      let ukuran = 0, n = 0;
      while (n < antre.length && n < banyak && (n === 0 || ukuran < 400000)) ukuran += JSON.stringify(antre[n++]).length;
      kirim = antre.slice(0, n); antre = antre.slice(n);
      try {
        const v = await o.server.simpan(kirim);
        dasar = B.terapkan(dasar, kirim); kirim = []; banyak = BANYAK;
        if (v === kursor + 1) kursor = v; else tarik = true;
        simpanAntre(); simpanDasar();
      } catch (e) {
        if (!tetap(e)) { antre = B.gabung(kirim, antre); kirim = []; throw e; }
        if (e.code === '42501') { kirim = []; antre = []; simpanAntre(); tarik = true; o.ditolak(e); o.tampil(lihat()); return; } /* peran sudah diganti */
        if (kirim.length > 1) { banyak = Math.ceil(kirim.length / 2); antre = B.gabung(kirim, antre); kirim = []; return; } /* cari baris yang ditolak */
        kirim = []; simpanAntre(); tarik = true; o.ditolak(e); o.tampil(lihat());
      }
    }
    async function ambil() {
      tarik = false;
      try {
        let r = await o.server.ambil(kursor);
        if (r && r.versi < kursor) { kursor = 0; dasar = new Map(); r = await o.server.ambil(0); } /* database dipulihkan ke cadangan lama */
        if (tutup) return;
        if (!r) { o.terusir(); return; }
        const pertama = kursor === 0;
        if (pertama) dasar = new Map();
        dasar = B.terapkan(dasar, r.baris.map((x) => (x.h ? x : { j: x.j, i: x.i, b: true, d: x.d })));
        kursor = r.versi; bolehTulis = r.peran !== 'pelihat';
        pernah = true;
        if (r.baris.length) simpanDasar();
        if (!bolehTulis && antre.length) { antre = []; simpanAntre(); o.ditolak({ message: 'Akun ini hanya bisa melihat.' }); o.tampil(lihat()); }
        o.info(r, !dasar.size);
        if (r.baris.length || pertama) o.tampil(lihat());
      } catch (e) { tarik = true; throw e; }
    }
    async function putar() {
      if (sibuk || tutup) return;
      sibuk = true; clearTimeout(jadwal);
      try {
        while ((antre.length && bolehTulis) || tarik) { if (antre.length && bolehTulis && (pernah || kursor > 0)) await dorong(); else await ambil(); if (tutup) return; kabari(); }
        gagal = 0;
      } catch (e) {
        gagal++; if (o.gangguan) o.gangguan(e);
        jadwal = setTimeout(putar, Math.min(30000, 1500 * Math.pow(2, Math.min(gagal, 5))) * (0.75 + Math.random() / 2));
      } finally { sibuk = false; if (!tutup) kabari(); }
    }
    const segera = (ms) => { clearTimeout(jadwal); jadwal = setTimeout(putar, ms); };
    const cekBaru = () => { if (document.visibilityState === 'visible') { tarik = true; pungut().then(putar); } };
    const sembunyi = () => { if (document.visibilityState === 'hidden') putar(); else cekBaru(); };
    const daring = () => { gagal = 0; cekBaru(); };
    const detak = setInterval(cekBaru, 45000);
    document.addEventListener('visibilitychange', sembunyi);
    window.addEventListener('online', daring); window.addEventListener('offline', kabari);

    return {
      /* Menampilkan salinan di perangkat dulu (bila ada), lalu mengambil yang terbaru. */
      async mulai() {
        if (navigator.locks) navigator.locks.request(milikku, () => new Promise((r) => { this.lepasKunci = r; }));
        const s = baca(DASAR);
        if (s && Array.isArray(s.d) && s.k > 0) { dasar = new Map(s.d); kursor = s.k; o.tampil(lihat()); }
        await pungut(); await putar();
      },
      catat(ubahan, peta) {
        const ada = lihat();
        /* Baris bawaan yang hanya ada di perangkat ini (belum pernah tersimpan) dikirim utuh. */
        const u = ubahan.filter((x) => x.j !== 'meta').map((x) => (x.b || x.h || ada.has(kunci(x.j, x.i)) ? x : { j: x.j, i: x.i, b: true, d: peta.get(kunci(x.j, x.i)) }));
        if (!u.length) return true;
        antre = B.gabung(antre, u);
        const aman = simpanAntre(); kabari(); segera(gagal ? 1500 : 400);
        return aman;
      },
      kabarVersi(v) { if (v <= kursor) return; tarik = true; if (!sibuk) segera(60); },
      periksa() { tarik = true; return putar(); },
      menunggu: () => kirim.length + antre.length,
      /* bersihkan: buang salinan di perangkat ini (saat keluar dari akun). */
      berhenti(bersihkan) {
        tutup = true; clearTimeout(jadwal); clearInterval(detak);
        document.removeEventListener('visibilitychange', sembunyi); window.removeEventListener('online', daring); window.removeEventListener('offline', kabari);
        if (bersihkan) { tulis(DASAR, null); tulis(milikku, null); }
        if (this.lepasKunci) this.lepasKunci();
      }
    };
  };
})();
