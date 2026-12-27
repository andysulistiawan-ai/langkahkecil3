/* LangkahKecil: bilah filter, pilihan tampilan, dan tampilan tersimpan. */
(function () {
  'use strict';
  const LK = window.LK, D = LK.data, K = LK.k, T = LK.tgl, h = LK.h, ikon = LK.ikon;
  const F = (LK.saring = {});

  const tombol = (kunci, nama, isi, buka, hapus) => h('span.saring' + (isi ? '.aktif' : ''), null,
    h('button', { type: 'button', 'aria-haspopup': 'dialog', data: { jangkar: kunci, fokus: kunci }, onClick: (e) => buka(e.currentTarget) }, h('span', null, nama, isi && h('b', null, ': ' + isi)), !isi && ikon('bawah', 15)),
    isi && h('button.saring-hapus', { type: 'button', 'aria-label': 'Hapus filter ' + nama, title: 'Hapus filter ' + nama, onClick: hapus }, ikon('tutup', 14)));
  const ringkas = (nama) => (nama.length > 1 ? nama[0] + ' +' + (nama.length - 1) : nama[0] || '');

  F.bilah = function (per, semua) {
    const f = per.saring, ubah = LK.app.ubahSaring, isi = [];
    D.S.kelompok.forEach((k) => {
      const pilih = (f.label[k.id] || []).filter((id) => id === '-' || D.label(id));
      if (!k.label.length && !pilih.length) return;
      isi.push(tombol('f-' + k.id, k.nama, ringkas(pilih.map((id) => (id === '-' ? 'Tanpa ' + k.nama : D.label(id).l.nama))), (j) => K.pilihLabel(j, {
        kelompok: k.id, terpilih: pilih, banyak: true, kosong: 'Tanpa ' + k.nama,
        hitung: (id) => semua.filter((t) => { const p = t.label[k.id] || []; return id === '-' ? !p.length : p.some((x) => D.turunan(id).has(x)); }).length,
        ubah: (ids) => ubah((x) => { if (ids.length) x.label[k.id] = ids; else delete x.label[k.id]; }),
        kaki: k.label.some((l) => l.induk) && h('p.pilih-catatan', null, 'Memilih label induk ikut menampilkan semua sublabelnya.')
      }), () => ubah((x) => { delete x.label[k.id]; })));
    });

    const namaS = f.status.map((id) => D.status(id).nama).concat(f.tertahan ? ['Tertahan'] : []);
    isi.push(tombol('f-status', 'Status', ringkas(namaS), (j) => K.popover(j, [
      K.centang(D.S.status.map((s) => ({ id: s.id, nama: s.nama, awal: K.bulir(s.warna), n: semua.filter((t) => t.status === s.id).length })), f.status, (ids) => ubah((x) => { x.status = ids; })),
      h('hr'), K.centang([{ id: 'ya', nama: 'Hanya yang tertahan', awal: ikon('tahan', 15), n: semua.filter((t) => t.tertahan).length }], f.tertahan ? ['ya'] : [], (ids) => ubah((x) => { x.tertahan = ids.length > 0; }))
    ], { lebar: 260, judul: 'Filter status' }), () => ubah((x) => { x.status = []; x.tertahan = false; })));

    const rentang = f.dari || f.sampai ? (f.dari && f.sampai ? T.rentang(T.no(f.dari), T.no(f.sampai)) : f.dari ? 'mulai ' + T.pendek(T.no(f.dari)) : 'sampai ' + T.pendek(T.no(f.sampai))) : '';
    isi.push(tombol('f-waktu', 'Waktu', ringkas(f.waktu.map((w) => D.WAKTU[w]).concat(rentang || [])), (j) => {
      const tgl = (kunci, nama) => h('div', null, h('label.label', { for: 'f-' + kunci }, nama), h('input.isian', { id: 'f-' + kunci, type: 'date', value: LK.app.per().saring[kunci], onChange: (e) => { const v = e.target.value; if (v && !T.sah(v)) return; ubah((x) => { x[kunci] = v; }); } }));
      K.popover(j, [K.centang(Object.keys(D.WAKTU).map((id) => ({ id, nama: D.WAKTU[id], n: semua.filter((t) => D.cocok(t, Object.assign(D.saringKosong(), { waktu: [id] }))).length })), f.waktu, (ids) => ubah((x) => { x.waktu = ids; })),
        h('hr'), h('div.pop-isi', null, h('p.pilih-catatan', null, 'Task yang berjalan di antara tanggal:'), h('div.dua', null, tgl('dari', 'Dari'), tgl('sampai', 'Sampai')))], { lebar: 310, judul: 'Filter waktu' });
    }, () => ubah((x) => { x.waktu = []; x.dari = x.sampai = ''; })));

    isi.push(tombol('f-warna', 'Warna', ringkas(f.kertas.map((id) => D.namaKertas(D.kertas(id)))), (j) => K.popover(j, K.centang(D.S.kertas.map((k) => ({ id: k.id, nama: D.namaKertas(k), awal: h('i.kertas-mini', { style: { background: k.warna } }), n: semua.filter((t) => t.kertas === k.id).length })), f.kertas, (ids) => ubah((x) => { x.kertas = ids; })), { lebar: 250, judul: 'Filter warna' }), () => ubah((x) => { x.kertas = []; })));

    if (D.jumlahSaring(f)) isi.push(h('button.tautan', { type: 'button', data: { fokus: 'f-hapus' }, onClick: LK.app.hapusSaring }, 'Hapus semua filter'));
    return isi;
  };

  /* Baris, warna, dan ukuran sticky. */
  F.tampilan = function (per, lokasi) {
    const pilih = (id, nama, daftar, nilai, ubah) => h('span.pilihan', null, h('label', { for: id }, nama), h('select.isian', { id, value: nilai, data: { fokus: id }, onChange: (e) => ubah(e.target.value) }, daftar.map((p) => h('option', { value: p.nilai }, p.label))));
    const warna = [{ nilai: 'kertas', label: 'Sticky note' }].concat(lokasi === 'semua' ? [{ nilai: 'proyek', label: 'Project' }] : [], [{ nilai: 'status', label: 'Status' }], D.S.kelompok.map((k) => ({ nilai: 'k:' + k.id, label: k.nama })));
    const saklar = (nama, kunci, mati) => h('label.saklar', null, h('input', { type: 'checkbox', checked: !!D.ui[kunci], disabled: mati, onChange: (e) => { D.ui[kunci] = e.target.checked; D.simpanUi(); LK.app.gambar(); } }), h('span', null, nama));
    return [
      pilih('t-baris', 'Baris', D.pilihanBaris(lokasi, per.view), per.baris, (v) => LK.app.aturPer({ baris: v })),
      pilih('t-warna', 'Warna dari', warna, per.warnaDari, (v) => LK.app.aturPer({ warnaDari: v })),
      h('button.tombol-ikon', { type: 'button', 'aria-label': 'Pilihan tampilan lain', title: 'Pilihan tampilan lain', data: { jangkar: 't-lain', fokus: 't-lain' }, onClick: (e) => K.popover(e.currentTarget, h('div.pop-isi', null, saklar('Sticky ringkas (judul saja)', 'ringkas', per.view === 'gantt'), saklar('Tampilkan baris yang kosong', 'barisKosong', !per.baris)), { lebar: 260, kanan: true, judul: 'Pilihan tampilan' }) }, ikon('atur')),
      h('button.tombol.kecil', { type: 'button', data: { jangkar: 't-simpan', fokus: 't-simpan' }, onClick: (e) => tersimpan(e.currentTarget, per) }, ikon('simpan', 16), 'Tampilan')
    ];
  };

  function tersimpan(jangkar, per) {
    const nama = h('input.isian', { type: 'text', placeholder: 'Contoh: Kerjaan Marketing minggu ini', 'aria-label': 'Nama tampilan', maxlength: '80', onKeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); simpan(); } } });
    const simpan = () => {
      const n = nama.value.trim(); if (!n) { nama.focus(); return; }
      const v = JSON.parse(JSON.stringify({ id: LK.id(), nama: n, view: per.view, baris: per.baris, warnaDari: per.warnaDari, saring: per.saring }));
      K.tutupPopover(); D.ubah((S) => { S.tampilan.push(v); }); K.kabar('Tampilan “' + n + '” disimpan.');
    };
    const daftar = D.S.tampilan.map((v) => h('div.tersimpan', null,
      h('button.menu-isi', { type: 'button', onClick: () => { K.tutupPopover(); LK.app.aturPer({ view: v.view, baris: v.baris, warnaDari: v.warnaDari, saring: D.rapikanSaring(v.saring) }); } }, ikon(v.view, 17), h('span', null, v.nama)),
      D.boleh() && h('button.tombol-ikon.kecil', { type: 'button', 'aria-label': 'Hapus tampilan ' + v.nama, onClick: () => { K.tutupPopover(); D.ubah((S) => { S.tampilan = S.tampilan.filter((x) => x.id !== v.id); }); K.kabarUrung('Tampilan dihapus.'); } }, ikon('tutup', 15))));
    K.popover(jangkar, [daftar.length > 0 && h('div.menu', null, daftar), D.boleh() && daftar.length > 0 && h('hr'), D.boleh() ? h('div.pop-isi', null, h('p.pilih-catatan', null, 'Simpan filter, baris, dan jenis chart yang sedang terbuka supaya bisa dipanggil lagi.'), nama, h('button.tombol.utama', { type: 'button', onClick: simpan }, 'Simpan tampilan ini')) : !daftar.length && h('p.pilih-kosong', null, 'Belum ada tampilan tersimpan.')].filter(Boolean), { lebar: 310, kanan: true, judul: 'Tampilan tersimpan' });
  }

  /* Uraian filter untuk laporan. */
  F.uraian = function (f) {
    const a = [];
    D.S.kelompok.forEach((k) => { const p = (f.label[k.id] || []).filter((id) => id === '-' || D.label(id)); if (p.length) a.push(k.nama + ': ' + p.map((id) => (id === '-' ? 'tanpa ' + k.nama : D.label(id).l.nama)).join(', ')); });
    if (f.status.length) a.push('Status: ' + f.status.map((id) => D.status(id).nama).join(', '));
    if (f.tertahan) a.push('Tertahan');
    f.waktu.forEach((w) => a.push(D.WAKTU[w]));
    if (f.dari) a.push('Dari ' + T.pendek(T.no(f.dari)));
    if (f.sampai) a.push('Sampai ' + T.pendek(T.no(f.sampai)));
    if (f.kertas.length) a.push('Warna: ' + f.kertas.map((id) => D.namaKertas(D.kertas(id))).join(', '));
    if (f.cari) a.push('Kata: ' + f.cari);
    return a.join(' · ');
  };
})();
