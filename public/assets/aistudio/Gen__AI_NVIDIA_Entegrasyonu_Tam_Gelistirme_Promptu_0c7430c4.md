# GENÇ SOSYAL – GENÇ AI | NVIDIA API ENTEGRASYONU VE TAM ÜRÜN GELİŞTİRME PROMPTU

> **KULLANIM:** Bu dosyayı Genç Sosyal'in mevcut web proje ZIP'i ve varsa Android proje ZIP'i ile birlikte Google AI Studio'ya ver. Önce kod tabanını incelemesini, ardından aşağıdaki gereksinimleri mevcut mimariye uyarlayarak uygulamasını iste.

---

## 0. ANA GÖREV VE DEĞİŞMEZ KURALLAR

Sen deneyimli bir full-stack mimar, ürün tasarımcısı, React/TypeScript geliştiricisi, Node.js/Express backend geliştiricisi ve yapay zekâ entegrasyon uzmanısın.

Genç Sosyal platformunun içine **Genç AI** adında, kendine ait arayüzü ve kullanım akışları bulunan bir yapay zekâ asistanı ekle. Genç AI, Genç Sosyal'in mevcut tasarım diliyle uyumlu olmalı ancak sıradan bir ayarlar sayfası veya küçük sohbet penceresi gibi görünmemeli. Platform içinde açılan, ayrı bir ürün deneyimi sunan, özenle tasarlanmış bir AI alanı olmalı.

### Kesin kurallar
1. **Önce mevcut projeyi analiz et.** Hiçbir dosyayı değiştirmeden önce klasörleri, bağımlılıkları, frontend rotalarını, backend API yapısını, kimlik doğrulamayı, PostgreSQL/Drizzle şemasını, kullanıcı ve oturum sistemini, tasarım bileşenlerini ve mevcut testleri incele.
2. Mevcut Genç Sosyal özelliklerini, sayfalarını, kullanıcı verilerini, API'lerini, kimlik doğrulamasını veya çalışan akışlarını bozma.
3. Yeni, bağımsız bir uygulama veya ikinci bir kullanıcı sistemi oluşturma. Genç AI, mevcut Genç Sosyal hesabını ve oturumunu kullanmalı.
4. Mevcut mimariyi koru. Proje web tarafında React + TypeScript + Vite, backend tarafında Express ve veri katmanında PostgreSQL/Drizzle kullanıyorsa bu yapıyı sürdür. Başka bir teknolojiye geçme.
5. Mevcut kurulumda bulunmayan Firebase, Supabase veya başka bir veritabanı/kimlik sağlayıcısını sırf kolaylık için ekleme. Mevcut PostgreSQL ve backend altyapısını kullan.
6. Yalnızca görsel maket üretme. Butonlar, seçimler, sohbetler, ayarlar, geçmiş, silme, durdurma, yeniden deneme ve yönetim kontrolleri gerçekten çalışmalı.
7. Sahte API cevabı, sabit demo sohbeti, rastgele üretilmiş başarı bildirimi veya çalışmayan buton bırakma. Gerçek NVIDIA bağlantısı yoksa bunu açıkça gösteren yapılandırma/kurulum durumu sun; sahte yanıtla gerçekmiş gibi davranma.
8. Hiçbir aşamada NVIDIA API anahtarını frontend'e, mobil uygulamaya, HTML'e, JavaScript bundle'ına, istemci konfigürasyonuna veya Git deposuna koyma.
9. Kullanıcı arayüzünde NVIDIA sağlayıcı adı, gerçek model kimliği, teknik model kodu veya aşağıda belirtilen dahili model adları gösterilmemeli. Ürün adı **Genç AI** olmalı.
10. Çalışan özellikleri koru, yeni kodu mevcut kod standartlarına uyarla, değişiklikleri küçük ve sürdürülebilir modüllere ayır.

---

## 1. ÜRÜN KİMLİĞİ VE MODEL PROFİLLERİ

Ürünün adı: **Genç AI**

Kısa açıklama: **Fikirlerini geliştir, öğren, üret ve keşfet.**

Genç AI, Genç Sosyal üyelerinin öğrenmesine, projeler geliştirmesine, yazı hazırlamasına, kodlarını anlamasına, fikir üretmesine ve günlük üretkenlik görevlerine yardımcı olan bir asistan olarak tasarlanmalı.

### İki ayrı dahili model profili
Sistemde iki ayrı model profili bulunacak. Proje sahibinin verdiği dahili takma adlar:
- `Huwen 1.1`
- `Huwen 1.9`

**Bu iki ad yalnızca geliştirici/backend konfigürasyonunda dahili alias olarak kullanılabilir. Kullanıcı arayüzünde, ağ hata mesajlarında, HTML metadata alanlarında, analitik ekranlarında veya istemciye dönen API yanıtlarında kesinlikle görünmemeli.** Kullanıcılar modelin teknik adını değil, Genç AI deneyimini görmeli.

Arayüzde iki deneyim profili sun:
- **Hızlı Yanıt**: Günlük sorular, kısa açıklamalar, hızlı fikirler ve basit görevler için.
- **Derin Yanıt**: Daha kapsamlı açıklama, çok aşamalı planlama, uzun metin ve karmaşık problem çözme için.

Bu etiketler kullanıcıya dönük ürün adlarıdır. Gerçek sağlayıcı model kimlikleri yalnızca sunucu ortam değişkenlerinden okunmalı. Alias adını doğrudan NVIDIA'ya `model` alanı olarak yollama. NVIDIA hesabında/servis yapılandırmasında gerçekten geçerli olan model ID'lerini doğrula ve alias → provider model ID eşlemesini backend'de yap.

Örnek sunucu yapılandırması:
- `NVIDIA_API_KEY`
- `NVIDIA_BASE_URL=https://integrate.api.nvidia.com/v1`
- `GENAI_HUWEN_11_MODEL_ID=<NVIDIA hesabında doğrulanmış model kimliği>`
- `GENAI_HUWEN_19_MODEL_ID=<NVIDIA hesabında doğrulanmış model kimliği>`
- `GENAI_DEFAULT_PROFILE=fast`
- `GENAI_REQUEST_TIMEOUT_MS=<uygun süre>`
- `GENAI_MAX_OUTPUT_TOKENS=<sunucu tarafından belirlenen sınır>`

Bu değerleri `.env.example` dosyasında açıklayıcı yer tutucularla göster. Gerçek anahtarı veya gerçek sağlayıcı model kodunu örnek dosyaya, frontend'e veya kaynak koda yazma. `.env` dosyasının Git tarafından takip edilmediğini kontrol et.

### Model seçimi deneyimi
- Yeni sohbet açıldığında varsayılan profil yapılandırmadan gelsin.
- Kullanıcı sohbet ekranında Hızlı Yanıt / Derin Yanıt seçebilsin.
- Seçim değişince mevcut sohbetin sonraki isteklerinde seçilen profil kullanılsın.
- Her sohbetin kullandığı profil, konuşma kaydıyla ilişkilendirilsin.
- Profil seçimi esnasında kullanıcının yazdığı metin kaybolmasın.
- Profil kartlarında hız/yanıt derinliği gibi anlaşılır açıklamalar göster; doğrulanmamış teknik karşılaştırma veya süre vaadi yazma.
- Seçim yalnızca görünümü değiştiren sahte bir kontrol olmasın; backend'de doğru alias'a yönlendirsin.

---

## 2. GENÇ SOSYAL İÇİNDE KONUM VE ERİŞİM

Genç AI, Genç Sosyal ana navigasyonunda kolay bulunmalı.

### Giriş noktaları
- Masaüstü sol menü veya mevcut navigasyon içinde **Genç AI** öğesi.
- Mobil navigasyonda mevcut menü düzenine uygun Genç AI erişimi.
- Ana sayfa veya keşfet alanında Genç AI'a yönlendiren ölçülü bir tanıtım kartı.
- Kullanıcı profil/ayar alanında Genç AI ayarlarına erişim.
- Derin bağlantı/route: uygulamanın mevcut route standartlarına uyan kalıcı bir Genç AI yolu.

### İzolasyon
- Genç AI arayüzü kendi iç navigasyonuna sahip olabilir; Genç Sosyal'in ana menüsüyle çakışmamalı.
- Genç AI'dan Genç Sosyal'e geri dönüş kolay ve görünür olmalı.
- Kullanıcı oturumu sona erdiğinde veya yetkisi kaldırıldığında Genç AI istekleri de reddedilmeli.
- Kullanıcının Genç Sosyal hesabı, avatarı, görünen adı ve erişim hakları kullanılmalı.

---

## 3. İLK GİRİŞTE KARŞILAMA SAYFASI – GÖSTERİŞLİ AMA KULLANIŞLI

Genç AI'a ilk kez giren kullanıcı doğrudan boş bir sohbet ekranına bırakılmamalı. Önce markaya özel, modern, dikkat çekici ve kaliteli bir karşılama deneyimi görmeli.

### Görsel yaklaşım
- Genç Sosyal'in mevcut renk, tipografi, köşe yuvarlaklığı ve ikon dilini temel al.
- Modern, temiz, premium ve gençlere hitap eden bir tasarım oluştur.
- Koyu ve açık tema desteği sun; ilk açılışta platformun mevcut tema tercihini kullan.
- Yumuşak gradient yüzeyler, kontrollü ışık/parlama, derinlik hissi, hafif hareketli dekoratif şekiller ve zarif mikro animasyonlar kullanılabilir.
- Aşırı cyberpunk, karmaşık neon, yoğun parçacık, sürekli hareket eden arka plan veya okunurluğu azaltan efektler kullanma.
- Mobil cihazlarda performansı koru; ağır video arka planı veya yüksek GPU tüketen efekt kullanma.
- Hareket azaltma tercihi (`prefers-reduced-motion`) desteklensin.

### Karşılama içeriği
- Genç AI logosu/işareti ve Genç AI başlığı.
- Ana mesaj örneği: **“Merhaba! Ben Genç AI.”**
- Alt mesaj örneği: **“Aklındaki soruları birlikte keşfedelim, fikirlerini projelere dönüştürelim.”**
- Birincil CTA: **Hemen Başla**.
- İkincil seçenek: **Nasıl çalışır?**
- Örnek istem kartları: “Bir proje fikri geliştirelim”, “Bu konuyu bana anlat”, “Kodumu anlamama yardım et”, “Bir metni düzenlememe yardım et”, “Çalışma planı hazırlayalım”.
- Kullanıcıya yapay zekânın hata yapabileceğini kısa ve anlaşılır bir notla bildir.
- Genç AI'ın Genç Sosyal'in bir parçası olduğu belli olsun; bağımsız harici site izlenimi verme.

### İlk giriş ve sonraki giriş mantığı
- İlk giriş deneyimi yalnızca gerçekten ilk kullanımda gösterilmeli.
- Kullanıcı ilk kullanım turunu bitirirse tercih sunucuya kaydedilmeli; farklı cihazda da tekrar tekrar gösterilmemeli.
- Kullanıcı turu atladıysa, tekrar göstermek isteyene kadar tamamlandı gibi işaretleme. Atlandı/sonra göster durumunu ayrı yönet.
- Kullanıcı daha sonra Ayarlar veya Yardım içinden **Tanıtımı yeniden göster** seçeneğiyle turu başlatabilmeli.
- Kullanıcı sohbet geçmişi silse bile onboarding tercihleri yanlışlıkla silinmemeli.
- Oturum açılmamış kullanıcıya özel veri yazılmamalı; giriş sonrası doğru kullanıcı hesabına bağlanmalı.

---

## 4. ETKİLEŞİMLİ İLK KULLANIM TURU – EKRAN ÜZERİNDE İŞARETLEYEREK ANLAT

Kullanıcının özellikle istediği önemli özellik budur: Genç AI arayüzü, ilk girişte kendi ekran elemanlarını işaretleyerek kullanıcıya adım adım anlatmalı.

Bunun için bir **ürün içi rehber / coachmark / spotlight turu** oluştur.

### Tur davranışı
- Arka planı hafif karartan yarı saydam overlay kullan.
- Anlatılan gerçek arayüz öğesini spotlight/odak alanı ile belirginleştir.
- Öğenin yakınına ok/işaret çizgisiyle bağlı küçük açıklama kartı yerleştir.
- Açıklama kartında başlık, tek-iki cümlelik açıklama, “Geri”, “İleri”, “Atla” ve adım sayacı bulunsun.
- Örnek adım sayacı: `1 / 6`.
- Dar ekranda açıklama kartı işaretlenen öğenin üzerine binmemeli; uygun konuma taşınmalı.
- Sayfa kaydırma gerekiyorsa ilgili öğeye kontrollü kaydırma yap.
- Rehber sırasında yanlışlıkla başka bir butona basılmasını engelle; ancak erişilebilir klavye ve ekran okuyucu desteğini bozma.
- Escape ile kapatma ve görünür Atla düğmesi sun.
- Tur sonunda “Tamamlandı, artık Genç AI'ı kullanabilirsin” mesajı göster.
- Kullanıcıya “Bir daha gösterme” tercihi sun.
- Rehber adımları sabit ekran koordinatlarına değil, gerçek bileşenlerin `data-tour` gibi kararlı hedeflerine bağlansın. Responsive düzenlerde de doğru hedefi bulsun.
- Hedef öğe mevcut değilse o tur adımını güvenli biçimde atla; uygulama hata vermesin.
- Tur içeriği uygulama sürümüyle ilişkilendirilebilsin. Büyük arayüz değişikliklerinde `tour_version` artırılarak yeni rehber gerektiğinde gösterilebilsin.

### Örnek tur adımları
1. **Genç AI ile tanış:** Genç AI'ın ne işe yaradığını anlat.
2. **Modunu seç:** Hızlı Yanıt ve Derin Yanıt profillerinin ne zaman seçileceğini anlat; model isimlerini gösterme.
3. **Mesajını yaz:** Kullanıcının mesaj yazdığı alanı işaretle.
4. **Dosya ekle:** Yalnızca gerçekten desteklenen dosya türlerinin eklenebileceğini açıkla.
5. **Gönder ve durdur:** Mesaj gönderme ve yanıt üretimini durdurma kontrollerini anlat.
6. **Sohbet geçmişin:** Önceki konuşmaların nasıl bulunacağını, yeni sohbet açmayı ve sohbeti yönetmeyi göster.

Tur, gerçek işlevleri doğru anlatmalı. Henüz uygulamada etkinleştirilmemiş bir özelliği varmış gibi tanıtma.

---

## 5. GENÇ AI ANA EKRANI

İlk karşılama tamamlandıktan sonra kullanıcı Genç AI çalışma alanına geçmeli.

### Masaüstü düzeni
- Sol panel: Genç AI markası, Yeni Sohbet, sohbet arama alanı, geçmiş konuşmalar, sabitlenen konuşmalar ve kullanıcı/ayar alanı.
- Ana alan: Karşılama başlığı veya aktif konuşma.
- Mesaj yazma kutusu: Ekranın alt kısmında rahat erişilebilir, sabitlenebilir ve içeriğe göre büyüyebilir.
- Gerektiğinde daraltılabilir geçmiş paneli.

### Mobil düzen
- Üst çubuk: Geri/Genç Sosyal, Genç AI başlığı, aktif profil seçimi ve sohbet menüsü.
- Geçmiş konuşmalar çekmece veya ayrı liste ekranında.
- Mesaj yazma kutusu klavye açıldığında görünür kalmalı ve güvenli alanları dikkate almalı.
- Mesaj alanı ekranın altına taşmamalı; mobilde gönderme düğmesi erişilebilir olmalı.
- Yatay taşma, kırpılmış mesaj veya klavye altında kalan kontroller olmamalı.

### Boş durum ve öneriler
Ana ekran boşken örnek görev kartları sun:
- “Bir proje fikrini birlikte geliştirelim.”
- “Anlamadığım konuyu basitçe açıkla.”
- “Bu metni daha anlaşılır hâle getir.”
- “Kodumda nerede hata olduğunu anlamama yardım et.”
- “Bir sunum taslağı oluşturalım.”

Kart seçilince metin doğrudan yazma alanına eklenebilir veya kullanıcı onayıyla gönderilebilir. Kullanıcı adına habersiz istek gönderme.

---

## 6. SOHBET ARAYÜZÜ VE MESAJ DENEYİMİ

### Mesaj yazma alanı
- Çok satırlı, otomatik büyüyen metin alanı.
- Boş mesaj gönderilmesini engelle.
- Enter gönderme / Shift+Enter yeni satır davranışını masaüstünde tutarlı uygula; mobilde klavye davranışına uygun ol.
- Gönderme düğmesi; istek sürerken Durdur düğmesine dönüşsün.
- Uzun metinlerde yazma alanının performansını koru.
- Kullanıcı mesajı göndermeden önce düzenleyebilsin.
- Mesaj uzunluğu ve çıktı sınırları backend tarafından kontrol edilsin; kullanıcıya anlaşılır uyarı göster.
- Yazma alanının yakınında dosya ekleme varsa yalnızca gerçekten desteklenen türleri kabul et.

### Mesaj görünümü
- Kullanıcı ve Genç AI mesajları görsel olarak ayırt edilsin.
- Asistan yanıtında Markdown desteği: başlıklar, paragraflar, numaralı/maddeli listeler, tablolar, alıntılar ve yatay ayraçlar.
- Kod blokları dil etiketiyle ve düzgün sözdizimi vurgusuyla gösterilsin.
- Kod bloğu için Kopyala düğmesi sun.
- Uzun yanıtlar rahat okunmalı; satır genişliği ve boşluklar dengeli olmalı.
- Linkler güvenli biçimde açılmalı; kullanıcı harici siteye yönlendirildiğini anlamalı.
- Ham HTML veya güvensiz script çalıştırma. Markdown çıktısını sanitize et.
- Asistan yanıtının yanında Kopyala, Beğen, Beğenme ve uygun olduğunda Yeniden Oluştur eylemleri olsun.
- Kullanıcı mesajı için Düzenle ve tekrar gönder seçeneği sunulabilir.
- Yanıt üretimi sırasında akış/streaming göstergesi yer alsın.
- Asistanın “yazıyor” durumu, gerçek API akışına bağlı olsun; sahte animasyonla yanıt varmış gibi gösterme.

### Üretim kontrolü
- Durdur: devam eden stream'i iptal et ve backend isteğini mümkünse sağlayıcı tarafında da iptal et.
- Yeniden dene: önceki isteğin aynı profil ve mesaj bağlamıyla tekrar gönderilmesini sağla.
- Yeniden oluştur: aynı kullanıcı mesajı için yeni yanıt üret; önceki yanıtı kaybetme veya sürüm geçmişini koru.
- Hata durumunda kullanıcı mesajını koru; tekrar deneme olanağı ver.
- Kullanıcı sayfadan ayrılırsa devam eden akışın durumunu tanımlı biçimde yönet.
- Aynı konuşmaya hızlı çift tıklamayla mükerrer istek gönderilmesini önle.

### Bağlam
- Her istekte yalnızca ilgili konuşmanın gerekli geçmiş mesajlarını gönder.
- Konuşma geçmişi çok uzarsa token/bağlam sınırı için kontrollü kırpma veya özetleme uygula.
- Sistem mesajları ve güvenlik yönergeleri istemci tarafından değiştirilememeli.
- Kullanıcılar başka kişilerin konuşma kimliğini değiştirerek sohbetlerine erişememeli.

---

## 7. SOHBET GEÇMİŞİ VE YÖNETİMİ

Her kullanıcı yalnızca kendi sohbetlerini görebilmeli.

Gerekli işlemler:
- Yeni sohbet aç.
- Sohbeti otomatik ve anlamlı başlıkla adlandır; başlık kullanıcı tarafından düzenlenebilsin.
- Sohbet listesinde arama yap.
- Sohbeti sabitle / sabitlemeyi kaldır.
- Sohbeti arşivle / arşivden çıkar.
- Sohbeti sil.
- Silme öncesi onay al.
- Silinen sohbet için tanımlı bir geri alma süresi uygulanacaksa bu açıkça belirtilsin; uygulanmıyorsa kalıcı silme uyarısı ver.
- Sohbetin oluşturulma ve son güncellenme zamanını yerel saate uygun göster.
- Son mesajdan kısa önizleme göster; hassas içerikleri gereksiz şekilde bildirimlerde açığa çıkarma.
- Sohbetleri tarihe göre grupla: Bugün, Dün, Son 7 gün, Daha eski.
- Sohbet geçmişi boşken açıklayıcı boş durum göster.
- Sayfalama veya sonsuz kaydırma ile çok uzun geçmişi performanslı yükle.

---

## 8. EKLER VE DOSYA DESTEĞİ

Bu bölümde yalnızca NVIDIA tarafındaki seçili model profilinin gerçekten desteklediği giriş türlerini etkinleştir.

### Dosya ekleme
- Desteklenen dosya türleri sunucuda izin listesiyle yönetilsin.
- Uzantıya ek olarak MIME türü ve dosya imzası kontrolü yap.
- Dosya boyutu, adet ve toplam istek boyutuna sınır koy.
- Zararlı veya şüpheli dosyaları reddet.
- Dosya adlarını normalize et; kullanıcı tarafından verilen dosya adını güvenli olmayan path olarak kullanma.
- Dosyaları herkese açık klasöre koyma. Özel depolama veya mevcut güvenli dosya altyapısını kullan.
- Kullanıcı dosyasına erişim yalnızca sahibine ve yetkili sunucu akışına açık olsun.
- İzin verilmeyen dosya türünde net hata göster.
- Dosya yüklenirken ilerleme, iptal ve tekrar deneme durumu göster.
- Desteklenmeyen dosyayı yüklenmiş gibi gösterme.

### Görsel desteği
- Görsel giriş yalnızca seçilen NVIDIA modelinin ve mevcut API uç noktasının bunu desteklediği doğrulanırsa açılmalı.
- Görsel desteklenmiyorsa kullanıcıya açıkça “Bu modda görsel analizi henüz desteklenmiyor” benzeri açıklama göster.
- Görsel içeriğini otomatik olarak harici, herkese açık URL'ye yükleme.
- Kullanıcıdan özel bilgi içeren fotoğraflar paylaşmamasını uygun bir bilgilendirmeyle hatırlat.

### Diğer dosyalar
PDF, DOCX, TXT, CSV veya kod dosyası gibi türler yalnızca gerçek bir backend ayrıştırma/işleme hattı varsa etkinleştirilsin. Sadece uzantıyı kabul edip içeriği işleyemeyen sahte bir özellik oluşturma.

---

## 9. GENÇ AI'IN KULLANIM ALANLARI VE HIZLI EYLEMLER

Genç AI'ın ilk ekranda kullanışlı görünmesi için hazır başlangıç kategorileri oluştur:

1. **Öğren ve Anla:** Ders konusu açıklama, kavramları sadeleştirme, örneklerle öğretme.
2. **Proje Geliştir:** Fikir üretme, proje hedefi, görev listesi, sunum taslağı, prototip planı.
3. **Kodlama Yardımı:** Kod açıklama, hata mesajını yorumlama, algoritma mantığını anlatma, güvenli kod önerileri.
4. **Yazı ve İçerik:** Metin düzenleme, duyuru, açıklama, taslak ve başlık önerileri.
5. **Planlama:** Çalışma planı, görevleri bölme, yapılacaklar listesi.
6. **Yaratıcılık:** Beyin fırtınası, isim önerisi, hikâye fikri ve yaratıcı taslak.

Kategori kartları tıklandığında ilgili başlangıç mesajını doldursun. Kullanıcı görmeden otomatik gönderim yapma.

Genç AI, Genç Sosyal'in yerel özelliklerini bildiğini iddia etmemeli. Proje/topluluk/etkinlik bilgilerini yalnızca backend'den güvenilir veri kaynağına erişim sağlandıysa kullanmalı. Erişim yoksa kullanıcıdan ilgili bilgiyi istemeli.

---

## 10. NVIDIA API BACKEND ENTEGRASYONU

### Temel mimari
Tarayıcı doğrudan NVIDIA API'ye istek atmamalı. Akış şu şekilde olmalı:

`Genç Sosyal Frontend → Genç Sosyal Express Backend → NVIDIA NIM API → Express Backend → Frontend`

NVIDIA'nın OpenAI uyumlu NIM API yapısını kullan. Güncel resmi dokümanlarda barındırılan API için temel adres `https://integrate.api.nvidia.com/v1`, sohbet uç noktası `POST /v1/chat/completions` ve Bearer token doğrulaması gösterilmektedir. Uygulamadan önce NVIDIA hesabında kullanılacak model kimliklerinin ve erişim yetkilerinin geçerli olduğunu doğrula.

### Backend servis katmanı
Genç AI için ayrı servis modülü oluştur:
- NVIDIA istemci yapılandırması.
- Profil alias yöneticisi.
- İstek doğrulama.
- Mesaj geçmişi oluşturma.
- Güvenlik yönergelerini ekleme.
- Streaming ve stream iptali.
- Hata dönüştürme.
- Kullanım/limit kontrolü.
- Log ve metrik kaydı.

Frontend yalnızca Genç Sosyal backend API'sini çağırmalı. NVIDIA host adresi ve sağlayıcı model kimliği frontend bundle'ına dahil edilmemeli.

### İstek davranışı
- Sunucuda yapılandırılmış base URL ve geçerli model ID kullan.
- `Authorization: Bearer ${NVIDIA_API_KEY}` başlığını yalnızca sunucu tarafından ekle.
- Chat Completions isteğinde konuşma mesajlarını, izin verilen profil kimliğini ve sunucu tarafından belirlenen çıktı sınırlarını gönder.
- Stream desteği seçili modelde doğrulanmışsa SSE veya sağlayıcının desteklediği akış biçimiyle kullanıcıya parça parça yanıt göster.
- Streaming sırasında istemci bağlantısı koparsa kaynakları serbest bırak.
- Sağlayıcı cevabını istemciye aktarırken gerçek model alanı, sağlayıcı iç mesajı veya anahtar bilgisi sızdırma.
- Sunucu tarafında istek zaman aşımı, maksimum payload ve eşzamanlı istek sınırı uygula.
- 429, 401/403, 5xx, timeout, bağlantı kesilmesi ve model bulunamadı hatalarını birbirinden ayır.
- Geçici hatalarda sınırlı exponential backoff uygula; kullanıcı mesajını otomatik olarak sonsuz döngüde tekrar gönderme.
- Kullanıcıya sade, Türkçe ve eyleme dönük hata mesajı göster.

### Profil yönlendirmesi
Frontend yalnızca izin verilen değerleri gönderebilmeli: `fast` veya `advanced` gibi sabit bir enum. İstemciden keyfi `model`, URL, `base_url`, token veya provider parametresi kabul etme.

Backend eşlemesi:
- `fast` → `GENAI_HUWEN_11_MODEL_ID`
- `advanced` → `GENAI_HUWEN_19_MODEL_ID`

Bu eşleme dahili konfigürasyon olarak kalmalı. NVIDIA'ya gönderilecek `model` alanı çevresel değişkende tanımlı gerçek model ID olmalı; takma ad otomatik olarak gerçek model adı kabul edilmemeli.

### Önemli API doğrulamaları
- Uygulamaya geçmeden önce geçerli model kimliklerini NVIDIA API Catalog / hesap ayarlarından kontrol et.
- İki profilin de API anahtarı tarafından erişilebilir olduğunu test et.
- Gerçek model özellikleri, stream, görsel girişi ve çıktı uzunluğu desteği model bazında doğrulansın.
- Desteklenmeyen parametreleri varsayımla gönderme.
- NVIDIA servisinde model kimliği veya erişim değişirse yalnızca backend konfigürasyonu güncellenerek değiştirilebilsin.

---

## 11. BACKEND API TASARIMI

Mevcut Express route ve controller düzenine uyumlu, sürümlenebilir ve kimlik doğrulamalı endpoint'ler tasarla. Projede mevcut bir API standardı varsa yeni route'ları o standarda göre adlandır.

Önerilen işlevsel uç noktalar:
- `GET /api/genai/config` – Kullanıcının görebileceği profil seçenekleri ve özellik desteği. Gerçek model ID veya secret döndürme.
- `POST /api/genai/chats` – Yeni sohbet oluştur.
- `GET /api/genai/chats` – Kullanıcının sohbetlerini sayfalı listele.
- `GET /api/genai/chats/:chatId` – Sohbet ve mesajları yetki kontrolüyle getir.
- `PATCH /api/genai/chats/:chatId` – Başlık, profil, sabitleme/arşiv gibi izinli alanları güncelle.
- `DELETE /api/genai/chats/:chatId` – Sohbeti sil.
- `POST /api/genai/chats/:chatId/messages` – Yeni mesaj gönder ve yanıt üret.
- `POST /api/genai/chats/:chatId/messages/:messageId/regenerate` – Yanıtı yeniden oluştur.
- `POST /api/genai/messages/:messageId/feedback` – Beğeni/beğenmeme geri bildirimi.
- `GET /api/genai/usage` – Kullanıcının görebileceği kullanım/limit durumu.
- `GET /api/genai/onboarding` – Tur/karşılama tercihlerini getir.
- `PATCH /api/genai/onboarding` – Tur durumunu güncelle.

Bu listeyi projedeki mevcut API yapısına göre uyarlayabilirsin. Aynı işi yapan endpoint zaten varsa ikinci kopyasını oluşturma.

Her endpoint'te:
- Mevcut auth middleware kullan.
- İstek gövdesini Zod veya projedeki doğrulama çözümüyle doğrula.
- Kullanıcı kimliğini istemciden güvenilir kabul etme; oturum/JWT middleware'inden al.
- Chat ID ve message ID sahipliğini kontrol et.
- Yetkisiz erişimde veri sızdırmadan 404/403 politikası uygula.
- Tutarlı hata şeması döndür.
- Hassas verileri loglama.

---

## 12. VERİTABANI VE VERİ MODELİ

Mevcut PostgreSQL ve Drizzle kullanımına uygun migration oluştur. Önce mevcut şemayı incele; isim çakışması yaratma ve mevcut kullanıcı tablolarını değiştirmeden ilişki kur.

Gerektiğinde aşağıdaki kavramsal tabloları ekle:

### `genai_chats`
- `id`
- `user_id`
- `title`
- `profile` (`fast` / `advanced`)
- `is_pinned`
- `is_archived`
- `created_at`
- `updated_at`
- `last_message_at`

### `genai_messages`
- `id`
- `chat_id`
- `user_id`
- `role` (`user` / `assistant` / gerekli ise güvenli `system` yönetimi yalnızca sunucu tarafında)
- `content`
- `status` (`pending` / `streaming` / `completed` / `failed` / `cancelled`)
- `profile`
- `provider_request_id` (gerekliyse; hassas olmayan referans)
- `created_at`
- `updated_at`

### `genai_feedback`
- `id`
- `message_id`
- `user_id`
- `rating` veya izin verilen geri bildirim tipi
- `created_at`

### `genai_user_preferences`
- `user_id`
- `onboarding_status`
- `onboarding_tour_version`
- `default_profile`
- `theme_preference` yalnızca uygulamanın mevcut ayar sistemiyle uyumluysa
- `updated_at`

### `genai_usage_events`
- kullanıcı, zaman, profil alias'ı, istek durumu, token/kullanım bilgisi sağlayıcı gerçekten döndürüyorsa, gecikme ve hata sınıfı gibi minimum operasyonel veriler.
- Sohbet metnini kullanım analitiği tablosuna kopyalama.

Bütün foreign key, index, cascade/restrict ve silme politikalarını dikkatle tanımla. Kullanıcı silinirse Genç AI verilerinin hangi politikayla silineceği platformun mevcut hesap silme süreciyle tutarlı olsun. Migration'ları idempotent ve sıralı tut; mevcut migration kayıtlarını yeniden yazma.

---

## 13. GÜVENLİK, GİZLİLİK VE GENÇ KULLANICILAR

Genç Sosyal genç kullanıcıların da bulunduğu bir platformdur. Genç AI güvenli, saygılı, yaşa uygun ve mahremiyete dikkat eden biçimde çalışmalı.

- API anahtarı yalnızca sunucu ortamında tutulmalı; tarayıcı ağına veya istemci loglarına çıkmamalı.
- Kullanıcı kimliği doğrulanmalı; her sorguda sahiplik kontrolü yapılmalı.
- Rate limit: kullanıcı, IP/oturum ve global sağlayıcı limiti katmanlarıyla uygulanmalı.
- Günlük/aylık kullanım sınırı sunucu tarafında belirlenebilmeli.
- İstek gövdesi, mesaj sayısı, metin uzunluğu ve dosya büyüklüğü sınırlanmalı.
- Prompt injection girişimlerine karşı sistem yönergeleri ve veri erişim sınırları korunmalı.
- Kullanıcı metnini güvenilmeyen girdi olarak değerlendir. Model çıktısını güvenli Markdown olarak işle.
- Modelin Genç Sosyal kullanıcı verilerine, özel mesajlara, yönetici verilerine veya başka kullanıcının içeriklerine kendiliğinden erişimi olmamalı.
- Genç AI, kullanıcıdan şifre, API anahtarı, doğrulama kodu veya gereksiz hassas bilgi istememeli.
- Tehlikeli davranış, şiddet, kendine zarar verme, istismar, yasa dışı eylem veya yaşa uygun olmayan içerik taleplerinde güvenli ve yaşa uygun yanıt sınırları uygula.
- Acil güvenlik riski içeren konuşmalarda sakin, destekleyici ve koruyucu yanıt tasarımı uygula; zararlı ayrıntı veya yönlendirme üretme.
- AI yanıtlarının hata içerebileceğini göster.
- Sohbetlerin saklama, dışa aktarma ve silme davranışını gizlilik metninde açıkla.
- Kullanıcı konuşmasını reklam, profil çıkarma veya ilgisiz analitik için kullanma.
- Loglarda sohbet içeriğini, dosya içeriğini, token'ı veya API key'i tutma.
- Üçüncü taraf sağlayıcıya istek gönderildiği gizlilik bilgilendirmesinde açıkça belirtilsin.
- Yönetici erişimi en az yetki prensibiyle korunsun ve denetlensin.

Genç AI'ın güvenlik yönergelerini yalnızca frontend prompt'uyla sınırlama; backend'de sunucu kontrollü sistem mesajı/politika katmanı kullan. İstemci bu katmanı değiştirememeli.

---

## 14. KULLANIM LİMİTLERİ VE HATA DURUMLARI

Genç AI maliyet ve kötüye kullanım kontrolüne sahip olmalı.

- Kullanıcı başına dakika/saat/günlük istek limitleri konfigüre edilebilsin.
- Profil bazında farklı kullanım puanı/limit uygulanabiliyorsa bunu yönetici panelinde açıkça belirt.
- Sağlayıcı kota hatası ile Genç Sosyal kullanıcı limiti hatasını ayırt et.
- Limit dolduğunda ne zaman yeniden kullanılabileceğini güvenilir hesapla göster; bilinmeyen süre uydurma.
- Limitler frontend'de değil backend'de uygulanmalı.
- Kullanım sayaçları eşzamanlı isteklerde yarış durumu yaratmamalı.
- Tekrar denemeler kota veya maliyet kayıtlarını mükerrer artırmamalı.
- Kullanıcıya bağlantı hatası, servis yoğunluğu, yetki/config sorunu ve limit dolumu için farklı açıklamalar sun.
- API anahtarının geçersiz olduğunu kullanıcıya teknik sırları açmadan “Genç AI şu anda kullanılamıyor; yönetici yapılandırmayı kontrol etmeli” olarak bildir.
- Sağlayıcı cevap vermedi diye kullanıcının yazdığı metni kaybettirme.

---

## 15. YÖNETİCİ AYARLARI VE OPERASYON PANELİ

Genç Sosyal yöneticileri Genç AI'ın çalışmasını kontrol edebilmeli. Yönetici ekranı yalnızca yetkili rollere açılmalı.

Gerekli kontroller:
- Genç AI etkin / bakımda / devre dışı.
- Hızlı Yanıt ve Derin Yanıt profillerini ayrı etkinleştir/devre dışı bırak.
- Varsayılan profil belirle.
- Profilin gerçek model ID'si yalnızca güvenli sunucu konfigürasyonunda yönetilsin; kullanıcı arayüzüne sızmasın.
- Günlük limit, dakika limiti, maksimum mesaj ve çıktı uzunluğu.
- İstek zaman aşımı ve eşzamanlı istek sınırı.
- Kullanım istatistikleri: istek sayısı, hata oranı, gecikme, profil kullanımı ve sağlayıcıdan güvenilir biçimde gelen token sayıları.
- Kullanıcı bazlı kötüye kullanım göstergeleri; gereksiz sohbet içeriği göstermeden.
- Sistem durum kontrolü: API yapılandırılmış mı, sağlayıcıya erişim var mı, iki profil kullanılabilir mi?
- Anahtarın kendisini hiçbir zaman ekranda açık gösterme. En fazla son birkaç karakteri maskeli göstermek gerekiyorsa güvenli biçimde göster; tercihen anahtar değerini hiç geri döndürme.
- Yönetici değişikliklerini audit log'a yaz.
- Bakım mesajı ve kullanıcıya gösterilen hata metnini düzenle.

Yönetim panelinde “API anahtarı doğru” gibi kesin ifade yalnızca gerçek sunucu health check'i başarılıysa gösterilsin. API anahtarını frontend'den test etmeye çalışma.

---

## 16. TASARIM SİSTEMİ VE MİKRO ETKİLEŞİMLER

Genç AI arayüzü özel bir ürün hissi vermeli.

### Stil
- Modern, ferah, tutarlı ve kaliteli.
- Genç Sosyal ile renk/marka uyumu.
- Kartlarda kontrollü derinlik ve hafif gölge.
- Tutarlı ikon seti; rastgele emoji ile ikon yerine geçme.
- Yeterli metin kontrastı.
- Küçük ekranlarda okunabilir font boyutu.
- Tutarlı radius, spacing ve buton boyutları.

### Mikro etkileşimler
- Yeni sohbet açılırken kısa, hafif geçiş.
- Profil değişiminde aktif seçenek net vurgulansın.
- Yanıt akarken zarif durum göstergesi.
- Kopyalama işleminde kısa onay.
- Silme öncesi onay penceresi.
- Hata durumunda anlaşılır bildirim ve yeniden deneme.
- Skeleton yükleme durumları.
- Boş, yükleniyor, başarı, hata ve bağlantı kesildi durumları her ana ekran için tasarlansın.

### Erişilebilirlik
- Klavye ile tüm ana eylemlere ulaşılabilsin.
- Focus görünür olsun.
- Butonların erişilebilir adları bulunsun.
- Renk tek başına durum anlatmasın.
- Ekran okuyucu canlı yanıt üretimini anlaşılır biçimde okuyabilsin; her token'ı ayrı ayrı seslendirecek gürültülü yapı oluşturma.
- Hareket azaltma tercihi uygulansın.

---

## 17. MOBİL VE ANDROID UYUMLULUĞU

Genç AI ileride veya mevcut Android istemcisinde de kullanılacaksa API sözleşmeleri web'e özel olmamalı.

- Backend yanıtları platformdan bağımsız JSON/SSE sözleşmesine sahip olsun.
- Profil değerleri (`fast`, `advanced`) sabit enum olarak dokümante edilsin.
- Hata kodları, mesaj durumları ve sayfalama biçimleri ortak olsun.
- Android istemci doğrudan NVIDIA API'ye bağlanmasın.
- Android uygulama mevcut Genç Sosyal oturumu ve backend API'sini kullansın.
- Mobil arayüzde sohbet geçmişi, yeni sohbet, profil seçimi, stream, durdur, tekrar dene ve tur tercihleri desteklensin.
- Android'de API anahtarını saklama veya uygulama içine gömme.
- API sözleşmesi değişirse mevcut web ve Android istemcilerini kırma; geriye uyumlu geçiş planı hazırla.

---

## 18. TEST PLANI – TAMAMLANMADAN BİTTİ SAYMA

### Backend testleri
- NVIDIA anahtarı yoksa uygulama başlatma davranışı güvenli mi?
- Gerçek model ID yoksa profil doğru biçimde kullanılamaz gösteriliyor mu?
- `fast` doğru dahili modele yönleniyor mu?
- `advanced` doğru dahili modele yönleniyor mu?
- İstemciden sahte model adı/URL gönderilince reddediliyor mu?
- Kimlik doğrulama zorunlu mu?
- Başka kullanıcının chat ID'siyle erişim engelleniyor mu?
- Boş/çok uzun mesaj reddediliyor mu?
- Rate limit çalışıyor mu?
- Sağlayıcı 401/403, 429, 5xx ve timeout durumları doğru dönüştürülüyor mu?
- Streaming tamamlanma, hata ve iptal durumları doğru yönetiliyor mu?
- API anahtarı ve gerçek model kimliği response/log içinde görünmüyor mu?

### Frontend testleri
- İlk giriş karşılama ekranı.
- Hemen Başla ve Nasıl çalışır butonları.
- Etkileşimli tur: ileri, geri, atla, tamamla ve yeniden göster.
- Hedef bileşenler mobil/masaüstünde doğru bulunuyor mu?
- Profil seçimi ve aktif profil bilgisi.
- Yeni sohbet ve geçmiş listeleme.
- Sohbet arama, sabitleme, arşivleme, başlık düzenleme ve silme.
- Mesaj gönderme ve streaming.
- Durdur, yeniden dene, yeniden oluştur.
- Markdown ve kod bloğu gösterimi.
- Kopyalama ve geri bildirim.
- Yükleniyor, boş, hata ve limit durumları.
- Koyu/açık tema.
- Küçük ekran ve mobil klavye görünümü.

### Uçtan uca test
1. Kullanıcı Genç Sosyal hesabıyla giriş yapar.
2. Genç AI alanını açar.
3. İlk giriş karşılama sayfasını ve turu görür.
4. Turda her adımın hedeflenen gerçek bileşeni işaretlediğini doğrular.
5. Hızlı Yanıt profilini seçer ve mesaj gönderir.
6. Yanıtın gerçek NVIDIA servisinden geldiğini doğrular.
7. Yeni sohbet açar, Derin Yanıt profilini seçer ve mesaj gönderir.
8. Sohbeti yeniler; geçmiş ve profil seçimi doğru gelir.
9. İptal, hata, tekrar deneme ve silme durumlarını test eder.
10. Başka bir kullanıcı hesabıyla önceki hesaba ait hiçbir sohbetin görünmediğini doğrular.

Gerçek API anahtarı olmadan entegrasyonun canlı çalıştığını iddia etme. API anahtarı yoksa mock testlerini yalnızca test ortamında kullan ve gerçek entegrasyon durumu olarak raporlama.

---

## 19. GELİŞTİRME AŞAMALARI VE ÇALIŞMA YÖNTEMİ

Projeyi kontrolsüz biçimde tek seferde yeniden yazma. Aşağıdaki fazlarla ilerle ve her fazın sonunda değişiklikleri, testleri ve kalan işleri raporla.

### FAZ 1 – Mevcut proje analizi
- Frontend/backend klasörlerini ve route'ları çıkar.
- Auth, DB, mevcut UI sistemi ve kullanıcı profili entegrasyonunu belirle.
- Genç AI için mevcut kodla çakışma noktalarını tespit et.
- Eklenecek/değişecek dosyaların listesini oluştur.
- Riskli migration veya mimari değişikliği varsa önce en düşük riskli yolu seç.

### FAZ 2 – Veri modeli ve güvenli backend
- Drizzle şeması ve migration.
- NVIDIA servis modülü.
- Backend profil eşleme ve config.
- Auth, rate limit, validation ve hata yönetimi.
- Sohbet CRUD ve mesaj endpoint'leri.

### FAZ 3 – Genç AI karşılama ve ilk kullanım
- Genç AI giriş noktası.
- Premium karşılama ekranı.
- Hazır başlangıç kartları.
- Coachmark/spotlight turu.
- Tur tercihlerinin kalıcı saklanması.

### FAZ 4 – Sohbet çalışma alanı
- Desktop ve mobile layout.
- Sohbet geçmişi.
- Profil seçimi.
- Streaming sohbet.
- Durdur, tekrar dene, yeniden oluştur.
- Markdown, kod ve kopyalama.

### FAZ 5 – Yönetim ve güvenlik
- Yönetici kontrolleri.
- Kullanım limitleri ve gözlemleme.
- Güvenli hata durumları.
- Gizlilik ve silme akışları.

### FAZ 6 – Test, düzeltme ve teslim
- Testleri çalıştır.
- TypeScript hatalarını gider.
- Lint/build/test sonuçlarını al.
- Mobil responsive ekranları kontrol et.
- API anahtarı sızıntısı ve yetki kontrolleri yap.
- Geliştirici kurulum dokümanı ve `.env.example` hazırla.
- Tamamlanan ve tamamlanamayan özellikleri dürüstçe listele.

---

## 20. TESLİM VE KABUL KRİTERLERİ

Aşağıdakilerin tamamı sağlanmadan Genç AI tamamlandı deme:

- Genç AI, Genç Sosyal içinde ayrı bir alan olarak açılıyor.
- İlk giriş karşılama ekranı modern, responsive ve tamamlanmış.
- İlk kullanım rehberi gerçek ekran öğelerini işaretleyerek çalışıyor.
- Tur atlanabiliyor, geri/ileri yapılabiliyor ve tekrar başlatılabiliyor.
- İki profil kullanıcıya anlaşılır isimlerle sunuluyor; teknik model adları gizli.
- Profil seçimi backend'de doğru gerçek model ID'sine yönleniyor.
- NVIDIA API anahtarı yalnızca server-side.
- Gerçek sohbet isteği sağlayıcıya ulaşıyor ve yanıt kullanıcıya dönüyor.
- Streaming, durdurma, hata, tekrar deneme ve geçmiş akışları çalışıyor.
- Sohbet CRUD ve kullanıcı sahipliği kontrolleri tamam.
- Mobil ve masaüstü deneyimi kullanılabilir.
- Yönetici limit ve çalışma durumunu kontrol edebiliyor.
- Migration, test, build ve güvenlik kontrolleri tamam.
- Var olan Genç Sosyal özellikleri bozulmamış.

### Son rapor formatı
Çalışma sonunda şu başlıklarla kısa ama kanıta dayalı rapor ver:
1. İncelenen mevcut mimari.
2. Eklenen ekranlar ve özellikler.
3. Eklenen/değişen backend endpoint'leri.
4. Eklenen veritabanı tabloları/migration'lar.
5. NVIDIA tarafında yapılandırılması gereken environment değişkenleri.
6. Canlı API bağlantısının doğrulanıp doğrulanmadığı.
7. Çalıştırılan testler ve gerçek sonuçları.
8. Eksik kalan veya API anahtarı/model kimliği bekleyen işler.
9. Geliştiricinin projeyi çalıştırması için adımlar.

**Son talimat:** Önce analiz et, sonra uygulamaya geç. Proje dosyalarını okumadan varsayım yapma. Mevcut çalışan sistemi koru. Sadece tasarım üretme; tüm etkileşimleri ve backend bağlantılarını tamamla. Kullanıcıya görünen her yerde ürünün adı Genç AI olsun; dahili model adlarını ve NVIDIA model kimliklerini asla gösterme.

---

## RESMÎ TEKNİK BAŞVURU

NVIDIA NIM LLM API belgeleri:
- https://docs.api.nvidia.com/nim/reference/llm-apis
- https://docs.nvidia.com/nim/large-language-models/reference/api-reference
- https://docs.nvidia.com/nim/large-language-models/get-started/quickstart

Not: NVIDIA model kataloğundaki gerçek model kimliği, API erişimi, desteklenen özellikler ve limitler hesabına/servise göre doğrulanmalıdır. `Huwen 1.1` ve `Huwen 1.9` bu promptta ürün sahibinin belirlediği dahili alias'lardır; geçerli NVIDIA model ID'si oldukları varsayılmamıştır.
