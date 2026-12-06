export type FeatureSpotlightAnimationType = 'pulse' | 'bounce' | 'glow' | 'slide-up';

export interface FeatureAnnouncementStep {
  id?: number;
  announcementId?: number;
  stepOrder: number;
  stepTitle: string;
  description: string;
  targetSelector: string;
  animationType: FeatureSpotlightAnimationType;
  mediaUrl?: string | null;
}

export interface FeatureAnnouncement {
  id: number;
  title: string;
  versionTag: string;
  isActive: boolean;
  createdAt: string;
  seenCount?: number;
  steps: FeatureAnnouncementStep[];
}

export interface FeatureTourTemplate {
  templateId: string;
  name: string;
  categoryLabel: string;
  summary: string;
  accentGradient: string;
  title: string;
  versionTag: string;
  steps: FeatureAnnouncementStep[];
}

export interface TargetSelectorPreset {
  label: string;
  selector: string;
  area: string;
}

export const ANIMATION_TYPE_OPTIONS: Array<{
  value: FeatureSpotlightAnimationType;
  label: string;
  hint: string;
}> = [
  { value: 'pulse', label: 'Nabız Vurgusu (Pulse)', hint: 'Hedef element etrafında ritmik odak halkası' },
  { value: 'glow', label: 'Parlak Hale (Glow)', hint: 'Işıltılı odak çerçevesi ile yumuşak vurgu' },
  { value: 'bounce', label: 'Zıplayan İşaret (Bounce)', hint: 'Dinamik sıçrama hareketi ile dikkat çeker' },
  { value: 'slide-up', label: 'Akıcı Kayış (Slide Up)', hint: 'Aşağıdan yukarı zarif kart ve çerçeve girişi' },
];

export const TARGET_SELECTOR_PRESETS: TargetSelectorPreset[] = [
  { label: 'Hikaye Oluştur (+ Butonu)', selector: '[data-tour="story-create-btn"]', area: 'Hikayeler' },
  { label: 'Hikaye Müzik Aracı (Nota)', selector: '[data-tour="story-music-btn"]', area: 'Hikaye Stüdyosu' },
  { label: 'Hikaye Paylaş Butonu', selector: '[data-tour="story-share-btn"]', area: 'Hikaye Stüdyosu' },
  { label: 'Üst Arama Çubuğu (⌘K)', selector: '[data-tour="header-search"]', area: 'Üst Bar' },
  { label: 'Keşfet Vitrini Butonu', selector: '[data-tour="nav-explore"]', area: 'Gezinme' },
  { label: 'Bildirim Merkezi Zili', selector: '[data-tour="nav-notifications"]', area: 'Üst Bar' },
  { label: 'Yeni Gönderi Oluştur CTA', selector: '[data-tour="sidebar-create"]', area: 'Sol Menü' },
  { label: 'Profilim Sayfası Bağlantısı', selector: '[data-tour="nav-profile"]', area: 'Sol Menü' },
  { label: 'TEKNOFEST Köşesi', selector: 'a[href="/teknofest"]', area: 'Topluluk' },
  { label: 'Takımlar & Ekip Kurma', selector: 'a[href="/teams"]', area: 'Topluluk' },
  { label: 'Genç Quiz Arenası', selector: 'a[href="/quiz"]', area: 'Etkinlik' },
  { label: 'Gençlik Ligi', selector: 'a[href="/youth-league"]', area: 'Etkinlik' },
  { label: 'Ayarlar & Gizlilik', selector: 'a[href="/settings"]', area: 'Kişisel' },
];

export const FEATURE_TOUR_TEMPLATES: FeatureTourTemplate[] = [
  {
    templateId: 'story-music-v24',
    name: 'Hikayelere Müzik Ekleme',
    categoryLabel: 'Hikaye & Medya',
    summary: 'Müzik butonu, parça başlangıç saniyesi kırpma ve anında paylaşım adımlarını tanıtır.',
    accentGradient: 'from-sky-500/20 via-indigo-500/15 to-cyan-500/10',
    title: 'Hikayelere ve Gönderilere Müzik Ekleme Geldi!',
    versionTag: 'v2.4 • Yeni',
    steps: [
      {
        stepOrder: 1,
        stepTitle: 'Hikaye Stüdyosunu Başlat',
        description:
          'Ana sayfadaki profil çemberinin sağ altındaki "+" butonuna dokunarak fotoğraf, video veya metin hikayeni hazırlamaya başla.',
        targetSelector: '[data-tour="story-create-btn"]',
        animationType: 'pulse',
        mediaUrl: null,
      },
      {
        stepOrder: 2,
        stepTitle: 'Müzik Seç & Saniye Kırp',
        description:
          'Sağ araç çubuğundaki nota simgesine ("Müzik ve Ses") dokun. Kütüphaneden parça seçip şarkının en sevdiğin başlangıç saniyesini ayarla.',
        targetSelector: '[data-tour="story-music-btn"]',
        animationType: 'glow',
        mediaUrl: null,
      },
      {
        stepOrder: 3,
        stepTitle: 'Yakın Arkadaşlarınla veya Herkesle Paylaş',
        description:
          'Müziğini ekledikten sonra alt bardan "Hikayen" ya da "Yakın Arkadaşlar" kitlesini seç ve mavi paylaş butonuyla anında yayınla.',
        targetSelector: '[data-tour="story-share-btn"]',
        animationType: 'bounce',
        mediaUrl: null,
      },
    ],
  },
  {
    templateId: 'explore-feed-v25',
    name: 'Akış & Keşfet Yeniliği',
    categoryLabel: 'Keşfet & Akış',
    summary: 'Hızlı arama kısayolu, yenilenen Keşfet vitrini ve gönderi oluşturma deneyimini gösterir.',
    accentGradient: 'from-emerald-500/20 via-teal-500/15 to-sky-500/10',
    title: 'Akış ve Keşfet Deneyimi Baştan Tasarlandı!',
    versionTag: 'v2.5 • Keşfet',
    steps: [
      {
        stepOrder: 1,
        stepTitle: 'Anlık Akıllı Arama (⌘K)',
        description:
          'Üst arama kutusundan kişi, proje, etiket veya toplulukları anında filtrele. Klavyeden "/" ya da Ctrl+K ile hızlıca odaklanabilirsin.',
        targetSelector: '[data-tour="header-search"]',
        animationType: 'glow',
        mediaUrl: null,
      },
      {
        stepOrder: 2,
        stepTitle: 'Trend İçerikler & Projeler',
        description:
          'Keşfet simgesine tıklayarak gündemdeki gençlik projelerini, öne çıkan paylaşımları ve ilgini çekecek toplulukları keşfet.',
        targetSelector: '[data-tour="nav-explore"]',
        animationType: 'pulse',
        mediaUrl: null,
      },
      {
        stepOrder: 3,
        stepTitle: 'Fikrini Toplulukla Paylaş',
        description:
          'Yeni Gönderi butonunu kullanarak fotoğraf, kod parçacığı veya proje güncellemelerini akışa bırak ve geri bildirim topla.',
        targetSelector: '[data-tour="sidebar-create"]',
        animationType: 'slide-up',
        mediaUrl: null,
      },
    ],
  },
  {
    templateId: 'profile-notifications-v26',
    name: 'Profil & Bildirim Güncellemesi',
    categoryLabel: 'Deneyim & Hesap',
    summary: 'Yeni bildirim merkezi ve kişiselleştirilmiş profil vitrinini kullanıcılara tanıtır.',
    accentGradient: 'from-amber-500/20 via-orange-500/15 to-rose-500/10',
    title: 'Profil Vitrini & Bildirim Merkezi Yenilendi!',
    versionTag: 'v2.6 • Deneyim',
    steps: [
      {
        stepOrder: 1,
        stepTitle: 'Gelişmiş Bildirim Merkezi',
        description:
          'Takım davetleri, beğeni ve bahsetmelerin yanı sıra destek talebi yanıtlarını da zil ikonundan tek ekranda takip edebilirsin.',
        targetSelector: '[data-tour="nav-notifications"]',
        animationType: 'bounce',
        mediaUrl: null,
      },
      {
        stepOrder: 2,
        stepTitle: 'Kişisel Profil Vitrini',
        description:
          'Profilim sayfasına geçerek öne çıkan projelerini, rozetlerini ve biyografini güncelleyebilir, hesabını kendi tarzına göre özelleştirebilirsin.',
        targetSelector: '[data-tour="nav-profile"]',
        animationType: 'glow',
        mediaUrl: null,
      },
    ],
  },
  {
    templateId: 'teknofest-teams-v27',
    name: 'TEKNOFEST & Takım Stüdyosu',
    categoryLabel: 'Topluluk & Yarışma',
    summary: 'TEKNOFEST köşesi, yarışma takımları ve Genç Quiz modüllerini tek turda öne çıkarır.',
    accentGradient: 'from-violet-500/20 via-indigo-500/15 to-sky-500/10',
    title: 'TEKNOFEST Takım Kurma & Proje Köşesi Yayında!',
    versionTag: 'v2.7 • Topluluk',
    steps: [
      {
        stepOrder: 1,
        stepTitle: 'TEKNOFEST Köşesini Keşfet',
        description:
          'Yarışma takvimleri, kategori rehberleri ve ekip ilanı veren genç geliştiricileri tek merkezde görüntüle.',
        targetSelector: 'a[href="/teknofest"]',
        animationType: 'pulse',
        mediaUrl: null,
      },
      {
        stepOrder: 2,
        stepTitle: 'Takımını Kur veya Ekibe Katıl',
        description:
          'Takımlar sayfasından kendi proje ekibini oluştur, yazılım/tasarım/donanım rolleri aç ve arkadaşlarını davet et.',
        targetSelector: 'a[href="/teams"]',
        animationType: 'slide-up',
        mediaUrl: null,
      },
      {
        stepOrder: 3,
        stepTitle: 'Genç Quiz ile Bilgini Test Et',
        description:
          'Teknoloji, bilim ve genel kültür odalarında canlı yarışmalara katılarak sıralamada üst basamaklara tırman.',
        targetSelector: 'a[href="/quiz"]',
        animationType: 'glow',
        mediaUrl: null,
      },
    ],
  },
];
