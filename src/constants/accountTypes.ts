export type AccountTypeKey =
  | "PERSONAL"
  | "CREATOR"
  | "DEVELOPER"
  | "COMMUNITY_CLUB"
  | "TEAM_ORG";

export interface AccountTypeOption {
  id: AccountTypeKey;
  label: string;
  shortLabel: string;
  tagline: string;
  description: string;
  allowMinor: boolean;
  defaultCategories: string[];
  accentTone: "primary" | "emerald" | "indigo" | "amber" | "violet";
}

export const ACCOUNT_TYPE_OPTIONS: AccountTypeOption[] = [
  {
    id: "PERSONAL",
    label: "Kişisel & Öğrenci Hesabı",
    shortLabel: "Kişisel Hesap",
    tagline: "Standart bireysel kampüs ve sosyal ağ profili",
    description:
      "Arkadaşlarınızla etkileşim kurmak, topluluklara katılmak ve gizli/açık profil tercihlerinizi özgürce yönetmek için standart hesap türü.",
    allowMinor: true,
    defaultCategories: [
      "Üniversite Öğrencisi",
      "Lise Öğrencisi",
      "Mezun & Araştırmacı",
      "Teknoloji Meraklısı",
    ],
    accentTone: "primary",
  },
  {
    id: "DEVELOPER",
    label: "Geliştirici & Üretici",
    shortLabel: "Geliştirici",
    tagline: "Yazılım, mühendislik, açık kaynak ve proje portföyü",
    description:
      "Projeler sekmesini, GitHub/canlı demo vitrinini ve proje etkileşim analizlerini öne çıkaran geliştirici ve mühendis profili.",
    allowMinor: true,
    defaultCategories: [
      "Full-Stack Geliştirici",
      "Yapay Zekâ & Veri Bilimi",
      "Mobil Uygulama Geliştirici",
      "Gömülü Sistemler & İHA",
      "Siber Güvenlik Araştırmacısı",
      "Oyun Geliştirici",
    ],
    accentTone: "emerald",
  },
  {
    id: "CREATOR",
    label: "İçerik Üreticisi",
    shortLabel: "İçerik Üreticisi",
    tagline: "Scroll kısa video, rehber, tasarım ve topluluk içerikleri",
    description:
      "Erişim hunisi, içerik formatı dağılımı, etkileşim oranı ve en çok okunan/izlenen gönderi analizlerine odaklanan üretici profili.",
    allowMinor: true,
    defaultCategories: [
      "Dijital İçerik Üreticisi",
      "Teknoloji & Bilim Yayıncısı",
      "UI/UX & Dijital Tasarımcı",
      "Kampüs & Kariyer Rehberi",
      "Eğitim & Ders Notu Üreticisi",
    ],
    accentTone: "violet",
  },
  {
    id: "COMMUNITY_CLUB",
    label: "Öğrenci Kulübü & Topluluk",
    shortLabel: "Öğrenci Kulübü",
    tagline: "Üniversite kulübü, yazılım topluluğu ve öğrenci inisiyatifi",
    description:
      "Etkinlik duyuruları, üye etkileşimi ve kampüs topluluk görünürlüğü için tasarlanmış kulüp/topluluk hesabı (18+ yöneticiler için).",
    allowMinor: false,
    defaultCategories: [
      "Üniversite Öğrenci Kulübü",
      "Yazılım & Teknoloji Topluluğu",
      "IEEE / GDSC Öğrenci Kolu",
      "Girişimcilik & Kariyer Kulübü",
      "Sanat & Kültür Topluluğu",
    ],
    accentTone: "indigo",
  },
  {
    id: "TEAM_ORG",
    label: "TEKNOFEST Takımı & Organizasyon",
    shortLabel: "Takım & Kurum",
    tagline: "Yarışma takımı, girişim (startup), Ar-Ge ekibi veya kurum",
    description:
      "TEKNOFEST takımları, teknoloji girişimleri ve resmi organizasyonlar için proje vitrini ve kurumsal etki analizleri (18+ yetkililer için).",
    allowMinor: false,
    defaultCategories: [
      "TEKNOFEST Yarışma Takımı",
      "İHA & Otonom Sistemler Takımı",
      "Teknoloji Girişimi (Startup)",
      "Ar-Ge & İnovasyon Laboratuvarı",
      "Resmi Kurum & Platform",
    ],
    accentTone: "amber",
  },
];

export function getAccountTypeMeta(type?: string | null): AccountTypeOption {
  const normalized = String(type || "PERSONAL").toUpperCase() as AccountTypeKey;
  return (
    ACCOUNT_TYPE_OPTIONS.find((item) => item.id === normalized) ||
    ACCOUNT_TYPE_OPTIONS[0]
  );
}
