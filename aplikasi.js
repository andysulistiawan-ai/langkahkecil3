/* LangkahKecil: kerangka halaman, navigasi, dan pintasan papan ketik. */
(function () {
  'use strict';
  const LK = window.LK, D = LK.data, K = LK.k, T = LK.tgl, h = LK.h, ikon = LK.ikon, N = LK.tim;
  const A = (LK.app = {}), el = (id) => document.getElementById(id);

  /* Tiap project mengingat jenis chart, baris, dan filternya sendiri. */
  A.per = function () {
    const u = D.ui.per, l = D.ui.lokasi;
    const p = (u[l] = Object.assign({ view: 'kanban', baris: l === 'semua' ? 'proyek' : 'k:departemen', warnaDari: 'kertas' }, u[l]));
    p.saring = D.rapikanSaring(p.saring);
    p.baris = D.barisSah(p.baris, l, p.view);
    if (p.warnaDari.startsWith('k:') ? !D.kelompok(p.warnaDari.slice(2)) : !['kertas', 'status', 'proyek'].includes(p.warnaDari) || (p.warnaDari === 'proyek' && l !== 'semua')) p.warnaDari = 'kertas';
    return p;
  };
  A.aturPer = (isi) => { Object.assign(A.per(), isi); D.simpanUi(); A.gambar(); };
  A.ubahSaring = (fn) => { fn(A.per().saring); D.simpanUi(); A.gambar(); };
  A.hapusSaring = () => { A.per().saring = D.saringKosong(); el('cari').value = ''; D.simpanUi(); A.gambar(); };
  A.buka = (lokasi) => { if (lokasi !== D.ui.lokasi) el('kabar').hidden = true; D.ui.lokasi = lokasi; D.simpanUi(); document.body.classList.remove('sisi-buka'); LK.editor.tutup(); LK.gantt.urutUlang(); A.gambar(); };
  A.pengaturan = (bagian, kelompok) => { if (bagian) D.ui.bagian = bagian; if (kelompok) D.ui.kelompok = kelompok; A.buka('pengaturan'); };

  /* Semua penggambaran lewat jadwal supaya ketikan dan fokus tidak terputus. */
  let jadwal = 0, tunda = false;
  A.gambar = () => { clearTimeout(jadwal); jadwal = setTimeout(gambar, 0); };
  A.gambarSekarang = () => { clearTimeout(jadwal); gambar(); };
  LK.setelahSeret = () => { if (tunda) { tunda = false; A.gambar(); } };
  function denganFokus(fn) {
    const a = document.activeElement, kunci = a && a !== document.body && !a.closest('#panel') ? a.dataset.fokus : null, pilih = kunci && 'selectionStart' in a ? safe(() => [a.selectionStart, a.selectionEnd]) : null;
    fn();
    if (!kunci || (document.activeElement && document.activeElement !== document.body)) return;
    const b = document.querySelector('[data-fokus="' + CSS.escape(kunci) + '"]');
    if (b) { if (a.dataset.draf) b.value = a.value; /* ketikan yang belum disimpan */ b.focus({ preventScroll: true }); if (pilih && pilih[0] != null) safe(() => b.setSelectionRange(pilih[0], pilih[1])); }
  }
  const safe = (fn) => { try { return fn(); } catch (e) { return null; } };

  function gambar() {
    if (LK.sedangSeret) { tunda = true; return; }
    if (!D.S || document.body.classList.contains('luar')) return;
    const l = D.ui.lokasi;
    if (l !== 'semua' && l !== 'pengaturan' && !D.diMindmap() && !D.diPapan() && (!D.proyek(l) || D.proyek(l).arsip)) {
      const n = l.startsWith('n:') && D.note(l.slice(2)); /* alamat dari versi sebelum ada papan: buka papannya */
      D.ui.lokasi = n ? 'n:' + n.papan : 'semua'; if (l.startsWith('n:') && !n && !el('note').hidden) K.kabar('Papan catatan ini baru saja dihapus.');
    }
    denganFokus(() => { sisi(); utama(); });
  }

  /* Panel kiri bisa diciutkan jadi ikon saja di laptop; pilihannya diingat di perangkat ini. Di HP panelnya tetap laci. */
  const laci = window.matchMedia('(max-width: 940px)');
  A.ciutkan = function (ya) {
    K.tutupPopover(false); D.ui.sisiCiut = ya; D.simpanUi(); A.gambar();
  };
  function sisiCiut() {
    const l = D.ui.lokasi, buka = (id) => () => A.buka(id);
    const tombol = (nama, ik, aktif, o) => h('button.sisi-ikon', Object.assign({ type: 'button', 'aria-label': nama, 'aria-current': aktif ? 'page' : null }, o), ikon(ik, 20));
    const menu = (nama, ik, aktif, daftar, baru) => tombol(nama, ik, aktif, { 'aria-haspopup': 'menu', data: { jangkar: 'sisi-' + ik, fokus: 'sisi-' + ik }, onClick: (e) => K.menu(e.currentTarget, daftar.concat(D.boleh() ? [daftar.length ? '-' : null, baru] : daftar.length ? [] : [{ label: 'Belum ada isinya', mati: true, aksi() {} }]), { samping: true }) });
    el('sisi').replaceChildren(
      h('div.sisi-kepala', null, h('a.merek', { href: '#', 'aria-label': 'LangkahKecil, buka semua project', onClick: (e) => { e.preventDefault(); A.buka('semua'); } }, logo()[0])),
      h('nav', { 'aria-label': 'Project, mind map, dan notes' },
        tombol('Tampilkan panel', 'panel', false, { 'aria-expanded': 'false', data: { fokus: 'sisi-lipat' }, onClick: () => A.ciutkan(false) }), h('hr'),
        menu('Project', 'kanban', l === 'semua' || !!D.proyek(l), [{ label: 'Semua project', ikon: 'lapis', pilih: l === 'semua', aksi: buka('semua') }].concat(D.proyekAktif().map((p) => ({ label: p.nama, awal: h('i.kertas-mini', { style: { background: p.warna } }), pilih: l === p.id, aksi: buka(p.id) }))), { label: 'Project baru', ikon: 'tambah', aksi: () => K.dialogProyek(null, A.buka) }),
        menu('Mind Map', 'mindmap', !!D.diMindmap(), D.S.mindmap.map((m) => ({ label: m.nama, pilih: l === 'm:' + m.id, aksi: buka('m:' + m.id) })), { label: 'Mind map baru', ikon: 'tambah', aksi: LK.mindmap.baru }),
        menu('Notes', 'note', !!D.diPapan(), D.S.papan.map((p) => ({ label: p.nama, pilih: l === 'n:' + p.id, aksi: buka('n:' + p.id) })), { label: 'Papan catatan baru', ikon: 'tambah', aksi: LK.note.baru })),
      h('div.sisi-bawah', null,
        D.boleh() && h('div.sisi-urung', null, [['Urungkan', 'urung', D.bisaUrung(), D.urung], ['Ulangi', 'ulang', D.bisaUlang(), D.ulang]].map(([nama, ik, bisa, aksi]) => tombol(nama, ik, false, { disabled: !bisa, data: { fokus: 'sisi-' + ik }, onClick: () => aksi() }))),
        tombol('Pengaturan', 'gerigi', l === 'pengaturan', { data: { fokus: 'sisi-pengaturan' }, onClick: buka('pengaturan') }), D.adaTim() && N.sisi()));
  }
  function sisi() {
    const ciut = !!D.ui.sisiCiut && !laci.matches; document.body.classList.toggle('sisi-ciut', ciut); if (ciut) { sisiCiut(); return; }
    const l = D.ui.lokasi, aktif = D.proyekAktif();
    const baris = (id, nama, awal, n) => h('button.sisi-isi', { type: 'button', 'aria-current': l === id ? 'page' : null, data: { fokus: 'sisi-' + id }, onClick: () => A.buka(id) }, awal, h('span', null, nama), n != null && h('small', null, n));
    const buka = (t) => t.filter((x) => !D.selesai(x)).length;
    const bagian = (nama, ik, label, aksi, isi, kosong) => h('section.sisi-bagian', null, h('h2.sisi-judul', null, ikon(ik, 17), h('span', null, nama), D.boleh() && h('button.tombol-ikon.kecil', { type: 'button', 'aria-label': label, title: label, onClick: aksi }, ikon('tambah', 17))), isi.length ? isi : h('p.sisi-kosong', null, kosong));
    el('sisi').replaceChildren(
      h('div.sisi-kepala', null, h('a.merek', { href: '#', 'aria-label': 'LangkahKecil, buka semua project', onClick: (e) => { e.preventDefault(); A.buka('semua'); } }, logo()),
        h('button.tombol-ikon.sisi-lipat', { type: 'button', 'aria-label': 'Ciutkan panel', title: 'Ciutkan panel', 'aria-expanded': 'true', data: { fokus: 'sisi-lipat' }, onClick: () => A.ciutkan(true) }, ikon('panel', 20))),
      h('nav', { 'aria-label': 'Project, mind map, dan notes' },
        bagian('Project', 'kanban', 'Project baru', () => K.dialogProyek(null, A.buka), [baris('semua', 'Semua project', ikon('lapis', 15), buka(D.taskLokasi('semua')))].concat(aktif.map((p) => baris(p.id, p.nama, h('i.kertas-mini', { style: { background: p.warna } }), buka(D.S.task.filter((t) => t.proyek === p.id))))), ''),
        bagian('Mind Map', 'mindmap', 'Mind map baru', LK.mindmap.baru, D.S.mindmap.map((m) => baris('m:' + m.id, m.nama)), 'Belum ada mind map.'),
        bagian('Notes', 'note', 'Papan catatan baru', LK.note.baru, D.S.papan.map((p) => baris('n:' + p.id, p.nama, null, D.notePapan(p.id).length)), 'Belum ada papan catatan.')),
      h('div.sisi-bawah', null,
        D.boleh() && h('div.sisi-urung', null, [['Urungkan', 'urung', D.bisaUrung(), D.urung], ['Ulangi', 'ulang', D.bisaUlang(), D.ulang]].map(([nama, ik, bisa, aksi]) => h('button.sisi-isi', { type: 'button', disabled: !bisa, data: { fokus: 'sisi-' + ik }, onClick: () => aksi() }, ikon(ik, 18), h('span', null, nama)))),
        N.modeContoh ? h('div.info-contoh', null, h('p', null, 'Ini data contoh. Perubahannya hanya tersimpan di browser ini.'), h('a.tombol.kecil', { href: location.pathname }, 'Masuk ke ruang tim'))
          : D.S.contoh && h('div.info-contoh', null, h('p', null, 'Anda sedang melihat data contoh.'), h('button.tombol.kecil', { type: 'button', onClick: mulaiKosong }, 'Mulai dari kosong')),
        K.kotakSlogan(),
        baris('pengaturan', 'Pengaturan', ikon('gerigi', 18)), D.adaTim() && N.sisi()));
  }
  const logo = () => [h('img', { src: 'aset/logo-ikon.png', alt: '', width: '38', height: '34' }), h('img', { src: 'aset/logo-teks.png', alt: '', width: '138', height: '23' })];
  function mulaiKosong() { D.ui.per = {}; D.ui.lokasi = 'semua'; LK.editor.tutup(); D.ganti(D.kosong()); K.kabarUrung('Data contoh dihapus.'); }

  function utama() {
    const atur = D.ui.lokasi === 'pengaturan', m = D.diMindmap(), n = D.diPapan();
    if (!m) LK.mindmap.tutup(); if (!n) LK.note.tutup();
    el('bilah').hidden = el('ringkas').hidden = el('papan').hidden = atur || !!m || !!n; el('atur').hidden = !atur; el('mindmap').hidden = !m; el('note').hidden = !n;
    el('kepala').classList.toggle('ramping', !!m || !!n); el('kepala').classList.toggle('kepala-papan', !!n); if (!n) namai = null;
    if (m) { kepalaMindmap(m); LK.mindmap.gambar(); return; }
    if (n) { kepalaPapan(n); LK.note.gambar(); return; }
    kepala();
    if (atur) { const g = el('atur'), isi = g.querySelector('.atur-isi'), y = isi ? isi.scrollTop : 0, b = D.ui.bagian; g.replaceChildren(...LK.pengaturan.gambar()); if (g.dataset.bagian === b) g.querySelector('.atur-isi').scrollTop = y; g.dataset.bagian = b; const n = g.querySelector('.atur-nav'), k = n.querySelector('[aria-current]'); if (k) n.scrollLeft = k.offsetLeft - (n.clientWidth - k.offsetWidth) / 2; return; }
    const per = A.per(), semua = D.taskLokasi(D.ui.lokasi);
    el('saring').replaceChildren(...LK.saring.bilah(per, semua));
    el('tampilan').replaceChildren(...LK.saring.tampilan(per, D.ui.lokasi));
    if (document.activeElement !== el('cari')) el('cari').value = per.saring.cari;
    A.gambarPapan();
  }

  const tombolSisi = () => h('button.tombol-ikon.tombol-menu', { type: 'button', 'aria-label': 'Buka menu samping', onClick: () => document.body.classList.toggle('sisi-buka') }, ikon('menu'));
  const tombolUrung = (o) => {
    o = o || { bisaUrung: D.bisaUrung, bisaUlang: D.bisaUlang, urung: D.urung, ulang: D.ulang };
    return D.boleh() && h('div.pasangan', { onMousedown: (e) => e.preventDefault() /* kursor di catatan tidak hilang */ }, [['urung', 'Urungkan', 'Ctrl+Z', o.bisaUrung(), o.urung], ['ulang', 'Ulangi', 'Ctrl+Shift+Z', o.bisaUlang(), o.ulang]].map(([id, nama, pintas, bisa, aksi]) => h('button.tombol-ikon', { type: 'button', 'aria-label': nama, title: nama + ' (' + pintas + ')', disabled: !bisa, data: { fokus: id }, onClick: () => aksi() }, ikon(id))));
  };
  /* Nama papan diganti langsung di judulnya. Selama diketik, judulnya tidak digambar ulang. */
  let namai = null;
  A.ubahNamaPapan = () => { const p = D.diPapan(); if (!p || !D.boleh()) return; namai = p.id; A.gambarSekarang(); const i = el('nama-papan'); if (i) { i.focus(); i.select(); } };
  function isianNama(p) {
    const usai = (simpan) => {
      if (namai !== p.id) return; namai = null; const nama = i.value.replace(/\s+/g, ' ').trim(), kini = D.papan(p.id);
      if (simpan && nama && kini && nama !== kini.nama) D.ubah((S) => { S.papan.find((x) => x.id === p.id).nama = nama; }); A.gambar();
    };
    const i = h('input.isian.judul-isian', { id: 'nama-papan', value: p.nama, maxlength: '120', 'aria-label': 'Nama papan', autocomplete: 'off', enterkeyhint: 'done', onBlur: () => usai(true), onKeydown: (e) => { if (e.isComposing) return; if (e.key === 'Enter') { e.preventDefault(); usai(true); } if (e.key === 'Escape') { e.stopPropagation(); usai(false); } } });
    return i;
  }
  function kepalaPapan(p) {
    const n = D.notePapan(p.id).length, tema = (t) => h('i.tema-mini', { data: { tema: t } });
    document.title = p.nama + ' · LangkahKecil';
    if (namai !== p.id || !el('nama-papan')) el('judul').replaceChildren(tombolSisi(), h('div.judul-halaman', null, h('h1', null, ikon('note', 20),
      namai === p.id ? isianNama(p) : D.boleh() ? h('button.judul-ubah', { type: 'button', title: 'Ganti nama papan', data: { fokus: 'judul-papan' }, onClick: A.ubahNamaPapan }, p.nama) : h('span', null, p.nama),
      D.boleh() && h('button.tombol-ikon.kecil', { type: 'button', 'aria-label': 'Menu papan catatan', data: { jangkar: 'papan', fokus: 'papan' }, onClick: (e) => K.menu(e.currentTarget, [{ label: 'Ganti nama', ikon: 'pensil', aksi: A.ubahNamaPapan }, '-', { label: 'Hapus papan', ikon: 'hapus', bahaya: true, aksi: () => LK.note.hapusPapan(p.id) }]) }, ikon('titik', 17))),
      h('p', null, n + ' dari ' + D.MAKS_NOTE + ' catatan')));
    el('aksi').replaceChildren(...[tombolUrung(), D.boleh() && h('button.tombol.tombol-tema', { type: 'button', 'aria-label': 'Tema papan: ' + D.TEMA[p.tema], title: 'Tema papan', 'aria-haspopup': 'menu', data: { jangkar: 'tema', fokus: 'tema' }, onClick: (e) => K.menu(e.currentTarget, Object.keys(D.TEMA).map((t) => ({ label: D.TEMA[t], awal: tema(t), pilih: t === p.tema, aksi: () => D.ubah((S) => { S.papan.find((x) => x.id === p.id).tema = t; }) })), { kanan: true }) }, tema(p.tema), h('span', null, 'Tema'))].filter(Boolean));
    el('cari').parentNode.hidden = true;
  }

  function kepalaMindmap(m) {
    document.title = m.nama + ' · LangkahKecil';
    el('judul').replaceChildren(tombolSisi(), h('div.judul-halaman', null, h('h1', null, ikon('mindmap', 20), h('span', null, m.nama),
      D.boleh() && h('button.tombol-ikon.kecil', { type: 'button', 'aria-label': 'Menu mind map', data: { jangkar: 'mindmap', fokus: 'mindmap' }, onClick: (e) => K.menu(e.currentTarget, [{ label: 'Ganti nama', ikon: 'pensil', aksi: LK.mindmap.ubahNama }, '-', { label: 'Hapus mind map', ikon: 'hapus', bahaya: true, aksi: () => LK.mindmap.hapusPeta(m.id) }]) }, ikon('titik', 17)))));
    el('aksi').replaceChildren(...[tombolUrung(), h('button.tombol', { type: 'button', class: 'kedua tombol-unduh', 'aria-label': 'Simpan sebagai gambar atau PDF', data: { fokus: 'unduh' }, onClick: () => LK.ekspor.bukaMindmap(m.id) }, ikon('unduh', 17), h('span', null, 'Gambar / PDF'))].filter(Boolean));
    el('cari').parentNode.hidden = true;
  }

  function kepala() {
    const l = D.ui.lokasi, atur = l === 'pengaturan', p = D.proyek(l), per = atur ? null : A.per();
    const semua = atur ? [] : D.taskLokasi(l), sisa = p && p.target ? T.no(p.target) - T.hariIni() : null, maju = D.rataProgres(semua);
    document.title = (atur ? 'Pengaturan' : p ? p.nama : 'Semua project') + ' · LangkahKecil';
    el('judul').replaceChildren(
      tombolSisi(),
      h('div.judul-halaman', null, h('h1', null, p && h('i.kertas-mini', { style: { background: p.warna } }), h('span', null, atur ? 'Pengaturan' : p ? p.nama : 'Semua project'),
        p && D.boleh() && h('button.tombol-ikon.kecil', { type: 'button', 'aria-label': 'Menu project', data: { jangkar: 'proyek', fokus: 'proyek' }, onClick: (e) => K.menu(e.currentTarget, [{ label: 'Ubah project', ikon: 'pensil', aksi: () => K.dialogProyek(p.id) }, { label: 'Arsipkan', ikon: 'simpan', aksi: () => { D.ui.lokasi = 'semua'; D.ubah((S) => { S.proyek.find((x) => x.id === p.id).arsip = true; }); K.kabarUrung('Project diarsipkan.'); } }, '-', { label: 'Hapus project', ikon: 'hapus', bahaya: true, aksi: () => K.hapusProyek(p.id) }]) }, ikon('titik', 17))),
        !atur && semua.length > 0 && h('p', null, h('span.maju', { role: 'img', 'aria-label': 'Progres ' + maju + '%' }, h('i', { style: { width: maju + '%' } })), h('span', null, maju + '% selesai'),
          sisa !== null && h('span' + (sisa < 0 && maju < 100 ? '.awas' : ''), null, 'Target ' + T.pendek(T.no(p.target)) + (maju < 100 ? (sisa < 0 ? ', lewat ' + -sisa + ' hari' : sisa === 0 ? ', hari ini' : ', ' + sisa + ' hari lagi') : ''))))
    );
    el('aksi').replaceChildren(...[
        tombolUrung(),
        !atur && h('div.ruas', { role: 'group', 'aria-label': 'Jenis chart' }, [['kanban', 'Kanban'], ['gantt', 'Gantt']].map(([id, nama]) => h('button', { type: 'button', 'aria-pressed': String(per.view === id), data: { fokus: 'view-' + id }, onClick: () => { LK.gantt.urutUlang(); A.aturPer({ view: id }); } }, ikon(id, 17), nama))),
        !atur && h('button.tombol', { type: 'button', class: 'kedua tombol-unduh', 'aria-label': 'Simpan sebagai gambar atau PDF', disabled: !semua.length, data: { fokus: 'unduh' }, onClick: () => LK.ekspor.buka() }, ikon('unduh', 17), h('span', null, 'Gambar / PDF')),
        !atur && D.boleh() && h('button.tombol.utama', { type: 'button', title: 'Task baru (N)', data: { fokus: 'task-baru' }, onClick: () => LK.editor.baru(l === 'semua' ? {} : { proyek: l }) }, ikon('tambah', 17), h('span', null, 'Task baru'))].filter(Boolean));
    el('cari').parentNode.hidden = atur;
  }

  A.lingkup = function () {
    const per = A.per(), semua = D.taskLokasi(D.ui.lokasi);
    return { lokasi: D.ui.lokasi, view: per.view, baris: per.baris, warnaDari: per.warnaDari, saring: per.saring, semua, daftar: semua.filter((t) => D.cocok(t, per.saring)) };
  };
  A.legenda = function (o) {
    const peta = new Map();
    o.daftar.forEach((t) => { const w = D.warnaTask(t, o.warnaDari); if (!peta.has(w.kunci)) peta.set(w.kunci, w); });
    const urut = o.warnaDari === 'kertas' ? D.S.kertas.map((k) => k.id) : o.warnaDari === 'status' ? D.S.status.map((s) => s.id) : o.warnaDari === 'proyek' ? D.S.proyek.map((p) => p.id) : D.kelompok(o.warnaDari.slice(2)).label.map((l) => l.id).concat('-');
    return urut.filter((k) => peta.has(k)).map((k) => peta.get(k));
  };

  A.gambarPapan = function () {
    const o = A.lingkup(), wadah = el('papan'), lama = wadah.querySelector('.papan.kanban'), gulir = lama && [lama.scrollLeft, lama.scrollTop, lama.dataset.kunci];
    ringkas(o);
    let isi;
    if (!D.proyekAktif().length) isi = kosong('Belum ada project', D.boleh() ? 'Buat project pertama, lalu tempelkan task sebagai sticky note.' : 'Project yang dibuat tim akan muncul di sini.', D.boleh() && 'Buat project', () => K.dialogProyek(null, A.buka));
    else if (o.semua.length && !o.daftar.length) isi = kosong('Tidak ada task yang cocok', 'Coba longgarkan filter atau kata pencariannya.', 'Hapus semua filter', A.hapusSaring);
    else if (!o.semua.length && o.view === 'gantt') isi = kosong('Belum ada task', 'Task yang punya tanggal mulai dan berakhir tampil sebagai batang di sini.', D.boleh() && 'Tambah task', () => LK.editor.baru(o.lokasi === 'semua' ? {} : { proyek: o.lokasi }));
    else isi = LK[o.view].gambar(Object.assign({ lebar: wadah.clientWidth }, o));
    const pasang = () => {
      wadah.replaceChildren(isi);
      if (isi.classList.contains('gantt')) LK.gantt.pasang(isi, [o.lokasi, D.ui.skala].join('|'));
      else if (isi.classList.contains('kanban')) { isi.dataset.kunci = o.lokasi; if (gulir && gulir[2] === o.lokasi) { isi.scrollLeft = gulir[0]; isi.scrollTop = gulir[1]; } }
    };
    denganFokus(pasang);
    A.tandaiAktif();
  };
  const kosong = (judul, teks, label, aksi) => h('div.kosong-besar', null, h('div.tumpukan', { 'aria-hidden': 'true' }, h('i'), h('i'), h('i')), h('h2', null, judul), h('p', null, teks), label && h('button.tombol.utama', { type: 'button', onClick: aksi }, label));
  A.tandaiAktif = () => { const a = LK.editor.idAktif(); document.querySelectorAll('#papan [data-id]').forEach((n) => n.classList.toggle('terpilih', n.dataset.id === a)); };

  function ringkas(o) {
    const f = o.saring, n = o.daftar.length, isi = [h('strong', null, (n === o.semua.length ? n : n + ' dari ' + o.semua.length) + ' task')];
    const cip = (jumlah, teks, aktif, aksi, kelas) => (jumlah || aktif) && h('button.cip' + (kelas || ''), { type: 'button', 'aria-pressed': String(aktif), data: { fokus: 'cip-' + teks }, onClick: aksi }, jumlah + ' ' + teks);
    const balik = (d, x) => (d.includes(x) ? d.filter((y) => y !== x) : d.concat(x));
    isi.push(cip(o.daftar.filter((t) => D.telat(t)).length, 'terlambat', f.waktu.includes('telat'), () => A.ubahSaring((x) => { x.waktu = balik(x.waktu, 'telat'); }), '.awas'),
      cip(o.daftar.filter((t) => t.tertahan).length, 'tertahan', f.tertahan, () => A.ubahSaring((x) => { x.tertahan = !x.tertahan; }), '.awas'),
      cip(o.daftar.filter((t) => !D.rentang(t)).length, 'belum dijadwalkan', f.waktu.includes('tanpa'), () => A.ubahSaring((x) => { x.waktu = balik(x.waktu, 'tanpa'); })));
    const legenda = n ? h('ul.legenda', { 'aria-label': 'Arti warna' }, A.legenda(o).map((w) => h('li', null, h('i.kertas-mini', { style: { background: w.warna } }), w.nama))) : null;
    const skala = o.view === 'gantt' && n > 0 && h('div.gantt-alat', null, h('button.tombol.kecil', { type: 'button', data: { fokus: 'hari-ini' }, onClick: () => LK.gantt.keHariIni() }, 'Hari ini'), h('div.ruas.kecil', { role: 'group', 'aria-label': 'Skala waktu' }, LK.gantt.SKALA.map((s) => h('button', { type: 'button', 'aria-pressed': String(D.ui.skala === s.id), data: { fokus: 'skala-' + s.id }, onClick: () => { D.ui.skala = s.id; D.simpanUi(); A.gambarPapan(); } }, s.nama))));
    el('ringkas').replaceChildren(...[...isi, legenda, skala].filter(Boolean));
  }

  D.dengar((o) => { if (o.diam && D.ui.lokasi === 'pengaturan') denganFokus(sisi); else A.gambar(); });

  /* ---------- Pintasan ---------- */
  document.addEventListener('keydown', (e) => {
    const t = e.target, ketik = t.closest && t.closest('input:not([type=checkbox]):not([type=range]), textarea, select, [contenteditable=true]'), dialog = document.querySelector('dialog[open]');
    if (dialog || document.body.classList.contains('luar')) return;
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key.toLowerCase() === 'z' || e.key.toLowerCase() === 'y')) {
      if (ketik || !D.boleh()) return;
      e.preventDefault();
      const ulang = e.shiftKey || e.key.toLowerCase() === 'y';
      if (LK.note.terbuka()) { if (ulang) LK.note.ulang(); else LK.note.urung(); return; } /* hanya mengurungkan catatan yang sedang dibuka */
      if (!(ulang ? D.ulang() : D.urung())) K.kabar(ulang ? 'Tidak ada yang bisa diulangi.' : 'Tidak ada yang bisa diurungkan.');
      return;
    }
    if (e.key === 'Escape') { if (K.adaPopover()) K.tutupPopover(); else if (LK.note.terbuka()) LK.note.tutup(); else if (document.body.classList.contains('sisi-buka')) document.body.classList.remove('sisi-buka'); else if (LK.editor.terbuka()) LK.editor.tutup(); else if (t.id === 'cari') t.blur(); return; }
    if (ketik || e.ctrlKey || e.metaKey || e.altKey || D.ui.lokasi === 'pengaturan' || D.diMindmap() || D.diPapan() || K.adaPopover()) return;
    if (e.key === 'n' || e.key === 'N') { e.preventDefault(); LK.editor.baru(D.ui.lokasi === 'semua' ? {} : { proyek: D.ui.lokasi }); }
    else if (e.key === '/') { e.preventDefault(); el('cari').focus(); }
    else if (e.key === '1' || e.key === '2') { LK.gantt.urutUlang(); A.aturPer({ view: e.key === '1' ? 'kanban' : 'gantt' }); }
  });

  /* ---------- Mulai ---------- */
  if (!N.aktif) D.muat();
  let ketikCari = 0;
  el('cari').addEventListener('input', (e) => { clearTimeout(ketikCari); ketikCari = setTimeout(() => A.ubahSaring((f) => { f.cari = e.target.value; }), 140); });
  el('tirai').addEventListener('click', () => document.body.classList.remove('sisi-buka'));
  let lebar = innerWidth, ubahUkuran = 0;
  window.addEventListener('resize', () => { clearTimeout(ubahUkuran); ubahUkuran = setTimeout(() => { if (D.S && innerWidth !== lebar) { lebar = innerWidth; A.gambar(); } }, 150); });
  /* Ganti hari saat halaman dibiarkan terbuka: hitung ulang keterlambatan. */
  let hari = T.hariIni();
  setInterval(() => { if (D.S && T.hariIni() !== hari) { hari = T.hariIni(); A.gambar(); } }, 60000);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (D.S && D.ui.lokasi !== 'pengaturan' && !D.diMindmap() && !D.diPapan() && A.per().view === 'gantt') A.gambar(); });
  if (N.aktif) { N.mulai(); return; }
  gambar();
  if (D.gagalSimpan) K.kabar('Browser ini memblokir penyimpanan, jadi perubahan tidak akan tersimpan.', { lama: 9000 });
})();
