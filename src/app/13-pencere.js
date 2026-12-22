var MODAL = { light: false, last: null, kind: '' }, CONFIRM = null, CONFIRM_NO = null, IT = null, IMP = null, REP = null;
var UNDO = null;   // son silinen malın geri alınabilmesi için silmeden önceki durum; araya başka bir değişiklik girince (saveDraft) boşalır
function openModal(html, opts) {
  var m = $('modal');
  if (m.hidden) MODAL.last = document.activeElement;
  MODAL.light = !!(opts && opts.light); MODAL.kind = (opts && opts.kind) || '';
  m.innerHTML = html; m.hidden = false;
  m.classList.toggle('peek', MODAL.kind === 'gor' || MODAL.kind === 'stop');   // bu pencerelerde yapılan değişiklik arkadaki 3B'de görünsün
  CONFIRM = null; CONFIRM_NO = null;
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
  IT = null; IMP = null; REP = null; CONFIRM = null; CONFIRM_NO = null; BOOK = null;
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
function askText(title, label, value, okT, fn, multi) {
  var field = multi ? '<textarea class="in" id="askIn" rows="6" autocomplete="off" spellcheck="false">' + esc(value) + '</textarea>' : '<input class="in" id="askIn" value="' + esc(value) + '" autocomplete="off" maxlength="80">';
  openModal(dlg(title, '<div class="fld"><label for="askIn">' + esc(label) + '</label>' + field + '</div>', '<button class="btn" data-act="closeModal">Vazgeç</button><button class="btn primary" data-act="confirmOk">' + esc(okT) + '</button>'), { light: true });
  CONFIRM = fn;
  var el = $('askIn');
  if (el && !multi) try { el.focus(); el.select(); } catch (e) {}
}

