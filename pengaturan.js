/* LangkahKecil: halaman Pengaturan (label bertingkat, status, warna, project, data). */
(function () {
  'use strict';
  const LK = window.LK, D = LK.data, K = LK.k, T = LK.tgl, h = LK.h, ikon = LK.ikon;
  const P = (LK.pengaturan = {});
  const N = LK.tim;
  /* Akun yang hanya melihat tidak perlu bagian yang isinya mengubah. */
  const BAGIAN = () => [['label', 'PIC, departemen, label'], ['status', 'Status'], ['warna', 'Warna sticky note'], ['proyek', 'Project']].filter(D.boleh).concat(D.adaTim() ? [['tim', N.admin() ? 'Akun dan tim' : 'Akun saya']] : [], [['data', 'Cadangan dan data']]);
  let tambahDi = null; /* id label yang sedang diberi sublabel */

  P.gambar = function () {
    const daftar = BAGIAN(), aktif = daftar.some((b) => b[0] === D.ui.bagian) ? D.ui.bagian : daftar[0][0];
    return [
      h('nav.atur-nav', { 'aria-label': 'Bagian pengaturan' }, daftar.map(([id, nama]) => h('button', { type: 'button', 'aria-current': id === aktif ? 'page' : null, data: { fokus: 'bagian-' + id }, onClick: () => { D.ui.bagian = id; tambahDi = null; D.simpanUi(); LK.app.gambar(); } }, nama))),
      h('div.atur-isi', null, { label, status, warna, proyek, tim, data }[aktif]())
    ];
  };

  /* Isian yang tersimpan sambil diketik. Halaman tidak digambar ulang (diam). */
  const isianNama = (nilai, kunci, sebut, simpan) => h('input.polos', {
    value: nilai, 'aria-label': sebut, maxlength: '80', data: { fokus: kunci },
    onInput: (e) => { const v = e.target.value.trim(); if (v) D.ubah((S) => simpan(S, v), { gabung: kunci, diam: true }); },
    onKeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } },
    onBlur: (e) => { if (!e.target.value.trim()) LK.app.gambar(); }
  });
  const tombolWarna = (warna, kunci, simpan) => h('button.titik-warna', { type: 'button', style: { background: warna }, 'aria-label': 'Ganti warna', title: 'Ganti warna', data: { jangkar: kunci, fokus: kunci }, onClick: (e) => K.popover(e.currentTarget, h('div.pop-isi', null, K.palet(K.paletLabel(), warna, (w) => { K.tutupPopover(); D.ubah((S) => simpan(S, w)); })), { judul: 'Pilih warna' }) });
  const geser = (daftar, i, g) => { const [x] = daftar.splice(i, 1); daftar.splice(i + g, 0, x); };
  const cari = (S, kid) => S.kelompok.find((k) => k.id === kid);

  /* ---------- PIC, departemen, divisi, label ---------- */
  function label() {
    const k = D.kelompok(D.ui.kelompok) || D.S.kelompok[0], pohon = D.pohon(k.id);
    const pilih = (id) => { D.ui.kelompok = id; tambahDi = null; D.simpanUi(); LK.app.gambar(); };
    const tambahKelompok = () => {
      const nama = h('input.isian', { id: 'kb-nama', maxlength: '40', placeholder: 'Contoh: Prioritas, Klien, Cabang', data: { awal: '1' } });
      K.dialog('Kelompok baru', [h('div.bidang', null, h('label', { for: 'kb-nama' }, 'Nama kelompok'), nama), h('p.petunjuk', null, 'Kelompok baru langsung muncul di isian task, di filter, dan di pilihan baris.')], [{ label: 'Batal' }, {
        label: 'Buat kelompok', utama: true, aksi: () => { const n = nama.value.trim(); if (!n) { nama.setAttribute('aria-invalid', 'true'); nama.focus(); return false; } const id = LK.id(); D.ubah((S) => { S.kelompok.push({ id, nama: n, bawaan: false, banyak: true, diSticky: true, label: [] }); }); pilih(id); }
      }]);
    };
    const opsi = (nama, kunci, ket) => h('label.saklar', null, h('input', { type: 'checkbox', checked: k[kunci], data: { fokus: 'opsi-' + kunci }, onChange: (e) => { const v = e.target.checked; D.ubah((S) => { cari(S, k.id)[kunci] = v; if (kunci === 'banyak' && !v) S.task.forEach((t) => { if ((t.label[k.id] || []).length > 1) t.label[k.id] = t.label[k.id].slice(0, 1); }); }); if (kunci === 'banyak' && !v) K.kabarUrung('Task dengan lebih dari satu ' + k.nama + ' kini memakai yang pertama saja.'); } }), h('span', null, nama), ket && h('small', null, ket));

    const baris = [];
    pohon.forEach((x, i) => {
      baris.push(barisLabel(k, x));
      if (tambahDi) { const di = pohon.findIndex((y) => y.l.id === tambahDi), t = D.turunan(tambahDi); if (di >= 0 && t.has(x.l.id) && !(pohon[i + 1] && t.has(pohon[i + 1].l.id))) baris.push(isianBaru(k, tambahDi, pohon[di].dalam + 1)); }
    });
    return [
      h('header.atur-kepala', null, h('h2', null, 'PIC, departemen, divisi, dan label'), h('p', null, 'Semua yang dibuat di sini menjadi pilihan di isian task, filter, dan baris pada Kanban maupun Gantt. Label bisa punya sublabel, dan sublabel bisa punya sublabel lagi.')),
      h('div.tab-kelompok', { role: 'tablist' }, D.S.kelompok.map((x) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(x.id === k.id), data: { fokus: 'kel-' + x.id }, onClick: () => pilih(x.id) }, x.nama, h('span.hitung', null, String(x.label.length)))), h('button.tambah-sel', { type: 'button', onClick: tambahKelompok }, ikon('tambah', 16), 'Kelompok baru')),
      h('div.kotak', null,
        h('div.kotak-kepala', null, h('div.kotak-nama', null, isianNama(k.nama, 'nama-kel-' + k.id, 'Nama kelompok', (S, v) => { cari(S, k.id).nama = v; })),
          opsi('Boleh lebih dari satu', 'banyak'), k.id !== 'pic' && opsi('Tampil di sticky note', 'diSticky'),
          !k.bawaan && h('button.tombol.kecil', { type: 'button', onClick: () => K.yakin('Hapus kelompok ' + k.nama + '?', 'Semua label di dalamnya dilepas dari task. Task tidak ikut terhapus.', 'Hapus kelompok', () => { D.ui.kelompok = 'pic'; D.ubah((S) => { S.kelompok = S.kelompok.filter((x) => x.id !== k.id); S.task.forEach((t) => { delete t.label[k.id]; }); }); K.kabarUrung('Kelompok dihapus.'); }) }, 'Hapus kelompok')),
        pohon.length ? h('ul.pohon', null, baris) : h('p.kosong-kecil', null, 'Belum ada ' + k.nama + '. Tulis nama pertama di bawah ini.'),
        isianBaru(k, null, 0))
    ];
  }

  function barisLabel(k, x) {
    const l = x.l, n = D.pakaiLabel(l.id), saudara = k.label.filter((y) => y.induk === l.induk), i = saudara.indexOf(l);
    const tukar = (g) => D.ubah((S) => { const d = cari(S, k.id).label, a = d.findIndex((y) => y.id === l.id), b = d.findIndex((y) => y.id === saudara[i + g].id); [d[a], d[b]] = [d[b], d[a]]; });
    const hapus = () => {
      const anak = D.turunan(l.id).size - 1, lakukan = () => { D.ubah((S) => D.hapusLabel(S, l.id)); K.kabarUrung('“' + l.nama + '” dihapus.'); };
      if (!n && !anak) { lakukan(); return; }
      K.yakin('Hapus “' + l.nama + '”?', [anak && anak + ' sublabel ikut terhapus.', n && 'Label ini dilepas dari ' + n + ' task. Task tidak ikut terhapus.'].filter(Boolean).join(' '), 'Hapus', lakukan);
    };
    const pindah = (j) => {
      const larang = D.turunan(l.id), ke = (id) => D.ubah((S) => { const d = cari(S, k.id).label, y = d.find((z) => z.id === l.id); y.induk = id; d.splice(d.indexOf(y), 1); d.push(y); });
      setTimeout(() => K.menu(document.querySelector('[data-jangkar="' + j + '"]'), [{ label: 'Paling atas (bukan sublabel)', aksi: () => ke(null), mati: !l.induk }, '-', ...D.pohon(k.id).filter((y) => !larang.has(y.l.id)).map((y) => ({ label: y.jalur.join(' › '), awal: K.bulir(y.l.warna), pilih: y.l.id === l.induk, aksi: () => ke(y.l.id) }))], { kanan: true }), 0);
    };
    const jangkar = 'lm-' + l.id;
    return h('li', { style: { '--dalam': x.dalam } },
      k.id === 'pic' ? h('button.avatar', { type: 'button', style: { background: l.warna, color: LK.warna.tinta(l.warna) }, 'aria-label': 'Ganti warna ' + l.nama, title: 'Ganti warna', data: { jangkar: 'lw-' + l.id, fokus: 'lw-' + l.id }, onClick: (e) => K.popover(e.currentTarget, h('div.pop-isi', null, K.palet(K.paletLabel(), l.warna, (w) => { K.tutupPopover(); D.ubah((S) => { cari(S, k.id).label.find((y) => y.id === l.id).warna = w; }); })), { judul: 'Pilih warna' }) }, LK.inisial(l.nama))
        : tombolWarna(l.warna, 'lw-' + l.id, (S, w) => { cari(S, k.id).label.find((y) => y.id === l.id).warna = w; }),
      isianNama(l.nama, 'ln-' + l.id, 'Nama ' + (x.dalam ? 'sublabel' : k.nama), (S, v) => { cari(S, k.id).label.find((y) => y.id === l.id).nama = v; }),
      x.dalam > 0 && h('span.tingkat', null, 'Sublabel ' + x.dalam),
      h('span.pakai', null, n ? n + ' task' : 'Belum dipakai'),
      h('button.tombol.kecil.kedua', { type: 'button', 'aria-label': 'Tambah sublabel di bawah ' + l.nama, data: { fokus: 'ls-' + l.id }, onClick: () => { tambahDi = tambahDi === l.id ? null : l.id; LK.app.gambar(); setTimeout(() => { const f = document.querySelector('[data-fokus="baru-' + l.id + '"]'); if (f) f.focus(); }, 30); } }, ikon('tambah', 15), h('span', null, 'Sublabel')),
      h('button.tombol-ikon.kecil', { type: 'button', 'aria-label': 'Menu ' + l.nama, data: { jangkar, fokus: jangkar }, onClick: (e) => K.menu(e.currentTarget, [
        { label: 'Naikkan', ikon: 'naik', mati: i === 0, aksi: () => tukar(-1) }, { label: 'Turunkan', ikon: 'turun', mati: i === saudara.length - 1, aksi: () => tukar(1) },
        { label: 'Pindahkan ke induk lain', ikon: 'kanan', aksi: () => pindah(jangkar) }, '-', { label: 'Hapus', ikon: 'hapus', bahaya: true, aksi: hapus }
      ], { kanan: true }) }, ikon('titik', 17)));
  }

  function isianBaru(k, induk, dalam) {
    const kunci = 'baru-' + (induk || k.id), nama = induk ? 'Sublabel ' + dalam + ' di bawah ' + D.label(induk).l.nama : k.nama + ' baru';
    const tambah = (daftar) => { const n = daftar.map((s) => s.trim()).filter(Boolean); if (n.length) D.ubah((S) => n.forEach((x) => D.tambahLabel(S, k.id, x.slice(0, 80), induk))); };
    const masuk = h('input.isian', {
      placeholder: nama, 'aria-label': nama, maxlength: '80', data: { fokus: kunci, draf: '1' },
      onKeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); const v = masuk.value; masuk.value = ''; tambah([v]); } if (e.key === 'Escape' && induk) { tambahDi = null; LK.app.gambar(); } },
      onPaste: (e) => { const s = e.clipboardData.getData('text'); if (/\n/.test(s.trim())) { e.preventDefault(); tambah(s.split(/\r?\n/)); } }
    });
    return h(induk ? 'li.baru' : 'div.baru', { style: { '--dalam': dalam } }, masuk, h('button.tombol' + (induk ? '.kecil' : '.utama'), { type: 'button', onClick: () => { const v = masuk.value; masuk.value = ''; if (v.trim()) tambah([v]); masuk.focus(); } }, 'Tambah'),
      induk ? h('button.tautan', { type: 'button', onClick: () => { tambahDi = null; LK.app.gambar(); } }, 'Selesai') : h('small', null, 'Punya daftar? Tempel beberapa baris sekaligus.'));
  }

  /* ---------- Status ---------- */
  function status() {
    const S0 = D.S.status, ubah = (id, fn) => D.ubah((S) => fn(S.status.find((s) => s.id === id)));
    return [
      h('header.atur-kepala', null, h('h2', null, 'Status'), h('p', null, 'Setiap status menjadi satu kolom di Kanban. Jenisnya menentukan perhitungan: task berjenis “Selesai” dihitung 100% dan tidak lagi dianggap terlambat.')),
      h('div.kotak', null, h('ul.pohon.tabel-status', null, S0.map((s, i) => {
        const n = D.S.task.filter((t) => t.status === s.id).length, tunggal = S0.filter((x) => (x.jenis === 'selesai') === (s.jenis === 'selesai')).length === 1;
        return h('li', null, tombolWarna(s.warna, 'sw-' + s.id, (S, w) => { S.status.find((x) => x.id === s.id).warna = w; }),
          isianNama(s.nama, 'sn-' + s.id, 'Nama status', (S, v) => { S.status.find((x) => x.id === s.id).nama = v; }),
          h('select.isian', { 'aria-label': 'Jenis status ' + s.nama, value: s.jenis, data: { fokus: 'sj-' + s.id }, onChange: (e) => { const v = e.target.value; if (tunggal && (v === 'selesai') !== (s.jenis === 'selesai')) { K.kabar('Harus ada minimal satu status selesai dan satu yang belum selesai.'); e.target.value = s.jenis; return; } ubah(s.id, (x) => { x.jenis = v; }); } }, Object.keys(D.JENIS).map((j) => h('option', { value: j }, D.JENIS[j]))),
          h('label.batas', null, 'Batas', h('input.isian', { type: 'number', min: '1', max: '999', value: s.batas || '', placeholder: '–', title: 'Kolom diberi tanda bila jumlah task melebihi angka ini', data: { fokus: 'sb-' + s.id }, onChange: (e) => { const v = parseInt(e.target.value, 10); ubah(s.id, (x) => { x.batas = v > 0 ? v : null; }); } })),
          h('span.pakai', null, n + ' task'),
          h('button.tombol-ikon.kecil', { type: 'button', 'aria-label': 'Menu status ' + s.nama, data: { jangkar: 'sm-' + s.id, fokus: 'sm-' + s.id }, onClick: (e) => K.menu(e.currentTarget, [
            { label: 'Geser ke kiri', ikon: 'naik', mati: i === 0, aksi: () => D.ubah((S) => geser(S.status, i, -1)) }, { label: 'Geser ke kanan', ikon: 'turun', mati: i === S0.length - 1, aksi: () => D.ubah((S) => geser(S.status, i, 1)) }, '-',
            { label: tunggal ? 'Hapus (minimal harus ada satu)' : 'Hapus', ikon: 'hapus', bahaya: true, mati: tunggal, aksi: () => hapusStatus(s, n) }
          ], { kanan: true }) }, ikon('titik', 17)));
      })), tambahSatu('Status baru', 'status-baru', (S, v) => { const di = S.status.findIndex((x) => x.jenis === 'selesai'); S.status.splice(di < 0 ? S.status.length : di, 0, { id: LK.id(), nama: v, warna: D.WARNA_LABEL[S.status.length % 12], jenis: 'jalan', batas: null }); }))
    ];
  }
  const tambahSatu = (nama, kunci, simpan) => {
    const m = h('input.isian', { placeholder: nama, 'aria-label': nama, maxlength: '80', data: { fokus: kunci, draf: '1' }, onKeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); kirim(); } } });
    const kirim = () => { const v = m.value.trim(); m.value = ''; if (v) D.ubah((S) => simpan(S, v)); m.focus(); };
    return h('div.baru', null, m, h('button.tombol.utama', { type: 'button', onClick: kirim }, 'Tambah'));
  };
  function hapusStatus(s, n) {
    const lain = D.S.status.filter((x) => x.id !== s.id), ke = h('select.isian', { id: 'hs-ke' }, lain.map((x) => h('option', { value: x.id }, x.nama)));
    const lakukan = () => { D.ubah((S) => { S.task.filter((t) => t.status === s.id).forEach((t) => D.aturStatus(t, ke.value)); S.status = S.status.filter((x) => x.id !== s.id); }); K.kabarUrung('Status dihapus.'); };
    if (n) K.yakin('Hapus status “' + s.nama + '”?', n + ' task memakai status ini. Pilih status penggantinya.', 'Hapus status', lakukan, h('div.bidang', null, h('label', { for: 'hs-ke' }, 'Pindahkan task ke'), ke)); else lakukan();
  }

  /* ---------- Warna sticky ---------- */
  function warna() {
    const ubah = (id, fn, o) => D.ubah((S) => fn(S.kertas.find((k) => k.id === id)), o);
    return [
      h('header.atur-kepala', null, h('h2', null, 'Warna sticky note'), h('p', null, 'Beri arti pada tiap warna, misalnya Kuning = Persiapan. Artinya tampil sebagai legenda di atas papan dan di hasil unduhan.')),
      h('div.kotak', null, h('ul.pohon.tabel-warna', null, D.S.kertas.map((k) => {
        const n = D.S.task.filter((t) => t.kertas === k.id).length;
        const pilih = h('input', { type: 'color', value: k.warna, 'aria-label': 'Warna ' + k.nama, data: { fokus: 'kw-' + k.id }, onInput: (e) => { const v = e.target.value; kotak.style.setProperty('--k', v); kotak.style.setProperty('--k2', LK.warna.tua(v)); }, onChange: (e) => { const v = e.target.value; ubah(k.id, (x) => { x.warna = v; }); } });
        const kotak = h('label.contoh-kertas', { title: 'Ganti warna', style: { '--k': k.warna, '--k2': LK.warna.tua(k.warna) } }, pilih);
        return h('li', null, kotak, isianNama(k.nama, 'kn-' + k.id, 'Nama warna', (S, v) => { S.kertas.find((x) => x.id === k.id).nama = v; }),
          h('input.isian', { value: k.arti, placeholder: 'Artinya, misalnya Persiapan', 'aria-label': 'Arti warna ' + k.nama, maxlength: '60', data: { fokus: 'ka-' + k.id }, onInput: (e) => { const v = e.target.value.trim(); ubah(k.id, (x) => { x.arti = v; }, { gabung: 'ka' + k.id, diam: true }); } }),
          h('span.pakai', null, n + ' task'),
          h('button.tombol-ikon.kecil', { type: 'button', 'aria-label': 'Hapus warna ' + k.nama, disabled: D.S.kertas.length < 2, onClick: () => { D.ubah((S) => { S.kertas = S.kertas.filter((x) => x.id !== k.id); S.task.forEach((t) => { if (t.kertas === k.id) t.kertas = S.kertas[0].id; }); }); K.kabarUrung(n ? n + ' task berganti ke warna ' + D.S.kertas[0].nama + '.' : 'Warna dihapus.'); } }, ikon('hapus', 16)));
      })), tambahSatu('Nama warna baru', 'warna-baru', (S, v) => S.kertas.push({ id: LK.id(), nama: v, arti: '', warna: ['#f6c1a6', '#c5e8a8', '#a9d8f5', '#e8c4f0', '#f4e29b'][S.kertas.length % 5] })))
    ];
  }

  /* ---------- Project ---------- */
  function proyek() {
    const baris = (p) => {
      const t = D.S.task.filter((x) => x.proyek === p.id);
      return h('li', null, K.bulir(p.warna), h('button.nama-proyek', { type: 'button', onClick: () => (p.arsip ? K.dialogProyek(p.id) : LK.app.buka(p.id)) }, p.nama), h('span.pakai', null, t.length + ' task · ' + D.rataProgres(t) + '%' + (p.target ? ' · target ' + T.pendek(T.no(p.target)) : '')),
        h('button.tombol.kecil', { type: 'button', onClick: () => K.dialogProyek(p.id) }, 'Ubah'),
        h('button.tombol.kecil', { type: 'button', onClick: () => { const arsip = !p.arsip; D.ubah((S) => { S.proyek.find((x) => x.id === p.id).arsip = arsip; }); K.kabarUrung(arsip ? 'Project diarsipkan.' : 'Project dikembalikan.'); } }, p.arsip ? 'Kembalikan' : 'Arsipkan'),
        h('button.tombol-ikon.kecil', { type: 'button', 'aria-label': 'Hapus project ' + p.nama, onClick: () => K.hapusProyek(p.id) }, ikon('hapus', 16)));
    };
    const aktif = D.proyekAktif(), arsip = D.S.proyek.filter((p) => p.arsip);
    return [
      h('header.atur-kepala', null, h('h2', null, 'Project'), h('p', null, 'Project yang diarsipkan hilang dari samping dan dari “Semua project”, tetapi task-nya tetap tersimpan.')),
      h('div.kotak', null, aktif.length ? h('ul.pohon.tabel-proyek', null, aktif.map(baris)) : h('p.kosong-kecil', null, 'Belum ada project aktif.'), h('div.baru', null, h('button.tombol.utama', { type: 'button', onClick: () => K.dialogProyek(null) }, ikon('tambah', 16), 'Project baru'))),
      arsip.length > 0 && h('div.kotak', null, h('div.kotak-kepala', null, h('strong', null, 'Arsip')), h('ul.pohon.tabel-proyek', null, arsip.map(baris)))
    ];
  }

  /* ---------- Akun dan tim ---------- */
  let akun = null, gagalAkun = '';
  const muatAkun = () => N.daftar().then((d) => { akun = d; gagalAkun = ''; }, (e) => { gagalAkun = N.pesan(e); }).then(() => { if (D.ui.lokasi === 'pengaturan' && D.ui.bagian === 'tim') LK.app.gambar(); });
  function tim() {
    const s = N.saya, isianAkun = (nilai, kunci, sebut, simpan) => h('input.polos', { value: nilai, 'aria-label': sebut, maxlength: '60', data: { fokus: kunci, draf: '1' },
      onKeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } },
      onChange: (e) => { const v = e.target.value.trim(); if (!v) { e.target.value = nilai; return; } simpan(v).then(() => { K.kabar('Nama diganti.'); N.segarkan(); if (N.admin()) muatAkun(); }, (x) => { K.kabar(N.pesan(x), { lama: 7000 }); e.target.value = nilai; }); } });
    const saya = h('div.kotak.kartu-data', null, h('div.akun-saya', null, h('b.avatar', null, LK.inisial(s.nama)), h('div', null, isianAkun(s.nama, 'akun-saya', 'Nama saya', (v) => N.gantiNama(s.pengguna, v)), h('p', null, N.emailSaya() + ' · ' + N.PERAN[s.peran][0]))),
      h('div.tombol-baris', null, h('button.tombol.kedua', { type: 'button', onClick: N.gantiSandi }, ikon('kunci', 17), 'Ganti kata sandi'), h('button.tombol', { type: 'button', onClick: N.keluar }, ikon('keluar', 17), 'Keluar')));
    if (!N.admin()) return [h('header.atur-kepala', null, h('h2', null, 'Akun saya'), h('p', null, 'Nama ini tampil di riwayat task yang Anda ubah.')), saya];
    if (!akun && !gagalAkun) muatAkun();
    const baris = (a) => h('li', null, h('b.avatar', null, LK.inisial(a.nama)),
      h('div.akun-nama', null, isianAkun(a.nama, 'akun-' + a.pengguna, 'Nama ' + a.nama, (v) => N.gantiNama(a.pengguna, v)), h('small', null, N.namaMasuk(a.email) + (a.saya ? ' · Anda' : a.terakhir ? ' · terakhir masuk ' + T.jam(Date.parse(a.terakhir)) : ' · belum pernah masuk'))),
      h('select.isian', { 'aria-label': 'Peran ' + a.nama, value: a.peran, data: { fokus: 'peran-' + a.pengguna }, onChange: (e) => N.aturPeran(a.pengguna, e.target.value).then(() => { K.kabar(a.nama + ' sekarang ' + N.PERAN[e.target.value][0] + '.'); N.segarkan(); }, (x) => K.kabar(N.pesan(x), { lama: 7000 })).then(muatAkun) }, Object.keys(N.PERAN).map((p) => h('option', { value: p }, N.PERAN[p][0]))),
      h('button.tombol-ikon.kecil', { type: 'button', 'aria-label': 'Menu akun ' + a.nama, data: { jangkar: 'am-' + a.pengguna, fokus: 'am-' + a.pengguna }, onClick: (e) => K.menu(e.currentTarget, [
        { label: a.saya ? 'Ganti kata sandi' : 'Buat kata sandi baru', ikon: 'kunci', aksi: () => (a.saya ? N.gantiSandi() : N.resetSandi(a)) }, !a.saya && { label: 'Hapus akun', ikon: 'hapus', bahaya: true, aksi: () => N.hapusAkun(a, muatAkun) }
      ], { kanan: true }) }, ikon('titik', 17)));
    return [
      h('header.atur-kepala', null, h('h2', null, 'Akun dan tim'), h('p', null, 'Setiap orang masuk dengan akunnya sendiri, dari laptop maupun HP, dan melihat data yang sama. Akun baru hanya bisa dibuat di sini.')),
      saya,
      h('div.kotak', null, h('div.kotak-kepala', null, h('div.kotak-nama', null, isianAkun(s.nama_ruang, 'nama-ruang', 'Nama tim', (v) => N.gantiNamaRuang(v))), h('button.tombol.utama', { type: 'button', data: { fokus: 'akun-baru' }, onClick: () => N.akunBaru(muatAkun) }, ikon('tambah', 16), 'Akun baru')),
        akun ? h('ul.pohon.tabel-akun', null, akun.map(baris)) : h('p.kosong-kecil', null, gagalAkun || 'Memuat daftar akun…', gagalAkun && ' ', gagalAkun && h('button.tautan', { type: 'button', onClick: () => { gagalAkun = ''; LK.app.gambar(); } }, 'Coba lagi')),
        h('ul.arti-peran', null, Object.keys(N.PERAN).map((p) => h('li', null, h('b', null, N.PERAN[p][0] + ': '), N.PERAN[p][1].toLowerCase() + '.'))))
    ];
  }

  /* ---------- Data ---------- */
  function data() {
    const tgl = T.teks(T.hariIni()), diTim = D.adaTim(), penuh = !diTim || N.admin();
    const berkas = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onChange: async (e) => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      let isi; try { isi = D.rapikan(JSON.parse(await f.text())); } catch (x) { K.kabar('Berkas tidak bisa dibaca: ' + (x instanceof SyntaxError ? 'isinya bukan JSON.' : x.message), { lama: 7000 }); return; }
      K.yakin('Pulihkan dari cadangan?', 'Berkas ini berisi ' + isi.proyek.length + ' project, ' + isi.task.length + ' task, ' + isi.mindmap.length + ' mind map, dan ' + isi.papan.length + ' papan catatan (' + isi.note.length + ' catatan). Data yang ada sekarang diganti seluruhnya' + (diTim ? ', untuk semua orang di tim.' : '.'), 'Pulihkan', () => { D.ui.lokasi = 'pengaturan'; D.ganti(isi); K.kabarUrung('Data dipulihkan dari cadangan.'); });
    } });
    const kartu = (judul, teks, ...tombol) => h('div.kotak.kartu-data', null, h('div', null, h('strong', null, judul), h('p', null, teks)), h('div.tombol-baris', null, tombol));
    return [
      h('header.atur-kepala', null, h('h2', null, 'Cadangan dan data'), h('p', null, diTim ? 'Data tersimpan di database tim dan sama di semua perangkat. Unduh cadangan secara berkala untuk disimpan sendiri.' : 'Data tersimpan di browser ini saja, di komputer ini. Unduh cadangan secara berkala, terutama sebelum membersihkan riwayat browser.')),
      kartu('Cadangan', 'Satu berkas berisi semua project, task, mind map, catatan, dan pengaturan.', h('button.tombol.utama', { type: 'button', onClick: () => { LK.unduh('langkahkecil-cadangan-' + tgl + '.json', JSON.stringify(D.S, null, 1), 'application/json'); K.kabar('Cadangan diunduh.'); } }, ikon('unduh', 17), 'Unduh cadangan'), penuh && h('button.tombol', { type: 'button', onClick: () => berkas.click() }, ikon('unggah', 17), 'Pulihkan'), berkas),
      kartu('Tabel task', 'Semua task dari project aktif dalam bentuk CSV, bisa dibuka di Excel atau Google Sheets.', h('button.tombol.kedua', { type: 'button', onClick: () => LK.unduh('langkahkecil-task-' + tgl + '.csv', D.csv(D.taskLokasi('semua')), 'text/csv;charset=utf-8') }, ikon('unduh', 17), 'Unduh CSV')),
      penuh && kartu('Mulai dari kosong', 'Menghapus semua project, task, label, mind map, dan catatan ' + (diTim ? 'untuk semua orang di tim.' : 'di browser ini.'), h('button.tombol.hapus', { type: 'button', onClick: () => K.yakin('Hapus semua data?', D.S.proyek.length + ' project, ' + D.S.task.length + ' task, ' + D.S.mindmap.length + ' mind map, dan ' + D.S.papan.length + ' papan catatan akan dihapus ' + (diTim ? 'untuk semua orang di tim' : 'dari browser ini') + '. Unduh cadangan dulu bila masih diperlukan.', 'Hapus semua', () => { D.ganti(D.kosong()); K.kabarUrung('Semua data dihapus.'); }) }, 'Hapus semua data'),
        !diTim && !D.S.proyek.length && h('button.tombol', { type: 'button', onClick: () => { D.ganti(LK.contoh()); K.kabar('Data contoh dimuat.'); } }, 'Muat data contoh'))
    ];
  }
})();
