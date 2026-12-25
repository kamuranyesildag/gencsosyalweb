export type CoffeeProductId = "coffee_small" | "coffee_medium" | "coffee_vip";

export interface CoffeeTierWebSpec {
  id: CoffeeProductId;
  badgeKey: string;
  title: string;
  emoji: string;
  priceLabel: string;
  billingTypeLabel: string;
  isConsumable: boolean;
  isPopular?: boolean;
  badgeTitle: string;
  badgeShortLabel: string;
  durationLabel: string;
  durationDays: number | null;
  tagline: string;
  badgeDescription: string;
  perks: string[];
  accentBgClass: string;
  accentTextClass: string;
  accentBorderClass: string;
  badgePillClass: string;
}

export interface ActiveSupportBadge {
  productId: CoffeeProductId;
  badgeKey: string;
  badgeTitle: string;
  description?: string;
  iconUrl?: string;
  isPermanent: boolean;
  grantedAt?: string | null;
  expiresAt?: string | null;
}

export const COFFEE_TIERS: readonly CoffeeTierWebSpec[] = [
  {
    id: "coffee_small",
    badgeKey: "COFFEE_SMALL",
    title: "Bir Bardak Türk Kahvesi",
    emoji: "☕",
    priceLabel: "19,99 TL",
    billingTypeLabel: "Tek seferlik (Tüketilebilir)",
    isConsumable: true,
    badgeTitle: "7 Günlük Kahve Rozeti",
    badgeShortLabel: "Kahve Destekçisi",
    durationLabel: "7 Gün",
    durationDays: 7,
    tagline: "Gece kodlamasına sıcacık bir mola ve reklamsız altyapıya destek.",
    badgeDescription:
      "Bir Bardak Türk Kahvesi ikram ederek Genç Sosyal'in sunucu ve reklamsız topluluk altyapısına 7 gün boyunca gönüllü destek veren kullanıcı rozeti.",
    perks: [
      "Profilinde ve gönderilerinde 7 gün boyunca tıklanabilir Kahve Rozeti",
      "Rozete tıklayan kullanıcılar destekçi detaylarını görüntüleyebilir",
      "Tamamen gönüllü — hiçbir temel özellik ödeme duvarı arkasında değil",
    ],
    accentBgClass: "bg-amber-500/12 dark:bg-amber-400/15",
    accentTextClass: "text-amber-700 dark:text-amber-300",
    accentBorderClass: "border-amber-500/35",
    badgePillClass:
      "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/20",
  },
  {
    id: "coffee_medium",
    badgeKey: "COFFEE_MEDIUM",
    title: "Büyük Boy Filtre Kahve",
    emoji: "🥤",
    priceLabel: "49,99 TL",
    billingTypeLabel: "Tek seferlik (Tüketilebilir)",
    isConsumable: true,
    isPopular: true,
    badgeTitle: "30 Günlük Geliştirici Dostu Rozeti",
    badgeShortLabel: "Geliştirici Dostu",
    durationLabel: "30 Gün",
    durationDays: 30,
    tagline: "Yeni özellikler, hız iyileştirmeleri ve Genç AI sunucuları için güçlü destek.",
    badgeDescription:
      "Büyük Boy Filtre Kahve ikram ederek Genç Sosyal'in geliştirilmesine ve yeni özelliklerine 30 gün boyunca güç katan Geliştirici Dostu destekçi rozeti.",
    perks: [
      "Profilinde ve tüm gönderilerinde 30 gün boyunca Geliştirici Dostu Rozeti",
      "Rozete tıklandığında destek seviyesi ve geçerlilik bilgisi görüntülenir",
      "Sunucu masraflarına ve yeni sürüm geliştirmelerine doğrudan katkı",
    ],
    accentBgClass: "bg-orange-500/12 dark:bg-orange-400/15",
    accentTextClass: "text-orange-700 dark:text-orange-300",
    accentBorderClass: "border-orange-500/40",
    badgePillClass:
      "bg-orange-500/12 text-orange-700 dark:text-orange-300 border-orange-500/30 hover:bg-orange-500/20",
  },
  {
    id: "coffee_vip",
    badgeKey: "COFFEE_VIP",
    title: "Kodlama Maratonu Termosu",
    emoji: "🏆",
    priceLabel: "99,99 TL",
    billingTypeLabel: "Kalıcı (Tek seferlik VIP)",
    isConsumable: false,
    badgeTitle: "Kalıcı Altın Kahve Rozeti",
    badgeShortLabel: "Altın Destekçi",
    durationLabel: "Kalıcı",
    durationDays: null,
    tagline: "Genç Sosyal'in bağımsız ve ücretsiz geleceğine kalıcı destek imzası.",
    badgeDescription:
      "Kodlama Maratonu Termosu ikram ederek Genç Sosyal'in bağımsız, reklamsız ve ücretsiz vizyonuna kalıcı destek veren seçkin Altın Kahve Rozeti.",
    perks: [
      "Hesabında süresiz (kalıcı) Altın Kahve Rozeti ve profil vitrini",
      "Google Play üzerinden 'Satın Alımları Geri Yükle' ile cihazlar arası kalıcı koruma",
      "Tüm gönderilerde, yorumlarda ve profilde tıklanabilir altın destekçi rozeti",
    ],
    accentBgClass: "bg-yellow-500/15 dark:bg-yellow-400/15",
    accentTextClass: "text-yellow-700 dark:text-yellow-300",
    accentBorderClass: "border-yellow-500/45",
    badgePillClass:
      "bg-yellow-500/15 text-yellow-800 dark:text-yellow-300 border-yellow-500/35 hover:bg-yellow-500/25",
  },
] as const;

export function getCoffeeTierById(id?: string | null): CoffeeTierWebSpec | undefined {
  if (!id) return undefined;
  return COFFEE_TIERS.find(
    (t) => t.id === id || t.badgeKey.toLowerCase() === id.toLowerCase()
  );
}
