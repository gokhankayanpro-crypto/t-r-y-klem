var MODAL = { light: false, last: null, kind: '' }, CONFIRM = null, CONFIRM_NO = null, CONFIRM_ALT = null, IT = null, IMP = null, REP = null;
var UNDO = null;   // son silinen malın geri alınabilmesi için silmeden önceki durum; araya başka bir değişiklik girince (saveDraft) boşalır
function openModal(html, opts) {
  var m = $('modal');
  if (m.hidden) MODAL.last = document.activeElement;
  MODAL.light = !!(opts && opts.light); MODAL.kind = (opts && opts.kind) || '';
  m.innerHTML = html; m.hidden = false;
  m.classList.toggle('peek', MODAL.kind === 'gor' || MODAL.kind === 'stop');   // bu pencerelerde yapılan değişiklik arkadaki 3B'de görünsün
  CONFIRM = null; CONFIRM_NO = null; CONFIRM_ALT = null;
  document.body.style.overflow = 'hidden';
  var f = m.querySelector('.dlg-h .ib');
  if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
}
function closeModal() {
  var m = $('modal');
  // Rapor penceresinde yazılıp henüz kaydedilmeyen bilgi (alandan çıkmadan kapatıldıysa) kaybolmasın
  if (REP && REP.changed) { firmSave(); saveDraft(); }
  if (MODAL.kind === 'foto') fotoUrlsFree();
  m.hidden = true; m.innerHTML = ''; document.body.style.overflow = ''; MODAL.kind = '';
  if (REP) clearTimeout(REP.t);
  IT = null; IMP = null; REP = null; CONFIRM = null; CONFIRM_NO = null; CONFIRM_ALT = null; BOOK = null;
  printDone();
  if (MODAL.last && MODAL.last.focus) try { MODAL.last.focus({ preventScroll: true }); } catch (e) {}
}
function dlg(title, body, foot, wide) {
  return '<div class="dlg' + (wide ? ' wide' : '') + '" role="dialog" aria-modal="true" aria-labelledby="dlgT"><div class="dlg-h"><h2 class="h-sec" id="dlgT">' + esc(title) + '</h2>' +
    '<button class="ib" data-act="closeModal" aria-label="Kapat">' + ic('x') + '</button></div><div class="dlg-b" id="dlgB">' + body + '</div>' + (foot ? '<div class="dlg-f">' + foot + '</div>' : '') + '</div>';
}
// onNo: vazgeçince ne açılacağı (ör. silme sorusundan önceki pencere)
function confirmBox(title, text, okT, fn, danger, onNo) {
  openModal(dlg(title, '<p class="ask">' + esc(text) + '</p>', '<button class="btn" data-act="closeModal">Vazgeç</button><button class="btn ' + (danger ? 'danger' : 'primary') + '" data-act="confirmOk">' + esc(okT) + '</button>'), { light: true });
  CONFIRM = fn; CONFIRM_NO = onNo || null;
}
// İki yolu olan soru: asıl düğme (ok) ve öbür yol (alt). Vazgeçmek için pencere kapatılır.
function choiceBox(title, text, altT, alt, okT, ok, danger) {
  openModal(dlg(title, '<p class="ask">' + esc(text) + '</p>', '<button class="btn' + (danger ? ' danger' : '') + '" data-act="confirmAlt">' + esc(altT) + '</button><button class="btn primary" data-act="confirmOk">' + esc(okT) + '</button>'), { light: true });
  CONFIRM = ok; CONFIRM_ALT = alt;
}
function askText(title, label, value, okT, fn, multi) {
  var field = multi ? '<textarea class="in" id="askIn" rows="6" autocomplete="off" spellcheck="false">' + esc(value) + '</textarea>' : '<input class="in" id="askIn" value="' + esc(value) + '" autocomplete="off" maxlength="80">';
  openModal(dlg(title, '<div class="fld"><label for="askIn">' + esc(label) + '</label>' + field + '</div>', '<button class="btn" data-act="closeModal">Vazgeç</button><button class="btn primary" data-act="confirmOk">' + esc(okT) + '</button>'), { light: true });
  CONFIRM = fn;
  var el = $('askIn');
  if (el && !multi) try { el.focus(); el.select(); } catch (e) {}
}

/* ---------- yarım kalan pencere ---------- */
// Sayfa kendiliğinden yenilenebilir: yeni sürüm gelir ya da telefon arka plandaki sekmeyi kapatır.
// Mal penceresinde yazılanlar ve Excel'den yapıştırılan liste o zaman kaybolmaz, pencere aynı hâliyle geri açılır.
function halfState() {
  if ($('modal').hidden) return null;
  if (IT && IT.touched) return { it: { d: IT.d, isNew: IT.isNew, ns: IT.ns, more: !!IT.more, hint: IT.hint || '' } };
  if (IMP && IMP.rows) return { imp: IMP };
  var t = $('impText');
  return t && t.value.trim() ? { txt: t.value.slice(0, 300000) } : null;
}
function halfOpen(h) {
  if (!h || typeof h !== 'object' || !$('modal').hidden) return;
  if (h.imp && Array.isArray(h.imp.rows) && h.imp.rows.length) { IMP = h.imp; openModal(importDlg()); return; }
  if (h.txt) { IMP = null; openModal(importDlg()); $('impText').value = String(h.txt); return; }
  var o = h.it, st = ST.model.stops, d;
  if (!o || !o.d || (!o.isNew && !itemOf(o.d.id))) return;   // düzenlenen mal bu arada silinmiş
  d = clone(o.d);
  if (d.stop !== '__new' && !stopOf(d.stop)) d.stop = st.length ? st[st.length - 1].id : '__new';
  IT = { d: d, isNew: !!o.isNew, ns: { name: str(o.ns && o.ns.name, 40), code: str(o.ns && o.ns.code, 20) }, more: !!o.more, hint: str(o.hint, 300), sug: 'firm', touched: true };
  openModal(itemDlg()); itemCalc(); itemKeys();
}
function halfSave() {
  try { var h = halfState(), k = 'tir.v2.yarim'; if (h) window.sessionStorage.setItem(k, JSON.stringify(h)); else window.sessionStorage.removeItem(k); } catch (e) {}
}
function halfRestore() {
  var h = null, hot = window.claude && window.claude.hot;
  try { h = JSON.parse(window.sessionStorage.getItem('tir.v2.yarim')); window.sessionStorage.removeItem('tir.v2.yarim'); } catch (e) {}
  halfOpen(h);
  // Claude'da yayınlanan sayfa yeni sürüme geçerken yazılanları kendisi taşır
  try {
    if (hot && hot.snapshot) hot.snapshot(function () { return { yarim: halfState() }; });
    if (hot && hot.ready) hot.ready(function (d) { halfOpen(d && d.yarim); }); else if (hot && hot.data) halfOpen(hot.data.yarim);
  } catch (e2) {}
}
