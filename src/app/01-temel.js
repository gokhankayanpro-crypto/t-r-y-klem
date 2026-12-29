(function () {
'use strict';
var E = TirEngine;
function $(id) { return document.getElementById(id); }
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
}
// Yalnızca yazı ya da sayıdan metin üretir; nesne/dizi gelirse boş döner ([object Object] görünmesin)
function str(v, n) { return (typeof v === 'string' || typeof v === 'number') ? String(v).slice(0, n || 200) : ''; }
function uid(p) { return p + Date.now().toString(36) + Math.floor(Math.random() * 1679616).toString(36); }
function num(v, d) {
  if (typeof v === 'number') return isFinite(v) ? v : (d || 0);
  if (v == null || v === '') return d || 0;
  var n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.'));
  return isFinite(n) ? n : (d || 0);
}
// Excel'den gelen yazıyı sayıya çevirir. Virgül ondalık ayracıdır: "12,5" → 12.5 · "0,125" → 0.125 · "1.250,5" → 1250.5 · "1.250" → 1250 · "12.5" → 12.5
function trNum(v) {
  if (typeof v === 'number') return isFinite(v) ? v : NaN;
  var s = String(v == null ? '' : v).trim().replace(/[\s ]/g, '').replace(/[^\d.,\-]/g, '');
  if (!s) return NaN;
  var hasC = s.indexOf(',') >= 0, hasD = s.indexOf('.') >= 0;
  if (hasC && hasD) {
    // iki ayraç birden: sonda duran ondalık ayracıdır ("1.250,5" Türkçe, "1,250.5" İngilizce yazım)
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, '');
  } else if (hasC) {
    // yalnız virgül: tek virgül ondalıktır ("12,5", "0,125", "12,500"); birden çok virgül binlik ayracıdır ("1,250,000")
    s = s.split(',').length > 2 ? s.replace(/,/g, '') : s.replace(',', '.');
  } else if (hasD && /^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');   // yalnız nokta: "1.250" binliktir; "12.5" ve "0.125" ondalık kalır
  var n = parseFloat(s);
  return isFinite(n) ? n : NaN;
}
// Elle yazılan sayı (virgül de nokta da olur, telefonun diline bağlı değil): "12,5" · "12.5" · "1.250" · "1.250,5" · "1 250". Okunamazsa 0.
function inNum(v) {
  var s = String(v == null ? '' : v).replace(/[\s\u00a0]/g, '');
  if (!s) return 0;
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  var n = parseFloat(s);
  return isFinite(n) ? n : 0;
}
// Sayı alanında gösterilecek biçim: ondalık ayracı virgül
function inFmt(v) { var r = Math.round(v * 1e6) / 1e6; return String(isFinite(r) ? r : v).replace('.', ','); }
var NF0 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 });
var NF1 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 });
var NFM = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
function n0(v) { return NF0.format(Math.round(v || 0)); }
function n1(v) { return NF1.format(v || 0); }
function cm(v) { return NF1.format(Math.round((v || 0) * 10) / 10); }
function mt(vcm) { return NFM.format((vcm || 0) / 100); }
var NF2 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }), NF3 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 3 });
// cm³ → m³ metni: 1'den küçükse 3, 100'den küçükse 2 ondalık
function m3(v) { var x = (v || 0) / 1e6, a = Math.abs(x); return (a < 1 ? NF3 : a < 100 ? NF2 : NF1).format(x); }
function dateStr(t) {
  var d = t ? new Date(t) : new Date();
  function p(n) { return (n < 10 ? '0' : '') + n; }
  return p(d.getDate()) + '.' + p(d.getMonth() + 1) + '.' + d.getFullYear();
}
function slug(s) {
  var map = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'Ç': 'c', 'Ğ': 'g', 'İ': 'i', 'I': 'i', 'Ö': 'o', 'Ş': 's', 'Ü': 'u' };
  return String(s || '').replace(/[çğıöşüÇĞİIÖŞÜ]/g, function (c) { return map[c]; }).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'plan';
}
function clone(o) { return JSON.parse(JSON.stringify(o)); }

var ICONS = {
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/><path d="M9 13h6"/><path d="M9 17h6"/>',
  save: '<path d="M5 3h11l3 3v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2Z"/><path d="M8 3v5h7V3"/><path d="M8 21v-7h8v7"/>',
  hash: '<path d="M5 9h14"/><path d="M5 15h14"/><path d="M10 4 8 20"/><path d="m16 4-2 16"/>',
  reset: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>',
  left: '<path d="m15 5-7 7 7 7"/>', right: '<path d="m9 5 7 7-7 7"/>', up: '<path d="m5 15 7-7 7 7"/>', down: '<path d="m5 9 7 7 7-7"/>',
  trash: '<path d="M4 7h16"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="m6 7 1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12"/><path d="M9 7V4h6v3"/>',
  plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="m6 6 12 12"/><path d="M18 6 6 18"/>',
  warn: '<path d="M12 4 2.8 19.5h18.4Z"/><path d="M12 10v4.5"/><path d="M12 17.2v.3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><path d="M12 7.5v.3"/>',
  bad: '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6"/><path d="m15 9-6 6"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.7 2.7L16 9.5"/>',
  cube: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9Z"/><path d="m12 12 8-4.5"/><path d="M12 12v9"/><path d="M12 12 4 7.5"/>',
  layers: '<path d="m12 3-9 5 9 5 9-5Z"/><path d="m3 12.5 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
  list: '<path d="M9 6h11"/><path d="M9 12h11"/><path d="M9 18h11"/><path d="M4 6h.5"/><path d="M4 12h.5"/><path d="M4 18h.5"/>',
  truck: '<path d="M2 6h11v10H2Z"/><path d="M13 9h4.5L21 12.5V16h-8"/><circle cx="6.5" cy="17.5" r="2"/><circle cx="17" cy="17.5" r="2"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  move: '<path d="M12 3v18"/><path d="M3 12h18"/><path d="m9 6 3-3 3 3"/><path d="m9 18 3 3 3-3"/><path d="m6 9-3 3 3 3"/><path d="m18 9 3 3-3 3"/>',
  rotate: '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/>',
  copy: '<path d="M9 9h10v11H9Z"/><path d="M5 15V4h10"/>',
  upload: '<path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 20h16"/>',
  download: '<path d="M12 4v12"/><path d="m7 11 5 5 5-5"/><path d="M4 20h16"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2"/><path d="M12 19.5v2"/><path d="m5.3 5.3 1.4 1.4"/><path d="m17.3 17.3 1.4 1.4"/><path d="M2.5 12h2"/><path d="M19.5 12h2"/><path d="m5.3 18.7 1.4-1.4"/><path d="m17.3 6.7 1.4-1.4"/>',
  moon: '<path d="M20.5 14.2A8.6 8.6 0 1 1 9.8 3.5a6.8 6.8 0 0 0 10.7 10.7Z"/>',
  print: '<path d="M7 9V3.5h10V9"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v6.5H7Z"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9.5h18"/><path d="M3 14.8h18"/><path d="M9 4v16"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5.2-5.2L7 20"/>',
  camera: '<path d="M3.5 8.5h3.2l1.8-2.8h7l1.8 2.8h3.2v10.8h-17Z"/><circle cx="12" cy="13.6" r="3.6"/>',
  barcode: '<path d="M4 6v12"/><path d="M7.5 6v12"/><path d="M10 6v12"/><path d="M13.5 6v12"/><path d="M17 6v12"/><path d="M20 6v12"/>',
  tag: '<path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7L21 12.3l-8.7 8.7Z"/><circle cx="8" cy="8" r="1.3"/>',
  sliders: '<path d="M4 7h9"/><path d="M19 7h1"/><circle cx="16" cy="7" r="2.6"/><path d="M4 17h1"/><path d="M11 17h9"/><circle cx="8" cy="17" r="2.6"/>',
  expand: '<path d="M4 9V4h5"/><path d="M20 15v5h-5"/><path d="M15 4h5v5"/><path d="M9 20H4v-5"/>',
  shrink: '<path d="M9 4v5H4"/><path d="M15 20v-5h5"/><path d="M20 9h-5V4"/><path d="M4 15h5v5"/>',
  gauge: '<path d="M4 18a9 9 0 1 1 16 0"/><path d="m12 14 4-5"/>',
  kayis: '<path d="M2.5 20h19"/><path d="M4.5 20v-6a7.5 7.5 0 0 1 15 0v6"/><circle cx="9.1" cy="16.7" r="2.7"/><circle cx="14.9" cy="16.7" r="2.7"/><circle cx="12" cy="11.6" r="2.7"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>',
  eyeoff: '<path d="M4 4l16 16"/><path d="M9.5 5.8A9 9 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.7 3.4"/><path d="M6 7.8A17 17 0 0 0 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4-.9"/>',
  more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  star: '<path d="m12 3.8 2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8Z"/>'
};
function ic(name, cls) { return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || '') + '</svg>'; }
function fillIcons(root) {
  var list = (root || document).querySelectorAll('svg[data-ic]');
  for (var i = 0; i < list.length; i++) {
    list[i].setAttribute('viewBox', '0 0 24 24'); list[i].setAttribute('aria-hidden', 'true');
    list[i].innerHTML = ICONS[list[i].getAttribute('data-ic')] || '';
    list[i].removeAttribute('data-ic');
  }
}
var toastT = 0;
// actT ve actFn verilirse bildirimin içinde bir düğme çıkar (ör. "Geri al")
function toast(msg, ms, actT, actFn) {
  var t = $('toast');
  t.textContent = msg;
  if (actT && actFn) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'toast-b'; b.textContent = actT;
    b.onclick = function () { clearTimeout(toastT); t.hidden = true; actFn(); };
    t.appendChild(b);
  }
  t.hidden = false;
  clearTimeout(toastT);
  toastT = setTimeout(function () { t.hidden = true; }, ms || 3200);
}

