function sampleModel() {
  var a = uid('s'), b = uid('s') + 'b', c = uid('s') + 'c';
  function it(stop, code, name, firm, kind, l, w, h, qty, kg) {
    var o = defItem(kind, stop); o.id = uid('i') + Math.floor(Math.random() * 999);
    o.code = code; o.name = name; o.firm = firm; o.l = l; o.w = w; o.h = h; o.qty = qty; o.kg = kg;
    return o;
  }
  return {
    id: uid('p'), name: 'Örnek yük', updated: Date.now(), sample: true, truck: defTruck(), rules: { mix: true, heavy: true }, trip: fixTrip(null),
    stops: [{ id: a, name: 'Belgrad', code: 'BEG-12', c: 0 }, { id: b, name: 'Viyana', code: 'VIE-07', c: 1 }, { id: c, name: 'Münih', code: 'MUC-03', c: 2 }],
    items: [
      it(a, 'KZK-41', 'Kazak', 'Örnek Triko', 'koli', 40, 60, 40, 252, 14),
      it(b, 'HVL-08', 'Havlu', 'Numune Ev Tekstili', 'palet', 120, 80, 160, 12, 380),
      it(b, 'BRN-15', 'Bornoz', 'Numune Ev Tekstili', 'koli', 60, 40, 35, 96, 11),
      it(c, 'AYK-208', 'Spor ayakkabı', 'Deneme Ayakkabı', 'koli', 40, 38, 60, 182, 16),
      it(c, 'KTP-19', 'Kitap', 'Deneme Yayınevi', 'palet', 120, 100, 130, 4, 450)
    ]
  };
}
// Eski ya da dışarıdan gelen kaydı eksiksiz hâle getirir.
function fixModel(m) {
  var d = emptyModel();
  if (!m || typeof m !== 'object') return d;
  m.id = m.id || d.id; m.name = str(m.name, 80) || 'Plan'; m.updated = m.updated || Date.now();
  m.truck = fixTruck(m.truck);
  m.trip = fixTrip(m.trip);
  m.rules = (m.rules && typeof m.rules === 'object') ? m.rules : {};
  m.rules.mix = m.rules.mix !== false; m.rules.heavy = m.rules.heavy !== false;
  var seen = {};
  m.stops = (Array.isArray(m.stops) ? m.stops : []).filter(function (s) { if (!s || typeof s !== 'object' || !s.id || seen[s.id]) return false; seen[s.id] = 1; return true; });
  m.stops.forEach(function (s, i) { s.name = str(s.name, 40); s.code = str(s.code, 20); s.c = (typeof s.c === 'number' && isFinite(s.c) && s.c >= 0) ? Math.floor(s.c) % 8 : i % 8; });
  seen = {};
  m.items = (Array.isArray(m.items) ? m.items : []).filter(function (it) { if (!it || typeof it !== 'object' || !it.id || seen[it.id]) return false; seen[it.id] = 1; return true; });
  // Mal yoksa adı da kodu da boş duraklar gereksiz: boş plan gerçekten boş görünsün. Mal varsa en az bir durak olmalı.
  if (!m.items.length) m.stops = m.stops.filter(function (s) { return s.name || s.code; });
  else if (!m.stops.length) m.stops = [{ id: uid('s'), name: '', code: '', c: 0 }];
  var ok = {};
  m.stops.forEach(function (s) { ok[s.id] = 1; });
  m.items.forEach(function (it) {
    fixItemFields(it);
    if (!ok[it.stop]) it.stop = m.stops[0].id;
    it.qty = it.qty === undefined || it.qty === null ? 1 : Math.max(0, Math.min(num(it.qty), 1e8));
  });
  return m;
}
// Programın dizdiği alan. L/W/H: boş bırakılacak paylar (frigo hava payı gibi) düşülmüş iç ölçü; L0/W0/H0: dorsenin iç ölçüsü.
// Bloklar kullanılabilir alanın köşesinden ölçülür; ekranda ve raporda yer yazılırken ön pay (offX) ve yan pay (offY) eklenir.
function truckIn(m) {
  var t = m.truck, on = t.axOn !== false, L0 = Math.max(10, num(t.L)), W0 = Math.max(10, num(t.W)), H0 = effH(t);
  var gF = Math.max(0, num(t.gapF)), gR = Math.max(0, num(t.gapR)), gS = Math.max(0, num(t.gapS)), gT = Math.max(0, num(t.gapT));
  var L = Math.max(10, L0 - gF - gR), W = Math.max(10, W0 - 2 * gS), H = Math.max(10, H0 - gT);
  // Aks yerleri dorseye uymuyorsa (kısa kasa, hatalı giriş) aks tahmini yapılmaz, yanlış sayı gösterilmez; buildAlerts bunu uyarı olarak yazar.
  var axBad = on && !(num(t.kp) >= 0 && num(t.ax) - num(t.kp) > 10 && num(t.ax) <= L0);
  if (axBad) on = false;
  var offX = Math.min(gF, L0 - L), offY = (W0 - W) / 2;
  return { L: L, W: W, H: H, L0: L0, W0: W0, H0: H0, offX: offX, offY: offY, gaps: gF + gR + gS + gT > 0,
    gross: num(t.gross), tare: num(t.tare), trTare: num(t.trTare), kp: on ? num(t.kp) - offX : 0, ax: on ? num(t.ax) - offX : 0, kpMax: num(t.kpMax), axMax: num(t.axMax),
    tol: Math.max(0, num(t.tol)), side: !!t.side, doorW: Math.max(0, num(t.doorW)), doorH: Math.max(0, num(t.doorH)), axBad: axBad,
    tente: !!t.tente, kapak: Math.max(0, num(t.kapak)), baba: Math.max(0, num(t.baba)), cadir: Math.max(0, Math.round(num(t.cadir))), direk: Math.max(0, num(t.direk)), destek: num(t.destek) === 1 ? 1 : 2, rolH: Math.max(0, num(t.rolH)) };
}
function engineInput(m) { return { truck: truckIn(m), stops: m.stops, items: m.items, rules: m.rules }; }

function itemOf(id) { var a = ST.model.items; for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
function stopOf(id) { var a = ST.model.stops; for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
function stopOrder(id) { var a = ST.model.stops; for (var i = 0; i < a.length; i++) if (a[i].id === id) return i + 1; return 0; }
function blockById(id) { var a = ST.plan.blocks; for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
function blockByStep(k) { var a = ST.plan.blocks; for (var i = 0; i < a.length; i++) if (a[i].step === k) return a[i]; return null; }
// L verilirse rapor dilinde (yalnızca programın kendi yazdığı sözcükler çevrilir; kullanıcının yazdığı adlar olduğu gibi kalır)
function stopLabel(s, L) { return s ? (s.name || (L || LANG.tr).unnamed) : '—'; }
// Rolik tek tek, streçli paket ya da paletli gelir: adı ve birimi biçimine göre değişir
function turAdi(it, L) { L = L || LANG.tr; return L.kind[it.kind + '_' + it.shape] || L.kind[it.kind] || KINDS[it.kind].t; }
// Yuvarlak mal: enine kesiti daire, ölçüsü boy ve çap
function yuvarlakMi(it) { return it.shape === 'silindir' || E.dokme(it); }
// Malın görünen adı: adı yazılmadıysa kodu, o da yoksa firması, hiçbiri yoksa türü
function itemName(it, L) { return it ? (it.name || it.code || it.firm || turAdi(it, L)) : '—'; }
// Adın yanında gösterilecek öteki kimlikler (kod, firma); adda zaten görünen yinelenmez
function itemIds(it) { var n = itemName(it); return it ? [it.code, it.firm].filter(function (x) { return x && x !== n; }) : []; }
function itemSpec(it, L) { L = L || LANG.tr; var f = L.f; return turAdi(it, L) + ' ' + (E.dokme(it) ? f.cm(it.l) + ' × Ø' + f.cm(it.w) : f.cm(it.l) + ' × ' + f.cm(it.w) + ' × ' + f.cm(it.h)) + ' ' + L.cmU; }
function unitOf(it, L) { L = L || LANG.tr; return it ? L.unit[it.kind + '_' + it.shape] || L.unit[it.kind] : L.unit.diger; }

