/* LangkahKecil: komponen bersama (popover, menu, pemilih label, dialog, kabar, keterangan). */
(function () {
  'use strict';
  const LK = window.LK, D = LK.data, h = LK.h, ikon = LK.ikon, T = LK.tgl;
  const K = (LK.k = {});

  K.avatar = (l, kecil) => h('span.avatar' + (kecil ? '.kecil' : ''), { style: { background: l.warna, color: LK.warna.tinta(l.warna) }, title: l.nama }, LK.inisial(l.nama));
  K.bulir = (warna) => h('span.bulir', { style: { background: warna } });
  K.pilStatus = (s) => h('span.pil-status', { style: { '--s': s.warna } }, h('span', null, s.nama));
  /* Progres digambar sebagai langkah-langkah kecil, sesuai nama aplikasinya. */
  K.langkah = function (t) {
    const n = t.langkah.length, p = D.progres(t);
    if (!n && !p) return null;
    if (n && n <= 12 && !D.selesai(t)) return h('span.langkah', { role: 'img', 'aria-label': t.langkah.filter((l) => l.beres).length + ' dari ' + n + ' langkah' }, t.langkah.map((l) => h('i' + (l.beres ? '.ya' : ''))));
    return h('span.langkah.garis', { role: 'img', 'aria-label': 'Progres ' + p + '%' }, h('i.ya', { style: { flexGrow: p } }), p < 100 && h('i', { style: { flexGrow: 100 - p } }));
  };
  K.tekProgres = (t) => (t.langkah.length && !D.selesai(t) ? t.langkah.filter((l) => l.beres).length + '/' + t.langkah.length : D.progres(t) + '%');

  /* ---------- Slogan ----------
     Dipakai di laman login dan di kotak samping. Di samping, ketiganya bergantian tiap 10 detik. */
  K.SLOGAN = ['Mulai dari Langkah Kecil, Wujudkan Tujuan Besar', 'Platform Project Management & Mind Mapping untuk Perencanaan yang Lebih Terstruktur', 'Susun ide dengan Mind Map, kelola pekerjaan dengan Kanban, dan pantau timeline menggunakan Gantt Chart'];
  /* Tagline dipecah tepat sesudah koma, supaya “Langkah Kecil” dan “Tujuan Besar” tidak terpotong. */
  K.taglineDua = () => { const i = K.SLOGAN[0].indexOf(',') + 1; return [h('span', null, K.SLOGAN[0].slice(0, i)), ' ', h('span', null, K.SLOGAN[0].slice(i).trim())]; };
  let slogan = null;
  /* Satu elemen yang sama dipakai terus, supaya gilirannya tidak kembali ke awal setiap samping digambar ulang. */
  K.kotakSlogan = function () {
    if (slogan) return slogan;
    let ke = 0, waktu = 0;
    const isi = K.SLOGAN.map((s, i) => h('p', null, i ? s : K.taglineDua()));
    const langkah = K.SLOGAN.map((s, i) => h('button', { type: 'button', 'aria-label': 'Kalimat ' + (i + 1) + ' dari ' + K.SLOGAN.length, onClick: () => { tampil(i); ulangi(); } }));
    const tampil = (i) => { ke = i; isi.forEach((p, n) => p.classList.toggle('tampil', n === i)); langkah.forEach((b, n) => b.setAttribute('aria-pressed', String(n === i))); };
    /* Berhenti sementara saat kursor ada di atasnya, supaya sempat dibaca sampai habis. */
    const ulangi = () => { clearInterval(waktu); waktu = setInterval(() => { if (slogan.isConnected && !slogan.matches(':hover')) tampil((ke + 1) % K.SLOGAN.length); }, 10000); };
    slogan = h('div.slogan', { role: 'group', 'aria-label': 'Tentang LangkahKecil' }, h('div.slogan-isi', null, isi), h('div.slogan-langkah', null, langkah));
    tampil(0); ulangi();
    return slogan;
  };

  /* ---------- Popover ---------- */
  let pp = null;
  K.tutupPopover = function (kembali) {
    if (!pp) return;
    const x = pp; pp = null;
    x.el.remove();
    document.removeEventListener('pointerdown', x.luar, true);
    window.removeEventListener('resize', x.tutup);
    if (kembali !== false) {
      const j = x.jangkar.isConnected ? x.jangkar : x.kunci && document.querySelector('[data-jangkar="' + CSS.escape(x.kunci) + '"]');
      if (j) j.focus({ preventScroll: true });
    }
    if (x.usai) x.usai();
  };
  K.popover = function (jangkar, isi, o) {
    o = o || {};
    const kunci = jangkar.dataset.jangkar, sama = pp && (pp.jangkar === jangkar || (kunci && pp.kunci === kunci));
    K.tutupPopover(false);
    if (sama && !o.paksa) return null;
    const el = h('div.popover', { role: o.peran || 'dialog', 'aria-label': o.judul || null, class: o.kelas, style: { width: o.lebar ? o.lebar + 'px' : null } }, isi);
    const kotak = jangkar.getBoundingClientRect();
    document.body.append(el);
    const taruh = () => {
      if (o.samping) { /* di sebelah kanan jangkarnya, untuk panel kiri yang diciutkan */
        el.style.maxHeight = innerHeight - 16 + 'px'; el.style.left = kotak.right + 14 + 'px'; el.style.top = LK.jepit(kotak.top, 8, Math.max(8, innerHeight - el.offsetHeight - 8)) + 'px'; return;
      }
      const lebar = el.offsetWidth, tepi = 8, ruangBawah = innerHeight - kotak.bottom - 14, ruangAtas = kotak.top - 14;
      el.style.maxHeight = '';
      const tinggi = el.scrollHeight + 2, atas = tinggi > ruangBawah && ruangAtas > ruangBawah;
      el.style.maxHeight = Math.max(160, atas ? ruangAtas : ruangBawah) + 'px';
      el.style.left = LK.jepit(o.kanan ? kotak.right - lebar : kotak.left, tepi, Math.max(tepi, innerWidth - lebar - tepi)) + 'px';
      if (atas) { el.style.bottom = innerHeight - kotak.top + 6 + 'px'; el.style.top = 'auto'; }
      else { el.style.top = kotak.bottom + 6 + 'px'; el.style.bottom = 'auto'; }
    };
    taruh();
    const luar = (e) => {
      if (el.contains(e.target)) return;
      const j = e.target.closest && e.target.closest('[data-jangkar]');
      if (jangkar.contains(e.target) || (j && kunci && j.dataset.jangkar === kunci)) return; /* tombolnya sendiri yang menutup */
      K.tutupPopover(false);
    };
    const tutup = () => K.tutupPopover(false);
    pp = { el, jangkar, kunci, luar, tutup, usai: o.usai };
    document.addEventListener('pointerdown', luar, true);
    window.addEventListener('resize', tutup);
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); K.tutupPopover(); }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const b = [...el.querySelectorAll('button:not(:disabled)')], i = b.indexOf(document.activeElement);
        if (i >= 0) { e.preventDefault(); b[(i + (e.key === 'ArrowDown' ? 1 : -1) + b.length) % b.length].focus(); }
      }
    });
    const f = el.querySelector('[autofocus], input, button');
    if (f) f.focus({ preventScroll: true });
    return { el, taruh, tutup: () => K.tutupPopover() };
  };
  K.adaPopover = () => !!pp;

  /* Menu sederhana: [{label, ikon, aksi, bahaya, pilih, mati} | '-'] */
  K.menu = function (jangkar, daftar, o) {
    return K.popover(jangkar, h('div.menu', { role: 'menu' }, daftar.filter(Boolean).map((m) => (m === '-' ? h('hr') : h('button.menu-isi' + (m.bahaya ? '.bahaya' : ''), {
      type: 'button', role: m.pilih === undefined ? 'menuitem' : 'menuitemradio', 'aria-checked': m.pilih === undefined ? null : String(!!m.pilih), disabled: m.mati,
      onClick: () => { K.tutupPopover(); m.aksi(); }
    }, m.awal || (m.ikon && ikon(m.ikon, 17)), h('span', null, m.label), m.pilih && ikon('cek', 16))))), Object.assign({ peran: 'presentation' }, o));
  };

  /* ---------- Pemilih label bertingkat ----------
     Dipakai di isian task dan di saringan. */
  K.pilihLabel = function (jangkar, o) {
    const k = D.kelompok(o.kelompok), pilih = new Set(o.terpilih);
    let kata = '', aktif = -1, tampil = [];
    const daftar = h('div.pilih-daftar', { role: 'listbox', id: 'pilih-daftar', 'aria-label': k.nama, 'aria-multiselectable': String(!!o.banyak) });
    const cari = h('input.isian', {
      type: 'text', autofocus: true, placeholder: o.buat ? 'Cari atau buat ' + k.nama : 'Cari ' + k.nama, role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'pilih-daftar', 'aria-label': 'Cari ' + k.nama, autocomplete: 'off',
      onInput: () => { kata = cari.value.trim(); aktif = kata ? 0 : -1; gambar(); },
      onKeydown: (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); aktif = LK.jepit(aktif + (e.key === 'ArrowDown' ? 1 : -1), 0, tampil.length - 1); sorot(); }
        else if (e.key === 'Enter') { e.preventDefault(); if (tampil[aktif]) tampil[aktif].aksi(); }
      }
    });
    const pasang = (id) => {
      if (o.banyak) { if (pilih.has(id)) pilih.delete(id); else pilih.add(id); }
      else { const ada = pilih.has(id); pilih.clear(); if (!ada) pilih.add(id); }
      o.ubah([...pilih]);
      if (!o.banyak) { K.tutupPopover(); return; }
      gambar();
    };
    const buat = () => {
      const nama = kata, l = D.ubah((S) => D.tambahLabel(S, k.id, nama, null));
      kata = cari.value = ''; pasang(l.id);
      if (o.banyak) cari.focus();
    };
    function gambar() {
      const cocok = kata.toLowerCase(), pohon = D.pohon(k.id);
      tampil = [];
      const baris = [];
      if (o.kosong && !kata) baris.push(opsi('-', null, o.kosong, 0));
      pohon.forEach((x) => {
        if (cocok && !x.jalur.join(' ').toLowerCase().includes(cocok)) return;
        baris.push(opsi(x.l.id, x, x.l.nama, cocok ? 0 : x.dalam));
      });
      const sama = pohon.some((x) => x.l.nama.toLowerCase() === cocok);
      if (o.buat && kata && !sama) {
        const b = h('button.pilih-isi.buat', { type: 'button', tabindex: '-1', onClick: buat }, ikon('tambah', 16), h('span', null, 'Buat “' + kata + '”'));
        tampil.push({ el: b, aksi: buat }); baris.push(b);
      }
      if (!baris.length) baris.push(h('p.pilih-kosong', null, kata ? 'Tidak ada yang cocok.' : o.buat ? 'Belum ada ' + k.nama + '. Ketik nama untuk membuatnya.' : 'Belum ada ' + k.nama + '. Tambahkan di Pengaturan.'));
      daftar.replaceChildren(...baris);
      sorot();
    }
    function opsi(id, x, nama, dalam) {
      const ada = pilih.has(id), aksi = () => pasang(id), n = o.hitung ? o.hitung(id) : null;
      const b = h('button.pilih-isi', { type: 'button', role: 'option', 'aria-selected': String(ada), tabindex: '-1', style: { '--dalam': dalam }, onClick: aksi },
        h('span.kotak-cek' + (o.banyak ? '' : '.bulat'), null, ada && ikon('cek', 13)),
        x ? (k.id === 'pic' ? K.avatar(x.l, true) : K.bulir(x.l.warna)) : null,
        h('span.pilih-nama', null, nama, kata && x && x.dalam > 0 && h('small', null, x.jalur.slice(0, -1).join(' › '))),
        n !== null && h('span.hitung', null, String(n)));
      tampil.push({ el: b, aksi });
      return b;
    }
    function sorot() { tampil.forEach((t, i) => t.el.classList.toggle('aktif', i === aktif)); if (tampil[aktif]) tampil[aktif].el.scrollIntoView({ block: 'nearest' }); }
    gambar();
    return K.popover(jangkar, [cari, daftar, o.kaki], { judul: k.nama, lebar: 288, kelas: 'pilih', kanan: o.kanan, usai: o.usai });
  };

  /* Daftar centang biasa (status, warna, waktu). */
  K.centang = (daftar, terpilih, ubah) => {
    const pilih = new Set(terpilih);
    return h('div.pilih-daftar', null, daftar.map((x) => {
      const kotak = h('span.kotak-cek'), b = h('button.pilih-isi', { type: 'button', role: 'checkbox', onClick: () => { if (pilih.has(x.id)) pilih.delete(x.id); else pilih.add(x.id); isi(); ubah([...pilih]); } }, kotak, x.awal, h('span.pilih-nama', null, x.nama), x.n != null && h('span.hitung', null, String(x.n)));
      const isi = () => { const a = pilih.has(x.id); b.setAttribute('aria-checked', String(a)); kotak.replaceChildren(...(a ? [ikon('cek', 13)] : [])); };
      isi();
      return b;
    }));
  };

  /* ---------- Pilihan warna ---------- */
  K.palet = (daftar, terpilih, pilih, o) => h('div.palet' + (o && o.kertas ? '.kertas' : ''), { role: 'radiogroup', 'aria-label': (o && o.judul) || 'Warna' }, daftar.map((w) => h('button.warna', {
    type: 'button', role: 'radio', 'aria-checked': String(w.id === terpilih), 'aria-label': w.nama, title: w.nama, data: { fokus: 'warna-' + w.id },
    style: { '--k': w.warna, '--k2': LK.warna.tua(w.warna), color: LK.warna.tinta(w.warna) }, onClick: () => pilih(w.id)
  }, w.id === terpilih && ikon('cek', 16))));
  K.paletLabel = () => D.WARNA_LABEL.map((w, i) => ({ id: w, warna: w, nama: ['Biru', 'Toska', 'Ungu', 'Merah muda', 'Jingga', 'Hijau', 'Biru laut', 'Magenta', 'Kuning tua', 'Merah', 'Zaitun', 'Abu-abu'][i] }));

  /* ---------- Kabar singkat ---------- */
  let waktuKabar = 0, bisaUrung = false;
  K.kabar = function (teks, o) {
    o = o || {};
    const el = document.getElementById('kabar');
    clearTimeout(waktuKabar);
    el.replaceChildren(h('span', null, teks), ...(o.aksi ? [h('button', { type: 'button', onClick: () => { el.hidden = true; o.aksi(); } }, o.label)] : []));
    el.hidden = false; bisaUrung = false;
    waktuKabar = setTimeout(() => { el.hidden = true; }, o.lama || (o.aksi ? 7000 : 3500));
  };
  /* Tombol Urungkan hanya berlaku untuk perubahan terakhir, jadi hilang begitu ada perubahan lain. */
  K.kabarUrung = (teks) => { K.kabar(teks, { label: 'Urungkan', aksi: () => D.urung() }); bisaUrung = true; };
  D.dengar((o) => { if (bisaUrung && o.asal !== 'tim') { bisaUrung = false; document.getElementById('kabar').hidden = true; } });

  /* Untuk akun yang hanya boleh melihat: isian tetap terbaca, tetapi tidak bisa diubah. */
  K.kunci = (el, kecuali) => el.querySelectorAll('input, select, textarea, button').forEach((x) => { if (x.matches(kecuali)) return; if (x.matches('textarea, input:not([type=checkbox]):not([type=range]):not([type=date])')) x.readOnly = true; else x.disabled = true; });

  /* ---------- Dialog ---------- */
  K.dialog = function (judul, isi, tombol, o) {
    const d = h('dialog.dialog' + (o && o.lebar ? '.lebar' : ''), { 'aria-labelledby': 'dialog-judul' });
    const tutup = () => { d.close(); };
    d.addEventListener('close', () => { d.remove(); if (o && o.usai) o.usai(); });
    d.addEventListener('pointerdown', (e) => { if (e.target === d) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) tutup(); } });
    d.append(h('form', { method: 'dialog', novalidate: true, onSubmit: (e) => { e.preventDefault(); const u = tombol.find((t) => t.utama); if (u && u.aksi() !== false) tutup(); } },
      h('header', null, h('h2', { id: 'dialog-judul' }, judul), h('button.tombol-ikon', { type: 'button', 'aria-label': 'Tutup', onClick: tutup }, ikon('tutup'))),
      h('div.dialog-isi', null, isi),
      h('footer', null, tombol.map((t) => h('button.tombol' + (t.utama ? (t.bahaya ? '.bahaya' : '.utama') : ''), { type: t.utama ? 'submit' : 'button', class: t.kelas, onClick: t.utama ? null : () => { if (!t.aksi || t.aksi() !== false) tutup(); } }, t.ikon && ikon(t.ikon, 17), t.label)))));
    document.body.append(d);
    d.showModal();
    const f = d.querySelector('[data-awal]'); if (f) { f.focus(); if (f.select) f.select(); }
    return { el: d, tutup };
  };
  K.yakin = (judul, teks, label, aksi, isi) => K.dialog(judul, [h('p', null, teks), isi], [{ label: 'Batal' }, { label, utama: true, bahaya: true, aksi }]);

  K.dialogProyek = function (id, usai) {
    const p = id ? D.proyek(id) : null;
    let warna = p ? p.warna : D.WARNA_LABEL.find((w) => !D.S.proyek.some((x) => x.warna === w)) || D.WARNA_LABEL[D.S.proyek.length % D.WARNA_LABEL.length];
    const nama = h('input.isian', { id: 'p-nama', value: p ? p.nama : '', maxlength: '120', placeholder: 'Contoh: Kampanye akhir tahun', data: { awal: '1' }, 'aria-describedby': 'p-salah' });
    const ket = h('textarea.isian', { id: 'p-ket', rows: '2', value: p ? p.ket : '' });
    const target = h('input.isian', { id: 'p-target', type: 'date', value: (p && p.target) || '' });
    const salah = h('p.salah', { id: 'p-salah', hidden: true }, 'Isi nama project dulu.');
    const wadah = h('div');
    const gambar = () => wadah.replaceChildren(K.palet(K.paletLabel(), warna, (w) => { warna = w; gambar(); }, { judul: 'Warna project' }));
    gambar();
    K.dialog(p ? 'Ubah project' : 'Project baru', [
      h('div.bidang', null, h('label', { for: 'p-nama' }, 'Nama project'), nama, salah),
      h('div.bidang', null, h('span.label', null, 'Warna'), wadah),
      h('div.bidang', null, h('label', { for: 'p-ket' }, 'Keterangan ', h('small', null, 'opsional')), ket),
      h('div.bidang', null, h('label', { for: 'p-target' }, 'Target selesai ', h('small', null, 'opsional')), target)
    ], [{ label: 'Batal' }, {
      label: p ? 'Simpan' : 'Buat project', utama: true, aksi: () => {
        const n = nama.value.trim();
        if (!n) { salah.hidden = false; nama.setAttribute('aria-invalid', 'true'); nama.focus(); return false; }
        const isi = { nama: n, warna, ket: ket.value.trim(), target: T.sah(target.value) ? target.value : null };
        const jadi = D.ubah((S) => {
          if (p) { Object.assign(S.proyek.find((x) => x.id === p.id), isi); return p.id; }
          const b = Object.assign({ id: LK.id(), arsip: false, dibuat: Date.now() }, isi); S.proyek.push(b); return b.id;
        });
        if (usai) usai(jadi);
      }
    }]);
  };
  K.hapusProyek = function (id) {
    const p = D.proyek(id), n = D.S.task.filter((t) => t.proyek === id).length;
    K.yakin('Hapus project?', '“' + p.nama + '”' + (n ? ' beserta ' + n + ' task di dalamnya' : '') + ' akan dihapus. Bila hanya ingin menyembunyikannya, arsipkan saja.', 'Hapus project', () => {
      if (D.ui.lokasi === id) D.ui.lokasi = 'semua';
      D.ubah((S) => { S.proyek = S.proyek.filter((x) => x.id !== id); S.task.filter((t) => t.proyek === id).forEach((t) => D.hapusTask(S, t.id)); });
      K.kabarUrung('Project dihapus.');
    });
  };

  /* ---------- Keterangan melayang ---------- */
  const tip = () => document.getElementById('keterangan');
  K.tampilTip = function (x, y, isi) {
    const el = tip(); el.replaceChildren(...[].concat(isi).filter(Boolean)); el.hidden = false;
    const w = el.offsetWidth, t = el.offsetHeight;
    el.style.left = LK.jepit(x + 14, 8, innerWidth - w - 8) + 'px';
    el.style.top = (y + 18 + t > innerHeight - 8 ? y - t - 12 : y + 18) + 'px';
  };
  K.tutupTip = () => { tip().hidden = true; };
  K.isiTip = function (t) {
    const r = D.rentang(t), telat = D.telat(t), pic = D.labelTask(t, 'pic');
    return [
      h('strong', null, t.judul),
      h('span', null, r ? T.rentang(r.a, r.b) + (t.tonggak ? ' · tonggak' : ' · ' + (r.b - r.a + 1) + ' hari') : 'Belum dijadwalkan'),
      h('span', null, D.status(t.status).nama + ' · ' + D.progres(t) + '%' + (t.langkah.length ? ' (' + t.langkah.filter((l) => l.beres).length + '/' + t.langkah.length + ' langkah)' : '')),
      pic.length > 0 && h('span', null, 'PIC: ' + pic.map((l) => l.l.nama).join(', ')),
      telat > 0 && h('span.tip-awas', null, 'Terlambat ' + telat + ' hari'),
      t.tertahan && h('span.tip-awas', null, 'Tertahan' + (t.alasan ? ': ' + t.alasan : '')),
      D.bentrok(t).length > 0 && h('span.tip-awas', null, 'Mulai sebelum selesai: ' + D.bentrok(t).map((x) => x.judul).join(', '))
    ];
  };

  /* Keterangan tanggal di sticky note. */
  /* Tanda kecil di sticky note dan Gantt; isi singkatnya terlihat saat kursor diarahkan. */
  K.tandaCatatan = (t) => h('span.tanda', { title: 'Catatan: ' + (t.catatan.length > 220 ? t.catatan.slice(0, 220).trimEnd() + '…' : t.catatan) }, ikon('catatan', 14));
  K.tanggal = function (t) {
    const r = D.rentang(t); if (!r) return null;
    const telat = D.telat(t), sisa = D.sisa(t), beres = D.selesai(t);
    const kelas = telat ? '.telat' : !beres && sisa <= 2 ? '.dekat' : '';
    const ket = telat ? 'Telat ' + telat + ' hr' : !beres && sisa === 0 ? 'Hari ini' : !beres && sisa === 1 ? 'Besok' : null;
    return h('span.tanggal' + kelas, { title: t.tonggak ? 'Tonggak ' + T.lengkap(r.b) : T.lengkap(r.a) + ' sampai ' + T.lengkap(r.b) }, ikon('kalender', 14), t.tonggak ? T.pendek(r.b) : T.rentang(r.a, r.b), ket && h('b', null, ket));
  };
})();
