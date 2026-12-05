export type FeatureAnimationKey =
  | "story_studio"
  | "story_post_share"
  | "close_friends"
  | "teknofest"
  | "youth_league"
  | "support_center"
  | "teams_collab"
  | "live_chat"
  | "spotlight";

export type AnnouncementAccentColor = "sky" | "emerald" | "violet" | "amber" | "rose";

export interface AnnouncementTourStep {
  id: string;
  badgeText?: string;
  title: string;
  description: string;
  locationPath: string;
  locationRoute?: string;
  howToSteps: string[];
  animationKey: FeatureAnimationKey;
  accentColor?: AnnouncementAccentColor;
}

export interface AnnouncementTourMeta {
  templateId?: string;
  badgeLabel?: string;
  accentColor?: AnnouncementAccentColor;
  locationPath?: string;
  locationRoute?: string;
  animationKey?: FeatureAnimationKey;
  howToSteps?: string[];
  steps?: AnnouncementTourStep[];
}

export interface FeatureAnnouncementTemplate {
  id: string;
  name: string;
  category: string;
  summary: string;
  title: string;
  content: string;
  buttonText: string;
  buttonUrl: string;
  priority: number;
  tourMeta: AnnouncementTourMeta;
}

export const ANIMATION_PRESET_OPTIONS: Array<{
  value: FeatureAnimationKey;
  label: string;
  description: string;
}> = [
  {
    value: "story_studio",
    label: "Hikâye Tasarım Stüdyosu",
    description: "Sağ araç çubuğu, Aa metin ve sürüklenebilir tuval animasyonu",
  },
  {
    value: "story_post_share",
    label: "Gönderiyi Hikâyeye Paylaş",
    description: "Akıştaki gönderi kartının hikâye tuvaline geçiş animasyonu",
  },
  {
    value: "close_friends",
    label: "Yakın Arkadaşlar (★)",
    description: "Yeşil yıldız rozeti ve özel kitle seçim animasyonu",
  },
  {
    value: "support_center",
    label: "Destek & Yetki Merkezi",
    description: "Talep doğrulama ve anlık moderatör onay animasyonu",
  },
  {
    value: "youth_league",
    label: "Gençlik Ligi & Quiz",
    description: "Canlı skor yükselişi ve yarışma barı animasyonu",
  },
  {
    value: "teknofest",
    label: "TEKNOFEST & Projeler",
    description: "Roket fırlatma ve takım kartı vitrin animasyonu",
  },
  {
    value: "teams_collab",
    label: "Takımlar & İş Birliği",
    description: "Üye bağlantıları ve görev tamamlanma animasyonu",
  },
  {
    value: "live_chat",
    label: "Anlık Mesajlaşma",
    description: "Canlı mesaj baloncukları ve bildirim animasyonu",
  },
  {
    value: "spotlight",
    label: "Genel Yeni Özellik Vitrini",
    description: "Işıltılı modern özellik tanıtım kartı animasyonu",
  },
];

export const ACCENT_COLOR_OPTIONS: Array<{
  value: AnnouncementAccentColor;
  label: string;
  swatchClass: string;
}> = [
  { value: "sky", label: "Mavi (Varsayılan)", swatchClass: "bg-sky-500" },
  { value: "emerald", label: "Zümrüt Yeşili", swatchClass: "bg-emerald-500" },
  { value: "violet", label: "Kozmik Mor", swatchClass: "bg-violet-500" },
  { value: "amber", label: "Altın Sarısı", swatchClass: "bg-amber-500" },
  { value: "rose", label: "Mercan Kırmızısı", swatchClass: "bg-rose-500" },
];

export const FEATURE_ANNOUNCEMENT_TEMPLATES: FeatureAnnouncementTemplate[] = [
  {
    id: "instagram_story_studio_tour",
    name: "Instagram Tarzı Hikâye Stüdyosu (3 Adımlı Tur)",
    category: "Hikâyeler & İçerik",
    summary:
      "Yeni tam ekran 9:16 hikâye editörü, gönderi paylaşımı ve Yakın Arkadaşlar özelliğini animasyonlu 3 adımlı rehberle tanıtır.",
    title: "Yeni Nesil Hikâye Stüdyosu Yayında!",
    content:
      "Tam ekran 9:16 hikâye editörü ile metin, müzik, çıkartma, çizim kalemi ve gönderi kartlarını tek dokunuşla hikâyene ekleyebilirsin.",
    buttonText: "Hemen Hikâye Oluştur",
    buttonUrl: "/",
    priority: 10,
    tourMeta: {
      templateId: "instagram_story_studio_tour",
      badgeLabel: "YENİ ÖZELLİK TURU",
      accentColor: "sky",
      locationPath: "Ana Sayfa Üst Şerit → Hikayen (+)",
      locationRoute: "/",
      animationKey: "story_studio",
      steps: [
        {
          id: "story-step-1",
          badgeText: "1. Adım • Tasarım Stüdyosu",
          title: "Tam Ekran 9:16 Hikâye Editörü",
          description:
            "Fotoğraf, video veya doğrudan renkli arka plan üzerine yazı, müzik rozeti, konum/saat çıkartması ve neon çizim ekleyebilirsin.",
          locationPath: "Ana Sayfa Üst Şerit → 'Hikayen (+)' Dairesi",
          locationRoute: "/",
          animationKey: "story_studio",
          accentColor: "sky",
          howToSteps: [
            "Ana sayfanın en üstündeki 'Hikayen (+)' butonuna dokun.",
            "Sağdaki araç çubuğundan Aa (Yazı), 😊 (Çıkartma), 🎵 (Müzik) veya ◯ (Çizim) araçlarını kullan.",
            "Eklediklerini parmağınla sürükleyip boyutunu sol çubuktan ayarla.",
          ],
        },
        {
          id: "story-step-2",
          badgeText: "2. Adım • Etkileşim",
          title: "Gönderileri Tek Tıkla Hikâyeye Paylaş",
          description:
            "Beğendiğin topluluk gönderilerini etkileşimli kart olarak hikâyene taşı; izleyenler karta dokunup doğrudan gönderiye gidebilsin.",
          locationPath: "Gönderi Kartı Altı → Paylaş Butonu veya Editördeki 😊 Menüsü",
          locationRoute: "/",
          animationKey: "story_post_share",
          accentColor: "violet",
          howToSteps: [
            "Hikâye editöründe 😊 (Çıkartmalar) menüsünden 'Gönderi Paylaş' kartını seç.",
            "Kartın üzerine dokunarak Liquid Cam, Terminal veya Vitrin temasını değiştir.",
            "Alt kısımdaki 'Bir açıklama ekle...' alanından notunu yaz.",
          ],
        },
        {
          id: "story-step-3",
          badgeText: "3. Adım • Hedef Kitle",
          title: "Hikayen veya Yakın Arkadaşlar (★) ile Yayınla",
          description:
            "Hikâyeni ister tüm takipçilerine açık olarak, ister sadece yeşil yıldızlı 'Yakın Arkadaşlar' rozetiyle paylaş.",
          locationPath: "Hikâye Editörü Alt Çubuk → 'Hikayen' veya '★ Yakın Arkadaşlar'",
          locationRoute: "/",
          animationKey: "close_friends",
          accentColor: "emerald",
          howToSteps: [
            "Herkese açık paylaşmak için soldaki 'Hikayen' butonuna bas.",
            "Özel kitle için ortadaki yeşil yıldızlı 'Yakın Arkadaşlar' butonunu seç.",
            "Sağdaki mavi gönder (>) butonuyla anında yayınla.",
          ],
        },
      ],
    },
  },
  {
    id: "support_and_age_appeal_tour",
    name: "Destek Merkezi & Yaş Kısıtlaması Çözümü (2 Adımlı Tur)",
    category: "Hesap & Güvenlik",
    summary:
      "Kullanıcılara yaş doğrulama itirazı gönderme ve destek taleplerinin durumunu canlı takip etme adımlarını gösterir.",
    title: "Destek ve Yaş Doğrulama Merkezi Yenilendi",
    content:
      "Yaş kısıtlaması itirazlarını artık doğrudan yetkili insan moderatörlere iletebilir, talep durumunu anlık takip edebilirsin.",
    buttonText: "Destek & İtiraz Alanına Git",
    buttonUrl: "/settings?tab=child-safety",
    priority: 8,
    tourMeta: {
      templateId: "support_and_age_appeal_tour",
      badgeLabel: "YENİ GÜVENLİK ÖZELLİĞİ",
      accentColor: "emerald",
      locationPath: "Ayarlar → Çocuk Güvenliği & İtiraz",
      locationRoute: "/settings?tab=child-safety",
      animationKey: "support_center",
      steps: [
        {
          id: "support-step-1",
          badgeText: "1. Adım • Hızlı İtiraz",
          title: "Yaş Kısıtlaması İtirazı Gönder",
          description:
            "Doğum tarihi hatası nedeniyle kısıtlama yaşıyorsan itiraz gerekçeni yazarak doğrudan yönetici incelemesine gönderebilirsin.",
          locationPath: "Profil → Ayarlar → Çocuk Güvenliği (/settings?tab=child-safety)",
          locationRoute: "/settings?tab=child-safety",
          animationKey: "support_center",
          accentColor: "emerald",
          howToSteps: [
            "Ayarlar sayfasından 'Çocuk Güvenliği' sekmesini aç.",
            "Doğru doğum tarihini seç ve en az 15 karakterlik gerekçeni yaz.",
            "'İtirazı İnsan İncelemesine Gönder' butonuna tıkla; durum kartı anında görünür.",
          ],
        },
        {
          id: "support-step-2",
          badgeText: "2. Adım • Anlık Bildirim",
          title: "Sonucu Anlık Bildirimle Takip Et",
          description:
            "Yönetici itirazını onayladığında yaş kısıtlaman anında kaldırılır ve bildirim kutuna bilgilendirme düşer.",
          locationPath: "Üst Çubuk → Bildirim Zili (/notifications)",
          locationRoute: "/notifications",
          animationKey: "spotlight",
          accentColor: "sky",
          howToSteps: [
            "Başvurunu gönderdikten sonra aynı sayfada 'İnceleniyor' durumunu görebilirsin.",
            "Onaylandığında bildirim merkezinden anında haberdar edilirsin.",
          ],
        },
      ],
    },
  },
  {
    id: "youth_league_quiz_tour",
    name: "Gençlik Ligi & Canlı Genç Quiz Tanıtımı",
    category: "Yarışma & Lig",
    summary:
      "Genç Quiz odaları ve Gençlik Ligi puan sistemini adım adım animasyonla tanıtır.",
    title: "Gençlik Ligi ve Canlı Genç Quiz Başladı!",
    content:
      "Bilgi yarışması odalarına katıl, sorulara hızla yanıt ver ve Gençlik Ligi sıralamasında zirveye yüksel.",
    buttonText: "Genç Quiz'e Katıl",
    buttonUrl: "/quiz",
    priority: 7,
    tourMeta: {
      templateId: "youth_league_quiz_tour",
      badgeLabel: "YARIŞMA & LİG",
      accentColor: "amber",
      locationPath: "Keşfet / Hızlı Filtreler → 'Genç Quiz' ve 'Gençlik Ligi'",
      locationRoute: "/quiz",
      animationKey: "youth_league",
      steps: [
        {
          id: "quiz-step-1",
          badgeText: "1. Adım • Canlı Yarışma",
          title: "Gerçek Zamanlı Quiz Odalarına Katıl",
          description:
            "Oda kodu ile arkadaşlarının yarışmasına katıl veya yeni bir quiz odası başlatıp puanları topla.",
          locationPath: "Ana Sayfa Filtre Çubuğu → 'Genç Quiz' (/quiz)",
          locationRoute: "/quiz",
          animationKey: "youth_league",
          accentColor: "amber",
          howToSteps: [
            "Ana sayfadaki 'Genç Quiz' kısayoluna veya /quiz sayfasına gir.",
            "Aktif bir oda seç ya da kendi quiz odanı oluştur.",
            "Süre dolmadan doğru cevabı seçerek bonus lig puanı kazan.",
          ],
        },
        {
          id: "quiz-step-2",
          badgeText: "2. Adım • Sıralama",
          title: "Gençlik Ligi Liderlik Tablosunu Takip Et",
          description:
            "Haftalık maçlarda ve quizlerde kazandığın puanlar otomatik olarak sezon sıralamasına işlenir.",
          locationPath: "Sol Menü / Keşfet → Gençlik Ligi (/youth-league)",
          locationRoute: "/youth-league",
          animationKey: "teams_collab",
          accentColor: "sky",
          howToSteps: [
            "/youth-league sayfasından aktif sezonu ve liderlik tablosunu aç.",
            "Performansını ve kazandığın rozetleri profilinden incele.",
          ],
        },
      ],
    },
  },
  {
    id: "teknofest_projects_teams_tour",
    name: "TEKNOFEST Köşesi & Takım Kurma Rehberi",
    category: "Projeler & Takımlar",
    summary:
      "TEKNOFEST proje vitrinini ve takım arkadaşı bulma özelliklerini tanıtır.",
    title: "TEKNOFEST Köşesi ve Takım Merkezi Hazır!",
    content:
      "Projelerini sergile, yarışma kategorilerine göre ekip arkadaşı bul ve geliştirici topluluğuyla ortak üret.",
    buttonText: "TEKNOFEST Köşesini Aç",
    buttonUrl: "/teknofest",
    priority: 6,
    tourMeta: {
      templateId: "teknofest_projects_teams_tour",
      badgeLabel: "PROJELER & TAKIMLAR",
      accentColor: "violet",
      locationPath: "Ana Sayfa Üst Kısayol → 'TEKNOFEST' & 'Takımlar'",
      locationRoute: "/teknofest",
      animationKey: "teknofest",
      steps: [
        {
          id: "tf-step-1",
          badgeText: "1. Adım • Proje Vitrini",
          title: "TEKNOFEST Projelerini Keşfet & Paylaş",
          description:
            "Kategorilere göre güncel yarışma projelerini incele, beğendiğin projelere yorum yap ve kendi projeni ekle.",
          locationPath: "Ana Sayfa Etiket Şeridi → 'TEKNOFEST' (/teknofest)",
          locationRoute: "/teknofest",
          animationKey: "teknofest",
          accentColor: "violet",
          howToSteps: [
            "Ana sayfadaki TEKNOFEST çipine dokunarak vitrini aç.",
            "İlgi duyduğun teknoloji alanını seç ve projeleri incele.",
          ],
        },
        {
          id: "tf-step-2",
          badgeText: "2. Adım • Ekip Kur",
          title: "Takımlar Alanından Ekip Arkadaşı Bul",
          description:
            "Yazılım, tasarım veya donanım alanında eksik olan rolü ilan et ya da mevcut takımlara katıl.",
          locationPath: "Alt / Sol Menü → Takımlar (/teams)",
          locationRoute: "/teams",
          animationKey: "teams_collab",
          accentColor: "emerald",
          howToSteps: [
            "Takımlar sekmesine geçip açık takım ilanlarını gör.",
            "Tek tıkla katılım isteği gönder veya yeni takım oluştur.",
          ],
        },
      ],
    },
  },
  {
    id: "custom_new_feature_template",
    name: "Yeni Özellik Duyurusu (Hazır Özel Şablon)",
    category: "Genel Şablon",
    summary:
      "Gelecekte ekleyeceğiniz her yeni özellik için özelleştirilebilir, 2 adımlı animasyonlu başlangıç şablonu.",
    title: "Platforma Yeni Bir Özellik Eklendi!",
    content:
      "Deneyimini daha hızlı ve keyifli hale getiren yeni özelliğimiz şimdi tüm kullanıcılar için aktif.",
    buttonText: "Özelliği Şimdi Dene",
    buttonUrl: "/explore",
    priority: 5,
    tourMeta: {
      templateId: "custom_new_feature_template",
      badgeLabel: "YENİ GÜNCELLEME",
      accentColor: "sky",
      locationPath: "Ana Menü → İlgili Bölüm Adı (/sayfa-yolu)",
      locationRoute: "/explore",
      animationKey: "spotlight",
      steps: [
        {
          id: "custom-step-1",
          badgeText: "1. Adım • Nerede?",
          title: "Yeni Özelliği Hemen Keşfet",
          description:
            "Bu alanda yeni özelliğin ne işe yaradığını ve kullanıcıya sağladığı avantajı kısaca özetle.",
          locationPath: "Ana Sayfa / Menü → Yeni Özellik Sekmesi",
          locationRoute: "/explore",
          animationKey: "spotlight",
          accentColor: "sky",
          howToSteps: [
            "Belirtilen menü yolunu izleyerek yeni özellik ekranını aç.",
            "Öne çıkan hızlı aksiyon butonunu kullan.",
          ],
        },
        {
          id: "custom-step-2",
          badgeText: "2. Adım • İpucu",
          title: "Daha Verimli Kullanım İpuçları",
          description:
            "İkinci adımda özelliğin ekstra ayarlarını veya kısayollarını kullanıcıya animasyonlu şekilde göster.",
          locationPath: "Ayarlar veya Özelliğin Sağ Üst Menüsü",
          locationRoute: "/explore",
          animationKey: "live_chat",
          accentColor: "violet",
          howToSteps: [
            "İlgili kartı açıp tercihlerini kendine göre özelleştir.",
            "Sonuçları arkadaşlarınla veya toplulukta paylaş.",
          ],
        },
      ],
    },
  },
];
