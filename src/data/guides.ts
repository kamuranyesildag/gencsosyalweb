export interface GuideFaqItem {
  question: string;
  answer: string;
}

export interface GuideSection {
  heading: string;
  paragraphs: string[];
  steps?: string[];
}

export interface GuideInternalLink {
  label: string;
  href: string;
  description: string;
}

export interface GuideArticle {
  slug: string;
  title: string;
  seoTitle: string;
  metaDescription: string;
  keywords: string;
  category: string;
  readTimeMinutes: number;
  datePublished: string;
  dateModified: string;
  authorName: string;
  authorRole: string;
  directAnswer: string;
  keyFacts: string[];
  sections: GuideSection[];
  internalLinks: GuideInternalLink[];
  faqs: GuideFaqItem[];
}

export interface PlatformFactItem {
  label: string;
  value: string;
  detail: string;
}

export const PLATFORM_PUBLISHED_ISO = "2026-01-15T09:00:00+03:00";
export const PLATFORM_MODIFIED_ISO = "2026-06-15T12:00:00+03:00";
export const PLATFORM_MODIFIED_DATE = "2026-06-15";

export const PLATFORM_FACTS: PlatformFactItem[] = [
  {
    label: "Üyelik ve Mavi Tik Ücreti",
    value: "0 TL (Tamamen Ücretsiz)",
    detail:
      "Kayıt, gönderi paylaşımı, proje vitrini, topluluk kurma, takım yönetimi, Genç AI ve Mavi Tik doğrulama başvuruları 0 TL'dir.",
  },
  {
    label: "Yaş Sınırı ve Çocuk Güvenliği",
    value: "15+ Yaş · 10 Ekim 2026 Uyumlu",
    detail:
      "15 yaş altı kayıt engellenir; 15–18 yaş arası hesaplar için 10 Ekim 2026 çocuk güvenliği düzenlemesine uygun koruma katmanları aktiftir.",
  },
  {
    label: "Coğrafi Kapsam ve Dil",
    value: "81 İl · %100 Türkçe",
    detail:
      "Bitlis / Türkiye merkezli geliştirme ekibi tarafından Türkiye'nin 81 ilindeki lise, üniversite ve genç üreticiler için tamamen Türkçe tasarlanmıştır.",
  },
  {
    label: "Medya Yükleme Limitleri",
    value: "15 MB Görsel · 100 MB Video · 60 MB Hikâye",
    detail:
      "Akışta ve Scroll alanında 15 MB'a kadar yüksek çözünürlüklü görseller, 100 MB'a kadar yatay/dikey videolar ve 60 MB'a kadar hikâyeler paylaşılır.",
  },
  {
    label: "Müzik Önizleme Entegrasyonu",
    value: "5–30 Saniye Apple Music / iTunes",
    detail:
      "Gönderi ve hikâyelere Apple Music / iTunes Search API üzerinden 5 ile 30 saniye arasında lisanslı önizleme klipleri eklenebilir.",
  },
  {
    label: "Hikâyeler ve Öne Çıkanlar",
    value: "24 Saat Hikâye · Kalıcı Highlights",
    detail:
      "Günlük paylaşımlar 24 saat boyunca görünür; önemli duyuru ve proje kesitleri profilde kalıcı Öne Çıkanlar (Highlights) klasörlerinde arşivlenir.",
  },
  {
    label: "Mavi Tik Doğrulama Sistemi",
    value: "7 Kriter · 5 Kategori",
    detail:
      "Genç Geliştirici, Topluluk Lideri, İçerik Üreticisi, TEKNOFEST/Yarışma Takımı ve Resmî Kuruluş olmak üzere 5 kategoride 7 şeffaf kriterle verilir.",
  },
  {
    label: "Genç AI (Huwen) Profilleri",
    value: "2 Profil (Huwen 1.1 & 1.9) · 4 Mod",
    detail:
      "Hızlı yanıt için Huwen 1.1, derin teknik analiz için Huwen 1.9; Genel, Yaratıcı Yazar, Kod & Teknoloji ve Ders & Özet olmak üzere 4 uzman mod sunar.",
  },
  {
    label: "Genç Quiz Canlı Odalar",
    value: "2–50 Oyuncu · 10–60 sn/Soru",
    detail:
      "WebSocket tabanlı canlı bilgi yarışması odalarında 2 ile 50 katılımcı, soru başına 10–60 saniye süreyle gerçek zamanlı liderlik tablosunda yarışır.",
  },
  {
    label: "19 Mayıs Gençlik Ligi",
    value: "1v1 Bilgi Düellosu · Sezonluk Arşiv",
    detail:
      "19 Mayıs Atatürk'ü Anma, Gençlik ve Spor Bayramı ruhuyla düzenlenen 1v1 eşleşmeler, sezon puanlaması ve kalıcı dijital rozetler sunar.",
  },
  {
    label: "Güvenlik ve Şifreleme",
    value: "AES-256-GCM · Argon2id · TOTP 2FA",
    detail:
      "Parolalar Argon2id ile özetlenir, hassas veriler AES-256-GCM ile şifrelenir; TOTP iki aşamalı doğrulama ve Cloudflare Turnstile bot koruması standarttır.",
  },
  {
    label: "Hukuki Uyum ve Veri Koruma",
    value: "6698 Sayılı KVKK · 5651 Uyumlu",
    detail:
      "Açık KVKK Aydınlatma Metni, Gizlilik Politikası ve şeffaf denetim süreçleriyle kullanıcı verileri Türkiye mevzuatına uygun şekilde korunur.",
  },
];

export const HOME_FAQS: GuideFaqItem[] = [
  {
    question: "Genç Sosyal nedir ve kimler kullanabilir?",
    answer:
      "Genç Sosyal, Türkiye'nin 81 ilindeki 15 yaş ve üzeri lise öğrencileri, üniversiteliler, yazılımcılar, tasarımcılar ve genç üreticiler için geliştirilmiş ücretsiz ve %100 Türkçe sosyal ağ platformudur. Akış, Scroll kısa videoları, proje vitrini, topluluklar, TEKNOFEST takımları, Genç Quiz ve Genç AI (Huwen) araçlarını tek çatı altında sunar.",
  },
  {
    question: "Genç Sosyal ücretli mi, Mavi Tik nasıl alınır?",
    answer:
      "Hayır, Genç Sosyal'de üyelik, proje paylaşımı, takım kurma, Genç AI kullanımı ve Mavi Tik doğrulaması tamamen 0 TL'dir. Mavi Tik satın alınmaz; 5 doğrulama kategorisinde (Geliştirici, Topluluk Lideri, İçerik Üreticisi, TEKNOFEST Takımı ve Resmî Hesap) belirlenen 7 şeffaf aktiflik ve özgünlük kriterini karşılayan hesaplara ücretsiz tanımlanır.",
  },
  {
    question: "Genç AI (Huwen 1.1 ve 1.9) nedir, nasıl kullanılır?",
    answer:
      "Genç AI, Genç Sosyal'e yerleşik Türkçe yapay zekâ asistanıdır. Günlük sorular ve hızlı taslaklar için Huwen 1.1, kodlama, algoritma, proje mimarisi ve derin metin analizi için Huwen 1.9 profili çalışır. Hem /ai adresinde tam ekran sohbet uygulaması olarak hem de gönderi oluşturma ekranında satır içi metin ve etiket asistanı olarak kullanılabilir.",
  },
  {
    question: "TEKNOFEST ve yazılım takımı nasıl kurulur?",
    answer:
      "Genç Sosyal hesabınızla /teams sayfasına girerek 2 dakika içinde açık veya onaylı bir yarışma takımı oluşturabilirsiniz. Takım kategorisi (İHA, Roket, Yapay Zekâ, Yazılım, Robotik vb.), maksimum üye sayısı ve aranan roller belirtilir; adaylar başvuru yapar ve kaptan panelinden güvenli ekip içi iletişim yönetilir.",
  },
  {
    question: "Genç Sosyal'de 15 yaş altı çocuk güvenliği ve KVKK nasıl uygulanır?",
    answer:
      "Genç Sosyal 15 yaş altı kullanıcı kaydını engeller ve 15–18 yaş arası genç hesaplar için 10 Ekim 2026 çocuk güvenliği düzenlemesiyle uyumlu koruma önlemleri uygular. Tüm kişisel veriler 6698 sayılı KVKK kapsamında işlenir; parolalar Argon2id, hassas oturum ve kayıtlar AES-256-GCM ve TOTP 2FA ile korunur.",
  },
  {
    question: "Projelerimi ve öğrenci portföyümü nasıl paylaşabilirim?",
    answer:
      "Giriş yaptıktan sonra /projects bölümünden projenizin başlığını, teknik özetini, kategorisini, GitHub veya canlı demo bağlantısını ve kapak görselini ekleyerek kalıcı bir proje kartı yayınlayabilirsiniz. Yayınlanan projeler profilinizde vitrin olarak sergilenir ve arama motorları tarafından doğrudan indekslenebilir.",
  },
];

export const GUIDES: GuideArticle[] = [
  {
    slug: "turkiye-genclik-sosyal-agi-genc-sosyal",
    title: "Türkiye'nin Gençlik Sosyal Ağı: Genç Sosyal Nedir, Nasıl Çalışır?",
    seoTitle: "Türkiye'nin Gençlik Sosyal Ağı: Genç Sosyal Nedir? | Rehber",
    metaDescription:
      "Türkiye'nin 81 ilindeki genç üreticiler için geliştirilen Genç Sosyal nedir? 0 TL üyelik, Genç AI (Huwen), proje vitrini, TEKNOFEST takımları, Genç Quiz ve KVKK rehberi.",
    keywords:
      "türkiye gençlik sosyal ağı, genç sosyal nedir, yerli sosyal medya platformu, genç geliştirici ağı, genç sosyal rehber",
    category: "Platform Rehberi",
    readTimeMinutes: 5,
    datePublished: "2026-04-10",
    dateModified: PLATFORM_MODIFIED_DATE,
    authorName: "Genç Sosyal Editör Ekibi",
    authorRole: "Platform Editör ve Geliştirme Ekibi · Bitlis, Türkiye",
    directAnswer:
      "Genç Sosyal, Türkiye'nin 81 ilindeki 15 yaş ve üzeri öğrenciler, yazılımcılar, tasarımcılar ve üretken gençler için Bitlis / Türkiye merkezli ekip tarafından geliştirilen 0 TL ücretli ve %100 Türkçe sosyal ağ platformudur. Sosyal akış, kısa video (Scroll), proje vitrini, topluluklar, TEKNOFEST takımları, Genç Quiz ve Genç AI (Huwen 1.1 & 1.9) modüllerini tek güvenli hesapta birleştirir.",
    keyFacts: [
      "0 TL üyelik, 0 TL proje sergileme ve 0 TL Mavi Tik doğrulama modeli",
      "15+ yaş politikası ve 10 Ekim 2026 çocuk güvenliği standartlarına tam uyum",
      "15 MB görsel, 100 MB video ve 60 MB hikâye desteği + 5–30 saniye Apple Music önizleme",
      "Argon2id parola özetleme, AES-256-GCM şifreleme, TOTP 2FA ve 6698 sayılı KVKK güvencesi",
      "Tek oturum (Genç One) ile Sosyal Akış, Genç AI (/ai), Projeler (/projects) ve Takımlar (/teams)",
    ],
    sections: [
      {
        heading: "Genç Sosyal Neden Kuruldu ve Geleneksel Sosyal Ağlardan Farkı Nedir?",
        paragraphs: [
          "Küresel sosyal medya platformları çoğu zaman yalnızca tüketim odaklı algoritmalarla çalışır; yazılım geliştiren, tasarım üreten, akademik araştırma yapan veya TEKNOFEST gibi ulusal teknoloji yarışmalarına hazırlanan gençlerin görünür olmasını zorlaştırır. Genç Sosyal, 2026 yılında bu boşluğu kapatmak amacıyla tamamen üretim, iş birliği ve güvenli sosyalleşme ekseninde tasarlandı.",
          "Platformda algoritmik gürültü yerine ilgi alanına dayalı keşif öne çıkar. Bir kullanıcı ana akışta güncel teknoloji ve kampüs paylaşımlarını takip ederken aynı profil üzerinden açık kaynak kodlu projelerini sergileyebilir, kendi üniversite kulübü için bir topluluk kurabilir veya yarışma takımı ilanı açabilir. Tüm bu modüller ayrı uygulamalar indirmenize gerek kalmadan tek bir Genç One oturumuyla web ve Android üzerinde senkronize çalışır.",
        ],
      },
      {
        heading: "Genç Sosyal'in 8 Temel Modülü ve Somut Teknik Özellikleri",
        paragraphs: [
          "Genç Sosyal yalnızca kısa metin paylaşımlarından ibaret değildir; genç bir üreticinin hem sosyalleşme hem de kariyer hazırlığı sırasında ihtiyaç duyduğu 8 çekirdek modülü barındırır. Her modül, öğrenciler için ücretsiz (0 TL) erişim ilkesiyle sunulur ve gereksiz abonelik duvarları içermez.",
          "Medya tarafında kullanıcılar gönderilerine 15 MB'a kadar yüksek kaliteli görsel ve 100 MB'a kadar yatay ya da dikey video ekleyebilir. Kısa dikey video deneyimi arayanlar için Scroll akışı, günlük anlarını paylaşmak isteyenler için ise 24 saat süreli hikâyeler (60 MB limit) ve profilde kalıcı olarak saklanabilen Öne Çıkanlar (Highlights) bulunur. Ayrıca gönderi ve hikâyelere iTunes / Apple Music altyapısı üzerinden 5 ile 30 saniye arasında müzik önizlemeleri eklenebilir.",
        ],
        steps: [
          "Ana Akış ve Keşfet (/explore): Etiketler (#yazilim, #teknofest, #yapayzeka), anketler ve alıntı gönderilerle gündemi takip edin.",
          "Scroll (/scroll): Kısa dikey teknoloji, kampüs, yazılım ipuçları ve proje tanıtım videolarını izleyin.",
          "Proje Vitrini (/projects): GitHub deposu, canlı demo linki, kapak görseli ve kategori etiketleriyle kalıcı portföy kartları yayınlayın.",
          "Topluluklar (/communities): Yazılım, tasarım, robotik, girişimcilik ve üniversite kulüpleri için moderasyonlu grup alanları kurun.",
          "Takımlar (/teams) ve TEKNOFEST Köşesi (/teknofest): Yarışma takımları kurun, rol bazlı ekip arkadaşı bulun ve festival arşivine katılın.",
          "Genç AI (/ai): Huwen 1.1 (hızlı) ve Huwen 1.9 (derin) modelleriyle 4 farklı modda Türkçe yapay zekâ desteği alın.",
          "Genç Quiz (/quiz) ve 19 Mayıs Gençlik Ligi (/youth-league): 2–50 oyunculu canlı bilgi yarışmalarına ve 1v1 sezon düellolarına katılın.",
          "Ücretsiz Mavi Tik Sistemi: 5 farklı üretici kategorisinde 7 şeffaf kriteri tamamlayarak 0 TL ücretle doğrulanmış rozet kazanın.",
        ],
      },
      {
        heading: "Güvenlik, 15+ Yaş Politikası ve 6698 Sayılı KVKK Yaklaşımı",
        paragraphs: [
          "Gençlere yönelik bir platformda teknik güvenlik ve hukuki şeffaflık en az ürün özellikleri kadar kritiktir. Genç Sosyal, 15 yaş altı kullanıcıların kayıt olmasını teknik kontrollerle engeller ve 15–18 yaş aralığındaki genç kullanıcılar için 10 Ekim 2026 çocuk güvenliği düzenlemesine uyumlu koruyucu varsayılan ayarlar uygular.",
          "Altyapı katmanında kullanıcı parolaları modern Argon2id algoritmasıyla özetlenir; hassas alanlar AES-256-GCM ile şifrelenir. İki aşamalı kimlik doğrulama (TOTP 2FA) tüm hesaplara açıktır ve form girişleri Cloudflare Turnstile bot korumasıyla güvence altına alınır. Kişisel verilerin işlenme amaçları, saklama süreleri ve kullanıcı hakları 6698 sayılı KVKK Aydınlatma Metni ve Gizlilik Politikası sayfalarında açıkça yayımlanır.",
        ],
      },
      {
        heading: "Genç Sosyal'e 3 Adımda Başlangıç",
        paragraphs: [
          "Platformu keşfetmek için giriş yapmanız zorunlu değildir; Keşfet, Projeler, Topluluklar, Takımlar ve Rehber Merkezi herkese açıktır. Kendi profilinizi oluşturup üretime katılmak ise yaklaşık 2 dakika sürer.",
        ],
        steps: [
          "1. Hesap Oluşturun (/register): Kullanıcı adınızı seçin, yaş doğrulamasını tamamlayın ve Cloudflare Turnstile adımını geçerek ücretsiz hesabınızı açın.",
          "2. Profilinizi ve İlgi Alanlarınızı Tanımlayın: Biyografinizi, okul veya uzmanlık alanınızı ekleyin; en az 2 topluluğa katılarak akışınızı kişiselleştirin.",
          "3. İlk Üretiminizi Yayınlayın: Bir proje kartı ekleyin, ilk gönderinizi Genç AI yazım yardımcısıyla düzenleyin veya açık bir TEKNOFEST takımına başvurun.",
        ],
      },
    ],
    internalLinks: [
      { label: "Ücretsiz Hesap Oluştur", href: "/register", description: "2 dakikada Genç One hesabınızı açın." },
      { label: "Proje Vitrini", href: "/projects", description: "Genç geliştiricilerin açık projelerini inceleyin." },
      { label: "Genç AI (Huwen)", href: "/ai", description: "Huwen 1.1 ve 1.9 ile hemen üretmeye başlayın." },
      { label: "KVKK Aydınlatma Metni", href: "/kvkk", description: "6698 sayılı KVKK kapsamındaki haklarınızı okuyun." },
    ],
    faqs: [
      {
        question: "Genç Sosyal tamamen ücretsiz mi?",
        answer:
          "Evet. Üyelik, gönderi ve video paylaşımı, proje portföyü oluşturma, topluluk/takım yönetimi, Genç Quiz odaları, Genç AI kullanımı ve Mavi Tik doğrulama başvuruları 0 TL'dir.",
      },
      {
        question: "Genç Sosyal kaç yaşından itibaren kullanılabilir?",
        answer:
          "Platform 15 yaş ve üzeri kullanıcılar için açıktır. 15 yaş altı kayıtlar engellenir ve 15–18 yaş arası hesaplarda ek çocuk güvenliği korumaları uygulanır.",
      },
      {
        question: "Genç Sosyal mobil uygulaması var mı?",
        answer:
          "Genç Sosyal tüm modern mobil tarayıcılarda PWA desteğiyle hızlı çalışır ve Android ekosistemiyle uyumlu Genç One tek oturum altyapısına sahiptir.",
      },
      {
        question: "Hesabımı arama motorlarına kapatabilir miyim?",
        answer:
          "Evet. Ayarlar bölümünden hesabınızı gizliye alabilir veya arama motoru indeksleme tercihini kapatarak profilinizin Google gibi arama motorlarında listelenmesini engelleyebilirsiniz.",
      },
    ],
  },
  {
    slug: "teknofest-takimi-nasil-kurulur",
    title: "TEKNOFEST Takımı Nasıl Kurulur? Ekip Bulma ve Başvuru Rehberi (2026)",
    seoTitle: "TEKNOFEST Takımı Nasıl Kurulur? Ekip Bulma Rehberi | Genç Sosyal",
    metaDescription:
      "2026 TEKNOFEST takımı nasıl kurulur? İHA, Roket, Yapay Zekâ ve Yazılım kategorilerinde doğru rol dağılımı, ekip arkadaşı bulma ve Genç Sosyal Takımlar modülü rehberi.",
    keywords:
      "teknofest takımı nasıl kurulur, teknofest ekip arkadaşı bulma, teknofest 2026 şanlıurfa, öğrenci yarışma takımı, genç sosyal takımlar",
    category: "TEKNOFEST & Yarışmalar",
    readTimeMinutes: 6,
    datePublished: "2026-04-14",
    dateModified: PLATFORM_MODIFIED_DATE,
    authorName: "Genç Sosyal Editör Ekibi",
    authorRole: "Platform Editör ve Geliştirme Ekibi · Bitlis, Türkiye",
    directAnswer:
      "Bir TEKNOFEST takımı kurmak için önce yarışma kategorisi (İHA, Roket, Yapay Zekâ, Biyoteknoloji, Eğitim Teknolojileri vb.) ve eğitim seviyesi belirlenir; ardından yazılım, mekanik, elektronik ve raporlama rollerini üstlenecek 2 ile 10 kişilik dengeli bir ekip oluşturulur. Genç Sosyal Takımlar (/teams) modülü ile 2 dakikada ücretsiz takım ilanı açıp Türkiye'nin 81 ilinden gönüllü öğrenci arkadaşları bulabilirsiniz.",
    keyFacts: [
      "TEKNOFEST 2026 ana festival dönemi: 30 Eylül – 4 Ekim 2026 (Şanlıurfa GAP Havalimanı)",
      "Tipik yarışma takımı büyüklüğü: Kategoriye göre 2–10 üye + 1 akademik danışman",
      "Genç Sosyal /teams modülünde takım oluşturma, başvuru yönetimi ve rol ilanı 0 TL",
      "Başarılı takımların en kritik 4 rolü: Yazılım/AI, Elektronik/Gömülü, Mekanik/CAD ve Raporlama/Sunum",
      "TEKNOFEST Takımı kategorisinde Mavi Tik doğrulaması için ücretsiz başvuru imkânı",
    ],
    sections: [
      {
        heading: "Doğru TEKNOFEST Kategorisini Seçmek Neden İlk Adımdır?",
        paragraphs: [
          "TEKNOFEST bünyesinde her yıl 40'tan fazla teknoloji yarışması düzenlenir; ancak birçok öğrenci ekibi ilk aşamada elindeki yetkinliklere uymayan çok yüksek bütçeli bir kategori seçtiği için rapor aşamasında tıkanır. Başarılı bir takım kurmanın ilk kuralı, ekibin elindeki yazılım, donanım, laboratuvar ve bütçe imkânlarıyla gerçekçi biçimde örtüşen kategoriyi seçmektir.",
          "Yazılım ağırlıklı bir ekipseniz Türkçe Doğal Dil İşleme, Sağlıkta Yapay Zekâ, Eğitim Teknolojileri, Finansal Teknolojiler veya Turizm Teknolojileri kategorileri yüksek donanım maliyeti gerektirmeden güçlü prototipler üretmenizi sağlar. Atölye ve 3B yazıcı erişiminiz varsa İnsansız Hava Araçları (İHA), Savaşan İHA, İnsansız Su Altı Sistemleri, Roket veya Robotaksi kategorileri idealdir.",
        ],
      },
      {
        heading: "Dengeli Bir Yarışma Takımında Olması Gereken 5 Temel Rol",
        paragraphs: [
          "Yalnızca aynı alandan 5 arkadaşın bir araya geldiği ekipler, Ön Tasarım Raporu (ÖTR) ve Kritik Tasarım Raporu (KTR) dönemlerinde ciddi zaman kaybı yaşar. Her üyenin sorumluluğu başlangıçta yazılı olarak netleştirilmeli ve haftalık teslim hedefleri belirlenmelidir.",
        ],
        steps: [
          "1. Takım Kaptanı ve Proje Yöneticisi: Takvim, şartname uyumu, danışman iletişimi ve KYS (Kurumsal Yönetim Sistemi) başvuru takibini yürütür.",
          "2. Yazılım ve Yapay Zekâ Geliştiricisi: Görüntü işleme, gömülü yazılım, yer kontrol istasyonu arayüzü veya web/mobil uygulama katmanını geliştirir.",
          "3. Elektronik ve Aviyonik Sorumlusu: PCB tasarımı, sensör entegrasyonu, batarya güç bütçesi ve telemetri haberleşmesini kurar.",
          "4. Mekanik ve CAD Tasarımcısı: Gövde mukavemeti, 3B modelleme, ağırlık merkezi hesabı ve prototip üretimini üstlenir.",
          "5. Teknik Raporlama ve Sunum Sorumlusu: Şartname puanlama rubriğine göre ÖTR/KTR metinlerini, maliyet tablolarını ve jürilik sunumunu hazırlar.",
        ],
      },
      {
        heading: "Genç Sosyal Takımlar (/teams) ile Ekip Arkadaşı Nasıl Bulunur?",
        paragraphs: [
          "Kendi okulunuzda tüm teknik rolleri tek başına doldurmak her zaman mümkün olmaz. Genç Sosyal'in /teams modülü, 81 ilden aynı yarışmaya hazırlanan lise ve üniversite öğrencilerini güvenli bir ortamda buluşturmak için tasarlandı. Üstelik yarışma sürecindeki ilerlemenizi Genç Sosyal Proje Vitrini (/projects) ve TEKNOFEST Köşesi (/teknofest) üzerinden belgeleyerek jüri ve sponsor ilgisi kazanabilirsiniz.",
        ],
        steps: [
          "1. /teams sayfasında 'Yeni Takım Oluştur' butonuna tıklayın ve takım adınızı, yarışma kategorinizi ve hedef yılınızı (2026) girin.",
          "2. Takım açıklamanızda aradığınız somut becerileri belirtin (örneğin: Python/OpenCV bilen 1 üye, SolidWorks bilen 1 mekanik tasarımcı).",
          "3. Maksimum üye sayısını ve görünürlük ayarını (Herkese Açık veya Onaylı Başvuru) seçin.",
          "4. Gelen başvuruları adayların Genç Sosyal profillerindeki önceki projelerine (/projects) bakarak değerlendirin ve uygun adayları ekibe onaylayın.",
          "5. Takımınız kurulduğunda Genç AI (Huwen 1.9) ile şartname analizi yapın, rapor taslaklarınızı kontrol edin ve görev dağılımı çıkarın.",
        ],
      },
      {
        heading: "Ön Tasarım (ÖTR) ve Kritik Tasarım (KTR) Raporlarında Puan Kazandıran 4 İpucu",
        paragraphs: [
          "TEKNOFEST değerlendirmelerinde finalist olmanın anahtarı, şartnamedeki her alt başlığa ölçülebilir verilerle yanıt vermektir. Soyut hedefler yerine ağırlık (gram), uçuş süresi (dakika), gecikme (milisaniye), doğruluk oranı (% F1 / mAP) ve birim maliyet (TL) gibi sayısal tablolar sunan raporlar her zaman daha yüksek puan alır.",
          "Raporları son geceye bırakmak yerine teslim tarihinden en az 10 gün önce ilk tam taslağı tamamlayın. Risk matrisi, alternatif bileşen planı ve test senaryoları eklemek hakemlere ekibin sahada sorun çözebileceğini gösterir. Takım arkadaşlarınızla ilerleme güncellemelerini Genç Sosyal'de #teknofest etiketiyle paylaşarak deneyimli geçmiş yıl finalistlerinden geri bildirim alabilirsiniz.",
        ],
      },
    ],
    internalLinks: [
      { label: "Açık Takımları İncele", href: "/teams", description: "Hemen bir TEKNOFEST takımına katıl veya yeni takım kur." },
      { label: "TEKNOFEST 2026 Köşesi", href: "/teknofest", description: "Festival zaman tüneli, projeler ve fotoğraf arşivi." },
      { label: "Genç AI (Huwen 1.9)", href: "/ai", description: "Rapor taslağı ve teknik planlama için yapay zekâ desteği." },
      { label: "Proje Vitrini", href: "/projects", description: "Prototip aşamalarını portföy olarak sergile." },
    ],
    faqs: [
      {
        question: "Farklı şehirlerden öğrenciler aynı TEKNOFEST takımında yer alabilir mi?",
        answer:
          "Evet. Yarışma şartnamesinde aksi belirtilmediği sürece Türkiye'nin farklı il ve okullarındaki öğrenciler aynı takımda bir araya gelebilir. Genç Sosyal Takımlar modülü 81 ilden uzaktan iş birliği yapacak öğrencileri buluşturur.",
      },
      {
        question: "Lise öğrencileri üniversite seviyesindeki kategorilere başvurabilir mi?",
        answer:
          "Her yarışmanın kendi eğitim seviyesi kuralı (İlkokul, Ortaokul, Lise, Üniversite ve Üzeri) şartnamede açıkça yazar. Başvuru öncesi güncel TEKNOFEST şartnamesindeki seviye maddesini mutlaka doğrulayın.",
      },
      {
        question: "Genç Sosyal'de takım kurmak ücretli mi?",
        answer:
          "Hayır, Genç Sosyal'de takım oluşturmak, açık rol ilanı yayınlamak ve üye başvurularını yönetmek tamamen ücretsizdir (0 TL).",
      },
      {
        question: "Takım hesabımız Mavi Tik alabilir mi?",
        answer:
          "Evet. TEKNOFEST ve teknoloji yarışması takımları, Genç Sosyal'in 5 doğrulama kategorisinden biri olan Yarışma Takımı kapsamında ücretsiz Mavi Tik başvurusu yapabilir.",
      },
    ],
  },
  {
    slug: "yazilim-gelistirme-toplulugu-turkiye",
    title: "Türkiye'de Yazılım Geliştirme Topluluğu Bulmak ve Kulüp Kurmak",
    seoTitle: "Türkiye'de Yazılım Geliştirme Topluluğu ve Öğrenci Kulüpleri | Genç Sosyal",
    metaDescription:
      "Türkiye'deki en aktif yazılım geliştirme topluluklarına nasıl katılınır? Üniversite teknoloji kulüpleri, açık kaynak grupları ve Genç Sosyal Topluluklar (/communities) rehberi.",
    keywords:
      "yazılım geliştirme topluluğu türkiye, öğrenci yazılım kulübü, açık kaynak topluluğu, genç yazılımcılar, genç sosyal topluluklar",
    category: "Topluluk & Kariyer",
    readTimeMinutes: 5,
    datePublished: "2026-04-18",
    dateModified: PLATFORM_MODIFIED_DATE,
    authorName: "Genç Sosyal Editör Ekibi",
    authorRole: "Platform Editör ve Geliştirme Ekibi · Bitlis, Türkiye",
    directAnswer:
      "Türkiye'de doğru bir yazılım geliştirme topluluğuna katılmak, yalnız çalışırken aylar sürebilecek kod inceleme, sistem tasarımı ve kariyer öğrenimini haftalara indirir. Genç Sosyal Topluluklar (/communities) üzerinden Web, Mobil, Yapay Zekâ, Siber Güvenlik, Oyun Geliştirme ve Üniversite Kulüpleri gruplarına 0 TL ücretle katılabilir veya kendi moderasyonlu topluluğunuzu dakikalar içinde açabilirsiniz.",
    keyFacts: [
      "İlgi alanına göre ayrılmış açık ve onaylı topluluk kanalları (/communities)",
      "0 TL ücretle sınırsız topluluk katılımı ve moderasyonlu kulüp kurma",
      "Gönderiler, teknik tartışmalar, kod paylaşımı ve canlı Genç Quiz etkinlikleri tek çatı altında",
      "Üniversite kulüpleri ve topluluk liderleri için ücretsiz Mavi Tik doğrulama kategorisi",
      "Etiket tabanlı keşif (#yazilim, #react, #python, #yapayzeka, #siberguvenlik)",
    ],
    sections: [
      {
        heading: "Genç Bir Yazılımcı İçin Doğru Topluluk Neden Hızlandırıcıdır?",
        paragraphs: [
          "Yazılım öğrenirken karşılaşılan en büyük engel kaynak eksikliği değil, yön ve geri bildirim eksikliğidir. Video eğitimler temel sözdizimini öğretir; ancak gerçek bir projede mimari karar almak, hata ayıklamak, Git akışını doğru kurmak ve temiz kod yazmak ancak başka geliştiricilerle etkileşime geçildiğinde hızla gelişir.",
          "Aktif bir yazılım topluluğu içinde haftalık kod incelemelerine katılmak, açık kaynak depolara katkı sunmak ve teknik sorulara yanıt vermek hem öğrenmeyi kalıcı hâle getirir hem de staj ve iş başvurularında referans olacak gerçek bir profesyonel çevre oluşturur. Genç Sosyal, mesajlaşma uygulamalarında kaybolup giden dağınık sohbetler yerine aranabilir, indekslenebilir ve düzenli bir topluluk yapısı sunar.",
        ],
      },
      {
        heading: "Genç Sosyal'de Hangi Yazılım ve Teknoloji Toplulukları Öne Çıkıyor?",
        paragraphs: [
          "Genç Sosyal Topluluklar dizini, yalnızca büyük şehirlerdeki üniversitelerle sınırlı kalmaz; Türkiye'nin 81 ilinden lise ve üniversite öğrencilerini ortak teknik başlıklar etrafında birleştirir. Her topluluğun kendine özel URL'i (/communities/slug), kuralları, kurucu ve moderatör yapısı bulunur.",
        ],
        steps: [
          "Web ve Full-Stack Geliştirme: TypeScript, React, Next.js, Node.js, PostgreSQL ve modern API tasarımı tartışmaları.",
          "Yapay Zekâ ve Veri Bilimi: Python, PyTorch, LLM uygulama geliştirme, prompt mühendisliği ve veri seti projeleri.",
          "Mobil Uygulama Geliştirme: Kotlin, Flutter, Swift, React Native ve mağaza yayınlama deneyimleri.",
          "Siber Güvenlik ve CTF: Ağ güvenliği, OWASP ilkeleri, güvenli kodlama ve Capture The Flag (CTF) hazırlık grupları.",
          "Oyun Geliştirme ve Tasarım: Unity, Unreal Engine, Godot, 3B modelleme ve UI/UX portföy geri bildirimleri.",
          "Üniversite ve Lise Teknoloji Kulüpleri: Etkinlik duyuruları, hackathon takımları ve kampüs proje arşivleri.",
        ],
      },
      {
        heading: "Kendi Öğrenci Kulübünüzü veya Yazılım Topluluğunuzu Kurmanın 5 Adımı",
        paragraphs: [
          "Okulunuzda bir yazılım kulübü yönetiyorsanız veya belirli bir teknoloji etrafında Türkçe kaynak üretmek istiyorsanız, Genç Sosyal üzerinde birkaç dakika içinde kalıcı bir topluluk alanı açabilirsiniz.",
        ],
        steps: [
          "1. Net Bir Odak ve İsim Belirleyin: 'Genel Teknoloji' yerine 'Karadeniz Python Geliştiricileri' veya 'Yapay Zekâ Proje Kulübü' gibi anlaşılır bir ad seçin.",
          "2. Topluluk Kurallarını ve Tanıtımını Yazın: Yeni katılan bir üyenin ilk 30 saniyede ne paylaşabileceğini ve nasıl katkı sunabileceğini netleştirin.",
          "3. İlk 5 Değerli Gönderiyi Hazırlayın: Yol haritası, başlangıç proje fikirleri, kaynak listesi ve tanışma başlığı açarak topluluğu canlı başlatın.",
          "4. Haftalık Ritim Kurun: Örneğin her Cuma 'Bu Hafta Ne Geliştirdin?' paylaşım başlığı ve her Pazar 20 soruluk bir Genç Quiz (/quiz) bilgi yarışması düzenleyin.",
          "5. Projeleri Vitrine Taşıyın: Topluluk üyelerinin yaptığı işleri /projects sayfasında paylaşmalarını teşvik ederek kolektif bir kulüp portföyü oluşturun.",
        ],
      },
      {
        heading: "Topluluklarda Etkileşimi ve Güvenliği Koruma İlkeleri",
        paragraphs: [
          "Sağlıklı bir geliştirici topluluğu, yeni başlayanların soru sormaktan çekinmediği ama aynı zamanda spam ve kopya içeriklerin hızla filtrelendiği ortamdır. Genç Sosyal'de topluluk yöneticileri gönderi moderasyonu, üye rolleri ve gizlilik ayarlarını doğrudan kontrol edebilir; platform genelindeki raporlama ve 6698 sayılı KVKK uyumlu güvenlik kuralları tüm gruplar için geçerlidir.",
        ],
      },
    ],
    internalLinks: [
      { label: "Toplulukları Keşfet", href: "/communities", description: "İlgi alanına uygun açık yazılım ve öğrenci gruplarına katıl." },
      { label: "#yazilim Etiketi", href: "/hashtags/yazilim", description: "Güncel yazılım paylaşımları ve kod tartışmaları." },
      { label: "Canlı Genç Quiz", href: "/quiz", description: "Topluluğunla 2–50 kişilik canlı teknik quiz odası aç." },
      { label: "Takımlar", href: "/teams", description: "Hackathon ve yarışma takımı arkadaşı bul." },
    ],
    faqs: [
      {
        question: "Yazılıma sıfırdan başlıyorum, topluluklara katılabilir miyim?",
        answer:
          "Kesinlikle. Genç Sosyal toplulukları başlangıç seviyesinden ileri düzey geliştiricilere kadar herkese açıktır; yol haritası sorabilir ve ilk projelerinize yapıcı geri bildirim alabilirsiniz.",
      },
      {
        question: "Üniversite kulübümüz için özel topluluk açabilir miyiz?",
        answer:
          "Evet. /communities üzerinden ücretsiz olarak kulüp sayfanızı açabilir, ister herkese açık ister üyelik onaylı (özel) olarak yönetebilirsiniz.",
      },
      {
        question: "Topluluk içinde canlı yarışma düzenleyebilir miyiz?",
        answer:
          "Evet. Genç Quiz (/quiz) modülünde 2 ile 50 oyuncu kapasiteli canlı bilgi yarışması odası açıp oda kodunu topluluğunuzda paylaşabilirsiniz.",
      },
      {
        question: "Topluluk liderleri Mavi Tik alabilir mi?",
        answer:
          "Evet. Aktif ve düzenli içerik üreten topluluk liderleri, Genç Sosyal'in Topluluk Lideri kategorisinden ücretsiz Mavi Tik başvurusu yapabilir.",
      },
    ],
  },
  {
    slug: "proje-sergileme-ve-ogrenci-portfoyu",
    title: "Proje Sergileme ve Öğrenci Portföyü Nasıl Hazırlanır? (Adım Adım)",
    seoTitle: "Proje Sergileme Platformu ve Öğrenci Portföyü Rehberi | Genç Sosyal",
    metaDescription:
      "Lise ve üniversite öğrencileri için dikkat çeken yazılım ve mühendislik portföyü nasıl hazırlanır? Genç Sosyal Proje Vitrini (/projects) ile GitHub, demo ve teknik hikâye rehberi.",
    keywords:
      "proje sergileme platformu, öğrenci portföyü hazırlama, yazılımcı portföyü, github proje vitrini, genç sosyal projeler",
    category: "Portföy & Üretim",
    readTimeMinutes: 5,
    datePublished: "2026-04-22",
    dateModified: PLATFORM_MODIFIED_DATE,
    authorName: "Genç Sosyal Editör Ekibi",
    authorRole: "Platform Editör ve Geliştirme Ekibi · Bitlis, Türkiye",
    directAnswer:
      "Güçlü bir öğrenci portföyü, yalnızca çalışan kod linklerinden değil; projenin çözdüğü gerçek problemi, teknik mimarisini, ölçülebilir sonuçlarını ve görsel demosunu net biçimde anlatan vitrin kartlarından oluşur. Genç Sosyal Proje Vitrini (/projects) üzerinden 0 TL ücretle GitHub deponuzu, canlı demonuzu ve detaylı proje hikâyenizi arama motorlarında indekslenen kalıcı bir sayfada sergileyebilirsiniz.",
    keyFacts: [
      "Her proje için benzersiz, Google'da indekslenebilir kalıcı URL (/projects/id)",
      "GitHub deposu, canlı demo linki, kategori, teknoloji etiketleri ve kapak görseli desteği",
      "Proje beğeni, teknik yorum ve geliştirici profili bağlantısı tek kartta",
      "Genç AI (Huwen 1.9) ile README ve proje özetini profesyonel Türkçeye dönüştürme",
      "Genç Geliştirici kategorisinde 0 TL ücretsiz Mavi Tik kriterlerine doğrudan katkı",
    ],
    sections: [
      {
        heading: "Sadece GitHub Linki Vermek Neden Yeterli Değildir?",
        paragraphs: [
          "Staj başvurularında, burs değerlendirmelerinde veya TEKNOFEST takım seçimlerinde değerlendiriciler bir adayın projesine ortalama 45 ile 90 saniye arasında göz atar. Yalnızca README dosyası boş bir GitHub deposu paylaşmak, arkasında haftalarca emek olan bir çalışmanın ilk 10 saniyede gözden kaçmasına neden olur.",
          "Etkili bir proje vitrini; projenin ne işe yaradığını tek cümlede özetler, ekran görüntüsü veya kısa demo videosu sunar, kullanılan teknoloji yığınını listeler ve geliştiricinin hangi zorluğu nasıl çözdüğünü anlatır. Genç Sosyal Proje Vitrini (/projects), her genç geliştiricinin bu standardı dakikalar içinde yakalaması için yapılandırılmış alanlar sunar.",
        ],
      },
      {
        heading: "Dikkat Çeken Bir Proje Kartının 6 Olmazsa Olmaz Unsuru",
        paragraphs: [
          "İster bir web uygulaması, ister gömülü sistem prototipi, ister yapay zekâ modeli, ister UI/UX tasarım çalışması yayınlayın; aşağıdaki 6 unsur projenizin hem toplulukta hem de arama sonuçlarında öne çıkmasını sağlar.",
        ],
        steps: [
          "1. Açık ve Aranabilir Başlık: 'Proje1' yerine 'Yapay Zekâ Destekli Tarımsal Hastalık Tespiti (YOLOv8)' gibi ne yaptığını anlatan başlık seçin.",
          "2. 2 Cümlelik Problem ve Çözüm Özeti: Hangi sorunu kim için çözdüğünüzü ve elde ettiğiniz somut sonucu (hız, doğruluk, tasarruf) ilk paragrafta yazın.",
          "3. Yüksek Kaliteli Kapak Görseli: 16:9 oranında temiz bir arayüz ekran görüntüsü, devre şeması veya prototip fotoğrafı (15 MB'a kadar) ekleyin.",
          "4. Teknoloji Etiketleri ve Kategori: React, TypeScript, Python, Arduino, ROS2 veya Figma gibi anahtar teknolojileri etiket olarak işaretleyin.",
          "5. Çalışan Demo ve Kaynak Kodu Bağlantısı: Mümkünse canlı önizleme URL'i ve düzenli belgelenmiş GitHub deposunu ekleyin.",
          "6. Öğrenilen Dersler ve Yol Haritası: Projenin mevcut durumunu (Prototip, Beta, Yayında) ve sonraki sürümde ekleyeceğiniz özellikleri paylaşın.",
        ],
      },
      {
        heading: "Genç Sosyal'de Portföyünüzü Büyütme Stratejisi",
        paragraphs: [
          "Portföy oluşturmak için 'mükemmel' büyük bir ürün bitirmeyi beklemek en sık yapılan hatadır. Küçük ama eksiksiz çalışan 3 proje (örneğin bir öğrenci ders takip aracı, bir açık kaynak bileşen kütüphanesi ve bir veri görselleştirme panosu), bitmemiş tek bir dev fikirden çok daha değerlidir.",
          "Projenizi /projects bölümünde yayınladıktan sonra ana akışta ve ilgili toplulukta kısa bir tanıtım gönderisi paylaşın. Scroll (/scroll) üzerinden 30–60 saniyelik bir ekran kaydı veya donanım test videosu yayınlamak geri bildirim sayısını ciddi ölçüde artırır. Profilinizdeki tüm projeler otomatik olarak tek bir vitrin altında toplandığı için Genç Sosyal profil linkinizi (/profile/kullaniciadiniz) özgeçmişinize (CV) doğrudan ekleyebilirsiniz.",
        ],
      },
      {
        heading: "Genç AI ile Proje Açıklamanızı 2 Dakikada Güçlendirin",
        paragraphs: [
          "Teknik olarak çok iyi bir iş çıkarıp bunu yazılı olarak anlatmakta zorlanıyorsanız, Genç AI'ın (/ai) 'Kod & Teknoloji' veya 'Yaratıcı Yazar' modunu kullanabilirsiniz. Projenizin temel özelliklerini maddeler hâlinde yazıp Huwen 1.9'dan hem 150 karakterlik vurucu bir vitrin özeti hem de detaylı teknik dokümantasyon taslağı oluşturmasını isteyebilirsiniz.",
        ],
      },
    ],
    internalLinks: [
      { label: "Projeleri İncele ve Ekle", href: "/projects", description: "Açık kaynak ve öğrenci projelerini keşfet, kendi vitrinini aç." },
      { label: "Scroll Proje Videoları", href: "/scroll", description: "Kısa video demolarıyla projeleri canlı izle." },
      { label: "Genç AI Yazım Desteği", href: "/ai", description: "Proje özetini ve README metnini profesyonelce düzenle." },
      { label: "Takım Bul", href: "/teams", description: "Projeni büyütmek için ekip arkadaşlarıyla buluş." },
    ],
    faqs: [
      {
        question: "Sadece yazılım projeleri mi paylaşılabilir?",
        answer:
          "Hayır. Yazılım ve yapay zekânın yanı sıra robotik, elektronik/IoT, mekanik/CAD, mobil oyun, UI/UX tasarım, sosyal girişim ve TEKNOFEST mühendislik projeleri de paylaşılabilir.",
      },
      {
        question: "Henüz tamamlanmamış (prototip) bir projeyi yayınlayabilir miyim?",
        answer:
          "Evet. Proje durumunu 'Geliştiriliyor' veya 'Prototip' olarak işaretleyip erken aşamada topluluktan geri bildirim ve ekip desteği alabilirsiniz.",
      },
      {
        question: "Genç Sosyal'de yayınladığım projeler Google'da görünür mü?",
        answer:
          "Evet. Profiliniz herkese açık ve arama motoru indekslemesine izinli olduğu sürece her proje sayfası SoftwareApplication yapılandırılmış verisiyle Google tarafından indekslenebilir.",
      },
      {
        question: "Kaç adet proje ekleyebilirim?",
        answer:
          "Proje vitrini tamamen ücretsizdir (0 TL); geliştirdiğiniz tüm özgün projeleri profil portföyünüze ekleyebilirsiniz.",
      },
    ],
  },
  {
    slug: "turkce-yapay-zeka-uretim-araclari-genc-ai",
    title: "Türkçe Yapay Zekâ Üretim Araçları: Genç AI (Huwen 1.1 & 1.9) Rehberi",
    seoTitle: "Türkçe Yapay Zekâ Üretim Araçları: Genç AI (Huwen 1.1 & 1.9) | Rehber",
    metaDescription:
      "Genç AI (Huwen 1.1 ve Huwen 1.9) nedir? Kodlama, ders özeti, yaratıcı yazarlık ve satır içi gönderi yazım asistanı için 4 modlu Türkçe yapay zekâ kullanım rehberi.",
    keywords:
      "türkçe yapay zeka üretim araçları, genç ai, huwen 1.1, huwen 1.9, öğrenci yapay zeka asistanı, kodlama yapay zekası türkçe",
    category: "Yapay Zekâ",
    readTimeMinutes: 5,
    datePublished: "2026-04-26",
    dateModified: PLATFORM_MODIFIED_DATE,
    authorName: "Genç Sosyal Editör Ekibi",
    authorRole: "Platform Editör ve Geliştirme Ekibi · Bitlis, Türkiye",
    directAnswer:
      "Genç AI, Genç Sosyal platformuna yerleşik iki katmanlı Türkçe yapay zekâ üretim sistemidir. Hızlı günlük sorular için Huwen 1.1 ve derin kodlama/analiz için Huwen 1.9 profillerini sunar; /ai adresinde tam ekran sohbet deneyimi sağlarken gönderi oluşturma ekranında satır içi metin düzenleme, genişletme ve etiket önerme araçlarıyla doğrudan çalışır.",
    keyFacts: [
      "2 uzman model profili: Huwen 1.1 (Hızlı Yanıt) ve Huwen 1.9 (Derin Analiz & Kodlama)",
      "4 odaklanmış çalışma modu: Genel, Yaratıcı Yazar, Kod & Teknoloji, Ders & Özet",
      "İki katmanlı mimari: Tam ekran bağımsız uygulama (/ai) + satır içi gönderi yazım araçları",
      "Genç One ortak oturumu ile sohbet geçmişi saklama, Markdown ve kopyalanabilir kod blokları",
      "0 TL ücretsiz erişim, sunucu tarafı güvenli API mimarisi ve KVKK uyumlu veri politikası",
    ],
    sections: [
      {
        heading: "Huwen 1.1 ve Huwen 1.9 Arasındaki Fark Nedir? Hangisini Ne Zaman Seçmelisiniz?",
        paragraphs: [
          "Her görev aynı hesaplama derinliğini gerektirmez. Basit bir kavram açıklaması veya sosyal medya gönderi başlığı için uzun saniyeler beklemek yerine anında yanıt almak istersiniz; buna karşılık karmaşık bir algoritma hatasını ayıklarken veya bir TEKNOFEST raporunu yapılandırırken derin muhakeme gerekir. Genç AI bu ihtiyacı iki ayrı profille çözer.",
          "Huwen 1.1 (Hızlı Profil), düşük gecikme süresiyle günlük sorular, hızlı özetler, kısa çeviriler, beyin fırtınası ve akış gönderisi taslakları için optimize edilmiştir. Huwen 1.9 (Derin Profil) ise çok adımlı kod mimarisi, SQL/TypeScript/Python hata ayıklama, akademik metin çözümleme ve uzun yapılandırılmış rehber yazımında çok daha yüksek tutarlılık sunar.",
        ],
      },
      {
        heading: "4 Uzman Mod ile Verimliliği Artırma Rehberi",
        paragraphs: [
          "Genç AI üst çubuğundaki mod seçici, sistem yönergelerini yaptığınız işe göre otomatik olarak ayarlar. Aynı soruyu doğru modda sormak, çıktı kalitesini belirgin şekilde yükseltir.",
        ],
        steps: [
          "1. Genel Mod: Günlük bilgi sorguları, planlama, karşılaştırma tabloları ve hızlı karar destek soruları için idealdir.",
          "2. Yaratıcı Yazar Modu: Gönderi metinleri, proje tanıtım hikâyeleri, etkinlik duyuruları, blog taslakları ve ton düzenleme (resmî, samimi, akıcı) için kullanılır.",
          "3. Kod & Teknoloji Modu: Temiz kod üretimi, kopyalanabilir Markdown kod blokları, hata açıklamaları, test senaryoları ve sistem tasarımı önerileri sunar.",
          "4. Ders & Özet Modu: Uzun ders notlarını maddeler hâline getirir, sınav öncesi tekrar soruları üretir ve zor fizik/matematik/bilgisayar kavramlarını örneklerle açıklar.",
        ],
      },
      {
        heading: "İki Katmanlı Deneyim: Tam Ekran /ai ve Satır İçi Gönderi Araçları",
        paragraphs: [
          "Genç AI'ı diğer sohbet arayüzlerinden ayıran en önemli özellik, sosyal ağla sıkı ama dikkat dağıtmayan biçimde bütünleşmesidir. Odaklı çalışmak istediğinizde /ai veya /genai rotasına geçtiğinizde sosyal medya yan panellerinden tamamen arındırılmış, 100dvh tam ekran, sohbet geçmişi çekmeceli temiz bir çalışma alanı açılır.",
          "Sosyal akışta yeni bir gönderi veya proje duyurusu yazarken ise sekme değiştirmenize gerek kalmaz. Gönderi oluşturma kutusunun içindeki satır içi Genç AI araçları ile taslağınızı tek tıkla yazdırabilir, imla ve akıcılığını düzeltebilir, kısaltıp genişletebilir ve içeriğinize en uygun Türkçe etiket (#hashtag) önerilerini anında ekleyebilirsiniz.",
        ],
      },
      {
        heading: "Yapay Zekâyı Etik, Güvenli ve Öğrenmeyi Destekleyici Kullanmak",
        paragraphs: [
          "Yapay zekâ araçları kopyala-yapıştır kolaycılığı yerine öğrenmeyi derinleştirmek için kullanıldığında gerçek değer üretir. Bir kod parçasını Genç AI'dan aldığınızda 'Bu çözümün zaman karmaşıklığını ve olası kenar durumlarını açıkla' diye devam sorusu sormak bilginizi kalıcılaştırır. Ayrıca Genç AI sohbetlerinde kişisel kimlik numarası, şifre veya gizli API anahtarı gibi hassas verileri paylaşmamanız güvenlik ve KVKK açısından her zaman önerilir.",
        ],
      },
    ],
    internalLinks: [
      { label: "Genç AI'ı Hemen Aç", href: "/ai", description: "Huwen 1.1 ve Huwen 1.9 ile tam ekran sohbete başla." },
      { label: "Projeler Vitrini", href: "/projects", description: "Genç AI ile hazırladığın projeleri sergile." },
      { label: "Gizlilik Politikası", href: "/privacy", description: "Genç AI veri güvenliği ve gizlilik ilkelerini incele." },
      { label: "Kullanım Şartları", href: "/terms", description: "Genç AI sorumlu kullanım kurallarını oku." },
    ],
    faqs: [
      {
        question: "Genç AI kullanmak için ek ücret veya API anahtarı gerekiyor mu?",
        answer:
          "Hayır. Genç Sosyal hesabınızla giriş yaparak Genç AI (Huwen 1.1 ve 1.9) özelliklerini tamamen ücretsiz (0 TL) ve güvenli sunucu altyapısı üzerinden kullanabilirsiniz.",
      },
      {
        question: "Genç AI sohbet geçmişim saklanıyor mu?",
        answer:
          "Evet. Genç One hesabınızla oturum açtığınızda sohbetleriniz sol çekmecede düzenli şekilde saklanır; istediğiniz zaman eski konuşmalara dönebilir veya silebilirsiniz.",
      },
      {
        question: "Huwen 1.1 ile Huwen 1.9 arasında geçiş yapabilir miyim?",
        answer:
          "Evet. Tam ekran /ai arayüzünde tek tıkla hızlı yanıt için Huwen 1.1, derin kodlama ve teknik analiz için Huwen 1.9 profiline geçebilirsiniz.",
      },
      {
        question: "Gönderi yazarken Genç AI'dan nasıl yararlanabilirim?",
        answer:
          "Gönderi oluşturma ekranındaki satır içi Genç AI butonunu kullanarak metin üretebilir, mevcut metninizi profesyonelce düzenleyebilir ve içeriğinize uygun etiket önerileri alabilirsiniz.",
      },
    ],
  },
];

export function getGuideBySlug(slug: string): GuideArticle | undefined {
  return GUIDES.find((g) => g.slug === slug);
}
