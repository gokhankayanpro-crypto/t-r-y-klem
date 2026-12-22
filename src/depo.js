/* Kayıt katmanı. Her şey önce bu cihaza yazılır; hesap deposu (db) varsa oraya da gönderilir.
   Bağlantı yokken yapılan kayıtlar bekler, bağlantı gelince gönderilir. */
var Store = (function () {
  'use strict';
  var PRE = 'tir.v2.', COLS = ['plans', 'templates', 'trucks'], mem = {};
  var S = { data: {}, del: {}, db: null, canWrite: true, loaded: {}, slow: false, fns: [], busy: {}, again: {}, state: 'local', err: null };

  function get(k, d) {
    try { var v = window.localStorage.getItem(PRE + k); if (v) return JSON.parse(v); } catch (e) {}
    return mem[k] !== undefined ? mem[k] : d;
  }
  function set(k, v) {
    mem[k] = v;
    try { window.localStorage.setItem(PRE + k, JSON.stringify(v)); return true; } catch (e) { return false; }
  }
  function emit() { S.fns.forEach(function (f) { try { f(); } catch (e) {} }); }
  function persist(col) { var a = set('c.' + col, S.data[col]); set('d.' + col, S.del[col]); return a; }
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
      S.db.collection(col).doc(id).delete().then(function () { S.busy[key] = 0; delete S.del[col][id]; persist(col); },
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
    persist(col); emit();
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
      COLS.forEach(function (c) { S.data[c] = get('c.' + c, {}) || {}; S.del[c] = get('d.' + c, {}) || {}; });
      connect();
    },
    onChange: function (f) { S.fns.push(f); },
    list: function (col) {
      return Object.keys(S.data[col] || {}).map(function (id) { return S.data[col][id]; })
        .sort(function (a, b) { return (b.updated || 0) - (a.updated || 0); });
    },
    get: function (col, id) { return (S.data[col] && S.data[col][id]) || null; },
    put: function (col, rec) {
      rec = JSON.parse(JSON.stringify(rec)); rec._p = 1; delete rec._x;
      S.data[col][rec.id] = rec; delete S.del[col][rec.id];
      var ok = persist(col);
      push(col, rec.id); emit();
      return ok;
    },
    // Birden çok kaydı tek seferde yazar (yedekten geri yükleme): cihaza bir kez yazılır, ekran bir kez tazelenir.
    putMany: function (col, recs) {
      var ids = [];
      recs.forEach(function (rec) {
        rec = JSON.parse(JSON.stringify(rec)); rec._p = 1; delete rec._x;
        S.data[col][rec.id] = rec; delete S.del[col][rec.id]; ids.push(rec.id);
      });
      var ok = persist(col);
      ids.forEach(function (id) { push(col, id); });
      emit();
      return ok;
    },
    // Kaydın yalnızca kullanıcı verisi (yedek dosyasına yazılacak hâli): iç işaretler (_p, _x) çıkarılır
    plain: function (col) {
      return Object.keys(S.data[col] || {}).map(function (id) { var o = clean(S.data[col][id]); o.id = id; return o; });
    },
    del: function (col, id) {
      delete S.data[col][id]; S.del[col][id] = 1;
      persist(col); drop(col, id); emit();
    },
    delMany: function (col, ids) {
      ids.forEach(function (id) { delete S.data[col][id]; S.del[col][id] = 1; });
      persist(col); ids.forEach(function (id) { drop(col, id); }); emit();
    },
    status: function () {
      var pend = 0;
      COLS.forEach(function (c) { Object.keys(S.data[c]).forEach(function (id) { if (S.data[c][id]._p) pend++; }); });
      return { state: S.state, canWrite: S.canWrite, loaded: allLoaded(), slow: S.slow, pending: pend, err: S.err };
    },
    // Tarayıcı bu sayfa için bellek yazdırıyor mu? (bazı "dosyayı paylaş → aç" yollarında yazdırmaz)
    canKeep: function () { try { var k = PRE + 'probe'; window.localStorage.setItem(k, '1'); window.localStorage.removeItem(k); return true; } catch (e) { return false; } },
    draft: function () { return get('draft', null); },
    setDraft: function (d) { return set('draft', d); },
    pref: function (k, v) { if (v === undefined) return get('p.' + k, null); return set('p.' + k, v); }
  };
})();

