/* ---------- rapor dilleri ---------- */
// Ekran Türkçedir. Rapor (PDF, yazdırma, durak etiketi) Türkçe, İngilizce ya da Rusça çıkabilir; sayılar o dilin yazımıyla yazılır.
function numFmt(loc) {
  var f0 = new Intl.NumberFormat(loc, { maximumFractionDigits: 0 }), f1 = new Intl.NumberFormat(loc, { maximumFractionDigits: 1 }),
    fm = new Intl.NumberFormat(loc, { minimumFractionDigits: 1, maximumFractionDigits: 2 }), f2 = new Intl.NumberFormat(loc, { maximumFractionDigits: 2 }), f3 = new Intl.NumberFormat(loc, { maximumFractionDigits: 3 });
  return {
    n0: function (v) { return f0.format(Math.round(v || 0)); }, n1: function (v) { return f1.format(v || 0); }, n2: function (v) { return f2.format(v || 0); },
    cm: function (v) { return f1.format(Math.round((v || 0) * 10) / 10); }, mt: function (v) { return fm.format((v || 0) / 100); },
    m3: function (v) { var x = (v || 0) / 1e6, a = Math.abs(x); return (a < 1 ? f3 : a < 100 ? f2 : f1).format(x); }
  };
}
var LANG = {
  tr: (function () {
    var f = numFmt('tr-TR');
    return {
      code: 'tr', name: 'Türkçe', f: f, cmU: 'cm', mU: 'm', m3U: 'm³', kgU: 'kg',
      kind: { koli: 'Koli', palet: 'Palet', diger: 'Diğer', ozel: 'Özel yük' }, unit: { koli: 'koli', palet: 'palet', diger: 'adet', ozel: 'adet' }, unnamed: 'Adsız durak',
      diz: function (b) { return b.ny + ' yan yana × ' + b.nz + ' kat × ' + b.nx + ' sıra'; },
      dur: { len: 'Dik atış', cross: 'Yan atış', side: 'Yan yatık', sideTail: ', yan yatık', up: 'Dik' }, sq: ' sıkışık',
      posX: function (a, b) { return 'Kabinden ' + a + '–' + b + ' cm'; },
      kk: { wall: 'duvardan duvara', left: function (v) { return 'soldan ' + v + ' cm'; }, right: function (v) { return 'sağdan ' + v + ' cm'; }, mid: function (a, b) { return 'soldan ' + a + '–' + b + ' cm'; }, floor: 'zeminde', up: function (v) { return v + ' cm yukarıda'; } },
      dir: { left: 'sol', right: 'sağ', rear: 'arka', top: 'üst' },
      facts: { size: 'DORSE İÇ ÖLÇÜ', vol: 'HACİM', wt: 'AĞIRLIK', len: 'KULLANILAN BOY', noRoof: 'çatı yükseltme yok', roof: function (k) { return 'çatı ' + k + ' kademe yükseltilmiş'; },
        usable: function (s) { return 'kullanılabilir ' + s + ' m'; }, full: function (p, fr) { return '%' + p + ' dolu, ' + fr + ' m³ boş'; }, limit: function (v) { return 'limit ' + v + ' kg'; }, noLimit: 'limit girilmedi', rear: function (v) { return 'arkada ' + v + ' m boş'; } },
      sub: function (s, k, n) { return s + ' durak, ' + k + ' adım, ' + n + ' parça'; },
      trip: { sefer: 'SEFER NO', plaka: 'ÇEKİCİ', dplaka: 'DORSE', surucu: 'SÜRÜCÜ', karne: 'TIR KARNESİ', muhur: 'MÜHÜR' }, tripWord: 'Sefer',
      rules: { yan: 'yan yatırmayın', ters: 'baş aşağı çevirmeyin', ustYok: 'üstüne mal koymayın', ustYokKat: function (n) { return 'üstüne başka mal koymayın (kendi cinsi en çok ' + n + ' kat)'; },
        ustKg: function (v) { return 'bir parçanın üstüne en fazla ' + v + ' kg'; }, zemin: 'başka malın üstüne koymayın', round: 'yuvarlak mal: altına kama ya da takoz koyun', special: 'özel yük: ayrıca sabitleyin', adr: function (un, c) { return 'tehlikeli madde' + (un ? ' UN ' + un : '') + (c ? ', sınıf ' + c : ''); } },
      unpl: function (name, spec, n, u, v, stop) { return name + ' (' + spec + '): ' + n + ' ' + u + ', ' + v + ' m³, ' + stop; },
      lashDirs: { f: 'ileri', b: 'geri', s: 'yanlara' },
      lashRow: function (step, stop, n, dirs) { return 'Adım ' + step + ' (' + stop + '): ' + n + ' kayış — ' + dirs.join(', ') + ' kaymaya karşı'; },
      lashUp: function (step, stop, base) { return 'Adım ' + step + ' (' + stop + '): altındaki adım ' + base + ' ile birlikte bağlanır'; },
      lashNote: function (stf, mu) { return 'Tahmin: STF ' + stf + ' daN kayış, sürtünme ' + mu + ', kayış açısı 75°; ileriye 0,8 g, geriye ve yanlara 0,5 g (EN 12195-1, basitleştirilmiş). Bağlamanın yeterli olmasından yükü bağlayan sorumludur.'; },
      photoCap: function (step, t) { return (step ? 'Adım ' + step : 'Genel') + ', ' + t; },
      labelInfo: function (n, v, kg) { return n + ' parça, ' + v + ' m³' + (kg ? ', ' + kg + ' kg' : ''); },
      truckNames: {}, T: null,
      tags: { cab: 'KABİN', door: 'KAPI', rw: 'SAĞ DUVAR', lw: 'SOL DUVAR', l: 'SOL', r: 'SAĞ' },
      al: {
        // any: indirme sırası gözetilmese boş yere sığacak parça sayısı (0: gerçekten yer yok)
        unplaced: function (n, parts, vol, any) { return { t: f.n0(n) + ' parça dorseye sığmadı', d: parts.join(', ') + '. ' + (any ? (any < n ? f.n0(any) + ' parçası için dorsede boş yer var' : 'Dorsede boş yer var') + ', ama oraya konursa daha önce inecek malın önünü kapatır.' : 'Yaklaşık ' + f.m3(vol) + ' m³ yer eksik.') }; },
        door: function (n, names, w, h) { return { t: n + ' kalem arka kapıdan girmiyor', d: names.join(', ') + '. Kapı ' + w + ' × ' + h + ' cm. Bu mallar dizilmedi, sığmayanlara düştü; yandan yüklenebiliyorsa Dorse bölümünde "Yanlardan da yüklenip indirilebiliyor"u açın.' }; },
        bad: function (n, names) { return { t: n + ' kalemin ölçüsü ya da adedi eksik', d: 'Plana alınmadı: ' + names.join(', ') + '.' }; },
        pay0: function (tare, gross) { return { t: 'Yük limiti 0 kg çıkıyor', d: 'Boş araç ağırlığı (' + f.n0(tare) + ' kg), toplam ağırlık limitinden (' + f.n0(gross) + ' kg) fazla ya da eşit. Dorse bölümündeki ağırlıkları kontrol edin; şu an ağırlık denetlenmiyor.' }; },
        over: function (kg, max) { return { t: 'Yük limiti aşıldı', d: f.n0(kg) + ' kg yük var, limit ' + f.n0(max) + ' kg. ' + f.n0(kg - max) + ' kg fazla.' }; },
        axAx: function (v, max) { return { t: 'Dorse akslarına fazla yük biniyor', d: 'Aks grubunda tahminen ' + f.n0(v) + ' kg var, limit ' + f.n0(max) + ' kg. Ağır malları kabine doğru alın.' }; },
        axKp: function (v, max) { return { t: 'Çekiciye fazla yük biniyor', d: 'Çeki piminde tahminen ' + f.n0(v) + ' kg var, limit ' + f.n0(max) + ' kg. Ağır malları kapıya doğru alın.' }; },
        axAfterKp: function (o, stop, v, max) { return o + '. durak (' + stop + ') inince çekiciye ~' + f.n0(v) + ' kg (limit ' + f.n0(max) + ')'; },
        axAfterAx: function (o, stop, v, max) { return o + '. durak (' + stop + ') inince dorse akslarına ~' + f.n0(v) + ' kg (limit ' + f.n0(max) + ')'; },
        axAfter: function (rows) { return { t: 'Boşaltmadan sonra aks yükü aşılıyor', d: rows.join('; ') + '. Geç inecek ağır malı ön duvarın dibine yığmayın, dorse boyunca dağıtın; gerekirse ara boşaltmada kalan yükü yeniden düzenleyin.' }; },
        axBad: function (kp, ax, L) { return { t: 'Aks yükü hesaplanamadı', d: 'Çeki pimi (' + f.cm(kp) + ' cm) ve aks grubu (' + f.cm(ax) + ' cm) yerleri ' + f.mt(L) + ' m boyundaki dorseye uymuyor. Dorse bölümündeki "Aks hesabı ayarları"nı aracınıza göre düzeltin ya da aks tahminini kapatın.' }; },
        lateral: function (off) { return { t: 'Yük ' + (off < 0 ? 'sola' : 'sağa') + ' yatık', d: 'Ağırlık merkezi ortadan ' + f.cm(Math.abs(off)) + ' cm ' + (off < 0 ? 'solda' : 'sağda') + '. Ağır malları iki yana dengeli dağıtın.' }; },
        violRow: function (a, b) { return 'adım ' + a + ', sonra inecek adım ' + b + ' ile kapalı'; },
        viol: function (n, rows, side) { return { t: n + ' mala indirme sırasında ulaşılamıyor', d: rows.join('; ') + (side ? '. Arkadan da yandan da yolu kapalı ya da üstünde sonra inecek mal var.' : '. Önü ya da üstü sonra inecek malla kapalı.') }; },
        crushRow: function (s, kg, max) { return 'adım ' + s + ': parça başına yaklaşık ' + f.n0(kg) + ' kg biniyor, sınır ' + f.n0(max) + ' kg'; },
        crush: function (n, rows) { return { t: n + ' blokta ezilme riski', d: rows.join('; ') + '. Üstündeki malı azaltın ya da yerini değiştirin.' }; },
        unsup: function (n, steps) { return { t: n + ' bloğun altı tam dolu değil', d: 'Adım ' + steps.join(', ') + '. Devrilmemesi için altını doldurun ya da yerini değiştirin.' }; },
        tip: function (n, steps) { return { t: n + ' blokta devrilme riski', d: 'Adım ' + steps.join(', ') + ': dar ve yüksek dizi, boş tarafa devrilebilir. Sıkı istifleyin ya da ştanga veya kayışla devrilmeye karşı da bağlayın.' }; },
        gap0: function (g) { return { t: 'Yola çıkarken arkada ' + f.mt(g) + ' m boş kalıyor', d: 'Son sırayı ştanga ya da gırgırla sabitleyin, yoksa yük kapıya doğru kayar.' }; },
        gapRow: function (o, stop, g) { return o + '. durak (' + stop + ') sonrası ' + f.mt(g) + ' m'; },
        gaps: function (rows) { return { t: 'İndirmelerden sonra arkada boşluk kalır', d: rows.join('; ') + '. Her indirmeden sonra kalan yükü ştanga, gırgır ya da halatla bağlayın.' }; },
        lash: function (n, stf, mu) { return { t: 'Yük bağlama: yaklaşık ' + n + ' kayış', d: 'STF ' + stf + ' daN kayış ve ' + mu + ' sürtünmeyle tahmin. Adım başına sayı adım kartında ve raporda. Kayış sayısı yüksek bloklarda kaydırmaz paspas kullanın.' }; },
        lash0: function () { return { t: 'Yük bağlama: sürtünme ve dayanma yeterli görünüyor', d: 'Tahmine göre kaymaya karşı kayış gerekmiyor. Yine de kapı tarafındaki son sırayı bağlayın.' }; },
        adr: function (rows, multi, c1) { return { t: 'Yükte tehlikeli madde var (ADR)', d: rows.join('; ') + '. ADR belgelerini, turuncu plakayı ve araç donanımını kontrol edin.' + (multi ? ' Birden çok sınıf var: birlikte yükleme yasaklarına (ADR 7.5.2) bakın.' : '') + (c1 ? ' Sınıf 1 (patlayıcı) için birlikte yükleme kuralları özellikle sıkıdır.' : '') }; },
        miss: function (n) { return { t: n + ' kalemde ağırlık girilmemiş', d: 'Ağırlık ve aks hesabı bu kalemler sayılmadan yapıldı. Ağır malın hafifin üstüne konmaması kuralı da ağırlığı bilinmeyen kalemlere uygulanamadı.' }; },
        round: function (steps, more) { return { t: 'Yuvarlak mallar yuvarlanabilir', d: 'Adım ' + steps.join(', ') + (more ? ' ve sonrası' : '') + '. Altlarına kama ya da takoz koyun, sırayı ştanga ya da kayışla sabitleyin.' }; },
        special: function (name, step, steps) { return { t: 'Özel yükün yanındaki mallar sabitlenmeli', d: name + ' (adım ' + step + ') yanında duran mallar: adım ' + steps.join(', ') + '. Düşüp özel yüke zarar vermesin diye ştanga, gırgır ya da kayışla bağlayın.' }; },
        good: function (n, s) { return { t: 'Tüm yük sığdı', d: f.n0(n) + ' parça, ' + s + ' adımda yükleniyor.' }; }
      }
    };
  })(),
  en: (function () {
    var f = numFmt('en-GB'), pl = function (n, one, many) { return +n === 1 ? one : many; };   // 1 strap / 2 straps
    return {
      code: 'en', name: 'English', f: f, cmU: 'cm', mU: 'm', m3U: 'm³', kgU: 'kg',
      kind: { koli: 'Carton', palet: 'Pallet', diger: 'Other', ozel: 'Special load' }, unit: { koli: 'ctn', palet: 'plt', diger: 'pcs', ozel: 'pcs' }, unnamed: 'Unnamed stop',
      diz: function (b) { return b.ny + ' wide × ' + b.nz + ' high × ' + b.nx + ' long'; },
      dur: { len: 'Lengthwise', cross: 'Crosswise', side: 'On its side', sideTail: ', on its side', up: 'Upright' }, sq: ' compressed',
      posX: function (a, b) { return 'From front ' + a + '–' + b + ' cm'; },
      kk: { wall: 'wall to wall', left: function (v) { return 'left ' + v + ' cm'; }, right: function (v) { return 'right ' + v + ' cm'; }, mid: function (a, b) { return 'from left ' + a + '–' + b + ' cm'; }, floor: 'on the floor', up: function (v) { return v + ' cm above floor'; } },
      dir: { left: 'left', right: 'right', rear: 'rear', top: 'top' },
      facts: { size: 'INTERNAL SIZE', vol: 'VOLUME', wt: 'WEIGHT', len: 'LENGTH USED', noRoof: 'no roof lift', roof: function (k) { return 'roof raised ' + k + pl(k, ' step', ' steps'); },
        usable: function (s) { return 'usable ' + s + ' m'; }, full: function (p, fr) { return p + '% full, ' + fr + ' m³ free'; }, limit: function (v) { return 'limit ' + v + ' kg'; }, noLimit: 'no limit set', rear: function (v) { return v + ' m free at rear'; } },
      sub: function (s, k, n) { return 'Stops: ' + s + ', steps: ' + k + ', pieces: ' + n; },
      trip: { sefer: 'TRIP NO', plaka: 'TRACTOR', dplaka: 'TRAILER', surucu: 'DRIVER', karne: 'TIR CARNET', muhur: 'SEAL' }, tripWord: 'Trip',
      rules: { yan: 'do not lay on its side', ters: 'do not turn upside down', ustYok: 'nothing on top', ustYokKat: function (n) { return 'no other goods on top (own kind max ' + n + ' high)'; },
        ustKg: function (v) { return 'max ' + v + ' kg on top of one piece'; }, zemin: 'do not stack on other goods', round: 'round goods: wedge or chock them', special: 'special load: secure separately', adr: function (un, c) { return 'dangerous goods' + (un ? ' UN ' + un : '') + (c ? ', class ' + c : ''); } },
      unpl: function (name, spec, n, u, v, stop) { return name + ' (' + spec + '): ' + n + ' ' + u + ', ' + v + ' m³, ' + stop; },
      lashDirs: { f: 'forward', b: 'backward', s: 'sideways' },
      lashRow: function (step, stop, n, dirs) { return 'Step ' + step + ' (' + stop + '): ' + n + pl(n, ' strap', ' straps') + ' against sliding ' + dirs.join(', '); },
      lashUp: function (step, stop, base) { return 'Step ' + step + ' (' + stop + '): lashed together with step ' + base + ' underneath'; },
      lashNote: function (stf, mu) { return 'Estimate: STF ' + stf + ' daN straps, friction ' + mu + ', strap angle 75°; 0.8 g forward, 0.5 g backward and sideways (EN 12195-1, simplified). The person securing the load is responsible.'; },
      photoCap: function (step, t) { return (step ? 'Step ' + step : 'General') + ', ' + t; },
      labelInfo: function (n, v, kg) { return n + ' pcs, ' + v + ' m³' + (kg ? ', ' + kg + ' kg' : ''); },
      truckNames: { 'Standart dorse': 'Standard trailer', 'Tenteli dorse': 'Curtainsider trailer', 'Mega dorse': 'Mega trailer', 'Kapalı kasa dorse': 'Box trailer', 'Frigo dorse': 'Reefer trailer',
        '40\' HC konteyner': '40\' HC container', '40\' konteyner': '40\' container', '20\' konteyner': '20\' container', 'Kamyon, tenteli (7,20 m kasa)': 'Curtainsider truck (7.20 m body)' },
      T: {
        title: 'LOADING PLAN', stops: 'STOPS', stopsSub: 'In unloading order. Stop 1 is unloaded first, so it is loaded nearest the door.',
        stopCols: ['NO.', 'STOP', 'CODE', 'QTY', 'm³', 'KG', 'LDM', 'FROM FRONT (cm)'], total: 'Total', alerts: 'WARNINGS', steps: 'LOADING STEPS',
        stepsSub: 'In order from the front wall to the door. Sizes as loaded: lengthwise × across × height (cm). Tick the box when loaded.', stepsSide: ' Under the number: side it can be loaded from.',
        stepCols: ['STEP', 'STOP', 'GOODS', 'QTY', 'PATTERN & ORIENTATION', 'POSITION'], unplaced: 'DID NOT FIT', notes: 'SPECIAL INSTRUCTIONS', lash: 'LOAD SECURING (ESTIMATE)',
        photos: 'LOADING PHOTOS', sign: ['Prepared by', 'Loaded by', 'Driver'], foot: 'Weight and axle values are estimates and do not replace a weighbridge.', page: 'Page',
        cap: { cab: 'CAB', door: 'DOOR', top: 'TOP VIEW (bottom edge: left wall)', side: 'SIDE VIEW (from the left)' }
      },
      tags: { cab: 'CAB', door: 'DOOR', rw: 'RIGHT WALL', lw: 'LEFT WALL', l: 'LEFT', r: 'RIGHT' },
      al: {
        unplaced: function (n, parts, vol, any) { return { t: f.n0(n) + pl(n, ' piece does not fit', ' pieces do not fit'), d: parts.join(', ') + '. ' + (any ? 'There is free space' + (any < n ? ' for ' + f.n0(any) + ' of them' : '') + ', but cargo placed there would block goods that are unloaded earlier.' : 'About ' + f.m3(vol) + ' m³ of space is missing.') }; },
        door: function (n, names, w, h) { return { t: n + pl(n, ' item does not pass the rear door', ' items do not pass the rear door'), d: names.join(', ') + '. Door ' + w + ' × ' + h + ' cm. ' + pl(n, 'It was', 'These were') + ' not loaded; if side loading is possible, allow it in the trailer settings.' }; },
        bad: function (n, names) { return { t: n + pl(n, ' item', ' items') + ' without size or quantity', d: 'Not included: ' + names.join(', ') + '.' }; },
        pay0: function (tare, gross) { return { t: 'Payload limit is 0 kg', d: 'Empty vehicle weight (' + f.n0(tare) + ' kg) is equal to or above the gross weight limit (' + f.n0(gross) + ' kg). Weight is not being checked.' }; },
        over: function (kg, max) { return { t: 'Payload limit exceeded', d: f.n0(kg) + ' kg loaded, limit ' + f.n0(max) + ' kg, ' + f.n0(kg - max) + ' kg over.' }; },
        axAx: function (v, max) { return { t: 'Trailer axles overloaded', d: 'About ' + f.n0(v) + ' kg on the axle group, limit ' + f.n0(max) + ' kg. Move heavy goods towards the cab.' }; },
        axKp: function (v, max) { return { t: 'Kingpin (tractor) overloaded', d: 'About ' + f.n0(v) + ' kg on the kingpin, limit ' + f.n0(max) + ' kg. Move heavy goods towards the door.' }; },
        axAfterKp: function (o, stop, v, max) { return 'after stop ' + o + ' (' + stop + '): kingpin ~' + f.n0(v) + ' kg (limit ' + f.n0(max) + ')'; },
        axAfterAx: function (o, stop, v, max) { return 'after stop ' + o + ' (' + stop + '): trailer axles ~' + f.n0(v) + ' kg (limit ' + f.n0(max) + ')'; },
        axAfter: function (rows) { return { t: 'Axle overload after a drop-off', d: rows.join('; ') + '. Do not pile heavy goods for later stops at the front wall; spread them along the length or rearrange the load at the drop-off.' }; },
        axBad: function (kp, ax, L) { return { t: 'Axle loads not calculated', d: 'Kingpin (' + f.cm(kp) + ' cm) and axle group (' + f.cm(ax) + ' cm) positions do not fit a ' + f.mt(L) + ' m trailer. Correct the axle settings or turn the estimate off.' }; },
        lateral: function (off) { return { t: 'Load leans to the ' + (off < 0 ? 'left' : 'right'), d: 'Centre of gravity is ' + f.cm(Math.abs(off)) + ' cm ' + (off < 0 ? 'left' : 'right') + ' of the centre line. Spread heavy goods evenly across the width.' }; },
        violRow: function (a, b) { return 'step ' + a + ' blocked by step ' + b + ' (unloaded later)'; },
        viol: function (n, rows, side) { return { t: n + pl(n, ' item', ' items') + ' cannot be reached when unloading', d: rows.join('; ') + (side ? '. Blocked from the rear and both sides, or goods for a later stop are on top.' : '. The way to the door or the top is blocked by goods for a later stop.') }; },
        crushRow: function (s, kg, max) { return 'step ' + s + ': about ' + f.n0(kg) + ' kg on each piece, limit ' + f.n0(max) + ' kg'; },
        crush: function (n, rows) { return { t: 'Crush risk in ' + n + pl(n, ' block', ' blocks'), d: rows.join('; ') + '. Reduce the load on top or move it.' }; },
        unsup: function (n, steps) { return { t: n + pl(n, ' block', ' blocks') + ' not fully supported', d: pl(steps.length, 'Step ', 'Steps ') + steps.join(', ') + '. Fill the gap underneath or move ' + pl(steps.length, 'it so it cannot', 'them so they cannot') + ' tip.' }; },
        tip: function (n, steps) { return { t: 'Tipping risk in ' + n + pl(n, ' block', ' blocks'), d: pl(steps.length, 'Step ', 'Steps ') + steps.join(', ') + pl(steps.length, ': narrow and tall stack that can tip towards the open side. Stow it tightly or secure it', ': narrow and tall stacks that can tip towards the open side. Stow them tightly or secure them') + ' against tipping with a load bar or straps.' }; },
        gap0: function (g) { return { t: f.mt(g) + ' m free at the rear on departure', d: 'Secure the last row with a load bar or straps, otherwise the load will slide towards the door.' }; },
        gapRow: function (o, stop, g) { return 'after stop ' + o + ' (' + stop + '): ' + f.mt(g) + ' m'; },
        gaps: function (rows) { return { t: 'Space at the rear after drop-offs', d: rows.join('; ') + '. After each drop-off, secure the remaining load with load bars, straps or ropes.' }; },
        lash: function (n, stf, mu) { return { t: 'Load securing: about ' + n + pl(n, ' strap', ' straps'), d: 'Estimate for STF ' + stf + ' daN straps and friction ' + mu + '. Straps per step are listed below. Where many straps are needed, use anti-slip mats.' }; },
        lash0: function () { return { t: 'Load securing: friction and blocking look sufficient', d: 'No straps against sliding are needed by the estimate. Still secure the last row at the door.' }; },
        adr: function (rows, multi, c1) { return { t: 'Dangerous goods on board (ADR)', d: rows.join('; ') + '. Check ADR documents, orange plates and vehicle equipment.' + (multi ? ' Several classes: check the mixed loading prohibitions (ADR 7.5.2).' : '') + (c1 ? ' Class 1 has especially strict mixed loading rules.' : '') }; },
        miss: function (n) { return { t: 'No weight entered for ' + n + pl(n, ' item', ' items'), d: 'Weight and axle estimates exclude ' + pl(n, 'it', 'them') + '. The heavy-on-light rule could not be applied to ' + pl(n, 'it', 'them') + '.' }; },
        round: function (steps, more) { return { t: 'Round goods can roll', d: pl(steps.length, 'Step ', 'Steps ') + steps.join(', ') + (more ? ' and later' : '') + '. Put wedges or chocks under them and secure the row with load bars or straps.' }; },
        special: function (name, step, steps) { return { t: 'Secure the goods next to the special load', d: name + ' (step ' + step + ') stands next to ' + pl(steps.length, 'step ', 'steps ') + steps.join(', ') + '. Fix these goods with load bars or straps so that they cannot fall onto it.' }; },
        good: function (n, s) { return { t: 'All goods fit', d: f.n0(n) + pl(n, ' piece', ' pieces') + ', loaded in ' + s + pl(s, ' step.', ' steps.') }; }
      }
    };
  })(),
  ru: (function () {
    // Rusça sayıya göre üç biçim: 1 ремень, 2 ремня, 5 ремней (11–14 hep üçüncü biçim)
    var f = numFmt('ru-RU'), pl = function (n, a, b, c) { n = Math.abs(Math.round(+n || 0)) % 100; var d = n % 10; return n > 10 && n < 20 ? c : d === 1 ? a : d > 1 && d < 5 ? b : c; };
    return {
      code: 'ru', name: 'Русский', f: f, cmU: 'см', mU: 'м', m3U: 'м³', kgU: 'кг',
      fd: '"Arial Narrow","Roboto Condensed","sans-serif-condensed","Segoe UI",Arial,sans-serif', fb: 'system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif',
      kind: { koli: 'Коробка', palet: 'Паллета', diger: 'Прочее', ozel: 'Спецгруз' }, unit: { koli: 'кор.', palet: 'палл.', diger: 'шт.', ozel: 'шт.' }, unnamed: 'Без названия',
      diz: function (b) { return b.ny + ' в ширину × ' + b.nz + ' в высоту × ' + b.nx + ' в длину'; },
      dur: { len: 'Вдоль', cross: 'Поперёк', side: 'На боку', sideTail: ', на боку', up: 'Вертикально' }, sq: ' с поджатием',
      posX: function (a, b) { return 'От кабины ' + a + '–' + b + ' см'; },
      kk: { wall: 'от стенки до стенки', left: function (v) { return 'слева ' + v + ' см'; }, right: function (v) { return 'справа ' + v + ' см'; }, mid: function (a, b) { return 'слева ' + a + '–' + b + ' см'; }, floor: 'на полу', up: function (v) { return 'на высоте ' + v + ' см'; } },
      dir: { left: 'слева', right: 'справа', rear: 'сзади', top: 'сверху' },
      facts: { size: 'ВНУТР. РАЗМЕРЫ', vol: 'ОБЪЁМ', wt: 'ВЕС', len: 'ЗАНЯТАЯ ДЛИНА', noRoof: 'без подъёма крыши', roof: function (k) { return 'крыша поднята, ступеней: ' + k; },
        usable: function (s) { return 'полезно ' + s + ' м'; }, full: function (p, fr) { return 'заполнено ' + p + '%, свободно ' + fr + ' м³'; }, limit: function (v) { return 'лимит ' + v + ' кг'; }, noLimit: 'лимит не задан', rear: function (v) { return 'свободно сзади ' + v + ' м'; } },
      sub: function (s, k, n) { return 'Точек: ' + s + ', шагов: ' + k + ', мест: ' + n; },
      trip: { sefer: 'РЕЙС', plaka: 'ТЯГАЧ', dplaka: 'ПОЛУПРИЦЕП', surucu: 'ВОДИТЕЛЬ', karne: 'КНИЖКА МДП', muhur: 'ПЛОМБА' }, tripWord: 'Рейс',
      rules: { yan: 'не класть на бок', ters: 'не переворачивать', ustYok: 'ничего не ставить сверху', ustYokKat: function (n) { return 'другой груз сверху не ставить (своего не более ' + n + ' ' + pl(n, 'яруса', 'ярусов', 'ярусов') + ')'; },
        ustKg: function (v) { return 'не более ' + v + ' кг сверху на одно место'; }, zemin: 'не ставить на другой груз', round: 'круглый груз: подложить клинья', special: 'спецгруз: крепить отдельно', adr: function (un, c) { return 'опасный груз' + (un ? ' UN ' + un : '') + (c ? ', класс ' + c : ''); } },
      unpl: function (name, spec, n, u, v, stop) { return name + ' (' + spec + '): ' + n + ' ' + u + ', ' + v + ' м³, ' + stop; },
      lashDirs: { f: 'вперёд', b: 'назад', s: 'вбок' },
      lashRow: function (step, stop, n, dirs) { return 'Шаг ' + step + ' (' + stop + '): ' + n + ' ' + pl(n, 'ремень', 'ремня', 'ремней') + ' — от смещения ' + dirs.join(', '); },
      lashUp: function (step, stop, base) { return 'Шаг ' + step + ' (' + stop + '): крепится вместе с шагом ' + base + ' под ним'; },
      lashNote: function (stf, mu) { return 'Оценка: ремни STF ' + stf + ' даН, коэффициент трения ' + mu + ', угол ремня 75°; вперёд 0,8 g, назад и вбок 0,5 g (EN 12195-1, упрощённо). Ответственность за крепление несёт тот, кто крепит груз.'; },
      photoCap: function (step, t) { return (step ? 'Шаг ' + step : 'Общее') + ', ' + t; },
      labelInfo: function (n, v, kg) { return 'мест: ' + n + ', ' + v + ' м³' + (kg ? ', ' + kg + ' кг' : ''); },
      truckNames: { 'Standart dorse': 'Стандартный полуприцеп', 'Tenteli dorse': 'Тентованный полуприцеп', 'Mega dorse': 'Мега-полуприцеп', 'Kapalı kasa dorse': 'Полуприцеп-фургон', 'Frigo dorse': 'Рефрижератор',
        '40\' HC konteyner': 'Контейнер 40\' HC', '40\' konteyner': 'Контейнер 40\'', '20\' konteyner': 'Контейнер 20\'', 'Kamyon, tenteli (7,20 m kasa)': 'Грузовик тентованный (кузов 7,20 м)' },
      T: {
        title: 'ПЛАН ЗАГРУЗКИ', stops: 'ТОЧКИ ВЫГРУЗКИ', stopsSub: 'В порядке выгрузки. Точка 1 выгружается первой, поэтому грузится ближе всего к дверям.',
        stopCols: ['№', 'ТОЧКА', 'КОД', 'МЕСТ', 'м³', 'КГ', 'LDM', 'ОТ КАБИНЫ (см)'], total: 'Итого', alerts: 'ПРЕДУПРЕЖДЕНИЯ', steps: 'ПОРЯДОК ЗАГРУЗКИ',
        stepsSub: 'По порядку от передней стенки к дверям. Размеры в положении загрузки: вдоль × поперёк × высота (см). Отметьте клетку после загрузки.', stepsSide: ' Под номером: сторона, с которой можно грузить.',
        stepCols: ['ШАГ', 'ТОЧКА', 'ГРУЗ', 'МЕСТ', 'УКЛАДКА И ПОЛОЖЕНИЕ', 'МЕСТО'], unplaced: 'НЕ ПОМЕСТИЛОСЬ', notes: 'ОСОБЫЕ УКАЗАНИЯ', lash: 'КРЕПЛЕНИЕ ГРУЗА (ОЦЕНКА)',
        photos: 'ФОТО ЗАГРУЗКИ', sign: ['Составил', 'Загрузил', 'Водитель'], foot: 'Вес и нагрузки на оси — оценка, не заменяет взвешивание.', page: 'Стр.',
        cap: { cab: 'КАБИНА', door: 'ДВЕРИ', top: 'ВИД СВЕРХУ (нижний край: левая стенка)', side: 'ВИД СБОКУ (слева)' }
      },
      tags: { cab: 'КАБИНА', door: 'ДВЕРИ', rw: 'ПРАВАЯ СТЕНКА', lw: 'ЛЕВАЯ СТЕНКА', l: 'ЛЕВО', r: 'ПРАВО' },
      al: {
        unplaced: function (n, parts, vol, any) { var s = parts.join(', '); return { t: 'Не поместилось мест: ' + f.n0(n), d: s + (/\.$/.test(s) ? ' ' : '. ') + (any ? 'Свободное место есть' + (any < n ? ' (для ' + f.n0(any) + ')' : '') + ', но груз там закроет то, что выгружается раньше.' : 'Не хватает примерно ' + f.m3(vol) + ' м³.') }; },   // "палл." ile biten listede çift nokta olmasın
        door: function (n, names, w, h) { return { t: 'Не проходит в задние двери, позиций: ' + n, d: names.join(', ') + '. Двери ' + w + ' × ' + h + ' см. Эти места не загружены; если возможна боковая загрузка, разрешите её в настройках.' }; },
        bad: function (n, names) { return { t: 'Не заданы размеры или количество, позиций: ' + n, d: 'Не включено в план: ' + names.join(', ') + '.' }; },
        pay0: function (tare, gross) { return { t: 'Допустимая загрузка 0 кг', d: 'Масса пустого автомобиля (' + f.n0(tare) + ' кг) не меньше разрешённой полной массы (' + f.n0(gross) + ' кг). Вес сейчас не контролируется.' }; },
        over: function (kg, max) { return { t: 'Превышена допустимая загрузка', d: 'Груз ' + f.n0(kg) + ' кг, лимит ' + f.n0(max) + ' кг, превышение ' + f.n0(kg - max) + ' кг.' }; },
        axAx: function (v, max) { return { t: 'Перегруз осей полуприцепа', d: 'На группу осей примерно ' + f.n0(v) + ' кг, лимит ' + f.n0(max) + ' кг. Сместите тяжёлый груз к кабине.' }; },
        axKp: function (v, max) { return { t: 'Перегруз шкворня (тягача)', d: 'На шкворень примерно ' + f.n0(v) + ' кг, лимит ' + f.n0(max) + ' кг. Сместите тяжёлый груз к дверям.' }; },
        axAfterKp: function (o, stop, v, max) { return 'после точки ' + o + ' (' + stop + '): шкворень ~' + f.n0(v) + ' кг (лимит ' + f.n0(max) + ')'; },
        axAfterAx: function (o, stop, v, max) { return 'после точки ' + o + ' (' + stop + '): оси ~' + f.n0(v) + ' кг (лимит ' + f.n0(max) + ')'; },
        axAfter: function (rows) { return { t: 'Перегруз осей после частичной выгрузки', d: rows.join('; ') + '. Не складывайте тяжёлый груз поздних точек у передней стенки; распределите его по длине или перераспределите груз при выгрузке.' }; },
        axBad: function (kp, ax, L) { return { t: 'Нагрузка на оси не рассчитана', d: 'Положение шкворня (' + f.cm(kp) + ' см) и группы осей (' + f.cm(ax) + ' см) не подходит к полуприцепу длиной ' + f.mt(L) + ' м. Исправьте настройки осей или отключите расчёт.' }; },
        lateral: function (off) { return { t: 'Груз смещён ' + (off < 0 ? 'влево' : 'вправо'), d: 'Центр тяжести смещён от середины на ' + f.cm(Math.abs(off)) + ' см ' + (off < 0 ? 'влево' : 'вправо') + '. Распределите тяжёлый груз равномерно по ширине.' }; },
        violRow: function (a, b) { return 'шаг ' + a + ' закрыт шагом ' + b + ' (выгружается позже)'; },
        viol: function (n, rows, side) { return { t: 'Нет доступа при выгрузке, позиций: ' + n, d: rows.join('; ') + (side ? '. Закрыт и сзади, и с боков, или сверху стоит груз поздней точки.' : '. Путь к дверям или верх занят грузом поздней точки.') }; },
        crushRow: function (s, kg, max) { return 'шаг ' + s + ': на одно место около ' + f.n0(kg) + ' кг, допустимо ' + f.n0(max) + ' кг'; },
        crush: function (n, rows) { return { t: 'Риск раздавливания, блоков: ' + n, d: rows.join('; ') + '. Уменьшите груз сверху или переставьте.' }; },
        unsup: function (n, steps) { var one = steps.length === 1; return { t: 'Неполная опора, блоков: ' + n, d: (one ? 'Шаг ' : 'Шаги ') + steps.join(', ') + '. Заполните пустоту снизу или переставьте, чтобы ' + (one ? 'не опрокинулся.' : 'не опрокинулись.') }; },
        tip: function (n, steps) { var one = steps.length === 1; return { t: 'Риск опрокидывания, блоков: ' + n, d: (one ? 'Шаг ' : 'Шаги ') + steps.join(', ') + (one ? ': узкий и высокий штабель может опрокинуться' : ': узкие и высокие штабели могут опрокинуться') + ' в свободную сторону. Уложите плотно или закрепите от опрокидывания штангой или ремнями.' }; },
        gap0: function (g) { return { t: 'При отправлении сзади свободно ' + f.mt(g) + ' м', d: 'Закрепите последний ряд распорной штангой или ремнями, иначе груз сместится к дверям.' }; },
        gapRow: function (o, stop, g) { return 'после точки ' + o + ' (' + stop + '): ' + f.mt(g) + ' м'; },
        gaps: function (rows) { return { t: 'После выгрузок сзади остаётся место', d: rows.join('; ') + '. После каждой выгрузки закрепляйте оставшийся груз штангой, ремнями или верёвкой.' }; },
        lash: function (n, stf, mu) { return { t: 'Крепление груза: примерно ' + n + ' ' + pl(n, 'ремень', 'ремня', 'ремней'), d: 'Оценка для ремней STF ' + stf + ' даН и трения ' + mu + '. Число ремней по шагам — ниже. Где ремней много, используйте антискользящие коврики.' }; },
        lash0: function () { return { t: 'Крепление: трения и упоров достаточно', d: 'По оценке ремни от смещения не нужны. Последний ряд у дверей всё равно закрепите.' }; },
        adr: function (rows, multi, c1) { return { t: 'В грузе есть опасные грузы (ДОПОГ)', d: rows.join('; ') + '. Проверьте документы ДОПОГ, оранжевые таблички и оснащение ТС.' + (multi ? ' Несколько классов: проверьте запреты совместной погрузки (ДОПОГ 7.5.2).' : '') + (c1 ? ' Для класса 1 правила совместной погрузки особенно строгие.' : '') }; },
        miss: function (n) { return { t: 'Не указан вес, позиций: ' + n, d: 'Расчёт веса и осей выполнен без них. Правило «тяжёлое не ставить на лёгкое» к ним не применено.' }; },
        round: function (steps, more) { return { t: 'Круглый груз может покатиться', d: 'Шаг ' + steps.join(', ') + (more ? ' и далее' : '') + '. Подложите клинья или колодки и закрепите ряд штангой или ремнями.' }; },
        special: function (name, step, steps) { return { t: 'Закрепите груз рядом с особым грузом', d: name + ' (шаг ' + step + '), рядом шаг ' + steps.join(', ') + '. Закрепите этот груз штангой или ремнями, чтобы он не упал на особый груз.' }; },
        good: function (n, s) { return { t: 'Весь груз поместился', d: 'Мест: ' + f.n0(n) + ', шагов загрузки: ' + s + '.' }; }
      }
    };
  })()
};
LANG.tr.T = null;   // Türkçe rapor yazıları Report modülündeki varsayılanlardır

