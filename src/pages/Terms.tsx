import React, { useEffect } from "react";
import { Link, useNavigate } from "react-router";
import {
  ArrowLeft,
  FileText,
  Shield,
  Scale,
  BadgeCheck,
  Users,
  Rocket,
  AlertTriangle,
  BookOpen,
  Printer,
  Gavel,
  CheckCircle2,
  Mail,
} from "lucide-react";
import { useSEO } from "../hooks/useSEO";
import { DataControllerCard } from "../components/legal/DataControllerCard";

const TOC_ITEMS = [
  { id: "madde-1", label: "1. Taraflar, Veri Sorumlusu ve Sözleşmenin Kapsamı" },
  { id: "madde-2", label: "2. Platform Hizmetlerinin Tanımı ve Niteliği" },
  { id: "madde-3", label: "3. Üyelik Şartları, Yaş Sınırları ve Yasal Temsilci" },
  { id: "madde-4", label: "4. Hesap Güvenliği, 2FA, Çoklu Hesap ve Bot Koruması" },
  { id: "madde-5", label: "5. Fikri Mülkiyet, Proje Hakları ve Gösterim Lisansı" },
  { id: "madde-6", label: "6. Telif Hakkı İhlali ve İhbar-Kaldır Usulü (5846 FSEK)" },
  { id: "madde-7", label: "7. Hikâyeler, Scroll, Müzik ve Medya Paylaşım Kuralları" },
  { id: "madde-8", label: "8. Topluluklar, Takımlar, TEKNOFEST ve Genç Lig / Quiz" },
  { id: "madde-9", label: "9. Genç AI (Yapay Zekâ) Kullanım Kuralları ve Sınırları" },
  { id: "madde-10", label: "10. Mavi Tik (Doğrulanmış Hesap) Politikası" },
  { id: "madde-11", label: "11. Topluluk Standartları ve Yasaklı Davranışlar" },
  { id: "madde-12", label: "12. Moderasyon, Yaptırım Kademeleri ve İtiraz Hakkı" },
  { id: "madde-13", label: "13. 5651 Sayılı Kanun Kapsamında Yer Sağlayıcı Statüsü" },
  { id: "madde-14", label: "14. Hizmet Sürekliliği, Sorumluluk Sınırı ve Mücbir Sebep" },
  { id: "madde-15", label: "15. Sözleşmenin Feshi, Güncellemeler ve Yetkili Hukuk" },
] as const;

export function Terms() {
  const navigate = useNavigate();

  useSEO({
    title: "Kullanım Şartları | Genç Sosyal",
    description:
      "Genç Sosyal platformu üyelik sözleşmesi, kullanım şartları, 15 yaş altı çocuk güvenliği, Cloudflare Turnstile, Genç AI (Huwen 1.1 & 1.9), iTunes Search API müzik ön izlemeleri ve topluluk kuralları.",
    canonicalPath: "/terms",
    allowIndexing: true,
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] py-8 sm:py-12 px-4 transition-colors">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Top Legal Center Navigation */}
        <div className="m3-card rounded-[28px] p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 print:hidden">
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs sm:text-sm font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)] hover:text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Geri Dön</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)] hover:text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
              title="Bu belgeyi yazdır veya PDF olarak kaydet"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Yazdır</span>
            </button>
          </div>

          <nav
            aria-label="Yasal Metinler Menüsü"
            className="flex flex-wrap items-center gap-2"
          >
            <Link
              to="/privacy"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)] hover:text-[var(--md-sys-color-on-surface)] transition-colors"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Gizlilik Politikası</span>
            </Link>
            <Link
              to="/terms"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Kullanım Şartları</span>
            </Link>
            <Link
              to="/kvkk"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)] hover:text-[var(--md-sys-color-on-surface)] transition-colors"
            >
              <Scale className="w-3.5 h-3.5" />
              <span>KVKK Aydınlatma Metni</span>
            </Link>
          </nav>
        </div>

        {/* Main Document Card */}
        <article className="m3-card rounded-[32px] overflow-hidden">
          <header className="border-b border-[var(--md-sys-color-outline-variant)] p-6 sm:p-10 bg-[var(--md-sys-color-surface-container-low)]">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2.5">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
                  Üyelik Sözleşmesi &amp; Topluluk Kuralları • Sürüm 2026.4
                </span>
                <h1 className="text-2xl sm:text-3xl font-black text-[var(--md-sys-color-on-surface)] tracking-tight">
                  Kullanım Şartları ve Hizmet Sözleşmesi
                </h1>
                <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-2xl leading-relaxed">
                  İşbu Kullanım Şartları ve Üyelik Sözleşmesi; Genç Sosyal platformuna erişiminizi,
                  hesap oluşturmanızı, içerik ve proje paylaşımlarınızı, topluluk ve yarışma
                  katılımlarınızı, yapay zekâ araçlarını kullanımınızı, fikri mülkiyet haklarınızı
                  ve moderasyon süreçlerini düzenleyen hukuken bağlayıcı hükümleri içerir.
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] opacity-85 pt-1 tabular-nums">
                  <span>Son Güncelleme: Aralık 2026</span>
                  <span>•</span>
                  <span>Geçerli Hukuk: Türkiye Cumhuriyeti Hukuku</span>
                  <span>•</span>
                  <span>İletişim: gencsosyall@gmail.com</span>
                </div>
              </div>
              <div className="hidden sm:flex w-14 h-14 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] items-center justify-center shrink-0">
                <FileText className="w-7 h-7" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mt-6 pt-6 border-t border-[var(--md-sys-color-outline-variant)]">
              <div className="p-4 rounded-[22px] bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface)] mb-1.5">
                  <Rocket className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                  <span>Üretici Mülkiyeti</span>
                </div>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                  Paylaştığınız yazılım, tasarım, makale ve TEKNOFEST projelerinin fikri mülkiyeti
                  size ve takımınıza aittir; platform mülkiyeti devralmaz.
                </p>
              </div>

              <div className="p-4 rounded-[22px] bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface)] mb-1.5">
                  <BadgeCheck className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                  <span>Şeffaf Doğrulama</span>
                </div>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                  Mavi Tik yalnızca kriterleri karşılayan özgün hesaplara ücretsiz verilir; satın
                  alınamaz, devredilemez ve ihlal hâlinde geri alınır.
                </p>
              </div>

              <div className="p-4 rounded-[22px] bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface)] mb-1.5">
                  <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Güvenli ve Adil Topluluk</span>
                </div>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                  Siber zorbalık, nefret söylemi, bot manipülasyonu ve yarışma hilelerine sıfır
                  tolerans uygulanır; her kullanıcı itiraz hakkına sahiptir.
                </p>
              </div>
            </div>
          </header>

          {/* Table of Contents */}
          <div className="px-6 sm:px-10 pt-6 sm:pt-8">
            <div className="p-5 rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface)] mb-3">
                <BookOpen className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                <span>İçindekiler</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5">
                {TOC_ITEMS.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className="text-xs sm:text-[13px] font-medium text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-primary)] transition-colors py-0.5"
                  >
                    {item.label}
                  </a>
                ))}
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-10 space-y-10 text-sm sm:text-[15px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
            {/* MADDE 1 */}
            <section id="madde-1" className="space-y-4 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  1
                </span>
                Taraflar, Veri Sorumlusu ve Sözleşmenin Kapsamı
              </h2>
              <p>
                İşbu Kullanım Şartları ve Üyelik Sözleşmesi (&quot;Sözleşme&quot;), Platform
                işleticisi, 5651 sayılı Kanun kapsamında yer sağlayıcı ve 6698 sayılı KVKK
                kapsamında veri sorumlusu sıfatını haiz{" "}
                <strong className="text-[var(--md-sys-color-on-surface)]">
                  Genç Sosyal Platformu Yönetimi (Bitlis / Türkiye)
                </strong>{" "}
                (&quot;Genç Sosyal&quot; veya &quot;Platform&quot;) ile{" "}
                <strong className="text-[var(--md-sys-color-on-surface)]">gencsosyal.com</strong>{" "}
                üzerinden sunulan hizmetlere erişen, ziyaretçi olarak içerikleri görüntüleyen veya
                hesap oluşturarak üye olan gerçek veya tüzel kişiler (&quot;Kullanıcı&quot; veya
                &quot;Üye&quot;) arasında elektronik ortamda akdedilmiştir.
              </p>

              <DataControllerCard compact />
              <p>
                Kayıt ekranında ilgili onay kutusunu işaretleyip üyelik işlemini tamamlayarak ya da
                Platform&apos;u ziyaretçi sıfatıyla kullanarak işbu Sözleşme&apos;nin tamamını
                okuduğunuzu, anladığınızı ve tüm hükümleriyle bağlı olduğunuzu kabul ve beyan
                edersiniz. Bu Sözleşme&apos;yi kabul etmiyorsanız Platform&apos;u kullanmamanız
                gerekir.{" "}
                <Link to="/privacy" className="text-[var(--md-sys-color-primary)] font-semibold hover:underline">
                  Gizlilik Politikası
                </Link>{" "}
                ve{" "}
                <Link to="/kvkk" className="text-[var(--md-sys-color-primary)] font-semibold hover:underline">
                  KVKK Aydınlatma Metni
                </Link>{" "}
                bu Sözleşme&apos;nin ayrılmaz ekleridir.
              </p>
            </section>

            {/* MADDE 2 */}
            <section id="madde-2" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  2
                </span>
                Platform Hizmetlerinin Tanımı ve Niteliği
              </h2>
              <p>
                Genç Sosyal; gençlerin, öğrencilerin, yazılımcıların, tasarımcıların, araştırmacıların
                ve teknoloji kulüplerinin bir araya gelerek üretim yapabildiği, sosyalleşebildiği ve
                portföylerini geliştirebildiği çok modüllü bir dijital platformdur. Platform
                kapsamında sunulan başlıca hizmetler şunlardır:
              </p>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>Metin, görsel, anket ve kısa video (Scroll) tabanlı sosyal içerik akışı ve keşfet sistemi,</li>
                <li>24 saatlik Hikâyeler (Stories), çıkartma/müzik stüdyosu ve profilde kalıcı Öne Çıkanlar (Highlights),</li>
                <li>Açık kaynak ve yazılım/tasarım odaklı Proje Vitrinleri, Takım Kurma ve TEKNOFEST Köşesi,</li>
                <li>İlgi alanına dayalı Topluluklar (Communities), Doğrudan Mesajlaşma (DM) ve Web Push bildirimleri,</li>
                <li>Bilgi ve yetkinlik temelli Genç Lig ile Genç Quiz etkileşimli yarışma modülleri,</li>
                <li>Öğrenme ve üretkenliği destekleyen platform içi Genç AI asistanı.</li>
              </ul>
              <p>
                Genç Sosyal, sunduğu temel sosyal ağ ve üretim hizmetlerini ücretsiz olarak sunar;
                ilerleyen dönemlerde isteğe bağlı yeni özellikler ekleme, mevcut modülleri geliştirme
                veya teknik nedenlerle geçici olarak askıya alma hakkını saklı tutar.
              </p>
            </section>

            {/* MADDE 3 */}
            <section id="madde-3" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  3
                </span>
                Üyelik Şartları, Yaş Sınırları ve Yasal Temsilci Onayı
              </h2>
              <ul className="list-disc pl-5 space-y-2.5">
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Doğru ve Güncel Bilgi Beyanı:
                  </strong>{" "}
                  Üyelik kaydı sırasında geçerli, erişiminiz bulunan bir e-posta adresi, başkalarını
                  yanıltmayacak bir kullanıcı adı ve talep edildiğinde doğru doğum tarihi bilgisi
                  sağlamakla yükümlüsünüz. Sahte kimlik veya başkasının adına izinsiz hesap açmak
                  yasaktır.
                </li>
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    10 Ekim 2026 Yönetmeliği ve Yaş Sınıflandırması:
                  </strong>{" "}
                  15 yaşından küçük bireylerin standart kamuya açık sosyal medya hesabı açması
                  mevzuat gereği kısıtlanmıştır. 15 ile 18 yaş arasındaki genç kullanıcılar, Türk
                  Medeni Kanunu ve 10 Ekim 2026 Çocuk ve Genç Dijital Güvenlik Yönetmeliği uyarınca
                  yasal temsilcilerinin (veli/vasi) bilgisi dahilinde Platform&apos;u kullanabilir;
                  bu hesaplara varsayılan gizli profil, arama motoru kapalı olma, yabancılardan
                  mesaj kısıtlaması ve dijital refah korumaları uygulanır.
                </li>
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Kullanıcı Adı Politikası:
                  </strong>{" "}
                  Başkalarının tescilli markalarını, kamu kurumlarını, kişilik haklarını ihlal eden
                  veya argo/hakaret barındıran kullanıcı adları tahsis edilemez; tespit edilmesi
                  hâlinde Genç Sosyal kullanıcı adını değiştirme veya geri alma hakkına sahiptir.
                </li>
              </ul>
            </section>

            {/* MADDE 4 */}
            <section id="madde-4" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  4
                </span>
                Hesap Güvenliği, 2FA, Çoklu Hesap ve Bot Koruması
              </h2>
              <p>
                Hesabınızın parolasını, e-posta doğrulama (OTP) kodlarını ve İki Faktörlü Doğrulama
                (2FA) kurtarma kodlarını gizli tutmak tamamen Kullanıcı&apos;nın sorumluluğundadır.
                Hesabınız üzerinden gerçekleştirilen tüm işlem ve paylaşımlar, aksini kanıtlayıcı
                resmî güvenlik bildirimi yapılmadığı sürece tarafınızca yapılmış kabul edilir.
              </p>
              <p>
                Genç Sosyal, meşru amaçlarla (örneğin kişisel hesap + proje/topluluk hesabı) sınırlı
                sayıda çoklu hesap geçişine izin verir. Ancak yaptırımlardan (askıya alma veya
                engelleme) kaçınmak, sahte beğeni/oy/takipçi üretmek veya spam yaymak amacıyla
                birden fazla hesap açmak (ban evasion / astroturfing) kesinlikle yasaktır. Giriş ve
                kayıt ekranlarında uygulanan Cloudflare Turnstile bot korumasını veya hız sınırlarını
                (rate-limit) atlatmaya yönelik otomatik araç, betik (script) veya tersine mühendislik
                girişimleri sözleşmenin ağır ihlalidir.
              </p>
            </section>

            {/* MADDE 5 */}
            <section id="madde-5" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  5
                </span>
                Fikri Mülkiyet, Proje Hakları ve Gösterim Lisansı
              </h2>
              <p>
                <strong className="text-[var(--md-sys-color-on-surface)]">
                  5.1. Kullanıcı İçeriklerinin Mülkiyeti:
                </strong>{" "}
                Platform&apos;da paylaştığınız gönderiler, görseller, videolar, teknik makaleler,
                açık kaynak kod bağlantıları, tasarımlar ve TEKNOFEST / öğrenci projeleri üzerindeki
                tüm fikri ve sınai mülkiyet hakları tamamen size (veya ilgili proje takımınıza/lisans
                sahiplerine) aittir. Genç Sosyal, içeriklerinizin mülkiyetini talep etmez.
              </p>
              <p>
                <strong className="text-[var(--md-sys-color-on-surface)]">
                  5.2. Platforma Verilen Teknik Gösterim Lisansı:
                </strong>{" "}
                Platform&apos;da içerik yayınlayarak Genç Sosyal&apos;e; bu içeriği yalnızca hizmetin
                sunulması, akışlarda ve aramalarda görüntülenmesi, mobil/masaüstü ekranlara uygun
                biçimde boyutlandırılması, önbelleklenmesi ve gizlilik ayarlarınız dahilinde diğer
                kullanıcılara aktarılması amacıyla dünya çapında, münhasır olmayan, ücretsiz ve
                alt lisanslanabilir (yalnızca teknik barındırma/CDN altyapısı için) bir kullanım
                lisansı vermiş olursunuz. Bu lisans, içeriği veya hesabınızı sildiğinizde (teknik
                yedekleme döngüsü tamamlandığında) kendiliğinden sona erer.
              </p>
              <p>
                <strong className="text-[var(--md-sys-color-on-surface)]">
                  5.3. Genç Sosyal&apos;in Marka ve Yazılım Hakları:
                </strong>{" "}
                &quot;Genç Sosyal&quot; markası, logosu, arayüz tasarımı, kaynak kodları, veritabanı
                yapısı, Genç Lig / Genç Quiz formatları ve platform görselleri 5846 sayılı FSEK ve
                6769 sayılı SMK kapsamında korunmaktadır. Yazılı izin alınmaksızın kopyalanamaz,
                ticari amaçla çoğaltılamaz veya taklit edilemez.
              </p>
            </section>

            {/* MADDE 6 */}
            <section id="madde-6" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  6
                </span>
                Telif Hakkı İhlali ve İhbar-Kaldır Usulü (5846 Sayılı FSEK)
              </h2>
              <p>
                Kullanıcılar, başkalarına ait telifli eserleri, yazılımları, görselleri, videoları
                veya müzik parçalarını hak sahibinin izni veya geçerli bir açık kaynak / Creative
                Commons lisansı olmaksızın paylaşamaz. Açık kaynak projelerin sergilenmesinde ilgili
                lisans koşullarına (MIT, Apache-2.0, GPL vb.) ve kaynak gösterme (attribution)
                yükümlülüğüne uyulması zorunludur.
              </p>
              <p>
                Fikri mülkiyet hakkının ihlal edildiğini düşünen hak sahipleri; ihlale konu içeriğin
                URL adresini, hak sahipliğini tevsik eden belgeleri ve iletişim bilgilerini{" "}
                <strong className="text-[var(--md-sys-color-on-surface)]">gencsosyall@gmail.com</strong>{" "}
                adresine ileterek kaldırma talebinde bulunabilir. Usulüne uygun telif bildirimleri
                en geç 72 saat içinde incelenir ve ihlal tespit edilen içerik yayından kaldırılır.
                Tekrarlanan telif ihlalleri hesabın kalıcı olarak kapatılmasına yol açar.
              </p>
            </section>

            {/* MADDE 7 */}
            <section id="madde-7" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  7
                </span>
                Hikâyeler, Scroll, Müzik ve Medya Paylaşım Kuralları
              </h2>
              <p>
                Scroll dikey video akışında ve Hikâye Stüdyosunda paylaşılan tüm görsel, video,
                çıkartma, metin ve müzik içerikleri işbu Sözleşme&apos;deki topluluk standartlarına
                tabidir. Kullanıcılar; başka kullanıcıların açık rızası olmaksızın özel görüntülerini
                kaydedip yayınlayamaz, telif haklarını ihlal eden ses/video parçalarını ticari
                amaçla dağıtamaz veya gönderi/video hikâyeye aktarım özelliğini başka kullanıcıları
                taciz/hedef gösterme aracı olarak kullanamaz.
              </p>
              <p>
                <strong className="text-[var(--md-sys-color-on-surface)]">
                  iTunes Search API Müzik Ön İzlemeleri:
                </strong>{" "}
                Hikâyeler ve gönderiler için sunulan şarkı arama, albüm kapağı ve 30 saniyelik ses
                ön izleme eşleştirmeleri{" "}
                <strong className="text-[var(--md-sys-color-on-surface)]">iTunes Search API</strong>{" "}
                üzerinden yalnızca platform içi etkileşim amacıyla sağlanır. Bu ön izleme akışlarının
                kaydedilmesi, harici mecralarda yeniden dağıtılması veya ticari amaçla kullanılması
                kesinlikle yasaktır; tüm eser hakları ilgili sanatçı ve yapımcılara aittir.
              </p>
            </section>

            {/* MADDE 8 */}
            <section id="madde-8" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  8
                </span>
                Topluluklar, Takımlar, TEKNOFEST ve Genç Lig / Quiz Kuralları
              </h2>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Topluluk Kurucuları ve Yöneticileri:
                  </strong>{" "}
                  Topluluk kurucuları kendi topluluklarına özgü ek kurallar belirleyebilir; ancak bu
                  kurallar Genç Sosyal&apos;in genel topluluk standartlarına ve yürürlükteki Türk
                  hukukuna aykırı olamaz.
                </li>
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Takımlar ve TEKNOFEST Köşesi:
                  </strong>{" "}
                  Genç Sosyal, teknoloji takımlarının ve yarışmacı öğrencilerin tanışmasını ve proje
                  paylaşmasını kolaylaştıran bağımsız bir platformdur; resmî yarışma düzenleyici
                  kurumların yerine geçmez ve takımlar arası özel sözleşmelere taraf değildir.
                </li>
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Genç Lig ve Genç Quiz Adil Oyun Kuralı:
                  </strong>{" "}
                  Yarışmalarda otomatik yanıtlayıcı bot kullanmak, birden fazla hesapla skor
                  manipülasyonu yapmak, soru havuzunu izinsiz kazımak (scraping) veya sistem
                  açıklarından haksız puan elde etmek diskalifiye ve hesap yaptırımı nedenidir.
                </li>
              </ul>
            </section>

            {/* MADDE 9 */}
            <section id="madde-9" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  9
                </span>
                Genç AI (Yapay Zekâ) Kullanım Kuralları ve Sorumluluk Reddi
              </h2>
              <p>
                <strong className="text-[var(--md-sys-color-on-surface)]">
                  Genç AI (Huwen 1.1 &amp; Huwen 1.9)
                </strong>
                ; hem bağımsız tam ekran sohbet ekranı (<code className="font-mono text-xs">/ai</code>)
                hem de gönderi/biyografi içi hızlı yazım, düzenleme ve etiket önerme asistanı
                olarak eğitim, yazılım geliştirme, beyin fırtınası ve içerik üretimi desteği sağlamak
                amacıyla tasarlanmış üretken yapay zekâ araçlarıdır. Kullanıcılar Genç AI&apos;ı
                kullanırken aşağıdaki hususları kabul eder:
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  Yapay zekâ çıktıları zaman zaman hatalı, eksik veya güncel olmayan bilgiler
                  içerebilir; bu nedenle çıktılar{" "}
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    hukuki, tıbbi, psikolojik veya finansal profesyonel danışmanlık yerine geçmez
                  </strong>{" "}
                  ve kullanıcı tarafından doğrulanmalıdır.
                </li>
                <li>
                  Genç AI aracılığıyla zararlı yazılım/exploit kodu üretmek, siber saldırı planlamak,
                  dezenformasyon veya nefret söylemi oluşturmak, sınav/yarışma hilesi yapmak veya
                  üçüncü kişilerin kişisel verilerini işlemek yasaktır.
                </li>
                <li>
                  Genç AI tarafından üretilen içerikleri kendi projenizde veya paylaşımlarınızda
                  kullanırken telif, doğruluk ve etik sorumluluk tamamen Kullanıcı&apos;ya aittir.
                </li>
              </ul>
            </section>

            {/* MADDE 10 */}
            <section id="madde-10" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  10
                </span>
                Mavi Tik (Doğrulanmış Hesap) Politikası
              </h2>
              <p>
                Genç Sosyal&apos;de Mavi Tik rozeti; ilgili hesabın gerçek, özgün ve aktif bir
                bireyi, içerik üreticisini, kurumu/markayı, topluluğu veya projeyi temsil ettiğini
                gösteren bir güven işaretidir.
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  Mavi Tik tamamen ücretsizdir; ücret karşılığı satılamaz, kiralanamaz veya başka
                  bir hesaba devredilemez.
                </li>
                <li>
                  Asgari uygunluk kriterlerini (en az 1.000 gerçek takipçi veya aktif proje/topluluk
                  varlığı, en az 90 günlük hesap yaşı, eksiksiz profil, son 30 günde düzenli etkinlik
                  ve temiz topluluk sicili) karşılamak tek başına otomatik onay hakkı doğurmaz; nihai
                  değerlendirme doğrulama ekibi tarafından yapılır.
                </li>
                <li>
                  Doğrulama sonrasında kullanıcı adını/kimliğini yanıltıcı biçimde değiştiren, sahte
                  veya bot takipçi edinen, yanlış beyanda bulunduğu anlaşılan veya topluluk kurallarını
                  ihlal eden hesapların Mavi Tik rozeti önceden bildirim yapılmaksızın geri alınır.
                </li>
              </ul>
            </section>

            {/* MADDE 11 */}
            <section id="madde-11" className="space-y-4 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  11
                </span>
                Topluluk Standartları ve Yasaklı Davranışlar
              </h2>
              <p>
                Genç Sosyal&apos;de güvenli, yapıcı ve saygılı bir üretim kültürünü korumak amacıyla
                aşağıdaki davranış ve içerikler kesin olarak yasaklanmıştır:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                <div className="p-4 rounded-[22px] bg-rose-500/8 border border-rose-500/25 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-700 dark:text-rose-300">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Taciz, Nefret Söylemi ve Siber Zorbalık</span>
                  </div>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                    Kişilere veya gruplara yönelik hakaret, tehdit, alay/linç organizasyonu, ırk,
                    din, dil, cinsiyet veya engel temelli ayrımcılık ve nefret söylemi yasaktır.
                  </p>
                </div>

                <div className="p-4 rounded-[22px] bg-rose-500/8 border border-rose-500/25 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-700 dark:text-rose-300">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Çocuk İstismarı ve Zararlı İçerikler</span>
                  </div>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                    Çocukların ve gençlerin istismarına, şiddete, kendine zarar vermeye, yasa dışı
                    maddelere, kumara veya müstehcenliğe teşvik eden her türlü içerik derhâl
                    kaldırılır ve yetkili makamlara bildirilir.
                  </p>
                </div>

                <div className="p-4 rounded-[22px] bg-rose-500/8 border border-rose-500/25 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-700 dark:text-rose-300">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Platform Manipülasyonu ve Bot Etkileşim</span>
                  </div>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                    Sahte takipçi/beğeni/yorum üretimi, spam zincirleri, veri kazıma (scraping),
                    Turnstile doğrulamasını aşma denemeleri ve Genç Lig / Quiz hileleri yasaktır.
                  </p>
                </div>

                <div className="p-4 rounded-[22px] bg-rose-500/8 border border-rose-500/25 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-700 dark:text-rose-300">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Kişisel Verilerin İfşası (Doxxing) &amp; Dolandırıcılık</span>
                  </div>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                    Başkalarının kimlik, telefon, adres, okul/aile bilgilerini veya özel
                    yazışmalarını izinsiz ifşa etmek, oltalama (phishing) ve dolandırıcılık
                    bağlantıları yaymak yasaktır.
                  </p>
                </div>

                <div className="p-4 rounded-[22px] bg-rose-500/8 border border-rose-500/25 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-700 dark:text-rose-300">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Sistem Güvenliği ve Altyapı İhlalleri</span>
                  </div>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                    Yetkisiz erişim, API aşırı yükleme (DDoS), güvenlik açığı istismarı ve zararlı
                    yazılım dağıtımı kalıcı hesap kapatma ve hukuki başvuru sebebidir.
                  </p>
                </div>

                <div className="p-4 rounded-[22px] bg-rose-500/8 border border-rose-500/25 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-700 dark:text-rose-300">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Taklitçilik ve Yanıltıcı Dezenformasyon</span>
                  </div>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                    Gerçek kişileri, okulları, kurumları veya Genç Sosyal ekibini izinsiz taklit
                    etmek ve kamu güvenliğini tehlikeye atan kasıtlı dezenformasyon yaymak yasaktır.
                  </p>
                </div>
              </div>
            </section>

            {/* MADDE 12 */}
            <section id="madde-12" className="space-y-4 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  12
                </span>
                Moderasyon, Yaptırım Kademeleri ve İtiraz Hakkı (Appeals)
              </h2>
              <p>
                Genç Sosyal, topluluk güvenliğini sağlamak amacıyla otomatik spam/güvenlik
                filtreleri ile yetkili insan moderatör incelemesini birlikte uygular. İhlalin
                ağırlığına ve tekrarlanma durumuna göre kademeli yaptırım sistemi uygulanır:
              </p>

              <div className="overflow-x-auto rounded-[24px] border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)]">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-bold border-b border-[var(--md-sys-color-outline-variant)]">
                      <th className="p-4">Yaptırım Kademesi</th>
                      <th className="p-4">Uygulama Kapsamı</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--md-sys-color-outline-variant)]">
                    <tr>
                      <td className="p-4 font-bold text-[var(--md-sys-color-on-surface)] align-top">
                        1. Uyarı ve İçerik Kaldırma
                      </td>
                      <td className="p-4 align-top">
                        Kural ihlali içeren gönderi, yorum, hikâye veya projenin yayından
                        kaldırılması ve kullanıcıya gerekçeli bildirim iletilmesi.
                      </td>
                    </tr>
                    <tr>
                      <td className="p-4 font-bold text-[var(--md-sys-color-on-surface)] align-top">
                        2. Geçici Kısıtlama / Askıya Alma
                      </td>
                      <td className="p-4 align-top">
                        Tekrarlanan ihlallerde belirli bir süre boyunca paylaşım, mesajlaşma,
                        yarışma veya hesap erişiminin geçici olarak sınırlandırılması.
                      </td>
                    </tr>
                    <tr>
                      <td className="p-4 font-bold text-[var(--md-sys-color-on-surface)] align-top">
                        3. Kalıcı Askıya Alma (Hesap Kapatma)
                      </td>
                      <td className="p-4 align-top">
                        Ağır güvenlik ihlali, çocuk güvenliği tehdidi, ağır taciz, dolandırıcılık,
                        bot saldırısı veya ısrarlı kural ihlallerinde hesabın süresiz kapatılması.
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="p-4 rounded-[20px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0 mt-1" />
                <p className="text-xs sm:text-sm">
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    İnsan İncelemesi ve İtiraz Hakkı:
                  </strong>{" "}
                  Hesabı geçici veya kalıcı olarak askıya alınan her kullanıcı, askıya alınma
                  ekranı (<code className="font-mono text-xs">/account-suspended</code>) üzerinden
                  gerekçeli savunmasını sunarak resmî itiraz (appeal) başvurusunda bulunabilir.
                  İtirazlar, ilk kararı veren otomatik sistemden bağımsız olarak insan moderasyon
                  ekibince incelenir ve sonucu kullanıcıya bildirilir.
                </p>
              </div>
            </section>

            {/* MADDE 13 */}
            <section id="madde-13" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  13
                </span>
                5651 Sayılı Kanun Kapsamında Yer Sağlayıcı Statüsü
              </h2>
              <p>
                Genç Sosyal, 5651 sayılı İnternet Ortamında Yapılan Yayınların Düzenlenmesi ve Bu
                Yayınlar Yoluyla İşlenen Suçlarla Mücadele Edilmesi Hakkında Kanun kapsamında{" "}
                <strong className="text-[var(--md-sys-color-on-surface)]">yer sağlayıcı</strong>{" "}
                sıfatıyla faaliyet göstermektedir. Kanun&apos;un 5. maddesi uyarınca Genç Sosyal,
                kullanıcılar tarafından oluşturulan içerikleri önceden kontrol etmek veya hukuka
                aykırı bir faaliyetin söz konusu olup olmadığını araştırmakla yükümlü değildir.
                Bununla birlikte, hukuka aykırı içeriklerin platform içi şikâyet araçları veya
                resmî bildirim kanallarıyla haberdar edilmesi hâlinde ilgili içerik teknik imkân
                ölçüsünde derhâl yayından kaldırılır.
              </p>
            </section>

            {/* MADDE 14 */}
            <section id="madde-14" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  14
                </span>
                Hizmet Sürekliliği, Sorumluluk Sınırı ve Mücbir Sebep
              </h2>
              <p>
                Genç Sosyal, hizmetlerin kesintisiz, güvenli ve yüksek performanslı çalışması için
                azami teknik özeni gösterir; ancak bakım çalışmaları, altyapı güncellemeleri, siber
                saldırılar veya üçüncü taraf ağ kesintileri nedeniyle geçici erişim aksaklıkları
                yaşanabilir. Hizmetler &quot;olduğu gibi&quot; (as-is) ve &quot;mevcut olduğu
                ölçüde&quot; sunulur.
              </p>
              <p>
                Doğal afetler, yangın, savaş, grev, genel elektrik veya internet altyapı kesintileri,
                resmî kurum kararları ve öngörülemeyen mücbir sebep hâllerinde Platform&apos;un
                yükümlülüklerini geçici olarak yerine getirememesinden dolayı sorumluluk doğmaz.
                Kullanıcıların kendi aralarındaki özel anlaşmalardan, proje ortaklıklarından veya
                harici bağlantılardan doğabilecek dolaylı zararlardan Genç Sosyal sorumlu tutulamaz.
              </p>
            </section>

            {/* MADDE 15 */}
            <section id="madde-15" className="space-y-4 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  15
                </span>
                Sözleşmenin Feshi, Güncellemeler ve Yetkili Hukuk
              </h2>
              <p>
                Kullanıcılar, diledikleri zaman{" "}
                <strong className="text-[var(--md-sys-color-on-surface)]">
                  Ayarlar &gt; Hesap Güvenliği
                </strong>{" "}
                ekranından hesaplarını kalıcı olarak silerek bu Sözleşme&apos;yi tek taraflı olarak
                sona erdirebilirler. Genç Sosyal de işbu Sözleşme&apos;nin veya mevzuatın ciddi
                biçimde ihlali hâlinde üyeliği askıya alma veya feshetme hakkını saklı tutar.
              </p>
              <p>
                Genç Sosyal, yasal düzenlemeler ve platform geliştirmeleri doğrultusunda bu Kullanım
                Şartlarını güncelleyebilir. Güncellenen metin yayınlandığı tarihte yürürlüğe girer
                ve esaslı değişiklikler sistem duyuruları aracılığıyla bildirilir. Güncelleme
                sonrasında Platform&apos;u kullanmaya devam etmeniz yeni şartları kabul ettiğiniz
                anlamına gelir.
              </p>
              <div className="p-4 rounded-[20px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] flex items-start gap-3">
                <Gavel className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0 mt-1" />
                <p className="text-xs sm:text-sm">
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Uygulanacak Hukuk ve Yetkili Mahkemeler:
                  </strong>{" "}
                  İşbu Sözleşme&apos;nin yorumlanmasında ve uygulanmasında{" "}
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Türkiye Cumhuriyeti hukuku
                  </strong>{" "}
                  geçerlidir. Bu Sözleşme&apos;den doğabilecek uyuşmazlıkların çözümünde tüketicinin
                  veya ilgili kişinin yasal hakları saklı kalmak kaydıyla Türkiye Cumhuriyeti
                  mahkemeleri ve icra daireleri yetkilidir.
                </p>
              </div>

              <div className="p-5 rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3 text-xs sm:text-sm">
                  <Mail className="w-5 h-5 text-[var(--md-sys-color-primary)] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-[var(--md-sys-color-on-surface)]">
                      Hukuki Bildirimler ve Destek
                    </p>
                    <p className="mt-0.5">
                      Kullanım şartları, telif hakkı bildirimleri veya topluluk kuralları hakkında{" "}
                      <strong className="text-[var(--md-sys-color-on-surface)]">
                        gencsosyall@gmail.com
                      </strong>{" "}
                      adresinden bizimle iletişime geçebilirsiniz.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    to="/privacy"
                    className="inline-flex items-center justify-center px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] hover:opacity-90 text-xs font-bold transition-opacity"
                  >
                    Gizlilik Politikası
                  </Link>
                  <Link
                    to="/kvkk"
                    className="inline-flex items-center justify-center px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:opacity-90 text-xs font-bold transition-opacity"
                  >
                    KVKK Aydınlatma Metni
                  </Link>
                </div>
              </div>
            </section>
          </div>
        </article>
      </div>
    </div>
  );
}
