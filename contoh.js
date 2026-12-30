/* LangkahKecil: data contoh untuk pertama kali dibuka. Semua nama fiktif.
   Tanggal dihitung dari hari ini supaya contohnya selalu relevan. */
(function () {
  'use strict';
  const LK = window.LK, T = LK.tgl;

  LK.contoh = function () {
    const S = LK.data.kosong(), h = T.hariIni(), W = LK.data.WARNA_LABEL;
    S.contoh = true;
    const isi = (kid, daftar) => {
      const k = S.kelompok.find((x) => x.id === kid);
      let n = 0;
      const masuk = (d, induk, warna) => d.forEach(([id, nama, anak]) => {
        const w = warna || W[n++ % W.length];
        k.label.push({ id, induk, nama, warna: w });
        if (anak) masuk(anak, id, w);
      });
      masuk(daftar, null, null);
    };
    isi('pic', [['raka', 'Raka Pratama'], ['sinta', 'Sinta Dewi'], ['bimo', 'Bimo Aji'], ['laras', 'Laras Putri'], ['dimas', 'Dimas Wijaya']]);
    isi('departemen', [['mkt', 'Marketing', [['mkt-konten', 'Tim konten'], ['mkt-iklan', 'Tim iklan']]], ['ops', 'Operasional'], ['desain', 'Desain'], ['it', 'IT'], ['keu', 'Keuangan']]);
    isi('divisi', [['retail', 'Retail'], ['online', 'Online']]);
    isi('label', [
      ['konten', 'Konten', [['medsos', 'Media sosial', [['reels', 'Reels'], ['carousel', 'Carousel']]], ['artikel', 'Artikel']]],
      ['izin', 'Perizinan', [['pajak', 'Pajak'], ['usaha', 'Izin usaha']]],
      ['vendor', 'Vendor'], ['web', 'Website', [['tampilan', 'Tampilan'], ['bayar', 'Pembayaran']]]
    ]);
    S.kelompok.push({ id: 'prioritas', nama: 'Prioritas', bawaan: false, banyak: false, diSticky: false, label: [] });
    isi('prioritas', [['tinggi', 'Tinggi'], ['sedang', 'Sedang'], ['rendah', 'Rendah']]);
    [['tinggi', '#b91c1c'], ['sedang', '#b45309'], ['rendah', '#0369a1']].forEach(([id, w]) => { S.kelompok[4].label.find((l) => l.id === id).warna = w; });
    [['kuning', 'Persiapan'], ['biru', 'Digital'], ['pink', 'Promosi'], ['hijau', 'Operasional'], ['oranye', 'Anggaran']].forEach(([id, arti]) => { S.kertas.find((k) => k.id === id).arti = arti; });
    S.status.find((s) => s.id === 'progress').batas = 4;

    S.proyek.push(
      { id: 'kedai', nama: 'Buka cabang kedai kopi', warna: '#b45309', ket: 'Dari sewa tempat sampai hari pembukaan.', target: T.teks(h + 34), arsip: false, dibuat: Date.now() },
      { id: 'situs', nama: 'Website toko online', warna: '#0063cc', ket: 'Katalog, pembayaran, dan peluncuran.', target: T.teks(h + 41), arsip: false, dibuat: Date.now() }
    );

    let u = 0;
    const t = (id, proyek, judul, kertas, status, a, b, label, lain) => {
      const L = {};
      for (const k in label) L[k] = [].concat(label[k]);
      const { langkah, ...sisa } = lain || {};
      S.task.push(Object.assign({
        id, proyek, judul, kertas, status, urut: ++u, label: L, mulai: a == null ? null : T.teks(h + a), selesai: b == null ? null : T.teks(h + b), progres: 0,
        langkah: (langkah || []).map(([teks, beres], i) => ({ id: id + '-' + i, teks, beres: !!beres })), tertahan: false, alasan: '', tonggak: false, menunggu: [], catatan: '',
        dibuat: Date.now(), beresPada: status === 'done' ? Date.now() : null, riwayat: []
      }, sisa));
    };

    t('k1', 'kedai', 'Survei lokasi dan tanda tangan sewa', 'kuning', 'done', -18, -10, { pic: 'raka', departemen: 'ops', divisi: 'retail', prioritas: 'tinggi' });
    t('k2', 'kedai', 'Susun anggaran renovasi', 'oranye', 'done', -12, -7, { pic: 'dimas', departemen: 'keu', divisi: 'retail' });
    t('k3', 'kedai', 'Urus izin usaha', 'kuning', 'progress', -9, -2, { pic: 'raka', departemen: 'ops', divisi: 'retail', label: ['usaha', 'pajak'], prioritas: 'tinggi' },
      { tertahan: true, alasan: 'Menunggu surat domisili dari kelurahan', langkah: [['Kumpulkan dokumen', 1], ['Isi formulir', 1], ['Surat domisili'], ['Serahkan berkas']] });
    t('k4', 'kedai', 'Renovasi interior', 'hijau', 'progress', -5, 11, { pic: ['bimo', 'raka'], departemen: 'ops', divisi: 'retail', label: 'vendor' },
      { menunggu: ['k2'], catatan: 'Ukuran meja bar mengikuti denah terakhir. Kalau ada perubahan, kabari Raka dulu.\nDenah: https://example.com/denah-kedai\nWarna dinding: https://example.com/palet-dinding', langkah: [['Bongkar partisi lama', 1], ['Instalasi listrik', 1], ['Cat dinding'], ['Pasang meja bar'], ['Rapikan area kasir']] });
    t('k5', 'kedai', 'Desain papan nama dan menu', 'kuning', 'review', -3, 2, { pic: 'laras', departemen: 'desain', divisi: 'retail' }, { progres: 80 });
    t('k6', 'kedai', 'Rekrut barista', 'hijau', 'todo', 3, 14, { pic: 'sinta', departemen: 'ops', divisi: 'retail', prioritas: 'sedang' },
      { langkah: [['Pasang lowongan'], ['Wawancara'], ['Tes seduh']] });
    t('k7', 'kedai', 'Pesan mesin espresso', 'oranye', 'todo', 4, 9, { pic: 'dimas', departemen: 'keu', divisi: 'retail', label: 'vendor' });
    t('k8', 'kedai', 'Latihan tim dan uji coba dapur', 'hijau', 'backlog', 12, 22, { pic: 'bimo', departemen: 'ops', divisi: 'retail' }, { menunggu: ['k4', 'k6'] });
    t('k9', 'kedai', 'Video Reels jelang pembukaan', 'pink', 'todo', 8, 18, { pic: ['sinta', 'laras'], departemen: 'mkt-konten', divisi: 'retail', label: 'reels' });
    t('k10', 'kedai', 'Hari pembukaan', 'koral', 'backlog', 30, 30, { pic: 'raka', departemen: 'ops', divisi: 'retail', prioritas: 'tinggi' }, { tonggak: true, menunggu: ['k8'] });
    t('k11', 'kedai', 'Program kartu pelanggan', 'pink', 'backlog', null, null, { departemen: 'mkt', divisi: 'retail', prioritas: 'rendah' });

    t('s1', 'situs', 'Petakan struktur katalog', 'kuning', 'done', -14, -9, { pic: 'sinta', departemen: 'it', divisi: 'online', label: 'web' });
    t('s2', 'situs', 'Desain halaman produk', 'biru', 'done', -10, -4, { pic: 'laras', departemen: 'desain', divisi: 'online', label: 'tampilan' });
    t('s3', 'situs', 'Bangun halaman katalog', 'biru', 'progress', -3, 8, { pic: 'dimas', departemen: 'it', divisi: 'online', label: 'tampilan', prioritas: 'tinggi' },
      { menunggu: ['s2'], langkah: [['Daftar produk', 1], ['Saring kategori'], ['Halaman detail']] });
    t('s4', 'situs', 'Foto 40 produk utama', 'pink', 'progress', -6, -1, { pic: 'laras', departemen: 'mkt-konten', divisi: 'online', label: 'konten' }, { progres: 65 });
    t('s5', 'situs', 'Hubungkan pembayaran', 'biru', 'todo', 6, 16, { pic: 'dimas', departemen: 'it', divisi: 'online', label: 'bayar', prioritas: 'tinggi' }, { menunggu: ['s3'] });
    t('s6', 'situs', 'Tulis 6 artikel pembuka', 'pink', 'todo', 5, 19, { pic: 'sinta', departemen: 'mkt-konten', divisi: 'online', label: 'artikel' }, { catatan: 'Tiap artikel 800 sampai 1.000 kata, bahasa santai.\nDaftar topik: https://example.com/topik-artikel' });
    t('s7', 'situs', 'Siapkan iklan peluncuran', 'pink', 'backlog', 18, 30, { pic: 'sinta', departemen: 'mkt-iklan', divisi: 'online', label: 'medsos' });
    t('s8', 'situs', 'Uji coba pesanan', 'biru', 'backlog', 17, 25, { pic: ['dimas', 'bimo'], departemen: 'it', divisi: 'online', label: 'web' }, { menunggu: ['s5'] });
    t('s9', 'situs', 'Situs dibuka untuk umum', 'koral', 'backlog', 38, 38, { pic: 'dimas', departemen: 'it', divisi: 'online', prioritas: 'tinggi' }, { tonggak: true, menunggu: ['s8'] });

    S.mindmap.push({ id: 'promo', nama: 'Ide promosi pembukaan', dibuat: Date.now() });
    [['a', null, 'Media sosial', '#f3ae3d'], ['a1', 'a', 'Reels suasana dapur'], ['a2', 'a', 'Kuis tebak menu'], ['a3', 'a', 'Contoh gaya konten', null, 'https://example.com/gaya-konten'],
      ['b', null, 'Warga sekitar', '#f3ae3d'], ['b1', 'b', 'Selebaran ke kantor terdekat'], ['b2', 'b', 'Kupon untuk tetangga\n•\u00a0\u00a0Gratis ukuran kecil\n•\u00a0\u00a0Berlaku satu minggu'],
      ['c', null, 'Hari pembukaan', '#f3ae3d'], ['c1', 'c', '50 cangkir kopi gratis', '#b9e492'], ['c2', 'c', 'Musik akustik sore hari'], ['c3', 'c', 'Susunan acara\n1.\u00a0\u00a0Sambutan singkat\n2.\u00a0\u00a0Potong pita\n3.\u00a0\u00a0Kopi gratis dibagikan']
    ].forEach(([id, induk, teks, warna, link], i) => S.ide.push({ id: 'promo-' + id, mindmap: 'promo', induk: induk && 'promo-' + induk, teks, warna: warna || LK.data.WARNA_IDE, link: link || null, urut: i + 1 }));
    S.papan.push({ id: 'pembukaan', nama: 'Persiapan pembukaan', tema: 'gabus', dibuat: Date.now() }, { id: 'ide-konten', nama: 'Ide konten', tema: 'biru', dibuat: Date.now() });
    const catat = (papan, id, warna, judul, isi) => S.note.push({ id, papan, warna, judul, dibuat: Date.now(), isi: isi.map(([j, t], i) => ({ id: 'baris' + (i + 1), j, t })) });
    catat('pembukaan', 'rapat', '#ffe066', 'Rapat persiapan pembukaan', [
      ['p', ['Hadir: ', ['Sinta, Dimas, Laras', 1]]], ['h', 'Keputusan'],
      ['ul', ['Pembukaan ', ['hari Sabtu pukul 10.00', 16]]], ['ul1', 'Pintu dibuka 30 menit lebih awal'], ['ul1', 'Tamu undangan masuk lewat pintu samping'], ['ul', ['50 cangkir pertama gratis, ', ['satu orang satu cangkir', 4]]], ['ul', [['Balon di pintu masuk', 8], ' diganti tanaman hias']],
      ['h', 'Yang harus beres'], ['cx', 'Dimas menghubungi vendor papan nama'], ['cl', 'Laras menyiapkan menu cetak'], ['cl', ['Sinta mengirim undangan ', ['paling lambat Kamis', 2]]],
      ['h', 'Urutan acara'], ['ol', 'Sambutan singkat'], ['ol', 'Potong pita'], ['ol', 'Kopi gratis dibagikan'], ['p', ''],
      ['p', 'Denah ruangan: https://example.com/denah-kedai']
    ]);
    catat('pembukaan', 'belanja', '#9acdff', 'Belanja minggu ini', [['cx', 'Biji kopi arabika 5 kg'], ['cx', 'Gelas kertas 500 buah'], ['cl', 'Sirup vanila dan karamel'], ['cl', 'Tisu dan sedotan'], ['cl', 'Celemek barista']]);
    catat('pembukaan', 'pemasok', '#b9e492', 'Kontak pemasok', [['ul', [['Biji kopi', 1], ': Raka, kirim tiap Senin']], ['ul', [['Papan nama', 1], ': jadi dalam 5 hari kerja']], ['ul', [['Tanaman hias', 1], ': antar hari Jumat']]]);
    catat('pembukaan', 'shift', '#d0b8ff', 'Aturan shift', [['p', 'Pagi mulai 07.00, sore mulai 14.00'], ['p', [['Tukar shift paling lambat sehari sebelumnya.', 16]]]]);
    catat('pembukaan', 'promo-hari', '#ffabd2', 'Promo hari pertama', [['ol', '50 cangkir pertama gratis'], ['ol', 'Diskon 20% untuk yang datang berdua'], ['ol', 'Kartu cap: beli 9 gratis 1']]);
    catat('pembukaan', 'tamu', '#ffa197', 'Daftar tamu undangan', [['cx', 'Pemilik gedung dan pengelola ruko'], ['cx', 'Tetangga toko kiri dan kanan'], ['cx', 'Pelanggan tetap cabang pertama'], ['cl', 'Komunitas sepeda Minggu pagi']]);
    catat('pembukaan', 'dekorasi', '#86e0d2', 'Dekorasi ruangan', [['p', 'Tanaman hias di pintu masuk, bukan balon.'], ['p', 'Lampu hangat di atas meja kasir'], ['p', 'Papan menu dari kayu']]);
    catat('ide-konten', 'k-foto', '#ffbb70', 'Foto sebelum dan sesudah renovasi', [['p', 'Ambil dari sudut yang sama dengan foto bulan lalu.']]);
    catat('ide-konten', 'k-video', '#86e0d2', 'Video cara menyeduh', [['cl', 'Tulis naskah 30 detik'], ['cl', 'Rekam pagi hari, cahaya dari jendela'], ['cx', 'Pinjam tripod']]);
    catat('ide-konten', 'k-kisah', '#ffa197', 'Kisah di balik nama kedai', [['p', 'Satu cerita pendek untuk hari pembukaan.']]);
    return S;
  };
})();
