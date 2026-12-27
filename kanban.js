/* LangkahKecil: papan Kanban. Kolom = status, baris = project/PIC/departemen/dst. */
(function () {
  'use strict';
  const LK = window.LK, D = LK.data, K = LK.k, h = LK.h, ikon = LK.ikon;
  const B = (LK.kanban = {});

  /* ---------- Sticky note ---------- */
  B.nota = function (t, o) {
    const w = D.warnaTask(t, o.warnaDari).warna, pic = D.labelTask(t, 'pic'), beres = D.selesai(t);
    const p = o.lokasi === 'semua' && o.baris !== 'proyek' ? D.proyek(t.proyek) : null;
    const chip = D.S.kelompok.filter((k) => k.id !== 'pic' && k.diSticky && o.baris !== 'k:' + k.id).flatMap((k) => D.labelTask(t, k.id));
    const el = h('div.nota', {
      class: (o.ringkas ? 'ringkas' : '') + (beres ? ' beres' : '') + (t.tertahan ? ' tahan' : ''), role: 'button', tabindex: '0',
      data: { id: t.id, baris: o.barisId, fokus: 'nota-' + o.barisId + '-' + t.id }, 'aria-label': t.judul + ', ' + D.status(t.status).nama + ', ' + D.progres(t) + '%' + (t.tertahan ? ', tertahan' : '') + (t.catatan ? ', ada catatan' : ''),
      style: { '--k': w, '--k2': LK.warna.tua(w), color: LK.warna.tinta(w) },
      onClick: () => LK.editor.buka(t.id),
      onKeydown: (e) => tombol(e, t, o)
    },
      p && h('span.nota-proyek', null, K.bulir(p.warna), p.nama),
      h('span.nota-judul', null, t.tonggak && h('i.wajik', { title: 'Tonggak' }), beres && ikon('cek', 16), t.judul),
      t.tertahan && h('span.nota-tahan', null, ikon('tahan', 14), h('span', null, 'Tertahan' + (t.alasan && !o.ringkas ? ': ' + t.alasan : ''))),
      !o.ringkas && chip.length > 0 && h('span.nota-chip', null, chip.map((c) => h('span.chip', { title: c.jalur.join(' › ') }, K.bulir(c.l.warna), h('span', null, c.l.nama)))),
      !o.ringkas && !beres && K.langkah(t) && h('span.nota-progres', null, K.langkah(t), h('span', null, K.tekProgres(t))),
      !o.ringkas && (D.rentang(t) || pic.length > 0 || t.catatan || t.menunggu.length > 0) && h('span.nota-kaki', null, K.tanggal(t),
        t.catatan && K.tandaCatatan(t),
        t.menunggu.length > 0 && h('span.tanda', { title: 'Menunggu ' + t.menunggu.length + ' task' }, ikon('kait', 14), String(t.menunggu.length)),
        pic.length > 0 && h('span.nota-pic', null, pic.slice(0, 3).map((l) => K.avatar(l.l, true)), pic.length > 3 && h('span.avatar.kecil.lebih', null, '+' + (pic.length - 3)))));
    el.addEventListener('pointerdown', (e) => angkat(e, el, t, o));
    return el;
  };

  /* Alt + panah kiri/kanan memindah status tanpa mouse. */
  function tombol(e, t, o) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); LK.editor.buka(t.id); return; }
    if (!e.altKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault();
    const S = D.S.status, i = S.findIndex((s) => s.id === t.status) + (e.key === 'ArrowRight' ? 1 : -1);
    if (!S[i]) return;
    D.ubah((d) => D.aturStatus(d.task.find((x) => x.id === t.id), S[i].id));
    K.kabar('“' + t.judul + '” pindah ke ' + S[i].nama);
  }

  /* ---------- Seret ---------- */
  function angkat(e, el, t, o) {
    const papan = el.closest('.papan');
    let hantu, celah, sel = null, dx = 0, dy = 0;
    const rapikan = () => { hantu.remove(); celah.remove(); el.classList.remove('diangkat'); if (sel) sel.classList.remove('tujuan'); };
    LK.seret(e, {
      gulir: papan, kiriDiam: o.baris ? 44 : 0,
      mulai: (x, y) => {
        const r = el.getBoundingClientRect();
        dx = x - r.left; dy = y - r.top;
        hantu = el.cloneNode(true); hantu.classList.add('hantu'); hantu.removeAttribute('data-id');
        hantu.style.width = r.width + 'px';
        document.body.append(hantu);
        celah = h('div.celah', { style: { height: Math.min(r.height, 120) + 'px' } });
        el.classList.add('diangkat');
        K.tutupTip();
      },
      gerak: (x, y) => {
        hantu.style.transform = 'translate(' + (x - dx) + 'px,' + (y - dy) + 'px) rotate(2deg)';
        const di = document.elementFromPoint(x, y), s = di && di.closest('.sel');
        if (s !== sel) { if (sel) sel.classList.remove('tujuan'); sel = s; if (sel) sel.classList.add('tujuan'); else celah.remove(); }
        if (!sel || sel.classList.contains('sempit')) { celah.remove(); return; }
        const lain = [...sel.querySelectorAll('.nota:not(.diangkat)')];
        const di2 = lain.find((n) => { const r = n.getBoundingClientRect(); return y < r.top + r.height / 2; });
        const acuan = di2 || sel.querySelector('.isi-cepat, .tambah-sel');
        if (celah.nextSibling !== acuan || celah.parentNode !== sel) sel.insertBefore(celah, acuan || null);
      },
      lepas: () => {
        const tujuan = sel;
        let sebelum = null, sesudah = null;
        if (tujuan) {
          const urut = [...tujuan.querySelectorAll('.nota:not(.diangkat), .celah')], i = urut.indexOf(celah);
          if (i >= 0) { sebelum = urut[i - 1] && urut[i - 1].dataset.id; sesudah = urut[i + 1] && urut[i + 1].dataset.id; }
          else { const n = urut[urut.length - 1]; sebelum = n && n.dataset.id; }
        }
        rapikan();
        if (!tujuan || !D.task(t.id)) return;
        const st = tujuan.dataset.status, br = tujuan.dataset.baris, pindah = st !== t.status;
        if (!pindah && br === o.barisId && (sebelum || sesudah) == null) return;
        D.ubah((S) => {
          const x = S.task.find((y) => y.id === t.id);
          D.aturStatus(x, st); D.aturBaris(x, o.baris, o.barisId, br);
          D.aturUrut(S, x, sebelum, sesudah);
        });
        if (pindah && D.selesai(D.task(t.id))) K.kabarUrung('Selesai: ' + t.judul);
      },
      batal: rapikan
    });
  }

  /* ---------- Tambah cepat ---------- */
  let cepat = null; /* {status, baris} yang sedang dibuka */
  function sisip(o, st, br) {
    const isi = { status: st };
    if (o.lokasi !== 'semua') isi.proyek = o.lokasi;
    if (o.baris === 'proyek') isi.proyek = br;
    if (o.baris.startsWith('k:') && br !== '-') isi.label = { [o.baris.slice(2)]: [br] };
    return isi;
  }
  function kotakCepat(o, st, br) {
    const kunci = 'cepat-' + st + '-' + br;
    const simpan = () => {
      const judul = area.value.trim(); if (!judul) return false;
      const isi = Object.assign({ judul, mulai: null, selesai: null }, sisip(o, st, br));
      cepat = { status: st, baris: br };
      area.value = '';
      D.ubah((S) => D.tambahTask(S, D.taskBaru(isi)));
      return true;
    };
    const area = h('textarea', {
      rows: '2', placeholder: 'Tulis task, lalu Enter', 'aria-label': 'Judul task baru', data: { fokus: kunci }, value: (cepat && cepat.teks) || '',
      onInput: () => { if (cepat) cepat.teks = area.value; }, /* papan bisa digambar ulang di tengah mengetik */
      onKeydown: (e) => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); simpan(); }
        if (e.key === 'Escape') { e.stopPropagation(); area.value = ''; cepat = null; LK.app.gambarPapan(); }
      },
      onBlur: () => setTimeout(() => { if (!document.hasFocus() || document.activeElement === area || !area.isConnected) return; cepat = null; if (!simpan()) LK.app.gambarPapan(); else cepat = null; }, 120)
    });
    const w = D.kertas(D.ui.kertasAkhir).warna;
    return h('div.isi-cepat', { style: { '--k': w, '--k2': LK.warna.tua(w), color: LK.warna.tinta(w) } }, area);
  }
  const bukaCepat = (o, st, br) => {
    const isi = sisip(o, st, br);
    if (!isi.proyek) { LK.editor.baru(isi); return; }
    cepat = { status: st, baris: br };
    LK.app.gambarPapan();
    const a = document.querySelector('.isi-cepat textarea'); if (a) { a.focus(); a.scrollIntoView({ block: 'nearest' }); }
  };

  /* ---------- Papan ---------- */
  B.gambar = function (o) {
    const S = D.S, barisan = D.bagiBaris(o.daftar, o.baris, D.ui.barisKosong), lipatS = D.ui.lipat.status || {}, lipatB = D.ui.lipat['b:' + o.baris] || {};
    const adaBaris = !!o.baris;
    const lipat = (kunci, id) => { const l = (D.ui.lipat[kunci] = D.ui.lipat[kunci] || {}); if (l[id]) delete l[id]; else l[id] = 1; D.simpanUi(); LK.app.gambarPapan(); };
    const kolom = (adaBaris ? '44px ' : '') + S.status.map((s) => (lipatS[s.id] ? '46px' : 'minmax(234px, 1fr)')).join(' ');

    const kepala = S.status.map((s) => {
      const n = o.daftar.filter((t) => t.status === s.id).length, total = o.semua.filter((t) => t.status === s.id).length, lebih = s.batas && total > s.batas; /* batas dihitung tanpa filter */
      const tutup = h('button.tombol-ikon.kecil', { type: 'button', 'aria-label': (lipatS[s.id] ? 'Buka kolom ' : 'Lipat kolom ') + s.nama, title: lipatS[s.id] ? 'Buka kolom' : 'Lipat kolom', data: { fokus: 'lipat-' + s.id }, onClick: () => lipat('status', s.id) }, ikon('lipat', 15));
      if (lipatS[s.id]) return h('div.kolom-kepala.sempit', { style: { '--s': s.warna } }, tutup);
      return h('div.kolom-kepala' + (lebih ? '.lebih' : ''), { style: { '--s': s.warna } }, h('span.kolom-nama', null, s.nama),
        h('span.hitung', { title: s.batas ? (lebih ? 'Melebihi batas: ' + total + ' dari maksimal ' + s.batas + ' task' : 'Batas ' + s.batas + ' task') : null }, n + (s.batas && n === total ? '/' + s.batas : ''), lebih && h('span.sr', null, ' melebihi batas')), tutup);
    });

    const isi = [];
    barisan.forEach((b) => {
      const terlipat = adaBaris && lipatB[b.id];
      if (adaBaris) {
        const p = D.rataProgres(b.task);
        if (terlipat) {
          isi.push(h('button.baris-lipat', { type: 'button', 'aria-expanded': 'false', data: { fokus: 'baris-' + b.id }, onClick: () => lipat('b:' + o.baris, b.id) }, h('span.baris-lipat-isi', null, ikon('kanan', 16), K.bulir(b.warna), h('strong', null, b.nama), h('span', null, b.task.length + ' task · ' + p + '%'))));
          return;
        }
        isi.push(h('div.baris-kepala', { style: { '--b': b.warna } }, h('button', { type: 'button', 'aria-expanded': 'true', title: b.nama + ' (' + b.task.length + ' task, ' + p + '%). Klik untuk melipat.', data: { fokus: 'baris-' + b.id }, onClick: () => lipat('b:' + o.baris, b.id) }, h('span', null, b.nama))));
      }
      S.status.forEach((s) => {
        const isiSel = b.task.filter((t) => t.status === s.id);
        if (lipatS[s.id]) { isi.push(h('div.sel.sempit', { data: { status: s.id, baris: b.id } }, h('span', null, s.nama), h('span.hitung', null, String(isiSel.length)))); return; }
        const buka = cepat && cepat.status === s.id && cepat.baris === b.id;
        isi.push(h('div.sel', { data: { status: s.id, baris: b.id }, role: 'group', 'aria-label': (b.nama ? b.nama + ', ' : '') + s.nama },
          isiSel.map((t) => B.nota(t, { lokasi: o.lokasi, baris: o.baris, barisId: b.id, warnaDari: o.warnaDari, ringkas: D.ui.ringkas })),
          buka ? kotakCepat(o, s.id, b.id) : D.boleh() && h('button.tambah-sel', { type: 'button', 'aria-label': 'Tambah task di ' + s.nama + (b.nama ? ', ' + b.nama : ''), onClick: () => bukaCepat(o, s.id, b.id) }, ikon('tambah', 16), 'Tambah')));
      });
    });
    return h('div.papan.kanban', { data: { gulir: 'kanban' }, onClick: (e) => { if (!e.target.closest('.nota, button, textarea')) LK.editor.tutup(); } },
      h('div.kisi' + (adaBaris ? '.berbaris' : ''), { style: { gridTemplateColumns: kolom, minWidth: (adaBaris ? 44 : 0) + S.status.reduce((n, s) => n + (lipatS[s.id] ? 46 : 234), 0) + 'px' } }, adaBaris && h('div.pojok'), kepala, isi));
  };
})();
