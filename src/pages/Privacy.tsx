import React, { useEffect } from "react";
import { Link, useNavigate } from "react-router";
import {
  ArrowLeft,
  Shield,
  Lock,
  BadgeCheck,
  UserCheck,
  FileText,
  Scale,
  CheckCircle2,
  BookOpen,
  Printer,
  Mail,
  Bell,
  Server,
  EyeOff,
} from "lucide-react";
import { useSEO } from "../hooks/useSEO";
import { DataControllerCard } from "../components/legal/DataControllerCard";

const TOC_ITEMS = [
  { id: "madde-1", label: "1. Veri Sorumlusu, Amaç ve Politikanın Kapsamı" },
  { id: "madde-2", label: "2. Tanımlar ve Temel Gizlilik İlkelerimiz" },
  { id: "madde-3", label: "3. Toplanan ve İşlenen Veri Kategorileri" },
  { id: "madde-4", label: "4. Kişisel Verilerin İşlenme Amaçları" },
  { id: "madde-5", label: "5. Genç ve Çocuk Kullanıcıların Gizliliği" },
  { id: "madde-6", label: "6. Hikâyeler, Scroll, Mesajlaşma ve Genç AI Gizliliği" },
  { id: "madde-7", label: "7. Mavi Tik Doğrulama Sürecinde Veri Gizliliği" },
  { id: "madde-8", label: "8. Çerezler, Yerel Depolama ve Web Push Bildirimleri" },
  { id: "madde-9", label: "9. Güvenlik Altyapısı ve Bot Koruması (Turnstile)" },
  { id: "madde-10", label: "10. Verilerin Paylaşılması ve Üçüncü Taraf Hizmetler" },
  { id: "madde-11", label: "11. Veri Saklama, Arşivleme ve İmha Süreleri" },
  { id: "madde-12", label: "12. Kullanıcı Gizlilik Kontrolleri ve Hesap Silme" },
  { id: "madde-13", label: "13. Veri İhlali Yönetimi ve Bildirim Süreci" },
  { id: "madde-14", label: "14. Politika Değişiklikleri ve Resmi İletişim Kanalları" },
] as const;

export function Privacy() {
  const navigate = useNavigate();

  useSEO({
    title: "Gizlilik Politikası | Genç Sosyal",
    description:
      "Genç Sosyal kullanıcı gizliliği, kişisel verilerin korunması, 15 yaş altı çocuk güvenliği, Cloudflare Turnstile, Genç AI (Huwen 1.1 & 1.9), iTunes Search API ve veri saklama politikası.",
    canonicalPath: "/privacy",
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Gizlilik Politikası</span>
            </Link>
            <Link
              to="/terms"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)] hover:text-[var(--md-sys-color-on-surface)] transition-colors"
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
          {/* Header Banner */}
          <header className="border-b border-[var(--md-sys-color-outline-variant)] p-6 sm:p-10 bg-[var(--md-sys-color-surface-container-low)]">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2.5">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
                  Resmî Yasal Doküman • Sürüm 2026.4
                </span>
                <h1 className="text-2xl sm:text-3xl font-black text-[var(--md-sys-color-on-surface)] tracking-tight">
                  Gizlilik Politikası ve Veri Güvenliği İlkeleri
                </h1>
                <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-2xl leading-relaxed">
                  Genç Sosyal; gençlerin, öğrencilerin, yazılımcıların, tasarımcıların ve teknoloji
                  takımlarının projelerini sergilediği, bilgi ürettiği ve güvenle sosyalleştiği
                  bağımsız bir dijital platformdur. Bu Gizlilik Politikası; kişisel verilerinizin
                  hangi ilkeler doğrultusunda toplandığını, işlendiğini, saklandığını, korunduğunu
                  ve gizlilik haklarınızı nasıl kullanabileceğinizi tüm ayrıntılarıyla açıklar.
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] opacity-85 pt-1 tabular-nums">
                  <span>Son Güncelleme: Aralık 2026</span>
                  <span>•</span>
                  <span>Alan Adı: gencsosyal.com</span>
                  <span>•</span>
                  <span>İletişim: gencsosyall@gmail.com</span>
                </div>
              </div>
              <div className="hidden sm:flex w-14 h-14 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] items-center justify-center shrink-0">
                <Shield className="w-7 h-7" />
              </div>
            </div>

            {/* Key Privacy Highlights */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mt-6 pt-6 border-t border-[var(--md-sys-color-outline-variant)]">
              <div className="p-4 rounded-[22px] bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface)] mb-1.5">
                  <Lock className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                  <span>Veri Satışı ve Reklam Takibi Yoktur</span>
                </div>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                  Kişisel verileriniz üçüncü taraf reklam ağlarına, veri simsarlarına veya profilleme
                  şirketlerine hiçbir koşulda satılmaz, kiralanmaz veya ticari amaçla aktarılmaz.
                </p>
              </div>

              <div className="p-4 rounded-[22px] bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface)] mb-1.5">
                  <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Varsayılan Genç Koruması</span>
                </div>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                  15-18 yaş grubundaki genç hesaplar için gizli profil, dış arama motoru engeli,
                  ekran süresi limiti ve mesaj güvenliği varsayılan olarak etkinleştirilir.
                </p>
              </div>

              <div className="p-4 rounded-[22px] bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface)] mb-1.5">
                  <BadgeCheck className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                  <span>Tasarım Gereği Güvenlik</span>
                </div>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                  Argon2id parola özetleme, şifreli 2FA, HttpOnly oturum çerezleri ve Cloudflare
                  Turnstile koruması ile hesabınız uçtan uca güvence altındadır.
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

          {/* Content Sections */}
          <div className="p-6 sm:p-10 space-y-10 text-sm sm:text-[15px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
            {/* MADDE 1 */}
            <section id="madde-1" className="space-y-4 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  1
                </span>
                Veri Sorumlusunun Kimliği, Amaç ve Politikanın Kapsamı
              </h2>
              <p>
                İşbu Gizlilik Politikası (&quot;Politika&quot;) kapsamında kişisel verileriniz,
                6698 sayılı Kişisel Verilerin Korunması Kanunu uyarınca{" "}
                <strong className="text-[var(--md-sys-color-on-surface)]">veri sorumlusu</strong>{" "}
                sıfatıyla{" "}
                <strong className="text-[var(--md-sys-color-on-surface)]">
                  Genç Sosyal Platformu Yönetimi (Bitlis / Türkiye)
                </strong>{" "}
                (&quot;Genç Sosyal&quot; veya &quot;Platform&quot;) tarafından işlenmektedir.
                Politika;{" "}
                <strong className="text-[var(--md-sys-color-on-surface)]">gencsosyal.com</strong>{" "}
                alan adı, alt alan adları, mobil uyumlu web uygulaması (PWA), uygulama programlama
                arayüzleri (API), gerçek zamanlı WebSocket iletişim kanalları, Web Push bildirim
                servisi ve platform bünyesindeki tüm modüller (Gönderi Akışı, Scroll Kısa Video
                Akışı, Hikâyeler ve Öne Çıkanlar, Projeler, Takımlar, Topluluklar, TEKNOFEST
                Köşesi, Genç Lig, Genç Quiz, Genç AI ve Doğrudan Mesajlaşma) üzerinden elde edilen
                kişisel ve teknik verilerin korunmasına ilişkin esasları düzenler.
              </p>

              <DataControllerCard compact />
              <p>
                Bu Politika, 6698 sayılı Kişisel Verilerin Korunması Kanunu (&quot;KVKK&quot;),
                5651 sayılı İnternet Ortamında Yapılan Yayınların Düzenlenmesi ve Bu Yayınlar
                Yoluyla İşlenen Suçlarla Mücadele Edilmesi Hakkında Kanun, 10 Ekim 2026 tarihli
                Çocuk ve Genç Dijital Güvenlik Yönetmeliği ve ilgili ikincil mevzuat ile tam
                uyumlu olarak hazırlanmıştır. Platformu ziyaret ederek, hesap oluşturarak veya
                hizmetlerimizi kullanarak bu Politika&apos;da açıklanan veri işleme uygulamaları
                hakkında bilgilendirildiğinizi kabul etmiş olursunuz.
              </p>
              <p>
                Bu Politika, Genç Sosyal&apos;in{" "}
                <Link to="/terms" className="text-[var(--md-sys-color-primary)] font-semibold hover:underline">
                  Kullanım Şartları
                </Link>{" "}
                ve{" "}
                <Link to="/kvkk" className="text-[var(--md-sys-color-primary)] font-semibold hover:underline">
                  KVKK Aydınlatma Metni
                </Link>{" "}
                ile ayrılmaz bir bütündür. Üçüncü taraf web sitelerine (örneğin kullanıcıların
                profil veya projelerinde paylaştığı GitHub, kişisel portföy veya dış kaynak
                bağlantılarına) yönlendirildiğinizde, söz konusu harici sitelerin kendi gizlilik
                politikaları geçerli olur ve Genç Sosyal bu harici ortamların veri uygulamalarından
                sorumlu değildir.
              </p>
            </section>

            {/* MADDE 2 */}
            <section id="madde-2" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  2
                </span>
                Tanımlar ve Temel Gizlilik İlkelerimiz
              </h2>
              <p>
                Genç Sosyal, &quot;Tasarım Gereği Gizlilik&quot; (Privacy by Design) ve
                &quot;Varsayılan Olarak Gizlilik&quot; (Privacy by Default) yaklaşımlarını yazılım
                mimarisine doğrudan entegre eder. Tüm veri işleme süreçlerimiz aşağıdaki beş temel
                ilkeye tabidir:
              </p>
              <ul className="space-y-2.5 pl-1">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0 mt-1" />
                  <div>
                    <strong className="text-[var(--md-sys-color-on-surface)]">
                      Veri Minimizasyonu İlkesi:
                    </strong>{" "}
                    Yalnızca ilgili platform özelliğinin çalışması, güvenliğinin sağlanması veya
                    yasal yükümlülüklerin yerine getirilmesi için kesin olarak gerekli olan asgari
                    düzeyde veri toplanır. Gereksiz kimlik veya biyometrik veri talep edilmez.
                  </div>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0 mt-1" />
                  <div>
                    <strong className="text-[var(--md-sys-color-on-surface)]">
                      Amaçla Bağlılık ve Ölçülülük:
                    </strong>{" "}
                    Güvenlik amacıyla toplanan bir veri (örneğin oturum IP özeti veya 2FA gizli
                    anahtarı), hiçbir zaman pazarlama, profilleme veya reklam hedefleme amacıyla
                    kullanılmaz.
                  </div>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0 mt-1" />
                  <div>
                    <strong className="text-[var(--md-sys-color-on-surface)]">
                      Şeffaflık ve Kullanıcı Denetimi:
                    </strong>{" "}
                    Kullanıcılar hangi verilerinin kimlere görüneceğini, arama motorlarında yer
                    alıp almayacağını, mesaj izinlerini ve bildirim kanallarını Ayarlar panelinden
                    anlık olarak yönetebilir.
                  </div>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0 mt-1" />
                  <div>
                    <strong className="text-[var(--md-sys-color-on-surface)]">
                      Doğruluk ve Güncellik:
                    </strong>{" "}
                    Kullanıcıların profil, iletişim ve tercih bilgilerini diledikleri zaman
                    güncelleyebilmeleri ve hatalı kayıtların düzeltilmesini talep edebilmeleri için
                    kesintisiz self-servis araçlar sunulur.
                  </div>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0 mt-1" />
                  <div>
                    <strong className="text-[var(--md-sys-color-on-surface)]">
                      Süre Sınırlaması ve Güvenli İmha:
                    </strong>{" "}
                    İşleme amacı ortadan kalkan ve yasal saklama süresi sona eren veriler, geri
                    döndürülemez biçimde silinir, yok edilir veya anonimleştirilir.
                  </div>
                </li>
              </ul>
            </section>

            {/* MADDE 3 */}
            <section id="madde-3" className="space-y-4 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  3
                </span>
                Toplanan ve İşlenen Veri Kategorileri
              </h2>
              <p>
                Genç Sosyal&apos;i kullanırken doğrudan sizin sağladığınız veriler ile platformun
                güvenli ve kararlı çalışması sırasında otomatik olarak oluşan teknik veriler aşağıda
                kategoriler hâlinde detaylandırılmıştır:
              </p>

              <div className="space-y-3.5">
                <div className="p-4 rounded-[22px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-1.5">
                  <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                    3.1. Hesap, Kimlik ve Profil Bilgileri
                  </h3>
                  <p className="text-xs sm:text-sm">
                    Üyelik sırasında ve profil düzenleme ekranlarında paylaştığınız kullanıcı adı
                    (<code className="font-mono text-xs">@kullaniciadi</code>), görünen ad,
                    e-posta adresi, Argon2id algoritmasıyla tek yönlü özetlenmiş (hashlenmiş)
                    parola, isteğe bağlı doğum tarihi ve buna bağlı yaş grubu sınıflandırması
                    (yetişkin / 15-18 genç hesap), biyografi, profil ve kapak görselleri, şehir/konum
                    bilgisi, kişisel web sitesi/GitHub bağlantıları, uzmanlık etiketleri, ilgi
                    alanları ve hesap görünürlük tercihleri.
                  </p>
                </div>

                <div className="p-4 rounded-[22px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-1.5">
                  <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                    3.2. İçerik, Üretim, Medya ve Etkileşim Verileri
                  </h3>
                  <p className="text-xs sm:text-sm">
                    Platform üzerinde oluşturduğunuz metin gönderileri, fotoğraf ve kısa video
                    (Scroll) içerikleri, 24 saatlik hikâyeler (Stories) ile hikâye üzerindeki
                    çıkartma, metin ve müzik eşleşmeleri, kalıcı Öne Çıkanlar (Highlights)
                    koleksiyonları, anket seçenekleri ve oyları, yorumlar, alıntılar, beğeniler,
                    yer imleri (kaydedilenler), takip/takipçi ilişkileri, proje portföy kayıtları,
                    TEKNOFEST ve takım başvuruları, topluluk üyelikleri ve Genç Lig / Genç Quiz
                    yarışma puanları.
                  </p>
                </div>

                <div className="p-4 rounded-[22px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-1.5">
                  <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                    3.3. İletişim, Mesajlaşma ve Destek Kayıtları
                  </h3>
                  <p className="text-xs sm:text-sm">
                    Kullanıcılar arası doğrudan mesajlaşma (DM) metinleri, zaman damgaları ve
                    okundu durumları; hesap doğrulama (OTP) ve şifre sıfırlama e-posta işlem
                    kayıtları; Ayarlar &gt; Yardım &amp; Destek üzerinden ilettiğiniz destek
                    talepleri, içerik şikâyetleri (raporlar) ve askıya alınmış hesap itiraz
                    (appeal) başvurularınız.
                  </p>
                </div>

                <div className="p-4 rounded-[22px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-1.5">
                  <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                    3.4. İşlem Güvenliği, Oturum ve Cihaz Teknik Verileri
                  </h3>
                  <p className="text-xs sm:text-sm">
                    Yetkisiz erişim, hesap ele geçirme ve bot saldırılarını engellemek amacıyla
                    işlenen oturum yenileme belirteç özetleri (Refresh Token hash), iki faktörlü
                    doğrulama (2FA) şifrelenmiş kurulum anahtarları ve kurtarma kodu özetleri,
                    aktif cihazların tarayıcı/işletim sistemi bilgisi (User-Agent), maskelenmiş IP
                    adresleri, Cloudflare güvenlik doğrulama (Turnstile) sonucu, hız sınırı
                    (rate-limit) sayaçları ve denetim kayıtları.
                  </p>
                </div>

                <div className="p-4 rounded-[22px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-1.5">
                  <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                    3.5. Bildirim ve Tercih Verileri
                  </h3>
                  <p className="text-xs sm:text-sm">
                    Açık onayınızla etkinleştirdiğiniz tarayıcı Web Push bildirim abonelik uç
                    noktası (endpoint) ve şifreleme anahtarları (<code className="font-mono text-xs">p256dh</code>,{" "}
                    <code className="font-mono text-xs">auth</code>), tema tercihi (aydınlık,
                    karanlık veya sistem teması), ses tercihi, engellenen/sessize alınan hesaplar
                    ve bildirim kategorisi filtreleri.
                  </p>
                </div>
              </div>
            </section>

            {/* MADDE 4 */}
            <section id="madde-4" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  4
                </span>
                Kişisel Verilerin İşlenme Amaçları
              </h2>
              <p>Toplanan veriler yalnızca aşağıda belirtilen açık ve meşru amaçlarla işlenir:</p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Platform Hizmetlerinin Sunulması:
                  </strong>{" "}
                  Hesap oluşturma, kimlik doğrulama, gönderi/video/hikâye yayınlama, proje ve takım
                  vitrinlerinin çalışması, topluluk etkileşimleri ve gerçek zamanlı mesajlaşmanın
                  kesintisiz sağlanması.
                </li>
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Bilgi Güvenliği ve Suistimalin Önlenmesi:
                  </strong>{" "}
                  Kaba kuvvet (brute-force) parola denemelerinin, otomatik bot kayıtlarının, spam
                  saldırılarının, sahte etkileşimlerin ve yarışma hilelerinin tespit edilerek
                  engellenmesi.
                </li>
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Genç ve Çocuk Kullanıcıların Korunması:
                  </strong>{" "}
                  Yaş grubuna uygun varsayılan gizlilik kalkanlarının, ekran süresi sınırlarının,
                  gece kullanım hatırlatmalarının ve güvenli mesajlaşma kısıtlamalarının
                  uygulanması.
                </li>
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Topluluk Moderasyonu ve Destek Süreçleri:
                  </strong>{" "}
                  Topluluk kurallarını ihlal eden içeriklerin incelenmesi, kullanıcı şikâyetlerinin
                  çözümlenmesi, askıya alınan hesaplara ilişkin insan incelemesi ve itiraz
                  başvurularının değerlendirilmesi.
                </li>
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Yasal Yükümlülüklerin Yerine Getirilmesi:
                  </strong>{" "}
                  5651 sayılı Kanun, 6698 sayılı KVKK ve yetkili adli/idari mercilerin bağlayıcı
                  kararlarından doğan saklama, raporlama ve bilgilendirme görevlerinin ifası.
                </li>
              </ul>
            </section>

            {/* MADDE 5 */}
            <section id="madde-5" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  5
                </span>
                Genç ve Çocuk Kullanıcıların Gizliliği (10 Ekim 2026 Yönetmeliği)
              </h2>
              <p>
                Genç Sosyal, Türkiye&apos;deki genç bireylerin dijital dünyadaki güvenliğini ve
                psikososyal refahını önceliklendirir. 10 Ekim 2026 tarihli Çocuk ve Genç Dijital
                Güvenlik Yönetmeliği ile uyumlu olarak aşağıdaki ek koruma katmanları uygulanır:
              </p>
              <ul className="list-disc pl-5 space-y-2.5">
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    15-18 Yaş Ayrıştırılmış Hizmet Koruması:
                  </strong>{" "}
                  15 ile 18 yaş aralığındaki genç kullanıcı hesapları varsayılan olarak gizli profil
                  statüsünde oluşturulur; paylaşımları herkese açık keşfet akışlarına ve harici
                  arama motorlarına kapatılır. Yabancılardan gelen doğrudan mesajlar otomatik olarak
                  kısıtlanır.
                </li>
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    15 Yaş Altı Koruma Tedbirleri:
                  </strong>{" "}
                  15 yaşından küçük kullanıcıların standart kamuya açık sosyal ağ etkileşimlerine
                  erişimi mevzuat doğrultusunda sınırlandırılır; hesaplar korumalı gizlilik
                  ayarları, mesaj kalkanı ve içerik filtresi devrede olacak şekilde korunur.
                </li>
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Ebeveyn Denetimi ve Dijital Refah Araçları:
                  </strong>{" "}
                  Ebeveyn eşleştirme mekanizması aracılığıyla günlük ekran süresi sınırı, 22:00 –
                  07:00 gece modu sessizleştirme penceresi ve iletişim izinleri şeffaf biçimde
                  yapılandırılabilir. Ebeveynler, çocuğun özel mesaj içeriklerini gizlice okuma
                  yetkisine değil, güvenlik ve refah sınırlarını yönetme yetkisine sahiptir.
                </li>
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Hassas Kimlik Belgesi Toplamama Taahhüdü:
                  </strong>{" "}
                  Genç kullanıcılardan hiçbir koşulda açık T.C. Kimlik Numarası, nüfus cüzdanı
                  fotoğrafı veya biyometrik yüz taraması talep edilmez. Yaş doğrulama süreçlerinde
                  yalnızca ilgili yasal sınıflandırma durumu ve hashlenmiş denetim kaydı saklanır.
                </li>
              </ul>
            </section>

            {/* MADDE 6 */}
            <section id="madde-6" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  6
                </span>
                Hikâyeler, Scroll, Mesajlaşma ve Genç AI Gizliliği
              </h2>
              <p>
                Platformun etkileşimli ve üretken modüllerine özgü veri işleme kuralları aşağıda
                açıklanmıştır:
              </p>
              <ul className="list-disc pl-5 space-y-2.5">
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Hikâyeler (Stories) ve Öne Çıkanlar (Highlights):
                  </strong>{" "}
                  Paylaşılan hikâyeler standart olarak 24 saat boyunca aktif kalır. Bir hikâyeyi
                  profilinizdeki Öne Çıkanlar koleksiyonuna eklediğinizde, siz koleksiyondan veya
                  arşivden kaldırana dek profil gizlilik ayarlarınıza uygun olarak görüntülenmeye
                  devam eder. Hikâye görüntüleyen listesi yalnızca hikâye sahibine gösterilir.
                </li>
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Scroll Kısa Video Akışı ve Medya İşleme:
                  </strong>{" "}
                  Yüklediğiniz görsel ve videolar platform uyumluluğu ve performans optimizasyonu
                  için sunucularımızda işlenir (örneğin yeniden boyutlandırma ve kodek optimizasyonu).
                  Yüklenen görsellerdeki gereksiz konum (EXIF GPS) üst verileri gizliliğinizi
                  korumak amacıyla işlem sırasında temizlenir.
                </li>
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Doğrudan Mesajlaşma (DM):
                  </strong>{" "}
                  Özel mesajlar yalnızca gönderici ve alıcı arasında iletilir. Platform yöneticileri
                  rutin olarak özel mesajları okumaz; yalnızca kullanıcı tarafından açıkça bir ihlal
                  şikâyeti (taciz, tehdit, dolandırıcılık veya çocuk güvenliği ihlali) bildirildiğinde
                  ya da geçerli bir adli makam kararı bulunduğunda ilgili mesaj kaydı incelenebilir.
                </li>
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Genç AI (Huwen 1.1 &amp; Huwen 1.9 Yapay Zekâ Asistanı):
                  </strong>{" "}
                  Bağımsız Genç AI sohbet arayüzünde (<code className="font-mono text-xs">/ai</code>)
                  veya gönderi/biyografi oluşturma ekranlarındaki satır içi hızlı asistan araçlarında
                  (Huwen 1.1 ve Huwen 1.9 modelleri) girdiğiniz istemler (prompt), yanıt üretilebilmesi
                  amacıyla sunucu taraflı güvenli geçit üzerinden işlenir. Gönderi içi hızlı metin/etiket
                  asistanı taslakları sohbet geçmişinize kaydedilmez; bağımsız Genç AI sohbet geçmişiniz
                  ise yalnızca kendi hesabınızla ilişkilendirilir, diğer kullanıcılara açılmaz ve
                  dilediğiniz an silinebilir. Kullanıcıların Genç AI içerisine T.C. Kimlik Numarası,
                  banka kartı bilgisi, şifre veya üçüncü kişilere ait hassas kişisel verileri girmemesi
                  gerekir.
                </li>
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Müzik Arama ve Ön İzleme (iTunes Search API):
                  </strong>{" "}
                  Hikâyelerinizde veya gönderilerinizde müzik aradığınızda, yalnızca yazdığınız şarkı/sanatçı
                  arama sorgusu Genç Sosyal sunucusu aracılığıyla kimliksiz (anonim) olarak{" "}
                  <strong className="text-[var(--md-sys-color-on-surface)]">iTunes Search API</strong>{" "}
                  servisine iletilir. Kullanıcı adınız, e-posta adresiniz veya profil bilgileriniz bu
                  servisle paylaşılmaz; yalnızca parça adı, sanatçı, albüm kapağı ve 30 saniyelik ön
                  izleme akış bağlantısı platform arayüzüne döndürülür.
                </li>
              </ul>
            </section>

            {/* MADDE 7 */}
            <section id="madde-7" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  7
                </span>
                Mavi Tik Doğrulama Sürecinde Veri Gizliliği
              </h2>
              <p>
                Mavi Tik (Doğrulanmış Hesap) başvurularında gerçek takipçi sayısı, asgari 90 günlük
                hesap yaşı, profil bütünlüğü, son 30 gün içerisindeki aktiflik ve etkileşim
                güvenilirliği doğrudan sunucu tarafında mevcut platform verileriniz üzerinden
                otomatik olarak değerlendirilir.
              </p>
              <p>
                Başvuru formunda paylaştığınız kategori bilgisi (Bireysel, İçerik Üreticisi,
                Kurum/Marka, Topluluk, Proje), açıklama metinleri ve destekleyici kamusal bağlantılar
                kesinlikle herkese açık olarak yayınlanmaz; yalnızca başvuru sahibi ve yetkili
                sistem yöneticileri tarafından doğrulama incelemesi amacıyla görüntülenir. Mavi Tik
                sürecinde resmî kimlik belgesi fotoğrafı veya T.C. Kimlik Numarası talep edilmez.
              </p>
            </section>

            {/* MADDE 8 */}
            <section id="madde-8" className="space-y-4 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  8
                </span>
                Çerezler (Cookies), Yerel Depolama ve Web Push Bildirimleri
              </h2>
              <p>
                Genç Sosyal, üçüncü taraf reklam pikselleri, çapraz site (cross-site) izleme
                çerezleri veya davranışsal reklam ağları kullanmaz. Platform yalnızca hizmetin
                güvenli ve kararlı çalışması için zorunlu teknik çerezler ile tarayıcı yerel
                depolama (LocalStorage) birimlerini kullanır:
              </p>

              <div className="overflow-x-auto rounded-[24px] border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)]">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-bold border-b border-[var(--md-sys-color-outline-variant)]">
                      <th className="p-4">Depolama Türü</th>
                      <th className="p-4">Kullanım Amacı</th>
                      <th className="p-4">Saklama Süresi / Kontrol</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--md-sys-color-outline-variant)]">
                    <tr>
                      <td className="p-4 font-bold text-[var(--md-sys-color-on-surface)] align-top">
                        Zorunlu Oturum Çerezleri (HttpOnly)
                      </td>
                      <td className="p-4 align-top">
                        Güvenli oturum yenileme (<code className="font-mono text-xs">refreshToken</code>)
                        ve çoklu hesap geçişi (<code className="font-mono text-xs">gs_linked_accounts</code>)
                        işlemlerini JavaScript erişimine kapalı ve şifreli şekilde yürütür.
                      </td>
                      <td className="p-4 align-top">
                        30 güne kadar veya çıkış yaptığınız anda temizlenir.
                      </td>
                    </tr>
                    <tr>
                      <td className="p-4 font-bold text-[var(--md-sys-color-on-surface)] align-top">
                        Bot ve Güvenlik Doğrulama Çerezleri
                      </td>
                      <td className="p-4 align-top">
                        Cloudflare Turnstile tarafından giriş ve kayıt ekranlarında otomatik bot
                        trafiğini gerçek kullanıcılardan ayırt etmek için kullanılan zorunlu
                        güvenlik bileşenleri.
                      </td>
                      <td className="p-4 align-top">
                        Oturum süresince / kısa süreli doğrulama penceresi.
                      </td>
                    </tr>
                    <tr>
                      <td className="p-4 font-bold text-[var(--md-sys-color-on-surface)] align-top">
                        İşlevsel Tercih Depolaması
                      </td>
                      <td className="p-4 align-top">
                        Aydınlık/karanlık tema seçimi, Scroll akışı ses tercihi ve arayüz
                        konfor ayarlarını tarayıcınızda hatırlar.
                      </td>
                      <td className="p-4 align-top">
                        Siz değiştirene veya tarayıcı verilerini temizleyene dek.
                      </td>
                    </tr>
                    <tr>
                      <td className="p-4 font-bold text-[var(--md-sys-color-on-surface)] align-top">
                        Web Push Bildirim Aboneliği
                      </td>
                      <td className="p-4 align-top">
                        Yalnızca açık izninizle (tarayıcı bildirim onayı) VAPID protokolü üzerinden
                        anlık beğeni, yorum, mesaj ve güvenlik bildirimleri iletir.
                      </td>
                      <td className="p-4 align-top">
                        Ayarlar &gt; Bildirimler veya tarayıcı ayarlarından tek tıkla iptal edilebilir.
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="p-4 rounded-[20px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] flex items-start gap-3">
                <Bell className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0 mt-1" />
                <p className="text-xs sm:text-sm">
                  <strong className="text-[var(--md-sys-color-on-surface)]">Web Push Hakkında:</strong>{" "}
                  Tarayıcınızdan bildirim izni verdiğinizde yalnızca şifrelenmiş cihaz abonelik
                  anahtarınız sunucumuzda saklanır. Bildirim iznini kapattığınızda veya çıkış
                  yaptığınızda ilgili cihaz aboneliği derhâl pasifleştirilir ve silinir.
                </p>
              </div>
            </section>

            {/* MADDE 9 */}
            <section id="madde-9" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  9
                </span>
                Bilgi Güvenliği Altyapısı ve Bot Koruması (Cloudflare Turnstile)
              </h2>
              <p>
                Genç Sosyal, kişisel verilerinizin hukuka aykırı olarak işlenmesini, yetkisiz
                erişimleri ve veri kayıplarını önlemek için çok katmanlı teknik ve idari güvenlik
                tedbirleri uygular:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                <div className="p-4 rounded-[22px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                    <Lock className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                    <span>Kriptografik Parola ve 2FA Koruması</span>
                  </div>
                  <p className="text-xs leading-relaxed">
                    Parolalar açık metin olarak asla saklanmaz; modern{" "}
                    <strong className="text-[var(--md-sys-color-on-surface)]">Argon2id</strong>{" "}
                    algoritmasıyla özetlenir. TOTP tabanlı 2FA gizli anahtarları AES tabanlı
                    şifreleme ile korunur.
                  </p>
                </div>

                <div className="p-4 rounded-[22px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                    <Shield className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                    <span>Cloudflare Turnstile &amp; Hız Sınırları</span>
                  </div>
                  <p className="text-xs leading-relaxed">
                    Giriş ve kayıt formlarında gizlilik dostu Cloudflare Turnstile bot doğrulaması
                    ve IP bazlı hız sınırlandırması (rate-limiting) uygulanır. Doğrulama yalnızca
                    sunucu tarafında doğrulanır ve gizli anahtarlar istemciye açılmaz.
                  </p>
                </div>

                <div className="p-4 rounded-[22px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                    <Server className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                    <span>Aktarım ve Başlık Güvenliği</span>
                  </div>
                  <p className="text-xs leading-relaxed">
                    Tüm veri trafiği TLS/HTTPS ile şifrelenir. HSTS, Content Security Policy (CSP),
                    CORS kısıtlamaları, XSS/SQL enjeksiyon önlemleri ve rol tabanlı erişim denetimi
                    (RBAC) aktif olarak uygulanır.
                  </p>
                </div>

                <div className="p-4 rounded-[22px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                    <EyeOff className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                    <span>IP Maskeleme ve Oturum Denetimi</span>
                  </div>
                  <p className="text-xs leading-relaxed">
                    Sistem loglarında ve kullanıcı oturum geçmişinde IP adresleri gizlilik amacıyla
                    maskelenerek gösterilir. Kullanıcılar tüm aktif cihaz oturumlarını inceleyebilir
                    ve uzaktan sonlandırabilir.
                  </p>
                </div>
              </div>
            </section>

            {/* MADDE 10 */}
            <section id="madde-10" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  10
                </span>
                Verilerin Paylaşılması ve Üçüncü Taraf Altyapı Hizmetleri
              </h2>
              <p>
                Genç Sosyal, kullanıcı verilerini ticari kazanç amacıyla hiçbir üçüncü kişiyle
                paylaşmaz. Verileriniz yalnızca aşağıdaki sınırlı hallerde ve gerekli teknik/hukuki
                güvenceler sağlanarak paylaşılabilir:
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Kamuya Açık Paylaşımlarınız:
                  </strong>{" "}
                  Gizlilik ayarlarınız izin verdiği ölçüde herkese açık paylaştığınız gönderiler,
                  projeler, topluluk içerikleri ve profil bilgileriniz diğer platform kullanıcıları
                  tarafından görüntülenir.
                </li>
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Zorunlu Teknik Altyapı Sağlayıcıları:
                  </strong>{" "}
                  DDoS ve bot koruması (<strong className="text-[var(--md-sys-color-on-surface)]">Cloudflare Turnstile</strong>),
                  işlem e-postalarının (OTP, şifre sıfırlama) iletimi için SMTP e-posta servisleri,
                  sunucu barındırma hizmetleri, <strong className="text-[var(--md-sys-color-on-surface)]">Genç AI (Huwen 1.1 &amp; Huwen 1.9)</strong>{" "}
                  sunucu taraflı çıkarım servisleri ve hikâye/gönderi müzik araması için anonim{" "}
                  <strong className="text-[var(--md-sys-color-on-surface)]">iTunes Search API</strong>{" "}
                  geçidi ile yalnızca ilgili işlemin gerektirdiği asgari teknik veri paylaşılır.
                </li>
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Yetkili Kamu Kurumları ve Yargı Mercileri:
                  </strong>{" "}
                  Mahkemeler, cumhuriyet savcılıkları veya kanunen yetkili düzenleyici kurumlar
                  tarafından usulüne uygun şekilde iletilen bağlayıcı taleplerde yalnızca talep
                  kapsamıyla sınırlı bilgi paylaşımı yapılır.
                </li>
              </ul>
            </section>

            {/* MADDE 11 */}
            <section id="madde-11" className="space-y-4 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  11
                </span>
                Veri Saklama, Arşivleme ve İmha Süreleri
              </h2>
              <p>
                Kişisel verileriniz, ilgili mevzuatta öngörülen veya işlendikleri amaç için gerekli
                olan süre boyunca muhafaza edilir. Süre sonunda veriler periyodik imha politikamız
                gereğince silinir, yok edilir veya anonimleştirilir:
              </p>

              <div className="overflow-x-auto rounded-[24px] border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)]">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-bold border-b border-[var(--md-sys-color-outline-variant)]">
                      <th className="p-4">Veri Grubu</th>
                      <th className="p-4">Saklama Süresi</th>
                      <th className="p-4">Dayanak / İmha Yöntemi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--md-sys-color-outline-variant)]">
                    <tr>
                      <td className="p-4 font-bold text-[var(--md-sys-color-on-surface)] align-top">
                        Hesap, Profil ve Paylaşım Verileri
                      </td>
                      <td className="p-4 align-top">Hesap aktif olduğu sürece</td>
                      <td className="p-4 align-top">
                        Hesap silindiğinde ilişkili tüm tablolar (<code className="font-mono text-xs">ON DELETE CASCADE</code>) derhâl temizlenir.
                      </td>
                    </tr>
                    <tr>
                      <td className="p-4 font-bold text-[var(--md-sys-color-on-surface)] align-top">
                        Geçici Hikâyeler (Stories)
                      </td>
                      <td className="p-4 align-top">24 saat (Öne Çıkanlara eklenmedikçe)</td>
                      <td className="p-4 align-top">
                        Süre dolumunda aktif akıştan kaldırılır; silindiğinde dosya ve kayıtlar temizlenir.
                      </td>
                    </tr>
                    <tr>
                      <td className="p-4 font-bold text-[var(--md-sys-color-on-surface)] align-top">
                        OTP Doğrulama ve Oturum Belirteçleri
                      </td>
                      <td className="p-4 align-top">OTP: 10 dakika / Oturum: en fazla 30 gün</td>
                      <td className="p-4 align-top">
                        Kullanım sonrası veya süre dolumunda otomatik olarak geçersiz kılınır ve silinir.
                      </td>
                    </tr>
                    <tr>
                      <td className="p-4 font-bold text-[var(--md-sys-color-on-surface)] align-top">
                        Trafik ve Erişim Güvenlik Kayıtları
                      </td>
                      <td className="p-4 align-top">2 (iki) yıl</td>
                      <td className="p-4 align-top">
                        5651 sayılı Kanun ve ilgili yönetmelik gereği yasal saklama yükümlülüğü; süre sonunda anonimleştirme/silme.
                      </td>
                    </tr>
                    <tr>
                      <td className="p-4 font-bold text-[var(--md-sys-color-on-surface)] align-top">
                        Moderasyon, Şikâyet ve İtiraz Kayıtları
                      </td>
                      <td className="p-4 align-top">İşlem tarihinden itibaren 2 (iki) yıl</td>
                      <td className="p-4 align-top">
                        Hukuki uyuşmazlıklarda ispat ve platform güvenliği (TBK / KVKK m.5/2-e).
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            {/* MADDE 12 */}
            <section id="madde-12" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  12
                </span>
                Kullanıcı Gizlilik Kontrolleri ve Hesap Silme Hakkı
              </h2>
              <p>
                Genç Sosyal kullanıcıları, kendi verileri üzerinde tam kontrol sahibidir.{" "}
                <strong className="text-[var(--md-sys-color-on-surface)]">
                  Ayarlar &gt; Gizlilik &amp; Engelleme
                </strong>{" "}
                ve{" "}
                <strong className="text-[var(--md-sys-color-on-surface)]">
                  Ayarlar &gt; Hesap Güvenliği
                </strong>{" "}
                ekranları üzerinden şu işlemleri anında gerçekleştirebilirsiniz:
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">Gizli Hesap Modu:</strong>{" "}
                  Profilinizi ve gönderilerinizi yalnızca onayladığınız takipçilere açık hâle
                  getirebilirsiniz.
                </li>
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Arama Motoru İndeksleme Kontrolü:
                  </strong>{" "}
                  Profilinizin Google ve diğer arama motorlarında listelenmesini tek dokunuşla
                  kapatabilirsiniz.
                </li>
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Mesajlaşma ve Bahsetme (Mention) Filtreleri:
                  </strong>{" "}
                  Size kimlerin mesaj atabileceğini veya gönderilerde sizden bahsedebileceğini
                  (<em>Herkes</em>, <em>Takip Ettiklerim</em>, <em>Hiç Kimse</em>) belirleyebilir,
                  istenmeyen hesapları engelleyebilir veya sessize alabilirsiniz.
                </li>
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Ekran Görüntüsü Caydırıcı Koruması ve Aktif Oturum Yönetimi:
                  </strong>{" "}
                  Profilinizde ekran görüntüsü koruma katmanını etkinleştirebilir, açık tüm cihaz
                  oturumlarınızı görüntüleyip tek tıkla kapatabilirsiniz.
                </li>
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Kalıcı Hesap Silme:
                  </strong>{" "}
                  Hesabınızı kalıcı olarak silmek istediğinizde profiliniz, gönderileriniz,
                  hikâyeleriniz, yorumlarınız, yer imleriniz ve oturum belirteçleriniz sistemden
                  temizlenir. Yalnızca kanun gereği saklanması zorunlu olan trafik ve güvenlik
                  kayıtları yasal süre dolana dek izole olarak tutulur.
                </li>
              </ul>
            </section>

            {/* MADDE 13 */}
            <section id="madde-13" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  13
                </span>
                Veri İhlali Yönetimi ve Bildirim Süreci
              </h2>
              <p>
                Tüm ileri düzey teknik ve idari önlemlere rağmen, işlenen kişisel verilerin kanuni
                olmayan yollarla başkaları tarafından elde edilmesi hâlinde Genç Sosyal olay
                müdahale ekibi derhâl devreye girer; etkilenen oturum ve erişim anahtarlarını
                iptal eder, ihlalin kapsamını tespit eder ve KVKK m. 12/5 uyarınca durumu en kısa
                sürede (en geç 72 saat içinde) Kişisel Verileri Koruma Kurulu&apos;na ve etkilenen
                kullanıcılara kayıtlı e-posta veya platform içi güvenlik duyurusu yoluyla bildirir.
              </p>
            </section>

            {/* MADDE 14 */}
            <section id="madde-14" className="space-y-4 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  14
                </span>
                Politika Değişiklikleri ve Resmi İletişim Kanalları
              </h2>
              <p>
                Genç Sosyal; mevzuat değişiklikleri, Kişisel Verileri Koruma Kurulu kararları veya
                yeni platform özelliklerinin eklenmesi hâlinde işbu Gizlilik Politikasını
                güncelleyebilir. Esaslı değişiklikler yürürlüğe girmeden önce platform duyuruları
                veya e-posta bildirimi yoluyla kullanıcılara duyurulur ve sayfanın üst kısmındaki
                sürüm/güncelleme tarihi yenilenir.
              </p>

              <div className="p-5 rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-4">
                <div className="flex items-start gap-3">
                  <Mail className="w-5 h-5 text-[var(--md-sys-color-primary)] shrink-0 mt-0.5" />
                  <div className="text-xs sm:text-sm space-y-1">
                    <p className="font-bold text-[var(--md-sys-color-on-surface)]">
                      Gizlilik ve Veri Güvenliği İletişim Kanalları
                    </p>
                    <p>
                      Gizlilik politikamızla ilgili tüm soru, görüş ve KVKK kapsamındaki resmî
                      başvurularınızı{" "}
                      <strong className="text-[var(--md-sys-color-on-surface)]">
                        gencsosyall@gmail.com
                      </strong>{" "}
                      e-posta adresi veya platform içi{" "}
                      <strong className="text-[var(--md-sys-color-on-surface)]">
                        Ayarlar &gt; Yardım &amp; Destek
                      </strong>{" "}
                      modülü üzerinden Veri Sorumlusuna iletebilirsiniz.
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <span className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                    İlgili yasal belgeleri de inceleyerek tüm haklarınız hakkında bilgi edinebilirsiniz:
                  </span>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Link
                      to="/terms"
                      className="inline-flex items-center justify-center px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] hover:opacity-90 text-xs font-bold transition-opacity"
                    >
                      Kullanım Şartları
                    </Link>
                    <Link
                      to="/kvkk"
                      className="inline-flex items-center justify-center px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:opacity-90 text-xs font-bold transition-opacity"
                    >
                      KVKK Aydınlatma Metni
                    </Link>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </article>
      </div>
    </div>
  );
}
