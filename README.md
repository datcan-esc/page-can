# page-can

`page-can`, Chromium tabanlı tarayıcıların yeni sekme sayfasını favoriler, yer imleri, pomodoro, odak istatistikleri ve yapılacaklarla değiştiren hafif bir Manifest V3 uzantısıdır.

## Özellikler

- İsteğe bağlı isim, favicon ve kullanıcı tanımlı klavye kısayolu içeren favori site kartları
- Atanabilir kısayolla açılan, ekran ortasında blurlu 3×3 çekmece gösteren ve içindeki siteleri otomatik `1–9` tuşlarına bağlayan uygulama klasörleri
- Kullanıcının seçtiği tuş basılıyken favori, klasör, pomodoro, medya ve yapılacak kısayollarını ortak ipucu yüzeyleriyle gösterme
- Atanabilir bir kısayolla yapılacaklar girişine doğrudan odaklanma
- Son beş yer imini sabit satır ritminde gösteren liste ve aranabilir tam yer imi görünümü
- Ayarlanabilir geri sayım ve sınırsız sayaç modlarına sahip odak zamanlayıcısı
- Tarayıcı kapansa veya yeni sekme kapanmış olsa da geri sayımı sürdüren alarm/bildirim sistemi
- Sınırsız sayaç için kapanma, uyku, ekran kilidi ve ayarlanabilir hareketsizlik koruması
- Uzun sayaç oturumlarında ayarlanabilir “Hâlâ odakta mısın?” kontrolü ve otomatik duraklatma
- Otomatik duraklatılan oturumun bitiş saatini düzeltme, devam ettirme veya kaydetmeden silme
- Haftanın en yüksek gününe göre saat çizgileri üreten, gerçek geçen süreyi kaydeden haftalık ve aylık odak istatistikleri
- Aylık görünümden hatalı günlük odak toplamını düzenleme veya silme
- Kalıcı ve renk kodlu çoklu etiketler, klavye kontrollü etiket önerileri ve filtrelerle birlikte yapılacaklar/tamamlananlar görünümleri
- Uzantı içinde saklanan, izin istemeyen not defteri: ilk satır başlık olur, renkli klasörler, sabitleme, arama, silmede geri alma, açık sekmeler arasında anlık eşitleme ve isteğe bağlı `.md` olarak klasöre dışa aktarma
- Pomodoro üst barda küçük bir sayaç çipi olarak durur; tıklayınca tam sayaç paneli açılır
- Açık, koyu ve sistem teması
- Vurgu, yüksek kontrastlı secondary metin, kart ve isteğe bağlı border rengi
- Kart opaklığı ve blur ayarı
- Yerel fotoğraf seçme, WebP optimizasyonu, otomatik vurgu rengi, karartma, blur ve konum ayarları
- Masaüstü odaklı ve klavye erişilebilir arayüz
- YouTube ve YouTube Music için kapak, takip edilebilir süre, temel oynatma denetimleri ve atanabilir kısayol

## Teknoloji

- WXT
- Svelte 5
- TypeScript
- Manifest V3
- Sade CSS
- `chrome.storage.sync` ve `chrome.storage.local`
- Wallpaper için IndexedDB
- Not dışa aktarma için File System Access API (yalnızca kullanıcı istediğinde)
- Arka plan timer takibi için `chrome.alarms`

Harici font, state kütüphanesi, grafik kütüphanesi veya uzaktan çalışan kod kullanılmaz.

## Arayüz mimarisi

Arayüz iki katmana ayrılır:

- `components/ui`: davranış ve görsel sözleşmesi ortak olan temel bileşenler
- `components/<feature>`: favoriler, yer imleri, odak, istatistikler ve yapılacaklar gibi alan bileşenleri
- `styles`: yalnızca tema değişkenleri, reset ve sayfa yerleşimi

Temel bileşen kuralları:

- `Button`: yalnızca `default`, `ghost` ve `outlined` varyantlarını kullanır.
- `IconButton`: yalnızca `ghost` ve `outlined` varyantlarını kullanır. Kart içi aksiyonlar `ghost`, bağımsız aksiyonlar `outlined` olur.
- `Card`: padding, başlık, sağ üst aksiyon ve footer ritmini tek noktadan yönetir; favoriler ve saat alanı da aynı yüzey sistemini kullanır.
- `Dialog`: başlık ile subtitle'ı dikey ayraçla aynı satırda, kapatma ve varsa `Vazgeç / Kaydet` eylemlerini ortak düzende gösterir.
- `Input`: metin, URL, sayı, arama ve çok satırlı girişlerin ikon, placeholder, focus ve trailing aksiyon davranışını yönetir.
- Yapılacak ekleme ve inline düzenleme aynı `TodoTextField` bileşenini kullanır: alan içerikle birlikte en fazla dört satıra kadar büyür, görev metni 500 karakterle sınırlıdır, baştaki `#etiket` ifadeleri kalıcı etiketlere dönüştürülür, `Enter` ekler/kaydeder, `Shift+Enter` yeni satır açar, düzenlemede odak kaybı kaydeder ve `Escape` değişikliği iptal eder. Liste tek satırlı bir özet ve renkli etiket badge'leri gösterir; tıklanan görev satır sonları korunarak tam metne açılır.
- `ShortcutField`: kısayol kaydetme, gösterme, açıklama ve `Kaldır` eylemini standartlaştırır.
- `ShortcutHint`: seçilen gösterme tuşu basılıyken farklı kartlardaki kısayolları aynı kompakt `<kbd>` yüzeyiyle gösterir.
- `List` ve `ListItem`: yer imi ve yapılacak satırlarının hizasını, sağ aksiyon alanını ve ortak inset divider sözleşmesini paylaşır.
- `SegmentedToggle`: az sayıda birbirini dışlayan görünüm veya mod seçeneği için kullanılır.
- `ChoicePicker`: açıklama gerektiren birbirini dışlayan seçenekleri, ikonlu ve kolay taranabilen seçim kartları olarak sunar.

Favorilerde site, uygulama klasörü ve ekleme hücresi aynı `AppTile` bileşeninin varyantlarıdır. İsim görünürlüğü, ikon yüzeyi ve üç nokta yönetim menüsü hem ana favori kartında hem de klasör çekmecesinde bu bileşen üzerinden yönetilir. Ana favoriler ve klasör uygulamaları sürükle-bırakla veya yönetim menüsündeki taşıma eylemleriyle yeniden sıralanabilir.

Her temel bileşen kendi klasöründeki CSS dosyasından, her alan bileşeni ise kendi feature CSS dosyasından sorumludur. `entrypoints/newtab/style.css` sadece global stil katmanlarını içe aktarır; component seçicileri burada tutulmaz.

## Geliştirme

Gereksinim: Node.js 22 veya üzeri.

```bash
npm install
npm run dev
```

Ardından Chromium tabanlı tarayıcıda:

1. `chrome://extensions` adresini açın. Edge için `edge://extensions` kullanın.
2. **Geliştirici modu** seçeneğini etkinleştirin.
3. **Paketlenmemiş öğe yükle / Load unpacked** düğmesine basın.
4. Projedeki `.output/chrome-mv3-dev` klasörünü seçin.

WXT açıkken yapılan değişiklikler development paketine aktarılır. Manifest veya izin değişikliklerinden sonra uzantılar ekranındaki yenile düğmesini kullanın. Uzantı ilk kez yüklendiyse ya da yeniden yüklendiyse, önceden açık YouTube / YouTube Music sekmelerini de bir kez yenileyin; Chromium bildirime dayalı içerik betiklerini mevcut sayfaya geriye dönük olarak eklemez.

`wxt.config.ts` içindeki manifest `key` alanı, proje klasörü taşınsa da paketlenmemiş uzantının kimliğini sabit tutar. Bu RSA 2048 açık anahtarını değiştirmeyin. Eşleşen özel anahtar repo kökündeki `extension-key.pem` dosyasında yerel olarak saklanır ve `.gitignore` ile Git dışında tutulur; geliştirme ve build için özel anahtar gerekmez. Daha önce anahtarsız yüklenen uzantı farklı bir kimlik kullanabilir; yeni anahtarlı sürüme geçmeden önce eski sürümdeki verilerinizi yedekleyin.

## Production build

```bash
npm test
npm run check
npm run build
```

Yüklenecek production klasörü:

```text
.output/chrome-mv3
```

Edge hedefi için:

```bash
npm run build:edge
```

Dağıtılabilir ZIP üretmek için:

```bash
npm run zip
```

## Veri saklama

| Veri | Saklama alanı |
| --- | --- |
| Tema, pomodoro ve medya kısayolu | `chrome.storage.sync` |
| Favoriler, aktif/tamamlanan görevler, kalıcı todo etiketleri, timer ve istatistikler | `chrome.storage.local` |
| Optimize edilmiş wallpaper | IndexedDB |
| Notlar ve not klasörleri | `chrome.storage.local` (`notesStore`) |
| Tarayıcı yer imleri | Yalnızca `chrome.bookmarks` üzerinden okunur |

Wallpaper cihazdan dışarı gönderilmez. Seçilen fotoğraf en fazla 3840×2160 sınırına küçültülür, WebP olarak sıkıştırılır ve yerel IndexedDB içinde saklanır.

Notlar `chrome.storage.local` içinde tutulur; bu yüzden tarayıcı her açılışta klasör izni istemez ve dosya adı çakışması olmaz. Notun kimliği `id`'dir, başlık ilk dolu satırdan türetilir. Düzenlemeler 400 ms sonra kaydedilir, sekme gizlenirken veya kapanırken bekleyen kayıt hemen yazılır; diğer açık yeni sekmeler değişikliği `storage.onChanged` ile anında görür. “Klasöre dışa aktar” seçilen klasörün içine tarihli yeni bir alt klasör açar ve her notu `.md` dosyası olarak yazar; mevcut dosyaların üzerine yazmaz.

Ayarlar → **Yedekleme** bölümünden `page-can-yedek-YYYY-MM-DD.json` dosyası indirilebilir ve geri yüklenebilir. Yedek, `chrome.storage.sync` ve `chrome.storage.local` içindeki tüm anahtarları (notlar dahil) ve varsa IndexedDB duvar kâğıdını base64 veri URL'si olarak içerir. Geri yükleme dosyayı doğrular, onay ister, önce yedekteki verileri yazar, sonra yedekte olmayan anahtarları siler (yazma başarısız olursa mevcut veri silinmez), ardından sayfayı yeniler. Tarayıcı yer imleri yedeğe dahil değildir.

Yeni sekme açılışında yalnızca son beş yer imi, aktif görevler ve haftalık istatistik görünümü hazırlanır. Tüm yer imleri, tamamlanan görevler ve aylık istatistikler ilgili detay ekranı açıldığında yüklenir. Eski tek-listeli todo verisi ilk açılışta aktif ve tamamlanan listelere otomatik taşınır.

## Klavye kısayolları

### Komut paleti

`Cmd/Ctrl + K` (veya bir yazı alanı odakta değilken `/`) komut paletini açar. Paletten tüm eylemler (yeni görev/not, odak sayacı, istatistikler, ayarlar…), favoriler ve klasör uygulamaları, notlar, aktif görevler ve tüm yer imleri aranabilir. Arama Türkçe karakterlere ve büyük/küçük harfe duyarsızdır; en iyi eşleşmenin grubu üstte gösterilir. Eşleşme yoksa yazılan metin `Enter` ile doğrudan görev olarak eklenir (`#etiket` desteklenir) veya “Not olarak kaydet” ile nota dönüşür. `↑/↓` (veya `Ctrl + N/P`) seçer, `Escape` önce aramayı temizler sonra paleti kapatır.

`?` tuşu (veya üst bardaki klavye simgesi) tüm kısayolları, kullanıcının kendi atadığı favori kısayolları dahil, tek bir rehberde gösterir.

`N` tuşu ana sayfadaki hızlı not alanına odaklanır (bir favori `N` kısayolunu kullanıyorsa favori önceliklidir).

Favori, odak zamanlayıcısı ve medya kısayolları yeni sekme sayfası açık ve odaktayken çalışır. Yazı alanları, kontroller veya tarayıcının adres çubuğu odaktayken devreye girmez. Dinamik sayıda favoriye izin vermek için Chromium'un manifestte önceden tanımlanan global `commands` sistemi kullanılmaz.

Tek harf, Space, F1–F12 veya Alt, Ctrl, Shift ve Meta içeren bir kombinasyon kullanılabilir. Aynı kısayol favori, odak zamanlayıcısı ve medya denetimi arasında tekrar kullanılamaz.

Todo etiket filtreleri, bir metin alanı odakta değilken macOS'te `Option (⌥) + Sol/Sağ ok`, diğer sistemlerde `Alt + Sol/Sağ ok` ile değiştirilebilir. Filtre şeridi klavye odağındayken doğrudan `Sol/Sağ ok`, `Home` ve `End` tuşları da kullanılabilir.

Not penceresi VS Code benzeri bir gezgin kullanır: klasörler açılıp kapanır, notlar altlarında girintili görünür, notlar sürükle-bırakla klasörlere taşınır (boş alana bırakmak klasörden çıkarır). Klasör ve notlarda sağ tık / `⋯` menüsü yeni not, yeniden adlandırma (`F2`), renk, sabitleme, taşıma ve silme sunar. `Ctrl/Cmd + N` seçili notun klasöründe yeni not, `Ctrl/Cmd + Shift + N` yeni klasör, `Ctrl/Cmd + F` arama, `Ctrl/Cmd + Shift + P` sabitleme, `Ctrl/Cmd + Z` (yazı alanı dışında) son silmeyi geri alır. Gezginde `↑/↓` gezer ve notu açar, `→/←` klasörü açar/kapatır, `Enter` editöre geçer, `Backspace/Delete` notu siler. Editörde başlık ayrı bir alandır: `Enter` gövdeye geçer, gövdenin başında `↑`/`Backspace` başlığa döner, `Escape` gezgine döner. Üst çubuktaki durum etiketi yazarken turuncu “Kaydediliyor…”, kayıt bitince yeşil “Kaydedildi” gösterir. Ana sayfadaki not kartında bir nota tıklamak onu kartın içinde açar ve yerinde düzenletir (`Escape` kapatır, `Ctrl/Cmd + Enter` pencerede açar); hızlı not alanında `Enter` kaydeder. Boş bırakılan notlar ayrılırken otomatik silinir.

Yapılacak girişine odaklanma kısayolu yeni kurulumlarda `t` tuşudur; mevcut atanmış veya kaldırılmış kısayollar korunur. Kartta ve detay penceresinde boş görev girişinde `Aşağı ok` ilk satıra geçer. Bir görev satırı odaktayken:

| Tuş | İşlem |
| --- | --- |
| `j` / `Aşağı ok`, `k` / `Yukarı ok` | Sonraki / önceki görev |
| `Home` / `End` | İlk / son görev |
| `x` / `Space` | Tamamla veya yapılacaklara geri taşı |
| `e` / `Enter` | Satır içinde düzenle; `Enter` kaydeder, `Escape` iptal eder ve odağı aynı satıra döndürür |
| `#` | Metnin başında yeni etiket yazılacak konumda düzenlemeyi aç |
| `Backspace` / `Delete` | Sil; odağı sonraki, son satırdaysa önceki göreve taşı |
| `Escape` | Görev girişine dön |

Silinen son görev, kartın veya detay penceresinin içindeki `Görev silindi · Geri al` bildirimiyle 6 saniye boyunca geri getirilebilir. Aynı alanda bir yazı alanı dışında odak varken `Cmd/Ctrl+Z` de geri alır. Liste boşalırsa odak görev girişine döner. Yazı alanlarında yerel metin geri alma davranışı korunur. Satır kısayolları yazarken, IME kompozisyonu sırasında veya değiştirici tuşlarla çalışmaz (`Cmd/Ctrl+Z` hariç). Kısayol ipucu modu açıkken listenin altında `j/k gez · x tamamla · e düzenle · ⌫ sil` gösterilir.

Not defterinde `Ctrl/Cmd + N` yeni not oluşturur, `Ctrl/Cmd + S` bekleyen değişikliği hemen kaydeder. Not seçimi değiştiğinde ve pencere kapatıldığında da bekleyen kayıt güvenli biçimde tamamlanır.

## İzinler

- `storage`: ayarları ve uygulama verisini saklamak için
- `bookmarks`: yer imlerini listelemek için
- `alarms`: kapalı yeni sekmede pomodoro bitişini takip etmek için
- `notifications`: seans bitiş bildirimleri için
- `idle`: yalnızca cihazın aktif, hareketsiz veya kilitli durumunu görüp açık unutulan sayacı duraklatmak için
- `favicon`: favori ve yer imi ikonlarını yerel tarayıcı favicon servisiyle göstermek için
- `scripting`: YouTube medya içerik bağlantısı kaybolduğunda yalnızca izinli YouTube sekmesine yeniden bağlanmak için
- `unlimitedStorage`: notların ve görevlerin 10 MB yerel depolama sınırına takılmaması için

Not dışa aktarma için manifest izni istenmez; klasör yazma yetkisi yalnızca kullanıcı dışa aktarmayı başlattığında sistem klasör seçicisiyle verilir.

Medya denetimi içerik betiği yalnızca `www.youtube.com` ve `music.youtube.com` sayfalarında çalışır. Uzantı diğer web sitelerine erişim istemez.
