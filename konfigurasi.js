/* LangkahKecil: alamat ruang tim di Supabase.
   Kunci publik memang boleh terlihat siapa saja; yang menjaga data adalah login dan aturan di database.
   Jangan pernah menaruh kunci rahasia (sb_secret_... atau service_role) di sini.
   Bila dikosongkan, aplikasi berjalan tanpa login dan data tersimpan di browser saja. */
window.LK_KONFIGURASI = {
  alamat: 'https://rlflnrfgwwgvhwrlvzqg.supabase.co',
  kunciPublik: 'sb_publishable_yMjFtnLc3KtGNIeJtaETLg_BqIVUxkm'
};
