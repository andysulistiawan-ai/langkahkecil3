/* LangkahKecil: Gantt chart. Batang bisa digeser, ditarik ujungnya, dan diisi progresnya. */
(function () {
  'use strict';
  const LK = window.LK, D = LK.data, K = LK.k, T = LK.tgl, h = LK.h, ikon = LK.ikon, svg = LK.svg;
  const G = (LK.gantt = {});
  const PPH = { hari: 38, minggu: 16, bulan: 5 }; /* piksel per hari */
  const TINGGI = 44, TINGGI_KEPALA = 38;
  G.SKALA = [{ id: 'hari', nama: 'Hari' }, { id: 'minggu', nama: 'Minggu' }, { id: 'bulan', nama: 'Bulan' }];

  const ukur = (() => {
    let c = null;
    return (teks, huruf) => { c = c || document.createElement('canvas').getContext('2d'); c.font = huruf || '600 13px "Hanken Grotesk", "Segoe UI", sans-serif'; return c.measureText(teks).width; };
  })();

  /* Jangkauan tanggal: semua task ditambah ruang di kiri-kanan. */
  G.jangkauan = function (daftar, skala, minHari, rapat) {
    const h0 = T.hariIni();
    let a = Infinity, b = -Infinity;
    daftar.forEach((t) => { const r = D.rentang(t); if (r) { a = Math.min(a, r.a); b = Math.max(b, r.b); } });
    if (!rapat || a === Infinity) { a = Math.min(a, h0); b = Math.max(b, h0); }
    const pad = rapat ? { hari: [1, 3], minggu: [3, 10], bulan: [10, 30] }[skala] : { hari: [10, 30], minggu: [21, 60], bulan: [60, 180] }[skala];
    a -= pad[0]; b += pad[1];
    if (skala === 'bulan') { const u = T.urai(a); a = T.awalBulan(u.y, u.m); } else a -= (T.urai(a).h + 6) % 7;
    if (minHari && b - a + 1 < minHari) b = a + minHari - 1;
    return { a, b };
  };
  /* Potongan kepala skala: [{x hari, n hari, teks}] untuk dua tingkat. */
  G.skala = function (r, skala) {
    const atas = [], bawah = [];
    if (skala === 'bulan') {
      for (let u = T.urai(r.a), y = u.y; T.awalBulan(y, 0) <= r.b; y++) { const a = Math.max(r.a, T.awalBulan(y, 0)), b = Math.min(r.b, T.awalBulan(y + 1, 0) - 1); atas.push({ a, n: b - a + 1, teks: String(y) }); }
    }
    for (let u = T.urai(r.a), y = u.y, m = u.m; T.awalBulan(y, m) <= r.b; m++) {
      const a = Math.max(r.a, T.awalBulan(y, m)), b = Math.min(r.b, T.awalBulan(y, m + 1) - 1), v = T.urai(a);
      const x = { a, n: b - a + 1, teks: skala === 'bulan' ? T.bulan[v.m] : T.bulanPanjang[v.m] + ' ' + v.y, pendek: T.bulan[v.m] };
      (skala === 'bulan' ? bawah : atas).push(x);
    }
    if (skala === 'minggu') for (let a = r.a; a <= r.b; a += 7) bawah.push({ a, n: Math.min(7, r.b - a + 1), teks: T.pendek(a, false) });
    if (skala === 'hari') for (let a = r.a; a <= r.b; a++) { const u = T.urai(a); bawah.push({ a, n: 1, teks: String(u.d), kecil: T.hari[u.h].slice(0, 3), libur: u.h === 0 || u.h === 6 }); }
    return { atas, bawah };
  };

  /* Urutan baris diingat selama tampilan tidak berganti, supaya baris tidak
     melompat saat tanggalnya digeser. */
  let ingat = { kunci: '', ids: [] };
  G.urutkan = function (daftar) {
    const nilai = (t) => { const r = D.rentang(t); return r ? r.a * 1000 + (r.b - r.a) : Infinity; };
    return daftar.slice().sort((x, y) => { const a = nilai(x), b = nilai(y); return a === b ? x.urut - y.urut : a < b ? -1 : 1; });
  };
  function urutTetap(daftar, kunci) {
    const rapi = G.urutkan(daftar);
    if (ingat.kunci !== kunci) ingat = { kunci, ids: rapi.map((t) => t.id) };
    else rapi.forEach((t, i) => {
      if (ingat.ids.includes(t.id)) return;
      const depan = rapi.slice(0, i).reverse().find((x) => ingat.ids.includes(x.id));
      ingat.ids.splice(depan ? ingat.ids.indexOf(depan.id) + 1 : 0, 0, t.id);
    });
    const tempat = new Map(ingat.ids.map((id, i) => [id, i]));
    return daftar.slice().sort((a, b) => tempat.get(a.id) - tempat.get(b.id));
  }
  G.urutUlang = () => { ingat.kunci = ''; };

  let posisi = { hari: null, atas: 0 }; /* tanggal di tepi kiri layar */
  let lukis = null;

  G.gambar = function (o) {
    const skala = PPH[D.ui.skala] ? D.ui.skala : 'minggu', pph = PPH[skala], sempit = o.lebar < 720, L = sempit ? 168 : 392;
    const r = G.jangkauan(o.daftar, skala, Math.ceil((o.lebar - L) / pph)), nHari = r.b - r.a + 1, lebar = nHari * pph;
    const kunci = [o.lokasi, o.baris].join('|'), urut = urutTetap(o.daftar, kunci), h0 = T.hariIni();
    const barisan = D.bagiBaris(urut, o.baris, D.ui.barisKosong), lipat = D.ui.lipat['b:' + o.baris] || {};
    const X = (d) => (d - r.a) * pph;
    lukis = { r, pph, L, skala };

    const sk = G.skala(r, skala);
    const potong = (x, kelas) => h('div.' + kelas + (x.libur ? '.libur' : '') + (x.a === h0 && skala === 'hari' ? '.kini' : ''), { style: { left: X(x.a) + 'px', width: x.n * pph + 'px' } }, x.kecil && h('small', null, x.kecil), h('span', null, x.n * pph < 46 && x.pendek ? (x.n * pph < 26 ? '' : x.pendek) : x.teks));
    const kepala = h('div.g-kepala', null,
      h('div.g-kiri', null, h('span', null, 'Task'), !sempit && h('span.g-kiri-status', null, 'Status')),
      h('div.g-skala', { style: { width: lebar + 'px' } }, h('div.g-tingkat', null, sk.atas.map((x) => potong(x, 'g-atas'))), h('div.g-tingkat', null, sk.bawah.map((x) => potong(x, 'g-bawah'))),
        h('div.g-kini-tanda', { style: { left: X(h0) + pph / 2 + 'px' } }, 'Hari ini')));

    const isi = [], letak = new Map();
    let y = 0;
    barisan.forEach((b) => {
      const tutup = o.baris && lipat[b.id];
      if (o.baris) { isi.push(barisGrup(b, tutup, o, X, pph, lebar)); y += TINGGI_KEPALA; }
      if (tutup) return;
      b.task.forEach((t) => {
        if (!letak.has(t.id)) letak.set(t.id, y + TINGGI / 2);
        isi.push(barisTask(t, b, o, X, pph, lebar, sempit));
        y += TINGGI;
      });
    });

    const garis = svg('svg', { class: 'g-kait', width: lebar, height: Math.max(y, 1), 'aria-hidden': 'true' });
    G.kait(o.daftar, letak, X, pph).forEach((k) => garis.append(svg('path', { d: k.d, class: k.bentrok ? 'bentrok' : null }), svg('path', { d: k.panah, class: 'panah' + (k.bentrok ? ' bentrok' : '') })));

    const latar = h('div.g-latar.' + skala, { style: { left: L + 'px', width: lebar + 'px', '--pph': pph + 'px' } },
      skala === 'bulan' && sk.bawah.map((x) => h('i', { style: { left: X(x.a) + 'px' } })),
      h('b', { style: { left: X(h0) + pph / 2 + 'px' } }));

    return h('div.papan.gantt', {
      data: { gulir: 'gantt' }, style: { '--L': L + 'px' },
      onClick: (e) => { if (!e.target.closest('button, .batang, .g-lajur.kosong')) LK.editor.tutup(); }
    }, h('div.g-isi', { style: { width: L + lebar + 'px' } }, kepala, h('div.g-badan', null, latar, garis, isi,
      h('div.g-baris.g-tambah', null, h('div.g-kiri', null, h('button.tambah-sel', { type: 'button', onClick: () => LK.editor.baru(o.lokasi === 'semua' ? {} : { proyek: o.lokasi }) }, ikon('tambah', 16), 'Tambah task'))))));
  };

  /* Jalur panah ketergantungan, dipakai juga oleh ekspor gambar. */
  G.kait = function (daftar, letak, X, pph) {
    const hasil = [];
    daftar.forEach((t) => {
      const r = D.rentang(t); if (!r || !letak.has(t.id)) return;
      t.menunggu.forEach((pid) => {
        const p = D.task(pid), q = p && D.rentang(p); if (!q || !letak.has(pid)) return;
        const y1 = letak.get(pid), y2 = letak.get(t.id), tengah = pph / 2;
        const x1 = p.tonggak ? X(q.b) + tengah + 10 : X(q.b + 1) - 1, x2 = (t.tonggak ? X(r.a) + tengah - 11 : X(r.a)) - 1, arah = y2 > y1 ? 1 : -1;
        const d = x2 >= x1 + 16 ? 'M' + x1 + ' ' + y1 + 'H' + (x2 - 9) + 'V' + y2 + 'H' + (x2 - 4) : 'M' + x1 + ' ' + y1 + 'h7V' + (y2 - arah * 20) + 'H' + (x2 - 10) + 'V' + y2 + 'H' + (x2 - 4);
        hasil.push({ d, panah: 'M' + x2 + ' ' + y2 + 'l-6 -4v8z', bentrok: r.a <= q.b && !D.selesai(p) });
      });
    });
    return hasil;
  };

  function barisGrup(b, tutup, o, X, pph, lebar) {
    let a = Infinity, z = -Infinity;
    b.task.forEach((t) => { const r = D.rentang(t); if (r) { a = Math.min(a, r.a); z = Math.max(z, r.b); } });
    const p = D.rataProgres(b.task), klik = () => { const l = (D.ui.lipat['b:' + o.baris] = D.ui.lipat['b:' + o.baris] || {}); if (l[b.id]) delete l[b.id]; else l[b.id] = 1; D.simpanUi(); LK.app.gambarPapan(); };
    return h('div.g-baris.g-grup', { style: { '--b': b.warna } },
      h('div.g-kiri', null, h('button', { type: 'button', 'aria-expanded': String(!tutup), data: { fokus: 'baris-' + b.id }, onClick: klik }, ikon(tutup ? 'kanan' : 'bawah', 16), K.bulir(b.warna), h('strong', null, b.nama), h('span', null, b.task.length + ' · ' + p + '%'))),
      h('div.g-lajur', { style: { width: lebar + 'px' } }, a !== Infinity && h('div.g-rentang', { style: { left: X(a) + 'px', width: (z - a + 1) * pph - 2 + 'px' } }, h('i', { style: { width: p + '%' } }))));
  }

  function barisTask(t, b, o, X, pph, lebar, sempit) {
    const w = D.warnaTask(t, o.warnaDari).warna, tua = LK.warna.tua(w), st = D.status(t.status), pic = D.labelTask(t, 'pic'), r = D.rentang(t);
    const p = o.lokasi === 'semua' && o.baris !== 'proyek' ? D.proyek(t.proyek) : null, kunci = b.id + '-' + t.id;
    const kiri = h('div.g-kiri', null,
      h('button.g-judul', { type: 'button', title: t.judul, data: { fokus: 'judul-' + kunci }, onClick: () => LK.editor.buka(t.id) }, h('i.kertas-mini', { style: { background: w } }), h('span', null, h('span.g-nama', null, t.judul), p && h('small', null, p.nama)), t.catatan && K.tandaCatatan(t), t.tertahan && h('span.tanda.awas', { title: 'Tertahan' + (t.alasan ? ': ' + t.alasan : '') }, ikon('tahan', 15))),
      !sempit && h('span.g-pic', null, pic.slice(0, 2).map((l) => K.avatar(l.l, true)), pic.length > 2 && h('span.avatar.kecil.lebih', null, '+' + (pic.length - 2))),
      !sempit && h('button.g-status', {
        type: 'button', data: { jangkar: 'status-' + kunci, fokus: 'status-' + kunci }, 'aria-label': 'Status: ' + st.nama + '. Klik untuk mengganti.',
        onClick: (e) => D.boleh() && K.menu(e.currentTarget, D.S.status.map((s) => ({ label: s.nama, awal: K.bulir(s.warna), pilih: s.id === t.status, aksi: () => D.ubah((S) => D.aturStatus(S.task.find((x) => x.id === t.id), s.id)) })), { kanan: true })
      }, K.pilStatus(st)));
    const lajur = h('div.g-lajur' + (r ? '' : '.kosong'), { style: { width: lebar + 'px' } });
    if (r) batang(lajur, t, r, w, tua, o, X, pph, kunci); else jadwalkan(lajur, t);
    return h('div.g-baris', { class: D.selesai(t) ? 'beres' : null }, kiri, lajur);
  }

  function batang(lajur, t, r, w, tua, o, X, pph, kunci) {
    const telat = D.telat(t), beres = D.selesai(t), p = D.progres(t), bentrok = D.bentrok(t).length > 0;
    const umum = {
      role: 'button', tabindex: '0', data: { id: t.id, fokus: 'batang-' + kunci }, onClick: () => LK.editor.buka(t.id),
      'aria-label': t.judul + ', ' + T.rentang(r.a, r.b) + ', ' + D.progres(t) + '%', onKeydown: (e) => tombol(e, t),
      onPointermove: (e) => { if (!LK.sedangSeret && e.pointerType !== 'touch') K.tampilTip(e.clientX, e.clientY, K.isiTip(t)); }, onPointerleave: () => { if (!LK.sedangSeret) K.tutupTip(); }
    };
    const samping = h('span.g-samping', null);
    if (t.tonggak) {
      const el = h('div.batang.tonggak' + (telat ? '.telat' : ''), Object.assign({ style: { left: X(r.b) + pph / 2 - 12 + 'px', '--k': beres ? tua : w, '--k2': tua } }, umum), h('i'));
      samping.style.left = X(r.b) + pph / 2 + 18 + 'px';
      samping.append(h('span', null, t.judul));
      if (telat) samping.append(h('b', null, 'Telat ' + telat + ' hr'));
      el.addEventListener('pointerdown', (e) => pegang(e, el, samping, t, 'pindah'));
      lajur.append(el, samping);
      return;
    }
    const lebar = Math.max((r.b - r.a + 1) * pph - 2, 8), muat = ukur(t.judul) + 22 + (beres ? 20 : 0) <= lebar;
    const el = h('div.batang' + (beres ? '.beres' : '') + (telat ? '.telat' : '') + (t.tertahan ? '.tahan' : '') + (bentrok ? '.bentrok' : ''), Object.assign({ style: { left: X(r.a) + 'px', width: lebar + 'px', '--k': w, '--k2': tua, color: LK.warna.tinta(w) } }, umum),
      h('i.isi', { style: { width: p + '%' } }), muat && h('span', null, beres && ikon('cek', 15), t.judul),
      h('i.ujung.kiri'), h('i.ujung.kanan'), !beres && !t.langkah.length && lebar >= 40 && h('i.gagang', { style: { left: p + '%' }, title: 'Tarik untuk mengubah progres' }));
    samping.style.left = X(r.b + 1) + 6 + 'px';
    if (!muat) samping.append(h('span', null, t.judul));
    if (telat) samping.append(h('b', null, 'Telat ' + telat + ' hr'));
    if (t.tertahan) samping.append(h('b', null, 'Tertahan'));
    el.addEventListener('pointerdown', (e) => {
      const c = e.target.classList;
      pegang(e, el, samping, t, c.contains('gagang') ? 'progres' : c.contains('ujung') ? (c.contains('kiri') ? 'kiri' : 'kanan') : 'pindah');
    });
    lajur.append(el, samping);
  }

  function pegang(e, el, samping, t, mode) {
    const papan = el.closest('.papan'), r = D.rentang(t), { pph } = lukis, asal = { left: el.style.left, width: el.style.width }, sampingAsal = samping.style.left;
    let x0 = 0, s0 = 0, a = r.a, b = r.b, p = t.progres;
    const balik = () => { el.classList.remove('dipegang'); K.tutupTip(); };
    LK.seret(e, {
      gulir: mode === 'progres' ? null : papan, kiriDiam: lukis.L, hanyaDatar: true,
      mulai: (x) => { x0 = x; s0 = papan.scrollLeft; el.classList.add('dipegang'); },
      gerak: (x, y) => {
        if (mode === 'progres') {
          const k = el.getBoundingClientRect();
          p = LK.jepit(Math.round(((x - k.left) / k.width) * 20) * 5, 0, 100);
          el.querySelector('.isi').style.width = p + '%'; el.querySelector('.gagang').style.left = p + '%';
          K.tampilTip(x, y, h('strong', null, 'Progres ' + p + '%'));
          return;
        }
        const g = Math.round((x - x0 + papan.scrollLeft - s0) / pph);
        a = mode === 'kanan' ? r.a : r.a + g; b = mode === 'kiri' ? r.b : r.b + g;
        if (mode === 'kiri') a = Math.min(a, r.b);
        if (mode === 'kanan') b = Math.max(b, r.a);
        el.style.left = parseFloat(asal.left) + (a - r.a) * pph + 'px';
        if (!t.tonggak) el.style.width = Math.max((b - a + 1) * pph - 2, 8) + 'px';
        samping.style.left = parseFloat(sampingAsal) + (b - r.b) * pph + 'px';
        K.tampilTip(x, y, [h('strong', null, T.rentang(a, b)), h('span', null, t.tonggak ? T.lengkap(a) : b - a + 1 + ' hari' + (g ? ' · ' + (g > 0 ? 'mundur ' : 'maju ') + Math.abs(g) + ' hari' : ''))]);
      },
      lepas: () => {
        balik();
        if (mode === 'progres') { if (p !== t.progres) D.ubah((S) => { const x = S.task.find((y) => y.id === t.id); x.progres = p; D.catatProgres(x); }); return; }
        if (a !== r.a || b !== r.b) G.aturJadwal(t.id, a, b);
      },
      batal: () => { balik(); el.style.left = asal.left; el.style.width = asal.width; samping.style.left = sampingAsal; if (mode === 'progres') { el.querySelector('.isi').style.width = t.progres + '%'; el.querySelector('.gagang').style.left = t.progres + '%'; } }
    });
  }

  /* Simpan jadwal baru, lalu tawarkan menggeser task lanjutan yang jadi bentrok. */
  G.aturJadwal = function (id, a, b) {
    D.ubah((S) => D.aturJadwal(S.task.find((x) => x.id === id), a, b));
    const n = D.lanjutan(id).filter((t) => D.bentrok(t).some((p) => p.id === id)).length;
    if (n) K.kabar(n + ' task lanjutan mulai sebelum task ini selesai.', { label: 'Geser otomatis', aksi: () => { let g = 0; D.ubah(() => { g = D.geserLanjutan(id); }); K.kabarUrung(g + ' task lanjutan digeser.'); } });
  };

  /* Panah menggeser jadwal, Shift + panah mengubah tanggal berakhir. */
  function tombol(e, t) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); LK.editor.buka(t.id); return; }
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const g = e.key === 'ArrowRight' ? 1 : -1, r = D.rentang(D.task(t.id));
    if (e.shiftKey && !t.tonggak) G.aturJadwal(t.id, r.a, Math.max(r.a, r.b + g)); else G.aturJadwal(t.id, r.a + g, r.b + g);
  }

  /* Task tanpa tanggal: klik atau seret di lajurnya untuk memberi jadwal. */
  function jadwalkan(lajur, t) {
    const hari = (x) => Math.floor((x - lajur.getBoundingClientRect().left) / lukis.pph) + lukis.r.a;
    const w = D.kertas(t.kertas).warna;
    lajur.append(h('span.g-ajak', null, D.boleh() ? 'Belum dijadwalkan. Klik atau seret di sini.' : 'Belum dijadwalkan.'));
    if (!D.boleh()) return;
    lajur.addEventListener('click', (e) => { const a = hari(e.clientX); D.ubah((S) => D.aturJadwal(S.task.find((x) => x.id === t.id), a, t.tonggak ? a : a + 2)); });
    lajur.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return;
      let a = 0, b = 0, d0 = 0; const el = h('div.batang.dipegang', { style: { '--k': w, '--k2': LK.warna.tua(w) } });
      LK.seret(e, {
        gulir: lajur.closest('.papan'), kiriDiam: lukis.L, hanyaDatar: true,
        mulai: (x) => { d0 = hari(x); lajur.append(el); },
        gerak: (x, y) => { const d = hari(x); a = Math.min(d0, d); b = Math.max(d0, d); el.style.left = (a - lukis.r.a) * lukis.pph + 'px'; el.style.width = (b - a + 1) * lukis.pph - 2 + 'px'; K.tampilTip(x, y, [h('strong', null, T.rentang(a, b)), h('span', null, b - a + 1 + ' hari')]); },
        lepas: () => { K.tutupTip(); D.ubah((S) => D.aturJadwal(S.task.find((x) => x.id === t.id), t.tonggak ? b : a, b)); },
        batal: () => { K.tutupTip(); el.remove(); }
      });
    });
  }

  /* ---------- Posisi gulir ---------- */
  let kunciAkhir = '';
  G.pasang = function (el, kunci) {
    const { r, pph, L } = lukis;
    if (posisi.hari === null || kunciAkhir.split('|')[0] !== kunci.split('|')[0]) { kunciAkhir = kunci; G.keHariIni(el); el.scrollTop = 0; }
    else {
      if (kunciAkhir !== kunci) { /* skala berganti: pertahankan tanggal di tengah layar */ posisi.hari = posisi.tengah - (el.clientWidth - L) / pph / 2; kunciAkhir = kunci; }
      el.scrollLeft = (posisi.hari - r.a) * pph; el.scrollTop = posisi.atas;
    }
    const catat = () => { posisi = { hari: el.scrollLeft / pph + r.a, tengah: (el.scrollLeft + (el.clientWidth - L) / 2) / pph + r.a, atas: el.scrollTop }; };
    catat();
    el.addEventListener('scroll', () => { catat(); if (!LK.sedangSeret) K.tutupTip(); }, { passive: true });
  };
  G.keHariIni = function (el) {
    el = el || document.querySelector('.papan.gantt'); if (!el) return;
    el.scrollLeft = (T.hariIni() - lukis.r.a) * lukis.pph - (el.clientWidth - lukis.L) * 0.3;
  };
})();
