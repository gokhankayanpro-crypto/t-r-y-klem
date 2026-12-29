/* ---------- blok açıklamaları (ekran ve rapor aynı metni kullanır; L verilmezse Türkçe) ---------- */
function dizilis(b, L) { return (L || LANG.tr).diz(b); }
function durus(b, it, L) {
  var D = (L || LANG.tr).dur, yat = b.v !== 'h';
  if (b.rl) return D.rolik;
  if (it && it.kind !== 'koli' && Math.abs(b.ux - b.uy) > 0.5) return (b.ux > b.uy ? D.len : D.cross) + (yat ? D.sideTail : '');
  return yat ? D.side : D.up;
}
function durusOlcu(b) { return b.rl ? 'boy ' + cm(b.ux) + ', çap ' + cm(b.uy) + ' cm' : 'boyuna ' + cm(b.ox || b.ux) + ', enine ' + cm(b.oy || b.uy) + ', yukarı ' + cm(b.oz || b.uz) + ' cm' + (b.sq ? ' (sıkıştırarak)' : ''); }
// O adım yüklenirken hangi yönlerden girilebilir? (daha önce yüklenen bloklar yolu kapatıyor mu)
function loadDirs(b) {
  if (ST.plan.blocks.some(function (e) { return !!e.rl; })) return E.giris(ST.plan.blocks, b);   // rolik yığını kutu gibi dolu değildir: tek tek bakılır
  var rear = true, left = true, right = true, T = 0.001;
  ST.plan.blocks.forEach(function (e) {
    if (e.step >= b.step) return;
    var zo = b.z < e.z + e.dz - T && e.z < b.z + b.dz - T;
    if (!zo) return;
    var yo = b.y < e.y + e.dy - T && e.y < b.y + b.dy - T, xo = b.x < e.x + e.dx - T && e.x < b.x + b.dx - T;
    if (yo && e.x >= b.x + b.dx - T) rear = false;
    if (xo && e.y + e.dy <= b.y + T) left = false;
    if (xo && e.y >= b.y + b.dy - T) right = false;
  });
  return { rear: rear, left: left, right: right };
}
function dirText(d) {
  var a = [];
  if (d.rear) a.push('arkadan'); if (d.left) a.push('soldan'); if (d.right) a.push('sağdan');
  return a.length ? a.join(', ') : 'üstten (vinçle)';
}
// Yerler dorsenin ön duvarından ve sol duvarından ölçülerek yazılır (boş bırakılan pay varsa eklenir).
// Rolik yığını duvara tam değmez (arada direk ve roliğin yuvarlağı kalır): 6 cm'ye kadar duvarda sayılır.
function duvarda(b, W) { var p = b.rl ? 6 : 0.5; return { sol: b.y < p, sag: b.y + b.dy > W - p }; }
function konum(b) {
  var T = truckIn(ST.model), W = T.W, ox = T.offX, oy = T.offY, d = duvarda(b, W), y, z;
  if (d.sol && d.sag) y = 'duvardan duvara';
  else if (b.rl) y = 'sol duvardan ' + cm(b.y + oy) + '–' + cm(b.y + b.dy + oy) + ' cm';
  else if (d.sol) y = 'sol duvardan ' + (oy ? cm(oy) + '–' + cm(oy + b.dy) : cm(b.dy)) + ' cm';
  else if (d.sag) y = 'sağ duvardan ' + (oy ? cm(oy) + '–' + cm(oy + b.dy) : cm(b.dy)) + ' cm';
  else y = 'sol duvardan ' + cm(b.y + oy) + '–' + cm(b.y + b.dy + oy) + ' cm';
  z = b.z < 0.5 ? 'zeminden ' + cm(b.dz) + ' cm yüksekliğe' : 'zeminden ' + cm(b.z) + '–' + cm(b.z + b.dz) + ' cm';
  return { x: 'Kabinden ' + cm(b.x + ox) + '–' + cm(b.x + b.dx + ox) + ' cm', y: y, z: z };
}
// Rapor tablosu için kısa yer tarifi (L: rapor dili)
function konumKisa(b, L) {
  L = L || LANG.tr;
  var T = truckIn(ST.model), W = T.W, oy = T.offY, f = L.f, K = L.kk, d = duvarda(b, W), y, z;
  if (d.sol && d.sag) y = K.wall;
  else if (b.rl) y = K.mid(f.cm(b.y + oy), f.cm(b.y + b.dy + oy));
  else if (d.sol) y = oy ? K.mid(f.cm(oy), f.cm(oy + b.dy)) : K.left(f.cm(b.dy));
  else if (d.sag) y = oy ? K.mid(f.cm(b.y + oy), f.cm(b.y + b.dy + oy)) : K.right(f.cm(b.dy));
  else y = K.mid(f.cm(b.y + oy), f.cm(b.y + b.dy + oy));
  z = b.z < 0.5 ? K.floor : K.up(f.cm(b.z));
  return y + ', ' + z;
}
function posX(b, L) { L = L || LANG.tr; var ox = truckIn(ST.model).offX; return L.posX(L.f.cm(b.x + ox), L.f.cm(b.x + b.dx + ox)); }
function altinda(b) {
  if (b.z < 0.5) return '';
  var seen = {}, out = [];
  E.supportOf(b, ST.plan.blocks).sup.forEach(function (s) {
    if (seen[s.id] || s.id === b.id) return;
    seen[s.id] = 1;
    out.push(itemName(itemOf(s.item)) + ' (adım ' + s.step + ')');
  });
  return out.join(', ');
}

