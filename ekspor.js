/* LangkahKecil: simpan papan sebagai gambar PNG atau PDF.
   Papan digambar ulang di kanvas, jadi hasilnya memuat seluruh isi papan,
   bukan hanya bagian yang terlihat di layar. Setelan otomatisnya A4 landscape
   untuk PNG maupun PDF; papan yang panjang dibagi ke beberapa halaman.
   PDF ditulis langsung di sini (satu gambar per halaman) tanpa pustaka tambahan.
   Satu catatan diunduh sebagai PDF A4 tegak dengan link yang bisa diklik, atau sebagai satu gambar PNG setinggi isinya. */
(function () {
  'use strict';
  const LK = window.LK, D = LK.data, K = LK.k, T = LK.tgl, G = LK.gantt, h = LK.h, ikon = LK.ikon, W = LK.warna;
  const X = (LK.ekspor = {});
  const JUDUL = 'Gabarito, "Trebuchet MS", sans-serif', ISI = '"Hanken Grotesk", "Segoe UI", sans-serif';
  const C = { tinta: '#0b1f42', tinta2: '#3a4d6b', garis: '#b9c9dc', garis2: '#d9e3ef', sel: '#edf3fa', kop: '#ffffff', awas: '#b3261e', kini: '#0063cc' };
  const TEPI = 32;
  /* Ukuran landscape dalam poin (1/72 inci). */
  const KERTAS = { a4: { nama: 'A4', w: 841.89, h: 595.28 }, a3: { nama: 'A3', w: 1190.55, h: 841.89 } };
  const TEPI_KERTAS = 20, KAKI = 16, DPI = 300;
  /* Skala papan ke lebar kertas, dan tinggi isi (dalam satuan papan) yang muat di satu halaman. */
  function ukurKertas(p, lebar) {
    const K0 = KERTAS[p.kertas]; if (!K0) return null;
    const s = (K0.w - TEPI_KERTAS * 2) / lebar;
    return { K0, s, penuh: (K0.h - TEPI_KERTAS * 2 - KAKI) / s };
  }

  /* ---------- Alat gambar ---------- */
  const uk = document.createElement('canvas').getContext('2d');
  const lebarTeks = (s, huruf) => { uk.font = huruf; return uk.measureText(s).width; };
  function pendekkan(s, huruf, maks) {
    if (lebarTeks(s, huruf) <= maks) return s;
    let a = 0, b = s.length;
    while (a < b) { const m = (a + b + 1) >> 1; if (lebarTeks(s.slice(0, m) + '…', huruf) <= maks) a = m; else b = m - 1; }
    return s.slice(0, a).trimEnd() + '…';
  }
  function bungkus(s, huruf, maks, batas) {
    const hasil = []; let kini = '';
    s.split(/\s+/).filter(Boolean).forEach((kata) => {
      while (lebarTeks(kata, huruf) > maks) {
        if (kini) { hasil.push(kini); kini = ''; }
        let n = kata.length; while (n > 1 && lebarTeks(kata.slice(0, n), huruf) > maks) n--;
        hasil.push(kata.slice(0, n)); kata = kata.slice(n);
      }
      const coba = kini ? kini + ' ' + kata : kata;
      if (lebarTeks(coba, huruf) <= maks) kini = coba; else { hasil.push(kini); kini = kata; }
    });
    if (kini) hasil.push(kini);
    if (batas && hasil.length > batas) { const sisa = hasil.slice(batas - 1).join(' '); return hasil.slice(0, batas - 1).concat(pendekkan(sisa, huruf, maks)); }
    return hasil.length ? hasil : [''];
  }
  const teks = (c, s, x, y, huruf, warna, rata) => { c.font = huruf; c.fillStyle = warna || C.tinta; c.textAlign = rata || 'left'; c.textBaseline = 'middle'; c.fillText(s, x, y); };
  const kotak = (c, x, y, w, t, r, isi, garis) => { c.beginPath(); c.roundRect(x, y, Math.max(w, 0), t, r || 0); if (isi) { c.fillStyle = isi; c.fill(); } if (garis) { c.strokeStyle = garis; c.lineWidth = 1; c.stroke(); } };
  const garis = (c, x1, y1, x2, y2, warna, tebal) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.strokeStyle = warna; c.lineWidth = tebal || 1; c.stroke(); };
  const bulat = (c, x, y, r, warna) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = warna; c.fill(); };
  const gambarIkon = (c, nama, x, y, u, warna) => { c.save(); c.translate(x, y); c.scale(u / 24, u / 24); c.strokeStyle = warna; c.lineWidth = 2; c.lineCap = c.lineJoin = 'round'; c.stroke(new Path2D(LK.jalurIkon(nama))); c.restore(); };
  const avatar = (c, l, x, y, r) => { bulat(c, x, y, r + 1.5, '#ffffff'); bulat(c, x, y, r, l.warna); teks(c, LK.inisial(l.nama), x, y + 0.5, '700 ' + Math.round(r * 0.95) + 'px ' + ISI, W.tinta(l.warna), 'center'); };

  /* ---------- Kop laporan ---------- */
  function susunKop(o, p, lebar) {
    const dalam = lebar - TEPI * 2, namaBaris = o.baris ? (D.pilihanBaris(o.lokasi, o.view).find((x) => x.nilai === o.baris) || {}).label : '';
    const telat = o.daftar.filter((t) => D.telat(t)).length, tahan = o.daftar.filter((t) => t.tertahan).length;
    const angka = [o.daftar.length + ' task', D.rataProgres(o.daftar) + '% selesai', telat && telat + ' terlambat', tahan && tahan + ' tertahan'].filter(Boolean).join('  ·  ');
    const jenis = (o.view === 'gantt' ? 'Gantt' : 'Kanban') + (namaBaris ? ' per ' + namaBaris : '') + '  ·  ' + T.lengkap(T.hariIni());
    const judul = bungkus(p.judul, '700 28px ' + JUDUL, dalam - 320, 2), uraian = LK.saring.uraian(o.saring), saring = uraian ? bungkus('Filter: ' + uraian, '500 13px ' + ISI, dalam, 2) : [];
    const legenda = p.legenda ? LK.app.legenda(o) : [], baris = [[]];
    let x = 0;
    legenda.forEach((l) => { const n = pendekkan(l.nama, '500 13px ' + ISI, 220), w = 14 + 7 + lebarTeks(n, '500 13px ' + ISI) + 20; if (x + w > dalam && x) { baris.push([]); x = 0; } baris[baris.length - 1].push({ x, n, warna: l.warna }); x += w; });
    let y = TEPI; const yJudul = y; y += judul.length * 34 + 4; const yJenis = y + 9; y += 22;
    const ySaring = y; y += saring.length * 18;
    const yLegenda = y + 8; if (legenda.length) y += 8 + baris.length * 22;
    y += 16;
    return { tinggi: y, gambar: (c) => {
      judul.forEach((s, i) => teks(c, s, TEPI, yJudul + 15 + i * 34, '700 28px ' + JUDUL));
      teks(c, angka, lebar - TEPI, yJudul + 17, '600 14px ' + ISI, C.tinta, 'right');
      teks(c, jenis, TEPI, yJenis, '500 14px ' + ISI, C.tinta2);
      saring.forEach((s, i) => teks(c, s, TEPI, ySaring + 9 + i * 18, '500 13px ' + ISI, C.tinta2));
      if (legenda.length) baris.forEach((b, i) => b.forEach((l) => { kotak(c, TEPI + l.x, yLegenda + i * 22, 14, 14, 2, l.warna, W.tua(l.warna)); teks(c, l.n, TEPI + l.x + 21, yLegenda + 7.5 + i * 22, '500 13px ' + ISI); }));
    } };
  }

  /* ---------- Kanban ---------- */
  function susunNota(t, o, lebar) {
    const w = D.warnaTask(t, o.warnaDari).warna, tinta = W.tinta(w), tua = W.tua(w), P = 12, dalam = lebar - P * 2, beres = D.selesai(t), ringkas = D.ui.ringkas, isi = [];
    let y = 13;
    const pr = o.lokasi === 'semua' && o.baris !== 'proyek' ? D.proyek(t.proyek) : null;
    if (pr) { const s = pendekkan(pr.nama, '600 11px ' + ISI, dalam - 14), y0 = y; isi.push((c, x, a) => { bulat(c, x + P + 4, a + y0 + 7, 4, pr.warna); teks(c, s, x + P + 14, a + y0 + 7, '600 11px ' + ISI, tinta); }); y += 18; }
    const awalan = beres || t.tonggak ? 20 : 0, hj = '600 15px ' + JUDUL, judul = bungkus(t.judul, hj, dalam - awalan), yj = y;
    isi.push((c, x, a) => {
      if (beres) gambarIkon(c, 'cek', x + P - 2, a + yj + 1, 17, tinta);
      else if (t.tonggak) { c.save(); c.translate(x + P + 7, a + yj + 9); c.rotate(Math.PI / 4); kotak(c, -5, -5, 10, 10, 1, tinta); c.restore(); }
      judul.forEach((s, i) => teks(c, s, x + P + awalan, a + yj + 10 + i * 19, hj, tinta));
    });
    y += judul.length * 19;
    if (t.tertahan) {
      const s = bungkus('Tertahan' + (t.alasan && !ringkas ? ': ' + t.alasan : ''), '600 12px ' + ISI, dalam - 18, 3), y0 = y + 6;
      isi.push((c, x, a) => { gambarIkon(c, 'tahan', x + P - 2, a + y0, 15, tinta); s.forEach((b, i) => teks(c, b, x + P + 18, a + y0 + 8 + i * 16, '600 12px ' + ISI, tinta)); });
      y += 6 + s.length * 16;
    }
    if (!ringkas) {
      const hc = '500 12px ' + ISI; let cx = 0, baris = 0; const chip = [];
      D.S.kelompok.filter((k) => k.id !== 'pic' && k.diSticky && o.baris !== 'k:' + k.id).flatMap((k) => D.labelTask(t, k.id)).forEach((l) => {
        const s = pendekkan(l.l.nama, hc, dalam - 26), cw = lebarTeks(s, hc) + 26; if (cx && cx + cw > dalam) { cx = 0; baris++; } chip.push({ s, cw, cx, baris, warna: l.l.warna }); cx += cw + 5;
      });
      if (chip.length) { const y0 = y + 8; isi.push((c, x, a) => chip.forEach((k) => { const yy = a + y0 + k.baris * 25; kotak(c, x + P + k.cx, yy, k.cw, 21, 10.5, 'rgba(255,255,255,.82)'); bulat(c, x + P + k.cx + 11, yy + 10.5, 4, k.warna); teks(c, k.s, x + P + k.cx + 19, yy + 11, hc); })); y += 8 + (baris + 1) * 25 - 4; }
      const p = D.progres(t);
      if (!beres && (p || t.langkah.length)) {
        const y0 = y + 11, s = K.tekProgres(t), lp = dalam - 44, n = t.langkah.length && t.langkah.length <= 12 ? t.langkah.length : 0;
        isi.push((c, x, a) => {
          if (n) { const u = (lp - (n - 1) * 3) / n; t.langkah.forEach((l, i) => kotak(c, x + P + i * (u + 3), a + y0, u, 6, 3, l.beres ? tinta : 'rgba(8,32,74,.2)')); }
          else { kotak(c, x + P, a + y0, lp, 6, 3, 'rgba(8,32,74,.2)'); if (p) kotak(c, x + P, a + y0, Math.max(6, (lp * p) / 100), 6, 3, tinta); }
          teks(c, s, x + lebar - P, a + y0 + 3.5, '600 12px ' + ISI, tinta, 'right');
        });
        y += 20;
      }
      const r = D.rentang(t), pic = D.labelTask(t, 'pic');
      if (r || pic.length) {
        const y0 = y + 10, telat = D.telat(t), s = r ? (t.tonggak ? T.pendek(r.b) : T.rentang(r.a, r.b)) : '';
        isi.push((c, x, a) => {
          if (r) { gambarIkon(c, 'kalender', x + P - 1, a + y0 + 3, 15, tinta); teks(c, s, x + P + 19, a + y0 + 11, '500 12px ' + ISI, tinta); }
          if (telat) { const b = 'Telat ' + telat + ' hr', bx = x + P + 19 + lebarTeks(s, '500 12px ' + ISI) + 7, bw = lebarTeks(b, '700 11px ' + ISI) + 12; kotak(c, bx, a + y0 + 2, bw, 18, 9, C.awas); teks(c, b, bx + bw / 2, a + y0 + 11.5, '700 11px ' + ISI, '#ffffff', 'center'); }
          pic.slice(0, 3).forEach((l, i, d) => avatar(c, l.l, x + lebar - P - 11 - (d.length - 1 - i) * 17, a + y0 + 11, 11));
        });
        y += 33;
      }
    }
    y = Math.max(y + 12, ringkas ? 44 : 62);
    return { tinggi: y, gambar: (c, x, a) => {
      c.save(); c.shadowColor = 'rgba(8,32,74,.28)'; c.shadowBlur = 5; c.shadowOffsetY = 2; kotak(c, x, a, lebar, y, 2, w); c.restore();
      c.fillStyle = tua; c.globalAlpha = 0.45; c.fillRect(x, a, lebar, 5); c.globalAlpha = 1;
      if (t.tertahan) { c.fillStyle = C.awas; c.fillRect(x, a, 5, y); }
      isi.forEach((f) => f(c, x, a));
    } };
  }

  function susunKanban(o, p, f) {
    const S = D.S.status, rel = o.baris ? 46 : 0, kw = Math.round((p.kertas === 'a3' ? 330 : 262) * f), lebar = TEPI * 2 + rel + S.length * kw, kop = susunKop(o, p, lebar), HK = 44, y0 = kop.tinggi, barisan = D.bagiBaris(o.daftar, o.baris, D.ui.barisKosong);
    let y = y0 + HK; const lajur = [], halaman = [];
    const susunan = barisan.map((b) => {
      const kolom = S.map((s) => b.task.filter((t) => t.status === s.id).map((t) => susunNota(t, o, kw - 20)));
      const isi = kolom.map((k) => k.reduce((n, x) => n + x.tinggi + 10, 10));
      const perlu = o.baris ? Math.min(230, lebarTeks(b.nama, '600 14px ' + JUDUL) + 28) : 60;
      return { b, kolom, perlu, tinggi: Math.max(perlu, 60, ...isi) };
    });
    const uk0 = ukurKertas(p, lebar), sisa = uk0 ? uk0.penuh - 4 - y - susunan.reduce((n, l) => n + l.tinggi, 0) : 0;
    if (!uk0 || p.satu || sisa >= 0) {
      /* Papan yang pendek dipanjangkan supaya mengisi halaman landscape sampai bawah. */
      susunan.forEach((l) => {
        l.y = y; if (sisa > 0) l.tinggi += sisa / susunan.length;
        l.kolom.forEach((k) => { let a = y + 10; k.forEach((n) => { n.y = a; a += n.tinggi + 10; }); });
        lajur.push(l); y += l.tinggi;
      });
    } else {
      /* Lebih dari satu halaman: sticky note yang kena batas halaman pindah utuh ke halaman berikutnya. */
      const muat = uk0.penuh - HK - 12; let awalHal = y, akhirHal = uk0.penuh - 4;
      const ganti = () => { halaman.push(akhirHal); awalHal = akhirHal; akhirHal += muat; };
      susunan.forEach((l) => {
        if (y + l.tinggi > akhirHal && y > awalHal && akhirHal - y < muat * 0.45) { const u = lajur[lajur.length - 1]; u.tinggi += akhirHal - y; y = akhirHal; ganti(); }
        let bawah = y + l.perlu;
        l.kolom.forEach((k) => {
          let a = y + 10, batas = akhirHal;
          k.forEach((n) => { if (a + n.tinggi + 6 > batas && n.tinggi + 16 <= muat) { a = batas + 10; batas += muat; } n.y = a; a += n.tinggi + 10; while (a > batas + 10) batas += muat; });
          if (k.length) bawah = Math.max(bawah, a);
        });
        /* Ruang kosong tipis di bawah note terakhir tidak perlu halaman sendiri. */
        while (bawah > akhirHal + 10) ganti();
        bawah = Math.min(bawah, akhirHal);
        l.y = y; l.tinggi = bawah - y; lajur.push(l); y = bawah;
      });
    }
    return { lebar, tinggi: y + TEPI, isiAkhir: y, kepala: [y0, y0 + HK], halaman, gambar: (c, iris) => {
      kop.gambar(c);
      const x0 = TEPI + rel, [ia, ib] = iris || [0, Infinity];
      kotak(c, TEPI, y0, lebar - TEPI * 2, HK, 0, C.kop);
      S.forEach((s, i) => {
        const x = x0 + i * kw, n = String(o.daftar.filter((t) => t.status === s.id).length), nama = pendekkan(s.nama, '600 16px ' + JUDUL, kw - 60);
        c.fillStyle = s.warna; c.fillRect(x, y0, kw, 4);
        teks(c, nama, x + 14, y0 + 25, '600 16px ' + JUDUL); teks(c, n, x + kw - 14, y0 + 25, '600 13px ' + ISI, C.tinta2, 'right');
      });
      lajur.forEach((l) => {
        kotak(c, x0, l.y, S.length * kw, l.tinggi, 0, C.sel);
        if (rel) { kotak(c, TEPI, l.y, rel, l.tinggi, 0, '#ffffff'); c.fillStyle = l.b.warna; c.fillRect(TEPI, l.y, 5, l.tinggi); const a = Math.max(l.y, ia), z = Math.min(l.y + l.tinggi, ib); if (z - a > 24) { c.save(); c.translate(TEPI + 26, (a + z) / 2); c.rotate(-Math.PI / 2); teks(c, pendekkan(l.b.nama, '600 14px ' + JUDUL, z - a - 16), 0, 0, '600 14px ' + JUDUL, C.tinta, 'center'); c.restore(); } }
        l.kolom.forEach((k, i) => k.forEach((n) => n.gambar(c, x0 + i * kw + 10, n.y)));
        garis(c, TEPI, l.y, lebar - TEPI, l.y, C.garis);
      });
      for (let i = 0; i <= S.length; i++) garis(c, x0 + i * kw, y0, x0 + i * kw, y, C.garis);
      if (rel) garis(c, TEPI, y0, TEPI, y, C.garis);
      garis(c, TEPI, y0, lebar - TEPI, y0, C.garis); garis(c, TEPI, y, lebar - TEPI, y, C.garis);
    } };
  }

  /* ---------- Gantt ---------- */
  function susunGantt(o, p, f) {
    const L = 404, a0 = p.dari, z0 = p.sampai, n = z0 - a0 + 1, dasar = p.kertas === 'a3' ? 1960 : 1500;
    const lebar = Math.round(dasar * f), wt = lebar - TEPI * 2 - L, pph = wt / n, skala = pph >= 24 ? 'hari' : pph >= 8 ? 'minggu' : 'bulan';
    const daftar = G.urutkan(o.daftar.filter((t) => { const r = D.rentang(t); return !r || (r.b >= a0 && r.a <= z0); })), O = Object.assign({}, o, { daftar });
    const kop = susunKop(O, p, lebar), HK = 54, TG = 32, y0 = kop.tinggi, x0 = TEPI + L, Xh = (d) => x0 + (d - a0) * pph, h0 = T.hariIni();
    const baris = [], letak = new Map(); let y = y0 + HK;
    /* Task sedikit: baris dilonggarkan sampai 50 supaya halaman landscape terisi. */
    const kelompok = D.bagiBaris(daftar, o.baris, D.ui.barisKosong), uk0 = ukurKertas(p, lebar), jml = kelompok.reduce((n, b) => n + b.task.length, 0);
    const TB = uk0 ? LK.jepit(Math.floor((uk0.penuh - 4 - y - (o.baris ? kelompok.length * TG : 0)) / Math.max(jml, 1)), 34, 50) : 34;
    kelompok.forEach((b) => {
      const kepalaGrup = { grup: b, y, t: TG }; if (o.baris) { baris.push(kepalaGrup); y += TG; }
      b.task.forEach((t) => { if (!letak.has(t.id)) letak.set(t.id, y + TB / 2); baris.push({ task: t, y, t: TB }); y += TB; });
      kepalaGrup.sampai = y;
    });
    /* Penanda digambar terpisah karena menumpang di batas kepala tabel, yang diulang di tiap halaman. */
    const penanda = (c) => { if (h0 < a0 || h0 > z0) return; const x = LK.jepit(Xh(h0) + pph / 2, x0 + 30, x0 + wt - 30); kotak(c, x - 28, y0 + HK - 7, 56, 16, 8, C.kini); teks(c, 'Hari ini', x, y0 + HK + 1.5, '700 11px ' + ISI, '#ffffff', 'center'); };
    const sk = G.skala({ a: a0, b: z0 }, skala === 'minggu' ? 'hari' : skala);
    const minggu = []; for (let d = a0 + ((8 - T.urai(a0).h) % 7); d <= z0; d += 7) minggu.push(d);
    const hj = '500 13px ' + ISI;
    return { lebar, tinggi: y + TEPI, isiAkhir: y, kepala: [y0, y0 + HK], potong: baris.filter((b) => !b.grup).map((b) => b.y + b.t), utama: baris.filter((b) => b.grup).map((b) => b.y), grup: baris.filter((b) => b.grup), penanda, gambar: (c, iris, lanjutan) => {
      kop.gambar(c);
      kotak(c, TEPI, y0, lebar - TEPI * 2, HK, 0, '#ffffff');
      teks(c, 'Task', TEPI + 14, y0 + HK / 2, '600 14px ' + JUDUL); teks(c, 'Status', TEPI + L - 116, y0 + HK / 2, '600 14px ' + JUDUL);
      c.save(); c.beginPath(); c.rect(x0, y0, wt, y - y0); c.clip();
      /* latar akhir pekan */
      if (skala !== 'bulan') for (let d = a0; d <= z0; d++) { const u = T.urai(d).h; if (u === 0 || u === 6) { c.fillStyle = C.sel; c.fillRect(Xh(d), y0 + HK, pph, y - y0 - HK); } }
      sk.atas.forEach((s) => { garis(c, Xh(s.a), y0, Xh(s.a), skala === 'bulan' ? y0 + 25 : y, C.garis); const ruang = s.n * pph - 12, hs = '600 13px ' + ISI, nm = [s.teks, s.pendek].find((v) => v && lebarTeks(v, hs) <= ruang); if (nm) teks(c, nm, Xh(s.a) + 8, y0 + 13, hs); });
      if (skala === 'minggu') minggu.forEach((d) => { garis(c, Xh(d), y0 + 25, Xh(d), y, C.garis2); if (Xh(z0 + 1) - Xh(d) > 44) teks(c, T.pendek(d, false), Xh(d) + 6, y0 + 37, '500 12px ' + ISI, C.tinta2); });
      else sk.bawah.forEach((s) => { garis(c, Xh(s.a), y0 + 25, Xh(s.a), y, C.garis2); if (lebarTeks(s.teks, '500 12px ' + ISI) <= s.n * pph - 2) teks(c, s.teks, Xh(s.a) + (s.n * pph) / 2, y0 + 37, '500 12px ' + ISI, C.tinta2, 'center'); });
      garis(c, x0, y0 + 25, x0 + wt, y0 + 25, C.garis2);
      c.restore();

      baris.forEach((b) => {
        if (b.grup) {
          const g = b.grup, pr = D.rataProgres(g.task); kotak(c, TEPI, b.y, lebar - TEPI * 2, b.t, 0, '#dce7f4');
          bulat(c, TEPI + 18, b.y + b.t / 2, 5, g.warna); const nm = pendekkan(g.nama + (lanjutan ? ' (lanjutan)' : ''), '600 14px ' + JUDUL, L - 130); teks(c, nm, TEPI + 32, b.y + b.t / 2, '600 14px ' + JUDUL);
          teks(c, g.task.length + ' task · ' + pr + '%', TEPI + L - 12, b.y + b.t / 2, '500 12px ' + ISI, C.tinta2, 'right');
          return;
        }
        const t = b.task, w = D.warnaTask(t, o.warnaDari).warna, m = b.y + b.t / 2, s = D.status(t.status), pic = D.labelTask(t, 'pic');
        kotak(c, TEPI + 12, m - 6, 12, 12, 2, w, W.tua(w));
        teks(c, pendekkan(t.judul, hj, L - 210), TEPI + 32, m, hj);
        pic.slice(0, 2).forEach((l, i, d) => avatar(c, l.l, TEPI + L - 134 - (d.length - 1 - i) * 16, m, 10));
        bulat(c, TEPI + L - 110, m, 4.5, s.warna); teks(c, pendekkan(s.nama, '500 12px ' + ISI, 90), TEPI + L - 100, m, '500 12px ' + ISI);
        garis(c, TEPI, b.y + b.t, lebar - TEPI, b.y + b.t, C.garis2);
      });

      c.save(); c.beginPath(); c.rect(x0, y0 + HK, wt, y - y0 - HK); c.clip();
      G.kait(daftar, letak, Xh, pph).forEach((k) => { c.lineWidth = 1.4; c.lineJoin = 'round'; c.strokeStyle = c.fillStyle = k.bentrok ? C.awas : '#627998'; c.stroke(new Path2D(k.d)); c.fill(new Path2D(k.panah)); });
      if (h0 >= a0 && h0 <= z0) garis(c, Xh(h0) + pph / 2, y0 + HK, Xh(h0) + pph / 2, y, C.kini, 1.5);
      baris.forEach((b) => {
        if (b.grup) {
          let a = Infinity, z = -Infinity; b.grup.task.forEach((t) => { const r = D.rentang(t); if (r) { a = Math.min(a, r.a); z = Math.max(z, r.b); } });
          if (a !== Infinity) { const w = (z - a + 1) * pph; kotak(c, Xh(a), b.y + b.t / 2 - 3, w, 6, 3, W.campur(b.grup.warna, '#ffffff', 0.55)); const p2 = D.rataProgres(b.grup.task); if (p2) kotak(c, Xh(a), b.y + b.t / 2 - 3, Math.max(6, (w * p2) / 100), 6, 3, b.grup.warna); }
          return;
        }
        const t = b.task, r = D.rentang(t), m = b.y + b.t / 2, w = D.warnaTask(t, o.warnaDari).warna, tua = W.tua(w), tinta = W.tinta(w), telat = D.telat(t), beres = D.selesai(t);
        if (!r) { teks(c, 'Belum dijadwalkan', x0 + 12, m, 'italic 500 12px ' + ISI, C.tinta2); return; }
        const luar = []; let xs;
        if (t.tonggak) {
          const x = Xh(r.b) + pph / 2; c.save(); c.translate(x, m); c.rotate(Math.PI / 4); kotak(c, -7.5, -7.5, 15, 15, 2, beres ? tua : w, telat ? C.awas : C.tinta); c.restore(); xs = x + 16; luar.push([t.judul, C.tinta]);
        } else {
          const x = Xh(r.a), bw = Math.max((r.b - r.a + 1) * pph - 1.5, 5); kotak(c, x, m - 11, bw, 22, 3, w);
          const pr = D.progres(t); if (pr) { c.save(); c.beginPath(); c.roundRect(x, m - 11, bw, 22, 3); c.clip(); c.fillStyle = tua; c.fillRect(x, m - 11, (bw * pr) / 100, 22); c.restore(); }
          kotak(c, x, m - 11, bw, 22, 3, null, telat || t.tertahan ? C.awas : tua);
          /* Batang yang mulai sebelum rentang laporan: tulisannya digeser ke dalam. */
          const lihat = Math.max(x, x0), sisa = Math.min(x + bw, x0 + wt) - lihat, judul = t.judul, hb = '600 12.5px ' + ISI, tambah = beres ? 17 : 0;
          if (lebarTeks(judul, hb) + 16 + tambah <= sisa) { if (beres) gambarIkon(c, 'cek', lihat + 5, m - 8, 16, tinta); teks(c, judul, lihat + 8 + tambah, m, hb, tinta); } else luar.push([judul, C.tinta]);
          xs = x + bw + 7;
        }
        if (telat) luar.push(['Telat ' + telat + ' hr', C.awas]); if (t.tertahan) luar.push(['Tertahan', C.awas]);
        const total = luar.reduce((a, l) => a + lebarTeks(l[0], '600 12px ' + ISI) + 8, 0);
        if (xs + total > x0 + wt) xs = Math.max(x0 + 4, (t.tonggak ? Xh(r.b) + pph / 2 - 16 : Xh(r.a) - 7) - total + 8);
        luar.forEach(([s, warna]) => { kotak(c, xs - 3, m - 9, lebarTeks(s, '600 12px ' + ISI) + 6, 18, 3, 'rgba(255,255,255,.86)'); teks(c, s, xs, m, '600 12px ' + ISI, warna); xs += lebarTeks(s, '600 12px ' + ISI) + 8; });
      });
      c.restore();
      garis(c, x0, y0, x0, y, C.garis); c.strokeStyle = C.garis; c.lineWidth = 1; c.strokeRect(TEPI, y0, lebar - TEPI * 2, y - y0); garis(c, TEPI, y0 + HK, lebar - TEPI, y0 + HK, C.garis);
      penanda(c);
    } };
  }

  /* ---------- Mind Map ----------
     Selalu satu halaman landscape: peta diletakkan di tengah dan dikecilkan bila perlu. Tombol + tidak ikut. */
  function susunMindmap(o, p) {
    const hi = '500 16px Titik, ' + ISI, hk = '600 20px ' + JUDUL, m = D.mindmap(o.id), isi = new Map(), S = LK.mindmap;
    const ukur = (id) => {
      const x = id === o.id ? null : D.ide(id), huruf = x ? hi : hk, tl = x ? 21 : 26, px = x ? 16 : 26, py = x ? 11 : 14, kait = x && x.link ? 24 : 0;
      const maks = (x ? 268 : 320) - 2 - px * 2 - kait, baris = []; let blok = null;
      /* Tiap baris: s teksnya, masuk = lekukan daftarnya, tanda = poin atau nomor, ujung = baris terakhir paragrafnya. Daftar yang bersambung satu blok, supaya tandanya lurus. */
      S.bedah(x ? x.teks : m.nama).forEach((q, i, semua) => {
        if (!q.j) blok = null;
        else if (!blok) { blok = { w: 0, masuk: 0 }; for (let k = i; semua[k] && semua[k].j; k++) blok.masuk = Math.max(blok.masuk, lebarTeks(semua[k].tanda, huruf)); }
        const masuk = blok ? blok.masuk : 0, pecah = bungkus(q.isi, huruf, maks - masuk);
        pecah.forEach((s, k) => { const l = lebarTeks(s, huruf); if (blok) blok.w = Math.max(blok.w, pecah.length > 1 ? maks : l + masuk); /* seperti di layar: daftar yang turun baris memakai seluruh lebar */ baris.push({ s, w: l + masuk, masuk, blok, tanda: k ? '' : q.tanda.trim(), ujung: k === pecah.length - 1 }); });
      });
      const w = Math.max(x ? 92 : 130, Math.ceil(Math.max(...baris.map((b) => b.w))) + 2 + px * 2 + kait), t = Math.max(x ? 45 : 56, baris.length * tl + py * 2 + 2);
      isi.set(id, { x, huruf, tl, px, kait, baris, rata: x ? S.rata(x) : 'tengah' }); return { w, h: t };
    };
    const g = S.susun(o.id, ukur), K0 = KERTAS[p.kertas], tepi = 24;
    let lebar = g.w + tepi * 2, tinggi = g.h + tepi * 2;
    if (K0) { const r = (K0.w - TEPI_KERTAS * 2) / (K0.h - TEPI_KERTAS * 2 - KAKI); lebar = Math.max(lebar, tinggi * r, K0.w); tinggi = lebar / r; }
    const x0 = (lebar - g.w) / 2, y0 = (tinggi - g.h) / 2;
    return { lebar, tinggi, isiAkhir: tinggi - 4, kepala: [0, 0], tanpaGaris: true, gambar: (c) => {
      c.save(); c.translate(x0, y0); c.strokeStyle = '#8b909a'; c.lineWidth = 1.6; c.stroke(new Path2D(g.garis.map((x) => x.d).join('')));
      g.letak.forEach((q, id) => {
        const n = isi.get(id), warna = n.x ? n.x.warna : S.KEPALA, tinta = n.x ? W.tinta(warna) : '#ffffff', kiri = q.x + 1 + n.px, ruang = q.w - 2 - n.px * 2 - n.kait;
        kotak(c, q.x + 0.5, q.y + 0.5, q.w - 1, q.h - 1, n.x ? 10 : 28, warna, n.x ? S.garisKotak(warna) : null);
        n.baris.forEach((b, i) => {
          const y = q.cy + (i - (n.baris.length - 1) / 2) * n.tl + 1, sisa = ruang - (b.blok ? Math.min(ruang, b.blok.w) : b.w), x = kiri + (n.rata === 'tengah' ? sisa / 2 : n.rata === 'kanan' ? sisa : 0);
          if (b.tanda) teks(c, b.tanda, x, y, n.huruf, tinta);
          const kata = n.rata === 'penuh' && !b.ujung ? b.s.split(' ') : [b.s], sela = kata.length > 1 ? (ruang - b.masuk - kata.reduce((j, k) => j + lebarTeks(k, n.huruf), 0)) / (kata.length - 1) : 0; let maju = x + b.masuk;
          kata.forEach((k) => { teks(c, k, maju, y, n.huruf, tinta); maju += lebarTeks(k, n.huruf) + sela; });
        });
        if (n.kait) gambarIkon(c, 'kait', q.x + q.w - 28, q.cy - 8, 16, tinta);
      });
      c.restore();
    } };
  }

  /* ---------- Kanvas dan halaman ---------- */
  function kanvas(w, t, s) {
    const c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(t * s);
    const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height); x.scale(s, s);
    return [c, x];
  }
  function kePng(g, skala) {
    /* Peramban membatasi ukuran kanvas; papan yang sangat besar diperkecil. */
    const s = Math.min(skala, 16000 / g.lebar, 16000 / g.tinggi, Math.sqrt((navigator.maxTouchPoints > 1 ? 1.6e7 : 1.2e8) / (g.lebar * g.tinggi))); /* HP punya batas lebih kecil */
    const [c, x] = kanvas(g.lebar, g.tinggi, s); g.gambar(x); return c;
  }
  /* Bagi isi papan ke halaman. Judul kolom diulang di tiap halaman. */
  function bagiHalaman(g, p) {
    const u = ukurKertas(p, g.lebar), K0 = u.K0, tepi = TEPI_KERTAS, hPt = K0.h - tepi * 2 - KAKI, penuh = u.penuh;
    let s = u.s; const awal = g.kepala[0], hk = g.kepala[1] - g.kepala[0], isi0 = g.kepala[1], akhir = g.isiAkhir;
    if (p.satu || akhir + 4 <= penuh) { s = Math.min(s, hPt / (akhir + 4)); return { K0, tepi, s, hal: [{ kop: true, a: isi0, b: akhir }] }; }
    if (g.halaman) { const t = [isi0, ...g.halaman, akhir]; return { K0, tepi, s, hal: t.slice(1).map((b, i) => ({ kop: !i, a: t[i], b })) }; }
    const hal = []; let a = isi0;
    while (a < akhir - 1) {
      /* Halaman yang mulai di tengah kelompok mengulang nama kelompoknya. */
      const kop = !hal.length, lanjut = g.grup.find((r) => r.y < a - 1 && a < r.sampai - 1), muat = penuh - hk - (kop ? awal : 8) - 4 - (lanjut ? lanjut.t : 0);
      let b = akhir;
      if (akhir - a > muat) { b = 0; for (const v of g.utama) if (v > a + muat * 0.7 && v <= a + muat) b = v; if (!b) for (const v of g.potong) if (v > a + 1 && v <= a + muat) b = v; if (!b) b = a + Math.max(muat, 80); }
      hal.push({ kop, a, b, lanjut }); a = b;
    }
    return { K0, tepi, s, hal };
  }
  /* Tulisan boleh mengecil sedikit (paling banyak 16%) kalau itu mengurangi jumlah halaman. */
  function siapkan(o, p) {
    let baik = null;
    for (const f of p.satu ? [1] : [1, 1.08, 1.16]) { const g = susun(o, p, f), b = bagiHalaman(g, p); if (!baik || b.hal.length < baik.b.hal.length) baik = { g, b }; if (baik.b.hal.length === 1) break; }
    return baik;
  }
  function gambarHalaman(g, b, i, k) {
    const { K0, tepi, s, hal } = b, q = hal[i], [c, x] = kanvas(K0.w, K0.h, k), awal = g.kepala[0], hk = g.kepala[1] - awal, x0 = (K0.w - g.lebar * s) / 2;
    const di = (fn) => { x.save(); x.translate(x0, tepi); x.scale(s, s); fn(); x.restore(); };
    const iris = (dari, sampai, y, lanjutan) => di(() => { x.beginPath(); x.rect(0, y - 1, g.lebar, sampai - dari + 2); x.clip(); x.translate(0, y - dari); g.gambar(x, [dari, sampai], lanjutan); if (!g.tanpaGaris) garis(x, TEPI, sampai, g.lebar - TEPI, sampai, C.garis); });
    if (q.kop) iris(0, q.b, 0);
    else {
      let y = 8; iris(awal, awal + hk, y); y += hk;
      if (q.lanjut) { iris(q.lanjut.y, q.lanjut.y + q.lanjut.t, y, true); y += q.lanjut.t; }
      iris(q.a, q.b, y);
      if (g.penanda) di(() => { x.translate(0, 8 - awal); g.penanda(x); });
    }
    teks(x, p0.judul + (hal.length > 1 ? '  ·  Halaman ' + (i + 1) + ' dari ' + hal.length : ''), K0.w - tepi - TEPI * s, K0.h - tepi, '500 8px ' + ISI, C.tinta2, 'right');
    return c;
  }
  let p0 = { judul: '' };

  /* PDF minimal: tiap halaman berisi satu gambar JPEG selebar kertas. Halaman digambar satu per satu supaya hemat memori.
     lapis(i), bila ada: link yang bisa diklik dan teks tak terlihat di atas gambarnya, supaya isinya bisa dicari dan disalin.
     Semua ukurannya poin, dihitung dari pojok kiri atas. */
  async function tulisPdf(jml, ambil, K0, judul, lapis) {
    const enc = new TextEncoder(), potong = [], letak = []; let n = 0;
    const tulis = (v) => { const b = typeof v === 'string' ? enc.encode(v) : v; potong.push(b); n += b.length; };
    const objek = (i, isi, aliran) => { letak[i] = n; tulis(i + ' 0 obj\n' + isi + '\n'); if (aliran) { tulis('stream\n'); tulis(aliran); tulis('\nendstream\n'); } tulis('endobj\n'); };
    const hex = 'FEFF' + [...judul].flatMap((c) => c.split('')).map((c) => c.charCodeAt(0).toString(16).padStart(4, '0')).join('').toUpperCase();
    const w = K0.w.toFixed(2), t = K0.h.toFixed(2), hurufPdf = 4 + jml * 3, n2 = (v) => v.toFixed(2);
    tulis('%PDF-1.4\n'); tulis(new Uint8Array([37, 226, 227, 207, 211, 10]));
    objek(1, '<< /Type /Catalog /Pages 2 0 R >>');
    objek(2, '<< /Type /Pages /Count ' + jml + ' /Kids [' + Array.from({ length: jml }, (_, i) => 4 + i * 3 + ' 0 R').join(' ') + '] >>');
    objek(3, '<< /Title <' + hex + '> /Producer (LangkahKecil) >>');
    for (let i = 0; i < jml; i++) {
      const c = ambil(i), a = 4 + i * 3, blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.93)), jpg = new Uint8Array(await blob.arrayBuffer()), q = lapis ? lapis(i) : { teks: [], link: [] };
      const tulisan = q.teks.map((x) => ({ x, s: winAnsi(x.s) })).filter((x) => x.s).map(({ x, s }) => '/H ' + n2(x.u) + ' Tf ' + n2(LK.jepit((x.w / (lebarTeks(x.s, x.u + 'px Arial, Helvetica, sans-serif') || 1)) * 100, 20, 400)) + ' Tz 1 0 0 1 ' + n2(x.x) + ' ' + n2(K0.h - x.y) + ' Tm (' + s + ') Tj').join('\n');
      const isi = enc.encode('q ' + w + ' 0 0 ' + t + ' 0 0 cm /G Do Q' + (tulisan ? '\nBT 3 Tr\n' + tulisan + '\nET' : ''));
      const link = q.link.map((l) => '<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [' + [l.x, K0.h - l.y - l.t, l.x + l.w, K0.h - l.y].map(n2).join(' ') + '] /A << /S /URI /URI (' + winAnsi(l.url) + ') >> >>').join(' ');
      objek(a, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + w + ' ' + t + '] /Resources << /XObject << /G ' + (a + 2) + ' 0 R >>' + (lapis ? ' /Font << /H ' + hurufPdf + ' 0 R >>' : '') + ' >> /Contents ' + (a + 1) + ' 0 R' + (link ? ' /Annots [' + link + ']' : '') + ' >>');
      objek(a + 1, '<< /Length ' + isi.length + ' >>', isi);
      objek(a + 2, '<< /Type /XObject /Subtype /Image /Width ' + c.width + ' /Height ' + c.height + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpg.length + ' >>', jpg);
      c.width = c.height = 0;
    }
    if (lapis) objek(hurufPdf, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const xref = n, total = 4 + jml * 3 + (lapis ? 1 : 0);
    tulis('xref\n0 ' + total + '\n0000000000 65535 f \n' + Array.from({ length: total - 1 }, (_, i) => String(letak[i + 1]).padStart(10, '0') + ' 00000 n \n').join(''));
    tulis('trailer\n<< /Size ' + total + ' /Root 1 0 R /Info 3 0 R >>\nstartxref\n' + xref + '\n%%EOF');
    return new Blob(potong, { type: 'application/pdf' });
  }

  /* Teks untuk PDF. Huruf di luar Latin (misalnya emoji) dilewati; di gambarnya tetap tampil. */
  const LATIN = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
  const winAnsi = (s) => [...s].map((c) => { const k = c.codePointAt(0), i = LATIN.indexOf(c), n = i >= 0 ? 128 + i : k; return c === '☐' ? '[ ]' : c === '☑' ? '[x]' : (n < 32 || n > 255 || (i < 0 && n > 126 && n < 160)) ? '' : n > 126 ? '\\' + n.toString(8) : /[()\\]/.test(c) ? '\\' + c : c; }).join('');

  /* ---------- Satu catatan: PDF A4 tegak atau PNG ----------
     Keduanya menyebut papan dan tanggalnya, supaya bisa langsung diteruskan sebagai laporan. */
  const SURAT = { w: 595.28, h: 841.89, tepi: 56, atas: 78, bawah: 60 };
  const KARTU = { w: 480, h: Infinity, tepi: 34, atas: 72, bawah: 34 }; /* PNG: sempit, supaya hurufnya tetap terbaca saat dikirim lewat chat */
  /* Memecah satu paragraf bergaya menjadi baris selebar maks. Hasil: baris berisi potongan {s, g, url, x, w}. */
  function barisKaya(t, maks, huruf) {
    const penuh = D.teksBlok(t), link = LK.cariLink(penuh), hasil = []; let kini = [], x = 0, pos = 0;
    const satuan = []; /* potongan kecil: satu gaya, satu link, dengan letaknya di teks */
    D.potong(t).forEach(([s, g]) => { while (s) { const l = link.find((y) => y.z > pos), di = l && pos >= l.a, n = l ? Math.min(s.length, (di ? l.z : l.a) - pos) : s.length; satuan.push({ a: pos, z: pos + n, g, url: di ? l.url : null }); pos += n; s = s.slice(n); } });
    const iris = (a, z) => satuan.filter((q) => q.z > a && q.a < z).map((q) => ({ s: penuh.slice(Math.max(a, q.a), Math.min(z, q.z)).replace(/\t/g, '    '), g: q.g, url: q.url }));
    const lebar = (p) => p.reduce((n, q) => n + lebarTeks(q.s, huruf(q.g)), 0), taruh = (p) => { p.forEach((q) => kini.push(q)); x += lebar(p); };
    const ganti = () => {
      while (kini.length && !kini[kini.length - 1].s.trim()) kini.pop();
      const rapat = []; let n = 0; kini.forEach((q) => { const a = rapat[rapat.length - 1]; if (a && a.g === q.g && a.url === q.url) a.s += q.s; else rapat.push(Object.assign({}, q)); });
      rapat.forEach((q) => { q.x = n; q.w = lebarTeks(q.s, huruf(q.g)); n += q.w; }); hasil.push(rapat); kini = []; x = 0;
    };
    for (const m of penuh.matchAll(/\n|[^\S\n]+|\S+/g)) {
      const a = m.index, z = a + m[0].length;
      if (m[0] === '\n') { ganti(); continue; }
      const p = iris(a, z), w = lebar(p);
      if (!m[0].trim()) { if (x + w > maks) x = maks + 1; else taruh(p); continue; }
      if (x + w > maks && x) ganti();
      if (w <= maks) { taruh(p); continue; }
      p.forEach((q) => { let s = ''; for (const c of q.s) { if (x + lebarTeks(s + c, huruf(q.g)) > maks && (s || x)) { if (s) taruh([Object.assign({}, q, { s })]); ganti(); s = ''; } s += c; } if (s) taruh([Object.assign({}, q, { s })]); });
    }
    ganti(); return hasil;
  }
  function susunNote(n, K0) {
    const lebar = K0.w - K0.tepi * 2, nomor = D.nomorBlok(n.isi), semua = [], hal = [[]];
    const huruf = (dasar, u, jenis) => (g) => (g & 2 ? 'italic ' : '') + (g & 1 ? 700 : dasar) + ' ' + u + 'px ' + jenis;
    const tambah = (t, maks, o) => barisKaya(t, maks, o.huruf).forEach((isi, i) => semua.push(Object.assign({ isi }, o, i && { atas: 0, tanda: null })));
    if (n.judul) tambah(n.judul, lebar, { huruf: huruf(700, 22, JUDUL), u: 22, tinggi: 28, atas: 0, x: 0, ikut: true });
    n.isi.forEach((b, i) => {
      const j = D.jenis(b.j), d = D.dalam(b.j), atas = !i && n.judul ? 10 : 0;
      if (j === 'h') tambah(b.t, lebar, { huruf: huruf(700, 14.5, JUDUL), u: 14.5, tinggi: 20, atas: i ? 10 : atas, x: 0, ikut: true });
      else { const x = j === 'p' ? 0 : 22 + d * 19; tambah(b.t, lebar - x, { huruf: huruf(400, 11, ISI), u: 11, tinggi: 17, atas, x, tanda: j === 'p' ? null : { j, d, s: nomor[i] }, beres: j === 'cx' }); }
    });
    let y = K0.atas;
    semua.forEach((b, i) => {
      const k = hal[hal.length - 1], lanjut = semua[i + 1], perlu = b.atas + b.tinggi + (b.ikut && lanjut ? lanjut.atas + lanjut.tinggi : 0);
      if (k.length && y + perlu > K0.h - K0.bawah) { hal.push([]); y = SURAT.tepi; }
      const kiniHal = hal[hal.length - 1]; if (hal.length > 1 && !kiniHal.length && !b.isi.length && !b.tanda) return; /* baris kosong tidak membuka halaman baru */
      y += kiniHal.length ? b.atas : 0; kiniHal.push(Object.assign({ y }, b)); y += b.tinggi;
    });
    if (hal.length > 1 && !hal[hal.length - 1].length) hal.pop();
    hal.tinggi = y; return hal;
  }
  const asalNote = (n) => ({ papan: (D.papan(n.papan) || {}).nama || 'Notes', tanggal: T.lengkap(T.hariIni()) });
  const HURUF_ASAL = '600 9.5px ' + ISI;
  /* o: ukuran halaman (K0), catatannya (n), nomor halaman (i), dan tulisan kaki. */
  function gambarNote(baris, skala, o) {
    const K0 = o.K0, kaki = o.kaki, [c, x] = kanvas(K0.w, K0.h, skala), tulis = (s, a, b, huruf, warna, rata) => { x.font = huruf; x.fillStyle = warna; x.textAlign = rata || 'left'; x.textBaseline = 'alphabetic'; x.fillText(s, a, b); };
    const asal = asalNote(o.n), kop = (y, tepi) => { const w = lebarTeks(asal.tanggal, HURUF_ASAL); teks(x, pendekkan(asal.papan, HURUF_ASAL, K0.w - tepi * 2 - w - 16), tepi, y, HURUF_ASAL, C.tinta); teks(x, asal.tanggal, K0.w - tepi, y, HURUF_ASAL, C.tinta, 'right'); };
    if (K0 === SURAT) { x.fillStyle = o.n.warna; x.fillRect(0, 0, K0.w, o.i ? 9 : 42); if (!o.i) kop(21.5, K0.tepi); }
    else {
      x.fillStyle = W.campur(o.n.warna, '#ffffff', .72); x.fillRect(0, 0, K0.w, K0.h); x.fillStyle = o.n.warna; x.fillRect(0, 0, K0.w, 46); kop(23.5, K0.tepi);
    }
    baris.forEach((b) => {
      const kiri = K0.tepi + b.x, dasar = b.y + b.tinggi * 0.5 + b.u * 0.35, t = b.tanda;
      if (t) {
        const p = kiri - 22, tengah = b.y + b.tinggi / 2;
        if (t.j === 'ul') { if (t.d === 1) { x.beginPath(); x.arc(p + 11, tengah, 1.9, 0, Math.PI * 2); x.strokeStyle = C.kini; x.lineWidth = 1; x.stroke(); } else if (t.d) kotak(x, p + 9, tengah - 2, 4, 4, 0.5, C.kini); else bulat(x, p + 11, tengah, 2.2, C.kini); }
        else if (t.j === 'ol') tulis(t.s, kiri - 5, dasar, '600 11px ' + ISI, '#0054ae', 'right');
        else { kotak(x, p + 4, tengah - 5.5, 11, 11, 2.5, b.beres ? C.kini : '#ffffff', b.beres ? C.kini : '#7489a3'); if (b.beres) { x.save(); x.translate(p + 4.6, tengah - 4.9); x.scale(9.8 / 24, 9.8 / 24); x.strokeStyle = '#ffffff'; x.lineWidth = 3.6; x.lineCap = x.lineJoin = 'round'; x.stroke(new Path2D(LK.jalurIkon('cek'))); x.restore(); } }
      }
      b.isi.forEach((q) => { if (q.g >> 4) kotak(x, kiri + q.x - 0.5, dasar - b.u * 0.98, q.w + 1, b.u * 1.3, 1, D.SOROT[(q.g >> 4) - 1][1]); });
      b.isi.forEach((q) => {
        const warna = q.url ? '#0059c9' : b.beres ? '#4f6280' : C.tinta, a = kiri + q.x; tulis(q.s, a, dasar, b.huruf(q.g), warna);
        if (q.url || q.g & 4) garis(x, a, dasar + 1.9, a + q.w, dasar + 1.9, warna, 0.6); if (q.g & 8 || b.beres) garis(x, a, dasar - b.u * 0.29, a + q.w, dasar - b.u * 0.29, warna, 0.7);
      });
    });
    if (kaki) teks(x, kaki, K0.w - K0.tepi, K0.h - 32, '500 8.5px ' + ISI, C.tinta2, 'right');
    return c;
  }
  X.buatNote = async function (n) {
    await muatHuruf(); const hal = susunNote(n, SURAT), judul = D.namaNote(n), TANDA = { ul: '•', cl: '☐', cx: '☑' };
    const lapis = (i) => { const q = { teks: [], link: [] }, asal = asalNote(n); if (!i) q.teks.push({ s: asal.papan, x: SURAT.tepi, y: 25, u: 9.5, w: lebarTeks(asal.papan, HURUF_ASAL) }); if (!i) q.teks.push({ s: asal.tanggal, x: SURAT.w - SURAT.tepi - lebarTeks(asal.tanggal, HURUF_ASAL), y: 25, u: 9.5, w: lebarTeks(asal.tanggal, HURUF_ASAL) }); hal[i].forEach((b) => {
      const kiri = SURAT.tepi + b.x, y = b.y + b.tinggi * 0.5 + b.u * 0.35; if (b.tanda) q.teks.push({ s: TANDA[b.tanda.j] || b.tanda.s, x: kiri - 18, y, u: b.u, w: 10 });
      b.isi.forEach((p) => { if (p.s.trim()) q.teks.push({ s: p.s, x: kiri + p.x, y, u: b.u, w: p.w }); if (p.url) q.link.push({ x: kiri + p.x, y: b.y, w: p.w, t: b.tinggi, url: p.url }); });
    }); return q; };
    const blob = await tulisPdf(hal.length, (i) => gambarNote(hal[i], 3.2, { K0: SURAT, n, i, kaki: hal.length > 1 && pendekkan(judul, '500 8.5px ' + ISI, 360) + '  ·  Halaman ' + (i + 1) + ' dari ' + hal.length }), SURAT, judul, lapis);
    return { blob, halaman: hal.length };
  };
  /* Satu gambar setinggi isinya. Kanvas di HP dibatasi sekitar 16 juta titik, jadi catatan yang sangat panjang diarahkan ke PDF. */
  X.buatNotePng = async function (n) {
    await muatHuruf(); const hal = susunNote(n, KARTU), K0 = Object.assign({}, KARTU, { h: Math.max(260, Math.ceil(hal.tinggi + KARTU.bawah)) }), skala = Math.min(3, 15000 / K0.h, Math.sqrt(15e6 / (K0.w * K0.h)));
    if (skala < 1.25) return null;
    const c = gambarNote(hal[0], skala, { K0, n, i: 0 }), blob = await new Promise((r) => c.toBlob(r, 'image/png')), hasil = { blob, w: c.width, h: c.height }; c.width = c.height = 0; return hasil;
  };
  X.note = async function (id, jenis) {
    const n = D.note(id), png = jenis === 'png'; if (!n) return;
    try {
      const r = await (png ? X.buatNotePng(n) : X.buatNote(n)), nama = namaAman(D.namaNote(n)) + (png ? '.png' : '.pdf');
      if (!r) { K.kabar('Catatan ini terlalu panjang untuk satu gambar. Unduh sebagai PDF.', { label: 'Unduh PDF', aksi: () => X.note(id, 'pdf'), lama: 9000 }); return; }
      LK.unduh(nama, r.blob, r.blob.type); K.kabar(nama + ' diunduh.');
    } catch (e) { console.error(e); K.kabar('Gagal membuat ' + (png ? 'gambar' : 'PDF') + ': ' + e.message, { lama: 7000 }); }
  };
  const namaAman = (s) => s.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'LangkahKecil';

  const susun = (o, p, f) => ({ gantt: susunGantt, kanban: susunKanban, mindmap: susunMindmap }[o.view])(o, p, f || 1);
  const muatHuruf = () => (document.fonts && document.fonts.load ? Promise.all(['700 28px Gabarito', '600 15px Gabarito', '500 13px "Hanken Grotesk"', '400 11px "Hanken Grotesk"', '600 13px "Hanken Grotesk"', '700 12px "Hanken Grotesk"'].map((f) => document.fonts.load(f)).concat(document.fonts.load('500 16px Titik', '•'))).catch(() => {}) : Promise.resolve());

  /* A3 300 dpi melewati batas kanvas di HP, jadi di sana cukup 200 dpi. */
  const dpiPng = (p) => (p.kertas === 'a3' && navigator.maxTouchPoints > 1 ? 200 : DPI);
  /* Menulis resolusi (potongan pHYs) ke PNG, supaya saat dicetak atau ditempel di dokumen ukurannya pas satu kertas. */
  async function beriDpi(blob, dpi) {
    const a = new Uint8Array(await blob.arrayBuffer()), pot = new Uint8Array(21), v = new DataView(pot.buffer), n = Math.round(dpi / 0.0254);
    v.setUint32(0, 9); pot.set([112, 72, 89, 115], 4); v.setUint32(8, n); v.setUint32(12, n); pot[16] = 1;
    let crc = 0xffffffff; for (let i = 4; i < 17; i++) { crc ^= pot[i]; for (let k = 0; k < 8; k++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1; }
    v.setUint32(17, (crc ^ 0xffffffff) >>> 0);
    return new Blob([a.subarray(0, 33), pot, a.subarray(33)], { type: 'image/png' }); /* 33 = tanda tangan PNG + IHDR */
  }

  /* Untuk dialog, pemakaian lain, dan pengujian: menghasilkan berkas tanpa dialog. */
  X.buat = async function (o, p) {
    await muatHuruf(); p0 = p;
    const kePngBlob = (c) => new Promise((r) => c.toBlob(r, 'image/png'));
    if (p.kertas === 'papan') { const c = kePng(susun(o, p), 2), blob = await kePngBlob(c); return { berkas: [blob], blob, halaman: 1, lebar: c.width, tinggi: c.height }; }
    const { g, b } = siapkan(o, p);
    if (p.format === 'pdf') { const k = p.kertas === 'a3' ? 2.6 : 3.4, blob = await tulisPdf(b.hal.length, (i) => gambarHalaman(g, b, i, k), b.K0, p.judul); return { berkas: [blob], blob, halaman: b.hal.length }; }
    const berkas = [], dpi = dpiPng(p); let ukuran;
    for (let i = 0; i < b.hal.length; i++) { const c = gambarHalaman(g, b, i, dpi / 72); ukuran = [c.width, c.height]; berkas.push(await beriDpi(await kePngBlob(c), dpi)); }
    return { berkas, blob: berkas[0], halaman: berkas.length, lebar: ukuran[0], tinggi: ukuran[1] };
  };

  /* ---------- Dialog ---------- */
  const JENIS = { gantt: 'Gantt', kanban: 'Kanban', mindmap: 'Mind Map' };
  let ingat = { format: 'png', kertas: 'a4', legenda: true, satu: false };
  X.bukaMindmap = (id) => dialog({ view: 'mindmap', id }, D.mindmap(id).nama.replace(/\s+/g, ' '), null);
  X.buka = async function () {
    const o = LK.app.lingkup(); if (!o.daftar.length) { K.kabar('Tidak ada task untuk disimpan. Longgarkan filternya dulu.'); return; }
    const pr = D.proyek(o.lokasi);
    dialog(o, pr ? pr.nama : 'Semua project', G.jangkauan(o.daftar, 'minggu', 0, true));
  };
  function dialog(o, judul, j) {
    K.tutupPopover(false);
    const mm = o.view === 'mindmap', p = Object.assign({ judul }, j && { dari: j.a, sampai: j.b }, ingat, mm && { satu: true });
    const pratinjau = h('div.pratinjau'), info = h('p.petunjuk'), khusus = h('div');
    let nomor = 0;
    const lihat = async () => {
      const n = ++nomor; await muatHuruf(); if (n !== nomor) return;
      ingat = { format: p.format, kertas: p.kertas, legenda: p.legenda, satu: mm ? ingat.satu : p.satu }; p0 = p;
      let isi;
      if (p.kertas === 'papan') { const g = susun(o, p); isi = [kePng(g, Math.min(1, 1100 / g.lebar))]; info.textContent = mm ? 'Seluruh peta dalam satu gambar, ukurannya mengikuti isi peta.' : 'Seluruh papan dalam satu gambar, panjangnya mengikuti isi papan.'; }
      else {
        const { g, b } = siapkan(o, p), n2 = b.hal.length, nama = KERTAS[p.kertas].nama + ' landscape';
        isi = b.hal.slice(0, 6).map((_, i) => gambarHalaman(g, b, i, 1.3));
        info.textContent = (p.format === 'pdf' ? nama + ', ' + n2 + ' halaman.' : nama + ', ' + dpiPng(p) + ' dpi.' + (n2 > 1 ? ' Terbagi jadi ' + n2 + ' gambar, satu per halaman.' : '')) + (n2 > 6 ? ' Pratinjau menampilkan 6 halaman pertama.' : '');
        if (mm && b.s * 16 < 6) info.textContent += ' Petanya besar, jadi tulisannya kecil.' + (p.kertas === 'a4' ? ' Coba A3' + (p.format === 'png' ? ' atau Ikut peta.' : '.') : p.format === 'png' ? ' Coba Ikut peta.' : '');
      }
      isi.forEach((c, i) => { c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Pratinjau ' + p.judul + (isi.length > 1 ? ', halaman ' + (i + 1) : '')); }); pratinjau.replaceChildren(...isi);
    };
    const ruas = (nama, daftar, kunci) => { const w = h('div.ruas', { role: 'group', 'aria-label': nama }); const isi = () => w.replaceChildren(...daftar.map(([id, n]) => h('button', { type: 'button', 'aria-pressed': String(p[kunci] === id), onClick: () => { p[kunci] = id; isi(); pilihan(); lihat(); } }, n))); isi(); return w; };
    const saklar = (nama, kunci) => h('label.saklar', null, h('input', { type: 'checkbox', checked: p[kunci], onChange: (e) => { p[kunci] = e.target.checked; lihat(); } }), h('span', null, nama));
    const tgl = (nama, kunci) => h('div', null, h('label.label', { for: 'x-' + kunci }, nama), h('input.isian', { id: 'x-' + kunci, type: 'date', value: T.teks(p[kunci]), onChange: (e) => {
      if (!T.sah(e.target.value)) return; const v = T.no(e.target.value), a = kunci === 'dari' ? v : p.dari, b = kunci === 'sampai' ? v : p.sampai;
      if (b - a < 6 || b - a > 1500) { info.textContent = 'Rentang tanggal minimal 7 hari dan paling lama 4 tahun.'; return; } p[kunci] = v; lihat(); } }));
    const pilihan = () => {
      if (p.format === 'pdf' && p.kertas === 'papan') p.kertas = 'a4';
      khusus.replaceChildren(h('div.bidang', null, h('span.label', null, 'Ukuran landscape'), ruas('Ukuran landscape', [['a4', 'A4'], ['a3', 'A3']].concat(p.format === 'png' ? [['papan', mm ? 'Ikut peta' : 'Ikut papan']] : []), 'kertas')), ...(p.kertas === 'papan' || mm ? [] : [saklar('Muat semua di satu halaman', 'satu')]));
    };
    pilihan();
    let waktu = 0;
    const namaBerkas = () => namaAman(p.judul) + ' - ' + JENIS[o.view] + ' ' + T.teks(T.hariIni());
    const jalankan = async (fn) => { try { await fn(); } catch (e) { console.error(e); K.kabar('Gagal membuat berkas: ' + e.message, { lama: 7000 }); } };
    K.dialog('Simpan gambar atau PDF', [h('div.ekspor', null, h('div.ekspor-atur', null,
      h('div.bidang', null, h('span.label', null, 'Format'), ruas('Format', [['png', 'PNG'], ['pdf', 'PDF']], 'format')),
      !mm && h('div.bidang', null, h('label.label', { for: 'x-judul' }, 'Judul laporan'), h('input.isian', { id: 'x-judul', value: p.judul, maxlength: '120', onInput: (e) => { p.judul = e.target.value.trim() || 'LangkahKecil'; clearTimeout(waktu); waktu = setTimeout(lihat, 250); } })),
      o.view === 'gantt' && h('div.bidang', null, h('div.dua', null, tgl('Dari tanggal', 'dari'), tgl('Sampai tanggal', 'sampai'))),
      khusus, !mm && saklar('Tampilkan arti warna', 'legenda'),
      h('p.petunjuk', null, mm ? 'Seluruh cabang ikut tercetak. Tombol + tidak ikut.' : 'Mengikuti baris, warna, dan filter yang sedang dipakai.')), h('div.ekspor-lihat', null, pratinjau, info))], [
      { label: 'Batal' },
      window.ClipboardItem && navigator.clipboard && { label: 'Salin gambar', ikon: 'salin', kelas: 'kedua', aksi: () => { jalankan(async () => { await navigator.clipboard.write([new ClipboardItem({ 'image/png': X.buat(o, Object.assign({}, p, { format: 'png', satu: true })).then((r) => r.blob) })]); K.kabar('Gambar disalin. Tempel di WhatsApp, email, atau slide.'); }); } },
      { label: 'Unduh', ikon: 'unduh', utama: true, aksi: () => { jalankan(async () => { const r = await X.buat(o, p), n = r.berkas.length, nama = namaBerkas();
        for (let i = 0; i < n; i++) { LK.unduh(nama + (n > 1 ? ' (' + (i + 1) + ' dari ' + n + ')' : '') + '.' + p.format, r.berkas[i], r.berkas[i].type); if (n > 1) await new Promise((s) => setTimeout(s, 350)); }
        K.kabar(n > 1 ? n + ' gambar diunduh, satu per halaman.' : nama + '.' + p.format + ' diunduh.');
      }); } }
    ].filter(Boolean), { lebar: true });
    lihat();
  }
})();
