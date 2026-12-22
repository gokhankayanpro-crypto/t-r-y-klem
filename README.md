# Tır Yükleme Planı

Tır ve konteyner yükünü planlayan, telefonda ve bilgisayarda çalışan tek sayfalık uygulama. Malların kodunu, adını, firmasını, ölçüsünü ve adedini girersiniz; program indirme sırasına göre dorseye dizer ve 3 boyutlu gösterir.

## Neler yapar

- **Listede ne varsa 3 boyutluda o var.** Eklenen, silinen, adedi değişen mal anında çizime işlenir. Sığmayan mal kaybolmaz, tırın arkasında kırmızı yazıyla durur ve neden sığmadığı söylenir. Rulo ve top gibi yuvarlak mallar yuvarlak çizilir.
- **Mal adları istenince görünür.** Üstteki "İsimler" düğmesi malların üstündeki etiketleri açıp kapatır. Etikette ad, kod, firma ve adet yazabilir; hangilerinin yazacağını siz seçersiniz.
- **Renkler** durağa, firmaya ya da mala göre verilir. Listedeki renkle çizimdeki renk aynıdır.
- **Adım adım yükleme.** Hangi mal hangi sırayla, nereye, kaç yan yana ve kaç kat dizilecek; yüklenen adım işaretlenir, fotoğrafı eklenir.
- **Yükleme başladıktan sonra liste değişirse** yüklenen mallar yerinde kalır, yeni mal kalan boşluğa dizilir.
- **Denetimler.** Yük limiti, çeki pimi ve aks yükü, sağ-sol denge, ezilme, devrilme, indirme sırası, kapıdan geçme, arkada kalan boşluk, tahmini kayış sayısı.
- **Barkod, Excel, PDF.** Koddan malın ölçüleri kendiliğinden gelir. Excel listesi okunur, Excel ve PDF çıkar. Rapor Türkçe, İngilizce ve Rusçadır.

Kayıtlar cihazda, tarayıcının belleğinde durur; tarayıcı verisi silinirse kaybolur. Ara ara Planlar penceresinden yedek dosyası alın. Uygulama Claude içinde açılırsa ve izin varsa kayıtlar hesaptaki kopyayla da eşitlenir.

## Açmak

`index.html` dosyasını tarayıcıda açın. Excel ve barkod için `lib` ve `zxing` klasörleri aynı yerde durmalıdır.

## Geliştirmek

Sayfa `src` klasöründeki parçalardan kurulur; `index.html` elle değiştirilmez.

```
node derle.mjs              # src → index.html
node test/motor.cjs 1 60    # yerleştirme hesabı: rastgele yükler, bağımsız denetleyici
node test/ekran.mjs         # gerçek tarayıcıda senaryolar (Playwright ve Chromium ister)
node test/rastgele.mjs      # gelişigüzel basışlar, her adımda liste ile 3 boyutlu karşılaştırılır
```

| Dosya | İçindeki |
| --- | --- |
| `src/motor.js` | Yerleştirme hesabı ve denetimler. Ekrandan bağımsızdır. |
| `src/sahne3d.js` | 3 boyutlu görünüm ve üstündeki etiketler |
| `src/cizim2d.js`, `src/rapor.js` | Üstten ve yandan çizim, A4 rapor, PDF |
| `src/depo.js` | Kayıtların saklanması |
| `src/app/` | Ekranlar. Dosyalar ad sırasıyla birleşir. |
| `test/denetle.cjs` | Planı baştan sayan ve ölçen bağımsız denetleyici |
| `test/ornek/` | Uygulamanın önceki sürümlerinden alınmış örnek kayıtlar (mallar ve firmalar uydurmadır) |

Kullanılan hazır parçalar ve lisansları: [LISANSLAR.md](LISANSLAR.md)
