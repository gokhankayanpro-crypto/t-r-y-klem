/* Yükleme planı raporu: A4 sayfalarını canvas'a çizer, sayfaları tek PDF dosyasına koyar. */
var Report = (function () {
  'use strict';
  var PW = 794, PH = 1123, M = 40, CW = PW - 2 * M, SC = 2;
  var FD0 = '"Barlow Condensed","Arial Narrow","Roboto Condensed",sans-serif', FB0 = 'Barlow,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif', FD = FD0, FB = FB0;
  var INK = '#0f1b2d', INK2 = '#48576c', INK3 = '#768396', LINE = '#cfd6e0', SOFT = '#f1f4f8';
  // Raporun sabit yazıları. Türkçe varsayılan; başka dilde rapor için çağıran D.T ile verir.
  var TR = {
    title: 'YÜKLEME PLANI', stops: 'DURAKLAR', stopsSub: 'İndirme sırasına göre. 1 numara önce iner, kapıya en yakın yüklenir.',
    stopCols: ['SIRA', 'DURAK', 'KOD', 'ADET', 'm³', 'KG', 'LDM', 'KABİNDEN (cm)'], total: 'Toplam', alerts: 'UYARILAR', steps: 'YÜKLEME ADIMLARI',
    stepsSub: 'Kabinden kapıya doğru sırayla. Duruş ölçüleri: boyuna × enine × yukarı (cm). Sağdaki kutuyu yükleyince işaretleyin.', stepsSide: ' Numaranın altı: yandan girilebilen yön.',
    stepCols: ['ADIM', 'DURAK', 'MAL', 'ADET', 'DİZİLİŞ VE DURUŞ', 'YERİ'], unplaced: 'SIĞMAYANLAR', notes: 'ÖZEL TALİMATLAR', lash: 'KAYIŞ SAYISI (TAHMİNİ)', sabit: 'SABİTLEME',
    photos: 'YÜKLEME FOTOĞRAFLARI', sign: ['Hazırlayan', 'Yükleyen', 'Sürücü'], foot: 'Ağırlık ve aks değerleri tahmindir, kantar yerine geçmez.', page: 'Sayfa',
    cap: { cab: 'KABİN', door: 'KAPI', top: 'ÜSTTEN (alt kenar: sol duvar)', side: 'YANDAN (sol taraftan bakış)' }
  };

  function txt(x, s, px, py, font, color, align) { x.font = font; x.fillStyle = color || INK; x.textAlign = align || 'left'; x.fillText(s, px, py); }
  function fitT(x, s, maxW) {
    s = String(s);
    if (x.measureText(s).width <= maxW) return s;
    while (s.length > 1 && x.measureText(s + '…').width > maxW) s = s.slice(0, -1);
    return s + '…';
  }
  // Sığmayan yazı önce küçültülür (en çok min oranına kadar), yine sığmazsa kısaltılır; x.font küçük hâle ayarlı kalır.
  // Kiril raporda sistem yazı tipi Barlow'dan geniştir: ölçü ve sayılar "…" ile kesilmesin.
  function shrink(x, s, maxW, wt, px, fam, min) {
    s = String(s == null ? '' : s);
    x.font = wt + ' ' + px + 'px ' + fam;
    var w = x.measureText(s).width;
    if (w > maxW) x.font = wt + ' ' + Math.max(px * (min || 0.8), Math.floor(px * maxW / w * 4) / 4) + 'px ' + fam;
    return fitT(x, s, maxW);
  }
  function wrap(x, s, maxW, maxLines) {
    var words = String(s).split(/\s+/), lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var t = cur ? cur + ' ' + words[i] : words[i];
      if (x.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = words[i]; }
    }
    if (cur) lines.push(cur);
    if (maxLines && lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] = fitT(x, lines[maxLines - 1] + ' …', maxW); }
    return lines;
  }
  function rrect(x, px, py, w, h, r) {
    x.beginPath(); x.moveTo(px + r, py); x.lineTo(px + w - r, py); x.quadraticCurveTo(px + w, py, px + w, py + r); x.lineTo(px + w, py + h - r);
    x.quadraticCurveTo(px + w, py + h, px + w - r, py + h); x.lineTo(px + r, py + h); x.quadraticCurveTo(px, py + h, px, py + h - r); x.lineTo(px, py + r); x.quadraticCurveTo(px, py, px + r, py); x.closePath();
  }
  function chip(x, px, py, label, color, dark) {
    x.font = '700 13px ' + FD;
    var w = Math.max(20, x.measureText(label).width + 10);
    x.fillStyle = color; rrect(x, px, py - 13, w, 18, 4); x.fill();
    x.fillStyle = dark ? '#1c1300' : '#fff'; x.textAlign = 'center'; x.fillText(label, px + w / 2, py + 0.5);
    x.textAlign = 'left';
    return w;
  }

  function Doc(meta) { this.pages = []; this.meta = meta; this.add(); }
  Doc.prototype.add = function () {
    var c = document.createElement('canvas'); c.width = PW * SC; c.height = PH * SC;
    var x = c.getContext('2d'); x.scale(SC, SC); x.fillStyle = '#fff'; x.fillRect(0, 0, PW, PH); x.textBaseline = 'alphabetic';
    this.pages.push(c); this.x = x; this.y = M;
    if (this.pages.length > 1) {
      txt(x, (this.meta.T || TR).title, M, M + 12, '700 15px ' + FD, INK);
      var tw0 = x.measureText((this.meta.T || TR).title).width;
      x.font = '500 12px ' + FB; txt(x, fitT(x, this.meta.metaLine || this.meta.name, CW - 140 - tw0), M + tw0 + 22, M + 12, '500 12px ' + FB, INK2);
      txt(x, this.meta.date, PW - M, M + 12, '500 12px ' + FB, INK2, 'right');
      x.fillStyle = INK; x.fillRect(M, M + 20, CW, 1.5);
      this.y = M + 42;
    }
  };
  Doc.prototype.need = function (h) { if (this.y + h > PH - M - 22) { this.add(); return true; } return false; };
  Doc.prototype.title = function (s, sub) {
    this.need(76);
    var x = this.x, lines = [];
    txt(x, s, M, this.y + 16, '700 19px ' + FD, INK);
    if (sub) { x.font = '400 11.5px ' + FB; lines = wrap(x, sub, CW, 3); }
    for (var i = 0; i < lines.length; i++) txt(x, lines[i], M, this.y + 33 + i * 15, '400 11.5px ' + FB, INK2);
    this.y += lines.length ? 29 + lines.length * 15 : 28;
  };

  // Üst kısım: (girildiyse) firma bandı, başlık, sefer ve araç satırı, özet kutuları
  function header(d, D) {
    var x = d.x, top = M, F = D.firm || {};
    if (F.img || F.name || F.info) {
      var lw = 0;
      if (F.img) {
        var iw = F.img.naturalWidth || F.img.width || 1, ih = F.img.naturalHeight || F.img.height || 1, s = Math.min(160 / iw, 44 / ih), lh = ih * s;
        lw = iw * s;
        try { x.drawImage(F.img, M, top + (44 - lh) / 2, lw, lh); } catch (e) { lw = 0; }
      }
      var tx = M + (lw ? lw + 14 : 0), tw = M + CW - tx;
      if (F.name) { x.font = '700 15px ' + FB; txt(x, fitT(x, F.name, tw), tx, top + (F.info ? 19 : 28), '700 15px ' + FB, INK); }
      if (F.info) { x.font = '500 11.5px ' + FB; txt(x, fitT(x, F.info, tw), tx, top + (F.name ? 37 : 28), '500 11.5px ' + FB, INK2); }
      x.fillStyle = LINE; x.fillRect(M, top + 54, CW, 1);
      top += 66;
    }
    txt(x, (D.T || TR).title, M, top + 30, '700 36px ' + FD, INK);
    // sağdaki araç satırları soldaki başlığa ve plan adına binmesin
    var ttw = x.measureText((D.T || TR).title).width;
    x.font = '500 12px ' + FB;
    var tsub = D.truckSub ? fitT(x, D.truckSub, CW / 2) : '', tsw = tsub ? x.measureText(tsub).width : 0;
    txt(x, fitT(x, D.truckLine, CW - ttw - 24), PW - M, top + 34, '500 12px ' + FB, INK2, 'right');
    if (tsub) txt(x, tsub, PW - M, top + 51, '500 12px ' + FB, INK2, 'right');
    x.font = '600 16px ' + FB; txt(x, fitT(x, D.name, CW - Math.max(250, tsw + 24)), M, top + 54, '600 16px ' + FB, INK2);
    txt(x, D.date, PW - M, top + 16, '600 13px ' + FB, INK, 'right');
    x.fillStyle = INK; x.fillRect(M, top + 66, CW, 2.5);
    d.y = top + 82;
    // Sefer ve araç bilgisi: yalnızca girilenler, "ETİKET değer" biçiminde; satıra sığmayan alttaki satıra geçer.
    if (D.trip && D.trip.length) {
      var px = M, py = d.y + 6;
      D.trip.forEach(function (t) {
        x.font = '700 11px ' + FD; var lw2 = x.measureText(t.l).width;
        x.font = '600 13px ' + FB; var v = fitT(x, t.v, CW - lw2 - 6), vw = x.measureText(v).width;
        if (px > M && px + lw2 + 6 + vw > M + CW) { px = M; py += 19; }
        txt(x, t.l, px, py, '700 11px ' + FD, INK3);
        txt(x, v, px + lw2 + 6, py, '600 13px ' + FB, INK);
        px += lw2 + 6 + vw + 24;
      });
      d.y = py + 14;
    }
    var n = D.facts.length, gap = 8, w = (CW - gap * (n - 1)) / n;
    D.facts.forEach(function (f, i) {
      var px = M + i * (w + gap);
      x.fillStyle = SOFT; rrect(x, px, d.y, w, 62, 6); x.fill();
      txt(x, f.l, px + 10, d.y + 17, '700 11px ' + FD, INK3);
      var fv = shrink(x, f.v, w - 20, '700', 23, FD, 0.55); txt(x, fv, px + 10, d.y + 40, x.font, f.bad ? '#b3261e' : INK);
      var fs = shrink(x, f.s || '', w - 20, '500', 11, FB, 0.8); txt(x, fs, px + 10, d.y + 55, x.font, INK2);
    });
    d.y += 76;
  }

  function views(d, D) {
    var x = d.x;
    if (D.img3d) {
      var bw = CW, bh = D.img3dH || 292, iw = D.img3d.width, ih = D.img3d.height, s = Math.min(bw / iw, bh / ih);
      x.strokeStyle = LINE; x.lineWidth = 1; rrect(x, M, d.y, bw, bh, 6); x.stroke();
      x.drawImage(D.img3d, M + (bw - iw * s) / 2, d.y + (bh - ih * s) / 2, iw * s, ih * s);
      d.y += bh + 12;
    }
    var st = { floor: '#eef1f5', frame: INK, line: 'rgba(15,27,45,.9)', cell: 'rgba(15,27,45,.25)', ink: INK, mute: INK3, font: FD, nums: true, caps: true, ruler: false, capT: (D.T || TR).cap };
    var data = { sabit: D.sabit, renk: D.renk, truck: D.truck, blocks: D.blocks, vis: function () { return true; }, rnd: function (b) { return b.rnd; }, colorOf: function (b) { return b.color; }, label: function (b) { return b.step; } };
    var hTop = Math.min(170, CW * D.truck.W / D.truck.L) + 16, hSide = Math.min(210, CW * D.truck.H / D.truck.L) + 16 + 22;
    d.need(hTop + hSide + 16); x = d.x;
    Draw2D.view(x, 'top', { x: M, y: d.y, w: CW, h: hTop }, data, st); d.y += hTop + 10;
    st.ruler = true;
    Draw2D.view(x, 'side', { x: M, y: d.y, w: CW, h: hSide }, data, st); d.y += hSide + 12;
    if (D.sabit && D.sabitSay.length) {   // çizimdeki sabitleme parçalarının renkleri ve sayıları
      var px = M, T = D.T || TR;
      txt(x, T.sabit, px, d.y + 9, '700 11px ' + FD, INK3); px += x.measureText(T.sabit).width + 12;
      D.sabitSay.forEach(function (q) {
        x.fillStyle = q.renk; x.fillRect(px, d.y, 10, 10); x.strokeStyle = INK2; x.lineWidth = 0.6; x.strokeRect(px, d.y, 10, 10);
        txt(x, q.t, px + 15, d.y + 9, '600 12px ' + FB, INK); px += 15 + x.measureText(q.t).width + 16;
      });
      d.y += 24;
    }
  }

  function stopsTable(d, D) {
    var T = D.T || TR;
    d.title(T.stops, T.stopsSub);
    var x = d.x, H = T.stopCols;
    // LDM (yükleme metresi): durağın zeminde kapladığı alan ÷ 2,4 m
    var cols = [[H[0], 0, 'left'], [H[1], 44, 'left'], [H[2], 250, 'left'], [H[3], 410, 'right'], [H[4], 470, 'right'], [H[5], 545, 'right'], [H[6], 605, 'right'], [H[7], CW, 'right']];
    function head() {
      x = d.x;
      x.fillStyle = SOFT; x.fillRect(M, d.y, CW, 22);
      cols.forEach(function (c) { txt(x, c[0], M + c[1] + (c[2] === 'left' ? 6 : -6), d.y + 15, '700 11px ' + FD, INK3, c[2]); });
      d.y += 22;
    }
    head();
    D.stops.forEach(function (s) {
      if (d.need(26)) head();
      chip(x, M + 6, d.y + 18, String(s.order), s.color, s.dark);
      x.font = '600 12.5px ' + FB; txt(x, fitT(x, s.name, 194), M + 50, d.y + 17, '600 12.5px ' + FB, INK);
      x.font = '500 12px ' + FB; txt(x, fitT(x, s.code || '', 96), M + 256, d.y + 17, '500 12px ' + FB, INK2);
      txt(x, s.n, M + 404, d.y + 17, '600 12.5px ' + FB, INK, 'right');
      txt(x, s.vol, M + 464, d.y + 17, '500 12.5px ' + FB, INK, 'right');
      txt(x, s.kg, M + 539, d.y + 17, '500 12.5px ' + FB, INK, 'right');
      txt(x, s.ldm || '', M + 599, d.y + 17, '500 12.5px ' + FB, INK, 'right');
      txt(x, s.pos, M + CW - 6, d.y + 17, '500 12.5px ' + FB, INK, 'right');
      x.fillStyle = LINE; x.fillRect(M, d.y + 25, CW, 1);
      d.y += 26;
    });
    if (D.total) {
      d.need(26); x = d.x;
      txt(x, T.total, M + 50, d.y + 17, '700 12.5px ' + FB, INK);
      txt(x, D.total.n, M + 404, d.y + 17, '700 12.5px ' + FB, INK, 'right');
      txt(x, D.total.vol, M + 464, d.y + 17, '700 12.5px ' + FB, INK, 'right');
      txt(x, D.total.kg, M + 539, d.y + 17, '700 12.5px ' + FB, INK, 'right');
      txt(x, D.total.ldm || '', M + 599, d.y + 17, '700 12.5px ' + FB, INK, 'right');
      d.y += 26;
    }
    d.y += 12;
  }

  function alerts(d, D) {
    if (!D.alerts.length) return;
    d.title((D.T || TR).alerts);
    var x = d.x;
    D.alerts.forEach(function (a) {
      x.font = '400 12px ' + FB;
      var lines = a.d ? wrap(x, a.d, CW - 26, 5) : [];
      d.need(18 + lines.length * 15 + 6); x = d.x;
      x.fillStyle = a.lvl === 'bad' ? '#d03b3b' : a.lvl === 'warn' ? '#d99100' : a.lvl === 'good' ? '#0ca30c' : INK3;
      x.fillRect(M, d.y + 3, 4, 14 + lines.length * 15);
      txt(x, a.t, M + 14, d.y + 14, '600 12.5px ' + FB, INK);
      lines.forEach(function (ln, i) { txt(x, ln, M + 14, d.y + 30 + i * 15, '400 12px ' + FB, INK2); });
      d.y += 20 + lines.length * 15 + 6;
    });
    d.y += 6;
  }

  function stepsTable(d, D) {
    var T = D.T || TR;
    if (d.y > M + 60) d.need(260);
    d.title(T.steps, T.stepsSub + (D.side ? T.stepsSide : ''));
    var x = d.x, H = T.stepCols;
    // ADET sütunu genişledi: ikinci satırda hacim ve o adımın ağırlığı birlikte yazar
    var C = { step: 0, stop: 40, item: 132, n: 254, diz: 356, pos: 516 };
    function head() {
      x = d.x;
      x.fillStyle = SOFT; x.fillRect(M, d.y, CW, 22);
      [[H[0], C.step + 6], [H[1], C.stop], [H[2], C.item], [H[3], C.n], [H[4], C.diz], [H[5], C.pos]].forEach(function (c) { txt(x, c[0], M + c[1], d.y + 15, '700 11px ' + FD, INK3); });
      d.y += 22;
    }
    // Hücre yazısı: sığmazsa önce biraz küçülür, yine sığmazsa iki satıra bölünür (satır uzar), o da yetmezse kısaltılır.
    // Diziliş, ölçü ve yer bilgisi yükleyicinin talimatıdır; "…" ile kesilmemeli (Kiril yazı tipi geniş).
    function cell(s, maxW, wt, px) {
      s = String(s == null ? '' : s);
      var f = wt + ' ' + px + 'px ' + FB, w;
      x.font = f; w = x.measureText(s).width;
      if (w <= maxW) return { f: f, l: [s] };
      f = wt + ' ' + Math.max(px * 0.86, Math.floor(px * maxW / w * 4) / 4) + 'px ' + FB; x.font = f;
      return { f: f, l: x.measureText(s).width <= maxW ? [s] : split2(s, maxW) };
    }
    // İki satıra bölerken önce virgülden ve " × " ayracından bölünür ("6 yan yana × 8 kat ×" / "1 sıra"); olmazsa kelimeden
    function split2(s, maxW) {
      var seps = [', ', ' × '];
      for (var k = 0; k < seps.length; k++) {
        var sep = seps[k], parts = s.split(sep);
        for (var i = parts.length - 1; i > 0; i--) {
          var a = parts.slice(0, i).join(sep) + sep.replace(/\s+$/, ''), b = parts.slice(i).join(sep);
          if (x.measureText(a).width <= maxW && x.measureText(b).width <= maxW) return [a, b];
        }
      }
      return wrap(x, s, maxW, 2);
    }
    // Adımın önünde ve ardında yapılacak sabitleme işi: renkli kare, "Adım 5 öncesi", ne ve nereye
    function isler(l) {
      return l.map(function (q) {
        x.font = '700 11.5px ' + FB; var bw = Math.max(92, x.measureText(q.bas).width + 10);
        x.font = '500 11.5px ' + FB;
        var ln = wrap(x, q.t, CW - 26 - bw, 5);
        return { q: q, bw: bw, ln: ln, h: ln.length * 15 + 8 };
      });
    }
    function yukseklik(l) { return l.reduce(function (a, q) { return a + q.h; }, 0); }
    function isYaz(l) {
      l.forEach(function (o) {
        x.fillStyle = SOFT; x.fillRect(M, d.y, CW, o.h - 1);
        x.fillStyle = o.q.renk; x.fillRect(M + 6, d.y + 5, 10, 10); x.strokeStyle = INK2; x.lineWidth = 0.6; x.strokeRect(M + 6, d.y + 5, 10, 10);
        txt(x, o.q.bas, M + 24, d.y + 14, '700 11.5px ' + FB, INK);
        o.ln.forEach(function (t, i) { txt(x, t, M + 24 + o.bw, d.y + 14 + i * 15, '500 11.5px ' + FB, INK); });
        x.fillStyle = LINE; x.fillRect(M, d.y + o.h - 1, CW, 1);
        d.y += o.h;
      });
    }
    head();
    D.steps.forEach(function (s) {
      x = d.x; x.font = '700 13px ' + FD;
      var on = isler(s.once || []), son = isler(s.sonra || []);
      var cw = Math.max(20, x.measureText(String(s.order)).width + 10);   // durak çipinin genişliği (chip ile aynı ölçü)
      // her sütunda üst (koyu) ve alt (açık) satır; ADET sütununun üstü ayrıca çizilir
      var cols = [
        { tx: C.stop + cw + 6, top: cell(s.stop, C.item - C.stop - cw - 12, '600', 12), bx: C.stop, bot: cell(s.code || '', C.item - C.stop - 8, '500', 11), bc: INK3 },
        { tx: C.item, top: cell(s.name, C.n - C.item - 8, '600', 12), bx: C.item, mid: s.ids ? cell(s.ids, C.n - C.item - 8, '600', 11) : null, bot: cell(s.spec, C.n - C.item - 8, '500', 11), bc: INK2 },
        { tx: C.n, top: null, bx: C.n, bot: cell((s.vol || '') + (s.kg ? ', ' + s.kg : ''), C.diz - C.n - 8, '600', 11), bc: INK },
        { tx: C.diz, top: cell(s.diz, C.pos - C.diz - 8, '600', 12), bx: C.diz, bot: cell(s.durus, C.pos - C.diz - 8, '500', 11), bc: INK2 },
        { tx: C.pos, top: cell(s.posX, CW - C.pos - 22, '600', 12), bx: C.pos, bot: cell(s.posYZ, CW - C.pos - 22, '500', 11), bc: INK2 }
      ], extra = 0;
      cols.forEach(function (c) { c.tn = c.top ? c.top.l.length : 1; c.mn = c.mid ? c.mid.l.length : 0; extra = Math.max(extra, (c.tn - 1) * 14 + (c.mn + c.bot.l.length - 1) * 13); });
      var rh = 45 + extra;
      if (d.need(yukseklik(on) + rh + 1)) head();
      x = d.x;
      isYaz(on);
      var y = d.y, mid = extra / 2;
      txt(x, String(s.step), M + C.step + 20, y + mid + (s.dir ? 23 : 28), '700 22px ' + FD, INK, 'center');
      if (s.dir) txt(x, s.dir, M + C.step + 20, y + mid + 37, '600 10px ' + FB, INK2, 'center');
      x.strokeStyle = INK2; x.lineWidth = 1.2; x.strokeRect(M + CW - 15.5, y + mid + 14.5, 13, 13);
      chip(x, M + C.stop, y + 18, String(s.order), s.color, s.dark);
      txt(x, s.n, M + C.n, y + 19, '700 18px ' + FD, INK);
      var nw = x.measureText(s.n).width;
      txt(x, s.unit, M + C.n + nw + 4, y + 19, '500 11px ' + FB, INK2);
      cols.forEach(function (c) {
        if (c.top) c.top.l.forEach(function (ln, i) { txt(x, ln, M + c.tx, y + 17 + i * 14, c.top.f, INK); });
        var by = y + 34 + (c.tn - 1) * 14;
        if (c.mid) c.mid.l.forEach(function (ln, i) { txt(x, ln, M + c.bx, by + i * 13, c.mid.f, INK); });
        by += c.mn * 13;
        c.bot.l.forEach(function (ln, i) { txt(x, ln, M + c.bx, by + i * 13, c.bot.f, c.bc); });
      });
      x.fillStyle = LINE; x.fillRect(M, y + rh - 1, CW, 1);
      d.y += rh;
      if (son.length) { if (d.need(yukseklik(son))) head(); x = d.x; isYaz(son); }
    });
    d.y += 14;
  }

  function lists(d, D) {
    var x = d.x;
    function list(title, rows, color) {
      if (!rows.length) return;
      d.title(title); x = d.x;
      rows.forEach(function (r) {
        x.font = '500 12.5px ' + FB;
        var lines = wrap(x, r, CW - 16, 5);
        d.need(lines.length * 16 + 4); x = d.x;
        x.fillStyle = color || INK3; x.fillRect(M + 2, d.y + 5, 5, 5);
        lines.forEach(function (ln, i) { txt(x, ln, M + 16, d.y + 12 + i * 16, '500 12.5px ' + FB, INK); });
        d.y += lines.length * 16 + 4;
      });
      d.y += 10;
    }
    var T = D.T || TR;
    list(T.unplaced, D.unplaced, '#d03b3b');
    list(T.notes, D.notes);
    if (D.lash && D.lash.length) list(T.lash, D.lash, '#d99100');
    d.need(70); x = d.x;
    d.y += 26;
    T.sign.forEach(function (t, i) {
      var w = (CW - 40) / 3, px = M + i * (w + 20);
      x.fillStyle = INK2; x.fillRect(px, d.y + 22, w, 1);
      x.font = '500 11.5px ' + FB;
      txt(x, fitT(x, t + (i === 2 && D.driver ? ': ' + D.driver : ''), w), px, d.y + 37, '500 11.5px ' + FB, INK2);
    });
    d.y += 44;
  }

  // Yükleme fotoğrafları: raporun sonunda, sayfa başına iki fotoğraf ve altında adım / saat
  function photos(d, D) {
    var list = D.photos || [];
    if (!list.length) return;
    d.add(); var x = d.x;
    d.title((D.T || TR).photos);
    list.forEach(function (p) {
      var bw = CW, bh = 440, iw = p.img.naturalWidth || p.img.width || 1, ih = p.img.naturalHeight || p.img.height || 1, s = Math.min(bw / iw, bh / ih);
      if (d.need(ih * s + 30)) x = d.x;
      x = d.x;
      try { x.drawImage(p.img, M + (bw - iw * s) / 2, d.y, iw * s, ih * s); } catch (e) {}
      x.strokeStyle = LINE; x.lineWidth = 1; x.strokeRect(M + (bw - iw * s) / 2 + 0.5, d.y + 0.5, iw * s - 1, ih * s - 1);
      x.font = '500 11.5px ' + FB; txt(x, fitT(x, p.cap || '', CW), M, d.y + ih * s + 16, '500 11.5px ' + FB, INK2);
      d.y += ih * s + 28;
    });
  }

  function build(D) {
    var T = D.T || TR;
    FD = D.fd || FD0; FB = D.fb || FB0;   // Kiril yazı için sistem yazı tipi (gömülü Barlow'da Kiril harf yok)
    try {
      var d = new Doc(D);
      header(d, D); views(d, D); stopsTable(d, D); alerts(d, D);
      if (D.steps.length) stepsTable(d, D);
      lists(d, D);
      photos(d, D);
      d.pages.forEach(function (c, i) {
        var x = c.getContext('2d');
        x.font = '400 10.5px ' + FB; txt(x, fitT(x, T.foot, CW - 90), M, PH - M + 12, '400 10.5px ' + FB, INK3);
        txt(x, T.page + ' ' + (i + 1) + ' / ' + d.pages.length, PW - M, PH - M + 12, '600 11px ' + FB, INK2, 'right');
      });
      return d.pages;
    } finally { FD = FD0; FB = FB0; }
  }

  /* Durak etiketleri: A4 sayfaya iki etiket (üst ve alt yarı). Büyük durak numarası durağın renginde; mallara yapıştırılır.
     L: { items: [{ order, name, code, color, dark, firms, info }], meta, T: { piece } , fd, fb } */
  function labels(L) {
    FD = L.fd || FD0; FB = L.fb || FB0;
    try {
      var pages = [], HH = PH / 2;
      L.items.forEach(function (it, k) {
        var c, x, top;
        if (k % 2 === 0) {
          c = document.createElement('canvas'); c.width = PW * SC; c.height = PH * SC;
          x = c.getContext('2d'); x.scale(SC, SC); x.fillStyle = '#fff'; x.fillRect(0, 0, PW, PH); x.textBaseline = 'alphabetic';
          pages.push(c);
          // kesme çizgisi
          x.strokeStyle = '#9aa6b6'; x.lineWidth = 1; x.setLineDash([6, 6]); x.beginPath(); x.moveTo(16, HH); x.lineTo(PW - 16, HH); x.stroke(); x.setLineDash([]);
        } else { c = pages[pages.length - 1]; x = c.getContext('2d'); }
        top = (k % 2 === 0 ? 0 : HH);
        var y0 = top + M, sq = 230;
        x.fillStyle = it.color; x.fillRect(M, y0, CW, 10);
        rrect(x, M, y0 + 34, sq, sq, 22); x.fill();
        x.fillStyle = it.dark ? '#1c1300' : '#fff'; x.textAlign = 'center';
        x.font = '700 ' + (String(it.order).length > 1 ? 150 : 190) + 'px ' + FD; x.fillText(String(it.order), M + sq / 2, y0 + 34 + sq / 2 + (String(it.order).length > 1 ? 52 : 66));
        x.textAlign = 'left';
        var tx = M + sq + 30, tw = PW - M - tx, ty = y0 + 92;
        x.font = '700 60px ' + FD; txt(x, fitT(x, it.name, tw), tx, ty, '700 60px ' + FD, INK);
        if (it.code) { x.font = '600 28px ' + FB; txt(x, fitT(x, it.code, tw), tx, ty + 42, '600 28px ' + FB, INK2); ty += 42; }
        if (it.firms) {
          x.font = '500 19px ' + FB;
          wrap(x, it.firms, tw, 3).forEach(function (ln, i) { txt(x, ln, tx, ty + 40 + i * 25, '500 19px ' + FB, INK); });
          ty += 40 + Math.min(3, wrap(x, it.firms, tw, 3).length) * 25 - 25;
        }
        if (it.info) { x.font = '600 20px ' + FB; txt(x, fitT(x, it.info, tw), tx, ty + 40, '600 20px ' + FB, INK); }
        x.font = '500 14px ' + FB; txt(x, fitT(x, L.meta || '', CW), M, top + HH - 26, '500 14px ' + FB, INK3);
      });
      return pages;
    } finally { FD = FD0; FB = FB0; }
  }

  function jpeg(canvas, q) {
    var u = canvas.toDataURL('image/jpeg', q || 0.9), b = atob(u.slice(u.indexOf(',') + 1)), a = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
    return { data: a, w: canvas.width, h: canvas.height, url: u };
  }

  // pages: [{data:Uint8Array (JPEG), w, h}] → tek PDF (her sayfa A4, tam sayfa görüntü)
  function pdf(pages) {
    function enc(s) { var a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 255; return a; }
    var chunks = [], off = 0, xref = [];
    function put(u) { chunks.push(u); off += u.length; }
    function obj(n, body, stream) {
      xref[n] = off;
      put(enc(n + ' 0 obj\n' + body + (stream ? '\nstream\n' : '\nendobj\n')));
      if (stream) { put(stream); put(enc('\nendstream\nendobj\n')); }
    }
    put(enc('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'));
    var N = pages.length, kids = [], i;
    for (i = 0; i < N; i++) kids.push((3 + i * 3) + ' 0 R');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + N + ' >>');
    pages.forEach(function (pg, k) {
      var p = 3 + k * 3, content = 'q 595.28 0 0 841.89 0 0 cm /Im0 Do Q';
      obj(p, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ' + (p + 2) + ' 0 R >> >> /Contents ' + (p + 1) + ' 0 R >>');
      obj(p + 1, '<< /Length ' + content.length + ' >>', enc(content));
      obj(p + 2, '<< /Type /XObject /Subtype /Image /Width ' + pg.w + ' /Height ' + pg.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + pg.data.length + ' >>', pg.data);
    });
    var total = 3 + N * 3, start = off, x = 'xref\n0 ' + total + '\n0000000000 65535 f \n';
    for (i = 1; i < total; i++) x += ('0000000000' + xref[i]).slice(-10) + ' 00000 n \n';
    x += 'trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n' + start + '\n%%EOF\n';
    put(enc(x));
    return new Blob(chunks, { type: 'application/pdf' });
  }

  return { build: build, labels: labels, jpeg: jpeg, pdf: pdf, FD: FD0, FB: FB0, TR: TR };
})();

