/* LangkahKecil: tawaran memasang ke layar utama HP, salinan kerangka untuk offline (sw.js), dan kabar versi baru. */
(function () {
  'use strict';
  const LK = window.LK, K = LK.k, h = LK.h, ikon = LK.ikon, P = (LK.pasang = {});
  const KUNCI = 'langkahkecil.pasang', JEDA = 14 * 864e5, VERSI = (/v=(\d+)/.exec(document.currentScript.src) || [])[1];
  const web = /^https?:$/.test(location.protocol), el = document.getElementById('pasang');
  const terpasang = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)').matches || navigator.standalone === true;
  /* iPhone dan iPad tidak punya tombol pasang otomatis; pemakai diberi tahu caranya. Browser di dalam aplikasi lain tidak bisa. */
  const apel = (/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) && !/FBAN|FBAV|Instagram|Line\/|MicroMessenger/i.test(navigator.userAgent);
  const hp = () => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
  let tawaran = null;

  const ditunda = () => { try { return Date.now() - (+localStorage.getItem(KUNCI) || 0) < JEDA; } catch (e) { return false; } };
  const tinggi = () => document.documentElement.style.setProperty('--tinggi-pasang', el.hidden ? '0px' : el.offsetHeight + 'px');
  const tutup = () => { el.hidden = true; el.replaceChildren(); tinggi(); };
  const nanti = () => { try { localStorage.setItem(KUNCI, String(Date.now())); } catch (e) { /* diblokir */ } tutup(); };

  P.bisa = () => web && !terpasang() && (!!tawaran || apel);
  P.mulai = async function () {
    if (!tawaran) { caraApel(); return; }
    const t = tawaran; tawaran = null; t.prompt();
    if ((await t.userChoice).outcome === 'accepted') tutup(); else nanti();
  };
  function caraApel() {
    K.dialog('Pasang di layar utama', [h('ol.langkah-pasang', null,
      h('li', null, h('span', null, 'Ketuk tombol Bagikan ', ikon('bagikan', 20), ' di bilah browser.')),
      h('li', null, h('span', null, 'Gulir, lalu pilih ', h('b', null, 'Tambah ke Layar Utama'), ' (Add to Home Screen).')),
      h('li', null, h('span', null, 'Ketuk ', h('b', null, 'Tambah'), '. Ikon LangkahKecil muncul di layar utama.'))),
    h('p.petunjuk', null, 'Saat dibuka pertama kali dari ikonnya, masuk sekali lagi dengan akun Anda.')], [{ label: 'Mengerti', utama: true, aksi: nanti }]);
  }
  function tampil() {
    if (!P.bisa() || !hp() || ditunda() || !el.hidden) return;
    el.replaceChildren(h('img', { src: 'aset/ikon-192.png', alt: '', width: '46', height: '46' }),
      h('div', null, h('strong', null, 'Pasang di HP ini'), h('p', null, 'Buka dari layar utama')),
      h('button.tombol.utama', { type: 'button', onClick: P.mulai }, 'Pasang'), h('button.tombol-ikon', { type: 'button', 'aria-label': 'Nanti saja', onClick: nanti }, ikon('tutup')));
    el.hidden = false; tinggi();
  }
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); tawaran = e; tampil(); });
  window.addEventListener('appinstalled', () => { tawaran = null; tutup(); K.kabar('LangkahKecil sudah terpasang di layar utama.', { lama: 5000 }); });
  window.addEventListener('resize', tinggi);
  if (web && apel) setTimeout(tampil, 1500);

  /* Aplikasi yang terpasang tidak punya tombol muat ulang, jadi versi baru dikabarkan saat aplikasi dibuka lagi. */
  let cekAkhir = Date.now(), dikabari = false;
  async function cekVersi() {
    if (document.visibilityState !== 'visible' || dikabari || !VERSI || Date.now() - cekAkhir < 6e5) return; cekAkhir = Date.now();
    try { const v = /pasang\.js\?v=(\d+)/.exec(await (await fetch('./', { cache: 'no-cache' })).text()); if (!v || v[1] === VERSI) return; } catch (e) { return; }
    dikabari = true; K.kabar('Ada versi baru LangkahKecil.', { label: 'Muat ulang', aksi: () => location.reload(), lama: 30000 });
  }
  if (web) document.addEventListener('visibilitychange', cekVersi);
  if (web && 'serviceWorker' in navigator) window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => { /* tetap jalan tanpa salinan offline */ }); });
})();
