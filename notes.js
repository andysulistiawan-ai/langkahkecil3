/* LangkahKecil: Notes.
   Isi catatan adalah deretan paragraf (div.nt-b) dengan jenis biasa, poin, atau bernomor. Yang disimpan hanya teks dan
   gayanya (lihat D.potong), bukan HTML, jadi tempelan dari situs lain tidak bisa membawa skrip atau tampilan asing.
   Link tidak disimpan khusus: alamat web di dalam teks dikenali sendiri setiap kali paragrafnya digambar. */
(function () {
  'use strict';
  const LK = window.LK, D = LK.data, K = LK.k, h = LK.h, ikon = LK.ikon;
  const Nt = (LK.note = {});
  const GAYA = { B: 1, STRONG: 1, I: 2, EM: 2, U: 4, INS: 4, S: 8, STRIKE: 8, DEL: 8 }, TAG = [[8, 's'], [4, 'u'], [2, 'i'], [1, 'b']];
  const BATAS = 150000; /* ukuran satu catatan; database menolak di atas 200.000 */
  const ALAT = [['bold', 'Tebal', 'Ctrl+B', () => h('b', null, 'B')], ['italic', 'Miring', 'Ctrl+I', () => h('i', null, 'I')], ['underline', 'Garis bawah', 'Ctrl+U', () => h('u', null, 'U')], ['strikeThrough', 'Coret', 'Ctrl+Shift+X', () => h('s', null, 'S')],
    ['ul', 'Poin', 'Ctrl+Shift+8', () => ikon('poin', 20)], ['ol', 'Bernomor', 'Ctrl+Shift+7', () => ikon('nomor', 20)]];

  let kini = null, E = null;            /* catatan yang terbuka, dan elemennya */
  let dasar = [], kotor = false;        /* isi terakhir yang sama dengan data; ada ketikan yang belum masuk ke data */
  let judulKotor = false, nanti = 0, besar = 0;
  let merangkai = false, tunda = false; /* papan ketik HP sedang merangkai kata: tulisannya jangan digambar ulang */
  let langkah = 0, awalLangkah = 0, akhirKetik = 0, jenisKetik = '';
  let pilihAkhir = null, jari = false;
  let tahu = new WeakMap();             /* paragraf → HTML dan isinya yang sudah diperiksa, supaya tidak dibaca berulang */

  const idBlok = () => Math.random().toString(36).slice(2, 9).padEnd(7, '0');
  const sama = (a, b) => a.j === b.j && JSON.stringify(a.t) === JSON.stringify(b.t);
  const panjang = (t) => D.teksBlok(t).length;
  const belah = (t, n) => { const a = [], b = []; D.potong(t).forEach(([s, g]) => { if (n >= s.length) a.push([s, g]); else { if (n > 0) a.push([s.slice(0, n), g]); b.push([s.slice(Math.max(0, n)), g]); } n -= s.length; }); return [D.padat(a), D.padat(b)]; };
  const sambung = (...t) => D.padat([].concat(...t.map(D.potong)));

  /* ---------- Paragraf: isi → layar ---------- */
  function simpulTeks(t, polos) {
    const teks = D.teksBlok(t), link = LK.cariLink(teks), simpul = []; let pos = 0, a = null, al = null;
    D.potong(t).forEach(([s, g]) => {
      while (s) {
        const l = link.find((x) => x.z > pos), dalam = l && pos >= l.a, n = l ? Math.min(s.length, (dalam ? l.z : l.a) - pos) : s.length;
        let e = document.createTextNode(s.slice(0, n)); TAG.forEach(([b, tag]) => { if (g & b) e = h(tag, null, e); });
        if (!dalam) { simpul.push(e); al = null; }
        else { if (al !== l) { al = l; a = h('a', polos ? { href: l.url } : { href: l.url, target: '_blank', rel: 'noopener noreferrer', title: 'Buka ' + l.situs + l.jalur }); simpul.push(a); } a.append(e); }
        s = s.slice(n); pos += n;
      }
    });
    if (!teks || teks.endsWith('\n')) simpul.push(h('br')); /* tanpa ini baris kosong tidak punya tinggi */
    return simpul;
  }
  const isiBlok = (x, t) => { x.replaceChildren(...simpulTeks(t)); tahu.set(x, { html: x.innerHTML, t }); };
  const blokBaru = (b) => { const x = h('div.nt-b', { data: { id: b.id, j: b.j } }); isiBlok(x, b.t); return x; };

  /* ---------- Paragraf: layar → isi ---------- */
  function gayaDari(e, g) {
    g |= GAYA[e.nodeName] || 0; const s = e.style; if (!s) return g;
    if (s.fontWeight) g = /^(bold|bolder|[6-9]\d\d)$/.test(s.fontWeight) ? g | 1 : g & ~1;
    if (s.fontStyle) g = /italic|oblique/.test(s.fontStyle) ? g | 2 : g & ~2;
    const d = s.textDecorationLine || s.textDecoration || ''; if (d.includes('underline')) g |= 4; if (d.includes('line-through')) g |= 8;
    return g;
  }
  function bacaBlok(x) {
    const html = x.innerHTML, ada = tahu.get(x); if (ada && ada.html === html) return ada.t;
    const p = []; let brAkhir = false;
    const telusur = (n, g) => n.childNodes.forEach((c) => {
      if (c.nodeType === 3) { if (c.data) { p.push([c.data.replace(/\u00a0/g, ' '), g]); brAkhir = false; } }
      else if (c.nodeName === 'BR') { p.push(['\n', g]); brAkhir = true; }
      else if (c.nodeType === 1) telusur(c, gayaDari(c, g));
    });
    telusur(x, 0); if (brAkhir) p.pop();
    return D.padat(p);
  }
  /* Bentuk yang boleh ada di layar: gaya, link yang tepat, dan satu <br> penutup. Selain itu paragrafnya digambar ulang. */
  function rapi(x, t) {
    const teks = D.teksBlok(t); /* <br> di dalam <b> pada baris kosong dibiarkan, supaya huruf berikutnya tetap tebal */
    if ([...x.querySelectorAll('*')].some((e) => (e.nodeName === 'A' ? !e.href : e.nodeName === 'BR' ? e.nextSibling || (e.parentNode !== x && teks) : !GAYA[e.nodeName] || e.attributes.length))) return false;
    const a = [...x.querySelectorAll('a')], l = LK.cariLink(teks);
    return a.length === l.length && l.every((y, i) => a[i].textContent === teks.slice(y.a, y.z) && a[i].href === y.url);
  }

  /* Memastikan isi editor selalu berupa paragraf dengan id unik, apa pun yang dilakukan browser saat mengetik atau menghapus. */
  function tata() {
    const ada = new Set(); let terakhir = null, bungkus = null;
    [...E.isi.childNodes].forEach((x) => {
      if (x.nodeType === 1 && x.nodeName === 'DIV' && x.dataset.id && !x.querySelector('div, p, ul, ol, li, h1, h2, h3, h4, table')) {
        bungkus = null; if (ada.has(x.dataset.id)) x.dataset.id = idBlok(); ada.add(x.dataset.id);
        if (!D.JENIS_BLOK.includes(x.dataset.j)) x.dataset.j = 'p'; x.className = 'nt-b'; return;
      }
      if (x.nodeType === 1 && !GAYA[x.nodeName] && !/^(A|SPAN|FONT|BR)$/.test(x.nodeName)) {
        bungkus = null; const b = dariSimpul(x, x.dataset && x.dataset.j); if (!b.length) b.push({ j: 'p', t: '' });
        b.forEach((y) => { const n = blokBaru({ id: idBlok(), j: y.j || 'p', t: y.t }); ada.add(n.dataset.id); E.isi.insertBefore(n, x); terakhir = n; }); x.remove(); return;
      }
      if (x.nodeType !== 1 && !(x.nodeType === 3 && x.data)) { x.remove(); return; }
      if (!bungkus) { bungkus = h('div.nt-b', { data: { id: idBlok(), j: 'p' } }); ada.add(bungkus.dataset.id); E.isi.insertBefore(bungkus, x); terakhir = bungkus; }
      bungkus.append(x);
    });
    if (!E.isi.firstChild) { terakhir = blokBaru({ id: idBlok(), j: 'p', t: '' }); E.isi.append(terakhir); }
    if (terakhir && document.activeElement === E.isi) { const t = { id: terakhir.dataset.id, n: panjang(bacaBlok(terakhir)) }; taruh({ a: t, z: t }); }
  }
  const baca = () => [...E.isi.children].map((x) => ({ id: x.dataset.id, j: x.dataset.j, t: bacaBlok(x) }));
  const cari = (id) => [...E.isi.children].find((x) => x.dataset.id === id);
  const satuKosong = () => { const x = E.isi.children; return x.length < 2 && (!x[0] || (x[0].dataset.j === 'p' && !panjang(bacaBlok(x[0])))); };

  /* ---------- Posisi kursor ----------
     Dicatat sebagai {id paragraf, huruf ke-n}, jadi tetap benar walau paragrafnya digambar ulang. */
  function posisi(n, o) {
    if (n === E.isi) { const c = E.isi.children, x = c[Math.min(o, c.length - 1)]; return x ? { id: x.dataset.id, n: o < c.length ? 0 : panjang(bacaBlok(x)) } : null; }
    let x = n; while (x && x.parentNode !== E.isi) x = x.parentNode; if (!x || !x.dataset) return null;
    const r = document.createRange(); r.setStart(x, 0); r.setEnd(n, o); const f = r.cloneContents();
    return { id: x.dataset.id, n: Math.min(f.textContent.length + f.querySelectorAll('br').length, panjang(bacaBlok(x))) };
  }
  function pilihan() {
    const s = getSelection(); if (!E || !s.rangeCount || !E.isi.contains(s.anchorNode) || !E.isi.contains(s.focusNode)) return null;
    const a = posisi(s.anchorNode, s.anchorOffset), z = posisi(s.focusNode, s.focusOffset); return a && z ? { a, z } : null;
  }
  const ciut = (p) => p.a.id === p.z.id && p.a.n === p.z.n;
  function titik({ id, n }) {
    const x = cari(id); if (!x) return null; let t = null, sisa = n, hasil = null;
    const w = document.createTreeWalker(x, NodeFilter.SHOW_TEXT);
    while (!hasil && (t = w.nextNode())) { if (sisa <= t.length) hasil = [t, sisa]; else { sisa -= t.length; } }
    if (hasil) return hasil;
    const akhir = x.lastChild; return akhir && akhir.nodeType === 3 ? [akhir, akhir.length] : [x, 0];
  }
  function taruh(p) { const a = titik(p.a), z = titik(p.z); if (a && z) getSelection().setBaseAndExtent(a[0], a[1], z[0], z[1]); }
  const urutan = (p) => { const c = [...E.isi.children], i = (y) => c.findIndex((x) => x.dataset.id === y.id), a = i(p.a), z = i(p.z); return a < z || (a === z && p.a.n <= p.z.n) ? [a, p.a.n, z, p.z.n] : [z, p.z.n, a, p.a.n]; };
  /* Memastikan kursor ada di dalam catatan sebelum tombol alat bekerja. */
  function fokus() {
    const p = pilihan() || pilihAkhir; if (document.activeElement !== E.isi) E.isi.focus({ preventScroll: true });
    if (p && cari(p.a.id) && cari(p.z.id)) { if (!pilihan() || JSON.stringify(pilihan()) !== JSON.stringify(p)) taruh(p); }
    else { const x = E.isi.lastElementChild, t = { id: x.dataset.id, n: panjang(bacaBlok(x)) }; taruh({ a: t, z: t }); }
    return pilihan();
  }
  function tampakkan() {
    const s = getSelection(); if (!E || !s.rangeCount || !E.isi.contains(s.focusNode)) return;
    const r = document.createRange(); r.setStart(s.focusNode, s.focusOffset); let k = r.getClientRects()[0];
    if (!k || !k.height) { const e = s.focusNode.nodeType === 1 ? s.focusNode : s.focusNode.parentNode; k = e.getBoundingClientRect(); }
    const g = E.gulir.getBoundingClientRect(); if (k.bottom > g.bottom - 24) E.gulir.scrollTop += k.bottom - g.bottom + 48; else if (k.top < g.top + 8) E.gulir.scrollTop -= g.top - k.top + 24;
  }

  /* ---------- Menyimpan ---------- */
  /* Menyatukan yang baru diketik (lokal) dengan isi terbaru dari tim (terbaru), dibandingkan dengan isi awal yang sama. */
  function satukan(awal, lokal, terbaru) {
    if (JSON.stringify(awal) === JSON.stringify(terbaru)) return lokal;
    const lama = new Map(awal.map((b) => [b.id, b])), l = new Map(lokal.map((b) => [b.id, b])), hasil = [];
    terbaru.forEach((b) => { const x = l.get(b.id); if (x) hasil.push(lama.has(b.id) && sama(lama.get(b.id), x) ? b : x); else if (!lama.has(b.id)) hasil.push(b); });
    const ada = new Set(hasil.map((b) => b.id));
    lokal.forEach((x, i) => {
      if (ada.has(x.id) || (lama.has(x.id) && sama(lama.get(x.id), x))) return;
      let k = i - 1; while (k >= 0 && !ada.has(lokal[k].id)) k--;
      hasil.splice(k < 0 ? 0 : hasil.findIndex((b) => b.id === lokal[k].id) + 1, 0, x); ada.add(x.id);
    });
    return hasil;
  }
  const judulKini = () => E.judul.value.replace(/\s+/g, ' ').trim();
  function simpan() {
    clearTimeout(nanti); if (!E || (!kotor && !judulKotor)) return;
    const n = D.note(kini); let isi = null; if (!n) { kotor = judulKotor = false; return; }
    if (kotor) {
      kotor = false; tata(); const lokal = satuKosong() ? [] : baca(); isi = satukan(dasar, lokal, n.isi); dasar = lokal;
      besar = new TextEncoder().encode(JSON.stringify(isi)).length; if (JSON.stringify(isi) === JSON.stringify(n.isi)) isi = null;
    }
    const judul = judulKotor && judulKini() !== n.judul ? judulKini() : null; judulKotor = false;
    if (!isi && judul === null) return;
    D.ubah((S) => { const x = S.note.find((y) => y.id === kini); if (isi) x.isi = isi; if (judul !== null) x.judul = judul; }, { gabung: 'note-' + kini + '-' + langkah });
  }
  const jadwalkan = () => { clearTimeout(nanti); nanti = setTimeout(simpan, 400); };
  const langkahBaru = () => { simpan(); langkah++; awalLangkah = Date.now(); jenisKetik = ''; };

  /* Sesudah browser mengubah isi editor: rapikan paragraf yang berubah, kenali link, lalu jadwalkan simpan. */
  function sesudah() {
    kotor = true; jadwalkan(); E.isi.classList.toggle('kosong', satuKosong()); if (merangkai) return;
    tata(); let p = null, ubah = false;
    [...E.isi.children].forEach((x) => {
      const ada = tahu.get(x), html = x.innerHTML; if (ada && ada.html === html) return;
      const t = bacaBlok(x); if (rapi(x, t)) { tahu.set(x, { html, t }); return; }
      if (!ubah) { p = pilihan(); ubah = true; } isiBlok(x, t);
    });
    if (ubah && p) taruh(p);
    E.isi.classList.toggle('kosong', satuKosong()); tandaiAlat();
  }

  /* ---------- Alat teks ---------- */
  function gayakan(nama) {
    if (!E || !D.boleh()) return; fokus(); langkahBaru();
    if (nama === 'ul' || nama === 'ol') {
      const [a, , z] = urutan(pilihan()), x = [...E.isi.children].slice(a, z + 1), jadi = x.every((b) => b.dataset.j === nama) ? 'p' : nama;
      x.forEach((b) => { b.dataset.j = jadi; }); sesudah();
    } else { document.execCommand('styleWithCSS', false, false); document.execCommand(nama); sesudah(); }
    /* Tanpa teks terpilih, gaya baru berlaku untuk huruf berikutnya, jadi belum ada yang perlu disimpan. */
    langkahBaru(); tandaiAlat();
  }
  function tandaiAlat() {
    if (!E) return; const p = pilihan(), b = p && cari(p.a.id);
    E.alat.forEach((x, nama) => { let ya = false; if (b) ya = nama === 'ul' || nama === 'ol' ? b.dataset.j === nama : document.queryCommandState(nama); x.setAttribute('aria-pressed', String(ya)); });
  }

  /* ---------- Urungkan dan ulangi di dalam catatan ---------- */
  Nt.bisaUrung = () => !!kini && D.urungKena('note', kini);
  Nt.bisaUlang = () => !!kini && D.ulangKena('note', kini);
  function balik(ulang) {
    simpan(); if (!(ulang ? Nt.bisaUlang() : Nt.bisaUrung())) return;
    const lama = (D.note(kini) || {}).isi || [], dalam = document.activeElement === E.isi; langkah++;
    if (ulang) D.ulang(); else D.urung();
    const n = D.note(kini); if (!n) return; Nt.gambar(); if (!dalam) return;
    /* Kursor dipindah ke tempat yang baru saja berubah. */
    const l = new Map(lama.map((b) => [b.id, b])), b = n.isi.filter((x) => !l.has(x.id) || !sama(l.get(x.id), x)).pop();
    let t = null;
    if (b) { const baru = D.teksBlok(b.t), dulu = l.has(b.id) ? D.teksBlok(l.get(b.id).t) : ''; if (baru !== dulu || !l.has(b.id)) { let x = baru.length, y = dulu.length, sama0 = 0; while (sama0 < x && sama0 < y && baru[sama0] === dulu[sama0]) sama0++; while (x > sama0 && y > sama0 && baru[x - 1] === dulu[y - 1]) { x--; y--; } t = { id: b.id, n: x }; } }
    else { const ada = new Set(n.isi.map((x) => x.id)), i = lama.findIndex((x) => !ada.has(x.id)), x = n.isi[Math.max(0, i - 1)]; if (i >= 0 && x) t = { id: x.id, n: panjang(x.t) }; }
    if (t) taruh({ a: t, z: t }); else if (!pilihan()) fokus();
    tampakkan(); tandaiAlat();
  }
  Nt.urung = () => balik(false);
  Nt.ulang = () => balik(true);

  /* ---------- Tempel dan salin ---------- */
  const BLOK = /^(P|DIV|LI|H[1-6]|BLOCKQUOTE|PRE|TR|SECTION|ARTICLE|HEADER|FOOTER|MAIN|ASIDE|NAV|UL|OL|TABLE|TBODY|THEAD|TFOOT|DL|DT|DD|FIGURE|FIGCAPTION|ADDRESS|FORM|HR|DETAILS|SUMMARY)$/;
  const BUANG = /^(STYLE|SCRIPT|HEAD|META|LINK|TITLE|NOSCRIPT|TEMPLATE|IMG|SVG|MATH|VIDEO|AUDIO|IFRAME|OBJECT|EMBED|INPUT|BUTTON|SELECT|TEXTAREA|CANVAS)$/i;
  /* Mengambil teks, gaya, poin, dan link dari HTML mana pun. Yang lain dibuang. */
  function dariSimpul(akar, jenis) {
    const hasil = []; let b = null, j = jenis || 'p';
    const tutup = () => { if (!b) return; const p = b.p; if (!b.pre) { if (p.length) p[p.length - 1][0] = p[p.length - 1][0].trimEnd(); } const t = D.padat(p); if (t) { hasil.push({ j: b.j, t }); j = 'p'; } b = null; };
    const tulis = (s, g, pre) => {
      s = s.replace(/[\u200b\ufeff\r]/g, '');
      if (pre && s.includes('\n')) { s.split('\n').forEach((x, i) => { if (i) { if (b) tutup(); else hasil.push({ j: 'p', t: '' }); } if (x) tulis(x, g, true); }); return; }
      if (!pre) { s = s.replace(/[ \t\n\f]+/g, ' ').replace(/\u00a0/g, ' '); const a = b && b.p[b.p.length - 1]; if (!a || / $/.test(a[0])) s = s.trimStart(); } else s = s.replace(/\u00a0/g, ' ');
      if (!s) return; if (!b) b = { j, p: [], pre }; b.p.push([s, g]);
    };
    const telusur = (n, g, pre, li, a, dalam) => { if (dalam < 400) n.childNodes.forEach((c) => {
      if (c.nodeType === 3) { tulis(c.data, g, pre); return; }
      if (c.nodeType !== 1 || BUANG.test(c.nodeName)) return;
      if (c.nodeName === 'BR') { if (b && li) b.p.push(['\n', g]); else if (b) tutup(); else hasil.push({ j: 'p', t: '' }); return; }
      const gaya = (c.getAttribute('style') || ''), word = /mso-list:\s*l\d/i.test(gaya); if (/mso-list:\s*ignore/i.test(gaya) || /display:\s*none/i.test(gaya)) return;
      let g2 = gayaDari(c, g); if (/^H[1-6]$/.test(c.nodeName)) g2 |= 1; if (a || c.nodeName === 'A') g2 &= ~4;
      const pre2 = c.style && c.style.whiteSpace ? /pre/.test(c.style.whiteSpace) : pre || c.nodeName === 'PRE', blok = BLOK.test(c.nodeName), n0 = hasil.length;
      if (blok) tutup();
      if (c.nodeName === 'LI') j = c.parentNode && c.parentNode.nodeName === 'OL' ? 'ol' : 'ul';
      if (word) { const tanda = [...c.querySelectorAll('span')].find((x) => /mso-list:\s*ignore/i.test(x.getAttribute('style') || '')); j = tanda && /[0-9a-z]+[.)]/i.test(tanda.textContent) ? 'ol' : 'ul'; }
      const mulai = b ? b.p.length : 0; telusur(c, g2, pre2, li || c.nodeName === 'LI', a || c.nodeName === 'A', dalam + 1);
      if (c.nodeName === 'A') alamat(c, mulai, g);
      if (/^T[DH]$/.test(c.nodeName) && c.nextElementSibling && b) b.p.push(['\t', g]);
      if (blok) { tutup(); if (n0 === hasil.length && /^(P|DIV)$/.test(c.nodeName) && c.textContent.includes('\u00a0')) hasil.push({ j: 'p', t: '' }); }
      if (c.nodeName === 'LI' || word) j = 'p';
    }); };
    /* “Klik di sini” yang menautkan ke suatu alamat: alamatnya ditulis di belakangnya, supaya tidak hilang. */
    function alamat(c, mulai, g) {
      const url = LK.linkSah(c.getAttribute('href')); if (!url || !/^https?:/i.test(c.getAttribute('href')) || !b) return;
      const teks = b.p.slice(mulai).map((x) => x[0]).join(''), inti = (u) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), l = LK.cariLink(teks)[0];
      if (teks.trim() && !(l && inti(l.url) === inti(url))) b.p.push([' (' + url + ')', g]);
    }
    telusur(akar, 0, akar.nodeName === 'PRE', false, false, 0); tutup();
    while (hasil.length && !hasil[0].t) hasil.shift(); while (hasil.length && !hasil[hasil.length - 1].t) hasil.pop();
    return hasil;
  }
  const dariTeks = (s) => { const b = s.replace(/[\u200b\ufeff]/g, '').split(/\r\n?|\n/); while (b.length > 1 && !b[b.length - 1]) b.pop(); return b.join('') ? b.map((t) => ({ j: null, t })) : []; };

  function sisip(b) {
    if (besar + new TextEncoder().encode(JSON.stringify(b)).length + b.length * 30 > BATAS) { penuh(); return; }
    let p = fokus(); langkahBaru();
    if (!ciut(p)) { document.execCommand('delete'); sesudah(); p = pilihan() || fokus(); }
    const x = cari(p.a.id), jx = x.dataset.j, [kiri, kanan] = belah(bacaBlok(x), p.a.n), [awal, ...lain] = b, baru = [];
    /* Paragraf pertama menyambung ke tempat kursor, kecuali yang ditempel berupa poin dan barisnya sudah berisi. */
    if (!panjang(kiri)) { x.dataset.j = awal.j && awal.j !== 'p' ? awal.j : jx; isiBlok(x, awal.t); }
    else if (!awal.j || awal.j === 'p') isiBlok(x, sambung(kiri, awal.t));
    else { isiBlok(x, kiri); lain.unshift(awal); }
    let ujung = x; lain.forEach((y) => { const n = blokBaru({ id: idBlok(), j: y.j || jx, t: y.t }); ujung.after(n); ujung = n; baru.push(n); });
    const t = bacaBlok(ujung), n = panjang(t); if (panjang(kanan)) isiBlok(ujung, sambung(t, kanan));
    const k = { id: ujung.dataset.id, n }; taruh({ a: k, z: k }); sesudah(); langkahBaru(); tampakkan();
  }
  function sisipBaris() { /* Shift+Enter: baris baru di dalam poin atau paragraf yang sama */
    let p = pilihan(); if (!p) return; if (!ciut(p)) { document.execCommand('delete'); sesudah(); p = pilihan(); }
    const x = cari(p.a.id), [kiri, kanan] = belah(bacaBlok(x), p.a.n); isiBlok(x, sambung(kiri, '\n', kanan));
    const k = { id: p.a.id, n: p.a.n + 1 }; taruh({ a: k, z: k }); sesudah(); tampakkan();
  }
  const penuh = () => K.kabar('Catatan ini sudah sangat panjang. Lanjutkan di catatan baru.', { lama: 6000 });

  function salin(e) {
    const p = pilihan(); if (!p || ciut(p)) return; e.preventDefault();
    const [a, n, z, m] = urutan(p), semua = baca(), ambil = semua.slice(a, z + 1).map((b, i) => { let t = b.t; if (i === z - a) t = belah(t, m)[0]; if (!i) t = belah(t, n)[1]; return { j: b.j, t }; });
    const w = h('div'), pre = { style: { whiteSpace: 'pre-wrap', margin: '0' } }, simpul = (t) => simpulTeks(t, true).flatMap((s) => (s.nodeType === 3 && s.data.includes('\n') ? s.data.split('\n').flatMap((x, i) => (i ? [h('br'), x] : [x])) : [s]));
    let daftar = null, nomor = 0; for (let i = a; i > 0 && semua[i].j === 'ol' && semua[i - 1].j === 'ol'; i--) nomor++;
    const teks = ambil.map((b) => { nomor = b.j === 'ol' ? nomor + 1 : 0; return (ambil.length < 2 || b.j === 'p' ? '' : b.j === 'ul' ? '• ' : nomor + '. ') + D.teksBlok(b.t); }).join('\n');
    if (ambil.length < 2) w.append(h('span', { style: { whiteSpace: 'pre-wrap' } }, simpul(ambil[0].t)));
    else ambil.forEach((b) => { if (b.j === 'p') { daftar = null; w.append(h('p', pre, simpul(b.t))); return; } if (!daftar || daftar.nodeName !== b.j.toUpperCase()) { daftar = h(b.j); w.append(daftar); } daftar.append(h('li', pre, simpul(b.t))); });
    e.clipboardData.setData('text/html', w.innerHTML); e.clipboardData.setData('text/plain', teks);
    if (e.type === 'cut' && D.boleh()) { langkahBaru(); document.execCommand('delete'); sesudah(); langkahBaru(); }
  }

  /* ---------- Editor ---------- */
  function bangun(wadah) {
    const alat = new Map(ALAT.map(([id, nama, pintas, isi]) => [id, h('button.nt-aksi', { type: 'button', 'aria-label': nama, title: nama + ' (' + pintas + ')', 'aria-pressed': 'false', onMousedown: (e) => e.preventDefault(), onClick: () => gayakan(id) }, isi())]));
    const t = [...alat.values()], bilah = h('div.nt-alat', { role: 'toolbar', 'aria-label': 'Gaya teks' }, h('div.nt-alat-isi', null, t.slice(0, 4), h('span.nt-pisah'), t.slice(4)));
    const judul = h('textarea.nt-judul', { rows: '1', maxlength: '200', placeholder: 'Judul catatan', 'aria-label': 'Judul catatan', onInput: () => { if (/\n/.test(judul.value)) judul.value = judul.value.replace(/\s*\n\s*/g, ' '); tinggiJudul(); if (!judulKotor && !kotor) langkahBaru(); judulKotor = true; jadwalkan(); }, onKeydown: (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); const x = E.isi.firstElementChild, k = { id: x.dataset.id, n: 0 }; pilihAkhir = { a: k, z: k }; fokus(); } }, onBlur: () => { simpan(); layar(); }, onFocus: layar });
    const isi = h('div.nt-isi', { role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Isi catatan', data: { kosong: 'Tulis di sini. Link yang diketik langsung bisa diklik.' } });
    const gulir = h('div.nt-gulir', null, h('div.nt-kertas', null, judul, isi)), akar = h('div.nt', null, bilah, gulir);
    E = { akar, bilah, alat, judul, isi, gulir }; tahu = new WeakMap(); wadah.replaceChildren(akar);

    isi.addEventListener('beforeinput', sebelum);
    isi.addEventListener('input', sesudah);
    isi.addEventListener('compositionstart', () => { merangkai = true; });
    isi.addEventListener('compositionend', () => { merangkai = false; setTimeout(() => { if (!E || E.isi !== isi || merangkai) return; sesudah(); if (tunda) { tunda = false; Nt.gambar(); } }, 0); });
    isi.addEventListener('keydown', tekan);
    isi.addEventListener('paste', (e) => {
      e.preventDefault(); if (!D.boleh()) return; const c = e.clipboardData, html = c.getData('text/html');
      let b = html ? dariSimpul(new DOMParser().parseFromString(html, 'text/html').body) : []; if (!b.length) b = dariTeks(c.getData('text/plain'));
      if (b.length) sisip(b); else if (c.files.length) K.kabar('Catatan hanya menerima teks dan link, belum bisa gambar atau berkas.', { lama: 5000 });
    });
    isi.addEventListener('copy', salin); isi.addEventListener('cut', salin);
    ['dragstart', 'drop'].forEach((x) => isi.addEventListener(x, (e) => e.preventDefault()));
    isi.addEventListener('focus', () => { document.execCommand('defaultParagraphSeparator', false, 'div'); layar(); });
    isi.addEventListener('blur', () => { merangkai = false; simpan(); layar(); });
    /* Link dibuka dengan sekali klik atau ketuk. Di layar sentuh, ketukan pada link tidak memunculkan papan ketik. */
    isi.addEventListener('pointerdown', (e) => { jari = e.pointerType === 'touch'; });
    isi.addEventListener('mousedown', (e) => { if (jari && e.target.closest('a')) e.preventDefault(); });
    isi.addEventListener('click', (e) => { const a = e.target.closest('a'); if (!a) return; e.preventDefault(); if (jari || getSelection().isCollapsed) window.open(a.href, '_blank', 'noopener,noreferrer'); });
  }
  const tinggiJudul = () => { E.judul.style.height = 'auto'; E.judul.style.height = E.judul.scrollHeight + 'px'; };

  function sebelum(e) {
    const t = e.inputType, kiniMs = Date.now();
    if (t === 'historyUndo' || t === 'historyRedo') { e.preventDefault(); balik(t === 'historyRedo'); return; }
    if (t === 'insertOrderedList' || t === 'insertUnorderedList') { e.preventDefault(); gayakan(t === 'insertOrderedList' ? 'ol' : 'ul'); return; }
    if (/^(insertFromDrop|deleteByDrag|insertHorizontalRule|insertLink)$/.test(t) || (/^format/.test(t) && !/^format(Bold|Italic|Underline|StrikeThrough)$/.test(t))) { e.preventDefault(); return; }
    /* Satu langkah urungkan = ketikan sejenis tanpa jeda panjang. */
    const jenis = /^insert(Text|CompositionText|ReplacementText)$/.test(t) ? 'ketik' : /^delete/.test(t) ? 'hapus' : t;
    if (!merangkai && (jenis !== jenisKetik || kiniMs - akhirKetik > 1200 || kiniMs - awalLangkah > 8000)) { langkahBaru(); jenisKetik = jenis; } akhirKetik = kiniMs;
    if (/^insert/.test(t) && besar > BATAS && e.cancelable) { e.preventDefault(); penuh(); return; }
    const p = pilihan(); if (!p) return; const x = cari(p.a.id);
    if (t === 'insertLineBreak') { e.preventDefault(); sisipBaris(); return; }
    if (!ciut(p) || x.dataset.j === 'p' || !e.cancelable) return;
    /* Enter di poin kosong, atau hapus di awal poin: poinnya selesai, kembali jadi paragraf biasa. */
    if ((t === 'insertParagraph' && !panjang(bacaBlok(x))) || (/^delete.*Backward$/.test(t) && p.a.n === 0)) { e.preventDefault(); x.dataset.j = 'p'; sesudah(); }
  }
  function tekan(e) {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return; const k = e.key.toLowerCase();
    if (k === 'z' || k === 'y') { e.preventDefault(); e.stopPropagation(); balik(k === 'y' || e.shiftKey); }
    else if (e.shiftKey && (k === 'x' || e.code === 'Digit7' || e.code === 'Digit8')) { e.preventDefault(); gayakan(k === 'x' ? 'strikeThrough' : e.code === 'Digit7' ? 'ol' : 'ul'); }
  }
  document.addEventListener('selectionchange', () => { if (!E) return; const p = pilihan(); if (p) pilihAkhir = p; if (!merangkai) tandaiAlat(); });

  /* ---------- Menggambar ---------- */
  function pasang(isi) {
    if (!isi.length && satuKosong() && E.isi.firstChild) { dasar = []; return; }
    const mau = isi.length ? isi : [{ id: idBlok(), j: 'p', t: '' }], ada = new Map([...E.isi.children].map((x) => [x.dataset.id, x])), perlu = new Set(mau.map((b) => b.id)), p = pilihan(); let ubah = false;
    [...E.isi.childNodes].forEach((x) => { if (x.nodeType !== 1 || !perlu.has(x.dataset.id)) { x.remove(); ubah = true; } });
    let tempat = E.isi.firstChild;
    mau.forEach((b) => {
      let x = ada.get(b.id);
      if (!x) { x = blokBaru(b); ubah = true; }
      else { if (x.dataset.j !== b.j) x.dataset.j = b.j; if (JSON.stringify(bacaBlok(x)) !== JSON.stringify(b.t)) { isiBlok(x, b.t); ubah = true; } }
      if (x === tempat) tempat = tempat.nextSibling; else { E.isi.insertBefore(x, tempat); ubah = true; }
    });
    dasar = isi; if (ubah && p) taruh(p);
  }
  Nt.gambar = function () {
    const n = D.diNote(); if (!n) return;
    if (kini !== n.id || !E || !E.akar.isConnected) { Nt.tutup(); kini = n.id; bangun(document.getElementById('note')); }
    if (merangkai) { tunda = true; return; }
    if (kotor || judulKotor) simpan();
    const boleh = D.boleh(), kiniN = D.note(kini); if (!kiniN) return;
    E.isi.contentEditable = String(boleh); E.judul.readOnly = !boleh; E.bilah.hidden = !boleh; E.isi.dataset.kosong = boleh ? 'Tulis di sini. Link yang diketik langsung bisa diklik.' : 'Catatan ini masih kosong.';
    if (judulKini() !== kiniN.judul) E.judul.value = kiniN.judul; tinggiJudul();
    pasang(kiniN.isi); besar = new TextEncoder().encode(JSON.stringify(kiniN.isi)).length;
    E.isi.classList.toggle('kosong', satuKosong()); tandaiAlat();
  };
  Nt.terbuka = () => !!kini;
  Nt.tutup = function () {
    if (E) { simpan(); E.akar.remove(); }
    clearTimeout(nanti); kini = E = pilihAkhir = null; dasar = []; kotor = judulKotor = merangkai = tunda = false; besar = 0; layar();
  };

  /* Papan ketik HP menutupi separuh layar: tinggi halaman disesuaikan supaya bilah alat dan kursor tetap terlihat. */
  function layar() {
    const v = window.visualViewport, a = document.activeElement, mengetik = E && (a === E.isi || a === E.judul), tutupan = v ? innerHeight - v.height : 0, g = document.documentElement.style;
    if (!mengetik || !v || v.scale > 1.05 || tutupan < 120) { g.removeProperty('--tinggi-main'); return; }
    g.setProperty('--tinggi-main', Math.round(v.height) + 'px'); window.scrollTo(0, 0); requestAnimationFrame(tampakkan);
  }
  if (window.visualViewport) window.visualViewport.addEventListener('resize', layar);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') simpan(); });
  window.addEventListener('pagehide', () => simpan());

  /* ---------- Catatan ---------- */
  Nt.baru = function () {
    const id = D.ubah((S) => D.tambahNote(S)); if (!id) return;
    LK.app.buka('n:' + id); LK.app.gambarSekarang(); E.judul.focus();
  };
  Nt.hapus = function (id) {
    simpan(); const n = D.note(id); if (!n) return;
    K.yakin('Hapus catatan?', '“' + D.namaNote(n) + '” akan dihapus' + (D.adaTim() ? ' untuk semua orang di tim.' : '.'), 'Hapus catatan', () => {
      Nt.tutup(); D.ui.lokasi = 'semua'; D.ubah((S) => D.hapusNote(S, id)); K.kabarUrung('Catatan dihapus.');
    });
  };
})();
