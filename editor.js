/* LangkahKecil: panel task. Task lama tersimpan otomatis, task baru disimpan lewat tombol. */
(function () {
  'use strict';
  const LK = window.LK, D = LK.data, K = LK.k, T = LK.tgl, h = LK.h, ikon = LK.ikon;
  const E = (LK.editor = {});
  let id = null, draf = null, asalFokus = null, menggambar = false;
  const panel = () => document.getElementById('panel');
  const ambil = () => draf || D.task(id);
  E.terbuka = () => !!(draf || id);
  E.idAktif = () => id;

  E.buka = function (tid) {
    if (!D.task(tid)) return;
    asalFokus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.fokus : null;
    buangDraf(); id = tid; tampil(); panel().focus({ preventScroll: true });
    LK.app.tandaiAktif();
  };
  E.baru = function (isi) {
    if (!D.boleh()) return;
    if (!D.proyekAktif().length) { K.dialogProyek(null, (p) => { LK.app.buka(p); setTimeout(() => E.baru(Object.assign({}, isi, { proyek: p })), 0); /* sesudah dialog menutup, supaya kursor tetap di judul task */ }); return; }
    asalFokus = 'task-baru'; buangDraf(); id = null;
    draf = D.taskBaru(isi || {});
    if (!draf.proyek) draf.proyek = D.proyek(D.ui.proyekAkhir) && !D.proyek(D.ui.proyekAkhir).arsip ? D.ui.proyekAkhir : D.proyekAktif()[0].id;
    tampil();
    const j = panel().querySelector('.e-judul'); if (j) j.focus();
    LK.app.tandaiAktif();
  };
  const buangDraf = () => {
    if (!draf) return;
    const d = draf; draf = null;
    if (d.judul.trim() || d.langkah.length || d.catatan.trim()) K.kabar('Task baru tidak disimpan.', { label: 'Lanjutkan', aksi: () => { id = null; draf = d; tampil(); LK.app.tandaiAktif(); } });
  };
  E.tutup = function () {
    if (!E.terbuka()) return;
    buangDraf(); lepas();
  };
  function lepas() {
    K.tutupPopover(false); id = null;
    panel().hidden = true; panel().replaceChildren();
    document.body.classList.remove('ada-panel');
    LK.app.tandaiAktif();
    const f = asalFokus && document.querySelector('[data-fokus="' + CSS.escape(asalFokus) + '"]');
    if (f) f.focus({ preventScroll: true });
  }
  function buat() {
    const t = draf;
    if (!t.judul.trim()) {
      const j = panel().querySelector('.e-judul'); j.setAttribute('aria-invalid', 'true'); j.focus();
      panel().querySelector('.e-salah').hidden = false; return;
    }
    t.judul = t.judul.trim(); draf = null;
    D.ui.kertasAkhir = t.kertas; D.ui.proyekAkhir = t.proyek; D.simpanUi();
    D.ubah((S) => D.tambahTask(S, t));
    lepas();
    const f = D.ui.lokasi !== 'semua' && D.ui.lokasi !== t.proyek, s = !f && !D.cocok(t, LK.app.per().saring);
    if (f || s) K.kabar(f ? 'Task dibuat di ' + D.proyek(t.proyek).nama + '.' : 'Task dibuat, tetapi tersembunyi oleh filter.', { label: 'Lihat', aksi: () => { if (f) LK.app.buka(t.proyek); else LK.app.hapusSaring(); E.buka(t.id); } });
    else K.kabar('Task dibuat.');
  }

  /* ketik: true untuk ketikan (panel tidak digambar ulang, langkah urungkan digabung). */
  function set(fn, ketik) {
    if (draf) fn(draf);
    else D.ubah((S) => fn(S.task.find((t) => t.id === id)), { asal: 'panel', gabung: ketik ? id + ketik : null });
    if (!ketik) tampil();
  }
  D.dengar((o) => {
    if (o.asal === 'panel') return;
    if (!id) { if (draf && o.asal === 'tim' && !D.proyek(draf.proyek)) { if (D.proyekAktif().length) { draf.proyek = D.proyekAktif()[0].id; tampil(); } else E.tutup(); } return; }
    if (!D.task(id)) { E.tutup(); if (o.asal === 'tim') K.kabar('Task ini baru saja dihapus.'); return; }
    /* Perubahan orang lain di task lain tidak perlu menggambar ulang panel yang sedang diisi. */
    if (o.asal === 'tim' && !o.ubahan.some((u) => u.j !== 'task' || u.i === id || D.task(id).menunggu.includes(u.i))) return;
    setTimeout(() => { if (id && D.task(id)) tampil(); }, 0);
  });

  function tampil() {
    const el = panel(), t = ambil(); if (!t) return;
    const gulir = el.querySelector('.e-isi') ? el.querySelector('.e-isi').scrollTop : 0;
    const a = document.activeElement, fokus = el.contains(a) ? a.dataset.fokus : null, letak = fokus && /^(TEXTAREA|INPUT)$/.test(a.tagName) && a.type !== 'date' && a.type !== 'range' && a.type !== 'checkbox' ? [a.selectionStart, a.selectionEnd] : null;
    menggambar = true; el.replaceChildren(...isi(t)); menggambar = false;
    el.hidden = false; el.setAttribute('aria-label', draf ? 'Task baru' : 'Ubah task');
    document.body.classList.add('ada-panel');
    el.querySelector('.e-isi').scrollTop = gulir;
    const j = el.querySelector('.e-judul'); tinggi(j);
    tinggi(el.querySelector('#e-catatan'));
    if (fokus) { const f = el.querySelector('[data-fokus="' + CSS.escape(fokus) + '"]'); if (f) { if (a.dataset.draf) f.value = a.value; f.focus({ preventScroll: true }); if (letak) f.setSelectionRange(letak[0], letak[1]); } }
    if (!D.boleh()) K.kunci(el, '[data-fokus=e-tutup], a, summary');
  }
  const tinggi = (a) => { a.style.height = 'auto'; a.style.height = a.scrollHeight + (a.offsetHeight - a.clientHeight) + 'px'; };

  function isi(t) {
    const w = D.kertas(t.kertas).warna, beres = D.selesai(t), p = D.progres(t);
    const judul = h('textarea.e-judul', {
      rows: '1', value: t.judul, placeholder: 'Tulis nama task', 'aria-label': 'Nama task', maxlength: '300', data: { fokus: 'judul' },
      onInput: (e) => { tinggi(e.target); e.target.removeAttribute('aria-invalid'); panel().querySelector('.e-salah').hidden = true; const v = e.target.value.replace(/\n/g, ' '); if (draf) draf.judul = v; else if (v.trim()) set((x) => { x.judul = v; }, 'judul'); },
      onKeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); if (draf) buat(); else e.target.blur(); } },
      onBlur: (e) => { if (!draf && !e.target.value.trim() && D.task(id)) { e.target.value = D.task(id).judul; tinggi(e.target); } }
    });
    const proyek = h('button.e-proyek', { type: 'button', data: { jangkar: 'e-proyek', fokus: 'e-proyek' }, onClick: (e) => K.menu(e.currentTarget, D.proyekAktif().map((x) => ({ label: x.nama, awal: K.bulir(x.warna), pilih: x.id === t.proyek, aksi: () => set((y) => { y.proyek = x.id; }) }))) }, h('span', null, D.proyek(t.proyek).nama), ikon('bawah', 15));

    return [
      h('div.e-kepala', { style: { '--k': w, '--k2': LK.warna.tua(w), color: LK.warna.tinta(w) } },
        h('div.e-atas', null, proyek, h('span.isi-penuh'),
          !draf && h('button.tombol-ikon', { type: 'button', 'aria-label': 'Menu task', data: { jangkar: 'e-menu', fokus: 'e-menu' }, onClick: menuTask }, ikon('titik')),
          h('button.tombol-ikon', { type: 'button', 'aria-label': 'Tutup panel', title: 'Tutup (Esc)', data: { fokus: 'e-tutup' }, onClick: E.tutup }, ikon('tutup'))),
        judul, h('p.salah.e-salah', { hidden: true }, 'Tulis nama task dulu.'),
        K.palet(D.S.kertas.map((k) => ({ id: k.id, warna: k.warna, nama: D.namaKertas(k) })), t.kertas, (k) => { D.ui.kertasAkhir = k; set((x) => { x.kertas = k; }); }, { kertas: true, judul: 'Warna sticky note' })),
      h('div.e-isi', null,
        bagianStatus(t), bagianProgres(t, beres, p), bagianJadwal(t), bagianLabel(t), bagianKait(t),
        !draf && t.riwayat.length > 0 && h('details.e-riwayat', null, h('summary', null, 'Riwayat'), h('ol', null, t.riwayat.slice().reverse().map((r) => h('li', null, h('span', null, r.teks), h('time', null, (r.oleh ? r.oleh + ', ' : '') + T.jam(r.w)))))),
        bagianCatatan(t)),
      draf ? h('footer.e-kaki', null, h('button.tombol', { type: 'button', onClick: E.tutup }, 'Batal'), h('button.tombol.utama', { type: 'button', data: { fokus: 'buat' }, onClick: buat }, 'Buat task'))
        : h('footer.e-kaki.diam', null, ikon(D.boleh() ? 'cek' : 'mata', 15), h('span', null, D.boleh() ? 'Perubahan tersimpan otomatis' : 'Akun ini hanya bisa melihat'))
    ];
  }

  const bagianStatus = (t) => h('section', null, h('span.label', { id: 'e-status' }, 'Status'),
    h('div.e-status', { role: 'radiogroup', 'aria-labelledby': 'e-status' }, D.S.status.map((s) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(s.id === t.status), style: { '--s': s.warna }, data: { fokus: 'st-' + s.id }, onClick: () => set((x) => D.aturStatus(x, s.id)) }, s.nama))),
    h('label.saklar', null, h('input', { type: 'checkbox', checked: t.tertahan, data: { fokus: 'tahan' }, onChange: (e) => { const v = e.target.checked; set((x) => { x.tertahan = v; D.catatTahan(x); }); } }), h('span', null, 'Tertahan'), h('small', null, 'ada yang menghalangi, status tetap')),
    t.tertahan && h('input.isian', { value: t.alasan, placeholder: 'Apa yang menghalangi?', 'aria-label': 'Alasan tertahan', data: { fokus: 'alasan' }, onInput: (e) => { const v = e.target.value; set((x) => { x.alasan = v; }, 'alasan'); } }));

  function bagianProgres(t, beres, p) {
    const angka = h('output.e-angka', null, p + '%'), jalan = D.S.status.find((s) => s.jenis === 'jalan'), akhir = D.S.status.find((s) => s.jenis === 'selesai');
    const usul = p === 100 && !beres && akhir ? akhir : p > 0 && D.status(t.status).jenis === 'belum' && jalan ? jalan : null;
    const geser = h('input.geser', {
      type: 'range', min: '0', max: '100', step: '5', value: String(p), disabled: beres || t.langkah.length > 0, 'aria-label': 'Progres', style: { '--p': p + '%' }, data: { fokus: 'progres' },
      onInput: (e) => { const v = +e.target.value; angka.textContent = v + '%'; e.target.style.setProperty('--p', v + '%'); set((x) => { x.progres = v; D.catatProgres(x); }, 'progres'); }, onChange: () => tampil()
    });
    const langkah = t.langkah.map((l, i) => h('li' + (l.beres ? '.beres' : ''), null,
      h('input', { type: 'checkbox', checked: l.beres, 'aria-label': 'Selesai: ' + l.teks, data: { fokus: 'lc-' + l.id }, onChange: (e) => { const v = e.target.checked; set((x) => { x.langkah[i].beres = v; D.catatProgres(x); }); } }),
      h('input.polos', { value: l.teks, 'aria-label': 'Langkah ' + (i + 1), data: { fokus: 'lt-' + l.id }, onInput: (e) => { const v = e.target.value; set((x) => { x.langkah[i].teks = v; }, 'langkah' + l.id); }, onKeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); panel().querySelector('.e-langkah-baru').focus(); } } }),
      h('button.tombol-ikon.kecil', { type: 'button', 'aria-label': 'Hapus langkah ' + l.teks, onClick: () => set((x) => { x.langkah.splice(i, 1); }) }, ikon('tutup', 15))));
    const baru = h('input.polos.e-langkah-baru', {
      placeholder: t.langkah.length ? 'Tambah langkah' : 'Pecah jadi langkah kecil, lalu Enter', 'aria-label': 'Tambah langkah', data: { fokus: 'langkah-baru', draf: '1' },
      onKeydown: (e) => { if (e.key !== 'Enter') return; e.preventDefault(); const v = e.target.value.trim(); e.target.value = ''; if (v) set((x) => { x.langkah.push({ id: LK.id(), teks: v, beres: false }); }); },
      onBlur: (e) => { const v = e.target.value.trim(); if (v && e.target.isConnected && !menggambar) { e.target.value = ''; set((x) => { x.langkah.push({ id: LK.id(), teks: v, beres: false }); }, 'langkah-baru'); setTimeout(() => { if (ambil()) tampil(); }, 160); } }
    });
    return h('section', null, h('div.label-baris', null, h('span.label', null, 'Progres'), angka), geser,
      beres ? h('p.petunjuk', null, 'Task selesai selalu dihitung 100%.') : t.langkah.length > 0 && h('p.petunjuk', null, 'Dihitung dari langkah yang dicentang.'),
      usul && h('button.usul', { type: 'button', onClick: () => set((x) => D.aturStatus(x, usul.id)) }, 'Pindahkan ke ' + usul.nama, ikon('kanan', 15)),
      h('ul.e-langkah', null, langkah, h('li.baru', null, ikon('tambah', 16), baru)));
  }

  function bagianJadwal(t) {
    const info = h('p.petunjuk'), mulai = h('input.isian', { id: 'e-mulai', type: 'date', value: t.mulai || '', data: { fokus: 'mulai' } }), akhir = h('input.isian', { id: 'e-akhir', type: 'date', value: t.selesai || '', data: { fokus: 'akhir' } });
    const tulis = (salah) => {
      const x = ambil(), r = D.rentang(x), telat = D.telat(x), b = D.bentrok(x);
      info.className = 'petunjuk' + (salah || telat || b.length ? ' awas' : '');
      info.textContent = salah || (r ? (x.tonggak ? T.lengkap(r.b) : T.lengkap(r.a) + ' – ' + T.lengkap(r.b) + ', ' + (r.b - r.a + 1) + ' hari') + (telat ? ', terlambat ' + telat + ' hari' : '') + (b.length ? '. Mulai sebelum “' + b[0].judul + '” selesai' : '') : 'Belum dijadwalkan. Di Gantt, seret pada lajurnya untuk memberi tanggal.');
    };
    const simpan = (a, b) => { set((x) => D.aturJadwal(x, a, b), 'jadwal'); tulis(); };
    const no = (s) => (T.sah(s) ? T.no(s) : null);
    mulai.addEventListener('change', () => {
      const a = no(mulai.value), x = ambil(), lama = no(x.mulai); let b = no(x.selesai);
      if (mulai.value && a === null) return; /* tahun masih diketik */
      if (a !== null && b !== null && a > b) { b = a + (lama !== null ? b - lama : 0); akhir.value = T.teks(b); }
      simpan(a, b);
    });
    akhir.addEventListener('change', () => {
      const b = no(akhir.value), a = no(ambil().mulai);
      if (akhir.value && b === null) return;
      if (ambil().tonggak) { simpan(b, b); return; }
      if (b !== null && a !== null && b < a) { tulis('Tanggal berakhir lebih awal dari tanggal mulai, jadi belum disimpan.'); return; }
      simpan(a, b);
    });
    tulis();
    return h('section', null,
      h('div.dua', null, !t.tonggak && h('div', null, h('label.label', { for: 'e-mulai' }, 'Mulai'), mulai), h('div', null, h('label.label', { for: 'e-akhir' }, t.tonggak ? 'Tanggal' : 'Estimasi berakhir'), akhir)), info,
      h('label.saklar', null, h('input', { type: 'checkbox', checked: t.tonggak, data: { fokus: 'tonggak' }, onChange: (e) => { const v = e.target.checked; set((x) => { x.tonggak = v; if (v && x.selesai) x.mulai = x.selesai; }); } }), h('span', null, 'Tonggak'), h('small', null, 'satu tanggal penting, tampil sebagai wajik')));
  }

  const bagianLabel = (t) => h('section.e-label', null, D.S.kelompok.map((k) => {
    const ada = D.labelTask(t, k.id);
    return h('div', null, h('span.label', { id: 'el-' + k.id }, k.nama, k.id !== 'pic' && h('small', null, 'opsional')),
      h('button.isian.pemilih', {
        type: 'button', 'aria-labelledby': 'el-' + k.id, data: { jangkar: 'e-' + k.id, fokus: 'e-' + k.id },
        onClick: (e) => K.pilihLabel(e.currentTarget, {
          kelompok: k.id, terpilih: t.label[k.id] || [], banyak: k.banyak, buat: true, ubah: (ids) => set((x) => { if (ids.length) x.label[k.id] = ids; else delete x.label[k.id]; }),
          kaki: h('button.pilih-kaki', { type: 'button', onClick: () => { K.tutupPopover(false); LK.app.pengaturan('label', k.id); } }, 'Atur ' + k.nama + ' dan sublabel')
        })
      }, ada.length ? h('span.chip-baris', null, ada.map((x) => h('span.chip', null, k.id === 'pic' ? K.avatar(x.l, true) : K.bulir(x.l.warna), h('span', null, x.jalur.join(' › '))))) : h('span.kosong', null, 'Pilih ' + k.nama), ikon('bawah', 16)));
  }));

  function bagianKait(t) {
    const pilihan = D.S.task.filter((x) => x.id !== t.id && x.proyek === t.proyek && !t.menunggu.includes(x.id) && (draf || !D.bergantung(x.id, t.id)));
    return h('section', null, h('span.label', null, 'Menunggu task lain', h('small', null, 'opsional')),
      t.menunggu.length > 0 && h('ul.e-kait', null, t.menunggu.map(D.task).filter(Boolean).map((x) => h('li', null, h('i.kertas-mini', { style: { background: D.kertas(x.kertas).warna } }), h('span', null, x.judul), K.pilStatus(D.status(x.status)), h('button.tombol-ikon.kecil', { type: 'button', 'aria-label': 'Lepas ' + x.judul, onClick: () => set((y) => { y.menunggu = y.menunggu.filter((z) => z !== x.id); }) }, ikon('tutup', 15))))),
      pilihan.length > 0 && h('button.tambah-sel', { type: 'button', data: { jangkar: 'e-kait', fokus: 'e-kait' }, onClick: (e) => K.menu(e.currentTarget, pilihan.map((x) => ({ label: x.judul, awal: h('i.kertas-mini', { style: { background: D.kertas(x.kertas).warna } }), aksi: () => set((y) => { y.menunggu.push(x.id); }) }))) }, ikon('kait', 16), 'Pilih task yang harus selesai dulu'));
  }

  /* Catatan bebas untuk tim. Link yang ditempel di dalamnya muncul sebagai daftar yang bisa diklik. */
  function bagianCatatan(t) {
    const daftar = h('ul.e-tautan', { 'aria-label': 'Link di catatan' });
    const isiDaftar = (v) => {
      const l = LK.tautan(v); daftar.hidden = !l.length;
      daftar.replaceChildren(...l.map((x) => h('li', null, h('a', { href: x.url, target: '_blank', rel: 'noopener noreferrer', title: 'Buka ' + x.url }, ikon('kait', 16), h('span', null, h('b', null, x.situs), x.jalur), ikon('luar', 15)))));
    };
    isiDaftar(t.catatan);
    return h('section', null, h('label.label', { for: 'e-catatan' }, 'Catatan', h('small', null, 'opsional')),
      h('textarea.isian', { id: 'e-catatan', rows: '4', value: t.catatan, placeholder: 'Penjelasan untuk tim yang mengerjakan, atau tempel link referensi', data: { fokus: 'catatan' }, onInput: (e) => { const v = e.target.value; tinggi(e.target); isiDaftar(v); set((x) => { x.catatan = v; }, 'catatan'); } }), daftar);
  }

  function menuTask(e) {
    const t = D.task(id);
    K.menu(e.currentTarget, [
      { label: 'Gandakan task', ikon: 'salin', aksi: () => {
        const b = JSON.parse(JSON.stringify(t)); b.id = LK.id(); b.judul = t.judul + ' (salinan)'; b.dibuat = Date.now(); b.beresPada = null; b.langkah.forEach((l) => { l.id = LK.id(); l.beres = false; }); b.progres = 0;
        if (D.selesai(b)) b.status = D.S.status[0].id;
        D.ubah((S) => D.tambahTask(S, b)); E.buka(b.id);
      } },
      { label: 'Hapus task', ikon: 'hapus', bahaya: true, aksi: () => { const x = id; E.tutup(); D.ubah((S) => D.hapusTask(S, x)); K.kabarUrung('Task dihapus.'); } }
    ], { kanan: true });
  }
})();
