/* 3 boyutlu dorse görünümü (WebGL). Eksenler: x kabin→kapı, y sol→sağ duvar, z zemin→tavan. */
var Viewer3D = (function () {
  'use strict';
  var STRIDE = 14, DEG = Math.PI / 180, FOV = 26 * DEG;

  var VS = [
    'attribute vec3 aPos; attribute vec3 aNor; attribute vec3 aCol; attribute vec2 aUV; attribute vec2 aSize; attribute float aState;',
    'uniform mat4 uMVP;',
    'varying vec3 vCol; varying vec2 vUV; varying vec2 vSize; varying float vState; varying float vShade;',
    'void main(){',
    '  gl_Position = uMVP * vec4(aPos, 1.0);',
    '  float d = max(dot(aNor, vec3(0.549, -0.249, 0.798)), 0.0);',
    '  vShade = 0.64 + 0.30 * d + 0.11 * (0.5 + 0.5 * aNor.z);',
    '  vCol = aCol; vUV = aUV; vSize = aSize; vState = aState;',
    '}'].join('\n');
  var FS_HEAD = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH', 'precision highp float;', '#else', 'precision mediump float;', '#endif',
    'varying vec3 vCol; varying vec2 vUV; varying vec2 vSize; varying float vState; varying float vShade;',
    'uniform vec3 uEdge; uniform vec3 uHi; uniform vec3 uBad; uniform vec3 uDim; uniform float uPx; uniform float uLine; uniform float uA;'
  ].join('\n');
  // Köşenin durumu (vState): birler basamağı 0 olağan, 1 soluk, 2 seçili, 3 düz (çizgisiz), 4 geçersiz yer; onlar basamağı yüzeyin dokusu:
  // 1 yuvarlak mal, 2 rolik, 3 streçli rolik paketi, 4 paletli roliğin ucu, 5 paletli roliğin yanı, 6 çuval
  var FS_BODY = [
    // Roliğin ucu: sarım izi, karton boru, ortadaki delik. r: merkezden uzaklık (kenarda 1), w: bir pikselin payı
    'vec3 rolikUcu(vec3 c, float r, float w) {',
    '  c = mix(c, c * 0.74, smoothstep(0.60 - w, 0.60 + w, r) * (1.0 - smoothstep(0.67 - w, 0.67 + w, r)));',
    '  c = mix(vec3(0.74, 0.58, 0.38), c, smoothstep(0.27 - w, 0.27 + w, r));',
    '  return mix(vec3(0.13, 0.11, 0.10), c, smoothstep(0.16 - w, 0.16 + w, r));',
    '}',
    // Birbirinin arasına oturmuş roliklerde en yakın merkeze uzaklık (yarıçap 1). q: roliğin çapı 1 birim, en: yüzün eni
    'float petek(vec2 q, float en) {',
    '  float j = floor((q.y - 0.5) / 0.866), d = 9.0;',
    '  for (int i = 0; i < 2; i++) {',
    '    float m = j + float(i), tek = mod(m + 2.0, 2.0) > 0.5 ? 0.5 : 0.0, x = clamp(floor(q.x - tek) + 0.5 + tek, 0.5 + tek, en - 0.5 - tek);',
    '    d = min(d, length(q - vec2(x, 0.5 + m * 0.866)));',
    '  }',
    '  return d * 2.0;',
    '}',
    'void main(){',
    '  float tur = floor(vState / 10.0 + 0.01), st = vState - 10.0 * tur, rolik = (tur > 1.5 && tur < 3.5) ? 1.0 : 0.0, uc = rolik * step(1.5, vSize.x);',
    '  vec2 fw = FW;',
    '  vec3 base = vCol;',
    '  if (uc > 0.5) {',
    '    float r = length(vUV), w = max(fw.x, fw.y);',
    '    if (tur > 2.5) {',   // streçle sarılı yedi ince rolik
    '      float a = floor(atan(vUV.y, vUV.x) / 1.0471976 + 0.5) * 1.0471976;',
    '      r = 3.0 * (r < 0.3334 ? r : length(vUV - 0.66667 * vec2(cos(a), sin(a)))); w *= 3.0;',
    '      base = mix(rolikUcu(base, r, w), base * 0.42, smoothstep(0.90 - w, 0.90 + w, r));',
    '    } else base = rolikUcu(base, r, w);',
    '  } else if (tur > 2.5 && tur < 3.5) base = mix(base * (0.80 + 0.22 * abs(sin(vUV.y * 18.849556))), vec3(1.0), 0.06);',
    '  else if (tur > 3.5 && tur < 4.5) { float r = petek(vUV, vSize.x), w = 2.0 * max(fw.x, fw.y); base = mix(rolikUcu(base, r, w), base * 0.42, smoothstep(0.90 - w, 0.90 + w, r)); }',
    '  else if (tur > 4.5 && tur < 5.5) base = mix(base * (0.72 + 0.30 * abs(sin(vUV.y * 3.1415927))), base * 0.94, smoothstep(0.2, 0.6, fw.y));',
    '  else if (tur > 5.5) { vec2 f = abs(fract(vUV) - 0.5) * 2.0; f = f * f * f; base *= 1.05 - 0.36 * max(f.x * f.x, f.y * f.y) - 0.10 * f.x * f.y; }',
    '  if (st > 0.5 && st < 1.5) base = mix(base, uDim, 0.62);',
    '  vec3 col = base * vShade;',
    '  if (st > 2.5 && st < 3.5) { gl_FragColor = vec4(col * uA, uA); return; }',
    '  vec2 dist = abs(fract(vUV + 0.5) - 0.5) / fw;',
    '  vec2 fade = 1.0 - smoothstep(0.12, 0.36, fw);',
    '  float wl = 0.5 * uPx;',
    '  vec2 ln = (1.0 - smoothstep(wl, wl + 1.0, dist)) * fade;',
    '  if (tur > 0.5 && tur < 5.5) ln = vec2(0.0);',   // parça çizgileri yalnız kutu ve çuvalda
    '  col = mix(col, col * 0.55, max(ln.x, ln.y) * uLine);',
    '  vec2 e = min(vUV, vSize - vUV) / fw;',
    '  float de = rolik > 0.5 ? (uc > 0.5 ? (3.0 - vSize.x) / FS : e.x) : min(e.x, e.y);',
    '  float hi = (st > 1.5 && st < 2.5) || st > 3.5 ? 1.0 : 0.0;',
    '  float bw = mix(1.0, 3.4, hi) * uPx;',
    '  float border = 1.0 - smoothstep(bw, bw + 1.0, de);',
    '  vec3 ec = st > 3.5 ? uBad : (hi > 0.5 ? uHi : uEdge);',
    '  col = mix(col, ec, border * mix(0.78, 1.0, hi));',
    '  float inner = (1.0 - smoothstep(uPx, uPx + 1.0, de)) * hi;',
    '  col = mix(col, uEdge, inner);',
    '  float al = uA < 1.0 ? mix(uA, 0.95, border) : 1.0;',
    '  gl_FragColor = vec4(col * al, al);',
    '}'].join('\n');

  function m4mul(a, b) {
    var o = new Float32Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  }
  function m4inv(m) {
    var inv = new Float32Array(16), i;
    inv[0] = m[5] * m[10] * m[15] - m[5] * m[11] * m[14] - m[9] * m[6] * m[15] + m[9] * m[7] * m[14] + m[13] * m[6] * m[11] - m[13] * m[7] * m[10];
    inv[4] = -m[4] * m[10] * m[15] + m[4] * m[11] * m[14] + m[8] * m[6] * m[15] - m[8] * m[7] * m[14] - m[12] * m[6] * m[11] + m[12] * m[7] * m[10];
    inv[8] = m[4] * m[9] * m[15] - m[4] * m[11] * m[13] - m[8] * m[5] * m[15] + m[8] * m[7] * m[13] + m[12] * m[5] * m[11] - m[12] * m[7] * m[9];
    inv[12] = -m[4] * m[9] * m[14] + m[4] * m[10] * m[13] + m[8] * m[5] * m[14] - m[8] * m[6] * m[13] - m[12] * m[5] * m[10] + m[12] * m[6] * m[9];
    inv[1] = -m[1] * m[10] * m[15] + m[1] * m[11] * m[14] + m[9] * m[2] * m[15] - m[9] * m[3] * m[14] - m[13] * m[2] * m[11] + m[13] * m[3] * m[10];
    inv[5] = m[0] * m[10] * m[15] - m[0] * m[11] * m[14] - m[8] * m[2] * m[15] + m[8] * m[3] * m[14] + m[12] * m[2] * m[11] - m[12] * m[3] * m[10];
    inv[9] = -m[0] * m[9] * m[15] + m[0] * m[11] * m[13] + m[8] * m[1] * m[15] - m[8] * m[3] * m[13] - m[12] * m[1] * m[11] + m[12] * m[3] * m[9];
    inv[13] = m[0] * m[9] * m[14] - m[0] * m[10] * m[13] - m[8] * m[1] * m[14] + m[8] * m[2] * m[13] + m[12] * m[1] * m[10] - m[12] * m[2] * m[9];
    inv[2] = m[1] * m[6] * m[15] - m[1] * m[7] * m[14] - m[5] * m[2] * m[15] + m[5] * m[3] * m[14] + m[13] * m[2] * m[7] - m[13] * m[3] * m[6];
    inv[6] = -m[0] * m[6] * m[15] + m[0] * m[7] * m[14] + m[4] * m[2] * m[15] - m[4] * m[3] * m[14] - m[12] * m[2] * m[7] + m[12] * m[3] * m[6];
    inv[10] = m[0] * m[5] * m[15] - m[0] * m[7] * m[13] - m[4] * m[1] * m[15] + m[4] * m[3] * m[13] + m[12] * m[1] * m[7] - m[12] * m[3] * m[5];
    inv[14] = -m[0] * m[5] * m[14] + m[0] * m[6] * m[13] + m[4] * m[1] * m[14] - m[4] * m[2] * m[13] - m[12] * m[1] * m[6] + m[12] * m[2] * m[5];
    inv[3] = -m[1] * m[6] * m[11] + m[1] * m[7] * m[10] + m[5] * m[2] * m[11] - m[5] * m[3] * m[10] - m[9] * m[2] * m[7] + m[9] * m[3] * m[6];
    inv[7] = m[0] * m[6] * m[11] - m[0] * m[7] * m[10] - m[4] * m[2] * m[11] + m[4] * m[3] * m[10] + m[8] * m[2] * m[7] - m[8] * m[3] * m[6];
    inv[11] = -m[0] * m[5] * m[11] + m[0] * m[7] * m[9] + m[4] * m[1] * m[11] - m[4] * m[3] * m[9] - m[8] * m[1] * m[7] + m[8] * m[3] * m[5];
    inv[15] = m[0] * m[5] * m[10] - m[0] * m[6] * m[9] - m[4] * m[1] * m[10] + m[4] * m[2] * m[9] + m[8] * m[1] * m[6] - m[8] * m[2] * m[5];
    var det = m[0] * inv[0] + m[1] * inv[4] + m[2] * inv[8] + m[3] * inv[12];
    if (!det) return null;
    det = 1 / det;
    for (i = 0; i < 16; i++) inv[i] *= det;
    return inv;
  }
  function tp(m, x, y, z) {
    return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], m[3] * x + m[7] * y + m[11] * z + m[15]];
  }

  /* ---------- geometri ---------- */
  function Geo() { this.a = []; }
  Geo.prototype.v = function (p, n, c, u, v, su, sv, st) { this.a.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], u, v, su, sv, st); };
  Geo.prototype.quad = function (p0, p1, p2, p3, n, c, su, sv, uv, st) {
    var P = [p0, p1, p2, p0, p2, p3], U = [uv[0], uv[1], uv[2], uv[0], uv[2], uv[3]];
    for (var i = 0; i < 6; i++) this.v(P[i], n, c, U[i][0], U[i][1], su, sv, st);
  };
  Geo.prototype.box = function (x0, y0, z0, x1, y1, z1, c, nx, ny, nz, st) {
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], c, nx, ny, [[0, 0], [nx, 0], [nx, ny], [0, ny]], st);
    this.quad([x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [0, 0, -1], c, nx, ny, [[0, 0], [0, ny], [nx, ny], [nx, 0]], st);
    this.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0], c, ny, nz, [[0, 0], [ny, 0], [ny, nz], [0, nz]], st);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], c, ny, nz, [[0, 0], [0, nz], [ny, nz], [ny, 0]], st);
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], c, nx, nz, [[0, 0], [nx, 0], [nx, nz], [0, nz]], st);
    this.quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0], c, nx, nz, [[0, 0], [0, nz], [nx, nz], [nx, 0]], st);
  };
  Geo.prototype.wheel = function (cx, cy, cz, r, w, c, hub) {
    var N = 20, y0 = cy - w / 2, y1 = cy + w / 2, i;
    for (i = 0; i < N; i++) {
      var a0 = i / N * 2 * Math.PI, a1 = (i + 1) / N * 2 * Math.PI;
      var c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      var n0 = [c0, 0, s0], n1 = [c1, 0, s1];
      var p00 = [cx + r * c0, y0, cz + r * s0], p01 = [cx + r * c0, y1, cz + r * s0], p10 = [cx + r * c1, y0, cz + r * s1], p11 = [cx + r * c1, y1, cz + r * s1];
      this.v(p00, n0, c, 0, 0, 0, 0, 3); this.v(p01, n0, c, 0, 0, 0, 0, 3); this.v(p11, n1, c, 0, 0, 0, 0, 3);
      this.v(p00, n0, c, 0, 0, 0, 0, 3); this.v(p11, n1, c, 0, 0, 0, 0, 3); this.v(p10, n1, c, 0, 0, 0, 0, 3);
      this.v([cx, y0, cz], [0, -1, 0], hub, 0, 0, 0, 0, 3); this.v(p00, [0, -1, 0], c, 0, 0, 0, 0, 3); this.v(p10, [0, -1, 0], c, 0, 0, 0, 0, 3);
      this.v([cx, y1, cz], [0, 1, 0], hub, 0, 0, 0, 0, 3); this.v(p11, [0, 1, 0], c, 0, 0, 0, 0, 3); this.v(p01, [0, 1, 0], c, 0, 0, 0, 0, 3);
    }
  };

  // Yatık silindir (rulo, top): ax 0 ekseni dorse boyunca, 1 enine. Uçlardaki çember, yan yana duran parçaları ayırır.
  Geo.prototype.rod = function (x0, y0, z0, x1, y1, z1, c, ax, st, N) {
    var g = this, u0 = ax ? y0 : x0, u1 = ax ? y1 : x1, cv = ax ? (x0 + x1) / 2 : (y0 + y1) / 2, rv = ax ? (x1 - x0) / 2 : (y1 - y0) / 2, cz = (z0 + z1) / 2, rz = (z1 - z0) / 2, s = 10 + st;
    function P(u, v, z) { return ax ? [v, u, z] : [u, v, z]; }
    function tri(a, b, d) {   // her üçgenin ön yüzü dışa bakar
      var p = a[0], q = b[0], r = d[0], n = a[1], e = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], f = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
      if ((e[1] * f[2] - e[2] * f[1]) * n[0] + (e[2] * f[0] - e[0] * f[2]) * n[1] + (e[0] * f[1] - e[1] * f[0]) * n[2] < 0) { p = b; b = d; d = p; }
      g.v(a[0], a[1], c, a[2], 0.5, a[3], 1, s); g.v(b[0], b[1], c, b[2], 0.5, b[3], 1, s); g.v(d[0], d[1], c, d[2], 0.5, d[3], 1, s);
    }
    for (var i = 0; i < N; i++) {
      var a0 = i / N * 2 * Math.PI, a1 = (i + 1) / N * 2 * Math.PI, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      var n0 = P(0, c0, s0), n1 = P(0, c1, s1), v0 = cv + rv * c0, v1 = cv + rv * c1, w0 = cz + rz * s0, w1 = cz + rz * s1;
      var A = [P(u0, v0, w0), n0, 0, 1], B = [P(u1, v0, w0), n0, 1, 1], C = [P(u1, v1, w1), n1, 1, 1], D = [P(u0, v1, w1), n1, 0, 1], e0 = P(-1, 0, 0), e1 = P(1, 0, 0);
      tri(A, B, C); tri(A, C, D);
      tri([P(u0, cv, cz), e0, 1, 2], [A[0], e0, 2, 2], [D[0], e0, 2, 2]);
      tri([P(u1, cv, cz), e1, 1, 2], [B[0], e1, 2, 2], [C[0], e1, 2, 2]);
    }
  };

  // Dökme rolik: dorse boyunca yatan silindir. Uçlarda vUV dairedeki yeri, vSize.x kenara yakınlığı (2 orta, 3 kenar) taşır; boru ve sarım izini gölgelendirici çizer.
  Geo.prototype.rol = function (x0, x1, y, z, r, c, st, N) {
    for (var i = 0; i < N; i++) {
      var a0 = i / N * 2 * Math.PI, a1 = (i + 1) / N * 2 * Math.PI, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1), v0 = i / N, v1 = (i + 1) / N;
      var n0 = [0, c0, s0], n1 = [0, c1, s1], y0 = y + r * c0, z0 = z + r * s0, y1 = y + r * c1, z1 = z + r * s1;
      this.v([x0, y0, z0], n0, c, 0, v0, 1, 1, st); this.v([x1, y1, z1], n1, c, 1, v1, 1, 1, st); this.v([x1, y0, z0], n0, c, 1, v0, 1, 1, st);
      this.v([x0, y0, z0], n0, c, 0, v0, 1, 1, st); this.v([x0, y1, z1], n1, c, 0, v1, 1, 1, st); this.v([x1, y1, z1], n1, c, 1, v1, 1, 1, st);
      this.v([x1, y, z], [1, 0, 0], c, 0, 0, 2, 2, st); this.v([x1, y0, z0], [1, 0, 0], c, c0, s0, 3, 2, st); this.v([x1, y1, z1], [1, 0, 0], c, c1, s1, 3, 2, st);
      this.v([x0, y, z], [-1, 0, 0], c, 0, 0, 2, 2, st); this.v([x0, y1, z1], [-1, 0, 0], c, c1, s1, 3, 2, st); this.v([x0, y0, z0], [-1, 0, 0], c, c0, s0, 3, 2, st);
    }
  };
  function ton(c, k) { return [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)]; }
  var OYNA = [1, 0.92, 1.05, 0.96, 1.08, 0.89, 1.02], TAHTA = [0.70, 0.54, 0.34];   // OYNA: yan yana duran aynı renk rolikler birbirinden ayrılsın
  // Paletli rolik: tahta palet, üstünde birbirinin arasına oturmuş rolikler (yüzeye çizilir; parça başına iki kutu)
  Geo.prototype.paletli = function (x, y, z, l, w, h, c, st) {
    var g = this, t = Math.min(14, h * 0.15), n = Math.max(1, Math.round(w / 20)), D = w / n, s = Math.max(1, 1 + Math.floor(((h - t) / D - 1) / 0.866 + 0.25)), e = 1 + (s - 1) * 0.866, x1 = x + l, y1 = y + w, z0 = z + t, z1 = z + h, tk = st === 1 ? 1 : 0;
    g.box(x, y, z, x1, y1, z0, TAHTA, 3, 3, 1, st === 2 || st === 4 ? st : tk);
    g.quad([x, y, z1], [x1, y, z1], [x1, y1, z1], [x, y1, z1], [0, 0, 1], c, 1, n, [[0, 0], [1, 0], [1, n], [0, n]], 50 + st);
    g.quad([x, y, z0], [x, y1, z0], [x1, y1, z0], [x1, y, z0], [0, 0, -1], c, 1, n, [[0, 0], [0, n], [1, n], [1, 0]], 50 + st);
    g.quad([x1, y, z0], [x1, y1, z0], [x1, y1, z1], [x1, y, z1], [1, 0, 0], c, n, e, [[0, 0], [n, 0], [n, e], [0, e]], 40 + st);
    g.quad([x, y, z0], [x, y, z1], [x, y1, z1], [x, y1, z0], [-1, 0, 0], c, n, e, [[0, 0], [0, e], [n, e], [n, 0]], 40 + st);
    g.quad([x, y, z0], [x1, y, z0], [x1, y, z1], [x, y, z1], [0, -1, 0], c, 1, s, [[0, 0], [1, 0], [1, s], [0, s]], 50 + st);
    g.quad([x, y1, z0], [x, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0], c, 1, s, [[0, 0], [0, s], [1, s], [1, 0]], 50 + st);
  };
  // Sabitleme parçaları. on: öne çıkarılmış (uzaktan seçilsin diye kalın çizilir)
  var PARCA = {
    kutu: function (g, p, c) { g.box(p.x, p.y, p.z, p.x + p.dx, p.y + p.dy, p.z + p.dz, c, 1, 1, 1, 3); },
    direk: function (g, p, c) { var k = p.on ? 4 : 0; g.box(p.x - k, p.y, p.z, p.x + p.dx + k, p.y + p.dy, p.z + p.dz, c, 1, 1, 1, 3); },
    stanga: function (g, p, c) {   // enine çubuk, iki ucunda pabuç
      var r = p.on ? 6 : 3.5;
      g.rod(p.x - r, p.y + 2, p.z - r, p.x + r, p.y + p.dy - 2, p.z + r, c, 1, 3, 10);
      [p.y, p.y + p.dy - 3].forEach(function (y) { g.box(p.x - r - 3, y, p.z - r - 3, p.x + r + 3, y + 3, p.z + r + 3, ton(c, 0.5), 1, 1, 1, 3); });
    },
    girgir: function (g, p, c) {   // yükün üstünden aşan kayış
      var P = p.hat, e = p.on ? 8 : 5, x0 = p.x - e, x1 = p.x + e, t = 1.2, D = [], i, u = [[0, 0], [1, 0], [1, 1], [0, 1]], k = ton(c, 0.16), m0 = x0 + e * 0.3, m1 = x1 - e * 0.3;   // iki kenarı koyu: her renk malın üstünde seçilsin
      for (i = 0; i < P.length; i++) { var a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1])) || 1; D.push([P[i][0] - (b[1] - a[1]) / l * t, P[i][1] + (b[0] - a[0]) / l * t]); }
      for (i = 0; i + 1 < P.length; i++) {
        var q = P[i], r = P[i + 1], d = D[i], s = D[i + 1], m = Math.sqrt((s[0] - d[0]) * (s[0] - d[0]) + (s[1] - d[1]) * (s[1] - d[1])) || 1, n = [0, -(s[1] - d[1]) / m, (s[0] - d[0]) / m];
        [[x0, m0, k], [m0, m1, c], [m1, x1, k]].forEach(function (w) {   // dış ve iç yüz
          g.quad([w[0], d[0], d[1]], [w[1], d[0], d[1]], [w[1], s[0], s[1]], [w[0], s[0], s[1]], n, w[2], 1, 1, u, 3);
          g.quad([w[0], q[0], q[1]], [w[0], r[0], r[1]], [w[1], r[0], r[1]], [w[1], q[0], q[1]], [0, -n[1], -n[2]], w[2], 1, 1, u, 3);
        });
        g.quad([x1, q[0], q[1]], [x1, r[0], r[1]], [x1, s[0], s[1]], [x1, d[0], d[1]], [1, 0, 0], k, 1, 1, u, 3);
        g.quad([x0, q[0], q[1]], [x0, d[0], d[1]], [x0, s[0], s[1]], [x0, r[0], r[1]], [-1, 0, 0], k, 1, 1, u, 3);
      }
    }
  };
  function sabitGeo(list, pal) {
    var g = new Geo();
    list.forEach(function (p) { (PARCA[p.tur] || PARCA.kutu)(g, p, (pal.sabit && pal.sabit[p.tur]) || [0.5, 0.5, 0.5]); });
    return new Float32Array(g.a);
  }
  // Bir yanın kapakları ve kapağın üstündeki çadır demirleri. K: { kapak, baba: [x], cadir: [z], y: yan duvarla yük alanı arasındaki pay }. Dönen: { a, n: kapakların köşe sayısı }
  function kapakGeo(T, K, sag, pal) {
    var g = new Geo(), B = K.baba, y0 = sag ? T.W + K.y + 2 : -K.y - 5, i, n;
    if (K.kapak > 0) for (i = 0; i + 1 < B.length; i++) g.box(B[i] + 5, y0, 0, B[i + 1] - 5, y0 + 3, K.kapak, pal.kapak, 1, 1, 3, 0);
    n = g.a.length / STRIDE;
    K.cadir.forEach(function (z) { g.box(B[0], y0, z - 3, B[B.length - 1], y0 + 3, z + 3, pal.cadir, 1, 1, 1, 3); });
    return { a: new Float32Array(g.a), n: n };
  }

  // K (isteğe bağlı): tenteli dorsenin kapak ve baba yerleri; verilince çadır babaların dışından geçer, babalar çizilir
  function truckGeo(T, pal, K) {
    var g = new Geo(), L = T.L, W = T.W, H = T.H, lx = L / 100, wy = W / 100, hz = H / 100, t = 4, d = K ? K.y + 8 : 0;
    g.box(0, -d, -10, L, W + d, 0, pal.floor, lx, wy, 0.1, 0);
    g.quad([0, 0, 0], [0, W, 0], [0, W, H], [0, 0, H], [1, 0, 0], pal.wall, wy, hz, [[0, 0], [wy, 0], [wy, hz], [0, hz]], 0);
    g.quad([0, -d, 0], [0, -d, H], [L, -d, H], [L, -d, 0], [0, 1, 0], pal.wall, lx, hz, [[0, 0], [0, hz], [lx, hz], [lx, 0]], 0);
    g.quad([0, W + d, 0], [L, W + d, 0], [L, W + d, H], [0, W + d, H], [0, -1, 0], pal.wall, lx, hz, [[0, 0], [lx, 0], [lx, hz], [0, hz]], 0);
    var f = pal.frame;
    [[-t, -t], [L, -t], [-t, W], [L, W]].forEach(function (p) { g.box(p[0], p[1], -10, p[0] + t, p[1] + t, H + t, f, 1, 1, 1, 3); });
    g.box(-t, -t, H, L + t, 0, H + t, f, 1, 1, 1, 3); g.box(-t, W, H, L + t, W + t, H + t, f, 1, 1, 1, 3);
    g.box(-t, 0, H, 0, W, H + t, f, 1, 1, 1, 3); g.box(L, 0, H, L + t, W, H + t, f, 1, 1, 1, 3);
    if (K) K.baba.forEach(function (x) {   // babalar: kapakların arasındaki dikmeler (baştaki ve sondaki köşe dikmesidir)
      if (x < 10 || x > L - 10) return;
      g.box(x - 5, -d, -10, x + 5, -d + 7, H, f, 1, 1, 1, 3); g.box(x - 5, W + d - 7, -10, x + 5, W + d, H, f, 1, 1, 1, 3);
    });
    // şasi ve tekerlekler
    var kp = Math.min(Math.max(40, T.kp || 160), L - 40), ax = Math.min(T.ax || 925, L - 60), r = 50, zc = -22 - r;
    g.box(Math.max(0, kp - 60), W / 2 - 42, -24, L - 30, W / 2 + 42, -10, pal.cab, 1, 1, 1, 3);
    var xs = L >= 900 ? [ax - 131, ax, ax + 131] : [ax];
    xs.forEach(function (x) {
      if (x - r < 0 || x + r > L + 20) return;
      g.wheel(x, 18, zc, r, 32, pal.tire, pal.cab); g.wheel(x, W - 18, zc, r, 32, pal.tire, pal.cab);
      g.box(x - 6, 18, zc - 6, x + 6, W - 18, zc + 6, pal.cab, 1, 1, 1, 3);
    });
    if (L >= 900) { // çekici arka aksı: çeki piminin altında
      g.wheel(kp + 30, 22, zc, r, 40, pal.tire, pal.cab); g.wheel(kp + 30, W - 22, zc, r, 40, pal.tire, pal.cab);
      g.box(kp - 40, W / 2 - 55, -40, kp + 100, W / 2 + 55, -24, pal.cab, 1, 1, 1, 3);
    }
    return new Float32Array(g.a);
  }

  // Yuvarlak malın her parçası tek tek çizilir. Parça çoğaldıkça silindir kabalaşır; 800'ü geçerse telefon yavaşlamasın diye kutu çizilir.
  function rodSides(list) {
    var n = 0;
    list.forEach(function (b) { if (b.rnd != null && !b.rl) n += b.nx * b.ny * b.nz; });
    return n > 800 ? 0 : n > 400 ? 8 : n > 150 ? 12 : 18;
  }
  // Dökme rolik hiçbir zaman kutu çizilmez: yığının neresinde boşluk olduğu görünsün
  function rolSides(list) {
    var n = 0;
    list.forEach(function (b) { if (b.rl) n += b.rl.length / 2; });
    return n > 900 ? 6 : n > 400 ? 8 : n > 150 ? 12 : 18;
  }
  function blocksGeo(list) {
    var g = new Geo(), N = rodSides(list), R = rolSides(list), i, j, k, m;
    for (i = 0; i < list.length; i++) {
      var b = list[i], from = g.a.length;
      var px = b.dx / b.nx, py = b.dy / b.ny, pz = b.dz / b.nz;
      if (b.rl) {
        for (j = 0; j < b.rl.length; j += 2) g.rol(b.x + 0.3, b.x + b.dx - 0.3, b.y + b.rl[j], b.z + b.rl[j + 1], b.D / 2 - 0.15, ton(b.col, OYNA[(j / 2 + i) % 7]), (b.tur === 'paket' ? 30 : 20) + (b.st || 0), R);
      } else if (b.tur === 'paletli') {
        for (j = 0; j < b.nx; j++) for (k = 0; k < b.ny; k++) for (m = 0; m < b.nz; m++) g.paletli(b.x + j * px, b.y + k * py, b.z + m * pz, px, py, pz, b.col, b.st || 0);
      } else if (b.rnd != null && N) {
        for (j = 0; j < b.nx; j++) for (k = 0; k < b.ny; k++) for (m = 0; m < b.nz; m++)
          g.rod(b.x + j * px, b.y + k * py, b.z + m * pz, b.x + (j + 1) * px, b.y + (k + 1) * py, b.z + (m + 1) * pz, b.col, b.rnd, b.st || 0, N);
      } else g.box(b.x, b.y, b.z, b.x + b.dx, b.y + b.dy, b.z + b.dz, b.col, b.nx, b.ny, b.nz, (b.tur === 'cuval' ? 60 : 0) + (b.st || 0));
      b.verts = (g.a.length - from) / STRIDE;
    }
    return new Float32Array(g.a);
  }

  function rayBox(o, d, b) {
    var t0 = -Infinity, t1 = Infinity, mn = [b.x, b.y, b.z], mx = [b.x + b.dx, b.y + b.dy, b.z + b.dz];
    for (var i = 0; i < 3; i++) {
      if (Math.abs(d[i]) < 1e-9) { if (o[i] < mn[i] || o[i] > mx[i]) return null; continue; }
      var a = (mn[i] - o[i]) / d[i], c = (mx[i] - o[i]) / d[i];
      if (a > c) { var s = a; a = c; c = s; }
      if (a > t0) t0 = a;
      if (c < t1) t1 = c;
      if (t0 > t1) return null;
    }
    return t1 < 0 ? null : (t0 < 0 ? 0 : t0);
  }

  // Işının dorse boyunca yatan roliğe (x0–x1, merkez y z, yarıçap r) değdiği uzaklık; değmiyorsa null
  function rayRol(o, d, x0, x1, y, z, r) {
    var a = d[1] * d[1] + d[2] * d[2], oy = o[1] - y, oz = o[2] - z, b = oy * d[1] + oz * d[2], c = oy * oy + oz * oz - r * r, t0 = -Infinity, t1 = Infinity, q, p, s;
    if (a < 1e-12) { if (c > 0) return null; }
    else { q = b * b - a * c; if (q < 0) return null; q = Math.sqrt(q); t0 = (-b - q) / a; t1 = (-b + q) / a; }
    if (Math.abs(d[0]) < 1e-9) { if (o[0] < x0 || o[0] > x1) return null; }
    else { p = (x0 - o[0]) / d[0]; s = (x1 - o[0]) / d[0]; t0 = Math.max(t0, Math.min(p, s)); t1 = Math.min(t1, Math.max(p, s)); }
    return t0 > t1 || t1 < 0 ? null : Math.max(0, t0);
  }
  // Işının bloğa değdiği uzaklık. Rolik yığınında tek tek roliklere bakılır (dış kutusunun içi boş olabilir). haric: bakılmayacak rolik, ilk: herhangi biri yeter
  function rayBlok(o, d, b, haric, ilk) {
    var t = rayBox(o, d, b), en = null, i, u;
    if (t === null || !b.rl) return t;
    for (i = 0; i < b.rl.length; i += 2) {
      if (i === haric) continue;
      u = rayRol(o, d, b.x, b.x + b.dx, b.y + b.rl[i], b.z + b.rl[i + 1], b.D / 2);
      if (u !== null && (en === null || u < en)) { en = u; if (ilk) return en; }
    }
    return en;
  }

  // Bloğun yüzleri: n dışa bakan yön, a ve c yüzün iki kenarının ekseni (0 boy, 1 en, 2 yükseklik)
  var FACES = [{ n: [0, 0, 1], a: 0, c: 1 }, { n: [1, 0, 0], a: 1, c: 2 }, { n: [0, -1, 0], a: 0, c: 2 }, { n: [-1, 0, 0], a: 1, c: 2 }, { n: [0, 1, 0], a: 0, c: 2 }];
  // Etiketin yüzde denenecek yerleri: tamamı, yarıları, kenar şeritleri (yazı yönünde baş-son, yukarı yönünde alt-üst; -1…1)
  var RECTS = [[-1, 1, -1, 1], [-1, 1, 0, 1], [0, 1, -1, 1], [-1, 0, -1, 1], [-1, 1, -1, 0], [-1, 1, 0.45, 1], [0.35, 1, -1, 1], [-1, -0.35, -1, 1]];
  var INK = '#000000';

  /* ---------- görüntüleyici ---------- */
  // opts: host (kap), gl (canvas), ov (2B üst katman canvas), onTap(id), onLabel(mal), avoid() (üstteki düğmelerin yerleri), dragOn(), onDrag(phase,id,pt), size:{w,h,dpr}
  // Blok: {id, x,y,z,dx,dy,dz, nx,ny,nz, col, st, label (adım no), key (mal), lines (etikette yazacaklar), top (öne çıkar), out (tırın dışında), rnd (yuvarlak mal: eksen 0 boy, 1 en),
  // rl (dökme rolik: her rolik için bloğun köşesinden y, z), D (roliğin çapı), tur ('paket', 'paletli', 'cuval': yüzeyin dokusu)}
  function create(opts) {
    var canvas = opts.gl, gl = null;
    try { gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: !!opts.keep }); } catch (e) { gl = null; }
    if (!gl) return null;
    var ext = gl.getExtension('OES_standard_derivatives');
    var prog;
    try {
      var fs = (ext ? '#extension GL_OES_standard_derivatives : enable\n' : '') + FS_HEAD + '\n' +
        FS_BODY.replace('FW', ext ? 'max(fwidth(vUV), vec2(0.00001))' : 'vec2(0.03)').replace('FS', ext ? 'max(fwidth(vSize.x), 0.00001)' : '0.03');
      prog = link(gl, VS, fs);
    } catch (e2) { return null; }
    var U = {};
    ['uMVP', 'uEdge', 'uHi', 'uBad', 'uDim', 'uPx', 'uLine', 'uA'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
    var bufT = gl.createBuffer(), bufB = gl.createBuffer(), bufS = gl.createBuffer(), bufK = [gl.createBuffer(), gl.createBuffer()], nT = 0, nB = 0, nTop = 0, nS = 0, nK = [[0, 0], [0, 0]];

    var S = {
      truck: { L: 1360, W: 240, H: 285, kp: 160, ax: 925 }, blocks: [], all: [], pile: null, view: '3d', nums: true, names: false, hiId: null, lab: null, labMs: 0, labAt: 0, labTm: 0, callAt: {}, hits: [], sabit: null, cati: null, catiK: '', sabOn: false,
      cam: { th: -38 * DEG, ph: 24 * DEG, dist: 3000, t: [680, 120, 100], ortho: false },
      pal: { kapak: [.95, .95, .95], cadir: [.55, .55, .55], floor: [.68, .72, .78], wall: [.86, .88, .91], frame: [.34, .4, .49], tire: [.16, .2, .26], cab: [.58, .64, .72], edge: [.06, .09, .14], hi: [1, 1, 1], bad: [.82, .23, .23], dim: [.82, .85, .89], bg: null, ink: '#0f1b2d', halo: '#ffffff', font: 'system-ui, sans-serif' },
      w: 300, h: 200, dpr: 1, userMoved: false, dirty: false, raf: 0, anim: null, dead: false, fitDist: 3000, mvp: null, inv: null, tags: true
    };

    function link(gl, vs, fs) {
      function sh(type, src) {
        var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
        return s;
      }
      var p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
      ['aPos', 'aNor', 'aCol', 'aUV', 'aSize', 'aState'].forEach(function (n, i) { gl.bindAttribLocation(p, i, n); });
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
      return p;
    }

    function basis(c) {
      var ct = Math.cos(c.th), st = Math.sin(c.th), cp = Math.cos(c.ph), sp = Math.sin(c.ph);
      return { d: [cp * ct, cp * st, sp], r: [-st, ct, 0], u: [-sp * ct, -sp * st, cp] };
    }
    function matrices(c) {
      var b = basis(c), d = b.d, r = b.r, u = b.u, asp = S.w / Math.max(1, S.h);
      var eye = [c.t[0] + d[0] * c.dist, c.t[1] + d[1] * c.dist, c.t[2] + d[2] * c.dist];
      var V = new Float32Array([r[0], u[0], d[0], 0, r[1], u[1], d[1], 0, r[2], u[2], d[2], 0,
        -(r[0] * eye[0] + r[1] * eye[1] + r[2] * eye[2]), -(u[0] * eye[0] + u[1] * eye[1] + u[2] * eye[2]), -(d[0] * eye[0] + d[1] * eye[1] + d[2] * eye[2]), 1]);
      var T = S.truck, R = Math.sqrt(T.L * T.L + T.W * T.W + (T.H + 140) * (T.H + 140)) / 2 + 250 + (S.pile ? S.pile.x1 - T.L : 0);
      var off = Math.sqrt(Math.pow(c.t[0] - T.L / 2, 2) + Math.pow(c.t[1] - T.W / 2, 2) + Math.pow(c.t[2] - T.H / 2, 2));
      var near = Math.max(20, c.dist - R - off), far = c.dist + R + off, P = new Float32Array(16);
      var hh = c.dist * Math.tan(FOV / 2), hw = hh * asp;
      if (c.ortho) {
        near = -R - off; far = c.dist + R + off;
        P[0] = 1 / hw; P[5] = 1 / hh; P[10] = -2 / (far - near); P[14] = -(far + near) / (far - near); P[15] = 1;
      } else {
        var f = 1 / Math.tan(FOV / 2);
        P[0] = f / asp; P[5] = f; P[10] = (far + near) / (near - far); P[11] = -1; P[14] = 2 * far * near / (near - far);
      }
      return { vp: m4mul(P, V), eye: eye, b: b, hh: hh, hw: hw };
    }

    function margins() {
      if (opts.margins) return opts.margins;
      var k = Math.min(1, S.h / 420);   // alçak pencerede kenar payı da küçülür
      // 3B'de dorse sol üstten sağ alta uzanır: düğmelerin durduğu sağ üst ve sol alt köşe zaten boştur
      // (tırın arkasında sığmayan mal duruyorsa sağ alt köşe doludur, orada düğmelere yer bırakılır)
      if (S.view === '3d') return { t: 34 * k + 8, b: S.pile ? 56 : 26 * k + 6, l: 12, r: 12 };
      return { t: 60 * k + 14, b: 60 * k + 14, l: 14, r: 14 };
    }
    function fitPoints() {
      var T = S.truck, L = T.L, W = T.W, H = T.H, pts = [], x, y, z;
      var xs = [-8, L + 8], ys = [-8, W + 8], zs = [-12, H + 8];
      for (x = 0; x < 2; x++) for (y = 0; y < 2; y++) for (z = 0; z < 2; z++) pts.push([xs[x], ys[y], zs[z]]);
      if (S.view !== 'top') {
        var kp = Math.min(Math.max(40, T.kp || 160), L - 40), ax = Math.min(T.ax || 925, L - 60);
        (L >= 900 ? [kp - 20, ax + 181] : [ax - 50, ax + 50]).forEach(function (wx) { pts.push([wx, 2, -123]); pts.push([wx, W - 2, -123]); });
      }
      var q = S.view !== 'rear' && S.pile;
      if (q) [[q.x0, q.y0], [q.x1, q.y0], [q.x0, q.y1], [q.x1, q.y1]].forEach(function (p) { pts.push([p[0], p[1], q.z0]); pts.push([p[0], p[1], q.z1]); });
      return pts;
    }
    function fits(c, pts, lim) {
      var M = matrices(c).vp, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (var i = 0; i < pts.length; i++) {
        var q = tp(M, pts[i][0], pts[i][1], pts[i][2]);
        if (q[3] <= 1e-3) return null;
        var nx = q[0] / q[3], ny = q[1] / q[3];
        if (nx < x0) x0 = nx; if (nx > x1) x1 = nx; if (ny < y0) y0 = ny; if (ny > y1) y1 = ny;
      }
      return { x0: x0, x1: x1, y0: y0, y1: y1, ok: x0 >= lim.x0 && x1 <= lim.x1 && y0 >= lim.y0 && y1 <= lim.y1 };
    }
    function fit(c) {
      var m = margins(), pts = fitPoints(), T = S.truck;
      var lim = { x0: -1 + 2 * m.l / S.w, x1: 1 - 2 * m.r / S.w, y0: -1 + 2 * m.b / S.h, y1: 1 - 2 * m.t / S.h };
      if (lim.x1 - lim.x0 < 0.2 || lim.y1 - lim.y0 < 0.2) lim = { x0: -0.9, x1: 0.9, y0: -0.9, y1: 0.9 };
      c.t = [T.L / 2, T.W / 2, T.H / 2];
      for (var it = 0; it < 4; it++) {
        var lo = 30, hi = 60000;
        for (var k = 0; k < 30; k++) {
          var mid = (lo + hi) / 2; c.dist = mid;
          var f = fits(c, pts, { x0: lim.x0 - 9, x1: lim.x1 + 9, y0: -9, y1: 9 });
          var wOk = f && (f.x1 - f.x0) <= (lim.x1 - lim.x0) && (f.y1 - f.y0) <= (lim.y1 - lim.y0);
          if (wOk) hi = mid; else lo = mid;
        }
        c.dist = hi;
        var b = fits(c, pts, lim);
        if (!b) break;
        var mm = matrices(c), ox = (b.x0 + b.x1) / 2 - (lim.x0 + lim.x1) / 2, oy = (b.y0 + b.y1) / 2 - (lim.y0 + lim.y1) / 2;
        var sx = ox * mm.hw, sy = oy * mm.hh;
        c.t = [c.t[0] + mm.b.r[0] * sx + mm.b.u[0] * sy, c.t[1] + mm.b.r[1] * sx + mm.b.u[1] * sy, c.t[2] + mm.b.r[2] * sx + mm.b.u[2] * sy];
      }
      return c;
    }
    function preset(name) {
      var asp = S.w / Math.max(1, S.h), c = { th: 0, ph: 0, dist: 3000, t: [0, 0, 0], ortho: true };
      if (name === 'top') { c.th = -90 * DEG; c.ph = 90 * DEG; }
      else if (name === 'side') { c.th = -90 * DEG; c.ph = 0; }
      else if (name === 'rear') { c.th = 0; c.ph = 0; }
      else {
        var k = Math.min(1, Math.max(0, (asp - 1) / 1.3));
        c.th = -(34 + 26 * k) * DEG; c.ph = (25 - 4 * k) * DEG; c.ortho = false;
      }
      return c;
    }

    function setView(name, animate) {
      var was = S.view;
      S.view = name; S.userMoved = false; S.callAt = {};
      if (S.pile && (was === 'rear') !== (name === 'rear')) upload();
      var target = fit(preset(name));
      S.fitDist = target.dist;
      var reduce = false;
      try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
      if (!animate || reduce || opts.size) { S.cam = target; S.anim = null; invalidate(); return; }
      var from = { th: S.cam.th, ph: S.cam.ph, dist: S.cam.dist, t: S.cam.t.slice() };
      var dth = target.th - from.th;
      while (dth > Math.PI) dth -= 2 * Math.PI;
      while (dth < -Math.PI) dth += 2 * Math.PI;
      S.cam.ortho = target.ortho;
      S.anim = { t0: performance.now(), ms: 280, from: from, to: target, dth: dth };
      invalidate();
    }

    function invalidate() {
      if (S.dead || S.dirty) return;
      S.dirty = true;
      if (opts.size) return;
      S.raf = requestAnimationFrame(frame);
    }
    function frame(now) {
      S.dirty = false;
      if (S.dead) return;
      if (S.anim) {
        var a = S.anim, k = Math.min(1, (now - a.t0) / a.ms), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        S.cam.th = a.from.th + a.dth * e; S.cam.ph = a.from.ph + (a.to.ph - a.from.ph) * e;
        S.cam.dist = a.from.dist + (a.to.dist - a.from.dist) * e;
        S.cam.t = [0, 1, 2].map(function (i) { return a.from.t[i] + (a.to.t[i] - a.from.t[i]) * e; });
        if (k >= 1) { S.cam = a.to; S.anim = null; } else invalidate();
      }
      draw();
    }

    function bind(buf) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      var B = 4 * STRIDE;
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, B, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, B, 12);
      gl.vertexAttribPointer(2, 3, gl.FLOAT, false, B, 24); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, B, 36);
      gl.vertexAttribPointer(4, 2, gl.FLOAT, false, B, 44); gl.vertexAttribPointer(5, 1, gl.FLOAT, false, B, 52);
    }
    // Kapaklar ve çadır demirleri: karşı yandakiler dolu, bakana yakın yandakiler saydam (arkasındaki yük görünsün)
    function kapaklar(mm, yakin) {
      for (var i = 0; i < 2; i++) {
        var v = S.cam.ortho ? mm.b.d[1] * 1e4 : mm.eye[1] - S.truck.W / 2, on = i ? v > S.truck.W / 2 + 20 : v < -S.truck.W / 2 - 20, n = nK[i];
        if (!n[1] || on !== yakin) continue;
        bind(bufK[i]); gl.uniform1f(U.uLine, 0.35);
        if (yakin) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(U.uA, 0.22); }
        if (n[0]) gl.drawArrays(gl.TRIANGLES, 0, n[0]);
        if (yakin) gl.uniform1f(U.uA, 0.42);
        if (n[1] > n[0]) gl.drawArrays(gl.TRIANGLES, n[0], n[1] - n[0]);
        if (yakin) { gl.disable(gl.BLEND); gl.uniform1f(U.uA, 1); }
      }
    }
    function draw() {
      var mm = matrices(S.cam);
      S.mvp = mm.vp; S.inv = m4inv(mm.vp); S.mm = mm;
      gl.viewport(0, 0, canvas.width, canvas.height);
      var bg = S.pal.bg;
      if (bg) gl.clearColor(bg[0], bg[1], bg[2], 1); else gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.disable(gl.BLEND);
      gl.useProgram(prog);
      for (var i = 0; i < 6; i++) gl.enableVertexAttribArray(i);
      gl.uniformMatrix4fv(U.uMVP, false, mm.vp);
      gl.uniform3fv(U.uEdge, S.pal.edge); gl.uniform3fv(U.uHi, S.pal.hi); gl.uniform3fv(U.uBad, S.pal.bad); gl.uniform3fv(U.uDim, S.pal.dim);
      gl.uniform1f(U.uPx, Math.max(1, S.dpr * 0.75)); gl.uniform1f(U.uA, 1);
      if (nT) { bind(bufT); gl.uniform1f(U.uLine, 0.22); gl.drawArrays(gl.TRIANGLES, 0, nT); }
      kapaklar(mm, false);
      if (nB) {
        bind(bufB); gl.uniform1f(U.uLine, 0.8);
        if (nB > nTop) gl.drawArrays(gl.TRIANGLES, 0, nB - nTop);
        // öne çıkarılan mal ötekilerin arkasında kalsa da görünsün: derinlik silinip en son çizilir
        if (nTop) { gl.clear(gl.DEPTH_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, nB - nTop, nTop); }
      }
      if (nS) { if (S.sabOn) gl.clear(gl.DEPTH_BUFFER_BIT); bind(bufS); gl.drawArrays(gl.TRIANGLES, 0, nS); }   // öne çıkarılan sabitleme parçası yükün arkasında kalsa da görünür
      kapaklar(mm, true);
      if (opts.ov) overlay(opts.ov.getContext('2d'), mm);
      if (opts.onDraw) opts.onDraw();
    }

    function project(M, p) {
      var q = tp(M, p[0], p[1], p[2]);
      if (q[3] <= 1e-3) return null;
      return [(q[0] / q[3] + 1) / 2 * S.w, (1 - q[1] / q[3]) / 2 * S.h];
    }
    function occluded(p, v, self, rol) {   // rol: rolik yığınında noktanın üstünde durduğu rolik
      var o = [p[0] + v[0] * 0.4, p[1] + v[1] * 0.4, p[2] + v[2] * 0.4], far = [p[0] + v[0] * 2e4, p[1] + v[1] * 2e4, p[2] + v[2] * 2e4], w = [-v[0], -v[1], -v[2]];
      for (var i = 0; i < S.blocks.length; i++) {
        var q = S.blocks[i];
        if ((q === self && !q.rl) || (self.top && !q.top)) continue;
        // öne çıkarılan mal en son çizilir: arkada dursa da öbür malların üstünü örter
        if (rayBlok(q.top && !self.top ? far : o, q.top && !self.top ? w : v, q, q === self ? rol : -1, true) !== null) return true;
      }
      return false;
    }
    function toEye(mm, p) {
      if (S.cam.ortho) return mm.b.d;
      var v = [mm.eye[0] - p[0], mm.eye[1] - p[1], mm.eye[2] - p[2]], l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1;
      return [v[0] / l, v[1] / l, v[2] / l];
    }
    // Bloğun bir yüzünün ekrandaki hâli; bakana dönük değilse null
    function faceAt(b, k, mm) {
      var F = FACES[k], d = [b.dx, b.dy, b.dz], p = [b.x + b.dx / 2, b.y + b.dy / 2, b.z + b.dz / 2], x = F.n[0] ? 0 : F.n[1] ? 1 : 2;
      p[x] += F.n[x] * d[x] / 2;
      var v = toEye(mm, p);
      if (F.n[x] * v[x] < 0.06) return null;
      var q = p.slice(), r = p.slice();
      q[F.a] += d[F.a] / 2; r[F.c] += d[F.c] / 2;
      var s = project(mm.vp, p), sa = project(mm.vp, q), sc = project(mm.vp, r);
      if (!s || !sa || !sc) return null;
      var A = [sa[0] - s[0], sa[1] - s[1]], C = [sc[0] - s[0], sc[1] - s[1]];
      return { k: k, F: F, p: p, s: s, v: v, A: A, C: C, ha: d[F.a] / 2, hc: d[F.c] / 2, area: Math.abs(A[0] * C[1] - A[1] * C[0]) * 4 };
    }
    // Rolik yığınında numara ve isim çizgisi, görünen bir roliğe gelir: görünenlerin ortasına en yakın olan. Döndürürken aranmaz, son bulunan kullanılır.
    function rolYer(b, mm) {
      var n = b.rl.length / 2, ad = Math.max(1, Math.floor(n / 14)), r = b.D / 2, hep = [], sx = 0, sy = 0, i, k, best = null, bd = Infinity;
      if (S.moving && b.yer !== undefined) return b.yer && rolBoy(b, b.yer, mm);
      for (i = 0; i < n; i += ad) {
        var y = b.y + b.rl[2 * i], z = b.z + b.rl[2 * i + 1];
        for (k = 0; k < 3; k++) {   // bakana dönük uç, sonra yan yüzün bakana en yakın çizgisi
          var p = [b.x + b.dx * (k === 2 ? 0.8 : 0.4), y, z], v = toEye(mm, p), l = Math.sqrt(v[1] * v[1] + v[2] * v[2]), s;
          if (k === 0) { if (Math.abs(v[0]) < 0.06) continue; p[0] = v[0] > 0 ? b.x + b.dx : b.x; } else { if (l < 0.06) continue; p[1] += r * v[1] / l; p[2] += r * v[2] / l; }
          s = project(mm.vp, p);
          if (!s || s[0] < 8 || s[1] < 8 || s[0] > S.w - 8 || s[1] > S.h - 8 || occluded(p, v, b, 2 * i)) continue;
          hep.push({ p: p, s: s }); sx += s[0]; sy += s[1];
          break;
        }
      }
      hep.forEach(function (q) { var d = Math.pow(q.s[0] - sx / hep.length, 2) + Math.pow(q.s[1] - sy / hep.length, 2); if (d < bd) { bd = d; best = q; } });
      var iki = null;   // isim çizgisinin ucu: numaranın durduğundan başka, görünen bir rolik
      bd = Infinity;
      if (best) hep.forEach(function (q) { var a = Math.pow(q.s[0] - best.s[0], 2) + Math.pow(q.s[1] - best.s[1], 2); if (a > 300 && a < bd) { bd = a; iki = q; } });
      b.yer = best ? { p: best.p, iki: iki ? iki.p : best.p, pay: hep.length / Math.ceil(n / ad) } : null;
      return b.yer && rolBoy(b, b.yer, mm);
    }
    function rolBoy(b, q, mm) {   // o noktanın ekrandaki yeri ve roliğin orada kaç piksel olduğu
      var s = project(mm.vp, q.p), e = project(mm.vp, [q.p[0] + mm.b.u[0] * b.D, q.p[1] + mm.b.u[1] * b.D, q.p[2] + mm.b.u[2] * b.D]);
      if (!s || !e) return null;
      var d = Math.abs(e[1] - s[1]);
      return { k: -1, p: q.p, x: s[0], y: s[1], thick: d * 1.45, len: d * 4, area: d * d * b.rl.length / 2 * q.pay };
    }
    function anchor(b, mm) {
      if (b.rl) return rolYer(b, mm);
      var cx = b.x + b.dx / 2, cy = b.y + b.dy / 2, cz = b.z + b.dz / 2, hx = b.dx / 2, hy = b.dy / 2, hz = b.dz / 2;
      var faces = [
        { p: [cx, cy, b.z + b.dz], n: [0, 0, 1], a: [hx, 0, 0], c: [0, hy, 0] },
        { p: [b.x + b.dx, cy, cz], n: [1, 0, 0], a: [0, hy, 0], c: [0, 0, hz] },
        { p: [cx, b.y, cz], n: [0, -1, 0], a: [hx, 0, 0], c: [0, 0, hz] },
        { p: [b.x, cy, cz], n: [-1, 0, 0], a: [0, hy, 0], c: [0, 0, hz] },
        { p: [cx, b.y + b.dy, cz], n: [0, 1, 0], a: [hx, 0, 0], c: [0, 0, hz] }
      ], best = null;
      for (var i = 0; i < faces.length; i++) {
        var f = faces[i], v = toEye(mm, f.p);
        if (f.n[0] * v[0] + f.n[1] * v[1] + f.n[2] * v[2] < 0.06) continue;
        var s0 = project(mm.vp, f.p), s1 = project(mm.vp, [f.p[0] + f.a[0], f.p[1] + f.a[1], f.p[2] + f.a[2]]), s2 = project(mm.vp, [f.p[0] + f.c[0], f.p[1] + f.c[1], f.p[2] + f.c[2]]);
        if (!s0 || !s1 || !s2) continue;
        var ax = s1[0] - s0[0], ay = s1[1] - s0[1], bx = s2[0] - s0[0], by = s2[1] - s0[1];
        var area = Math.abs(ax * by - ay * bx) * 4, la = Math.sqrt(ax * ax + ay * ay) * 2, lb = Math.sqrt(bx * bx + by * by) * 2;
        if (best && area <= best.area) continue;
        if (occluded(f.p, v, b)) continue;
        best = { k: i, x: s0[0], y: s0[1], area: area, thick: area / Math.max(1, Math.max(la, lb)), len: Math.max(la, lb) };
      }
      return best;
    }

    /* ---------- mal etiketleri ----------
       Etiket, kolinin üstüne yapıştırılmış kâğıt gibi yüzün üzerinde durur. Yüzü küçük ya da kapalı kalan mal için
       dorsenin dışına bir etiket konur, çizgiyle malına bağlanır. */
    var TW = {}, TWn = 0;
    function tw(ctx, s, w) {   // 1 piksellik yazıda genişlik
      var k = w + s;
      if (TW[k] === undefined) { if (++TWn > 6000) { TW = {}; TWn = 1; } ctx.font = w + ' 100px ' + S.pal.font; TW[k] = ctx.measureText(s).width / 100; }
      return TW[k];
    }
    function clip(ctx, s, w, max) {
      var all = tw(ctx, s, w), n;
      if (all <= max) return s;
      n = Math.max(1, Math.floor(s.length * max / all));
      while (n > 1 && tw(ctx, s.slice(0, n) + '…', w) > max) n--;
      while (n < s.length - 1 && tw(ctx, s.slice(0, n + 1) + '…', w) <= max) n++;
      if (tw(ctx, s.slice(0, n) + '…', w) > max) return '';
      return n >= 4 || n >= s.length * 0.5 ? s.slice(0, n).replace(/\s+$/, '') + '…' : '';
    }
    // Etiketi aw × ah piksellik yere sığdırır: önce bütün satırlar, sonra daha az satır, en son kısaltılmış ad
    function fitLabel(ctx, b, aw, ah) {
      var big = S.w > 620, lo = big ? 10 : 9, hi = big ? 16 : 13, src = b.lines, num = S.nums && b.label != null ? String(b.label) : '', nb = num ? tw(ctx, num, 700) + 0.7 : 0;
      for (var n = Math.min(3, src.length); n >= 1; n--) {
        var k = 1.36 + (n - 1) * 1.02, F = Math.min(hi, ah / k), full = tw(ctx, src[0], 700);
        if (F < lo) continue;
        if ((nb + full + 0.84) * F > aw) F = Math.max(lo, aw / (nb + full + 0.84));
        var room = aw / F - nb - 0.84, a = clip(ctx, src[0], 700, room + 0.001);
        if (!a) return null;
        var t = [a], w = tw(ctx, a, 700);
        for (var i = 1; i < n; i++) { var c = clip(ctx, src[i], 500, room / 0.88); if (!c) break; t.push(c); w = Math.max(w, tw(ctx, c, 500) * 0.88); }
        if (t.length < n && n > 1) continue;
        return { F: F, t: t, num: num, nb: nb * F, w: (nb + w + 0.84) * F, h: k * F, score: F * (1 + 0.16 * (n - 1)) * (a === src[0] ? 1 : 0.6) };
      }
      return null;
    }
    // Yazının yüze oturuşu. t: yazının aktığı, u: yukarı baktığı yön (ekranda birim); lt, lu: yüz o yönlerde kaç piksel;
    // i, j: aynı yönlerin dorsedeki ekseni, si, sj: işareti; ct, cu: bir pikselin kaç cm ettiği; sin: iki yön arasındaki açı
    function pose(f, o) {
      var F = f.F, i = o ? F.c : F.a, j = o ? F.a : F.c, T = o ? f.C : f.A, O = o ? f.A : f.C, w = [0, 0, 0], n = F.n;
      w[i] = 1;
      var sg = [n[1] * w[2] - n[2] * w[1], n[2] * w[0] - n[0] * w[2], n[0] * w[1] - n[1] * w[0]][j];
      var lt = Math.sqrt(T[0] * T[0] + T[1] * T[1]), lu = Math.sqrt(O[0] * O[0] + O[1] * O[1]);
      if (lt < 2 || lu < 2) return null;
      var tx = T[0] / lt, ty = T[1] / lt, ux = O[0] * sg / lu, uy = O[1] * sg / lu, fl = tx < -0.08 || (tx < 0.08 && ty > 0) ? -1 : 1, sin = Math.abs(tx * uy - ty * ux);
      if (sin < 0.42) return null;   // çok yatık yüz: yazı okunmaz
      return { t: [tx * fl, ty * fl], u: [ux * fl, uy * fl], lt: lt * 2, lu: lu * 2, i: i, j: j, si: fl, sj: sg * fl, ct: (o ? f.hc : f.ha) / lt, cu: (o ? f.ha : f.hc) / lu, sin: sin };
    }
    function inRect(ctx, b, f, P, R) {
      var L = fitLabel(ctx, b, P.lt * (R[1] - R[0]) / 2 - 5, P.lu * P.sin * (R[3] - R[2]) / 2 - 4);
      if (!L) return null;
      L.P = P; L.score *= 0.72 + 0.28 * Math.abs(P.t[0]);
      L.at = onFace(f, P, (R[0] + R[1]) / 4 * P.lt, (R[2] + R[3]) / 4 * P.lu);   // etiketin ortası (cm)
      return L;
    }
    // Yüzün ortasından yazı yönünde p, yukarı yönde q piksel ötedeki noktanın dorsedeki yeri
    function onFace(f, P, p, q) { var w = f.p.slice(); w[P.i] += P.si * p * P.ct; w[P.j] += P.sj * q * P.cu; return w; }
    function isClear(b, f, L, mm) {
      var P = L.P, s = project(mm.vp, L.at);
      if (!s || s[0] < 8 || s[1] < 8 || s[0] > S.w - 8 || s[1] > S.h - 8) return false;
      for (var i = 0; i < 5; i++) {
        var w = L.at.slice(), g = i ? 0.47 : 0;
        w[P.i] += (i & 1 ? 1 : -1) * g * L.w * P.ct; w[P.j] += (i > 2 ? 1 : -1) * g * L.h / P.sin * P.cu;
        if (occluded(w, f.v, b)) return false;
      }
      return true;
    }
    // Bloğun görünen bir yüzünde etikete yer arar
    function stick(ctx, b, mm) {
      var fs = [], k, f, i, r, o;
      for (k = 0; k < 5; k++) { f = faceAt(b, k, mm); if (f && f.area > 200) fs.push(f); }
      fs.sort(function (p, q) { return q.area - p.area; });
      for (i = 0; i < fs.length; i++) {
        var P = [pose(fs[i], 0), pose(fs[i], 1)];
        for (r = 0; r < RECTS.length; r++) {
          var c = [];
          for (o = 0; o < 2; o++) { var L = P[o] && inRect(ctx, b, fs[i], P[o], RECTS[r]); if (L) { L.o = o; c.push(L); } }
          c.sort(function (p, q) { return q.score - p.score; });
          for (o = 0; o < c.length; o++) if (isClear(b, fs[i], c[o], mm)) return { b: b, k: fs[i].k, o: c[o].o, r: r, L: c[o] };
        }
      }
      return null;
    }
    function boxOf(L, s) {   // etiketin ekranda kapladığı dik dörtgen
      var P = L.P, x = (Math.abs(P.t[0]) * L.w + Math.abs(P.u[0]) / P.sin * L.h) / 2, y = (Math.abs(P.t[1]) * L.w + Math.abs(P.u[1]) / P.sin * L.h) / 2;
      return { x: s[0] - x, y: s[1] - y, w: 2 * x, h: 2 * y };
    }
    function drawStick(ctx, L, s) {
      var P = L.P, F = L.F, w = L.w, h = L.h, y = -h / 2 + F * 0.7, i;
      ctx.save();
      ctx.transform(P.t[0], P.t[1], -P.u[0] / P.sin, -P.u[1] / P.sin, s[0], s[1]);
      ctx.fillStyle = '#fff'; ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.lineWidth = 0.8; ctx.strokeStyle = 'rgba(17,21,26,.55)'; ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (L.num) {
        ctx.fillStyle = INK; ctx.fillRect(-w / 2, -h / 2, L.nb, h);
        ctx.fillStyle = '#fff'; ctx.font = '700 ' + F + 'px ' + S.pal.font; ctx.fillText(L.num, -w / 2 + L.nb / 2, F * 0.05);
      }
      ctx.textAlign = 'left'; ctx.fillStyle = INK;
      for (i = 0; i < L.t.length; i++) {
        ctx.font = i ? '500 ' + F * 0.88 + 'px ' + S.pal.font : '700 ' + F + 'px ' + S.pal.font;
        ctx.fillText(L.t[i], -w / 2 + L.nb + F * 0.42, y + F * 0.05);
        y += F * 1.02;
      }
      ctx.restore();
    }
    // Malın görünen bir noktası; hiçbir yeri görünmüyorsa en büyük bloğunun ortası ve hid: true
    function seen(bs, mm) {
      var best = null, i, k, a, c;
      for (i = 0; i < Math.min(4, bs.length); i++) if (bs[i].rl) { a = rolYer(bs[i], mm); if (a && (!best || a.area > best.area)) { best = a; if (S.nums) a.p = bs[i].yer.iki; } } else for (k = 0; k < 5; k++) {
        var b = bs[i], f = faceAt(b, k, mm), n = 0, p = null, pd = 9;
        if (!f || (best && f.area <= best.area)) continue;
        for (a = -1; a <= 1; a++) for (c = -1; c <= 1; c++) {
          var w = f.p.slice(); w[f.F.a] += a * 0.8 * f.ha; w[f.F.c] += c * 0.8 * f.hc;
          if (occluded(w, f.v, b)) continue;
          n++; if (Math.abs(a) + Math.abs(c) < pd) { pd = Math.abs(a) + Math.abs(c); p = w; }
        }
        if (n && (!best || f.area * n / 9 > best.area)) best = { p: p, area: f.area * n / 9 };
      }
      if (best) return { p: best.p, hid: false };
      b = bs[0];
      return { p: b.rl ? [b.x + b.dx / 2, b.y + b.rl[0], b.z + b.rl[1]] : [b.x + b.dx / 2, b.y + b.dy / 2, b.z + b.dz / 2], hid: true };
    }
    // Dorsenin (ve dışarıdaki malların) ekrandaki üst ve alt sınırı, 8 piksellik sütunlarla
    function skyline(mm) {
      var n = Math.ceil(S.w / 8) + 2, top = [], bot = [], pts = [], i, a, b;
      for (i = 0; i < n; i++) { top.push(Infinity); bot.push(-Infinity); }
      fitPoints().forEach(function (p) { var s = project(mm.vp, p); if (s) pts.push(s); });
      for (a = 0; a < pts.length; a++) for (b = a + 1; b < pts.length; b++) {
        var p = pts[a][0] <= pts[b][0] ? pts[a] : pts[b], q = p === pts[a] ? pts[b] : pts[a], w = q[0] - p[0];
        for (i = Math.max(0, Math.floor(p[0] / 8)); i <= Math.min(n - 1, Math.ceil(q[0] / 8)); i++) {
          var y = w < 1 ? p[1] : p[1] + (q[1] - p[1]) * Math.min(1, Math.max(0, (i * 8 - p[0]) / w));
          if (y < top[i]) top[i] = y;
          if (y > bot[i]) bot[i] = y;
        }
      }
      return { top: top, bot: bot };
    }
    function hit(list, x, y, w, h) {
      for (var i = 0; i < list.length; i++) { var r = list[i]; if (x < r.x + r.w + 3 && x + w + 3 > r.x && y < r.y + r.h + 3 && y + h + 3 > r.y) return true; }
      return false;
    }
    var SHIFT = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5];
    function placeCalls(ctx, mm, list, taken) {
      var sky = skyline(mm), used = (opts.avoid ? opts.avoid() : []).concat(taken, S.tbox || [], S.pbox ? [S.pbox] : []), out = [], at = {};
      list.forEach(function (c) {
        var s = project(mm.vp, c.p), best = null, prev = S.callAt[c.key], side, i, row, j;
        if (!s || s[0] < 0 || s[1] < 0 || s[0] > S.w || s[1] > S.h) return;
        function tryAt(x, y, cost, id) {
          if (y < 3 || y + c.h > S.h - 3 || hit(used, x, y, c.w, c.h)) return;
          if (prev === id) cost -= 40;
          if (!best || cost < best.cost) best = { x: x, y: y, cost: cost, id: id };
        }
        for (side = 0; side < 2; side++) for (i = 0; i < SHIFT.length; i++) for (row = 0; row < 3; row++) {
          var x = Math.min(Math.max(5, s[0] + SHIFT[i] * 24 - c.w / 2), S.w - c.w - 5), e = side ? -Infinity : Infinity;
          for (j = Math.floor(x / 8); j <= Math.ceil((x + c.w) / 8); j++) e = side ? Math.max(e, sky.bot[j]) : Math.min(e, sky.top[j]);
          if (!isFinite(e)) e = s[1];
          var y = side ? e + 9 + row * (c.h + 5) : e - 9 - c.h - row * (c.h + 5);
          tryAt(x, y, Math.abs(x + c.w / 2 - s[0]) * 0.8 + Math.abs((side ? y : y + c.h) - s[1]) + row * 10, side + ':' + SHIFT[i] + ':' + row);
        }
        if (!best) for (i = 0; i < 8; i++) for (row = 1; row < 4; row++) {   // dışarıda yer yok: malın yakınında, dorsenin üstünde
          var g = i / 8 * 2 * Math.PI, cx = s[0] + Math.cos(g) * (c.w / 2 + 10 * row), cy = s[1] + Math.sin(g) * (c.h / 2 + 12 * row);
          tryAt(Math.min(Math.max(5, cx - c.w / 2), S.w - c.w - 5), cy - c.h / 2, 200 + row * 20 + i, 'i' + i + ':' + row);
        }
        if (!best) return;
        at[c.key] = best.id; c.ox = best.x - s[0]; c.oy = best.y - s[1];
        used.push({ x: best.x, y: best.y, w: c.w, h: c.h }); out.push(c);
      });
      S.callAt = at;
      return out;
    }
    function drawCalls(ctx, mm, list) {
      var pos = [], i, c, s;
      S.hits = [];
      for (i = 0; i < list.length; i++) {
        c = list[i]; s = project(mm.vp, c.p);
        if (!s) { pos.push(null); continue; }
        var x = Math.min(Math.max(3, s[0] + c.ox), S.w - c.w - 3), y = Math.min(Math.max(3, s[1] + c.oy), S.h - c.h - 3);
        pos.push([x, y]);
        var ex = Math.min(Math.max(x + 6, s[0]), x + c.w - 6), ey = s[1] > y + c.h ? y + c.h : s[1] < y ? y : y + c.h / 2;
        ctx.lineCap = 'round'; ctx.setLineDash(c.hid ? [3, 3] : []);
        ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(ex, ey);
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.stroke();
        ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke(); ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(s[0], s[1], 2.8, 0, 7); ctx.fillStyle = INK; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = '#fff'; ctx.stroke();
      }
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      for (i = 0; i < list.length; i++) {
        if (!pos[i]) continue;
        c = list[i]; var px = pos[i][0], py = pos[i][1], F = c.F;
        ctx.fillStyle = '#fff'; rr(ctx, px, py, c.w, c.h, 3); ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(17,21,26,.6)'; ctx.stroke();
        ctx.fillStyle = 'rgb(' + c.col.map(function (v) { return Math.round(v * 255); }).join(',') + ')'; ctx.fillRect(px + 3, py + 3, 5, c.h - 6);
        ctx.fillStyle = INK;
        for (var j = 0; j < c.t.length; j++) { ctx.font = (j ? '500 ' + F * 0.9 : '700 ' + F) + 'px ' + S.pal.font; ctx.fillText(c.t[j], px + 12, py + 3 + F * 0.66 + j * F * 1.08); }
        S.hits.push({ x: px, y: py, w: c.w, h: c.h, key: c.key });
      }
    }
    function hacim(b) { return b.rl ? b.rl.length * b.dx * b.D * b.D * 0.39 : b.dx * b.dy * b.dz; }
    // Hangi blok nerede etiketlenecek: pahalı kısım (görünürlük) burada
    var ORTA = [[0.5, 0.5], [0.3, 0.5], [0.7, 0.5], [0.15, 0.5], [0.85, 0.5], [0.5, 0.15], [0.5, 0.85], [0.05, 0.5], [0.95, 0.5]];
    function layLabels(ctx, mm) {
      var st = [], nums = [], by = {}, order = [], has = {}, taken = [], big = S.w > 620, F = big ? 13 : 11.5, i, b;
      for (i = 0; i < S.blocks.length; i++) {
        b = S.blocks[i];
        if (b.id === S.hiId) { has[b.key] = 1; continue; }
        var named = b.st !== 1 && b.lines && b.lines.length, c = named && !b.rl ? stick(ctx, b, mm) : null;   // rolik yığınının düz yüzü yok: ismi çizgiyle dışarı alınır
        if (c && S.pbox) { var bx = boxOf(c.L, project(mm.vp, c.L.at)); if (hit([S.pbox], bx.x, bx.y, bx.w, bx.h)) c = null; }   // kırmızı yazının altında kalacak etiket çizgiyle dışarı alınır
        if (c) { st.push(c); has[b.key] = 1; taken.push(boxOf(c.L, project(mm.vp, c.L.at))); }
        else if (S.nums && b.label != null) { var a = anchor(b, mm); if (a) nums.push({ b: b, k: a.k, p: a.p }); }
        if (named) { if (!by[b.key]) { by[b.key] = []; order.push(b.key); } by[b.key].push(b); }
      }
      var list = [];
      order.forEach(function (key) {
        if (has[key]) return;
        var bs = by[key].sort(function (p, q) { return hacim(q) - hacim(p); }), v = 0, max = big ? 190 : 128, t = [], w = 0;
        bs.forEach(function (q) { v += hacim(q); });
        bs[0].lines.slice(0, 2).forEach(function (s, j) {
          var q = clip(ctx, s, j ? 500 : 700, max / F / (j ? 0.9 : 1)) || s.slice(0, 6);
          t.push(q); w = Math.max(w, tw(ctx, q, j ? 500 : 700) * F * (j ? 0.9 : 1));
        });
        list.push({ key: key, bs: bs, v: v, t: t, F: F, w: w + 19, h: 6 + F * (1.3 + (t.length - 1) * 1.08), col: bs[0].col });
      });
      list.sort(function (p, q) { return q.v - p.v; });
      list = list.slice(0, big ? 16 : 7);
      list.forEach(function (c) {
        var s = seen(c.bs, mm), h = c.bs[0]; c.p = s.p; c.hid = s.hid;
        if (s.hid && !h.rl) ORTA.some(function (q) {   // örtülü malın çizgisi başka malın etiketinin üstüne inmesin
          var p = [h.x + h.dx * q[0], h.y + h.dy * q[1], h.z + h.dz / 2], v = project(mm.vp, p);
          if (!v || hit(taken, v[0] - 5, v[1] - 5, 10, 10)) return false;
          c.p = p; return true;
        });
        var u = !s.hid && project(mm.vp, s.p);   // çizginin ucundaki noktanın altında kalacak numara yazılmaz
        if (u) nums = nums.filter(function (q) { var v = q.p && project(mm.vp, q.p); return !v || Math.abs(v[0] - u[0]) > 13 || Math.abs(v[1] - u[1]) > 13; });
      });
      var yer = [];   // rolik numaraları birbirine binmesin: önce yazılan kalır
      nums = nums.filter(function (q) {
        var v = q.b.rl && q.p && project(mm.vp, q.p);
        if (!v) return true;
        for (var j = 0; j < yer.length; j++) if (Math.abs(yer[j][0] - v[0]) < 17 && Math.abs(yer[j][1] - v[1]) < 14) return false;
        yer.push(v); return true;
      });
      return { st: st, nums: nums, calls: placeCalls(ctx, mm, list, taken) };
    }
    // Döndürürken görünürlük her karede baştan hesaplanmaz: aradaki karelerde aynı etiketler yeni bakışa göre çizilir, durunca hesap yenilenir.
    function labels(ctx, mm) {
      var now = performance.now(), i, c;
      if (S.lab && S.moving && now - S.labAt < Math.max(30, S.labMs * 5)) {
        clearTimeout(S.labTm);
        S.labTm = setTimeout(function () { S.moving = false; invalidate(); }, 120);
        for (i = 0; i < S.lab.st.length; i++) {
          c = S.lab.st[i];
          var f = faceAt(c.b, c.k, mm), P = f && pose(f, c.o), L = P && inRect(ctx, c.b, f, P, RECTS[c.r]), s = L && project(mm.vp, L.at);
          if (s) drawStick(ctx, L, s);
        }
      } else {
        S.lab = layLabels(ctx, mm); S.labMs = performance.now() - now; S.labAt = performance.now();
        if (S.moving) { clearTimeout(S.labTm); S.labTm = setTimeout(function () { S.moving = false; invalidate(); }, 120); }
        for (i = 0; i < S.lab.st.length; i++) { c = S.lab.st[i]; drawStick(ctx, c.L, project(mm.vp, c.L.at)); }
      }
      for (i = 0; i < S.lab.nums.length; i++) {
        var q = S.lab.nums[i], g = q.k < 0 ? null : faceAt(q.b, q.k, mm);
        if (q.k < 0) { g = rolBoy(q.b, { p: q.p, pay: 1 }, mm); if (g) number(ctx, q.b.label, g); continue; }
        if (g) { var la = Math.sqrt(g.A[0] * g.A[0] + g.A[1] * g.A[1]) * 2, lb = Math.sqrt(g.C[0] * g.C[0] + g.C[1] * g.C[1]) * 2; number(ctx, q.b.label, { x: g.s[0], y: g.s[1], thick: g.area / Math.max(1, la, lb), len: Math.max(la, lb) }); }
      }
      drawCalls(ctx, mm, S.lab.calls);
    }
    function number(ctx, label, a) {
      var t = String(label), fs = Math.min(17, Math.max(11, a.thick * 0.5));
      if (a.thick < 13 || a.len < t.length * fs * 0.55 + 5) return;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '700 ' + fs + 'px ' + S.pal.font;
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.62)'; ctx.strokeText(t, a.x, a.y + 0.5);
      ctx.fillStyle = '#fff'; ctx.fillText(t, a.x, a.y + 0.5);
    }
    function overlay(ctx, mm) {
      var cv = opts.ov, W = Math.round(S.w * S.dpr), H = Math.round(S.h * S.dpr);
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
      ctx.clearRect(0, 0, S.w, S.h);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      var i, b, hi = null, a;
      S.hits = [];
      for (i = 0; i < S.blocks.length; i++) if (S.blocks[i].id === S.hiId) hi = S.blocks[i];
      S.pbox = S.tags ? pileBox(ctx, mm) : null; S.tbox = [];
      if (S.tags) tags(ctx, mm);
      if (S.sabOn) { uzakliklar(ctx, mm); S.lab = { st: [], nums: [], calls: [] }; }
      else if (S.names) labels(ctx, mm);
      else if (S.nums) for (i = 0; i < S.blocks.length; i++) {
        b = S.blocks[i];
        if (b === hi || b.label === undefined || b.label === null) continue;
        if (b.rl && S.moving) { clearTimeout(S.labTm); S.labTm = setTimeout(function () { S.moving = false; invalidate(); }, 120); }
        a = anchor(b, mm);
        if (a) number(ctx, b.label, a);
      }
      if (S.pbox) pileTag(ctx, S.pbox);
      if (hi) chosen(ctx, hi, anchor(hi, mm), mm);
    }
    // Öne çıkarılan sabitleme parçalarının kabinden uzaklığı (cm). Üst üste gelen yazı çizilmez.
    var YER = [[0, 1], [0, 2], [1, 1], [-1, 1], [1, 2], [-1, 2], [0, 3], [1.4, 0], [-1.4, 0], [0, -1], [1, -1], [-1, -1], [0, -2], [0, 4], [1, 3], [-1, 3]];   // yazının denenecek yerleri: enine ve yukarı kaç boy
    function uzakliklar(ctx, mm) {
      var F = S.w > 620 ? 15 : 13.5, dolu = (opts.avoid ? opts.avoid() : []).concat(S.tbox || []), yazildi = {}, L = [], i, j;
      ctx.font = '700 ' + F + 'px ' + S.pal.font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      function yakin(e) { return e.p[0] * mm.b.d[0] + e.p[1] * mm.b.d[1] + e.p[2] * mm.b.d[2]; }   // karşılıklı iki direkten bakana yakın olana yazılır
      S.sabit.etiket.slice().sort(function (a, b) { return yakin(b) - yakin(a); }).forEach(function (e) {
        var s = project(mm.vp, e.p), w = tw(ctx, e.t, 700) * F + 9, h = F + 5, x, y, k;
        if (!s || yazildi[e.t] || s[0] < 0 || s[0] > S.w || s[1] < 0 || s[1] > S.h) return;
        for (k = 0; k < YER.length; k++) {   // üstü doluysa yanına, altına; hiçbiri boş değilse yine tam üstüne yazılır
          x = Math.min(Math.max(3, s[0] - w / 2 + YER[k][0] * (w * 0.8)), S.w - w - 3);
          y = Math.min(Math.max(3, s[1] - h / 2 - YER[k][1] * (h + 4) - (YER[k][1] > 0 ? 3 : -3)), S.h - h - 3);
          if (!hit(dolu, x, y, w, h)) break;
        }
        if (k === YER.length) { x = Math.min(Math.max(3, s[0] - w / 2), S.w - w - 3); y = Math.min(Math.max(3, s[1] - h - 8), S.h - h - 3); }
        yazildi[e.t] = 1; dolu.push({ x: x, y: y, w: w, h: h }); L.push({ e: e, s: s, x: x, y: y, w: w, h: h });
      });
      function yon(a, b, c) { return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0; }
      for (i = 0; i < L.length; i++) for (j = i + 1; j < L.length; j++) {   // çizgileri kesişen iki yazı yer değiştirir: hangi sayının hangi parçaya ait olduğu karışmasın
        var a = L[i], b = L[j], A = [a.x + a.w / 2, a.y + a.h / 2], B = [b.x + b.w / 2, b.y + b.h / 2];
        if (yon(a.s, A, b.s) === yon(a.s, A, B) || yon(b.s, B, a.s) === yon(b.s, B, A)) continue;
        a.x = Math.min(Math.max(3, B[0] - a.w / 2), S.w - a.w - 3); a.y = B[1] - a.h / 2;
        b.x = Math.min(Math.max(3, A[0] - b.w / 2), S.w - b.w - 3); b.y = A[1] - b.h / 2;
      }
      L.forEach(function (o) {
        var e = o.e, s = o.s, x = o.x, y = o.y, w = o.w, h = o.h;
        ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(Math.min(Math.max(x + 4, s[0]), x + w - 4), y + h / 2); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.stroke(); ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke();
        ctx.font = '700 ' + F + 'px ' + S.pal.font;
        ctx.fillStyle = INK; rr(ctx, x, y, w, h, 3); ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = '#fff'; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.fillText(e.t, x + w / 2, y + h / 2 + 1);
      });
      S.uzak = Object.keys(yazildi);
    }
    // Seçili blok: adım numarası (isimler açıksa adıyla), düz ve büyük
    function chosen(ctx, b, a, mm) {
      var s = a ? [a.x, a.y] : project(mm.vp, [b.x + b.dx / 2, b.y + b.dy / 2, b.z + b.dz / 2]), F = S.w > 620 ? 17 : 15;
      if (!s) return;
      var n = b.label == null ? '' : String(b.label), t = S.names && b.lines && b.lines.length ? clip(ctx, b.lines[0], 700, 190 / F) : '';
      if (!n && !t) return;
      var wn = n ? tw(ctx, n, 700) * F : 0, wt = t ? tw(ctx, t, 700) * F : 0, w = Math.max(26, wn + wt + (n && t ? 10 : 0) + 16), h = F + 9;
      var x = Math.min(Math.max(3, s[0] - w / 2), S.w - w - 3), y = Math.min(Math.max(3, s[1] - h / 2), S.h - h - 3);
      ctx.fillStyle = INK; rr(ctx, x, y, w, h, 4); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
      ctx.font = '700 ' + F + 'px ' + S.pal.font; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
      ctx.textAlign = 'left';
      var x0 = x + (w - wn - wt - (n && t ? 10 : 0)) / 2;
      if (n) ctx.fillText(n, x0, y + h / 2 + 1);
      if (n && t) { ctx.globalAlpha = 0.45; ctx.fillRect(x0 + wn + 4.5, y + 5, 1, h - 10); ctx.globalAlpha = 1; }
      if (t) ctx.fillText(t, x0 + wn + (n ? 10 : 0), y + h / 2 + 1);
    }
    function rr(ctx, x, y, w, h, r) {
      ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
    }
    function tags(ctx, mm) {
      var T = S.truck, L = T.L, W = T.W, H = T.H, list, X = opts.tagT || { cab: 'Kabin', door: 'Kapı', rw: 'Sağ duvar', lw: 'Sol duvar', l: 'Sol', r: 'Sağ' };
      if (S.view === 'top') list = [[X.cab, [0, W, 0], 'left', -10], [X.door, [L, W, 0], 'right', -10], [X.rw, [L / 2, W, 0], 'center', -10], [X.lw, [L / 2, 0, 0], 'center', 12]];
      else if (S.view === 'side') list = [[X.cab, [0, 0, H], 'left', -11], [X.door, [L, 0, H], 'right', -11]];
      else if (S.view === 'rear') list = [[X.l, [L, 0, H], 'left', -11], [X.r, [L, W, H], 'right', -11]];
      else list = [[X.cab, [0, W / 2, H + 4], 'center', -13], [X.door, [L, W / 2, H + 4], 'center', -13]];
      ctx.textBaseline = 'middle';
      for (var i = 0; i < list.length; i++) {
        var s = project(mm.vp, list[i][1]);
        if (!s) continue;
        ctx.font = '700 13px ' + S.pal.font;
        var txt = list[i][0], tw = ctx.measureText(txt).width + 4, al = list[i][2];
        var x = al === 'left' ? s[0] : al === 'right' ? s[0] - tw : s[0] - tw / 2, y = s[1] + list[i][3] - 9;
        x = Math.min(Math.max(4, x), S.w - tw - 4);
        if (y < 2 || y > S.h - 20) continue;
        S.tbox.push({ x: x, y: y, w: tw, h: 19 });
        ctx.textAlign = 'center';
        ctx.lineWidth = 3.5; ctx.strokeStyle = S.pal.halo; ctx.strokeText(txt, x + tw / 2, y + 9.5); ctx.fillStyle = S.pal.ink; ctx.fillText(txt, x + tw / 2, y + 9.5);
      }
    }
    // "40 parça sığmadı": tırın arkasında duran malların üstünde, mal etiketlerini örtmeyecek yerde
    function pileBox(ctx, mm) {
      var q = S.pile, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      if (!q || S.view === 'rear') return null;
      [q.x0, q.x1].forEach(function (x) { [q.y0, q.y1].forEach(function (y) { [q.z0, q.z1].forEach(function (z) {
        var s = project(mm.vp, [x, y, z]);
        if (s) { x0 = Math.min(x0, s[0]); x1 = Math.max(x1, s[0]); y0 = Math.min(y0, s[1]); y1 = Math.max(y1, s[1]); }
      }); }); });
      if (!isFinite(x0) || x1 < 0 || x0 > S.w || y1 < 0 || y0 > S.h) return null;
      ctx.font = '700 13px ' + S.pal.font;
      var w = ctx.measureText(q.tag).width + 14, t = project(mm.vp, [(q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, q.z1]), x = t ? t[0] : (x0 + x1) / 2;
      return { x: Math.min(Math.max(4, x - w / 2), S.w - w - 4), y: Math.min(Math.max(4, y0 - 25), S.h - 24), w: w, h: 20 };
    }
    function pileTag(ctx, r) {
      ctx.font = '700 13px ' + S.pal.font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgb(' + S.pal.bad.map(function (v) { return Math.round(v * 255); }).join(',') + ')'; rr(ctx, r.x, r.y, r.w, r.h, 3); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(S.pile.tag, r.x + r.w / 2, r.y + 11);
    }

    function ray(px, py) {
      if (!S.inv) draw();
      var nx = px / S.w * 2 - 1, ny = 1 - py / S.h * 2;
      var a = tp(S.inv, nx, ny, -1), b = tp(S.inv, nx, ny, 1);
      var o = [a[0] / a[3], a[1] / a[3], a[2] / a[3]], e = [b[0] / b[3], b[1] / b[3], b[2] / b[3]];
      var d = [e[0] - o[0], e[1] - o[1], e[2] - o[2]], l = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]) || 1;
      return { o: o, d: [d[0] / l, d[1] / l, d[2] / l] };
    }
    function pick(px, py) {
      var r = ray(px, py), best = null, bt = Infinity, up = false;
      for (var i = 0; i < S.blocks.length; i++) {
        var b = S.blocks[i], t = rayBlok(r.o, r.d, b, -1, false);
        if (t === null || (up && !b.top)) continue;
        if (t < bt || (b.top && !up)) { bt = t; best = b.id; up = !!b.top; }
      }
      return best;
    }
    function ground(px, py, z) {
      var r = ray(px, py);
      if (Math.abs(r.d[2]) < 1e-6) return null;
      var t = ((z || 0) - r.o[2]) / r.d[2];
      return { x: r.o[0] + r.d[0] * t, y: r.o[1] + r.d[1] * t };
    }

    /* ---------- dokunma / fare ---------- */
    var ptrs = {}, G = null;
    function local(e) { var r = opts.host.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    function nPtr() { var n = 0; for (var k in ptrs) n++; return n; }
    function pan(dx, dy) {
      var mm = matrices(S.cam), k = 2 * mm.hh / S.h, c = S.cam;
      c.t = [c.t[0] - mm.b.r[0] * dx * k + mm.b.u[0] * dy * k, c.t[1] - mm.b.r[1] * dx * k + mm.b.u[1] * dy * k, c.t[2] - mm.b.r[2] * dx * k + mm.b.u[2] * dy * k];
      var T = S.truck;
      c.t[0] = Math.min(Math.max(-200, c.t[0]), (S.pile ? S.pile.x1 : T.L) + 200); c.t[1] = Math.min(Math.max(-300, c.t[1]), T.W + 300); c.t[2] = Math.min(Math.max(-200, c.t[2]), T.H + 300);
    }
    function zoom(f) { S.cam.dist = Math.min(Math.max(S.fitDist * 0.12, S.cam.dist * f), S.fitDist * 2.2); }
    function down(e) {
      if (e.target.closest && e.target.closest('.v-ctl')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      try { opts.host.setPointerCapture(e.pointerId); } catch (x) {}
      var p = local(e);
      ptrs[e.pointerId] = { x: p[0], y: p[1] };
      S.anim = null;
      if (nPtr() === 1) {
        G = { moved: 0, multi: false, drag: null, x0: p[0], y0: p[1] };
        if (opts.dragOn && opts.dragOn()) {
          var id = pick(p[0], p[1]);
          if (id && opts.canDrag(id)) { G.drag = id; opts.onDrag('start', id, ground(p[0], p[1], 0)); }
        }
      } else if (G) {
        if (G.drag) { opts.onDrag('cancel', G.drag); G.drag = null; }
        G.multi = true; G.pinch = null;
      }
    }
    function move(e) {
      var q = ptrs[e.pointerId];
      if (!q || !G) return;
      var p = local(e), dx = p[0] - q.x, dy = p[1] - q.y, n = nPtr();
      if (n === 1) {
        q.x = p[0]; q.y = p[1];
        G.moved = Math.max(G.moved, Math.abs(p[0] - G.x0) + Math.abs(p[1] - G.y0));
        if (G.drag) { opts.onDrag('move', G.drag, ground(p[0], p[1], 0)); return; }
        if (G.multi || G.moved < 5) return;
        S.userMoved = true; S.moving = true;
        if (S.cam.ortho) pan(dx, dy);
        else { S.cam.th -= dx * 0.0085; S.cam.ph = Math.min(1.5, Math.max(0.02, S.cam.ph + dy * 0.0075)); }
        invalidate();
      } else if (n === 2) {
        q.x = p[0]; q.y = p[1];
        var ks = Object.keys(ptrs), a = ptrs[ks[0]], b = ptrs[ks[1]];
        var d = Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2)), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        if (G.pinch) { if (d > 4 && G.pinch.d > 4) zoom(G.pinch.d / d); pan(mx - G.pinch.mx, my - G.pinch.my); S.userMoved = true; S.moving = true; invalidate(); }
        G.pinch = { d: d, mx: mx, my: my };
      }
    }
    function up(e) {
      if (!ptrs[e.pointerId]) return;
      var p = local(e), n = nPtr();
      delete ptrs[e.pointerId];
      if (!G) return;
      if (n === 1) {
        if (G.drag) opts.onDrag(e.type === 'pointerup' ? 'end' : 'cancel', G.drag);
        else if (!G.multi && G.moved < 8 && e.type === 'pointerup' && opts.onTap) {
          var lab = null;
          S.hits.forEach(function (h) { if (p[0] >= h.x - 4 && p[0] <= h.x + h.w + 4 && p[1] >= h.y - 4 && p[1] <= h.y + h.h + 4) lab = h.key; });
          if (lab && opts.onLabel) opts.onLabel(lab); else opts.onTap(pick(p[0], p[1]));
        }
        G = null;
      } else G.pinch = null;
    }
    function wheel(e) {
      e.preventDefault();
      zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.0022)); S.userMoved = true; S.moving = true; invalidate();
    }
    if (opts.host && !opts.size) {
      opts.host.addEventListener('pointerdown', down);
      opts.host.addEventListener('pointermove', move);
      opts.host.addEventListener('pointerup', up);
      opts.host.addEventListener('pointercancel', up);
      opts.host.addEventListener('wheel', wheel, { passive: false });
      canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); if (opts.onLost) opts.onLost(); });
    }

    function resize() {
      var w, h, dpr;
      if (opts.size) { w = opts.size.w; h = opts.size.h; dpr = opts.size.dpr || 1; }
      else { var r = opts.host.getBoundingClientRect(); w = Math.max(50, Math.round(r.width)); h = Math.max(50, Math.round(r.height)); dpr = Math.min(window.devicePixelRatio || 1, 2.5); }
      var ch = w !== S.w || h !== S.h || dpr !== S.dpr;
      S.w = w; S.h = h; S.dpr = dpr;
      var W = Math.round(w * dpr), H = Math.round(h * dpr);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      if (ch) {
        var f = fit(preset(S.view)); S.fitDist = f.dist;
        if (!S.userMoved) { S.cam = f; S.anim = null; }
        invalidate();
      }
    }

    // Çizilecek blokları ekran kartına verir. Tırın dışındaki mallar arkadan bakışta dorsenin önünü kapatacağından o görünüşte çizilmez.
    function upload() {
      var list = S.view === 'rear' ? S.all.filter(function (b) { return !b.out; }) : S.all, lo = [], up = [];
      list.forEach(function (b) { (b.top ? up : lo).push(b); });
      S.blocks = list; S.lab = null;
      var a = blocksGeo(lo.concat(up));
      gl.bindBuffer(gl.ARRAY_BUFFER, bufB); gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW); nB = a.length / STRIDE; nTop = up.reduce(function (t, b) { return t + b.verts; }, 0);
    }
    function pileOf(list) {
      var p = null, n = 0;
      list.forEach(function (b) {
        if (!b.out) return;
        n += b.out;
        if (!p) p = { x0: b.x, x1: b.x + b.dx, y0: b.y, y1: b.y + b.dy, z0: b.z, z1: b.z + b.dz };
        else { p.x0 = Math.min(p.x0, b.x); p.x1 = Math.max(p.x1, b.x + b.dx); p.y0 = Math.min(p.y0, b.y); p.y1 = Math.max(p.y1, b.y + b.dy); p.z1 = Math.max(p.z1, b.z + b.dz); }
      });
      if (p) { p.x1 = Math.min(p.x1, S.truck.L + 560); p.tag = String(n).replace(/\B(?=(\d{3})+$)/g, '.') + ' parça sığmadı'; }   // çok mal dışarıdaysa kamera hepsini almak için dorseyi küçültmez
      return p;
    }

    function yukle(buf, a) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); return a.length / STRIDE; }
    function dorse() {
      nT = yukle(bufT, truckGeo(S.truck, S.pal, S.cati));
      for (var i = 0; i < 2; i++) { var k = S.cati ? kapakGeo(S.truck, S.cati, i, S.pal) : { a: new Float32Array(0), n: 0 }; nK[i] = [k.n, yukle(bufK[i], k.a)]; }
    }
    var api = {
      setTruck: function (T) {
        var ch = T.L !== S.truck.L || T.W !== S.truck.W || T.H !== S.truck.H;
        S.truck = { L: T.L, W: T.W, H: T.H, kp: T.kp, ax: T.ax };
        dorse();
        if (ch) { var f = fit(preset(S.view)); S.fitDist = f.dist; S.cam = f; S.userMoved = false; S.anim = null; }
        invalidate();
      },
      setBlocks: function (list, hiId) {
        var was = S.pile ? Math.round(S.pile.x1) + ':' + Math.round(S.pile.y1) + ':' + Math.round(S.pile.z1) : '', now;
        S.all = list; S.hiId = hiId || null; S.pile = pileOf(list);
        now = S.pile ? Math.round(S.pile.x1) + ':' + Math.round(S.pile.y1) + ':' + Math.round(S.pile.z1) : '';
        upload();
        if (was !== now) { var f = fit(preset(S.view)); S.fitDist = f.dist; if (!S.userMoved) setView(S.view, true); }
        invalidate();
      },
      setPalette: function (p) { for (var k in p) S.pal[k] = p[k]; S.lab = null; api.setTruck(S.truck); api.setSabit(S.sabit); },
      // Sabitleme parçaları ve tenteli dorsenin kapakları; null: hiçbiri çizilmez. d: { cati: { kapak, baba, cadir, y } | null, parca: [{ tur, x, y, z, dx, dy, dz, hat, on }], etiket: [{ p, t }] }
      setSabit: function (d) {
        var k = d && d.cati ? JSON.stringify(d.cati) : '';
        S.sabit = d || null; S.sabOn = !!d && d.parca.some(function (p) { return p.on; });
        if (k !== S.catiK) { S.catiK = k; S.cati = k ? d.cati : null; dorse(); }
        nS = yukle(bufS, sabitGeo(d ? d.parca : [], S.pal));
        S.lab = null; invalidate();
      },
      setLabels: function (o) { S.nums = !!o.nums; S.names = !!o.names; S.lab = null; S.callAt = {}; invalidate(); },
      fontsReady: function () { TW = {}; TWn = 0; S.lab = null; invalidate(); },
      // Ekranda yazan mal etiketleri (denetim için): yüzde duranlar ve kutudan çizgiyle çıkanlar
      labelled: function () { return !S.names ? { on: [], calls: [] } : S.lab ? { on: S.lab.st.map(function (c) { return { id: c.b.id, key: c.b.key, t: c.L.t }; }), calls: S.lab.calls.map(function (c) { return { key: c.key, t: c.t, hid: c.hid }; }) } : null; },
      // Ekran kartına gönderilenin dökümü (denetim için): çizilen her blok ve köşe sayısı (kutu blokta 36, yuvarlak malda parça başına 12 × kenar)
      drawn: function () { return { verts: nB, blocks: S.blocks.map(function (b) { return { id: b.id, key: b.key, n: b.nx * b.ny * b.nz, x: b.x, y: b.y, z: b.z, dx: b.dx, dy: b.dy, dz: b.dz, nx: b.nx, ny: b.ny, nz: b.nz, col: b.col, label: b.label, out: b.out || 0, rnd: b.rnd == null ? null : b.rnd, rl: b.rl || null, D: b.D || 0, tur: b.tur || '', verts: b.verts }; }) }; },
      // Çizilen sabitleme parçaları (denetim için): her tür kaç tane, üstünde yazan uzaklıklar
      sabitler: function () {
        var n = {}, d = S.sabit;
        (d ? d.parca : []).forEach(function (p) { n[p.tur] = (n[p.tur] || 0) + 1; });
        return { n: n, on: S.sabOn, cati: !!S.cati, verts: nS, kapak: nK[0][1] + nK[1][1], uzak: S.sabOn ? S.uzak || [] : [] };
      },
      setTags: function (on) { S.tags = !!on; invalidate(); },
      setView: setView,
      view: function () { return S.view; },
      resize: resize,
      render: function () { S.dirty = false; draw(); },
      pick: pick, ground: ground,
      destroy: function () {
        S.dead = true; cancelAnimationFrame(S.raf); clearTimeout(S.labTm);
        var lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
      }
    };
    resize();
    S.cam = fit(preset(S.view)); S.fitDist = S.cam.dist;
    api.setTruck(S.truck);
    return api;
  }

  // Rapor için tek kare: beyaz zeminde 3B görüntü + adım numaraları (names: mal adları da yazılsın, sabit: sabitleme parçaları). Dönen: canvas ya da null.
  function snapshot(truck, blocks, pal, w, h, dpr, tagT, names, sabit) {
    var gc = document.createElement('canvas'), oc = document.createElement('canvas');
    var v = create({ gl: gc, ov: oc, size: { w: w, h: h, dpr: dpr || 2 }, keep: true, margins: { t: 26, b: 10, l: 10, r: 10 }, tagT: tagT });
    if (!v) return null;
    var out = document.createElement('canvas');
    try {
      v.setPalette(pal); v.setTruck(truck); v.setLabels({ nums: true, names: !!names }); v.setSabit(sabit || null); v.setBlocks(blocks, null); v.setView('3d', false); v.render();
      out.width = gc.width; out.height = gc.height;
      var c = out.getContext('2d');
      c.fillStyle = '#fff'; c.fillRect(0, 0, out.width, out.height);
      c.drawImage(gc, 0, 0); c.drawImage(oc, 0, 0);
    } catch (e) { out = null; }
    v.destroy();
    return out;
  }

  return { create: create, snapshot: snapshot };
})();

