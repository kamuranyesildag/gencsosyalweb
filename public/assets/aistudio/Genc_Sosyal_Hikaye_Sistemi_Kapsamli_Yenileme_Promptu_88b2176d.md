# GENÇ SOSYAL --- HİKÂYE SİSTEMİ KAPSAMLI YENİDEN TASARIM VE GELİŞTİRME PROMPTU

> **Proje hedefi:** Genç Sosyal'in mevcut hikâye deneyimini kapsamlı
> biçimde yenilemek; hikâye alanını belirgin şekilde büyütmek; hikâye
> izleyicisi, hikâye sahibi ve hikâye oluşturucusu için ayrı ihtiyaçlara
> göre tasarlanmış, modern, hızlı, erişilebilir ve tamamen çalışan
> ekranlar geliştirmek.
>
> **En önemli sınır:** Yalnızca hikâye sistemi ve sayfadaki hikâye alanı
> üzerinde çalış. Ana sayfanın genel düzenini, alt menüyü, üst menüyü,
> diğer sayfaları ve mevcut modülleri değiştirme.

------------------------------------------------------------------------

## 1. GÖREVİN KAPSAMI VE DEĞİŞMEZ KURALLAR

Genç Sosyal'in mevcut kaynak kodunu, bileşenlerini, API bağlantılarını
ve hikâye veri akışını inceleyerek hikâye sistemini uçtan uca yenile.

Bu görev aşağıdaki dört alanla sınırlıdır:

1.  Ana akışta bulunan hikâye alanının boyutunun ve sunumunun
    iyileştirilmesi.
2.  Başka kullanıcıların hikâyelerini görüntüleme ekranı.
3.  Kullanıcının kendi hikâyesini görüntüleme ve yönetme ekranı.
4.  Yeni hikâye oluşturma, düzenleme, önizleme ve yükleme ekranı.

### Kesinlikle uyulacak kurallar

-   Ana sayfanın hikâyeler dışındaki genel tasarımını değiştirme.
-   Alt navigasyon menüsünün konumunu, görünümünü, ikonlarını,
    sıralamasını veya davranışını değiştirme.
-   Üst navigasyon menüsünü değiştirme.
-   Hikâye özelliği dışındaki sayfalara tasarım müdahalesi yapma.
-   Mevcut sayfa yönlendirmelerini ve URL yapılarını sebepsiz
    değiştirme.
-   Mevcut tema sistemini yeniden yazma.
-   Projenin genel tasarım sistemini baştan oluşturma.
-   Hikâye özelliği için gerekli olmayan yeni bağımlılıklar ekleme.
-   Çalışan özellikleri kaldırma veya işlevsizleştirme.
-   Sadece görsel maket üretip gerçek işlevleri eksik bırakma.
-   Sahte kullanıcı, sahte görüntülenme veya örnek hikâye verilerini
    gerçek sistemin parçasıymış gibi gösterme.

Bir değişiklik hikâye sistemi dışındaki alanları etkileyebilecekse önce
mevcut yapıyı koruyan daha dar kapsamlı bir çözüm geliştir.

------------------------------------------------------------------------

## 2. UYGULAMAYA BAŞLAMADAN ÖNCE MEVCUT SİSTEMİ İNCELE

Kod yazmaya başlamadan önce mevcut projeyi dikkatlice analiz et.
Özellikle aşağıdaki noktaları bul ve mevcut davranışlarını anla:

### 2.1. Ön yüz

-   Ana sayfada hikâye alanının hangi bileşen tarafından oluşturulduğu.
-   Hikâye kartlarının ve profil halkalarının hangi bileşenlerde
    bulunduğu.
-   Hikâye görüntüleyicisinin mevcut bileşenleri.
-   Hikâye sahibi görünümünün mevcut bileşenleri.
-   Hikâye oluşturma ve medya seçme bileşenleri.
-   Kullanılan modal, drawer, bottom sheet veya tam ekran katmanları.
-   Mobil ve masaüstü için uygulanan responsive kurallar.
-   Açık ve koyu tema değişkenleri.
-   Mevcut ikon kütüphanesi ve buton bileşenleri.
-   Yükleniyor, boş durum ve hata ekranlarının mevcut uygulama biçimi.

### 2.2. Sunucu ve veri katmanı

-   Hikâye oluşturma API uç noktaları.
-   Hikâye listeleme API uç noktaları.
-   Hikâye görüntülenme kayıtları.
-   Hikâye beğenileri ve yanıtları.
-   Hikâye silme ve yönetme işlemleri.
-   Medya yükleme servisi.
-   Kullanıcı kimlik doğrulama ve yetkilendirme kontrolleri.
-   Hikâyelerin sona erme ve arşivlenme mantığı.
-   Veritabanı tabloları ve ilişkileri.

### 2.3. Analiz sonrası uygulama planı

Mevcut sistemde çalışan özellikleri koruyarak hangi bileşenlerin
yenileneceğini belirle. Aynı işi yapan yeni ve eski bileşenlerin
birlikte çalışmasından kaynaklanabilecek çakışmaları önle. Mevcut API ve
veri yapısı yeterliyse bunları kullan; yalnızca gerçekten gerekli olan
değişiklikleri yap.

------------------------------------------------------------------------

## 3. ANA SAYFADAKİ HİKÂYE ALANINI BELİRGİN ŞEKİLDE BÜYÜT

Hikâyeler alanı şu an olduğundan gözle görülür biçimde daha büyük ve
kolay fark edilir olmalıdır. Bu bölüm ana sayfanın önemli bir parçası
gibi görünmeli; ancak diğer içerikleri gereksiz yere aşağı itmemeli veya
ekranı kaplamamalıdır.

### 3.1. Hikâye kartlarının ölçüleri

-   Profil görsellerini mevcut boyutlarından belirgin biçimde büyüt.
-   Hikâye kartlarının dokunma alanını genişlet.
-   Kartlar arasındaki yatay boşluğu dengeli biçimde ayarla.
-   Kullanıcı adlarının okunabilirliğini artır.
-   Profil görseli ve kullanıcı adı arasında doğru görsel hiyerarşi kur.
-   Uzun kullanıcı adlarında taşma, üst üste binme veya kart genişliğini
    bozma yaşanmasın.
-   Küçük ekranlarda kartlar sıkışmasın.
-   Yatay kaydırma akıcı ve doğal çalışsın.
-   Kaydırma sırasında kartların kesilmesi veya yanlış hizalanması
    yaşanmasın.

### 3.2. Hikâye durumları

Hikâye kartlarında mevcut sistemin desteklediği durumları açık biçimde
ayırt et:

-   Kullanıcının henüz görüntülemediği hikâye.
-   Kullanıcının görüntülediği hikâye.
-   Kullanıcının kendi hikâyesi.
-   Yeni hikâye ekleme kartı.
-   Birden fazla hikâyesi bulunan kullanıcı.
-   Hikâyesi bulunmayan kullanıcı.

Durumları yalnızca görsel göstergelerle ayırt et; kullanıcıyı yanıltan
sahte rozetler veya sahte sayılar üretme.

### 3.3. Kendi hikâyeni ekle kartı

-   Hikâye ekleme kartı kolayca fark edilmeli.
-   Ekleme simgesi ve açıklama anlaşılır olmalı.
-   Kartın tamamı dokunulabilir olmalı.
-   Dokunulduğunda doğru hikâye oluşturma ekranı açılmalı.
-   Kullanıcının mevcut hikâyesi varsa bu durum uygun şekilde
    gösterilmeli.
-   Yeni hikâye oluşturma ile mevcut hikâyeyi görüntüleme eylemleri
    birbirine karışmamalı.

### 3.4. Boyutlandırma ve responsive davranış

-   Mobil cihazlarda hikâyeler alanı rahatça kullanılabilecek büyüklükte
    olmalı.
-   Tablet ve masaüstünde gereksiz büyüme veya geniş boşluk oluşmamalı.
-   Yatay kaydırma yalnızca hikâye satırını etkilemeli.
-   Sayfanın tamamında yatay taşma oluşturmamalı.
-   Ekran genişliği değiştiğinde kart boyutları tutarlı biçimde
    uyarlanmalı.

**Önemli:** Hikâye alanının büyütülmesi, ana sayfanın diğer bölümlerinin
yeniden tasarlanmasına izin vermez. Yalnızca hikâyeler satırının kendi
ölçülerini ve iç düzenini iyileştir.

------------------------------------------------------------------------

## 4. HİKÂYE GÖRÜNTÜLEME EKRANI --- İZLEYİCİ DENEYİMİ

Bir kullanıcı başka bir kişinin hikâyesini açtığında karşılaşacağı
ekranı kapsamlı biçimde yenile.

Bu ekranın temel amacı hikâyeyi rahatça izletmek, kullanıcının hikâye
sahibini tanımasını sağlamak ve mevcut etkileşimleri kolayca
kullanmasına imkân vermektir.

### 4.1. Ekran düzeni

-   Hikâye içeriği mümkün olan en geniş uygun görüntüleme alanını
    kullanmalı.
-   Fotoğraf ve video oranları korunmalı.
-   Görüntüler gereksiz yere kırpılmamalı.
-   İçerik ekran dışına taşmamalı.
-   Üst ve alt kontrol alanları içerikle çakışmamalı.
-   Arayüz hikâyenin önüne geçmemeli.
-   Mobil cihazlarda tek elle kullanıma uygun yerleşim tercih edilmeli.
-   Durum çubukları ve cihaz güvenli alanları hesaba katılmalı.

### 4.2. Üst bilgi alanı

Üst bölümde aşağıdaki bilgiler ve kontroller bulunmalı:

-   Hikâye sahibinin profil fotoğrafı.
-   Kullanıcı adı.
-   Hikâyenin paylaşılma zamanı.
-   Hikâye ilerleme göstergesi.
-   Kapatma butonu.
-   Mevcut sistemde destekleniyorsa profil sayfasına gitme.
-   Mevcut sistemde destekleniyorsa ek işlemler menüsü.

Kullanıcı adı ve profil görseli yeterince görünür olmalı; ancak hikâye
içeriğinin alanını gereksiz yere daraltmamalı.

### 4.3. Hikâye ilerleme göstergesi

-   Her hikâye için ayrı ilerleme bölümü göster.
-   Birden fazla hikâye varsa tüm hikâyelerin sırası anlaşılmalı.
-   O an görüntülenen hikâyenin ilerlemesi gerçek zamanlı güncellenmeli.
-   Önceki hikâyeler tamamlanmış görünmeli.
-   Sonraki hikâyeler bekliyor durumunda olmalı.
-   Hikâye duraklatıldığında ilerleme de durmalı.
-   Ekrandan çıkıldığında gereksiz zamanlayıcılar çalışmaya devam
    etmemeli.
-   Hızlı geçişlerde ilerleme göstergesi yanlış hikâyeye bağlanmamalı.

### 4.4. Fotoğraf ve video davranışı

-   Fotoğraflar uygun ölçekleme yöntemiyle gösterilmeli.
-   Video içerikleri doğru biçimde oynatılmalı.
-   Video yüklenirken yükleniyor göstergesi gösterilmeli.
-   Video oynatılamazsa anlaşılır hata durumu sunulmalı.
-   Ses açma ve kapatma kontrolü bulunmalı.
-   Video oynatma ve duraklatma davranışı tutarlı olmalı.
-   Kullanıcı hikâyeden ayrıldığında video durdurulmalı.
-   Başka hikâyeye geçildiğinde önceki medya kaynağı doğru biçimde
    temizlenmeli.
-   Zayıf bağlantılarda uygulamanın tamamı kilitlenmemeli.

### 4.5. Dokunma ve gezinme hareketleri

-   Ekranın uygun bölgesine dokunulduğunda sonraki hikâyeye
    geçilebilmeli.
-   Önceki bölgeye dokunulduğunda önceki hikâyeye dönülebilmeli.
-   Basılı tutma sırasında hikâye ilerlemesi duraklatılmalı.
-   Basılı tutma bırakıldığında hikâye devam etmeli.
-   Video oynatımı ile hikâye zamanlayıcısı birbiriyle uyumlu olmalı.
-   Ekranın etkileşim alanları yanıt kutusu veya butonlarla çakışmamalı.
-   Dokunma hareketleri yanlışlıkla birden fazla kez tetiklenmemeli.

### 4.6. Alt etkileşim alanı

Mevcut sistemde bulunan özellikleri koruyarak aşağıdaki işlemleri modern
biçimde sun:

-   Hikâyeye yanıt verme.
-   Mesaj gönderme.
-   Hikâyeyi beğenme.
-   Hikâyeyi paylaşma.
-   Ses açma ve kapatma.
-   Mevcut diğer hikâye etkileşimleri.

Yanıt alanı:

-   Kolay fark edilmeli.
-   Klavye açıldığında doğru konumda kalmalı.
-   Uzun metinlerde kullanılabilir olmalı.
-   Gönderim sırasında tekrar tekrar gönderimi engellemeli.
-   Başarılı gönderim sonrasında doğru geri bildirim vermeli.
-   Hata durumunda kullanıcının yazdığı metni kaybetmemeli.

### 4.7. Boş ve hata durumları

Aşağıdaki durumlar için özel ekranlar veya mesajlar oluştur:

-   Hikâye artık mevcut değil.
-   Hikâye süresi sona ermiş.
-   Medya yüklenemedi.
-   Bağlantı kesildi.
-   Kullanıcı hikâyeye erişemiyor.
-   Hikâye içeriği silinmiş.
-   Kullanıcının görüntüleyebileceği başka hikâye kalmamış.

Hata ekranları sade, anlaşılır ve mümkünse yeniden deneme seçeneği
içermeli.

------------------------------------------------------------------------

## 5. HİKÂYE SAHİBİ EKRANI --- KENDİ HİKÂYESİNİ GÖRÜNTÜLEME VE YÖNETME

Kullanıcı kendi hikâyesini açtığında, başka kullanıcıların gördüğü
izleme deneyiminden farklı olarak kendisine özel yönetim ve istatistik
alanları sunulmalı.

Bu ekran hikâye sahibinin içeriğini kontrol etmesini ve gerçek
görüntülenme bilgilerini incelemesini kolaylaştırmalı.

### 5.1. Üst alan

-   Kullanıcının kendi profil fotoğrafı.
-   Kullanıcı adı.
-   Hikâyenin paylaşılma zamanı.
-   Hikâye ilerleme göstergesi.
-   Kapatma kontrolü.
-   Mevcut hikâye yönetim seçenekleri.
-   Birden fazla hikâye varsa hikâyeler arasında gezinme.

### 5.2. Görüntülenme özeti

Hikâye sahibinin kolayca görebileceği bir istatistik alanı oluştur:

-   Toplam görüntülenme sayısı.
-   Görüntüleyen kullanıcı sayısı, mevcut veri modelinin desteklediği
    anlamıyla.
-   Görüntüleyenler listesine erişim.
-   Görüntülenme bilgisi yüklenirken yükleniyor durumu.
-   Veri bulunamadığında boş durum açıklaması.

Sayıların hangi veriyi temsil ettiği mevcut backend mantığıyla tutarlı
olmalı. Benzersiz kullanıcı sayısı ile toplam görüntülenme sayısını
birbirine karıştırma.

### 5.3. Görüntüleyenler listesi

Hikâye sahibi, hikâyesini görüntüleyen kişileri rahatça inceleyebilmeli.

Listede mevcut API'nin sağladığı gerçek bilgiler kullanılmalı:

-   Profil fotoğrafı.
-   Kullanıcı adı.
-   Varsa görüntülenme zamanı.
-   Kullanıcı profiline gitme eylemi.

Liste özellikleri:

-   Dikey kaydırma.
-   Uzun kullanıcı adları için düzgün metin düzeni.
-   Görsel yüklenemediğinde profil fotoğrafı yer tutucusu.
-   Veri yüklenirken iskelet veya yükleniyor görünümü.
-   Liste boşsa açıklayıcı boş durum.
-   API hatasında tekrar deneme.
-   Çok sayıda kullanıcı olduğunda performanslı listeleme.
-   Aynı kullanıcının yanlışlıkla birden fazla kez gösterilmesini
    önleme; ancak backend'in kayıt mantığını değiştirme.

Görüntüleyenler listesi ekranın altından açılan bir panel, uygun bir
drawer veya ayrı bir yönetim alanı olarak tasarlanabilir. Seçilen yöntem
mevcut uygulamanın teknik yapısına ve mobil kullanımına uygun olmalı.

### 5.4. Hikâye yönetim menüsü

Mevcut sistem destekliyorsa aşağıdaki işlemleri sun:

-   Hikâyeyi silme.
-   Hikâye bağlantısını paylaşma.
-   Hikâyeyi arşivleme veya arşive erişme.
-   Hikâye istatistiklerini görüntüleme.
-   Mevcut diğer hikâye yönetim seçenekleri.

Silme ve benzeri geri alınamayabilecek işlemlerde onay ekranı göster.
Onay metni hangi işlemin yapılacağını açıkça belirtmeli.

### 5.5. Yetkilendirme

-   Hikâye sahibine özel istatistikleri yalnızca yetkili kullanıcı
    görebilmeli.
-   Başka bir kullanıcının hikâye yönetim ekranına erişim engellenmeli.
-   Ön yüzde gizlemek tek başına güvenlik önlemi sayılmamalı; sunucu
    tarafı yetkilendirme korunmalı.
-   Yetkisiz API yanıtları arayüzde doğru ele alınmalı.

------------------------------------------------------------------------

## 6. HİKÂYE OLUŞTURMA VE YÜKLEME EKRANI

Hikâye oluşturma ekranı kapsamlı biçimde yenilenmeli. Kullanıcı
fotoğraf, video veya metin hikâyesi hazırlayabilmeli; içeriğini
paylaşmadan önce önizleyebilmeli ve mevcut sistemin desteklediği
düzenlemeleri yapabilmeli.

### 6.1. Başlangıç ekranı

Hikâye oluşturma ekranı açıldığında kullanıcıya açık ve anlaşılır
seçenekler sun:

-   Galeriden fotoğraf seç.
-   Galeriden video seç.
-   Metin hikâyesi oluştur.
-   Mevcut sistemde desteklenen diğer hikâye türleri.

Seçenekler birbirinden net biçimde ayrılmalı. Kullanıcı hangi işlemle
başlayacağını kolayca anlamalı.

### 6.2. Fotoğraf seçimi

-   Galeriden fotoğraf seçilebilmeli.
-   Dosya türü kontrol edilmeli.
-   Dosya boyutu mevcut sunucu sınırlarına uygun olmalı.
-   Fotoğraf seçildikten sonra önizleme gösterilmeli.
-   Kullanıcı farklı bir fotoğraf seçebilmeli.
-   İptal edildiğinde önceki ekrana doğru dönülmeli.
-   Görsel yüklenemezse anlaşılır hata mesajı verilmeli.
-   Fotoğraf oranı korunmalı.
-   Kullanıcının fotoğrafı gereksiz biçimde bozulmamalı.

### 6.3. Video seçimi

-   Galeriden video seçilebilmeli.
-   Desteklenen format ve boyut sınırları kontrol edilmeli.
-   Video önizlemesi bulunmalı.
-   Video oynatma ve duraklatma kontrolü olmalı.
-   Video süresi mevcut sistemin sınırlarıyla uyumlu olmalı.
-   Yükleme öncesinde uygun hata kontrolleri yapılmalı.
-   Yükleme sırasında ilerleme durumu gösterilmeli.
-   Yükleme başarısız olursa tekrar deneme imkânı sunulmalı.
-   Video yüklenirken ekranın donması engellenmeli.

### 6.4. Metin hikâyesi oluşturma

Kullanıcı yalnızca yazı kullanarak hikâye oluşturabilmeli.

Gerekli özellikler:

-   Geniş ve rahat bir metin yazma alanı.
-   Yazı boyutu seçenekleri.
-   Yazı hizalama seçenekleri.
-   Okunabilir yazı tipi seçenekleri.
-   Arka plan seçenekleri.
-   Metin ve arka plan arasında yeterli kontrast.
-   Metin uzunluğuna göre uygun yerleşim.
-   Gerçek zamanlı önizleme.
-   Metnin ekran sınırları içinde kalması.

Metin araçları kolay anlaşılmalı. Kullanıcı yazı yazarken araçlar metnin
okunmasını veya düzenlenmesini zorlaştırmamalı.

### 6.5. Düzenleme araçları

Mevcut altyapının desteklediği ölçüde aşağıdaki araçları ekle veya
mevcut olanları iyileştir:

-   Metin ekleme.
-   Metin düzenleme.
-   Metin boyutunu değiştirme.
-   Metin hizalama.
-   Metin konumunu değiştirme.
-   Arka plan seçme.
-   Fotoğraf veya videoyu önizleme.
-   Seçilen medyayı değiştirme.
-   Düzenlemeyi geri alma veya iptal etme.
-   Son hâli paylaşım öncesi görüntüleme.

Düzenleme araçları ekranda gereksiz kalabalık oluşturmamalı. Sık
kullanılan araçlar kolay erişilebilir, ikincil araçlar ise uygun bir
menü içinde sunulabilir.

### 6.6. Önizleme ekranı

Paylaşım öncesinde kullanıcı hikâyesinin son hâlini görebilmeli.

-   Önizleme gerçek görüntüleme ekranına mümkün olduğunca yakın olmalı.
-   Fotoğraf ve video oranları doğru gösterilmeli.
-   Metin konumları korunmalı.
-   Ekran sınırları ve güvenli alanlar hesaba katılmalı.
-   Kullanıcı düzenlemeye geri dönebilmeli.
-   Önizleme sırasında yanlışlıkla paylaşım yapılmamalı.

### 6.7. Paylaşım ve yükleme süreci

-   Paylaş butonu belirgin olmalı.
-   Paylaşım işlemi başlatıldığında yükleniyor durumu gösterilmeli.
-   Birden fazla hızlı tıklamayla aynı içeriğin tekrar tekrar
    gönderilmesi engellenmeli.
-   Yükleme yüzdesi mevcut sistem ölçebiliyorsa gösterilmeli.
-   İşlem tamamlanınca başarı bildirimi verilmeli.
-   Başarısızlıkta hata açıklaması ve tekrar deneme seçeneği sunulmalı.
-   Kullanıcının hazırladığı içerik hata durumunda gereksiz yere
    kaybolmamalı.
-   Paylaşım tamamlanmadan ekranın kapanması veya durumun kaybolması
    uygun biçimde yönetilmeli.
-   Paylaşım tamamlandığında kullanıcı hikâyeler alanına veya uygun
    mevcut akışa yönlendirilmeli.

### 6.8. Gizlilik ve paylaşım seçenekleri

Mevcut sistemde hikâye gizliliği veya hedef kitle seçimi bulunuyorsa bu
seçenekleri koru ve yeni tasarıma uygun biçimde sun.

-   Mevcut izinleri değiştirme.
-   Backend tarafından desteklenmeyen gizlilik seçenekleri ekleme.
-   Kullanıcının seçimini açık biçimde göster.
-   Varsayılan paylaşım davranışını sebepsiz değiştirme.

------------------------------------------------------------------------

## 7. TASARIM SİSTEMİ VE GÖRSEL KALİTE

Bütün hikâye ekranları Genç Sosyal'in mevcut görsel kimliğiyle uyumlu
olmalı. Tasarım modern, sade, özgün, temiz ve profesyonel görünmeli.

### 7.1. Görsel yaklaşım

-   Modern Soft UI.
-   Dengeli boşluk kullanımı.
-   Temiz yüzeyler.
-   Tutarlı köşe yuvarlaklıkları.
-   Okunaklı tipografi.
-   Anlaşılır ikonlar.
-   Kontrollü gölgeler.
-   Hafif ve akıcı animasyonlar.
-   Gereksiz görsel efektlerden kaçınma.
-   İçeriği öne çıkaran sade düzen.

### 7.2. Renkler ve temalar

-   Genç Sosyal'in mevcut renk paletini kullan.
-   Mevcut açık tema desteğini koru.
-   Mevcut koyu tema desteğini koru.
-   Renk kontrastını okunabilirlik açısından kontrol et.
-   Buton, metin, arka plan ve durum göstergelerinde tutarlılık sağla.
-   Hikâye içeriğinin kendi renkleriyle arayüzün çakışmasını önle.

### 7.3. Animasyonlar

Animasyonlar hızlı ve ölçülü olmalı:

-   Hikâye açılışında yumuşak geçiş.
-   Hikâyeler arası geçişte akıcı hareket.
-   Görüntüleyenler panelinin açılıp kapanmasında doğal geçiş.
-   Buton etkileşimlerinde küçük geri bildirimler.
-   Yükleme durumlarında tutarlı hareket.

Animasyonlar düşük performanslı cihazlarda uygulamayı yavaşlatmamalı.
Kullanıcının hareket azaltma tercihleri mevcut sistemde destekleniyorsa
bunlara uyulmalı.

### 7.4. Erişilebilirlik

-   Dokunma alanları yeterli büyüklükte olmalı.
-   İkonların ne yaptığı anlaşılır olmalı.
-   Ekran okuyucu etiketleri gerekli kontrollere eklenmeli.
-   Renk tek başına durum anlatmak için kullanılmamalı.
-   Metinler yeterli kontrasta sahip olmalı.
-   Klavye ile erişim gereken alanlar çalışmalı.
-   Odak göstergeleri görünür olmalı.

------------------------------------------------------------------------

## 8. MOBİL, TABLET VE MASAÜSTÜ UYUMLULUĞU

Hikâye sistemi öncelikle mobil kullanım düşünülerek tasarlanmalı; ancak
farklı ekran boyutlarında da düzgün çalışmalı.

### Mobil

-   Hikâye görüntüleme alanı ekranı verimli kullanmalı.
-   Kontroller tek elle erişilebilir olmalı.
-   Alt panel klavyeyle çakışmamalı.
-   Galeri seçimi cihazın mevcut medya seçme mekanizmasıyla uyumlu
    olmalı.
-   Ekran çentiği ve güvenli alanlar dikkate alınmalı.
-   Küçük ekranlarda butonlar üst üste binmemeli.

### Tablet

-   Görüntüleme alanı orantılı kalmalı.
-   Gereksiz geniş boşluklar oluşmamalı.
-   Görüntüleyenler listesi okunabilir olmalı.
-   Düzenleme araçları uygun biçimde yerleşmeli.

### Masaüstü

-   Hikâye içeriği uygun bir görüntüleme alanında sunulmalı.
-   Gereksiz biçimde tüm ekranı kaplayan kontrol kalabalığı
    oluşturulmamalı.
-   Klavye ve fare etkileşimleri düzgün çalışmalı.
-   Görüntüleyenler listesi ve yönetim araçları kolay kullanılmalı.
-   Pencere boyutu değiştiğinde düzen bozulmamalı.

------------------------------------------------------------------------

## 9. TEKNİK MİMARİ VE KOD KALİTESİ

Mevcut projenin kullandığı teknoloji ve kod standartlarıyla uyumlu
çalış. Projede hangi framework, bileşen yapısı ve stil yaklaşımı
kullanılıyorsa öncelikle onları takip et.

### 9.1. Bileşen sınırları

Hikâye sistemini kendi içinde düzenli ve bakımı kolay bileşenlere ayır.
Örnek sorumluluklar:

-   Hikâye satırı.
-   Hikâye kartı.
-   Hikâye görüntüleyici.
-   Hikâye ilerleme göstergesi.
-   Hikâye medya görüntüleyicisi.
-   Hikâye sahibi yönetim alanı.
-   Görüntüleyenler listesi.
-   Hikâye oluşturma ekranı.
-   Medya seçici.
-   Metin hikâyesi düzenleyicisi.
-   Önizleme alanı.
-   Yükleme durumu.

Bu isimler mevcut proje yapısına göre uyarlanabilir. Gereksiz yere çok
sayıda küçük bileşen üretme; sorumlulukları mantıklı biçimde ayır.

### 9.2. Durum yönetimi

-   Açık olan hikâye doğru kullanıcı ve hikâye kaydıyla eşleşmeli.
-   Hikâyeler arasında geçişte önceki durum temizlenmeli.
-   Zamanlayıcılar ekran kapandığında temizlenmeli.
-   Medya oynatıcıları gerektiğinde durdurulmalı.
-   Panel açılıp kapandığında ana görüntüleyici durumu bozulmamalı.
-   Yükleme durumu ve hata durumu ayrı yönetilmeli.
-   Hızlı kullanıcı etkileşimleri tutarlı sonuç vermeli.

### 9.3. API ve veri güvenliği

-   Mevcut API uç noktalarını incelemeden değiştirme.
-   Mevcut istek ve yanıt formatlarını koru.
-   Kimlik doğrulama başlıklarını ve oturum yönetimini bozma.
-   Sunucu tarafı yetkilendirmeyi koru.
-   Hikâye sahibine özel bilgileri yetkisiz kullanıcılara açma.
-   Medya dosyalarının mevcut doğrulama kurallarını koru.
-   Dosya boyutu ve türü kontrollerini hem uygun istemci hem sunucu
    katmanında uygula.
-   Kullanıcı girdilerini güvenli biçimde işle.
-   Hata mesajlarında hassas teknik bilgileri açığa çıkarma.

### 9.4. Performans

-   Hikâye listelerinde gereksiz yeniden render işlemlerini azalt.
-   Görselleri uygun boyutta yükle.
-   Büyük medya dosyalarının arayüzü kilitlemesini önle.
-   Liste uzadığında performanslı görüntüleme yöntemi kullan.
-   Hikâye geçişlerinde gereksiz API istekleri oluşturma.
-   Kullanılmayan medya kaynaklarını temizle.
-   Yükleme ve görüntüleme durumlarını kullanıcıya anlaşılır biçimde
    göster.

### 9.5. Veri bütünlüğü

-   Mevcut hikâye kayıtlarını koru.
-   Mevcut görüntülenme kayıtlarını koru.
-   Mevcut kullanıcı ilişkilerini koru.
-   Hikâyelerin sona erme mantığını koru.
-   Gerçek veriler yerine sabit örnek veriler kullanma.
-   Görüntülenme sayısını yalnızca gerçek sistem kayıtlarından üret.
-   API yanıtı boşsa sahte kullanıcılarla listeyi doldurma.
-   Veritabanı değişikliği zorunlu değilse migration oluşturma.

------------------------------------------------------------------------

## 10. HATA YÖNETİMİ VE KULLANICI GERİ BİLDİRİMİ

Her önemli işlemde kullanıcıya anlaşılır geri bildirim ver.

Kontrol edilmesi gereken durumlar:

-   Hikâyeler yükleniyor.
-   Hikâye bulunamadı.
-   Hikâye süresi sona erdi.
-   Görüntüleyenler yükleniyor.
-   Görüntüleyenler listesi boş.
-   Medya seçilmedi.
-   Dosya türü desteklenmiyor.
-   Dosya boyutu sınırı aşıldı.
-   Medya yükleniyor.
-   Medya yüklemesi başarısız.
-   Hikâye paylaşımı başarılı.
-   Hikâye paylaşımı başarısız.
-   Hikâye silme işlemi bekliyor.
-   Hikâye silindi.
-   Yetkisiz erişim denemesi.
-   Ağ bağlantısı kesildi.

Hata mesajları teknik jargon içermemeli. Kullanıcıya ne olduğunu ve
mümkünse ne yapabileceğini açıklamalı.

------------------------------------------------------------------------

## 11. TEST PLANI

Geliştirme tamamlandığında yalnızca ekranın açılmasını değil, gerçek
işlevleri de test et.

### 11.1. Hikâye alanı

-   Hikâye alanı önceki hâline göre belirgin biçimde büyümüş mü?
-   Kartlar doğru boyutta mı?
-   Profil fotoğrafları düzgün görünüyor mu?
-   Uzun kullanıcı adları tasarımı bozmuyor mu?
-   Yatay kaydırma çalışıyor mu?
-   Kendi hikâyeni ekleme kartı doğru çalışıyor mu?
-   Görüntülenmiş ve yeni hikâyeler ayırt ediliyor mu?

### 11.2. İzleyici ekranı

-   Başka kullanıcının hikâyesi açılıyor mu?
-   Fotoğraf doğru görüntüleniyor mu?
-   Video doğru oynatılıyor mu?
-   İlerleme çubuğu doğru ilerliyor mu?
-   Önceki ve sonraki hikâyeye geçiş çalışıyor mu?
-   Basılı tutma duraklatıyor mu?
-   Yanıt gönderilebiliyor mu?
-   Beğeni işlemi çalışıyor mu?
-   Ses kontrolü çalışıyor mu?
-   Ekran kapandığında medya duruyor mu?

### 11.3. Hikâye sahibi ekranı

-   Kullanıcı kendi hikâyesini açabiliyor mu?
-   Gerçek görüntülenme sayısı gösteriliyor mu?
-   Gerçek görüntüleyenler listeleniyor mu?
-   Liste doğru kullanıcıları gösteriyor mu?
-   Profil bağlantıları çalışıyor mu?
-   Hikâye yönetim işlemleri doğru çalışıyor mu?
-   Yetkisiz kullanıcılar özel bilgilere erişemiyor mu?

### 11.4. Hikâye oluşturma

-   Galeriden fotoğraf seçilebiliyor mu?
-   Galeriden video seçilebiliyor mu?
-   Metin hikâyesi oluşturulabiliyor mu?
-   Metin düzenleme araçları çalışıyor mu?
-   Önizleme doğru mu?
-   Yükleme ilerlemesi gösteriliyor mu?
-   Başarılı paylaşım sonrası hikâye listede görünüyor mu?
-   Hata durumunda tekrar deneme çalışıyor mu?
-   Aynı içerik yanlışlıkla birden fazla kez gönderilmiyor mu?

### 11.5. Regresyon testleri

Aşağıdakilerin değişmeden çalıştığını doğrula:

-   Ana sayfanın hikâyeler dışındaki içerikleri.
-   Alt navigasyon menüsü.
-   Üst navigasyon menüsü.
-   Profil sayfaları.
-   Keşfet.
-   Mesajlaşma.
-   Bildirimler.
-   Topluluklar.
-   Projeler.
-   Genç AI.
-   Diğer mevcut modüller.
-   Oturum açma ve kullanıcı kimlik doğrulama.
-   Açık ve koyu tema.

------------------------------------------------------------------------

## 12. KABUL KRİTERLERİ

Görev ancak aşağıdaki koşullar sağlandığında tamamlanmış sayılır:

1.  Hikâyeler alanı belirgin biçimde büyütülmüş olmalı.
2.  Hikâye kartları modern ve rahat kullanılabilir olmalı.
3.  İzleyici ekranı baştan sona yenilenmiş olmalı.
4.  Hikâye sahibi ekranı ayrı ihtiyaçlara göre yenilenmiş olmalı.
5.  Gerçek görüntülenme bilgileri ve görüntüleyenler listesi çalışmalı.
6.  Hikâye yükleme ekranı baştan sona yenilenmiş olmalı.
7.  Fotoğraf, video ve metin hikâyesi akışları mevcut sistemin
    desteklediği ölçüde çalışmalı.
8.  Mevcut API bağlantıları korunmalı.
9.  Mevcut hikâye kayıtları ve kullanıcı verileri korunmalı.
10. Mobil, tablet ve masaüstü görünümü kontrol edilmiş olmalı.
11. Açık ve koyu tema uyumlu olmalı.
12. Ana sayfanın hikâyeler dışındaki alanları değiştirilmemiş olmalı.
13. Alt menü ve üst menü değiştirilmemiş olmalı.
14. Diğer modüllerde regresyon oluşmamış olmalı.
15. Konsolda, ağ isteklerinde ve sunucu tarafında yeni hata
    bırakılmamalı.

------------------------------------------------------------------------

## 13. SON VE EN ÖNEMLİ TALİMAT

Bu görevde öncelik yalnızca hikâye sistemidir.

**Hikâyeler alanını sayfada belirgin şekilde büyüt.** Hikâye izleyen
kullanıcı, kendi hikâyesini yöneten kullanıcı ve yeni hikâye yükleyen
kullanıcı için ayrı ihtiyaçları karşılayan üç kapsamlı deneyim oluştur.

Tasarım yalnızca güzel görünmemeli; gerçek verilerle çalışan, hızlı,
güvenilir, mobil uyumlu ve mevcut sisteme entegre olmalıdır.

Ana sayfanın genel tasarımına müdahale etme. Alt menüyü, üst menüyü,
diğer modülleri veya sayfa yönlendirmelerini değiştirme. Hikâyeler
alanının boyutu ve hikâyeye ait ekranlar dışında hiçbir alanı yeniden
tasarlama.

Önce mevcut kodu incele. Sonra değişiklikleri küçük ve kontrollü
adımlarla uygula. Geliştirme sonunda yukarıdaki testleri gerçekleştir,
oluşan hataları gider ve tamamlanan işleri kısa bir teknik özetle
bildir.

**Yalnızca hikâye alanı, hikâye görüntüleme, hikâye sahibi yönetimi ve
hikâye yükleme deneyimi üzerinde çalış.**
