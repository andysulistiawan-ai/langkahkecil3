/* LangkahKecil: membuat aplikasi tetap terbuka saat sinyal lemah atau offline.
   Yang disimpan hanya kerangka aplikasi (halaman, skrip, gaya, ikon, huruf). Data tim tidak pernah lewat sini:
   permintaan ke Supabase dibiarkan langsung ke jaringan.
   Halaman selalu diminta dari jaringan dulu, jadi versi baru langsung terpakai tanpa mengubah berkas ini. */
'use strict';
const WADAH = 'langkahkecil-kerangka-1', HURUF = 'langkahkecil-huruf-1', AKAR = new URL('./', self.location).href;
const TETAP = ['manifest.webmanifest', 'aset/ikon-192.png', 'aset/logo-ikon.png', 'aset/logo-teks.png'];

/* Halaman baru disimpan sesudah semua berkasnya lengkap, supaya salinan offline tidak pernah campuran dua versi. */
async function simpan(jawaban) {
  if (!jawaban.ok) return;
  const html = await jawaban.text(), wadah = await caches.open(WADAH);
  const perlu = [...html.matchAll(/(?:src|href)="([^":]+)"/g)].map((m) => m[1]).concat(TETAP).map((x) => new URL(x, AKAR).href), ada = new Set((await wadah.keys()).map((k) => k.url));
  await Promise.all([...new Set(perlu)].filter((u) => !ada.has(u)).map(async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u); await wadah.put(u, r); }));
  await wadah.put(AKAR, new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
  const pakai = new Set(perlu.concat(AKAR));
  await Promise.all((await wadah.keys()).filter((k) => !pakai.has(k.url)).map((k) => wadah.delete(k)));
}

self.addEventListener('install', (e) => { e.waitUntil(fetch(AKAR, { cache: 'no-cache' }).then(simpan).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('langkahkecil-') && n !== WADAH && n !== HURUF).map((n) => caches.delete(n)))).then(() => self.clients.claim())); });

function halaman(e) {
  const jaringan = fetch(e.request.url, { cache: 'no-cache' });
  e.waitUntil(jaringan.then((r) => simpan(r.clone())).catch(() => {}));
  const simpanan = () => caches.match(AKAR, { cacheName: WADAH });
  /* Sinyal ada tetapi sangat lambat: sesudah 4 detik pakai salinan di HP. */
  const lambat = new Promise((r) => setTimeout(r, 4000)).then(simpanan).then((s) => s || jaringan);
  return Promise.race([jaringan.then((r) => (r.ok ? r : simpanan().then((s) => s || r))), lambat]).catch(async () => (await simpanan()) || Response.error());
}
async function berkas(e, bernomor) {
  const wadah = await caches.open(WADAH), ada = await wadah.match(e.request.url);
  if (ada && bernomor) return ada;
  const baru = fetch(e.request).then((r) => { if (r.ok) { const s = r.clone(); wadah.put(e.request.url, s).catch(() => {}); } return r; });
  if (!ada) return baru;
  e.waitUntil(baru.catch(() => {})); return ada;
}
async function huruf(e) {
  const wadah = await caches.open(HURUF), ada = await wadah.match(e.request.url); if (ada) return ada;
  const r = await fetch(e.request.url, { mode: 'cors', credentials: 'omit' }); if (r.ok) wadah.put(e.request.url, r.clone()).catch(() => {});
  return r;
}
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  if (/^https:\/\/fonts\.(googleapis|gstatic)\.com$/.test(u.origin)) { e.respondWith(huruf(e)); return; }
  if (!u.href.startsWith(AKAR)) return;
  if (e.request.mode === 'navigate') e.respondWith(halaman(e));
  else if (/\.(js|css|png|webmanifest)$/.test(u.pathname) && !u.pathname.endsWith('/sw.js')) e.respondWith(berkas(e, u.searchParams.has('v') || u.pathname.includes('/pustaka/')));
});
