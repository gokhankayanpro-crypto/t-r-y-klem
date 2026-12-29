/* Düz (2B) çizim: üstten ve yandan görünüm. Raporda ve 3B açılamayan cihazlarda kullanılır. */
var Draw2D = (function () {
  'use strict';

  function covered(b, list, kind) {
    var a = kind === 'top' ? b.dx * b.dy : b.dx * b.dz, c = 0;
    for (var i = 0; i < list.length; i++) {
      var q = list[i];
      if (q === b) continue;
      var ox = Math.min(b.x + b.dx, q.x + q.dx) - Math.max(b.x, q.x);
      if (ox <= 0) continue;
      if (kind === 'top') {
        if (q.z < b.z + b.dz - 0.01) continue;
        var oy = Math.min(b.y + b.dy, q.y + q.dy) - Math.max(b.y, q.y);
        if (oy > 0) c += ox * oy;
      } else {
        if (q.y > b.y - 0.01) continue;
        var oz = Math.min(b.z + b.dz, q.z + q.dz) - Math.max(b.z, q.z);
        if (oz > 0) c += ox * oz;
      }
    }
    return c > a * 0.45;
  }

  var YAN = [0.5, 0.42, 0.58, 0.35, 0.65, 0.27, 0.73, 0.2, 0.8, 0.12, 0.88];
  // Rolik yığınında numaranın yazılacağı rolik: üstü örtülmemişlerin ortasına en yakın olan. Hepsi örtülüyse yazılmaz.
  function rolikYeri(sira) {
    var by = {}, out = [], id;
    sira.forEach(function (o) { if (o.i >= 0) (by[o.b.id] = by[o.b.id] || []).push(o.r); });
    for (id in by) {
      var l = by[id], ad = Math.max(1, Math.floor(l.length / 12)), acik = [], i, j, cx = 0, cy = 0, en = null, d, bd = Infinity;
      for (i = 0; i < l.length; i += ad) {
        var r = l[i], ort = 0;
        for (j = r.no + 1; j < sira.length && ort < r.w * r.h * 0.5; j++) {
          var q = sira[j].r, a = Math.min(r.x + r.w, q.x + q.w) - Math.max(r.x, q.x), b = Math.min(r.y + r.h, q.y + q.h) - Math.max(r.y, q.y);
          if (a > 0 && b > 0) ort += a * b;
        }
        if (ort < r.w * r.h * 0.5) { acik.push(r); cx += r.x + r.w / 2; cy += r.y + r.h / 2; }
      }
      for (i = 0; i < acik.length; i++) { d = Math.abs(acik[i].x + acik[i].w / 2 - cx / acik.length) + Math.abs(acik[i].y + acik[i].h / 2 - cy / acik.length); if (d < bd) { bd = d; en = acik[i]; } }
      if (en) out.push(en);
    }
    return out;
  }
  // Direk, gırgır, ştanga, takoz: üstten bakışta duvar dibindeki kare ve enine çizgi, yandan bakışta dikine çizgi ve nokta
  function sabitler(ctx, kind, data, o) {
    if (!data.sabit) return;
    var T = data.truck, s = o.s, ust = kind === 'top';
    function X(x) { return o.ox + x * s; }
    function Y(v) { return o.oy + ((ust ? T.W : T.H) - v) * s; }
    function kutu(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); ctx.strokeStyle = 'rgba(15,27,45,.85)'; ctx.lineWidth = 0.7; ctx.strokeRect(x, y, w, h); }
    function cizgi(x0, y0, x1, y1, c, k) {
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
      ctx.lineWidth = k + 1.6; ctx.strokeStyle = c === '#ffffff' ? 'rgba(15,27,45,.9)' : 'rgba(255,255,255,.9)'; ctx.stroke();
      ctx.lineWidth = k; ctx.strokeStyle = c; ctx.stroke();
    }
    data.sabit.parca.forEach(function (p) {
      var c = data.renk[p.tur], x, w, h, v;
      if (p.tur === 'direk') {
        if (ust) { v = Y(p.y < T.W / 2 ? 0 : T.W); kutu(X(p.x + p.dx / 2) - 3, v - 3, 6, 6, c); }
        else if (p.y < T.W / 2) { w = Math.max(3, p.dx * s); kutu(X(p.x + p.dx / 2) - w / 2, Y(p.z + p.dz), w, p.dz * s, c); }   // yandan bakışta yalnız bakılan yandakiler
      } else if (p.tur === 'girgir') {
        if (ust) cizgi(X(p.x), Y(0), X(p.x), Y(T.W), c, 1.8);
        else { v = p.hat.map(function (q) { return q[1]; }); cizgi(X(p.x), Y(Math.min.apply(null, v)), X(p.x), Y(Math.max.apply(null, v)), c, 1.8); }
      } else if (p.tur === 'stanga') {
        if (ust) cizgi(X(p.x), Y(0), X(p.x), Y(T.W), c, 3);
        else { ctx.beginPath(); ctx.arc(X(p.x), Y(p.z), 3.6, 0, 2 * Math.PI); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = '#fff'; ctx.stroke(); }
      } else if (!ust && p.y < T.W / 2) { w = Math.max(2, p.dx * s); h = Math.max(1.5, p.dz * s); x = X(p.x + p.dx / 2) - w / 2; ctx.fillStyle = c; ctx.fillRect(x, Y(p.z + p.dz / 2) - h / 2, w, h); }
    });
  }

  // kind: 'top' (kabin solda, sol duvar altta) | 'side' (soldan bakış)
  // data: { truck:{L,W,H}, blocks (rl taşıyan blok dökme roliktir: tek tek çizilir), vis(b), colorOf(b), label(b), rnd(b) (yuvarlak malın ekseni), sabit: { parca } (direk, gırgır, ştanga, takoz), renk: { tür: renk } }
  // st: { floor, frame, line, ink, font, nums, ruler, hi }
  function view(ctx, kind, box, data, st) {
    var T = data.truck, L = T.L, D = kind === 'top' ? T.W : T.H;
    var rul = st.ruler ? 22 : 0, cap = st.caps ? 16 : 0;
    var s = Math.min(box.w / L, (box.h - rul - cap) / D);
    var w = L * s, h = D * s, ox = box.x + (box.w - w) / 2, oy = box.y + cap;
    ctx.save();
    ctx.lineJoin = 'miter';
    if (st.caps) {
      // st.capT: başka dilde rapor için yazılar { cab, door, top, side }
      var CT = st.capT || { cab: 'Kabin', door: 'Kapı', top: 'Üstten (alt kenar: sol duvar)', side: 'Yandan (sol taraftan bakış)' };
      ctx.font = '700 11px ' + st.font; ctx.fillStyle = st.ink; ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left'; ctx.fillText(CT.cab, ox, oy - 5);
      ctx.textAlign = 'right'; ctx.fillText(CT.door, ox + w, oy - 5);
      ctx.textAlign = 'center'; ctx.fillStyle = st.mute || st.ink;
      ctx.font = '600 11px ' + st.font;
      ctx.fillText(kind === 'top' ? CT.top : CT.side, ox + w / 2, oy - 5);
    }
    ctx.fillStyle = st.floor; ctx.fillRect(ox, oy, w, h);
    var list = data.blocks.filter(function (b) { return data.vis(b); });
    // Çizim sırası: üstten bakışta alttakiler, yandan bakışta uzaktakiler önce. Rolikler tek tek sıraya girer (i: rl içindeki yeri)
    var sira = [], rects = [];
    list.forEach(function (b) {
      if (!b.rl) { sira.push({ b: b, i: -1, k: kind === 'top' ? b.z : -b.y }); return; }
      for (var i = 0; i < b.rl.length; i += 2) sira.push({ b: b, i: i, k: kind === 'top' ? b.z + b.rl[i + 1] - b.uy / 2 : -(b.y + b.rl[i] - b.uy / 2) });
    });
    sira.sort(function (a, b) { return a.k - b.k; });
    sira.forEach(function (o, no) {
      if (o.i >= 0) {
        var c = o.b, r = c.uy / 2 * s, e = { b: c, no: no, x: ox + c.x * s, w: c.dx * s, h: 2 * r, y: oy + (kind === 'top' ? T.W - c.y - c.rl[o.i] : T.H - c.z - c.rl[o.i + 1]) * s - r };
        o.r = e;
        ctx.fillStyle = data.colorOf(c); ctx.fillRect(e.x, e.y, e.w, e.h);
        ctx.strokeStyle = st.line; ctx.lineWidth = c.id === st.hi ? 1.8 : 0.6; ctx.strokeRect(e.x, e.y, e.w, e.h);
        return;
      }
      var b = o.b;
      var x = ox + b.x * s, bw = b.dx * s, y, bh, nu = b.nx, nv;
      if (kind === 'top') { y = oy + (T.W - b.y - b.dy) * s; bh = b.dy * s; nv = b.ny; }
      else { y = oy + (T.H - b.z - b.dz) * s; bh = b.dz * s; nv = b.nz; }
      ctx.fillStyle = data.colorOf(b);
      // enine yatan rulolar yandan bakınca daire görünür
      if (kind === 'side' && data.rnd && data.rnd(b) === 1 && bw / nu >= 5) {
        ctx.strokeStyle = st.line; ctx.lineWidth = b.id === st.hi ? 1.8 : 0.8;
        for (var p = 0; p < nu; p++) for (var q = 0; q < nv; q++) {
          ctx.beginPath(); ctx.ellipse(x + bw * (p + 0.5) / nu, y + bh * (q + 0.5) / nv, bw / nu / 2, bh / nv / 2, 0, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
        }
        rects.push({ b: b, x: x, y: y, w: bw, h: bh }); o.r = rects[rects.length - 1];
        return;
      }
      ctx.fillRect(x, y, bw, bh);
      ctx.strokeStyle = st.cell || 'rgba(0,0,0,.28)'; ctx.lineWidth = 0.6; ctx.beginPath();
      var i;
      if (bw / nu >= 4) for (i = 1; i < nu; i++) { ctx.moveTo(x + bw * i / nu, y); ctx.lineTo(x + bw * i / nu, y + bh); }
      if (bh / nv >= 4) for (i = 1; i < nv; i++) { ctx.moveTo(x, y + bh * i / nv); ctx.lineTo(x + bw, y + bh * i / nv); }
      ctx.stroke();
      ctx.strokeStyle = st.line; ctx.lineWidth = b.id === st.hi ? 2.4 : 1; ctx.strokeRect(x, y, bw, bh);
      rects.push({ b: b, x: x, y: y, w: bw, h: bh }); o.r = rects[rects.length - 1];
    });
    sabitler(ctx, kind, data, { ox: ox, oy: oy, s: s });
    if (st.nums) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var cizik = !data.sabit ? [] : data.sabit.parca.filter(function (p) { return p.tur === 'girgir' || p.tur === 'stanga' || (p.tur === 'direk' && kind !== 'top' && p.y < T.W / 2); }).map(function (p) { return ox + (p.x + (p.dx || 0) / 2) * s; });
      rects.concat(rolikYeri(sira)).forEach(function (r) {
        if (!r.b.rl && covered(r.b, list, kind)) return;
        var t = String(data.label ? data.label(r.b) : r.b.step);
        if (r.w < 11 || r.h < (r.b.rl ? 4 : 10)) return;
        // uzun yazı (mal adı) sığmıyorsa kısaltılır; yalnız numara kalana kadar
        if (t.length > 5 && r.w < t.length * 4.2 + 6) { var cut = Math.floor((r.w - 6) / 4.2), no = String(r.b.step); t = cut >= no.length + 4 ? t.slice(0, cut - 1) + '…' : no; }
        var fs = Math.max(8, Math.min(15, Math.min(r.h * (r.b.rl ? 0.85 : 0.62), r.w / (t.length * (t.length > 5 ? 0.46 : 0.62) + 0.4))));
        ctx.font = '700 ' + fs + 'px ' + st.font;
        var nx = r.x + r.w / 2, yari = ctx.measureText(t).width / 2 + 3;
        if (cizik.length) YAN.some(function (q) {   // ortasından kayış, direk ya da ştanga geçiyorsa numara yana kayar
          var x = r.x + r.w * q;
          if (x - yari < r.x || x + yari > r.x + r.w || cizik.some(function (c) { return Math.abs(c - x) < yari; })) return false;
          nx = x; return true;
        });
        ctx.lineWidth = 2.6; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.strokeText(t, nx, r.y + r.h / 2 + 0.5);
        ctx.fillStyle = '#fff'; ctx.fillText(t, nx, r.y + r.h / 2 + 0.5);
      });
    }
    ctx.strokeStyle = st.frame; ctx.lineWidth = 1.6; ctx.strokeRect(ox, oy, w, h);
    if (st.ruler) {
      ctx.strokeStyle = st.frame; ctx.fillStyle = st.mute || st.ink; ctx.lineWidth = 1; ctx.font = '500 10px ' + st.font;
      ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.beginPath();
      for (var m = 0; m <= L + 0.01; m += 100) {
        var px = ox + m * s, big = (m / 100) % 2 === 0;
        ctx.moveTo(px, oy + h); ctx.lineTo(px, oy + h + (big ? 6 : 3));
        if (big) ctx.fillText((m / 100) + (m === 0 ? '' : ' m'), px, oy + h + 8);
      }
      ctx.stroke();
    }
    ctx.restore();
    return { x: ox, y: oy, w: w, h: h, s: s };
  }

  return { view: view };
})();

