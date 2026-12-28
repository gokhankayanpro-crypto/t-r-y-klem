/* Kayıt katmanı. Her şey önce bu cihaza yazılır; hesap deposu (db) varsa oraya da gönderilir.
   Bağlantı yokken yapılan kayıtlar bekler, bağlantı gelince gönderilir.
   Program aynı anda iki pencerede açık olabilir (telefondaki uygulama ile tarayıcı sekmesi). Bir koleksiyon bellekte tek parça durur:
   değişiklik yazılmadan önce öbür pencerenin yazdıkları alınır (fresh), yoksa onun kaydettiği plan silinirdi. */
var Store = (function () {
  'use strict';
  var PRE = 'tir.v2.', COLS = ['plans', 'templates', 'trucks'], mem = {};
  // raw: bellekten son okunan ya da oraya son yazılan yazı · wait: yer dolu olduğu için belleğe yazılamamış kayıtlar
  var S = { data: {}, del: {}, raw: {}, wait: {}, db: null, canWrite: true, loaded: {}, slow: false, fns: [], busy: {}, again: {}, state: 'local', err: null };

  function get(k, d) {
    try { var v = window.localStorage.getItem(PRE + k); if (v) return JSON.parse(v); } catch (e) {}
    return mem[k] !== undefined ? mem[k] : d;
  }
  function set(k, v) {
    mem[k] = v;
    try { window.localStorage.setItem(PRE + k, JSON.stringify(v)); return true; } catch (e) { return false; }
  }
  // dis: değişiklik bu pencereden gelmedi (öbür pencere ya da hesap)
  function emit(dis) { S.fns.forEach(function (f) { try { f(!!dis); } catch (e) {} }); }
  function text(k) { try { return window.localStorage.getItem(PRE + k); } catch (e) { return null; } }
  function note(col) { S.raw[col] = [text('c.' + col), text('d.' + col)]; }
  function persist(col) {
    var a = set('c.' + col, S.data[col]);
    set('d.' + col, S.del[col]);
    if (a) S.wait[col] = {};
    note(col);
    return a;
  }
  // Öbür pencerenin yazdıklarını alır; bu pencerede belleğe yazılamamış kayıtlar korunur. Dönen: bir şey değişti mi
  function fresh(col) {
    var c = text('c.' + col), d = text('d.' + col), r = S.raw[col] || [], n, x;
    if (!c || (c === r[0] && d === r[1])) return false;
    try { n = JSON.parse(c); x = JSON.parse(d || '{}'); } catch (e) { return false; }
    if (!n || typeof n !== 'object') return false;
    if (!x || typeof x !== 'object') x = {};
    Object.keys(S.wait[col]).forEach(function (id) {
      if (S.data[col][id]) { n[id] = S.data[col][id]; delete x[id]; } else { delete n[id]; x[id] = 1; }
    });
    S.data[col] = n; S.del[col] = x; S.raw[col] = [c, d];
    return true;
  }
  // Yer açıldıysa bekleyen kayıtlar da yazılır
  function rest() { COLS.forEach(function (c) { if (Object.keys(S.wait[c]).length) { fresh(c); persist(c); } }); }
  function freshAll() { var n = 0; COLS.forEach(function (c) { if (fresh(c)) n++; }); return n > 0; }
  // Yer darlığında tarayıcı bu sitenin kayıtlarını kendiliğinden silmesin (Chrome sormadan karar verir)
  function keep() {
    if (S.kept) return;
    S.kept = true;
    try { navigator.storage.persist().then(null, function () {}); } catch (e) {}
  }
  function putRec(col, rec) {
    rec = JSON.parse(JSON.stringify(rec)); rec._p = 1; delete rec._x;
    S.data[col][rec.id] = rec; delete S.del[col][rec.id]; S.wait[col][rec.id] = 1;
  }
  function delRec(col, id) { delete S.data[col][id]; S.del[col][id] = 1; S.wait[col][id] = 1; }
  function clean(rec) {
    var o = {};
    for (var k in rec) if (k !== '_p' && k !== '_x' && k !== 'id') o[k] = rec[k];
    return o;
  }
  function allLoaded() { return COLS.every(function (k) { return S.loaded[k]; }); }

  function fail(e, col, id) {
    var c = (e && e.code) || 'unavailable';
    S.err = c;
    if (c === 'invalid_argument' && col && S.data[col][id]) S.data[col][id]._x = 1;
    if (c === 'revoked' || c === 'not_granted' || c === 'capability_disabled' || c === 'capability_removed') S.canWrite = false;
    emit();
  }
  function push(col, id) {
    var key = col + '/' + id, rec = S.data[col][id];
    if (!rec || !S.db || !S.canWrite) return;
    if (S.busy[key]) { S.again[key] = 1; return; }
    S.busy[key] = 1;
    var sent = JSON.stringify(clean(rec));
    var done = function () {
      S.busy[key] = 0;
      if (S.again[key]) { S.again[key] = 0; if (S.data[col][id] && S.data[col][id]._p) push(col, id); }
    };
    try {
      S.db.collection(col).doc(id).set(JSON.parse(sent)).then(function () {
        fresh(col);
        var cur = S.data[col][id];
        if (cur && JSON.stringify(clean(cur)) === sent) { delete cur._p; persist(col); }
        S.err = null; emit(); done();
      }, function (e) { S.again[key] = 0; S.busy[key] = 0; fail(e, col, id); });
    } catch (e) { S.busy[key] = 0; fail(e, col, id); }
  }
  function drop(col, id) {
    var key = col + '/' + id;
    if (!S.db || !S.canWrite || S.busy[key]) return;
    S.busy[key] = 1;
    try {
      S.db.collection(col).doc(id).delete().then(function () { S.busy[key] = 0; fresh(col); delete S.del[col][id]; persist(col); },
        function (e) { S.busy[key] = 0; fail(e); });
    } catch (e) { S.busy[key] = 0; fail(e); }
  }
  function flush(col) {
    if (!S.db || !S.canWrite) return;
    Object.keys(S.data[col]).forEach(function (id) { var r = S.data[col][id]; if (r._p && !r._x) push(col, id); });
    Object.keys(S.del[col]).forEach(function (id) { drop(col, id); });
  }
  function snap(col, sn) {
    var def = !(sn.metadata && sn.metadata.fromCache), seen = {};
    fresh(col);
    sn.docs.forEach(function (d) {
      seen[d.id] = 1;
      if (S.del[col][d.id]) return;
      var loc = S.data[col][d.id];
      if (loc && loc._p) return;
      var r = d.data();
      if (!r) return;
      r = JSON.parse(JSON.stringify(r)); r.id = d.id;
      S.data[col][d.id] = r;
    });
    if (def) {
      Object.keys(S.data[col]).forEach(function (id) { if (!seen[id] && !S.data[col][id]._p) delete S.data[col][id]; });
      S.loaded[col] = true;
      if (allLoaded()) S.slow = false;
      setTimeout(function () { flush(col); }, 0);
    }
    persist(col); emit(true);
  }
  function connect() {
    var c = window.claude;
    if (!c || typeof c.use !== 'function') return;
    Promise.all([c.use('db'), c.use('user')]).then(function (r) {
      var db = r[0], user = r[1];
      if (!db) return;
      S.db = db; S.state = 'cloud';
      var timer = setTimeout(function () { if (!allLoaded()) { S.slow = true; emit(); } }, 10000);
      COLS.forEach(function (col) {
        try {
          db.collection(col).onSnapshot(function (sn) { snap(col, sn); if (allLoaded()) clearTimeout(timer); },
            function (e) { S.err = (e && e.code) || 'unavailable'; S.slow = true; clearTimeout(timer); emit(); });
        } catch (e) { S.slow = true; }
      });
      if (user && typeof user.can === 'function') user.can('data.write').then(function (v) { if (v === false) { S.canWrite = false; emit(); } });
      emit();
    }, function () {});
  }

  return {
    init: function () {
      COLS.forEach(function (c) { S.data[c] = get('c.' + c, {}) || {}; S.del[c] = get('d.' + c, {}) || {}; S.wait[c] = {}; note(c); });
      // Öbür pencerede yapılan değişiklik burada da görünsün; arkada bekleyen pencereye haber gelmeyebilir, öne gelince de bakılır
      window.addEventListener('storage', function (e) {
        if (e.key && !/^tir\.v2\.[cdp]\./.test(e.key)) return;
        if (freshAll() || !e.key || e.key.indexOf(PRE + 'p.') === 0) emit(true);
      });
      function look() { if (!document.hidden) { freshAll(); emit(true); } }
      document.addEventListener('visibilitychange', look);
      window.addEventListener('pageshow', function (e) { if (e.persisted) look(); });
      connect();
    },
    onChange: function (f) { S.fns.push(f); },
    list: function (col) {
      return Object.keys(S.data[col] || {}).map(function (id) { return S.data[col][id]; })
        .sort(function (a, b) { return (b.updated || 0) - (a.updated || 0); });
    },
    get: function (col, id) { return (S.data[col] && S.data[col][id]) || null; },
    put: function (col, rec) {
      fresh(col); putRec(col, rec);
      var ok = persist(col);
      push(col, rec.id); emit(); keep();
      return ok;
    },
    // Birden çok kaydı tek seferde yazar (yedekten geri yükleme): cihaza bir kez yazılır, ekran bir kez tazelenir.
    putMany: function (col, recs) {
      fresh(col);
      recs.forEach(function (rec) { putRec(col, rec); });
      var ok = persist(col);
      recs.forEach(function (rec) { push(col, rec.id); });
      emit(); keep();
      return ok;
    },
    // Kaydın yalnızca kullanıcı verisi (yedek dosyasına yazılacak hâli): iç işaretler (_p, _x) çıkarılır
    plain: function (col) {
      return Object.keys(S.data[col] || {}).map(function (id) { var o = clean(S.data[col][id]); o.id = id; return o; });
    },
    del: function (col, id) {
      fresh(col); delRec(col, id);
      persist(col); drop(col, id); emit();
    },
    delMany: function (col, ids) {
      fresh(col); ids.forEach(function (id) { delRec(col, id); });
      persist(col); ids.forEach(function (id) { drop(col, id); }); emit();
    },
    status: function () {
      var pend = 0;
      COLS.forEach(function (c) { Object.keys(S.data[c]).forEach(function (id) { if (S.data[c][id]._p) pend++; }); });
      return { state: S.state, canWrite: S.canWrite, loaded: allLoaded(), slow: S.slow, pending: pend, err: S.err };
    },
    // Tarayıcı bu sayfa için bellek yazdırıyor mu? (bazı "dosyayı paylaş → aç" yollarında yazdırmaz)
    canKeep: function () { try { var k = PRE + 'probe'; window.localStorage.setItem(k, '1'); window.localStorage.removeItem(k); return true; } catch (e) { return false; } },
    // Yazılamadıysa neden: bellek açık ama yer mi kalmadı? (tarayıcı belleği hiç açmıyorsa false)
    full: function () { try { return window.localStorage.length > 0; } catch (e) { return false; } },
    // Açık plan (taslak) ortak bellekte tektir: son yazan pencerenin planı durur. Her sekme kendi planını ayrıca saklar;
    // öbür pencere başka bir plan açmışsa yenilenen sekme yine kendi planıyla açılır (örnek yük ve boş plan sayılmaz).
    draft: function () {
      var a = get('draft', null), b = null;
      try { b = JSON.parse(window.sessionStorage.getItem(PRE + 'draft')).model; b = b.sample || !b.items.length ? null : b; } catch (e) { b = null; }
      return b && (!a || !a.model || a.model.id !== b.id) ? JSON.parse(window.sessionStorage.getItem(PRE + 'draft')) : a;
    },
    setDraft: function (d) {
      try { window.sessionStorage.setItem(PRE + 'draft', JSON.stringify(d)); }
      catch (e) { try { window.sessionStorage.removeItem(PRE + 'draft'); } catch (e2) {} }
      var ok = set('draft', d);
      if (ok) rest();
      return ok;
    },
    pref: function (k, v) { if (v === undefined) return get('p.' + k, null); return set('p.' + k, v); }
  };
})();

