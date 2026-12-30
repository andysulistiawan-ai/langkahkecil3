/* LangkahKecil: alat bantu umum (elemen, ikon, tanggal, warna, seret). */
(function () {
  'use strict';
  const LK = (window.LK = {});

  /* ---------- Elemen ----------
     h('div.kelas', {atribut}, ...anak). Teks selalu masuk sebagai textNode,
     jadi isian pengguna tidak pernah dibaca sebagai HTML. */
  LK.h = function (tag, atr, ...anak) {
    const [nama, ...kelas] = tag.split('.');
    const el = document.createElement(nama || 'div');
    if (kelas.length) el.className = kelas.join(' ');
    let nilai;
    for (const k in atr || {}) {
      const v = atr[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = (el.className + ' ' + v).trim();
      else if (k === 'style') {
        for (const s in v) {
          if (v[s] == null) continue;
          if (s.startsWith('--')) el.style.setProperty(s, v[s]);
          else el.style[s] = v[s];
        }
      } else if (k === 'data') Object.assign(el.dataset, v);
      else if (k === 'value') nilai = v;
      else if (/^on[A-Z]/.test(k)) el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    }
    tambah(el, anak);
    if (nilai !== undefined) el.value = nilai;
    return el;
  };
  function tambah(el, anak) {
    for (const a of anak) {
      if (a == null || a === false || a === true) continue;
      if (Array.isArray(a)) tambah(el, a);
      else el.append(a);
    }
  }

  const SVG = 'http://www.w3.org/2000/svg';
  LK.svg = function (tag, atr, ...anak) {
    const el = document.createElementNS(SVG, tag);
    for (const k in atr || {}) if (atr[k] != null) el.setAttribute(k, atr[k]);
    anak.forEach((a) => a && el.append(a));
    return el;
  };

  /* ---------- Ikon (garis 24x24) ---------- */
  const IKON = {
    tambah: 'M12 5v14M5 12h14',
    tutup: 'M6 6l12 12M18 6L6 18',
    cari: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.2 16.2L20.5 20.5',
    bawah: 'M6 9.5l6 6 6-6',
    kanan: 'M9.5 6l6 6-6 6',
    kanban: 'M4 4.5h4.5v15H4zM10 4.5h4.5v9H10zM16 4.5h4v12h-4z',
    gantt: 'M4 6h8M8 12h9M13 18h7M4 3v18',
    atur: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
    gerigi: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3.2v2.6M12 18.2v2.6M3.2 12h2.6M18.2 12h2.6M5.8 5.8l1.8 1.8M16.4 16.4l1.8 1.8M18.2 5.8l-1.8 1.8M7.6 16.4l-1.8 1.8',
    kalender: 'M4.5 6h15v13.5h-15zM4.5 10.5h15M8.5 3.5V7M15.5 3.5V7',
    tahan: 'M6 21V4h11l-2.2 4L17 12H6',
    cek: 'M5 12.5l4.5 4.5L19 7.5',
    titik: 'M12 5.5v.01M12 12v.01M12 18.5v.01',
    hapus: 'M5 7h14M9.5 7V4.5h5V7M7 7l.8 12.5h8.4L17 7M10.2 10.5v5.5M13.8 10.5v5.5',
    salin: 'M8.5 8.5h11v11h-11zM15.5 8.5v-4h-11v11h4',
    urung: 'M8 5L4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11h-3',
    ulang: 'M16 5l4 4-4 4M20 9H10a5.5 5.5 0 0 0 0 11h3',
    catatan: 'M5 6h14M5 11h14M5 16h8',
    kait: 'M9.5 14.5l5-5M10.5 6.8l1.4-1.4a4.7 4.7 0 0 1 6.7 6.7l-1.4 1.4M13.5 17.2l-1.4 1.4a4.7 4.7 0 0 1-6.7-6.7l1.4-1.4',
    simpan: 'M7 4h10v16l-5-4-5 4z',
    unduh: 'M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14',
    unggah: 'M12 16V5M7.5 9.5L12 5l4.5 4.5M5 20h14',
    menu: 'M4 7h16M4 12h16M4 17h16',
    panel: 'M5.5 4.5h13a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2zM9.5 4.5v15',
    lapis: 'M12 4l8.5 4.5L12 13 3.5 8.5zM4 13l8 4.3 8-4.3',
    naik: 'M12 19V5M6 11l6-6 6 6',
    turun: 'M12 5v14M6 13l6 6 6-6',
    lipat: 'M9 5L4 12l5 7M15 5l5 7-5 7',
    pensil: 'M5 19l1-4L16.5 4.5l3 3L9 18z',
    mata: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    mataTutup: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM4 3.5l16 17',
    kunci: 'M5.5 11h13v9h-13zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
    keluar: 'M13 4.5H5v15h8M10 12h10.5M17 8.5l3.5 3.5-3.5 3.5',
    orang: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.5 20a7.5 7.5 0 0 1 15 0',
    kurang: 'M5 12h14',
    pas: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
    mindmap: 'M3.5 9.5h6v5h-6zM15 4h5.5v5H15zM15 15h5.5v5H15zM15 6.5c-3.5 0-2 5.5-5.5 5.5 3.5 0 2 5.5 5.5 5.5',
    luar: 'M14 4.5h5.5V10M19.5 4.5L11 13M17.5 13.5v6h-13v-13h6',
    note: 'M5.5 3.5h9l4 4v13h-13zM14.5 3.5v4h4M8.5 12h7M8.5 16h5',
    poin: 'M9.5 6H20M9.5 12H20M9.5 18H20M5 5.2a.8.8 0 1 0 0 1.6.8.8 0 0 0 0-1.6zM5 11.2a.8.8 0 1 0 0 1.6.8.8 0 0 0 0-1.6zM5 17.2a.8.8 0 1 0 0 1.6.8.8 0 0 0 0-1.6z',
    checklist: 'M3.6 6.2l1.7 1.7 3-3.4M11.5 6.5H20M4 14.5h4.2v4.2H4zM11.5 16.6H20',
    masuk: 'M4 5h16M12 10h8M12 14h8M4 19h16M4 9.3l3.6 2.7L4 14.7',
    naikTingkat: 'M4 5h16M12 10h8M12 14h8M4 19h16M7.6 9.3L4 12l3.6 2.7',
    nomor: 'M10 6h10M10 12h10M10 18h10M3.8 4.6L5.4 3.8V9M3.6 15.2c.4-1.3 3-1.3 3 .3 0 1.2-3 2.3-3 4h3.2',
    bagikan: 'M12 14.5V3.5M8 7l4-3.5L16 7M8 10.5H5.5v10h13v-10H16',
    hp: 'M7 3h10v18H7zM11 18h2',
    cat: 'M12 3.6s5.8 6 5.8 10.3a5.8 5.8 0 0 1-11.6 0C6.2 9.6 12 3.6 12 3.6zM9.2 14.2a2.9 2.9 0 0 0 2.6 2.7',
    'rata-kiri': 'M4 5.5h16M4 10h10M4 14.5h16M4 19h10',
    'rata-tengah': 'M4 5.5h16M7 10h10M4 14.5h16M7 19h10',
    'rata-kanan': 'M4 5.5h16M10 10h10M4 14.5h16M10 19h10',
    'rata-penuh': 'M4 5.5h16M4 10h16M4 14.5h16M4 19h16',
    baris: 'M19 5.5v6a3 3 0 0 1-3 3H5M9 10.5l-4 4 4 4',
    kembali: 'M10.5 5.5L4 12l6.5 6.5M4 12h16',
    gambar: 'M4 5h16v14H4zM4 16l4.8-4.8 4 4 2.4-2.4L20 17M15.6 8.6v.01'
  };
  LK.ikon = function (nama, ukuran) {
    const s = LK.svg('svg', { viewBox: '0 0 24 24', width: ukuran || 18, height: ukuran || 18, class: 'ikon' + (nama === 'titik' ? ' tebal' : ''), 'aria-hidden': 'true' });
    s.append(LK.svg('path', { d: IKON[nama] || '' }));
    return s;
  };

  LK.jalurIkon = (nama) => IKON[nama] || '';

  /* Link di dalam teks bebas. Hanya http/https yang diterima, jadi teks seperti "javascript:..." tidak pernah menjadi link. */
  const POLA_LINK = /https?:\/\/[^\s<>"'`]+|(?<![\w@.\/-])(?:www\.[^\s<>"'`]+|(?:[a-z0-9-]+\.)+[a-z]{2,}\/[^\s<>"'`]*|(?:[a-z0-9-]+\.)+(?:com|net|org|id|io|app|dev|ai|info|biz|shop|store|site|online|link)(?![\w@-]|\.\w))/gi;
  /* Semua link beserta tempatnya di teks: dari huruf ke-a sampai sebelum huruf ke-z. */
  LK.cariLink = function (teks) {
    const hasil = [];
    for (const m of String(teks || '').matchAll(POLA_LINK)) {
      let s = m[0].replace(/[.,;:!?…]+$/, '');
      while (s.endsWith(')') && s.split('(').length < s.split(')').length) s = s.slice(0, -1).replace(/[.,;:!?]+$/, '');
      let u; try { u = new URL(/^https?:/i.test(s) ? s : 'https://' + s); } catch (e) { continue; }
      if (!/^https?:$/.test(u.protocol) || !u.hostname) continue;
      let jalur = u.pathname + u.search + u.hash; try { jalur = decodeURI(jalur); } catch (e) { /* biarkan apa adanya */ }
      hasil.push({ a: m.index, z: m.index + s.length, url: u.href, situs: u.hostname.replace(/^www\./, ''), jalur: jalur === '/' ? '' : jalur });
    }
    return hasil;
  };
  LK.tautan = (teks) => { const ada = new Set(); return LK.cariLink(teks).filter((l) => !ada.has(l.url) && ada.add(l.url)); };

  /* Satu link yang diketik pengguna. Hasilnya alamat lengkap, atau null bila bukan link web. */
  LK.linkSah = function (s) {
    s = String(s || '').trim(); if (!s || s.length > 2000 || /\s/.test(s)) return null;
    if (!/^https?:\/\//i.test(s)) { if (/^[a-z][a-z0-9+-]*:/i.test(s) || s.startsWith('/')) return null; s = 'https://' + s; }
    try { const u = new URL(s); return /^https?:$/.test(u.protocol) && /[^.]\.[^.]/.test(u.hostname) ? u.href : null; } catch (e) { return null; }
  };

  LK.id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  LK.jepit = (n, a, b) => Math.min(b, Math.max(a, n));

  /* ---------- Tanggal ----------
     Disimpan sebagai 'YYYY-MM-DD' dan dihitung sebagai nomor hari UTC,
     supaya selisih hari tidak terpengaruh zona waktu. */
  const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const BULAN_P = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  const T = (LK.tgl = {});
  T.no = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
  T.teks = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
  T.hariIni = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };
  T.urai = (n) => { const d = new Date(n * 864e5); return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), h: d.getUTCDay() }; };
  T.sah = (s) => {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const y = +s.slice(0, 4);
    return y >= 2000 && y <= 2100 && T.teks(T.no(s)) === s;
  };
  T.pendek = (n, tahun) => {
    const u = T.urai(n);
    /* Tahun hanya ditulis bila tanggalnya jauh, supaya sticky note tetap ringkas. */
    const beda = u.y !== T.urai(T.hariIni()).y && Math.abs(n - T.hariIni()) > 180;
    return u.d + ' ' + BULAN[u.m] + (tahun || (beda && tahun !== false) ? ' ' + u.y : '');
  };
  T.lengkap = (n) => { const u = T.urai(n); return HARI[u.h] + ', ' + u.d + ' ' + BULAN[u.m] + ' ' + u.y; };
  T.rentang = (a, b) => {
    if (a === b) return T.pendek(a);
    const x = T.urai(a), y = T.urai(b);
    if (x.y === y.y && x.m === y.m) return x.d + '–' + T.pendek(b);
    return T.pendek(a, x.y === y.y ? false : undefined) + ' – ' + T.pendek(b);
  };
  T.bulan = BULAN; T.bulanPanjang = BULAN_P; T.hari = HARI;
  T.awalBulan = (y, m) => Date.UTC(y, m, 1) / 864e5;
  T.jam = (ms) => { const d = new Date(ms); return d.getDate() + ' ' + BULAN[d.getMonth()] + ', ' + String(d.getHours()).padStart(2, '0') + '.' + String(d.getMinutes()).padStart(2, '0'); };

  /* ---------- Warna ---------- */
  const W = (LK.warna = {});
  W.sah = (s) => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);
  const rgb = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
  const hex = (a) => '#' + a.map((v) => Math.round(LK.jepit(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  W.campur = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
  W.terang = (x) => {
    const [r, g, b] = rgb(x).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  W.tinta = (x) => (W.terang(x) > 0.3 ? '#0b1f42' : '#ffffff');
  /* Nada lebih tua dari kertas yang sama, untuk lipatan dan isi progres. */
  W.tua = (x) => {
    const [r, g, b] = rgb(x), maks = Math.max(r, g, b), rata = (r + g + b) / 3;
    return hex([r, g, b].map((v) => (rata + (v - rata) * 1.35) * (maks > 200 ? 0.82 : 0.78)));
  };

  LK.inisial = (nama) => {
    const k = nama.trim().split(/\s+/);
    return ((k[0] || '?')[0] + (k.length > 1 ? k[1][0] : (k[0] || '')[1] || '')).toUpperCase();
  };

  /* ---------- Seret ----------
     Satu mesin untuk mouse dan sentuh. Di layar sentuh perlu ditahan
     sebentar, supaya menggulir papan tetap bisa. */
  LK.sedangSeret = false;
  LK.seret = function (e, o) {
    if (e.button !== 0 || LK.sedangSeret || !LK.data.boleh()) return;
    const sentuh = e.pointerType === 'touch', x0 = e.clientX, y0 = e.clientY, pid = e.pointerId;
    let aktif = false, x = x0, y = y0, tunda = 0, gulir = 0;

    const mulai = () => {
      aktif = true;
      LK.sedangSeret = true;
      document.body.classList.add('menyeret');
      const s = window.getSelection(); if (s) s.removeAllRanges();
      o.mulai(x0, y0);
      o.gerak(x, y);
      gulir = setInterval(gulirTepi, 16);
    };
    const gulirTepi = () => {
      const g = o.gulir; if (!g) return;
      const k = g.getBoundingClientRect(), tepi = 56, kiri = k.left + (o.kiriDiam || 0);
      const laju = (d) => Math.ceil((tepi - d) / 4);
      let dx = 0, dy = 0;
      if (x < kiri + tepi && x > k.left - 40) dx = -laju(Math.max(0, x - kiri));
      else if (x > k.right - tepi) dx = laju(Math.max(0, k.right - x));
      if (!o.hanyaDatar) {
        if (y < k.top + tepi) dy = -laju(Math.max(0, y - k.top));
        else if (y > k.bottom - tepi) dy = laju(Math.max(0, k.bottom - y));
      }
      if (!dx && !dy) return;
      const a = g.scrollLeft, b = g.scrollTop;
      g.scrollLeft += dx; g.scrollTop += dy;
      if (a !== g.scrollLeft || b !== g.scrollTop) o.gerak(x, y);
    };
    const gerak = (ev) => {
      if (ev.pointerId !== pid) return;
      x = ev.clientX; y = ev.clientY;
      if (aktif) { o.gerak(x, y); return; }
      const jauh = Math.hypot(x - x0, y - y0);
      if (sentuh) { if (jauh > 9) bersih(); } else if (jauh > 4) mulai();
    };
    const lepas = (ev) => {
      if (ev.pointerId !== pid) return;
      const tadi = aktif;
      bersih();
      if (tadi) { telanKlik(); o.lepas(x, y); selesai(); }
    };
    const batal = () => { const tadi = aktif; bersih(); if (tadi) { telanKlik(); o.batal(); selesai(); } };
    const tombol = (ev) => { if (ev.key === 'Escape' && aktif) { ev.preventDefault(); ev.stopPropagation(); batal(); } };
    const sentuhGerak = (ev) => { if (aktif) ev.preventDefault(); };
    const menuKonteks = (ev) => { if (sentuh) ev.preventDefault(); };
    const selesai = () => { if (LK.setelahSeret) LK.setelahSeret(); };
    function bersih() {
      clearTimeout(tunda); clearInterval(gulir);
      aktif = false; LK.sedangSeret = false;
      document.body.classList.remove('menyeret');
      window.removeEventListener('pointermove', gerak);
      window.removeEventListener('pointerup', lepas);
      window.removeEventListener('pointercancel', batal);
      window.removeEventListener('keydown', tombol, true);
      document.removeEventListener('touchmove', sentuhGerak);
      window.removeEventListener('contextmenu', menuKonteks);
    }
    function telanKlik() {
      const t = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
      window.addEventListener('click', t, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', t, { capture: true }), 60);
    }
    window.addEventListener('pointermove', gerak);
    window.addEventListener('pointerup', lepas);
    window.addEventListener('pointercancel', batal);
    window.addEventListener('keydown', tombol, true);
    document.addEventListener('touchmove', sentuhGerak, { passive: false });
    window.addEventListener('contextmenu', menuKonteks);
    if (sentuh) tunda = setTimeout(mulai, 230);
  };

  LK.unduh = function (nama, isi, jenis) {
    const url = URL.createObjectURL(new Blob([isi], { type: jenis }));
    const a = LK.h('a', { href: url, download: nama });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
})();
