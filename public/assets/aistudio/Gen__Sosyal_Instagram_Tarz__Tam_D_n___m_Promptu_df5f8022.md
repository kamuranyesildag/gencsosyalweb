# GENÇ SOSYAL — INSTAGRAM BENZERİ TAM ARAYÜZ VE DENEYİM DÖNÜŞÜMÜ

> **Kullanım:** Bu dosyanın tamamını, Genç Sosyal projesinin mevcut kaynak kodları açıkken Google AI Studio'daki kodlama ajanına tek bir ana talimat olarak ver. Proje ZIP'ini / kaynak kodlarını da aynı çalışma alanında bulundur. Bu prompt yalnızca tasarım önerisi değil; mevcut ürünü inceleyip çalışan uygulamayı dönüştürme görevidir.

---

# ANA GÖREV VE ROLÜN

Sen kıdemli bir ürün tasarımcısı, UX/UI mimarı, React + TypeScript mühendisi, erişilebilirlik uzmanı ve full-stack sosyal medya platformu geliştiricisisin.

Görevin, **mevcut Genç Sosyal platformunu**, kullanım alışkanlıkları, gezinme mantığı ve ekran deneyimi bakımından Instagram'ın modern sosyal medya deneyimine yakın; ancak **Genç Sosyal'in kendi markasını, özelliklerini, altyapısını ve özgün kimliğini koruyan** eksiksiz bir sosyal medya uygulamasına dönüştürmektir.

Bu, sadece ana sayfanın rengini değiştirmek değildir. Ana akıştan gönderi yüklemeye, hikâyelerden keşfete, profilden mesajlaşmaya, bildirimlerden ayarlara kadar uygulamanın bütün kullanıcı ekranları aynı tasarım diliyle yeniden ele alınacaktır.

**En önemli hedef:** Uygulamayı açan biri, mobilde ve masaüstünde tanıdık, akıcı, sade, görsel odaklı, kolay öğrenilen ve profesyonel bir sosyal medya deneyimi yaşamalı. Instagram'daki iyi UX kalıpları örnek alınmalı; Genç Sosyal logosu, ismi, renk vurgusu ve kendine ait topluluk/proje/TEKNOFEST/Genç Quiz/Gençlik Ligi özellikleri korunmalıdır.

## 1. DEĞİŞTİRİLEMEZ ÜRÜN KİMLİĞİ VE TEMEL KURALLAR

1. Ürünün adı **Genç Sosyal** olarak kalacak. Marka adı, G simgesi, mevcut logo varlıkları ve Genç Sosyal'e ait metinler korunacak.
2. Instagram'ın logosu, adı, marka varlıkları, tescilli görsel unsurları veya birebir kopyalanmış ekran görüntüleri kullanılmayacak. Yalnızca kullanıcı deneyimi kalıpları ve genel yerleşim mantığı örnek alınacak.
3. Genç Sosyal'in mevcut özellikleri silinmeyecek, işlevsizleştirilmeyecek veya yalnızca görsel bir makete dönüştürülmeyecek.
4. Mevcut sunucu, PostgreSQL veritabanı, Drizzle ORM, oturum sistemi, API uçları, dosya yükleme sistemi ve WebSocket mesajlaşma altyapısı korunacak.
5. Görev, backend'i sıfırdan yazmak değildir. Önce mevcut kodu incele; çalışan API'leri ve bileşenleri yeniden kullan. Yeni backend/API/veritabanı değişikliği ancak mevcut sistemde gerçekten bulunmayan zorunlu bir özellik için gerekiyorsa, gerekçesiyle ve geriye uyumlu biçimde yapılmalıdır.
6. Mevcut kullanıcı hesapları, gönderiler, yorumlar, beğeniler, takip ilişkileri, hikâyeler, mesajlar, bildirimler, projeler, topluluklar, takımlar ve diğer kayıtlar korunacak. Hiçbir gerçek veri silinmeyecek veya sıfırlanmayacak.
7. Mevcut URL rotalarını ve derin bağlantıları mümkün olduğunca koru. Bir rota yeniden düzenlenirse eski bağlantı doğru yeni ekrana yönlendirilmeli.
8. Yalnızca demo verisi, sahte sayaçlar, sabit kullanıcılar veya çalışmayan butonlar üretme. Ekrandaki her etkileşim mevcut API'ye veya gerçek istemci davranışına bağlanmalı.
9. Uygulamanın mevcut Türkçe dilini koru. Arayüzde tutarlı, doğal ve yazım kurallarına uygun Türkçe kullan. Gerekli yerlerde tarih/sayı gösterimini Türkçe yerel ayarına göre biçimlendir.
10. Güvenlik, çocuk güvenliği, gizlilik, moderasyon, raporlama, engelleme, hesap doğrulama ve yönetici yetkileri tasarımdan daha önceliklidir. Bu kurallar hiçbir görsel değişiklik uğruna gevşetilmemelidir.

---

# 2. ÖNCE MEVCUT PROJEYİ TAM OLARAK İNCELE

Kod yazmaya başlamadan önce kaynak kodun yapısını incele. Dosyaların tümünü okumadan veya mevcut akışları anlamadan büyük çaplı dosya silme/yeniden yazma yapma.

Mevcut proje yapısında özellikle şu dosyaları ve bağlantılı bileşenleri incele:

### Uygulama ve yönlendirme
- `src/App.tsx`
- `src/layouts/AppLayout.tsx`
- `src/layouts/AuthLayout.tsx`
- `src/layouts/BaseLayout.tsx`
- `src/main.tsx`
- `src/index.css`
- `src/lib/design-tokens.ts`

### Ana ekran ve gönderi sistemi
- `src/pages/Feed.tsx`
- `src/pages/CreatePostPage.tsx`
- `src/pages/Explore.tsx`
- `src/pages/PostDetail.tsx`
- `src/pages/Profile.tsx`
- `src/components/PostCard.tsx`
- `src/components/StoriesBar.tsx`
- `src/components/StoryViewer.tsx`
- `src/components/StoryCreateModal.tsx`
- `src/components/CreatePost.tsx`
- `src/components/HomeCreatePost.tsx`
- `src/hooks/useMediaUploadPipeline.ts`
- `src/hooks/usePagination.ts`
- `src/hooks/useLiveSearch.ts`
- `src/lib/mediaUpload.ts`

### Navigasyon ve mesajlaşma
- `src/components/navigation/AppHeader.tsx`
- `src/components/navigation/DesktopSidebar.tsx`
- `src/components/navigation/MobileBottomNav.tsx`
- `src/components/navigation/RightSidebar.tsx`
- `src/components/navigation/CreateMenu.tsx`
- `src/components/navigation/MoreMenu.tsx`
- `src/components/navigation/UserMenu.tsx`
- `src/pages/Messages.tsx`
- `src/pages/MessageDetail.tsx`
- `src/components/messages/MessagingWorkspace.tsx`
- `src/components/messages/ChatThreadPanel.tsx`

### Diğer kullanıcı ekranları
- `src/pages/Notifications.tsx`
- `src/pages/Bookmarks.tsx`
- `src/pages/Settings.tsx`
- `src/pages/Communities.tsx`
- `src/pages/CommunityDetail.tsx`
- `src/pages/Projects.tsx`
- `src/pages/ProjectDetail.tsx`
- `src/pages/HashtagDetail.tsx`
- `src/pages/Login.tsx`
- `src/pages/Register.tsx`
- `src/pages/ForgotPassword.tsx`
- `src/pages/ResetPassword.tsx`
- `src/pages/VerifyEmail.tsx`
- `src/pages/Onboarding.tsx`

### Özel Genç Sosyal modülleri
- Takımlar: `src/pages/Teams.tsx`, `src/pages/TeamDetail.tsx`
- TEKNOFEST: `src/pages/Teknofest.tsx`
- Genç Quiz: `src/pages/GencQuiz.tsx`, `src/pages/QuizRoom.tsx`
- Gençlik Ligi: `src/pages/YouthLeague.tsx` ve ilgili arşiv/liderlik/maç ekranları
- Yönetim: `src/pages/Admin.tsx`, `src/components/admin/`
- Güvenlik/çocuk koruma: `src/components/safety/`, `src/pages/AccountSuspended.tsx`

### Sunucu ve veri modeli
- `src/db/schema.ts`
- `src/lib/api.ts`
- `server.ts`
- `server/routes/posts.ts`
- `server/routes/feed.ts`
- `server/routes/media.ts`
- `server/routes/stories.ts`
- `server/routes/comments.ts`
- `server/routes/reactions.ts`
- `server/routes/users.ts`
- `server/routes/follows.ts`
- `server/routes/bookmarks.ts`
- `server/routes/messages.ts`
- `server/routes/notifications.ts`
- `server/routes/search.ts`
- `server/routes/communities.ts`
- `server/routes/projects.ts`
- `server/services/messagesWebSocket.ts`
- `server/utils/visibility.ts`
- `server/utils/childSafety.ts`

Mevcut kaynak kod şu teknoloji ve mimariyi kullanıyor; bunları koru:

- React 19 + TypeScript
- Vite
- Tailwind CSS v4
- React Router
- Zustand
- Motion (`motion/react`)
- Express 5 + Node.js + TypeScript
- PostgreSQL + Drizzle ORM
- JWT/HttpOnly cookie oturum yaklaşımı, Argon2, doğrulama ve güvenlik yardımcıları
- Mevcut dosya yükleme ve video işleme sistemi
- Mesajlaşma için WebSocket altyapısı

Mevcut kodda bulunan bileşenleri ve API fonksiyonlarını yeniden kullan. Sadece yeni görünüm uğruna aynı işi yapan ikinci bir state yönetimi, paralel API istemcisi veya gereksiz yeni kütüphane oluşturma. Yeni bağımlılık eklemek gerekiyorsa önce mevcut bağımlılıklarla çözüm bulunup bulunamayacağını kontrol et.

### Mevcut temel rotaları koru

Şu anki rotaların tamamını çalışır halde tut ve yeni tasarım sistemine dahil et:

- `/`, `/home`
- `/create`
- `/explore`
- `/notifications`
- `/messages`, `/messages/:id`
- `/bookmarks`
- `/profile/:username`
- `/post/:id`
- `/hashtags/:name`, eski `/hashtag/:name` yönlendirmesi
- `/settings`
- `/communities`, `/communities/:slug`
- `/projects`, `/projects/:id`
- `/teams`, `/teams/:slug`
- `/teknofest`, `/teknofest/:slug`
- `/quiz`, `/quiz/room/:code`
- `/youth-league` ve alt rotaları
- `/support/:id`
- `/admin`
- giriş, kayıt, e-posta doğrulama, parola sıfırlama ve bilgilendirme rotaları

Kodda daha fazla rota varsa onları da koru. Sadece bu listede olmayan rotaları görmezden gelme.

---

# 3. YENİ TASARIM DİLİ: SADE, GÖRSEL ODAKLI, INSTAGRAM BENZERİ

## 3.1 Genel görünüm

Genç Sosyal'in mevcut arayüzünü gereksiz cam efekti, yoğun gölge, aşırı yuvarlatılmış kart, rastgele gradient ve dekoratif arka planlardan arındır. Yeni görünüm **düz, temiz, beyaz ağırlıklı, minimal ve içerik odaklı** olmalı.

İstenen görsel yaklaşım:
- Gerçek bir sosyal medya mobil uygulaması hissi.
- Görsel ve videoların ön planda olduğu geniş içerik alanları.
- İnce ayraçlar, temiz tipografi ve dengeli boşluklar.
- Gösterişli animasyonlar yerine hızlı ve küçük mikro animasyonlar.
- Gereksiz kart kutuları, ağır blur/cam yüzeyler ve aşırı gölgeler yok.
- Parlak/neon/cyberpunk/fütüristik görünüm yok.
- Kullanıcıyı yoran gradient arka planlar yok.
- Her ekranda aynı ikon ailesi, aynı buton dili, aynı avatar ölçüleri ve aynı boşluk sistemi.

## 3.2 Renk sistemi

Genç Sosyal kimliğini koruyan mavi vurgu kullan. Renkler kontrollü ve sade olsun.

**Açık tema önerisi:**
- Ana arka plan: `#FFFFFF`
- İkincil yüzey: `#FAFAFA`
- İnce kenarlık: `#DBDBDB` veya daha yumuşak `#E5E7EB`
- Ana metin: `#111111`
- İkincil metin: `#737373`
- Marka vurgusu: mevcut Genç Sosyal mavisi / `#2563EB`
- Beğeni: `#ED4956` benzeri dengeli kırmızı
- Başarı: erişilebilir yeşil
- Uyarı/hata: açıkça ayırt edilen semantik renkler

**Koyu tema önerisi:**
- Ana arka plan: `#0C0C0C` veya `#101010`
- İkincil yüzey: `#171717`
- İnce kenarlık: `#262626`
- Ana metin: `#F5F5F5`
- İkincil metin: `#A3A3A3`
- Marka vurgusu: erişilebilir Genç Sosyal mavisi

Bunları `src/index.css` ve `src/lib/design-tokens.ts` içindeki merkezi tokenlara uygula. Aynı rengi dosyaların içine dağınık biçimde tekrar tekrar yazma. Mevcut tema değiştirme özelliğini bozma. Sistem teması/açık/koyu tercihleri çalışmaya devam etsin.

## 3.3 Tipografi ve ölçüler

- Okunaklı, modern, sade sans-serif kullan. Mevcut Inter/Plus Jakarta Sans kurulumunu gözden geçir; gereksiz font indirme veya çok sayıda font ağırlığı ekleme.
- Ana metinler rahat okunmalı. Küçük ekranda metinleri aşırı küçültme.
- 14–16 px ana arayüz metni, ikincil bilgi için 12–14 px aralığı hedeflenebilir.
- Dokunma alanları mümkün olduğunca en az 44×44 px olmalı.
- İnce çizgiler ve sade kenarlıklar kullan; her öğeyi karta dönüştürme.
- Avatarlar dairesel ve tutarlı olmalı.
- Yuvarlatma ölçülerini kontrollü tut; küçük butonlarda orta, modal/alt sayfalarda daha büyük radius kullanılabilir.

## 3.4 İkonlar ve marka

- Projede zaten bulunan `lucide-react` ikonlarını kullan.
- Aynı işlev için farklı ikon stillerini karıştırma.
- Genç Sosyal G simgesi/markası korunmalı.
- Mobil üst başlıkta Genç Sosyal wordmark veya mevcut G markası dengeli yerleştirilmeli.
- Instagram'ın kamera logosunu veya birebir marka ikonunu kullanma.
- Simgeler tutarlı çizgi kalınlığında olsun; seçili menü ikonları dolu veya biraz daha kalın gösterilebilir.

---

# 4. UYGULAMA İSKELETİ VE GEZİNME

Tüm uygulamanın iskeletini yeniden düzenle. Amaç, mobilde gerçek bir sosyal medya uygulaması; masaüstünde ise modern bir sosyal ağ web uygulaması hissidir.

## 4.1 Mobil üst çubuk

Ana akışta ve uygun genel ekranlarda:
- Sol tarafta Genç Sosyal logosu/ismi.
- Sağ tarafta sade bildirim ve mesaj ikonları; varsa okunmamış sayıları küçük rozetle göster.
- Üst çubuk gereksiz yüksek olmamalı.
- Kaydırma davranışı akıcı olmalı. İstenirse aşağı kaydırmada gizlenip yukarı kaydırmada geri gelebilir; ancak içerik alanı zıplamamalı.
- Mesajlaşma, gönderi oluşturma ve tam ekran medya görüntüleme gibi özel sayfalarda ilgili sayfanın kendi başlığı bulunmalı.

## 4.2 Mobil alt navigasyon

Mobilde sabit ve kolay erişilebilir alt menü oluştur. En önemli hedef, kullanıcının başparmağıyla uygulamanın temel bölümlerine rahatça ulaşabilmesidir.

Önerilen beş ana öğe:
1. Ana Sayfa
2. Keşfet / Arama
3. Oluştur (+)
4. Bildirimler veya mesajlar için uygun ana kısayol (diğerinin üst başlık erişimi korunmalı)
5. Profil

Mevcut ürünün kullanım verisi/özellik dengesi daha doğru bir dağılım gerektiriyorsa mesajlar ve bildirimler için en iyi çözümü seç; hiçbir mevcut bölümü erişilemez yapma. Alt menüdeki oluştur düğmesi `/create` ekranına gitmeli. Giriş yapmamış kullanıcı için mevcut kimlik doğrulama alt sayfası/modal davranışını koru.

- Alt menü ekranın altına sabitlenmeli.
- Android/iOS safe-area alanlarına saygı göstermeli.
- İçerik alt menünün altında kalmamalı; sayfa alt padding'i uygun ayarlanmalı.
- Seçili sayfa sade bir ikon/metin vurgusuyla belli olmalı.
- Okunmamış mesaj/bildirim rozeti gerçek store/API verisinden gelmeli.

## 4.3 Masaüstü sol navigasyon

- Geniş ekranlarda solda sabit dikey menü.
- Orta genişlikte ikon ağırlıklı dar menü; büyük masaüstünde ikon + metin.
- Genç Sosyal logosu üstte yer alsın.
- Ana menüde Ana Sayfa, Keşfet, Oluştur, Bildirimler, Mesajlar, Profil erişimleri olsun.
- Kaydedilenler ve mevcut Genç Sosyal özel bölümleri ikincil bir menü grubunda yer alsın.
- Kullanıcı menüsü, ayarlar ve admin erişimi yetki kontrolüyle gösterilsin.
- Gereksiz büyük sponsor kutusu veya ana akıştan dikkat çalan promosyon alanı oluşturma. Mevcut Bilhost sponsor entegrasyonu gerekiyorsa küçük, sade ve doğru yerde tutulabilir.

## 4.4 Masaüstü ana içerik genişliği

- İçerik sütunu çok genişleyip satırları okunamaz hale getirmesin.
- Ana akış yaklaşık 470–640 px bandında, görsel odaklı ve merkezlenmiş olabilir.
- Sağ panelde kullanıcı önerileri ve Genç Sosyal'e özgü keşif öğeleri bulunabilir.
- Ana içerik ile yan menüler arasında dengeli boşluk bırak.
- 1024 px altı ve tablet ekranlarda gereksiz üç sütun sıkışıklığı olmasın.

## 4.5 Genel gezinme davranışı

- Aktif menü, rota değişimi ve geri tuşu doğru çalışmalı.
- Tarayıcı geri/ileri davranışı bozulmamalı.
- Modal, bottom sheet, dropdown ve tam ekran medya açıldığında Escape/geri tuşu davranışlarını doğru yönet.
- Sayfa geçişlerinde gereksiz uzun animasyon kullanma.
- Kaydırma pozisyonunu uygun durumlarda koru; rota değişiminde yanlışlıkla eski sayfanın scroll konumuna gitme.

---

# 5. ANA SAYFA / AKIŞ (FEED)

`src/pages/Feed.tsx`, `src/components/PostCard.tsx`, `src/components/StoriesBar.tsx` ve ilgili bileşenleri yeni tasarımın merkezine al.

## 5.1 Akış üst bölümü

- Mobilde üst barın altında hikâyeler şeridi.
- Hikâyeler yatay kaydırılabilir olmalı.
- İlk öğe kullanıcının kendi hikâyesi: avatar ve küçük artı işaretiyle “Hikâyen”.
- Diğer hikâyelerde okunmamış/izlenmiş ayrımı sade ve net halka rengiyle gösterilmeli.
- Kullanıcı adı avatarın altında taşmadan gösterilmeli.
- Hikâye yoksa boş ve anlamsız bir alan bırakma; uygun bir ilk hikâye oluşturma çağrısı göster.
- Masaüstünde hikâyeler ana içerik sütunuyla hizalı olmalı.

## 5.2 Akış filtreleri

Mevcut akıştaki “Senin İçin”, “Takip Edilenler”, “Projeler”, “Topluluklar” gibi içerik ayrımlarını koru. Bunları daha temiz sekme/segment düzeniyle sun. Var olan filtreleri kaldırma. Seçim değişince gerçekten ilgili veri çekilmeli.

## 5.3 Gönderi kartı

Gönderi kartı sade ve görsel merkezli olmalı. Sıralama:

1. Üst satır: profil fotoğrafı, kullanıcı adı, doğrulama rozeti, varsa ortak gönderi/profil bilgisi, zaman/konum gibi ikincil bilgi, üç nokta menüsü.
2. Medya alanı: resim/video veya çoklu medya carousel'i.
3. Medya altı eylemler: beğen, yorum, paylaş, kaydet.
4. Beğeni sayısı ve varsa etkileşim özeti.
5. Açıklama: kullanıcı adı kalın, devamı normal metin. Uzunsa “devamını gör” davranışı.
6. Hashtag/mention bağlantıları.
7. Yorumları gör bağlantısı ve/veya hızlı yorum alanı.
8. Tarih/zaman bilgisi.

Gönderide gereksiz kart dışı boşluk bırakma. İçerik akışı doğal ilerlesin. Her gönderi devasa gölgeli kutu gibi görünmesin; ince ayraç veya kontrollü boşluk yeterli.

## 5.4 Medya görünümü ve etkileşimler

- Tek görsel gönderi kenarlardan taşmadan net gösterilmeli.
- Çoklu medya gönderileri yatay kaydırma, sayfa göstergesi ve düzgün indeksle çalışmalı.
- Görsel/video için doğal en-boy oranını destekle; 1:1, 4:5 ve yatay formatlar kırpılmadan veya kontrollü `object-fit` ile gösterilebilmeli.
- Video oynatıcı mevcut `PostVideoPlayer` ve videoPlaybackManager yapısını kullanmalı; yeni bir çakışan oynatıcı sistemi üretme.
- Görselin üzerine gereksiz metin/ikon bindirme.
- Çift dokunmayla beğenme gibi mobil davranış eklenirse erişilebilir buton davranışı da bulunmalı.
- Beğeni animasyonu kısa ve hafif olsun.
- Beğeni, yorum, paylaşım, repost, kaydet ve sil/düzenle/rapor menüsü mevcut API'lerle çalışmalı.
- Beğeni sayacı optimistik güncellenebilir; API başarısızsa eski duruma dönmeli.
- Kullanıcı bir gönderiyi beğenmiş/kaydetmişse ikon ve erişilebilir label bunu doğru yansıtmalı.
- Yorum alanı doğru gönderiye bağlanmalı.
- İçerik uyarısı/hassas içerik varsa mevcut uyarı perdesi korunmalı.
- Anketler gerçek oy API'si ile çalışmalı.
- Alıntı gönderiler, topluluk etiketi, proje kartı ve ortak gönderi bilgisi görsel olarak düzgün gösterilmeli.
- Özel/gizli gönderi görünürlükleri sunucu kontrolü dışında istemci tarafında açığa çıkarılmamalı.

## 5.5 Akışın devamı

- Mevcut sonsuz kaydırma/sayfalama korunmalı.
- Veri yüklenirken gerçekçi skeleton göster.
- Boş akışta takip önerisi/keşfet çağrısı sun.
- Hata halinde tekrar dene seçeneği ve anlaşılır mesaj göster.
- Aşağı kaydırırken gereksiz yeniden yükleme ve çift gönderi oluşumunu önle.
- Yeni gönderiler için yenileme/yenileri gör bildirimi eklenebilir.

---

# 6. GÖNDERİ OLUŞTURMA — EN ÖNEMLİ EKRAN

`src/pages/CreatePostPage.tsx` ve `src/hooks/useMediaUploadPipeline.ts` baştan sona incelenerek yeniden tasarlanmalıdır. Bu ekran dönüşümün en önemli parçasıdır. Yalnızca dosya seçme kutusunun tasarımını değiştirip işi bitmiş sayma.

Mevcut sistemin gelişmiş özelliklerini eksiksiz koru ve Instagram benzeri, aşamalı, anlaşılır bir gönderi oluşturma deneyimine dönüştür.

## 6.1 Ekrana giriş

- Alt menüdeki + düğmesi, masaüstü sol menüdeki Oluştur ve uygun diğer kısayollar `/create` sayfasını açmalı.
- Mobilde gönderi hazırlama ekranı tam ekran veya tam ekran hissinde olmalı.
- Üstte geri/kapat, ortada “Yeni gönderi”, sağda aşama durumuna göre “İleri” veya “Paylaş” bulunmalı.
- Kullanıcı yanlışlıkla geri çıkarsa doldurduğu içerik kaybolmamalı. Taslak mekanizmasını kullan.

## 6.2 Aşama 1 — Medya seçimi

İlk ekranda sade, büyük ve anlaşılır bir medya seçme alanı:
- Galeriden fotoğraf/video seç.
- Cihazın dosya seçicisini aç.
- Birden fazla dosya seçilebilsin.
- Sürükle-bırak masaüstünde çalışsın.
- Pano görsel yapıştırma mevcutsa korunmalı.
- Boş durumda ortada medya simgesi, “Fotoğraf veya video seç” açıklaması ve seçme butonu.
- Medya eklendikten sonra büyük önizleme ve küçük thumbnail şeridi.
- Kullanıcı seçtiği medyaları sıralayabilsin.
- Her bir öğeyi silebilsin.
- Yükleme sürerken ilerleme, durum ve iptal gösterilsin.
- Hatalı yüklemede hata açıklaması ve yeniden dene sunulsun.
- Dosya yükleme tamamlanmadan paylaşım yapılamasın.
- Maksimum **4 medya dosyası** kuralı korunmalı; bu sınır UI'da anlaşılır biçimde belirtilmeli.
- Fotoğraf ve video birlikte kullanılabiliyorsa mevcut destek korunmalı.
- Seçimden sonra “İleri” aktifleşsin.

Mevcut sunucu kısıtlarını dikkate al:
- Görsel için mevcut 15 MB sınırını aşan dosyayı daha yüklemeden anlaşılır biçimde bildir.
- Normal gönderi videosu için mevcut 100 MB sunucu sınırını dikkate al.
- Mevcut istemci video süre kontrolü (10 dakika) korunmalı.
- Dosya türü kontrolünü yalnızca uzantı/MIME tahminiyle yapma; sunucunun gerçek dosya imzası doğrulaması esas olmaya devam etmeli.
- Server tarafı görsel yeniden kodlama, EXIF/GPS metadata temizleme ve güvenli dosya işleme davranışlarını değiştirme.
- Dosya boyutu/süre kuralını UI'da başka bir değerle çelişkili hale getirme.

## 6.3 Aşama 1 — Düzenleme araçları

Mevcut düzenleme özelliklerini modern ve basit bir düzenleme panelinde sun:
- En-boy oranı seçimi: 1:1, 4:5, 16:9 ve orijinal.
- Görseli kapla/contain görünüm seçimi.
- Filtre ön ayarları: Orijinal, Canlı, Sinematik, Gün Batımı/Sıcak, Kuzey/Soğuk, Dramatik, Siyah-Beyaz, Yumuşak gibi mevcut seçenekleri koru.
- Filtre önizlemesi seçildiği anda görünmeli.
- Parlaklık, kontrast, doygunluk ve sepya ayarları.
- Ayarları sıfırlama.
- Uygun olduğunda filtreyi/ayarları görsele işleme (bake) akışını ve hata durumlarını koru.
- Birden fazla medya öğesinde hangi öğenin düzenlendiği net olmalı.
- Araçlar mobilde yatay sekme veya alt panel olabilir; küçük ekranda karmaşık masaüstü düzenini küçültüp sıkıştırma.
- Orijinal görseli yanlışlıkla geri döndürülemez biçimde kaybetme. Mevcut pipeline'ın davranışını inceleyip güvenli düzenleme uygula.

## 6.4 Aşama 2 — Açıklama ve gönderi bilgileri

İkinci aşamada temiz, kaydırılabilir bir paylaşım formu tasarla:

### Açıklama
- Medya küçük önizlemesi + açıklama alanı birlikte gösterilsin.
- Açıklama alanı yeterli yüksekliğe sahip olsun.
- Mevcut 2000 karakter sınırı korunmalı; karakter sayacı göster.
- `@kullanıcı` mention autocomplete çalışmalı.
- `#etiket` desteği ve öneriler çalışmalı.
- Emoji ekleme mevcut özelliği korunmalı.
- Metin uzun olduğunda form kaydırması rahat olmalı.

### Kişileri etiketleme
- Kullanıcı adı ile arama.
- Arama sonuçları avatar ve adla gösterilsin.
- Birden fazla kullanıcı eklenebilsin.
- Seçilen kişi etiketleri kaldırılabilsin.
- Gizlilik/engelleme kuralları geçerli olsun.

### Ortak gönderi / collaborator
- Ortak gönderi daveti alanı ayrı ve anlaşılır olmalı.
- Kullanıcı ara, sonuç seç, daveti görüntüle/kaldır.
- Mevcut collaborator API'sini ve post collaborators veri yapısını kullan.
- Ortak üretici ile normal etiketlenen kişiyi UI'da karıştırma.

### Konum
- Konum alanı manuel giriş/öneri mantığıyla kullanılmalı.
- Kullanıcı izni olmadan GPS ile konum alma veya otomatik konum yayınlama yapma.
- Kullanıcı istemezse boş bırakabilmeli.
- Konumun gönderiye eklendiği açıkça belli olsun.

### Hashtag/etiket
- Mevcut önerilen etiketleri koru.
- Kullanıcı yeni etiket ekleyip çıkarabilsin.
- Aynı etiketi birden fazla eklemeyi engelle.
- Etiketler tıklanabilir ve doğru hashtag rotasına gitmeli.

### Topluluk
- Gönderiyle ilişkilendirilebilecek topluluk seçimi korunmalı.
- Topluluk arama ve seçme alanı olmalı.
- Topluluk gönderisi seçildiğinde kullanıcının üyelik/yetki kurallarını sunucu doğrulamalı.

### Proje kartı
- Kullanıcı isterse gönderisine proje kartı ekleyebilmeli.
- Proje adı, teknoloji yığını ve proje bağlantısı alanları mevcut davranışla uyumlu olmalı.
- Kart isteğe bağlı olsun; formu herkes için zorunlu hale getirme.

### Anket
- Mevcut gönderi türü `POLL` korunmalı.
- Soru/açıklama ve seçenekler girilebilmeli.
- Mevcut minimum ve maksimum seçenek kontrollerini inceleyerek uygula.
- Boş seçenekle paylaşım engellensin.
- Oy verme sonrası sonuçların görünümü mevcut API ile tutarlı olsun.

### Hassas içerik uyarısı
- Mevcut `SENSITIVE` gönderi türü ve içerik uyarısı alanı korunmalı.
- Kullanıcı uyarı metni girebilmeli.
- Uyarı perdesi feed, post detay, profil ve keşfette de aynı şekilde uygulanmalı.
- Çocuk güvenliği/moderasyon denetimleri atlanmamalı.

### Görünürlük
- Herkese Açık (`PUBLIC`), Takipçilerim (`FOLLOWERS`), Yalnızca Ben (`PRIVATE`) seçenekleri mevcut anlamlarıyla korunmalı.
- Hangi seçeneğin ne anlama geldiğini kısa açıklamayla göster.
- Kullanıcının varsayılan paylaşım tercihi mevcut profilden alınmalı.
- Görünürlük seçimi yalnızca arayüzde değil API/veritabanı akışında korunmalı.

### Alternatif metin (alt text)
- Her görsel için erişilebilir alt metin girişi.
- Alan isteğe bağlı olabilir; kullanıcıya neden yararlı olduğu kısa biçimde anlatılabilir.
- Alt metin medya öğesiyle eşleşmeli, sıralama değişince yanlış görsele bağlanmamalı.

### Alıntı gönderi
- `/create?quoteId=...` ile gelen mevcut akış bozulmamalı.
- Alıntılanan gönderi önizlemesi görünmeli.
- Alıntıyı kaldırma/iptal etme doğru çalışmalı.

## 6.5 Taslak sistemi

- Kullanıcının yazdığı açıklama, seçili etiketler, anket bilgileri, görünürlük ve uygun diğer form bilgileri güvenli şekilde taslakta saklanmalı.
- Mevcut `gencsosyal_studio_post_draft` davranışını inceleyerek iyileştir; eski taslakla geriye uyumluluğu koru.
- Taslak kaydetme ve taslağı geri yükleme açık butonlarla yapılabilsin.
- Sayfadan çıkarken taslak kaybı yaşanmasın.
- Geçici medya object URL'lerini ve yükleme işlemlerini temizlemeyi unutma.
- Hassas/özel verileri gereksiz yere kalıcı tarayıcı depolamasında tutma.

## 6.6 Paylaşım ve son kontrol

- Paylaşmadan önce kullanıcı seçtiği medya, açıklama ve görünürlük gibi temel bilgileri görebilsin.
- Paylaş butonu yükleme devam ederken veya form geçersizken devre dışı olmalı.
- Tek tıklamada çift gönderi oluşmasını engelle.
- Paylaşım isteğinde mevcut API formatını ve `fetchApi` istemcisini kullan.
- Başarılı işlemde toast göster ve oluşturulan gönderiye veya ana akışa yönlendir.
- Hata olursa kullanıcının yazdığı içerik kaybolmasın.
- Paylaşım tamamlanınca geçici dosyaları, event listener'ları, object URL'leri ve upload işlemlerini temizle.
- Boş medya ile paylaşım gibi mevcut desteklenmeyen senaryoları varsayımla açma; mevcut backend kurallarını esas al.

---

# 7. HİKÂYELER (STORIES)

Mevcut `StoriesBar`, `StoryViewer`, `StoryCreateModal` ve `server/routes/stories.ts` sistemini koruyup yeni görsel dile taşı.

## 7.1 Hikâye şeridi
- Yatay avatar listesi.
- Kendi hikâyeni ekle düğmesi.
- Görüldü/görülmedi halkaları.
- Yükleniyor, hata ve hikâye yok durumları.
- Mobilde doğal yatay kaydırma.

## 7.2 Hikâye oluşturma
- Fotoğraf/video seçme.
- Medya önizlemesi.
- Metin/etiket gibi mevcut desteklenen öğeleri koru.
- Yükleme süreci, hata ve yeniden deneme.
- Hikâye paylaşma öncesinde önizleme.
- Hikâyeye özel mevcut dosya boyutu ve işleme kuralları korunmalı; normal gönderi limitleriyle karıştırma.
- Hikâyeler için mevcut 60 MB video limiti gibi sunucu sınırlamalarını dikkate al.
- Mevcut süre/son kullanma davranışını koru.

## 7.3 Hikâye görüntüleyici
- Tam ekran dikey görünüm.
- Üstte ilerleme çizgileri, kullanıcı avatarı/adı ve zaman.
- Kapatma butonu.
- Önceki/sonraki hikâyeye geçiş.
- Medya oranı doğru; görsel/vidyoda taşma ve kesilme olmasın.
- Video oynatma/duraklatma, sessize alma mevcut davranışla uyumlu olsun.
- Görüntüleme sayacı API üzerinden çalışsın.
- Hikâye sahibi için izleyenleri görme ve kendi hikâyesini silme gibi mevcut izinler korunsun.
- Ekran okuyucu ve klavye için erişilebilir kontroller olsun.

---

# 8. KEŞFET VE ARAMA

`src/pages/Explore.tsx` ekranını Instagram benzeri keşfet deneyimine dönüştür; Genç Sosyal'in teknoloji/üretim topluluğu kimliğini kaybettirme.

## 8.1 Keşfet ana görünümü
- Üstte kolay erişilen arama alanı.
- Arama alanı odaklandığında ayrı arama modu açılabilsin.
- Son aramalar listelensin ve tek tek temizlenebilsin.
- Kullanıcı/etiket/gönderi sekmeleri mevcut işlevleriyle korunsun.
- Popüler gönderiler, görseller ve videolar görsel ızgarada gösterilsin.
- Görseller eşit aralıklı, kare/dikey karışık düzenle dengeli bir keşfet mozaği oluşturabilir.
- İlk büyük kart veya bazı kartlar daha geniş yer kaplayabilir; ancak grid kırılmamalı.
- Görselin üzerine kalıcı sayaç/ikon yığma; hover/odak durumunda etkileşim sayısı gösterilebilir.

## 8.2 Arama
- Kullanıcı arama sonuçları: avatar, kullanıcı adı, görünen ad, doğrulama ve takip durumu.
- Hashtag sonuçları: etiket adı ve gerçek gönderi sayısı varsa göster.
- Gönderi sonuçları: medya küçük önizlemesi ve kısa açıklama.
- Sonuçlar mevcut search API'den gelmeli.
- Debounce ve loading state korunmalı.
- Boş sonuç, ağ hatası ve tekrar dene ekranları tasarlanmalı.
- Son aramalar kullanıcının cihazında uygun şekilde yönetilmeli.

## 8.3 Kategori ve keşif önerileri
- Mevcut Yazılım, Yapay Zekâ, Robotik, Tasarım, TEKNOFEST, Bilim, Girişim gibi kategorileri koru.
- Kategoriler sade yatay chips/sekme şeklinde olabilir.
- Topluluk ve proje içerikleri de keşif alanında kendine uygun kartlarla bulunabilsin.
- Keşfet alanını sadece rastgele fotoğraflar ekranına indirgeme; Genç Sosyal'in ana değerlerinden olan proje üretimi ve topluluk keşfi görünür kalsın.

---

# 9. PROFİL EKRANI

`src/pages/Profile.tsx` görünümünü modern sosyal profil düzenine taşı.

## 9.1 Profil başlığı
- Profil fotoğrafı.
- Görünen ad ve `@kullanıcıadı`.
- Mevcut doğrulama rozeti/kategori.
- Biyografi, konum/website gibi izin verilen profil bilgileri.
- Gönderi, takipçi ve takip edilen sayıları.
- Kendi profilinde Profili düzenle, ayarlar ve paylaş seçenekleri.
- Başka kullanıcının profilinde Takip Et/Takiptesin ve Mesaj seçenekleri; özel profil ise erişim isteği mantığı mevcutsa korunmalı.
- Takip etme işlemi anlık ve doğru sayaç güncellemesiyle çalışmalı.
- Profil görünürlük/engelleme/erişim kuralları korunmalı.

## 9.2 Profil içerik sekmeleri
Mevcut içeriğe göre uygun sekmeler:
- Gönderiler (ızgara görünümü)
- Projeler
- Etiketlenenler/ortak içerikler (mevcut veri destekliyorsa)
- Genç Sosyal'e özel profil alanları ve rozetler

Sekmelerin içeriği boşsa uygun empty state göster. Kullanıcıda olmayan veriyi uydurma.

## 9.3 Profil gönderi ızgarası
- Kare/dikey küçük medya kutuları.
- Hover/odak durumunda beğeni ve yorum sayısı.
- Tıklayınca doğru gönderi detayına gitmeli.
- Video gönderilerinde video göstergesi.
- Carousel gönderilerinde çoklu medya göstergesi.
- Özel gönderiler sadece izinli kişilere görünmeli.

## 9.4 Profil düzenleme
- Mevcut profil düzenleme ekranını koru.
- Avatar yükleme/değiştirme, görünen ad, biyografi, web sitesi, konum, gizli profil ve diğer profil ayarları düzgün formlarda sunulsun.
- Kaydetme, hata ve yükleniyor durumları çalışsın.
- Profil ayarlarından çocuk güvenliği/gizlilik seçenekleri kaldırılmasın.

---

# 10. GÖNDERİ DETAYI, YORUMLAR VE KAYDEDİLENLER

## 10.1 Gönderi detay (`/post/:id`)
- Medya büyük ve net gösterilsin.
- Masaüstünde medya ve gönderi bilgileri iki kolon halinde sunulabilir.
- Mobilde medya üstte, detay/açıklama/yorumlar aşağıda olmalı.
- Profil, tarih, açıklama, etiketler, beğeni, kaydetme, paylaşma ve yorumlar PostCard ile tutarlı tasarlanmalı.
- Sayfa yenilendiğinde doğru gönderi API'den alınmalı.
- Silinmiş/erişilemeyen/özel gönderiler için uygun durum ekranı göster.

## 10.2 Yorumlar
- Yorum listesi hiyerarşisi ve yanıtlar korunmalı.
- Yorum yazma alanı mobilde klavye açıldığında görünür kalmalı.
- Mention/emoji desteği varsa korunmalı.
- Yorum beğenisi/yanıtı mevcut API ile çalışmalı.
- Yorum düzenleme/silme/rapor yetkileri korunmalı.
- Yorum yükleme ve gönderme sırasında tekrar tıklama ile çift yorum oluşmasın.

## 10.3 Kaydedilenler (`/bookmarks`)
- Kullanıcının kaydettiği gönderiler sade grid veya liste görünümüyle sunulsun.
- Kaydı kaldırma işlemi çalışmalı.
- Kullanıcıya özel içerik başka hesaplarda görünmemeli.
- Boş durumda “Kaydedilmiş gönderin yok” benzeri yönlendirici empty state.

## 10.4 Hashtag sayfası
- Hashtag başlığı ve mevcut istatistikler.
- En güncel/popüler içerik ayrımı mevcut API destekliyorsa.
- İlgili gönderi ızgarası.
- Takip veya kaydetme davranışı gerçekten desteklenmiyorsa sahte buton ekleme.

---

# 11. MESAJLAŞMA VE GELEN KUTUSU

`MessagingWorkspace`, `ChatThreadPanel`, `NewMessageDialog`, `CreateGroupModal` ve ilgili WebSocket kodlarını koru.

## 11.1 Gelen kutusu
- Masaüstünde solda sohbet listesi, sağda aktif sohbet.
- Mobilde önce sohbet listesi, konuşmaya girince tam ekran sohbet.
- Üstte “Mesajlar”, arama ve yeni mesaj oluşturma.
- Kullanıcı avatarı, ad, son mesaj, saat ve okunmamış rozet.
- Mevcut tüm/grup/doğrudan mesaj filtreleri korunmalı.
- Sohbet arama gerçek listede çalışmalı.
- Yeni grup oluşturma ve yeni mesaj başlatma akışı korunmalı.

## 11.2 Sohbet ekranı
- Üstte karşı tarafın avatarı, adı, çevrimiçi durumu (mevcut veri varsa) ve sohbet seçenekleri.
- Mesaj balonları gönderen/alıcı ayrımında.
- Tarih ayraçları.
- Yazıyor göstergesi.
- Okundu bilgisi ve teslim durumu mevcut altyapı desteklediği ölçüde gösterilmeli.
- Mesaj gönderme formu ekran altında sabitlenebilmeli.
- Görsel/medya mesajları doğru önizlenmeli.
- WebSocket gerçek zamanlı güncelleme davranışı korunmalı.
- Bağlantı kesildiğinde kullanıcı bilgilendirilmeli; tekrar bağlanma davranışı kontrollü olmalı.
- Sohbet içeriği başka kullanıcıya sızmamalı.

## 11.3 Mesajlaşma güvenliği
- Engellenen kullanıcılar ve mesaj tercihleri sunucu tarafından uygulanmalı.
- Yeni mesaj kısıtları, çocuk güvenliği kuralları ve raporlama/engelleme bağlantıları korunmalı.
- Sadece arayüzü gizleyerek erişim kontrolü yapma; backend yetkilendirmesi esas olmalı.

---

# 12. BİLDİRİMLER

`src/pages/Notifications.tsx` ekranı sosyal medya bildirim kutusu gibi yeniden tasarlansın.

- Takip, beğeni, yorum, mention, ortak gönderi, topluluk ve sistem bildirimi türleri mevcut veriye göre ayrıştırılsın.
- Avatar veya bildirimin kaynağı.
- Bildirim metni kısa ve doğal Türkçe olsun.
- İlgili gönderi küçük medya önizlemesiyle gösterilebilsin.
- Okunmamış bildirim görsel olarak ayrışsın.
- Bildirime tıklanınca doğru profile/gönderiye/ekrana yönlendir.
- Tümünü okundu işaretle ve mevcut filtre/ayar davranışlarını koru.
- Okunmamış sayaç üst bar/alt menü ile senkronize olsun.
- Gerçek zamanlı veya mevcut yenileme mekanizması bozulmasın.
- Bildirim yok, yükleniyor ve hata durumları olsun.

---

# 13. AYARLAR, GİZLİLİK VE HESAP YÖNETİMİ

`src/pages/Settings.tsx` ve alt ayar bileşenlerinin tümünü koru. Görsel dili yenile ama özellikleri eksiltme.

Mevcut alt bölümleri inceleyip şu grupları tutarlı sun:
- Profil ve hesap bilgileri
- Görünüm/tema
- Bildirim tercihleri
- Gizlilik
- Güvenlik, oturum ve iki aşamalı doğrulama
- Çocuk güvenliği ve dijital iyi oluş
- Genç One/hesap merkezi
- Destek, geri bildirim ve davetler
- Proje/hesap doğrulama ayarları

Kurallar:
- Ayar bölümleri mobilde uygun bir liste + detay sayfası veya sekme düzeninde olmalı.
- Formlar düzgün etiketlenmeli.
- Kaydetme işlemleri API'ye bağlanmalı.
- Açık/koyu tema gerçek tema state'ini değiştirmeli.
- Hesap gizliliği, mesaj/mention tercihleri ve indekslenme ayarları korunmalı.
- Şifre/2FA/oturum yönetimi alanları güvenli ve açıklayıcı olmalı.
- Yaş/birth date/kişisel verileri gereksiz yere arayüzde ifşa etme.
- Çocuk güvenliği ve dijital iyi oluş ayarları görünür ve kullanılabilir kalmalı.

---

# 14. GİRİŞ, KAYIT VE İLK KULLANIM

`AuthLayout`, Login, Register, ForgotPassword, ResetPassword, VerifyEmail ve Onboarding ekranlarını yeni tasarıma uyarla.

- Marka kimliği sade şekilde görünmeli.
- Mobilde tek kolon, masaüstünde iyi dengelenmiş auth paneli.
- Form alanları, parola görünürlüğü, doğrulama ve hata mesajları kullanılabilir olmalı.
- Kayıt sırasında mevcut doğrulama adımları ve yaş/çocuk güvenliği gereklilikleri eksiksiz korunmalı.
- E-posta doğrulama, OTP ve 2FA akışları bozulmamalı.
- Kullanıcının yanlış form hatasında girdiği bilgiler gereksiz yere sıfırlanmamalı.
- Loading, başarısız giriş, hesap askıya alınmış, e-posta doğrulanmamış durumları tasarlanmalı.
- Onboarding, ilgi alanı/tercih akışlarını mevcut API ile kaydetmeli.
- Güvenlik kontrolünü atlayacak bir yeni kayıt yolu oluşturma.

---

# 15. GENÇ SOSYAL'E ÖZGÜ ALANLARI KORU

Genç Sosyal, yalnızca fotoğraf paylaşım uygulaması değildir. Aşağıdaki modüller ürünün ayırt edici özelliğidir. Bu ekranları silme, basitleştirip işlevsiz hale getirme veya ana navigasyondan tamamen kaldırma.

### Projeler
- Proje keşfi ve listeleme.
- Proje detayları, açıklama, kategori, durum, bağlantılar ve görsel.
- Proje beğenileri/yorumları ve işbirlikleri mevcut haliyle çalışmalı.
- Profilde kullanıcının projeleri görünmeli.
- Yeni tasarım diliyle sosyal ve görsel bir keşif ekranına dönüşmeli.

### Topluluklar
- Topluluk keşfi, detay, üye listesi ve katılım isteği/üyelik.
- Yönetim yetkileri, denetim kayıtları ve moderasyon işlevleri korunmalı.
- Topluluk içindeki gönderiler ve gönderi oluşturma entegrasyonu bozulmamalı.

### Takımlar
- Takım listesi, takım detayı, üye, davet, katılım isteği ve yetkilendirme akışları korunmalı.
- Takım sayfaları yeni arayüz dilinde sunulmalı.

### TEKNOFEST Köşesi
- Etkinlikler, kategoriler, zaman çizelgesi, medya ve anılar korunmalı.
- Görsel sunum modernleştirilmeli; mevcut kayıtlar ve yönetici işlemleri çalışmalı.

### Genç Quiz
- Quiz listesi, oda oluşturma/katılma, canlı oda, oyuncular, sorular ve sonuçlar korunmalı.
- WebSocket/oyun motoru mantığını değiştirme.

### Gençlik Ligi
- Sezonlar, maçlar, sorular, sıralama, arşiv ve sonuç ekranları korunmalı.
- Tasarım değişikliği canlı oyun ve puanlama mantığına dokunmamalı.

### Rozetler, doğrulama ve liderlik
- Kullanıcı rozetleri ve doğrulama statüleri doğru görünmeli.
- Rozetleri uydurma veya doğrulama işaretini yalnızca görsel olarak verme.

### Yönetim ve moderasyon
- Admin paneli normal kullanıcı navigasyonundan ayrılmalı.
- Yalnızca yetkili roller erişebilmeli.
- Raporlar, itirazlar, kullanıcı yönetimi, güvenlik, duyuru, doğrulama ve moderasyon ekranlarının işlevi korunmalı.
- Yönetim arayüzünün de tasarım dili iyileştirilebilir; fakat yetki/iş akışları değiştirilmemeli.

---

# 16. RESPONSIVE TASARIM VE CİHAZ UYUMU

Her ekranı yalnızca masaüstünde yapıp mobilde küçültme. Mobil öncelikli tasarla.

Mutlaka test et:
- 320 px dar ekran
- 360 px Android telefon
- 375 px telefon
- 390 px telefon
- 430 px büyük telefon
- 768 px tablet
- 1024 px küçük dizüstü/tablet yatay
- 1280 px masaüstü
- 1440 px ve üzeri geniş ekran

Kurallar:
- Yatay taşma olmayacak.
- Gönderi medyası ekran genişliğine uyum sağlayacak.
- Alt navigasyon içerik veya form butonlarını kapatmayacak.
- Sanal klavye açıldığında yorum, mesaj ve açıklama alanları kullanılabilir kalacak.
- Modallar ekrana sığacak; küçük ekranda bottom sheet veya tam ekran sayfaya dönüşebilecek.
- Dokunma alanları yeterli olacak.
- Safe-area değerleri kullanılacak.
- Hover'a bağlı kritik etkileşimler mobilde de erişilebilir olacak.
- Masaüstünde klavye ile kullanım desteklenecek.

---

# 17. ANİMASYON VE MİKRO ETKİLEŞİM

- Motion kütüphanesini mevcut şekilde kullan.
- 120–220 ms aralığında kısa geçişler çoğu etkileşim için yeterlidir.
- Beğeni, takip, sekme değişimi, modal açma ve toast gibi eylemlerde küçük ve anlamlı animasyonlar kullan.
- Ekran geçişlerini gereksiz yere animasyonla geciktirme.
- `prefers-reduced-motion` / Motion `reducedMotion="user"` davranışı korunmalı.
- Animasyonlar sayfa kaydırma performansını düşürmemeli.
- Her öğeye sürekli hareket, parıltı veya gradient animasyonu ekleme.

---

# 18. ERİŞİLEBİLİRLİK VE KULLANILABİLİRLİK

- Butonların `aria-label` değerleri olsun.
- Form kontrollerinde görünür label ve doğru hata ilişkisi bulunsun.
- İkon-only butonlar ekran okuyucu tarafından anlaşılmalı.
- Klavye odak halkası görünür olmalı.
- Kontrast WCAG AA seviyesini hedeflemeli.
- Sadece renkle durum anlatma; ikon/metin de kullan.
- Görsellerde alt text alanı korunmalı.
- Modal açılınca odak modal içine alınmalı ve kapanınca önceki yere dönmeli.
- Metin ölçeklendirmesinde layout bozulmamalı.
- Hata mesajları anlaşılır Türkçe olmalı.

---

# 19. PERFORMANS VE MEDYA OPTİMİZASYONU

- Mevcut lazy loading ve pagination davranışlarını koru.
- Görsellerde uygun `loading`, `decoding`, `aspect-ratio` ve `object-fit` kullan.
- Büyük medya dosyalarını gereksiz yere yeniden yükleme.
- Thumbnail ve tam ekran görseli gerektiğinde ayır.
- Video otomatik oynatmayı sınırlı ve kullanıcı odaklı yap; mobil veri ve pil tüketimini düşün.
- Video görünür alan dışında oynuyorsa duraklatma davranışını kontrol et.
- Uzun listelerde mevcut `@tanstack/react-virtual` veya mevcut sanallaştırma yapısını kullanman gerekiyorsa uygun biçimde kullan.
- Gereksiz React re-render'larını azalt.
- Her bileşene rastgele `useMemo`/`useCallback` ekleyerek karmaşıklık oluşturma; yalnızca gerçek performans ihtiyacında kullan.
- Component'leri görev alanlarına göre ayır; tek bir 2000 satırlık dosyada tüm UI'ı toplamaya çalışma.

---

# 20. GÜVENLİK, ÇOCUK KORUMA VE GİZLİLİK — KESİN ŞARTLAR

Genç Sosyal'in mevcut güvenlik politikaları korunacak ve UI dönüşümü sırasında hiçbir şekilde gevşetilmeyecek.

1. Backend'deki yetkilendirme, rol kontrolü, görünürlük, engelleme, raporlama ve çocuk güvenliği kontrolleri esas olmaya devam etmeli.
2. Bir gönderiyi yalnızca frontend'de saklamak güvenlik değildir. API'nin izin kontrolü korunmalı.
3. Gizli hesap gönderileri, yalnızca takipçiye açık içerikler, özel mesajlar ve kullanıcıya özel kayıtlar yetkisiz kişilere gösterilmemeli.
4. Kullanıcıyı taklit eden/olmayan doğrulama rozeti üretme.
5. Yaş doğrulama ve çocuk güvenliği akışlarını kaldırma veya atlama.
6. Çocuk kullanıcıların hassas bilgilerini, doğum tarihlerini veya doğrulama tokenlarını arayüzde ifşa etme.
7. Otomatik konum erişimi, rehber erişimi veya cihaz izinleri kullanıcıdan habersiz talep edilmemeli.
8. Medya yükleme güvenlik kontrollerini devre dışı bırakma.
9. XSS, CSRF, dosya türü doğrulaması, rate limit, CORS ve mevcut güvenlik middleware'lerini bozma.
10. Token/secret değerlerini frontend'e, loglara veya UI'a ekleme.
11. Admin işlemlerinde mevcut rol kontrolü korunmalı.
12. Moderasyon uyarıları ve raporlama butonları erişilebilir olmalı.

---

# 21. MİMARİ VE KOD KALİTESİ KURALLARI

- `fetchApi` mevcut istemcisini kullan; yeni, farklı base URL kullanan paralel istemci yaratma.
- API yanıtlarının gerçek şekillerini ilgili server route ve frontend çağrılarından kontrol et. Tahmin ederek alan adı uydurma.
- Zustand store'ları ve mevcut context yapılarını incele; aynı kullanıcı/mesaj/bildirim state'ini iki ayrı yerde bağımsız yönetme.
- Mevcut `useAuthStore`, `useUnreadStore`, `useFollowStore`, `useStoryViewerStore`, `useStoryCreateModal` ve ilgili store'ları tekrar kullan.
- Mevcut hata sınırı, toast, skeleton, modal, bottom sheet, empty state ve UI primitives bileşenleri incelenerek yeniden kullanılmalı.
- Birden fazla yerde kullanılan navigasyon, avatar, gönderi eylemleri, medya carousel'i ve form kontrolleri ortak bileşenler halinde tasarlanmalı.
- Rota değiştirirken `App.tsx` içindeki korumalı/public/admin route koşulları korunmalı.
- Giriş gerektiren özellikler giriş yapmamış kullanıcıya yanlışlıkla açılmamalı.
- Query parametreleriyle çalışan özel akışları koru: topluluk gönderisi, alıntı gönderi, arama sorgusu vb.
- Veritabanı migration üretme ihtiyacını önce değerlendir. Sadece tasarım değişikliği için migration oluşturma.
- Migration gerekiyorsa mevcut migration sırasını incele, önceki migration dosyalarını yeniden yazma, mevcut veriyi silme.
- `package.json` ve lock dosyalarını gereksiz değiştirme.
- Kullanılmayan eski tasarım kodlarını ancak tüm referanslar kontrol edildikten sonra kaldır.
- CSS değişikliklerinde global selector'larla beklenmedik bileşenleri bozma.
- TypeScript hatalarını `any` ile gizleme; gerçek tipleri mümkün olduğunca koru.
- Görsel tasarım adına API yanıtlarını veya veritabanı isimlerini keyfi biçimde değiştirme.

---

# 22. UYGULAMA AŞAMALARI — SADECE PLAN VERİP DURMA

Bu işi tek seferde düşünülmüş bir dönüşüm olarak ele al; ancak kodu güvenli ve test edilebilir aşamalar halinde uygula. **Yalnızca yapılacaklar listesi, prototip, ekran görüntüsü veya örnek HTML üretip görevi tamamladığını söyleme. Gerçek kaynak kodunu değiştir.**

### Aşama 1 — Mevcut durum haritası
- Kaynak kodu incele.
- Rotaları ve ana bileşenleri çıkar.
- Hangi API/özelliklerin mevcut olduğunu belirle.
- Tekrarlanan tasarım parçalarını ve riskli bağımlılıkları tespit et.
- Bu analiz sonucunda hiçbir mevcut özellik kaybolmayacak şekilde dönüşüm planını belirle.

### Aşama 2 — Tasarım sistemi ve uygulama iskeleti
- Renk, tipografi, boşluk, kenarlık, ikon ve buton tokenlarını düzenle.
- AppLayout ve responsive navigasyonu yeniden ele al.
- Tema desteğini koru.
- Genel modal/alt sayfa/dropdown stillerini uyumlu hale getir.

### Aşama 3 — Ana akış, hikâyeler ve gönderi kartı
- Feed, StoriesBar, PostCard ve medya gösterimini dönüştür.
- Bütün beğeni/yorum/kaydet/paylaş/rapor/menü işlevlerini test et.

### Aşama 4 — Gönderi oluşturma akışı
- Medya seçimi, önizleme, sıralama, kırpma, filtreleme ve düzenleme ekranlarını tamamla.
- Açıklama/etiket/anket/konum/ortak gönderi/topluluk/proje/görünürlük/alt text ve taslağı tamamla.
- Gerçek upload ve publish akışını uçtan uca doğrula.

### Aşama 5 — Keşfet, profiller ve gönderi detayı
- Explore arama/ızgara.
- Profil görünümü/ızgara/profil düzenleme.
- Post detail, yorumlar, kaydedilenler ve hashtag ekranları.

### Aşama 6 — Mesajlar, bildirimler ve ayarlar
- Gelen kutusu, sohbet paneli, gerçek zamanlı mesajlaşma.
- Bildirim listesi ve okunmamış sayaçlar.
- Hesap/gizlilik/güvenlik/görünüm ayarları.

### Aşama 7 — Kimlik doğrulama ve özel Genç Sosyal modülleri
- Login, Register, Onboarding ve parola akışları.
- Projeler, topluluklar, takımlar, TEKNOFEST, Genç Quiz, Gençlik Ligi ve yönetim ekranlarının tasarıma uyarlanması.

### Aşama 8 — Test, düzeltme ve son kontrol
- TypeScript kontrolü.
- Production build.
- Rota kontrolü.
- Mobil/masaüstü layout kontrolü.
- Gönderi yükleme ve gerçek etkileşim testi.
- Hataları düzeltmeden görevi tamamlandı sayma.

Bir aşamanın tüm ekranlarını bitirmeden sadece ana sayfayı güzelleştirip bırakma. Zaman/bağlam sınırı varsa önce temel tasarım sistemi ve tüm kritik kullanıcı akışlarını tamamla; sonra kalan sayfaları aynı tasarım sistemine yay. Tamamlanmayan sayfaları tamamlandı olarak raporlama.

---

# 23. TEST SENARYOLARI — MUTLAKA UYGULA

Aşağıdaki akışları kodu dönüştürdükten sonra kontrol et:

## Hesap ve oturum
- Kayıt ekranı açılıyor.
- Giriş başarılı/başarısız durumları doğru.
- Sayfa yenilenince oturum doğru devam ediyor.
- Çıkış yapılabiliyor.
- Korumalı rota girişsiz açılmıyor.

## Gönderi oluşturma
- `/create` sayfası açılıyor.
- Tek görsel seçilip önizleniyor ve yükleniyor.
- Birden fazla medya seçilebiliyor ve sıralanabiliyor.
- 4 dosya sınırı çalışıyor.
- Yükleme ilerlemesi ve hata/tekrar dene davranışı çalışıyor.
- Filtre, en-boy oranı, parlaklık/kontrast/doygunluk kontrolleri çalışıyor.
- Açıklama, mention ve hashtag yazılabiliyor.
- Kişi etiketi ve ortak gönderi seçilebiliyor.
- Konum, topluluk ve proje kartı eklenebiliyor.
- Anket ve hassas içerik uyarısı çalışıyor.
- Görünürlük seçimi doğru.
- Alt text yazılabiliyor.
- Taslak kaydedilip geri yüklenebiliyor.
- Paylaşımda çift kayıt oluşmuyor.
- Paylaşılan gönderi feed/profile doğru yansıyor.

## Akış ve etkileşim
- Hikâyeler yükleniyor ve açılıyor.
- Hikâye oluşturma ve izlenme akışı çalışıyor.
- Gönderi beğenilebiliyor ve geri alınabiliyor.
- Yorum eklenebiliyor.
- Kaydedilebiliyor ve kaydı kaldırılabiliyor.
- Paylaş/repost/alıntı işlevleri mevcutsa çalışıyor.
- Raporlama ve silme yetkileri doğru.
- Sonsuz kaydırma duplicate üretmiyor.

## Keşfet ve profil
- Arama önerileri ve sonuçları doğru.
- Kullanıcı profiline gidiliyor.
- Takip etme ve takibi bırakma çalışıyor.
- Profil gönderi ızgarası doğru.
- Özel profil/gizlilik kuralları uygulanıyor.

## Mesaj ve bildirim
- Mesaj listesi açılıyor.
- Konuşmaya girilip mesaj gönderiliyor.
- Gerçek zamanlı güncelleme çalışıyor.
- Okunmamış sayaç güncelleniyor.
- Bildirim tıklaması doğru ekrana götürüyor.

## Responsive
- Mobilde yatay taşma yok.
- Alt navigasyon içerik kapatmıyor.
- Klavye açılınca metin alanları görünür.
- Tablet ve masaüstü sütun düzenleri kırılmıyor.
- Koyu tema metin/ikon kontrastı doğru.

---

# 24. BİTİŞ KRİTERLERİ

Aşağıdaki koşulların tamamı sağlanmadan projeyi tamamlandı olarak bildirme:

- [ ] Genç Sosyal'in genel arayüzü tutarlı ve Instagram benzeri modern bir sosyal medya deneyimine dönüştü.
- [ ] Mobil üst bar, alt navigasyon ve masaüstü sol menü doğru çalışıyor.
- [ ] Ana akış, hikâyeler ve gönderi kartları tamamlandı.
- [ ] Gönderi oluşturma/medya yükleme akışının tüm aşamaları tamamlandı.
- [ ] Mevcut gelişmiş gönderi özellikleri kaybolmadı.
- [ ] Keşfet ve arama tamamlandı.
- [ ] Profil ve gönderi detay ekranları tamamlandı.
- [ ] Mesajlaşma ve bildirimler tamamlandı.
- [ ] Ayarlar, giriş/kayıt ve onboarding ekranları tamamlandı.
- [ ] Proje, topluluk, takım, TEKNOFEST, Genç Quiz ve Gençlik Ligi alanları korundu.
- [ ] Admin ve güvenlik ekranları yetki kontrollü biçimde çalışıyor.
- [ ] Açık/koyu tema çalışıyor.
- [ ] Mobil, tablet ve masaüstü responsive.
- [ ] TypeScript kontrolü hatasız.
- [ ] Production build başarılı.
- [ ] Kritik kullanıcı akışları test edildi.
- [ ] Mevcut API, veritabanı ve kullanıcı verileri korunuyor.

## 25. SON RAPOR FORMATI

İş bitince kısa ama somut bir rapor ver:

1. Dönüştürülen ekranlar ve ana bileşenler.
2. Gönderi oluşturma ekranında korunan/iyileştirilen işlevler.
3. Değiştirilen navigasyon yapısı.
4. Korunan özel Genç Sosyal modülleri.
5. Backend/veritabanına dokunulup dokunulmadığı; dokunulduysa nedenleri ve migration bilgisi.
6. Çalıştırılan komutlar ve sonuçları (`npm run lint`, `npm run build` veya projede karşılığı).
7. Başarılı/başarısız testler ve giderilemeyen sorunlar.
8. Tamamlanmayan işler varsa açıkça listele.

**Son talimat:** Şimdi projeyi incele ve gerçek kod üzerinde çalışmaya başla. Sadece tasarım fikri anlatma. Yalnızca ana sayfayı değiştirme. Çalışan özellikleri koruyarak Genç Sosyal'in bütün ekranlarını aynı profesyonel, sade ve Instagram benzeri deneyim altında birleştir. Önceliğin görsel tutarlılık + çalışan gerçek işlev + mevcut veriyi ve güvenliği korumak olsun.
