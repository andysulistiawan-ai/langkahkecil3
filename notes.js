/* LangkahKecil: Notes.
   Satu papan berisi paling banyak delapan sticky note. Sticky note yang diklik terbuka sebagai lembar: jendela di laptop,
   layar penuh di HP. Lembarnya selalu menyimpan sendiri, jadi menutupnya dengan cara apa pun tidak menghilangkan tulisan.
   Isi catatan adalah deretan paragraf (div.nt-b) dengan jenis biasa, judul, poin, bernomor, atau checklist (lihat D.JENIS_BLOK). Yang disimpan hanya teks dan
   gayanya (lihat D.potong), bukan HTML, jadi tempelan dari situs lain tidak bisa membawa skrip atau tampilan asing.
   Link tidak disimpan khusus: alamat web di dalam teks dikenali sendiri setiap kali paragrafnya digambar. */
(function () {
  'use strict';
  const LK = window.LK, D = LK.data, K = LK.k, h = LK.h, ikon = LK.ikon;
  const Nt = (LK.note = {});
  const GAYA = { B: 1, STRONG: 1, I: 2, EM: 2, U: 4, INS: 4, S: 8, STRIKE: 8, DEL: 8 }, TAG = [[8, 's'], [4, 'u'], [2, 'i'], [1, 'b']];
  const BATAS = 150000; /* ukuran satu catatan; database menolak di atas 200.000 */
  const ALAT = [
    [['h', 'Judul bagian', 'Ctrl+Shift+1', () => h('span.nt-huruf-h', null, 'H')]],
    [['bold', 'Tebal', 'Ctrl+B', () => h('b', null, 'B')], ['italic', 'Miring', 'Ctrl+I', () => h('i', null, 'I')], ['underline', 'Garis bawah', 'Ctrl+U', () => h('u', null, 'U')], ['strikeThrough', 'Coret', 'Ctrl+Shift+X', () => h('s', null, 'S')], ['sorot', 'Warna sorot', 'Ctrl+Shift+H', () => h('span.nt-huruf-a', null, 'A')]],
    [['cl', 'Checklist', 'Ctrl+Shift+9', () => ikon('checklist', 21)], ['ul', 'Poin', 'Ctrl+Shift+8', () => ikon('poin', 20)], ['ol', 'Bernomor', 'Ctrl+Shift+7', () => ikon('nomor', 20)], ['naik', 'Naikkan satu tingkat', 'Shift+Tab', () => ikon('naikTingkat', 20)], ['masuk', 'Jadikan sub-poin', 'Tab', () => ikon('masuk', 20)]]
  ];
  const JENIS_ALAT = ['h', 'cl', 'ul', 'ol'];
  const PAKU = ['#d92d20', '#0063cc', '#15803d', '#7c3aed', '#ea580c', '#0f766e', '#db2777', '#ca8a04'], MIRING = [-1.4, 1.1, -.7, 1.5, .9, -1.2, 1.3, -.8];
  const SENTUH = window.matchMedia('(pointer: coarse)');

  let kini = null, E = null;            /* catatan yang terbuka, dan elemen lembarnya */
  let dasar = [], kotor = false;        /* isi terakhir yang sama dengan data; ada ketikan yang belum masuk ke data */
  let judulKotor = false, nanti = 0, besar = 0;
  let merangkai = false, tunda = false; /* papan ketik HP sedang merangkai kata: tulisannya jangan digambar ulang */
  let langkah = 0, awalLangkah = 0, akhirKetik = 0, jenisKetik = '';
  let pilihAkhir = null, jari = false, sorotAkhir = 1;
  let sorotNanti = null;                /* {id, n, w}: warna sorot untuk huruf berikutnya, dipilih tanpa teks terpilih */
  let tahu = new WeakMap();             /* paragraf → HTML dan isinya yang sudah diperiksa, supaya tidak dibaca berulang */

  const idBlok = () => Math.random().toString(36).slice(2, 9).padEnd(7, '0');
  const sama = (a, b) => a.j === b.j && JSON.stringify(a.t) === JSON.stringify(b.t);
  const panjang = (t) => D.teksBlok(t).length;
  const belah = (t, n) => { const a = [], b = []; D.potong(t).forEach(([s, g]) => { if (n >= s.length) a.push([s, g]); else { if (n > 0) a.push([s.slice(0, n), g]); b.push([s.slice(Math.max(0, n)), g]); } n -= s.length; }); return [D.padat(a), D.padat(b)]; };
  const sambung = (...t) => D.padat([].concat(...t.map(D.potong)));
  const daftar = (j) => !/^[ph]$/.test(j), daftarkah = (x) => !!x && daftar(x.dataset.j);
  const dasarJenis = (j) => D.jenis(j).replace('cx', 'cl');
  const bertingkat = (j, d) => D.jenis(j) + (d || '');

  /* ---------- Warna sorot ---------- */
  const uji = document.createElement('canvas').getContext('2d');
  /* Warna latar dari mana pun → nomor sorot terdekat, atau 0 bila bukan warna stabilo (abu-abu, putih, gelap, tembus). */
  function nomorSorot(warna) {
    uji.fillStyle = '#000000'; uji.fillStyle = warna; const s = uji.fillStyle, pas = D.SOROT.findIndex((x) => x[1] === s); if (pas >= 0) return pas + 1;
    if (s[0] !== '#') return 0; const [r, g, b] = [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), besarnya = Math.max(r, g, b), c = besarnya - Math.min(r, g, b);
    if (besarnya < 200 || c < 40) return 0; const sudut = ((besarnya === r ? (g - b) / c : besarnya === g ? 2 + (b - r) / c : 4 + (r - g) / c) * 60 + 360) % 360;
    return sudut < 20 || sudut >= 270 ? 4 : sudut < 75 ? 1 : sudut < 165 ? 2 : 3;
  }
  const denganSorot = (g, w) => (g & 15) | (w << 4);

  /* ---------- Paragraf: isi → layar ---------- */
  function simpulTeks(t, polos) {
    const teks = D.teksBlok(t), link = LK.cariLink(teks), simpul = []; let pos = 0, a = null, al = null;
    D.potong(t).forEach(([s, g]) => {
      while (s) {
        const l = link.find((x) => x.z > pos), dalam = l && pos >= l.a, n = l ? Math.min(s.length, (dalam ? l.z : l.a) - pos) : s.length;
        let e = document.createTextNode(s.slice(0, n)); TAG.forEach(([b, tag]) => { if (g & b) e = h(tag, null, e); });
        if (g >> 4) e = polos ? h('span', { style: { backgroundColor: D.SOROT[(g >> 4) - 1][1] } }, e) : h('mark', { data: { s: g >> 4 } }, e);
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
    g |= GAYA[e.nodeName] || 0; if (e.nodeName === 'MARK') g = denganSorot(g, +e.dataset.s || 1); const s = e.style; if (!s) return g;
    if (s.backgroundColor && !BLOK.test(e.nodeName)) g = denganSorot(g, nomorSorot(s.backgroundColor));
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
    if ([...x.querySelectorAll('*')].some((e) => (e.nodeName === 'A' ? !e.href : e.nodeName === 'BR' ? e.nextSibling || (e.parentNode !== x && teks) : e.nodeName === 'MARK' ? e.attributes.length !== 1 || !D.SOROT[e.dataset.s - 1] || e.parentNode.closest('mark') : !GAYA[e.nodeName] || e.attributes.length))) return false;
    const a = [...x.querySelectorAll('a')], l = LK.cariLink(teks);
    return a.length === l.length && l.every((y, i) => a[i].textContent === teks.slice(y.a, y.z) && a[i].href === y.url);
  }

  /* Memastikan isi editor selalu berupa paragraf dengan id unik, apa pun yang dilakukan browser saat mengetik atau menghapus. */
  function tata() {
    const ada = new Set(); let terakhir = null, bungkus = null;
    [...E.isi.childNodes].forEach((x) => {
      if (x.nodeType === 1 && x.nodeName === 'DIV' && x.dataset.id && !x.querySelector('div, p, ul, ol, li, h1, h2, h3, h4, table')) {
        bungkus = null;
        /* Paragraf hasil Enter: belum dicentang, dan sesudah judul kembali biasa. */
        if (ada.has(x.dataset.id)) { x.dataset.id = idBlok(); if (D.jenis(x.dataset.j) === 'cx') x.dataset.j = bertingkat('cl', D.dalam(x.dataset.j)); else if (x.dataset.j === 'h' && !panjang(bacaBlok(x))) x.dataset.j = 'p'; }
        ada.add(x.dataset.id);
        if (!D.JENIS_BLOK.includes(x.dataset.j)) x.dataset.j = 'p'; x.className = 'nt-b'; return;
      }
      if (x.nodeType === 1 && !GAYA[x.nodeName] && !/^(A|SPAN|FONT|BR|MARK)$/.test(x.nodeName)) {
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
  /* Seperti urutan(), tetapi pilihan yang berakhir tepat di awal sebuah baris (klik tiga kali, Shift+panah bawah) tidak menyertakan baris itu. */
  function terpilih(p) {
    let [a, n, z, m] = urutan(p); const x = E.isi.children; if (z > a && !m) { z--; m = panjang(bacaBlok(x[z])); }
    if ((a < z || n < m) && D.teksBlok(bacaBlok(x[z]))[m - 1] === '\n') m--;
    return [a, n, z, m];
  }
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
  const jadwalkan = () => { clearTimeout(nanti); nanti = setTimeout(simpan, 400); Nt.tulisStatus(); };
  const langkahBaru = () => { simpan(); langkah++; awalLangkah = Date.now(); jenisKetik = ''; };

  /* Sesudah browser mengubah isi editor: rapikan paragraf yang berubah, kenali link, lalu jadwalkan simpan. */
  function sesudah() {
    kotor = true; jadwalkan(); E.isi.classList.toggle('kosong', satuKosong()); if (merangkai) return;
    tata(); sorotKetikan(); let p = null, ubah = false;
    [...E.isi.children].forEach((x) => {
      const ada = tahu.get(x), html = x.innerHTML; if (ada && ada.html === html) return;
      const t = bacaBlok(x); if (rapi(x, t)) { tahu.set(x, { html, t }); return; }
      if (!ubah) { p = pilihan(); ubah = true; } isiBlok(x, t);
    });
    if (ubah && p) taruh(p);
    E.isi.classList.toggle('kosong', satuKosong()); tandaiAlat();
  }

  /* ---------- Judul dan daftar per baris ----------
     Satu paragraf bisa berisi beberapa baris (Shift+Enter atau hasil tempel). Alatnya hanya mengenai baris yang tersentuh
     kursor atau pilihan: baris itu dipisah jadi paragraf sendiri, baris lain tetap seperti semula. */
  const barisKe = (t, n) => D.teksBlok(t).slice(0, n).split('\n').length - 1;
  const perBaris = (t) => { const b = []; for (let i; (i = D.teksBlok(t).indexOf('\n')) >= 0;) { const [kiri, sisa] = belah(t, i); b.push(kiri); t = belah(sisa, 1)[1]; } return b.concat([t]); };
  /* Di dalam sebuah poin, tandanya hanya ada di baris pertama. */
  const jenisBaris = (j, k) => (k && daftar(j) ? 'p' : dasarJenis(j));
  function jeniskan(nama) {
    const p = pilihan(), [a, n, z, m] = terpilih(p), kena = [...E.isi.children].slice(a, z + 1).map((x, i) => { const t = bacaBlok(x); return { x, j: x.dataset.j, baris: perBaris(t), dari: i ? 0 : barisKe(t, n), sampai: a + i === z ? barisKe(t, m) : barisKe(t) }; });
    const lepas = kena.every((y) => y.baris.every((_, k) => k < y.dari || k > y.sampai || jenisBaris(y.j, k) === nama)), letak = new Map();
    const jadi = (j, k) => (lepas ? 'p' : nama === 'h' ? 'h' : jenisBaris(j, k) === nama ? j : bertingkat(nama, D.dalam(j)));
    kena.forEach(({ x, j, baris, dari, sampai }) => {
      const bagian = []; /* {j, isi: [nomor baris]} */
      baris.forEach((_, k) => {
        const akhir = bagian[bagian.length - 1];
        if (k >= dari && k <= sampai) bagian.push({ j: jadi(j, k), isi: [k] });
        else if (akhir && (k < dari || k > sampai + 1 || (daftar(j) && daftar(akhir.j)))) akhir.isi.push(k);
        else bagian.push({ j: k > sampai && daftar(j) ? 'p' : j, isi: [k] });
      });
      let ujung = x;
      bagian.forEach((b, i) => {
        const t = sambung(...b.isi.flatMap((k, u) => (u ? ['\n', baris[k]] : [baris[k]])));
        if (i) { const y = blokBaru({ id: idBlok(), j: b.j, t }); ujung.after(y); ujung = y; } else { x.dataset.j = b.j; if (bagian.length > 1) isiBlok(x, t); }
        let geserN = 0; b.isi.forEach((k) => { letak.set(x.dataset.id + ':' + k, { id: ujung.dataset.id, n: geserN }); geserN += panjang(baris[k]) + 1; });
      });
    });
    const pindah = (q) => { const y = kena.find((k) => k.x.dataset.id === q.id); if (!y) return q; let sisa = q.n, k = 0; while (k < y.baris.length - 1 && sisa > panjang(y.baris[k])) { sisa -= panjang(y.baris[k]) + 1; k++; } const l = letak.get(q.id + ':' + k); return { id: l.id, n: l.n + sisa }; };
    taruh({ a: pindah(p.a), z: pindah(p.z) }); sesudah();
  }

  /* ---------- Alat teks ---------- */
  function gayakan(nama) {
    if (!E || !D.boleh()) return;
    if (nama === 'sorot') { palet(E.palet.hidden); return; } palet(false);
    if (nama === 'masuk' || nama === 'naik') { fokus(); geser(nama === 'masuk' ? 1 : -1); return; }
    fokus(); langkahBaru();
    if (JENIS_ALAT.includes(nama)) jeniskan(nama);
    else { document.execCommand('styleWithCSS', false, false); document.execCommand(nama); sesudah(); }
    /* Tanpa teks terpilih, gaya baru berlaku untuk huruf berikutnya, jadi belum ada yang perlu disimpan. */
    langkahBaru(); tandaiAlat();
  }

  /* Warna sorot, w = nomor warna atau 0 untuk menghapus. */
  function warnai(x, n, m, w) {
    const [awal, akhir] = belah(bacaBlok(x), m), [kiri, tengah] = belah(awal, n);
    if (panjang(tengah)) isiBlok(x, sambung(kiri, D.padat(D.potong(tengah).map(([s, g]) => [s, denganSorot(g, w)])), akhir));
  }
  function sorotkan(w) {
    if (!E || !D.boleh()) return; const p = fokus(); palet(false); langkahBaru(); if (w) sorotAkhir = w;
    if (ciut(p)) { sorotNanti = { id: p.a.id, n: p.a.n, w }; tandaiAlat(); return; }
    const [a, n, z, m] = urutan(p); [...E.isi.children].slice(a, z + 1).forEach((x, i) => warnai(x, i ? 0 : n, a + i === z ? m : panjang(bacaBlok(x)), w));
    taruh(p); sesudah(); langkahBaru(); tandaiAlat();
  }
  /* Huruf yang baru diketik memakai warna yang dipilih sebelumnya. */
  function sorotKetikan() {
    const s = sorotNanti, p = pilihan(); if (!s || !p || !ciut(p) || p.a.id !== s.id || p.a.n <= s.n) return;
    sorotNanti = null; warnai(cari(s.id), s.n, p.a.n, s.w); taruh(p);
  }
  const sorotKini = () => { if (sorotNanti) return sorotNanti.w; const w = document.queryCommandValue('hiliteColor') || document.queryCommandValue('backColor'); uji.fillStyle = '#000000'; uji.fillStyle = w; return D.SOROT.findIndex((x) => x[1] === uji.fillStyle) + 1; };
  function palet(buka) {
    if (!E || E.palet.hidden === !buka) return; E.palet.hidden = !buka; const t = E.alat.get('sorot'); t.setAttribute('aria-expanded', String(buka)); if (!buka) return;
    const kiniW = sorotKini(), b = E.bilah.getBoundingClientRect(), k = t.getBoundingClientRect(); [...E.palet.children].forEach((x) => x.setAttribute('aria-pressed', String(!!kiniW && +x.dataset.s === kiniW)));
    E.palet.style.left = LK.jepit(k.left - b.left - 6, 6, Math.max(6, b.width - E.palet.offsetWidth - 6)) + 'px';
  }

  /* ---------- Sub-poin ----------
     Poin yang digeser membawa sub-poin di bawahnya. Sebuah poin paling jauh satu tingkat di dalam poin sebelumnya. */
  function rentangGeser(n) {
    const p = pilihan(); if (!p) return null; const x = E.isi.children; let [a, , z] = terpilih(p); while (a <= z && !daftarkah(x[a])) a++; if (a > z) return null;
    const d = (i) => D.dalam(x[i].dataset.j), batas = d(z); while (daftarkah(x[z]) && daftarkah(x[z + 1]) && d(z + 1) > batas) z++;
    const isi = [...x].slice(a, z + 1).filter(daftarkah);
    return (n > 0 ? d(a) < 2 && daftarkah(x[a - 1]) && d(a) <= d(a - 1) : isi.some((y) => D.dalam(y.dataset.j))) ? isi : null;
  }
  function geser(n) {
    if (!D.boleh()) return false; const isi = rentangGeser(n); if (!isi) return false;
    langkahBaru(); isi.forEach((x) => { x.dataset.j = bertingkat(x.dataset.j, LK.jepit(D.dalam(x.dataset.j) + n, 0, 2)); }); sesudah(); langkahBaru(); tandaiAlat(); return true;
  }

  /* ---------- Checklist ---------- */
  function centang(x) {
    if (!D.boleh()) return; langkahBaru(); const j = x.dataset.j; x.dataset.j = bertingkat(D.jenis(j) === 'cx' ? 'cl' : 'cx', D.dalam(j)); sesudah(); langkahBaru();
  }
  /* Kotak centang ada di jorokan sebelah kiri tulisannya. */
  function kotakCentang(e) {
    const x = D.boleh() && e.target.closest('.nt-b'); if (!x || dasarJenis(x.dataset.j) !== 'cl') return null;
    const r = x.getBoundingClientRect(), tepi = r.left + parseFloat(getComputedStyle(x).paddingLeft); return e.clientX < tepi - 1 && e.clientX > tepi - 42 && e.clientY < r.top + 40 ? x : null;
  }

  function tandaiAlat() {
    if (!E) return; const p = pilihan(), b = p && cari(p.a.id), jenis = b && jenisBaris(b.dataset.j, barisKe(bacaBlok(b), p.a.n));
    E.alat.forEach((x, nama) => {
      if (nama === 'masuk' || nama === 'naik') { x.setAttribute('aria-disabled', String(!b || !rentangGeser(nama === 'masuk' ? 1 : -1))); return; }
      x.setAttribute('aria-pressed', String(!!b && (JENIS_ALAT.includes(nama) ? jenis === nama : nama === 'sorot' ? !!sorotKini() : document.queryCommandState(nama))));
    });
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
    const tutup = () => { if (!b) return; const p = b.p; if (b.j === 'h') p.forEach((x) => { x[1] &= ~1; });
      const m = /^ul/.test(b.j) && p[0] && /^\s*(?:(☐|\[ ?\])|☑|☒|\[[xX]\])\s+/.exec(p[0][0]); if (m) { b.j = bertingkat(m[1] ? 'cl' : 'cx', D.dalam(b.j)); p[0][0] = p[0][0].slice(m[0].length); }
      if (!b.pre) { if (p.length) p[p.length - 1][0] = p[p.length - 1][0].trimEnd(); } const t = D.padat(p); if (t) { hasil.push({ j: b.j, t }); j = 'p'; } b = null; };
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
      let g2 = gayaDari(c, g); const judul = /^H[1-6]$/.test(c.nodeName) && !li; if (a || c.nodeName === 'A') g2 &= ~4;
      const pre2 = c.style && c.style.whiteSpace ? /pre/.test(c.style.whiteSpace) : pre || c.nodeName === 'PRE', blok = BLOK.test(c.nodeName), n0 = hasil.length;
      if (blok) tutup();
      if (judul) j = 'h'; if (c.nodeName === 'LI') j = jenisLi(c);
      if (word) { const tanda = [...c.querySelectorAll('span')].find((x) => /mso-list:\s*ignore/i.test(x.getAttribute('style') || '')); j = bertingkat(tanda && /[0-9a-z]+[.)]/i.test(tanda.textContent) ? 'ol' : 'ul', Math.min(2, (/\blevel(\d)/i.exec(gaya) || [0, 1])[1] - 1)); }
      const mulai = b ? b.p.length : 0; telusur(c, g2, pre2, li || c.nodeName === 'LI', a || c.nodeName === 'A', dalam + 1);
      if (c.nodeName === 'A') alamat(c, mulai, g);
      if (/^T[DH]$/.test(c.nodeName) && c.nextElementSibling && b) b.p.push(['\t', g]);
      if (blok) { tutup(); if (n0 === hasil.length && /^(P|DIV)$/.test(c.nodeName) && c.textContent.includes('\u00a0')) hasil.push({ j: 'p', t: '' }); }
      if (c.nodeName === 'LI' || word || judul) j = 'p';
    }); };
    /* Poin, nomor, atau checklist, dan seberapa dalam ia bersarang. */
    function jenisLi(c) {
      let d = -1; for (let e = c.parentNode; e && e !== akar.parentNode; e = e.parentNode) if (/^[OU]L$/.test(e.nodeName)) d++;
      const i = c.querySelector(':scope > input[type=checkbox], :scope > :is(p, label, div) > input[type=checkbox]'), cek = c.getAttribute('role') === 'checkbox' ? c.getAttribute('aria-checked') === 'true' : i ? i.hasAttribute('checked') : null;
      return bertingkat(cek === null ? (c.parentNode && c.parentNode.nodeName === 'OL' ? 'ol' : 'ul') : cek ? 'cx' : 'cl', LK.jepit(d, 0, 2));
    }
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

  /* Menghapus teks terpilih lewat datanya, bukan lewat browser, supaya huruf besar dan tebal dari judul tidak terbawa ke baris lain.
     baru = teks penggantinya, memakai gaya huruf pertama yang terpilih. */
  function hapusPilihan(p, baru) {
    const [a, n, z, m] = urutan(p), x = [...E.isi.children].slice(a, z + 1), awal = x[0], akhir = x[x.length - 1], [kiri, sisa] = belah(bacaBlok(awal), n), kanan = belah(bacaBlok(akhir), m)[1];
    const tuju = x.length > 1 && !panjang(kiri) && panjang(kanan) ? akhir : awal, semua = x.length > 1 && x.length === E.isi.children.length && !panjang(kiri) && !panjang(kanan);
    if (semua) tuju.dataset.j = 'p'; isiBlok(tuju, sambung(kiri, D.padat([[baru || '', (D.potong(sisa)[0] || [0, 0])[1]]]), kanan)); x.forEach((y) => { if (y !== tuju) y.remove(); });
    const k = { id: tuju.dataset.id, n: n + (baru || '').length }; taruh({ a: k, z: k }); sesudah(); return pilihan() || fokus();
  }
  function sisip(b) {
    if (besar + new TextEncoder().encode(JSON.stringify(b)).length + b.length * 30 > BATAS) { penuh(); return; }
    let p = fokus(); langkahBaru();
    if (!ciut(p)) p = hapusPilihan(p);
    const x = cari(p.a.id), jx = x.dataset.j, jLain = jx === 'h' ? 'p' : jx.replace('cx', 'cl'), [kiri, kanan] = belah(bacaBlok(x), p.a.n), [awal, ...lain] = b, baru = [];
    /* Paragraf pertama menyambung ke tempat kursor, kecuali yang ditempel berupa poin dan barisnya sudah berisi. */
    if (!panjang(kiri)) { x.dataset.j = awal.j && awal.j !== 'p' ? awal.j : jx; isiBlok(x, awal.t); }
    else if (!awal.j || awal.j === 'p') isiBlok(x, sambung(kiri, awal.t));
    else { isiBlok(x, kiri); lain.unshift(awal); }
    let ujung = x; lain.forEach((y) => { const n = blokBaru({ id: idBlok(), j: y.j || jLain, t: y.t }); ujung.after(n); ujung = n; baru.push(n); });
    const t = bacaBlok(ujung), n = panjang(t); if (panjang(kanan)) isiBlok(ujung, sambung(t, kanan));
    const k = { id: ujung.dataset.id, n }; taruh({ a: k, z: k }); sesudah(); langkahBaru(); tampakkan();
  }
  function sisipBaris() { /* Shift+Enter: baris baru di dalam poin atau paragraf yang sama */
    let p = pilihan(); if (!p) return; if (!ciut(p)) p = hapusPilihan(p);
    const x = cari(p.a.id), [kiri, kanan] = belah(bacaBlok(x), p.a.n); isiBlok(x, sambung(kiri, '\n', kanan));
    const k = { id: p.a.id, n: p.a.n + 1 }; taruh({ a: k, z: k }); sesudah(); tampakkan();
  }
  /* Enter. Sesudah judul baris barunya paragraf biasa, dan sesudah checklist yang dicentang baris barunya belum dicentang. */
  function pisah(x, n) {
    const [kiri, kanan] = belah(bacaBlok(x), n), j = x.dataset.j, depan = !panjang(kiri), baru = blokBaru({ id: idBlok(), j: j !== 'h' ? j.replace('cx', 'cl') : depan || !panjang(kanan) ? 'p' : 'h', t: depan ? '' : kanan });
    if (depan) x.before(baru); else { isiBlok(x, kiri); x.after(baru); }
    const k = { id: (depan ? x : baru).dataset.id, n: 0 }; taruh({ a: k, z: k }); sesudah(); tampakkan();
  }
  const penuh = () => K.kabar('Catatan ini sudah sangat panjang. Lanjutkan di catatan baru.', { lama: 6000 });

  function salin(e) {
    const p = pilihan(); if (!p || ciut(p)) return; e.preventDefault();
    const [a, n, z, m] = urutan(p), semua = baca(), ambil = semua.slice(a, z + 1).map((b, i) => { let t = b.t; if (i === z - a) t = belah(t, m)[0]; if (!i) t = belah(t, n)[1]; return { j: b.j, t }; });
    const w = h('div'), pre = { style: { whiteSpace: 'pre-wrap', margin: '0' } }, simpul = (t) => simpulTeks(t, true).flatMap((s) => (s.nodeType === 3 && s.data.includes('\n') ? s.data.split('\n').flatMap((x, i) => (i ? [h('br'), x] : [x])) : [s]));
    const nomor = D.nomorBlok(semua), KOTAK = { ul: '• ', cl: '☐ ', cx: '☑ ' };
    const teks = ambil.map((b, i) => (ambil.length < 2 || !D.dalam(b.j) ? '' : '   '.repeat(D.dalam(b.j))) + (ambil.length < 2 || /^[ph]$/.test(b.j) ? '' : KOTAK[D.jenis(b.j)] || nomor[a + i] + ' ') + D.teksBlok(b.t)).join('\n');
    if (ambil.length < 2) w.append(h('span', { style: { whiteSpace: 'pre-wrap' } }, simpul(ambil[0].t)));
    else {
      let tumpuk = []; /* daftar yang sedang terbuka, dari yang terluar */
      ambil.forEach((b) => {
        const j = D.jenis(b.j), d = D.dalam(b.j), tag = j === 'ol' ? 'ol' : 'ul', ujung = () => tumpuk[tumpuk.length - 1];
        if (j === 'p' || j === 'h') { tumpuk = []; w.append(h(j === 'h' ? 'h2' : 'p', pre, simpul(b.t))); return; }
        while (ujung() && (ujung().d > d || (ujung().d === d && ujung().tag !== tag))) tumpuk.pop();
        if (!ujung() || ujung().d < d) { const e = h(tag); (ujung() ? ujung().e.lastChild : w).append(e); tumpuk.push({ e, d, tag }); }
        ujung().e.append(h('li', pre, /^c/.test(j) ? KOTAK[j] : null, simpul(b.t)));
      });
    }
    e.clipboardData.setData('text/html', w.innerHTML); e.clipboardData.setData('text/plain', teks);
    if (e.type === 'cut' && D.boleh()) { langkahBaru(); hapusPilihan(p); langkahBaru(); }
  }

  /* ---------- Lembar catatan ---------- */
  function bangun() {
    const alat = new Map(ALAT.flat().map(([id, nama, pintas, isi]) => [id, h('button.nt-aksi', { type: 'button', 'aria-label': nama, title: nama + ' (' + pintas + ')', 'aria-pressed': 'false', onMousedown: (e) => e.preventDefault(), onClick: () => gayakan(id) }, isi())]));
    ['naik', 'masuk'].forEach((x) => alat.get(x).removeAttribute('aria-pressed')); alat.get('sorot').setAttribute('aria-expanded', 'false');
    const pal = h('div.nt-palet', { role: 'group', 'aria-label': 'Warna sorot', hidden: true, onMousedown: (e) => e.preventDefault() }, D.SOROT.map(([nama, warna], i) => h('button.nt-warna', { type: 'button', 'aria-label': 'Sorot ' + nama.toLowerCase(), title: nama, data: { s: i + 1 }, style: { '--w': warna }, onClick: () => sorotkan(i + 1) })), h('button.nt-warna.tanpa', { type: 'button', 'aria-label': 'Hapus sorot', title: 'Hapus sorot', data: { s: 0 }, onClick: () => sorotkan(0) }));
    const riwayat = [['urung', 'Urungkan', 'Ctrl+Z'], ['ulang', 'Ulangi', 'Ctrl+Shift+Z']].map(([id, nama, pintas]) => h('button.nt-aksi', { type: 'button', 'aria-label': nama, title: nama + ' (' + pintas + ')', onMousedown: (e) => e.preventDefault(), onClick: () => Nt[id]() }, ikon(id, 20)));
    const lajur = h('div.nt-alat-isi', { onScroll: () => { palet(false); lanjut(); } }, h('div.nt-grup.riwayat', null, riwayat), ALAT.map((g, i) => h('div.nt-grup' + (i === 2 ? '.daftar' : ''), null, g.map(([id]) => alat.get(id)))));
    const bilah = h('div.nt-alat', { role: 'toolbar', 'aria-label': 'Gaya teks', onMousedown: (e) => e.preventDefault() }, lajur, pal);
    /* Di HP alatnya lebih panjang dari layar: bayangan di tepi kanan menandai masih ada lanjutannya. */
    const lanjut = () => bilah.classList.toggle('lanjut', lajur.scrollWidth - lajur.clientWidth - lajur.scrollLeft > 6);
    const judul = h('textarea.nt-judul', { rows: '1', maxlength: '200', placeholder: 'Judul catatan', 'aria-label': 'Judul catatan', onInput: () => { if (/\n/.test(judul.value)) judul.value = judul.value.replace(/\s*\n\s*/g, ' '); tinggiJudul(); if (!judulKotor && !kotor) langkahBaru(); judulKotor = true; jadwalkan(); }, onKeydown: (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); const x = E.isi.firstElementChild, k = { id: x.dataset.id, n: 0 }; pilihAkhir = { a: k, z: k }; fokus(); } }, onBlur: () => { simpan(); layar(); }, onFocus: layar });
    const isi = h('div.nt-isi', { role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Isi catatan', data: { kosong: 'Tulis di sini. Link yang diketik langsung bisa diklik.' } });
    const gulir = h('div.nt-gulir', { onFocusin: () => bukaCat(false) }, h('div.nt-kertas', null, judul, isi));
    /* Baris atas: warna kertas, status simpan, lalu tombolnya. Di HP warna ada di balik satu tombol dan “Selesai” menggantikan silang. */
    const cat = h('div.nt-cat', { role: 'radiogroup', 'aria-label': 'Warna sticky note', onMousedown: (e) => e.preventDefault() }, D.WARNA_NOTE.map(([w, nama]) => h('button.nt-warna', { type: 'button', role: 'radio', 'aria-label': nama, title: nama, data: { warna: w }, style: { '--w': w }, onClick: () => ubahWarna(w) }, ikon('cek', 15))));
    const status = h('span.nt-status'), tombol = (kelas, nama, ik, aksi, o) => h('button.tombol-ikon' + kelas, Object.assign({ type: 'button', 'aria-label': nama, title: nama, onClick: aksi }, o), ikon(ik, 20));
    const unduhan = () => [{ label: 'Unduh PDF', ikon: 'unduh', aksi: () => Nt.unduh(kini, 'pdf') }, { label: 'Unduh gambar (PNG)', ikon: 'gambar', aksi: () => Nt.unduh(kini, 'png') }];
    const bukaMenu = (isi) => (e) => { simpan(); const n = D.note(kini); if (!n.judul && !n.isi.length) isi[0].mati = isi[1].mati = true; K.menu(e.currentTarget, isi, { kanan: true }); };
    const tombolCat = tombol('.kecil-saja', 'Warna sticky note', 'cat', () => bukaCat(cat.classList.contains('tutup')), { 'aria-expanded': 'false', onMousedown: (e) => e.preventDefault() });
    const atas = h('div.nt-atas', null, tombol('.nt-kembali.kecil-saja', 'Kembali ke papan', 'kembali', () => Nt.tutup()), cat, status,
      h('div.nt-kanan', null, tombolCat,
        h('button.tombol.lebar-saja', { type: 'button', 'aria-haspopup': 'menu', data: { jangkar: 'unduh-note' }, onClick: (e) => bukaMenu(unduhan())(e) }, ikon('unduh', 17), 'Unduh'),
        D.boleh() && tombol('.lebar-saja', 'Hapus catatan', 'hapus', () => Nt.hapus(kini)),
        tombol('.kecil-saja', 'Menu catatan', 'titik', (e) => bukaMenu(unduhan().concat(D.boleh() ? ['-', { label: 'Hapus catatan', ikon: 'hapus', bahaya: true, aksi: () => Nt.hapus(kini) }] : []))(e), { 'aria-haspopup': 'menu', data: { jangkar: 'menu-note' } }),
        tombol('.lebar-saja', 'Tutup', 'tutup', () => Nt.tutup()),
        h('button.tombol.nt-selesai.kecil-saja', { type: 'button', onClick: () => Nt.tutup() }, ikon('cek', 17), 'Selesai')));
    const kertas = h('div.nt', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Catatan', tabindex: '-1' }, h('span.paku', { 'aria-hidden': 'true' }), atas, bilah, gulir);
    const akar = h('div.lembar', null, h('div.lembar-tirai', { onClick: () => Nt.tutup() }), kertas);
    E = { akar, kertas, cat, tombolCat, status, riwayat, bilah, alat, palet: pal, judul, isi, gulir }; tahu = new WeakMap(); bukaCat(false);
    document.body.append(akar); diam(true); if (window.ResizeObserver) new ResizeObserver(lanjut).observe(lajur);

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
    isi.addEventListener('mousedown', (e) => { if ((jari && e.target.closest('a')) || kotakCentang(e)) e.preventDefault(); });
    isi.addEventListener('click', (e) => { const c = kotakCentang(e); if (c) { e.preventDefault(); centang(c); return; } const a = e.target.closest('a'); if (!a) return; e.preventDefault(); if (jari || getSelection().isCollapsed) window.open(a.href, '_blank', 'noopener,noreferrer'); });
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
    if (!e.cancelable) return;
    if (p.a.id !== p.z.id && /^(delete|insert(Text|Paragraph)$)/.test(t)) { e.preventDefault(); const k = hapusPilihan(p, t === 'insertText' ? e.data : ''); if (t === 'insertParagraph') pisah(cari(k.a.id), k.a.n); tampakkan(); return; }
    if (!ciut(p) || x.dataset.j === 'p') return;
    /* Enter di poin kosong, atau hapus di awal poin: naik satu tingkat, dan di tingkat teratas kembali jadi paragraf biasa. */
    const j = x.dataset.j, d = D.dalam(j);
    if ((t === 'insertParagraph' && !panjang(bacaBlok(x))) || (/^delete.*Backward$/.test(t) && p.a.n === 0)) { e.preventDefault(); x.dataset.j = d ? bertingkat(j, d - 1) : 'p'; sesudah(); }
    else if (t === 'insertParagraph' && (j === 'h' || D.jenis(j) === 'cx')) { e.preventDefault(); pisah(x, p.a.n); }
  }
  const PINTAS = { Digit1: 'h', Digit7: 'ol', Digit8: 'ul', Digit9: 'cl', KeyX: 'strikeThrough' };
  function tekan(e) {
    if (e.isComposing) return; const p = pilihan(), b = p && cari(p.a.id);
    if (e.key === 'Escape') { if (!E.palet.hidden) { e.stopPropagation(); palet(false); } return; }
    /* Tab hanya dipakai di dalam poin. Di paragraf biasa, dan Shift+Tab di tingkat teratas, fokusnya pindah seperti biasa. */
    if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey) { if (daftarkah(b) && (geser(e.shiftKey ? -1 : 1) || !e.shiftKey)) e.preventDefault(); return; }
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return; const k = e.key.toLowerCase();
    if (k === 'z' || k === 'y') { e.preventDefault(); e.stopPropagation(); balik(k === 'y' || e.shiftKey); }
    else if (k === 'enter' && b && dasarJenis(b.dataset.j) === 'cl') { e.preventDefault(); centang(b); }
    else if (e.shiftKey && e.code === 'KeyH') { e.preventDefault(); sorotkan(sorotKini() === sorotAkhir ? 0 : sorotAkhir); }
    else if (e.shiftKey && PINTAS[e.code]) { e.preventDefault(); gayakan(PINTAS[e.code]); }
  }
  document.addEventListener('pointerdown', (e) => { if (E && !E.palet.hidden && !E.palet.contains(e.target) && !E.alat.get('sorot').contains(e.target)) palet(false); });
  document.addEventListener('selectionchange', () => { if (!E) return; const p = pilihan(); if (p) pilihAkhir = p; if (merangkai) return; if (sorotNanti && !(p && ciut(p) && p.a.id === sorotNanti.id && p.a.n === sorotNanti.n)) sorotNanti = null; tandaiAlat(); });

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
  function gambarLembar() {
    if (merangkai) { tunda = true; return; }
    if (kotor || judulKotor) simpan();
    const boleh = D.boleh(), n = D.note(kini); if (!n || !E) return;
    E.isi.contentEditable = String(boleh); E.judul.readOnly = !boleh; E.bilah.hidden = E.cat.hidden = E.tombolCat.hidden = !boleh; E.isi.dataset.kosong = boleh ? 'Tulis di sini. Link yang diketik langsung bisa diklik.' : 'Catatan ini masih kosong.';
    warnaKertas(E.akar, n); [...E.cat.children].forEach((x) => x.setAttribute('aria-checked', String(x.dataset.warna === n.warna)));
    if (judulKini() !== n.judul) E.judul.value = n.judul; tinggiJudul();
    pasang(n.isi); besar = new TextEncoder().encode(JSON.stringify(n.isi)).length;
    E.isi.classList.toggle('kosong', satuKosong()); tandaiAlat(); Nt.tulisStatus();
    [Nt.bisaUrung(), Nt.bisaUlang()].forEach((bisa, i) => E.riwayat[i].setAttribute('aria-disabled', String(!bisa)));
  }
  function ubahWarna(w) {
    if (!D.boleh() || D.note(kini).warna === w) return; langkahBaru();
    D.ubah((S) => { S.note.find((x) => x.id === kini).warna = w; }); langkahBaru(); Nt.gambar();
  }
  function bukaCat(buka) { if (!E && buka) return; E.cat.classList.toggle('tutup', !buka); E.tombolCat.setAttribute('aria-expanded', String(buka)); }
  /* Selama lembar terbuka, halaman di belakangnya tidak bisa diklik atau dijangkau dengan Tab. */
  const diam = (ya) => ['sisi'].map((x) => document.getElementById(x)).concat(document.querySelector('main')).forEach((x) => { x.inert = ya; });
  Nt.tulisStatus = function () {
    if (!E) return; const s = LK.tim.saya ? LK.tim.status() : null, sibuk = kotor || judulKotor || (s && s.menunggu && !s.putus);
    E.status.textContent = !D.boleh() ? 'Hanya melihat' : sibuk ? 'Menyimpan…' : s && s.putus ? 'Tersimpan di perangkat ini' : 'Tersimpan'; E.status.classList.toggle('sibuk', !!sibuk);
  };

  /* Tombol Kembali di HP (dan di browser) menutup lembar, bukan meninggalkan aplikasi.
     0: tidak ada langkah tambahan di riwayat browser, 1: ada, 2: sedang dilepas. */
  let sejarah = 0, masukNanti = null, pulihkan = (history.state || {}).lkNote || null;
  const masukSejarah = (id) => { if (sejarah === 2) { masukNanti = id; return; } if (sejarah === 1) history.replaceState({ lkNote: id }, ''); else history.pushState({ lkNote: id }, ''); sejarah = 1; };
  window.addEventListener('popstate', (e) => {
    if (sejarah === 2) { sejarah = 0; if (masukNanti && kini) masukSejarah(masukNanti); masukNanti = null; }
    else if (sejarah === 0 && (e.state || {}).lkNote) { const n = D.S && D.note(e.state.lkNote), p = D.S && D.diPapan(); if (n && p && n.papan === p.id) Nt.buka(n.id, true); } /* tombol Maju */
    else if (sejarah === 1) { sejarah = 0; if (document.querySelector('dialog[open]')) document.querySelector('dialog[open]').close(); K.tutupPopover(false); Nt.tutup(); }
  });

  Nt.buka = function (id, dariSejarah) {
    const n = D.note(id); if (!n || kini === id) return; if (kini) Nt.tutup();
    K.tutupPopover(false); K.tutupTip(); kini = id; bangun(); if (dariSejarah) sejarah = 1; else masukSejarah(id);
    gambarLembar(); if (D.boleh() && !n.judul && !n.isi.length) E.judul.focus({ preventScroll: true }); else E.kertas.focus({ preventScroll: true });
  };
  Nt.terbuka = () => !!kini;
  Nt.unduh = (id, jenis) => { simpan(); return LK.ekspor.note(id, jenis); };
  Nt.tutup = function () {
    pulihkan = null; if (!E) return; simpan(); const id = kini, x = E.akar;
    clearTimeout(nanti); kini = E = pilihAkhir = sorotNanti = null; dasar = []; kotor = judulKotor = merangkai = tunda = false; besar = 0; x.remove(); diam(false); layar();
    if (sejarah === 1) { sejarah = 2; history.back(); }
    const p = D.diPapan(); if (!p) return; gambarPapan(p);
    const nota = !SENTUH.matches && document.querySelector('[data-fokus="nota-' + CSS.escape(id) + '"]'); if (nota) nota.focus({ preventScroll: true });
  };

  /* ---------- Papan ---------- */
  /* Warna paku dan kemiringan kertas berasal dari id catatan, jadi tetap sama walau urutannya diubah. Di satu papan pakunya tidak ada yang kembar. */
  const acak = (id) => { let n = 7; for (const c of id) n = (n * 31 + c.charCodeAt(0)) >>> 0; return n; };
  function paku(n) {
    const pakai = new Set(); let hasil = 0;
    D.notePapan(n.papan).slice().sort((a, b) => a.dibuat - b.dibuat || (a.id < b.id ? -1 : 1)).forEach((x) => { let w = acak(x.id) % PAKU.length; for (let i = 0; i < PAKU.length && pakai.has(w); i++) w = (w + 3) % PAKU.length; pakai.add(w); if (x.id === n.id) hasil = w; });
    return PAKU[hasil];
  }
  function warnaKertas(x, n) { [['--k', n.warna], ['--k2', LK.warna.tua(n.warna)], ['--l', LK.warna.campur(n.warna, '#ffffff', .72)], ['--p', paku(n)], ['--r', MIRING[(acak(n.id) >>> 4) % 8] + 'deg']].forEach(([k, v]) => x.style.setProperty(k, v)); }
  function nota(n) {
    const r = D.ringkasNote(n);
    const x = h('div.pn-nota' + (r.judul ? '' : '.kosong'), { role: 'button', tabindex: '0', 'aria-label': (r.judul || 'Catatan kosong') + (r.total ? ', ' + r.beres + ' dari ' + r.total + ' beres' : ''), data: { id: n.id, fokus: 'nota-' + n.id }, onClick: () => Nt.buka(n.id), onKeydown: (e) => tombolNota(e, n) },
      h('span.paku'), h('strong', null, r.judul || (D.boleh() ? 'Tulis catatan' : 'Kosong')), r.isi && h('span.pn-cuplik', null, r.isi), r.total > 0 && h('span.pn-cek' + (r.beres === r.total ? '.beres' : ''), null, ikon('checklist', 16), r.beres + '/' + r.total));
    warnaKertas(x, n); x.addEventListener('pointerdown', (e) => angkat(e, x, n)); return x;
  }
  function gambarPapan(p) {
    const w = document.getElementById('note'), lama = w.firstElementChild, y = lama && lama.dataset.id === p.id ? lama.scrollTop : 0, daftar = D.notePapan(p.id), penuh = daftar.length >= D.MAKS_NOTE;
    const x = h('div.pn', { data: { id: p.id, tema: p.tema } }, h('div.pn-papan', null, h('div.pn-kisi', { role: 'group', 'aria-label': 'Papan ' + p.nama }, daftar.map(nota),
      D.boleh() && !penuh && h('button.pn-tambah', { type: 'button', data: { fokus: 'tambah-note' }, onClick: () => Nt.tambah(p.id) }, ikon('tambah', 26), 'Tambah catatan'))),
      penuh && D.boleh() && h('p.pn-penuh', null, h('span', null, 'Papan ini sudah penuh, ' + D.MAKS_NOTE + ' catatan.'), h('button.tombol', { type: 'button', data: { fokus: 'papan-lagi' }, onClick: () => Nt.baru() }, ikon('tambah', 17), 'Buat papan baru')));
    w.replaceChildren(x); x.scrollTop = y;
  }
  Nt.gambar = function () {
    const p = D.diPapan(); if (!p) return;
    if (kini && (D.note(kini) || {}).papan !== p.id) { const hilang = !D.note(kini); kotor = judulKotor = false; Nt.tutup(); if (hilang) K.kabar('Catatan ini baru saja dihapus.'); }
    gambarPapan(p); if (kini) gambarLembar();
    /* Halaman dimuat ulang saat sebuah catatan sedang terbuka (sering terjadi di HP): lanjutkan dari situ. */
    if (pulihkan && !kini) { const n = D.note(pulihkan); if (n && n.papan === p.id) Nt.buka(n.id, true); } pulihkan = null;
  };

  /* Menyusun ulang: seret dengan mouse, tahan lalu geser di HP, atau Alt + panah. */
  function tombolNota(e, n) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); Nt.buka(n.id); return; }
    const kolom = getComputedStyle(e.currentTarget.parentNode).gridTemplateColumns.split(' ').length, d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -kolom, ArrowDown: kolom }[e.key]; if (!e.altKey || !d || !D.boleh()) return;
    e.preventDefault(); const ids = D.notePapan(n.papan).map((x) => x.id), i = ids.indexOf(n.id), j = i + d; if (j < 0 || j >= ids.length) return;
    ids.splice(j, 0, ids.splice(i, 1)[0]); D.ubah((S) => D.urutkanNote(S, n.papan, ids));
  }
  function angkat(e, el, n) {
    const kisi = el.parentNode, gulir = el.closest('.pn'); let hantu = null, dx = 0, dy = 0;
    const urutan = () => [...kisi.querySelectorAll('.pn-nota')].map((x) => x.dataset.id), awal = urutan();
    const rapikan = () => { hantu.remove(); el.classList.remove('diangkat'); };
    LK.seret(e, {
      gulir,
      mulai: (x, y) => {
        const r = el.getBoundingClientRect(), w = el.offsetWidth, t = el.offsetHeight; dx = x - r.left - (r.width - w) / 2; dy = y - r.top - (r.height - t) / 2;
        hantu = el.cloneNode(true); hantu.classList.add('hantu'); ['data-id', 'data-fokus', 'tabindex'].forEach((a) => hantu.removeAttribute(a)); hantu.style.width = w + 'px'; hantu.style.height = t + 'px';
        document.body.append(hantu); el.classList.add('diangkat');
      },
      gerak: (x, y) => {
        hantu.style.transform = 'translate(' + (x - dx) + 'px,' + (y - dy) + 'px) rotate(3deg)';
        const di = document.elementFromPoint(x, y), s = di && di.closest('.pn-nota, .pn-tambah'); if (!s || s === el || s.parentNode !== kisi) return;
        const semua = [...kisi.children]; if (s.matches('.pn-tambah')) kisi.insertBefore(el, s); else kisi.insertBefore(el, semua.indexOf(s) > semua.indexOf(el) ? s.nextSibling : s);
      },
      lepas: () => { const ids = urutan(); rapikan(); if (ids.join() !== awal.join()) D.ubah((S) => D.urutkanNote(S, n.papan, ids)); },
      batal: () => { rapikan(); const p = D.papan(n.papan); if (p) gambarPapan(p); }
    });
  }

  /* Papan ketik HP menutupi separuh layar: tinggi halaman disesuaikan supaya bilah alat dan kursor tetap terlihat. */
  function layar() {
    const v = window.visualViewport, a = document.activeElement, mengetik = E && (a === E.isi || a === E.judul), tutupan = v ? innerHeight - v.height : 0, g = document.documentElement.style;
    if (!mengetik || !v || v.scale > 1.05 || tutupan < 120) { g.removeProperty('--tinggi-main'); g.removeProperty('--atas-main'); return; }
    g.setProperty('--tinggi-main', Math.round(v.height) + 'px'); window.scrollTo(0, 0); g.setProperty('--atas-main', Math.round(v.offsetTop) + 'px'); tampakkan(); requestAnimationFrame(tampakkan);
  }
  if (window.visualViewport) window.visualViewport.addEventListener('resize', layar);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') simpan(); });
  window.addEventListener('pagehide', () => simpan());

  /* ---------- Membuat dan menghapus ---------- */
  Nt.baru = function () {
    const id = D.ubah((S) => D.tambahPapan(S)); if (!id) return;
    LK.app.buka('n:' + id); LK.app.gambarSekarang(); if (!SENTUH.matches) LK.app.ubahNamaPapan();
  };
  Nt.tambah = function (papan) {
    const id = D.ubah((S) => D.tambahNote(S, papan)); if (id === undefined) return;
    if (!id) { K.kabar('Papan ini sudah penuh. Buat papan baru untuk catatan berikutnya.'); return; }
    Nt.buka(id);
  };
  Nt.hapus = function (id) {
    simpan(); const n = D.note(id); if (!n) return;
    const buang = () => { if (kini === id) Nt.tutup(); D.ubah((S) => D.hapusNote(S, id)); K.kabarUrung('Catatan dihapus.'); };
    if (!n.judul && !n.isi.length) { buang(); return; }
    K.yakin('Hapus catatan?', '“' + D.namaNote(n) + '” akan dihapus' + (D.adaTim() ? ' untuk semua orang di tim.' : '.'), 'Hapus catatan', buang);
  };
  Nt.hapusPapan = function (id) {
    const p = D.papan(id), n = D.notePapan(id).filter((x) => x.judul || x.isi.length).length; if (!p) return;
    K.yakin('Hapus papan?', '“' + p.nama + '”' + (n ? ' beserta ' + n + ' catatan di dalamnya' : '') + ' akan dihapus' + (D.adaTim() ? ' untuk semua orang di tim.' : '.'), 'Hapus papan', () => { D.ui.lokasi = 'semua'; D.ubah((S) => D.hapusPapan(S, id)); K.kabarUrung('Papan dihapus.'); });
  };
})();
