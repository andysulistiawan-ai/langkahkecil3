/* LangkahKecil: Mind Map.
   Kepala utama hitam di kiri, cabangnya tersusun otomatis ke kanan. Tiap kotak punya tombol + di ujungnya.
   Pilih kotak dulu, baru muncul bilah berisi warna, link, dan hapus (di HP bilahnya ada di bawah layar).
   Susunan M.susun dipakai layar dan juga hasil unduhan (ekspor.js). */
(function () {
  'use strict';
  const LK = window.LK, D = LK.data, K = LK.k, h = LK.h, ikon = LK.ikon, W = LK.warna;
  const M = (LK.mindmap = {});
  M.WARNA = [['#fdefd8', 'Krem'], ['#f3ae3d', 'Oranye'], ['#ffe066', 'Kuning'], ['#ffa197', 'Koral'], ['#ffabd2', 'Pink'], ['#d0b8ff', 'Ungu'], ['#9acdff', 'Biru'], ['#86e0d2', 'Toska'], ['#b9e492', 'Hijau'], ['#ffffff', 'Putih']];
  M.KEPALA = '#2c2e33';
  M.garisKotak = (w) => W.campur(w, '#4a3b1e', 0.3);
  const DATAR = 88, TEGAK = 20, KECIL = 0.25, BESAR = 2, KOSONG = 'Ide baru';
  const hp = () => matchMedia('(max-width: 720px)').matches;

  /* ---------- Susunan ----------
     ukur(id) -> {w, h}. Tiap cabang mendapat jalur mendatar sendiri, jadi kotak tidak pernah bertumpuk. */
  M.susun = function (id, ukur) {
    const letak = new Map(), garis = [];
    const hitung = (i, dalam) => { const u = ukur(i), c = D.cabang(i).map((x) => hitung(x.id, dalam + 1)), ct = c.reduce((n, x) => n + x.t, 0) + Math.max(0, c.length - 1) * TEGAK; return { i, dalam, w: u.w, h: u.h, c, ct, t: Math.max(u.h, ct) }; };
    let lebar = 0;
    const taruh = (n, x, atas) => {
      let y = atas + (n.t - n.ct) / 2; const anak = n.c.map((c) => { const p = taruh(c, x + n.w + DATAR, y); y += c.t + TEGAK; return p; });
      const tengah = anak.length ? LK.jepit((anak[0].cy + anak[anak.length - 1].cy) / 2, atas + n.h / 2, atas + n.t - n.h / 2) : atas + n.t / 2;
      const p = { x, y: tengah - n.h / 2, w: n.w, h: n.h, cy: tengah, dalam: n.dalam }; letak.set(n.i, p); lebar = Math.max(lebar, x + n.w);
      anak.forEach((a, k) => { const x1 = x + n.w, g = (a.x - x1) * 0.55; garis.push({ ke: n.c[k].i, d: 'M' + x1 + ' ' + tengah + 'C' + (x1 + g) + ' ' + tengah + ' ' + (a.x - g) + ' ' + a.cy + ' ' + a.x + ' ' + a.cy }); });
      return p;
    };
    const akar = hitung(id, 0); taruh(akar, 0, 0);
    return { w: lebar, h: akar.t, letak, garis };
  };

  /* ---------- Keadaan layar ---------- */
  let kini = null, pilih = null, ketik = null, peta = null, sus = null, el = null;
  let pandang = { x: 0, y: 0, s: 1 };
  const simpul = new Map(), pandangan = new Map();
  M.terpilih = () => pilih;
  const teksKotak = (id) => (id === kini ? D.mindmap(id).nama : D.ide(id).teks);

  /* Menggambar ulang tanpa membuang elemen yang sudah ada, supaya ketikan dan fokus tidak putus saat orang lain mengubah peta yang sama.
     o.jangkar: kotak yang tetap diam di layar saat susunannya bergeser. */
  M.gambar = function (o) {
    const wadah = document.getElementById('mindmap'), m = D.diMindmap(); if (!m) return;
    const baru = kini !== m.id || !el || !el.akar.isConnected;
    if (baru) { M.tutup(); kini = m.id; bangun(wadah, m); }
    el.akar.setAttribute('aria-label', 'Mind map ' + m.nama); el.akar.classList.toggle('hanya-lihat', !D.boleh());
    const jangkar = (o && o.jangkar) || pilih || kini, lama = sus && sus.letak.get(jangkar);

    const urut = [kini], telusur = (i) => D.cabang(i).forEach((x) => { urut.push(x.id); telusur(x.id); }); telusur(kini);
    const ada = new Set(urut);
    if (ketik && !ada.has(ketik.id)) { selesaiKetik(false); K.kabar('Kotak ini baru saja dihapus.'); }
    if (pilih && !ada.has(pilih)) pilih = null;
    simpul.forEach((n, id) => { if (!ada.has(id)) { n.el.remove(); simpul.delete(id); } });
    let tempat = el.garis.nextSibling;
    urut.forEach((id) => {
      let n = simpul.get(id); if (!n) { n = kotakBaru(id); simpul.set(id, n); }
      if (n.el === tempat) tempat = tempat.nextSibling; else el.isi.insertBefore(n.el, tempat);
      segarkan(id, n);
    });
    tata();
    const p = sus.letak.get(jangkar);
    if (!baru && lama && p) { pandang.x += (lama.x - p.x) * pandang.s; pandang.y += (lama.cy - p.cy) * pandang.s; }
    if (baru) { const v = pandangan.get(kini); if (v) pandang = v; else M.pas(true); }
    terapkan();
  };
  M.tutup = function () {
    if (ketik) selesaiKetik(true);
    if (kini) pandangan.set(kini, pandang);
    if (el) el.akar.remove();
    simpul.clear(); kini = pilih = sus = el = null; pandang = { x: 0, y: 0, s: 1 };
  };

  function bangun(wadah, m) {
    const garis = LK.svg('svg', { class: 'mm-garis', 'aria-hidden': 'true' }), isi = h('div.mm-isi', null, garis);
    const tombol = (nama, ik, aksi, kelas) => h('button.tombol-ikon' + (kelas || ''), { type: 'button', 'aria-label': nama, title: nama, onClick: aksi }, ikon(ik, 18));
    const persen = h('button.mm-persen', { type: 'button', title: 'Kembali ke ukuran asli', onClick: () => perbesar(1 / pandang.s) });
    const zoom = h('div.mm-zoom', { role: 'group', 'aria-label': 'Ukuran tampilan' }, tombol('Perkecil', 'kurang', () => perbesar(1 / 1.25), '.zoom-langkah'), persen, tombol('Perbesar', 'tambah', () => perbesar(1.25), '.zoom-langkah'), tombol('Tampilkan seluruh peta', 'pas', () => { M.pas(); terapkan(); }));
    const petunjuk = h('p.mm-petunjuk', null, [['Tab', 'cabang baru'], ['Enter', 'kotak sejajar'], ['Delete', 'hapus']].map(([k, t]) => h('span', null, h('kbd', null, k), ' ' + t)));
    const akar = h('div.mm', { role: 'group' }, isi, zoom, petunjuk);
    el = { akar, isi, garis, persen };
    el.bilah = bilahBaru(); akar.append(el.bilah.akar);
    wadah.replaceChildren(akar);
    akar.addEventListener('keydown', tombolDitekan);
    pasangGerak(akar);
  }

  /* ---------- Kotak ---------- */
  function kotakBaru(id) {
    const teks = h('span.ide-teks'), kepala = id === kini;
    const kotak = h('button.ide-kotak', { type: 'button', data: { id, fokus: 'ide-' + id }, onClick: () => klikKotak(id) }, teks);
    const tambah = h('button.ide-tambah', { type: 'button', title: 'Tambah cabang', onMousedown: tahanFokus, onClick: () => { selesaiKetik(true); M.tambah(id); } }, ikon('tambah', 15));
    return { el: h('div.ide' + (kepala ? '.kepala' : ''), null, kotak, tambah), kotak, teks, tambah, link: null };
  }
  function segarkan(id, n) {
    const x = id === kini ? null : D.ide(id), t = teksKotak(id);
    if (!ketik || ketik.id !== id) isiTeks(n, t);
    n.kotak.setAttribute('aria-pressed', String(pilih === id)); n.el.classList.toggle('pilih', pilih === id);
    n.kotak.setAttribute('aria-label', (t || 'Kotak tanpa teks') + (x ? '' : ', kepala utama'));
    n.tambah.setAttribute('aria-label', 'Tambah cabang dari ' + (t || 'kotak tanpa teks')); n.tambah.hidden = !D.boleh();
    if (!x) return;
    n.el.style.setProperty('--k', x.warna); n.el.style.setProperty('--t', W.tinta(x.warna)); n.el.style.setProperty('--g', M.garisKotak(x.warna));
    if ((n.link ? n.link.href : null) !== x.link) {
      if (n.link) n.link.remove(); n.link = null; n.el.classList.toggle('berlink', !!x.link);
      if (x.link) { const u = LK.tautan(x.link)[0]; n.link = h('a.ide-link', { href: x.link, target: '_blank', rel: 'noopener noreferrer', title: 'Buka ' + (u ? u.situs + u.jalur : x.link), 'aria-label': 'Buka link ' + (u ? u.situs : x.link) }, ikon('kait', 15)); n.kotak.after(n.link); }
    }
  }
  function isiTeks(n, t) { n.teks.textContent = t ? t + (t.endsWith('\n') ? '\u200b' : '') : KOSONG; n.teks.classList.toggle('kosong', !t); }
  const tahanFokus = (e) => { if (ketik) e.preventDefault(); }; /* ketikan diselesaikan oleh tombolnya, bukan oleh pindah fokus */

  /* Ukur semua kotak, lalu susun. Dipanggil juga di tiap ketikan supaya kotaknya ikut melebar. */
  function tata() {
    const ukuran = new Map(); simpul.forEach((n, id) => ukuran.set(id, { w: n.kotak.offsetWidth, h: n.kotak.offsetHeight }));
    sus = M.susun(kini, (id) => ukuran.get(id));
    simpul.forEach((n, id) => { const p = sus.letak.get(id); n.el.style.left = p.x + 'px'; n.el.style.top = p.y + 'px'; });
    el.garis.replaceChildren(LK.svg('path', { d: sus.garis.map((g) => g.d).join('') }));
  }

  /* ---------- Pandangan (geser dan perbesar) ---------- */
  function terapkan() {
    const { akar, isi, persen } = el, L = akar.clientWidth, T = akar.clientHeight, s = pandang.s, sisa = 70;
    /* Peta tidak bisa tergeser sampai hilang dari layar. */
    pandang.x = LK.jepit(pandang.x, sisa - sus.w * s, L - sisa); pandang.y = LK.jepit(pandang.y, sisa - sus.h * s, T - sisa);
    isi.style.transform = 'translate(' + pandang.x + 'px,' + pandang.y + 'px) scale(' + s + ')';
    const u = 24 * (s < 0.6 ? 2 * s : s); akar.style.backgroundSize = u + 'px ' + u + 'px'; akar.style.backgroundPosition = pandang.x + 'px ' + pandang.y + 'px';
    persen.textContent = Math.round(s * 100) + '%';
    bilahSegar();
  }
  M.pas = function (awal) {
    const L = el.akar.clientWidth, T = el.akar.clientHeight, tepi = hp() ? 18 : 48, lebar = sus.w + 40; /* 40: tombol + paling kanan */
    const s = LK.jepit(Math.min((L - tepi * 2) / lebar, (T - tepi * 2) / sus.h, 1), awal ? (hp() ? 0.75 : 0.6) : KECIL, 1), muat = lebar * s <= L - tepi * 2;
    pandang = { s, x: !muat ? tepi : sus.letak.size === 1 ? Math.max(tepi, L * 0.18) : (L - lebar * s) / 2, y: (T - sus.h * s) / 2 };
    if (sus.h * s > T) pandang.y = T / 2 - sus.letak.get(kini).cy * s;
  };
  function perbesar(f, x, y) {
    const L = el.akar.clientWidth, T = el.akar.clientHeight, s = LK.jepit(pandang.s * f, KECIL, BESAR), g = s / pandang.s;
    if (x === undefined) { x = L / 2; y = T / 2; }
    pandang = { s, x: x - (x - pandang.x) * g, y: y - (y - pandang.y) * g }; terapkan();
  }
  /* Geser secukupnya sampai kotak dan tombol +-nya terlihat, tidak tertutup bilah maupun papan ketik HP. */
  function tampakkan(id) {
    const p = sus.letak.get(id); if (!p) return;
    const a = el.akar.getBoundingClientRect(), v = window.visualViewport, bawahLihat = v ? Math.min(a.bottom, v.offsetTop + v.height) : a.bottom, s = pandang.s;
    const kiri = 20, atas = hp() ? 20 : 66, kanan = a.width - 48, bawah = bawahLihat - a.top - (hp() && !ketik ? 140 : 24);
    const x1 = pandang.x + p.x * s, y1 = pandang.y + p.y * s, x2 = x1 + p.w * s, y2 = y1 + p.h * s;
    if (x2 > kanan) pandang.x -= x2 - kanan; else if (x1 < kiri) pandang.x += kiri - x1;
    if (y2 > bawah) pandang.y -= y2 - bawah; else if (y1 < atas) pandang.y += atas - y1;
    terapkan();
  }

  function pasangGerak(akar) {
    const jari = new Map(); let awal = null, geser = false, cubit = null;
    const lokal = (e) => { const r = akar.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const mulai = () => { geser = false; const p = [...jari.values()]; awal = { x: p[0].x, y: p[0].y, px: pandang.x, py: pandang.y }; cubit = p.length > 1 ? { j: Math.max(1, Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y)) } : null; };
    const gerak = (e) => {
      if (!jari.has(e.pointerId)) return;
      jari.set(e.pointerId, lokal(e)); const p = [...jari.values()];
      if (cubit && p.length > 1) {
        const j = Math.max(1, Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y)), tx = (p[0].x + p[1].x) / 2, ty = (p[0].y + p[1].y) / 2;
        if (cubit.tx !== undefined) { pandang.x += tx - cubit.tx; pandang.y += ty - cubit.ty; }
        geser = true; perbesar(j / cubit.j, tx, ty); cubit = { j, tx, ty }; return;
      }
      const dx = p[0].x - awal.x, dy = p[0].y - awal.y;
      if (!geser && Math.hypot(dx, dy) < (e.pointerType === 'touch' ? 9 : 4)) return;
      if (!geser) { geser = true; akar.classList.add('mm-digeser'); }
      pandang.x = awal.px + dx; pandang.y = awal.py + dy; terapkan();
    };
    const lepas = (e) => {
      if (!jari.delete(e.pointerId)) return;
      if (jari.size) { const g = geser; mulai(); geser = g; return; }
      window.removeEventListener('pointermove', gerak); window.removeEventListener('pointerup', lepas); window.removeEventListener('pointercancel', lepas);
      akar.classList.remove('mm-digeser');
      if (geser) { const t = (ev) => { ev.stopPropagation(); ev.preventDefault(); }; window.addEventListener('click', t, { capture: true, once: true }); setTimeout(() => window.removeEventListener('click', t, { capture: true }), 60); }
    };
    akar.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.mm-bilah, .mm-zoom, textarea') || (e.pointerType === 'mouse' && e.button > 1)) return;
      jari.set(e.pointerId, lokal(e)); mulai();
      window.addEventListener('pointermove', gerak); window.addEventListener('pointerup', lepas); window.addEventListener('pointercancel', lepas);
    });
    akar.addEventListener('click', (e) => { if (!e.target.closest('.ide, .mm-bilah, .mm-zoom')) { selesaiKetik(true); aturPilih(null); } });
    akar.addEventListener('wheel', (e) => {
      if (e.target.closest('.mm-bilah')) return;
      e.preventDefault(); const k = e.deltaMode === 1 ? 18 : 1, p = lokal(e);
      if (e.ctrlKey || e.metaKey) { perbesar(Math.exp(LK.jepit(-e.deltaY * k, -60, 60) * 0.006), p.x, p.y); return; }
      pandang.x -= (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * k; pandang.y -= (e.shiftKey && !e.deltaX ? 0 : e.deltaY) * k; terapkan();
    }, { passive: false });
    /* Fokus lewat papan ketik tidak boleh menggulir bidang ini; pergeserannya diatur pandangan. */
    akar.addEventListener('scroll', () => { akar.scrollLeft = akar.scrollTop = 0; });
  }

  /* ---------- Memilih ---------- */
  function aturPilih(id, fokus) {
    const lama = pilih; pilih = id;
    [lama, id].forEach((i) => { const n = i && simpul.get(i); if (n) segarkan(i, n); });
    if (id && fokus !== false) simpul.get(id).kotak.focus({ preventScroll: true });
    if (id) tampakkan(id); else bilahSegar();
  }
  function klikKotak(id) {
    if (ketik && ketik.id !== id) selesaiKetik(true);
    if (pilih === id && D.boleh()) mulaiKetik(id); else aturPilih(id);
  }

  /* ---------- Mengubah teks ---------- */
  function mulaiKetik(id, isian) {
    if (!D.boleh() || (ketik && ketik.id === id)) return;
    selesaiKetik(true); if (pilih !== id) aturPilih(id, false);
    const n = simpul.get(id), kepala = id === kini, awal = teksKotak(id);
    const t = h('textarea.ide-ketik', { rows: '1', maxlength: kepala ? '120' : '500', 'aria-label': kepala ? 'Nama mind map' : 'Teks kotak', enterkeyhint: 'done', autocomplete: 'off', value: isian === undefined ? awal : isian });
    ketik = { id, t, awal }; n.el.classList.add('mengetik'); el.akar.classList.add('mengetik'); n.kotak.after(t);
    const ubah = () => { isiTeks(n, t.value); tata(); const p = sus.letak.get(id); if (akhir) { pandang.x += (akhir.x - p.x) * pandang.s; pandang.y += (akhir.cy - p.cy) * pandang.s; } akhir = p; terapkan(); };
    let akhir = sus.letak.get(id);
    t.addEventListener('input', ubah);
    t.addEventListener('blur', () => { if (ketik && ketik.t === t) selesaiKetik(true); });
    t.addEventListener('keydown', (e) => {
      e.stopPropagation(); if (e.isComposing) return;
      if (e.key === 'Escape') { e.preventDefault(); selesaiKetik(false); fokusKotak(id); }
      else if (e.key === 'Enter' && !(e.shiftKey && !kepala)) { e.preventDefault(); selesaiKetik(true); fokusKotak(id); }
      else if (e.key === 'Tab') { e.preventDefault(); selesaiKetik(true); if (!e.shiftKey) M.tambah(id); else fokusKotak(id); }
    });
    if (isian !== undefined) ubah();
    t.focus({ preventScroll: true }); if (kepala && isian === undefined) t.select(); else t.setSelectionRange(t.value.length, t.value.length);
    tampakkan(id);
  }
  const fokusKotak = (id) => { const n = simpul.get(id); if (n) n.kotak.focus({ preventScroll: true }); };
  function selesaiKetik(simpan) {
    if (!ketik) return;
    const { id, t, awal } = ketik, n = simpul.get(id), v = t.value.replace(/\r/g, '').trim(); ketik = null;
    t.remove(); if (n) n.el.classList.remove('mengetik'); if (el) el.akar.classList.remove('mengetik');
    if (simpan && v !== awal && (id === kini ? D.mindmap(id) : D.ide(id))) {
      if (id === kini) { const nama = v.replace(/\s+/g, ' '); if (nama) D.ubah((S) => { S.mindmap.find((x) => x.id === id).nama = nama; }); }
      else D.ubah((S) => { S.ide.find((x) => x.id === id).teks = v; });
    }
    if (el && D.diMindmap() && D.diMindmap().id === kini) M.gambar({ jangkar: id });
  }
  /* HP: berpindah aplikasi di tengah mengetik tidak memicu blur, jadi simpan dulu. */
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') selesaiKetik(true); });
  window.addEventListener('pagehide', () => selesaiKetik(true));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', () => { if (ketik && el) tampakkan(ketik.id); });

  /* ---------- Tindakan ---------- */
  M.baru = function () {
    const id = D.ubah((S) => D.tambahMindmap(S, 'Mind Map Baru')); if (!id) return;
    LK.app.buka('m:' + id); LK.app.gambarSekarang(); M.ubahNama();
  };
  M.ubahNama = () => { if (kini) mulaiKetik(kini); };
  M.tambah = function (induk, sesudah) {
    const peta = kini, id = D.ubah((S) => D.tambahIde(S, peta, induk, sesudah)); if (!id) return;
    pilih = id; M.gambar({ jangkar: induk }); mulaiKetik(id);
  };
  M.hapus = function (id) {
    if (!id || id === kini || !D.boleh()) return;
    selesaiKetik(true); const x = D.ide(id); if (!x) return;
    const n = D.turunanIde(id).length, induk = x.induk || kini, t = x.teks.replace(/\s+/g, ' '), nama = t ? '“' + (t.length > 40 ? t.slice(0, 38).trimEnd() + '…' : t) + '”' : 'Kotak';
    pilih = null; D.ubah((S) => D.hapusIde(S, id)); M.gambar({ jangkar: induk });
    /* Fokus ke induknya tanpa memilihnya, supaya Delete yang tertekan dua kali tidak menghapus induknya. */
    fokusKotak(induk);
    K.kabarUrung(nama + (n ? ' dan ' + n + ' cabangnya' : '') + ' dihapus.');
  };
  M.hapusPeta = function (id) {
    const m = D.mindmap(id), n = D.turunanIde(id).length;
    K.yakin('Hapus mind map?', '“' + m.nama + '”' + (n ? ' beserta ' + n + ' kotak di dalamnya' : '') + ' akan dihapus' + (D.adaTim() ? ' untuk semua orang di tim.' : '.'), 'Hapus mind map', () => {
      M.tutup(); D.ui.lokasi = 'semua'; D.ubah((S) => D.hapusMindmap(S, id)); K.kabarUrung('Mind map dihapus.');
    });
  };
  const ubahIde = (id, isi) => { D.ubah((S) => { Object.assign(S.ide.find((x) => x.id === id), isi); }); M.gambar(); };
  function dialogLink(id) {
    const x = D.ide(id), m = h('input.isian', { id: 'mm-link', type: 'url', inputmode: 'url', value: x.link || '', maxlength: '2000', placeholder: 'drive.google.com/…', autocapitalize: 'none', spellcheck: 'false', data: { awal: '1' }, 'aria-describedby': 'mm-link-salah' });
    const salah = h('p.salah', { id: 'mm-link-salah', hidden: true }, 'Link belum lengkap. Contoh: drive.google.com/berkas');
    K.dialog(x.link ? 'Ubah link' : 'Tambah link', [h('div.bidang', null, h('label', { for: 'mm-link' }, 'Alamat link'), m, salah)], [
      x.link && { label: 'Lepas link', kelas: 'hapus kiri', aksi: () => { ubahIde(id, { link: null }); K.kabarUrung('Link dilepas.'); } }, { label: 'Batal' },
      { label: 'Simpan', utama: true, aksi: () => {
        const u = LK.linkSah(m.value); if (!u) { salah.hidden = false; m.setAttribute('aria-invalid', 'true'); m.focus(); return false; }
        if (D.ide(id)) ubahIde(id, { link: u });
      } }].filter(Boolean));
  }

  /* ---------- Bilah kotak terpilih ---------- */
  function bilahBaru() {
    const palet = h('div.mm-palet', { role: 'radiogroup', 'aria-label': 'Warna kotak' }, M.WARNA.map(([w, nama]) => h('button.mm-warna', { type: 'button', role: 'radio', 'aria-label': nama, title: nama, data: { warna: w }, style: { '--k': w }, onClick: () => { selesaiKetik(true); if (pilih) ubahIde(pilih, { warna: w }); } }, ikon('cek', 15))));
    const tombol = (nama, ik, aksi, kelas) => h('button.mm-aksi' + (kelas || ''), { type: 'button', title: nama, 'aria-label': nama, onClick: aksi }, ikon(ik, 18), h('span', null, nama));
    const teks = tombol('Ubah teks', 'pensil', () => { if (pilih) mulaiKetik(pilih); }), link = tombol('Link', 'kait', () => { selesaiKetik(true); if (pilih) dialogLink(pilih); }), hapus = tombol('Hapus', 'hapus', () => M.hapus(pilih), '.bahaya');
    const akar = h('div.mm-bilah', { role: 'toolbar', 'aria-label': 'Kotak terpilih', hidden: true, onMousedown: tahanFokus }, palet, h('i.mm-pisah'), h('div.mm-tombol', null, teks, link, hapus));
    return { akar, palet, pisah: akar.querySelector('.mm-pisah'), link, hapus };
  }
  function bilahSegar() {
    const b = el.bilah, x = pilih && pilih !== kini ? D.ide(pilih) : null, tampil = !!pilih && D.boleh();
    b.akar.hidden = !tampil; el.akar.classList.toggle('memilih', tampil); if (!tampil) return;
    b.palet.hidden = b.pisah.hidden = b.link.hidden = b.hapus.hidden = !x;
    if (x) { [...b.palet.children].forEach((c) => c.setAttribute('aria-checked', String(c.dataset.warna === x.warna))); b.link.setAttribute('aria-pressed', String(!!x.link)); b.link.title = x.link ? 'Ubah link' : 'Tambah link'; }
    if (hp()) return;
    /* Di atas kotaknya; bila tidak muat, di bawahnya. */
    const p = sus.letak.get(pilih), s = pandang.s, L = el.akar.clientWidth, T = el.akar.clientHeight, w = b.akar.offsetWidth, t = b.akar.offsetHeight;
    const atas = pandang.y + p.y * s - t - 12, bawah = pandang.y + (p.y + p.h) * s + 12;
    b.akar.style.left = LK.jepit(pandang.x + (p.x + p.w / 2) * s - w / 2, 8, Math.max(8, L - w - 8)) + 'px';
    b.akar.style.top = LK.jepit(atas >= 8 ? atas : bawah, 8, Math.max(8, T - t - 8)) + 'px';
  }

  /* ---------- Papan ketik ---------- */
  function tombolDitekan(e) {
    const kotak = e.target.closest && e.target.closest('.ide-kotak'), id = kotak && kotak.dataset.id;
    if (e.key === 'Escape' && pilih && !K.adaPopover()) { e.stopPropagation(); const i = pilih; aturPilih(null); fokusKotak(i); return; }
    if (!id || e.ctrlKey || e.metaKey || e.altKey) return;
    const arah = { ArrowRight: 1, ArrowLeft: 1, ArrowUp: 1, ArrowDown: 1 }[e.key];
    if (arah) { e.preventDefault(); const t = tetangga(id, e.key); if (t) aturPilih(t); return; }
    if (pilih !== id || !D.boleh()) return;
    const x = id === kini ? null : D.ide(id);
    if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); if (!e.repeat) M.tambah(id); }
    else if (e.key === 'Enter') { e.preventDefault(); if (e.repeat) return; if (x) M.tambah(x.induk || kini, id); else M.tambah(id); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); if (!e.repeat) M.hapus(id); }
    else if (e.key === 'F2') { e.preventDefault(); mulaiKetik(id); }
    else if (e.key.length === 1 && e.key !== ' ') { e.preventDefault(); mulaiKetik(id, e.key); }
  }
  function tetangga(id, tombol) {
    if (tombol === 'ArrowLeft') return id === kini ? null : D.ide(id).induk || kini;
    if (tombol === 'ArrowRight') { const c = D.cabang(id); return c.length ? c[Math.floor((c.length - 1) / 2)].id : null; }
    const p = sus.letak.get(id), s = tombol === 'ArrowUp' ? -1 : 1; let baik = null, jarak = Infinity;
    sus.letak.forEach((q, i) => { const d = (q.cy - p.cy) * s; if (i !== id && q.dalam === p.dalam && d > 0 && d < jarak) { jarak = d; baik = i; } });
    return baik;
  }

  /* Ukuran layar atau huruf berubah: ukur ulang. */
  M.ukurUlang = () => { if (el && el.akar.isConnected && D.diMindmap()) M.gambar(); };
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', M.ukurUlang);
})();
