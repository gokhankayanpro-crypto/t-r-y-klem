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

  // kind: 'top' (kabin solda, sol duvar altta) | 'side' (soldan bakış)
  // data: { truck:{L,W,H}, blocks, vis(b), colorOf(b), label(b), rnd(b) (yuvarlak malın ekseni) }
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
    if (kind === 'top') list.sort(function (a, b) { return a.z - b.z; }); else list.sort(function (a, b) { return b.y - a.y; });
    var rects = [];
    list.forEach(function (b) {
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
        rects.push({ b: b, x: x, y: y, w: bw, h: bh });
        return;
      }
      ctx.fillRect(x, y, bw, bh);
      ctx.strokeStyle = st.cell || 'rgba(0,0,0,.28)'; ctx.lineWidth = 0.6; ctx.beginPath();
      var i;
      if (bw / nu >= 4) for (i = 1; i < nu; i++) { ctx.moveTo(x + bw * i / nu, y); ctx.lineTo(x + bw * i / nu, y + bh); }
      if (bh / nv >= 4) for (i = 1; i < nv; i++) { ctx.moveTo(x, y + bh * i / nv); ctx.lineTo(x + bw, y + bh * i / nv); }
      ctx.stroke();
      ctx.strokeStyle = st.line; ctx.lineWidth = b.id === st.hi ? 2.4 : 1; ctx.strokeRect(x, y, bw, bh);
      rects.push({ b: b, x: x, y: y, w: bw, h: bh });
    });
    if (st.nums) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      rects.forEach(function (r) {
        if (covered(r.b, list, kind)) return;
        var t = String(data.label ? data.label(r.b) : r.b.step);
        if (r.w < 11 || r.h < 10) return;
        // uzun yazı (mal adı) sığmıyorsa kısaltılır; yalnız numara kalana kadar
        if (t.length > 5 && r.w < t.length * 4.2 + 6) { var cut = Math.floor((r.w - 6) / 4.2), no = String(r.b.step); t = cut >= no.length + 4 ? t.slice(0, cut - 1) + '…' : no; }
        var fs = Math.max(8, Math.min(15, Math.min(r.h * 0.62, r.w / (t.length * (t.length > 5 ? 0.46 : 0.62) + 0.4))));
        ctx.font = '700 ' + fs + 'px ' + st.font;
        ctx.lineWidth = 2.6; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.strokeText(t, r.x + r.w / 2, r.y + r.h / 2 + 0.5);
        ctx.fillStyle = '#fff'; ctx.fillText(t, r.x + r.w / 2, r.y + r.h / 2 + 0.5);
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

