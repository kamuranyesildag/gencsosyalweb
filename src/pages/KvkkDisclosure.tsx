import React, { useEffect } from "react";
import { Link, useNavigate } from "react-router";
import {
  ArrowLeft,
  Scale,
  Shield,
  FileText,
  CheckCircle2,
  BookOpen,
  Printer,
  Lock,
  Globe,
  Mail,
  Clock,
  AlertCircle,
} from "lucide-react";
import { useSEO } from "../hooks/useSEO";
import { DataControllerCard } from "../components/legal/DataControllerCard";

const TOC_ITEMS = [
  { id: "madde-1", label: "1. Veri Sorumlusunun Kimliği ve İletişim Bilgileri" },
  { id: "madde-2", label: "2. Aydınlatma Metninin Kapsamı ve İlgili Kişi Grupları" },
  { id: "madde-3", label: "3. Kişisel Verilerin İşlenmesinde Temel İlkeler (KVKK m.4)" },
  { id: "madde-4", label: "4. Veri Kategorileri, İşleme Amaçları ve Hukuki Sebepler" },
  { id: "madde-5", label: "5. Özel Nitelikli Kişisel Veriler ve Genç Verilerinin Korunması" },
  { id: "madde-6", label: "6. Kişisel Verilerin Toplanma Yöntemleri" },
  { id: "madde-7", label: "7. Kişisel Verilerin Yurt İçi Aktarımı (KVKK m.8)" },
  { id: "madde-8", label: "8. Kişisel Verilerin Yurt Dışına Aktarımı (KVKK m.9)" },
  { id: "madde-9", label: "9. Saklama Süreleri ve Periyodik İmha Esasları (KVKK m.7)" },
  { id: "madde-10", label: "10. Veri Güvenliğine İlişkin Teknik ve İdari Tedbirler (m.12)" },
  { id: "madde-11", label: "11. İlgili Kişinin KVKK Madde 11 Kapsamındaki Hakları" },
  { id: "madde-12", label: "12. Veri Sorumlusuna Başvuru Usulü ve Süreleri (m.13)" },
] as const;

export function KvkkDisclosure() {
  const navigate = useNavigate();

  useSEO({
    title: "KVKK Aydınlatma Metni | Genç Sosyal",
    description:
      "6698 sayılı KVKK m.10 uyarınca Genç Sosyal Platformu Yönetimi (Bitlis / Türkiye) veri sorumlusu aydınlatma metni, Cloudflare Turnstile, Genç AI (Huwen 1.1 & 1.9), iTunes Search API ve 15 yaş altı çocuk güvenliği esasları.",
    canonicalPath: "/kvkk",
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)] hover:text-[var(--md-sys-color-on-surface)] transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Kullanım Şartları</span>
            </Link>
            <Link
              to="/kvkk"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]"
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
                  6698 Sayılı Kanun m.10 Uyarınca • Sürüm 2026.4
                </span>
                <h1 className="text-2xl sm:text-3xl font-black text-[var(--md-sys-color-on-surface)] tracking-tight">
                  Kişisel Verilerin İşlenmesine İlişkin KVKK Aydınlatma Metni
                </h1>
                <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-2xl leading-relaxed">
                  İşbu Aydınlatma Metni, 6698 sayılı Kişisel Verilerin Korunması Kanunu
                  (&quot;KVKK&quot;) madde 10 ve Aydınlatma Yükümlülüğünün Yerine Getirilmesinde
                  Uyulacak Usul ve Esaslar Hakkında Tebliğ hükümleri uyarınca, Genç Sosyal
                  platformunun üyelerini, ziyaretçilerini, genç kullanıcıların yasal temsilcilerini
                  ve başvuru sahiplerini kişisel verilerinin işlenmesine ilişkin şeffaf biçimde
                  bilgilendirmek amacıyla hazırlanmıştır.
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] opacity-85 pt-1 tabular-nums">
                  <span>Son Güncelleme: Aralık 2026</span>
                  <span>•</span>
                  <span>KVKK Başvuru: gencsosyall@gmail.com</span>
                </div>
              </div>
              <div className="hidden sm:flex w-14 h-14 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] items-center justify-center shrink-0">
                <Scale className="w-7 h-7" />
              </div>
            </div>

            {/* Key KVKK Highlights */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mt-6 pt-6 border-t border-[var(--md-sys-color-outline-variant)]">
              <div className="p-4 rounded-[22px] bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface)] mb-1.5">
                  <Lock className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                  <span>Hukuka Uygun İşleme</span>
                </div>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                  Tüm veri işleme faaliyetleri KVKK m.4 ilkeleri ile m.5/2 kapsamındaki açık
                  hukuki sebeplere ve gerektiğinde açık rızaya dayanır.
                </p>
              </div>

              <div className="p-4 rounded-[22px] bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface)] mb-1.5">
                  <Globe className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Güncel Aktarım Güvencesi</span>
                </div>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                  Verileriniz reklam ağlarına aktarılmaz; teknik altyapı aktarımları güncel KVKK
                  m.8 ve m.9 güvenceleri çerçevesinde sınırlı tutulur.
                </p>
              </div>

              <div className="p-4 rounded-[22px] bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface)] mb-1.5">
                  <Clock className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                  <span>30 Gün İçinde Ücretsiz Yanıt</span>
                </div>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                  KVKK m.11 kapsamındaki tüm bilgi, düzeltme, silme ve itiraz başvurularınız en geç
                  30 gün içinde ücretsiz sonuçlandırılır.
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
                Veri Sorumlusunun Kimliği, Temsil ve İletişim Bilgileri
              </h2>
              <p>
                6698 sayılı Kişisel Verilerin Korunması Kanunu (&quot;KVKK&quot;) m. 3/1-ı ve m.
                10/1-a uyarınca kişisel verilerinizin işleme amaçlarını ve vasıtalarını belirleyen,
                veri kayıt sisteminin kurulmasından ve yönetilmesinden sorumlu olan{" "}
                <strong className="text-[var(--md-sys-color-on-surface)]">Veri Sorumlusu</strong>;{" "}
                <strong className="text-[var(--md-sys-color-on-surface)]">
                  Genç Sosyal Platformu Yönetimi (Bitlis / Türkiye)
                </strong>
                &apos;dir. Veri Sorumlusu, kişisel verilerin hukuka uygun olarak işlenmesi,
                muhafazası ve ilgili kişi başvurularının yasal süresi içinde sonuçlandırılması için
                bünyesinde{" "}
                <strong className="text-[var(--md-sys-color-on-surface)]">
                  Genç Sosyal Veri Koruma ve Gizlilik Birimi
                </strong>
                &apos;ni görevlendirmiştir.
              </p>

              <DataControllerCard />
            </section>

            {/* MADDE 2 */}
            <section id="madde-2" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  2
                </span>
                Aydınlatma Metninin Kapsamı ve İlgili Kişi Grupları
              </h2>
              <p>
                Bu Aydınlatma Metni; <strong className="text-[var(--md-sys-color-on-surface)]">gencsosyal.com</strong>{" "}
                web uygulaması, mobil uyumlu arayüzler ve API servisleri aracılığıyla etkileşimde
                bulunan şu ilgili kişi gruplarının kişisel verilerini kapsar:
              </p>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>Platforma kayıtlı tüm bireysel, topluluk, proje ve kurum üyeleri,</li>
                <li>15-18 yaş grubundaki genç kullanıcılar ve ebeveyn denetimi kapsamında eşleştirilen yasal temsilcileri,</li>
                <li>Hesap oluşturmadan herkese açık sayfaları inceleyen çevrimiçi ziyaretçiler,</li>
                <li>Mavi Tik doğrulama, destek talebi, telif ihbarı veya hesap askıya alma itirazı (appeal) gönderen başvuru sahipleri.</li>
              </ul>
            </section>

            {/* MADDE 3 */}
            <section id="madde-3" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  3
                </span>
                Kişisel Verilerin İşlenmesinde Temel İlkeler (KVKK m.4)
              </h2>
              <p>
                Veri Sorumlusu olarak kişisel verileriniz KVKK&apos;nın 4. maddesinde emredilen şu
                ilkelere eksiksiz bağlı kalınarak işlenir: (i) hukuka ve dürüstlük kurallarına uygun
                olma, (ii) doğru ve gerektiğinde güncel olma, (iii) belirli, açık ve meşru amaçlar
                için işlenme, (iv) işlendikleri amaçla bağlantılı, sınırlı ve ölçülü olma, (v) ilgili
                mevzuatta öngörülen veya işlendikleri amaç için gerekli olan süre kadar muhafaza
                edilme.
              </p>
            </section>

            {/* MADDE 4: Detailed Data Inventory Table */}
            <section id="madde-4" className="space-y-4 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  4
                </span>
                İşlenen Veri Kategorileri, Amaçları ve Hukuki Sebepleri
              </h2>
              <p>
                Platform kapsamında işlenen kişisel veri kategorileri, somut veri türleri, işleme
                amaçları ve KVKK madde 5 kapsamındaki hukuki sebepleri aşağıdaki veri işleme
                envanterinde ayrıntılı biçimde gösterilmiştir:
              </p>

              <div className="overflow-x-auto rounded-[24px] border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)]">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-bold border-b border-[var(--md-sys-color-outline-variant)]">
                      <th className="p-4">Veri Kategorisi</th>
                      <th className="p-4">İşlenen Somut Veri Türleri</th>
                      <th className="p-4">İşleme Amacı ve Hukuki Sebep (KVKK m.5)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--md-sys-color-outline-variant)]">
                    <tr>
                      <td className="p-4 font-bold text-[var(--md-sys-color-on-surface)] align-top">
                        1. Kimlik ve Profil Verisi
                      </td>
                      <td className="p-4 align-top">
                        Kullanıcı adı, görünen ad, isteğe bağlı doğum tarihi, yaş grubu statüsü
                        (yetişkin/genç), biyografi, profil/kapak fotoğrafı, şehir/konum ve ilgi
                        alanları.
                      </td>
                      <td className="p-4 align-top">
                        Üyelik sözleşmesinin kurulması ve ifası (m.5/2-c), 10 Ekim 2026 çocuk ve
                        genç güvenliği mevzuatına uyum (m.5/2-ç), ilgili kişinin alenileştirmesi
                        (m.5/2-d).
                      </td>
                    </tr>
                    <tr>
                      <td className="p-4 font-bold text-[var(--md-sys-color-on-surface)] align-top">
                        2. İletişim Verisi
                      </td>
                      <td className="p-4 align-top">
                        E-posta adresi, isteğe bağlı web sitesi / GitHub bağlantısı, ebeveyn
                        denetimi eşleştirme kaydı ve destek iletişim kayıtları.
                      </td>
                      <td className="p-4 align-top">
                        OTP ile hesap doğrulama, şifre sıfırlama, güvenlik uyarıları ve kullanıcı
                        desteği sağlanması (m.5/2-c, m.5/2-ç).
                      </td>
                    </tr>
                    <tr>
                      <td className="p-4 font-bold text-[var(--md-sys-color-on-surface)] align-top">
                        3. Kullanıcı İşlem, Üretim ve Medya Verisi
                      </td>
                      <td className="p-4 align-top">
                        Metin/görsel gönderiler, Scroll videoları, 24 saatlik Hikâyeler ve Öne
                        Çıkanlar, anket oyları, yorumlar, beğeniler, projeler, TEKNOFEST takım
                        kayıtları, topluluk üyelikleri, Genç Lig / Quiz skorları ve DM kayıtları.
                      </td>
                      <td className="p-4 align-top">
                        Sosyal ağ, proje vitrini, yarışma ve mesajlaşma hizmetlerinin sunulması
                        (m.5/2-c), ilgili kişi tarafından alenileştirilmiş olması (m.5/2-d).
                      </td>
                    </tr>
                    <tr>
                      <td className="p-4 font-bold text-[var(--md-sys-color-on-surface)] align-top">
                        4. Mavi Tik Doğrulama Verisi
                      </td>
                      <td className="p-4 align-top">
                        Başvuru kategorisi, özgünlük açıklaması, destekleyici kamusal bağlantılar
                        ve yalnızca yöneticiye açık korumalı referans kayıt özetleri.
                      </td>
                      <td className="p-4 align-top">
                        Kimlik/hesap özgünlüğünün doğrulanması, bir hakkın tesisi ve korunması
                        (m.5/2-e) ile veri sorumlusunun meşru menfaati (m.5/2-f).
                      </td>
                    </tr>
                    <tr>
                      <td className="p-4 font-bold text-[var(--md-sys-color-on-surface)] align-top">
                        5. İşlem Güvenliği ve Bot Koruması Verisi
                      </td>
                      <td className="p-4 align-top">
                        Argon2id parola özeti, oturum yenileme belirteci özetleri, şifrelenmiş 2FA
                        anahtarı, maskelenmiş IP kayıtları, User-Agent, Cloudflare Turnstile
                        doğrulama sonucu, hız sınırı ve güvenlik denetim logları.
                      </td>
                      <td className="p-4 align-top">
                        5651 sayılı Kanun kapsamındaki yer sağlayıcı trafik kaydı yükümlülüğü
                        (m.5/2-a, m.5/2-ç), bilgi güvenliği ve bot/spam saldırılarının önlenmesi
                        (m.5/2-f).
                      </td>
                    </tr>
                    <tr>
                      <td className="p-4 font-bold text-[var(--md-sys-color-on-surface)] align-top">
                        6. Bildirim ve Tercih Verisi
                      </td>
                      <td className="p-4 align-top">
                        Web Push cihaz abonelik uç noktası ve şifreleme anahtarları, tema/ses
                        tercihleri, gizlilik ve bildirim filtreleri.
                      </td>
                      <td className="p-4 align-top">
                        Web Push anlık bildirimleri için açık rıza (m.5/1 — tarayıcı bildirim
                        izni), temel arayüz tercihleri için sözleşmenin ifası ve meşru menfaat
                        (m.5/2-c, m.5/2-f).
                      </td>
                    </tr>
                    <tr>
                      <td className="p-4 font-bold text-[var(--md-sys-color-on-surface)] align-top">
                        7. Genç AI (Huwen 1.1 &amp; 1.9), Müzik Arama ve Hukuki İşlem / İtiraz Verisi
                      </td>
                      <td className="p-4 align-top">
                        Genç AI (Huwen 1.1 &amp; Huwen 1.9) bağımsız sohbet ve gönderi içi hızlı
                        asistan istemleri, anonim iTunes Search API müzik arama sorguları (kişisel
                        kimlik aktarımı olmaksızın), içerik şikâyet kayıtları, moderasyon karar
                        gerekçeleri ve askıya alınmış hesap itiraz (appeal) metinleri.
                      </td>
                      <td className="p-4 align-top">
                        Talep edilen yapay zekâ ve medya arama hizmetlerinin sunulması (m.5/2-c),
                        hukuki uyuşmazlıklarda ispat ve savunma hakkının korunması (m.5/2-e,
                        m.5/2-f).
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            {/* MADDE 5 */}
            <section id="madde-5" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  5
                </span>
                Özel Nitelikli Kişisel Veriler ve Genç Verilerinin Korunması
              </h2>
              <p>
                Genç Sosyal, KVKK&apos;nın 6. maddesinde sayılan özel nitelikli kişisel verileri
                (sağlık, biyometrik/genetik veri, ceza mahkûmiyeti, siyasi düşünce, inanç vb.)
                üyelik veya doğrulama süreçlerinde{" "}
                <strong className="text-[var(--md-sys-color-on-surface)]">
                  talep etmemektedir
                </strong>
                . Kullanıcıların kendi biyografilerinde, gönderilerinde veya sohbetlerinde bu
                nitelikte bilgileri kendi iradeleriyle paylaşmamaları tavsiye edilir.
              </p>
              <p>
                <strong className="text-[var(--md-sys-color-on-surface)]">
                  15 Yaş Altı ve Çocuk Güvenliği Tedbirleri:
                </strong>{" "}
                15 yaşından küçük bireylerin standart kamuya açık sosyal ağ hesapları açması çocuk
                güvenliği ilkeleri ve 10 Ekim 2026 Yönetmeliği uyarınca kısıtlanmıştır. 15–18 yaş
                aralığındaki genç kullanıcılarımızın kişisel verileri ise üstün yarar ilkesi
                gözetilerek ilave gizlilik kısıtlamalarına (varsayılan gizli hesap, harici arama
                motoru indeksleme yasağı, yabancılardan mesaj kalkanı, gece kullanım sınırı ve
                ebeveyn refah denetimi) tabi tutulur; çocuk ve genç kullanıcılardan hiçbir aşamada
                açık T.C. Kimlik Numarası veya kimlik kartı görseli toplanmaz.
              </p>
            </section>

            {/* MADDE 6 */}
            <section id="madde-6" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  6
                </span>
                Kişisel Verilerin Toplanma Yöntemleri
              </h2>
              <p>
                Kişisel verileriniz; Genç Sosyal web ve mobil uyumlu uygulama arayüzlerindeki
                üyelik kayıt, e-posta OTP doğrulama, profil düzenleme, gönderi/video/hikâye
                paylaşım, proje ve takım oluşturma, Mavi Tik başvuru, Web Push izin, Genç AI sohbet
                ve destek/itiraz formları aracılığıyla doğrudan sizden elektronik ortamda; ayrıca
                Platform&apos;u kullanımınız sırasında oturum, güvenlik, Cloudflare Turnstile ve
                erişim kayıtları yoluyla kısmen veya tamamen otomatik yöntemlerle toplanmaktadır.
              </p>
            </section>

            {/* MADDE 7 */}
            <section id="madde-7" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  7
                </span>
                Kişisel Verilerin Yurt İçi Aktarımı (KVKK m.8)
              </h2>
              <p>
                Kişisel verileriniz üçüncü taraf reklam şirketlerine, veri simsarlarına veya izinsiz
                pazarlama kuruluşlarına kesinlikle aktarılmaz. Kişisel verileriniz KVKK&apos;nın 8.
                maddesinde öngörülen şartlara uygun olarak yalnızca şu alıcı gruplarıyla sınırlı
                biçimde paylaşılabilir:
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Platform Kullanıcıları ve Ziyaretçiler:
                  </strong>{" "}
                  Kendi gizlilik tercihlerinizle herkese açık (veya yalnızca takipçilere açık)
                  şekilde alenileştirdiğiniz profil, gönderi, hikâye, proje ve topluluk içerikleri.
                </li>
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Teknik Hizmet Sağlayıcıları ve İş Ortakları:
                  </strong>{" "}
                  Sunucu barındırma, veritabanı yedekleme, güvenlik duvarı ve e-posta iletim (SMTP)
                  hizmeti sunan tedarikçilerle yalnızca hizmetin ifası için zorunlu asgari veri ve
                  gizlilik sözleşmeleri kapsamında.
                </li>
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Yetkili Kamu Kurum ve Kuruluşları ile Yargı Mercileri:
                  </strong>{" "}
                  Kanuni yükümlülüklerin yerine getirilmesi amacıyla mahkemeler, savcılıklar, BTK
                  ve Kişisel Verileri Koruma Kurumu gibi yetkili mercilerin usulüne uygun yazılı
                  talepleri (KVKK m.8/2-a).
                </li>
              </ul>
            </section>

            {/* MADDE 8 */}
            <section id="madde-8" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  8
                </span>
                Kişisel Verilerin Yurt Dışına Aktarımı (Güncel KVKK m.9)
              </h2>
              <p>
                Platform güvenliği ve belirli teknik işlevlerin (
                <strong className="text-[var(--md-sys-color-on-surface)]">Cloudflare Turnstile</strong>{" "}
                bot doğrulaması, tarayıcı Web Push dağıtım servisleri, e-posta iletim altyapısı,{" "}
                <strong className="text-[var(--md-sys-color-on-surface)]">Genç AI (Huwen 1.1 &amp; Huwen 1.9)</strong>{" "}
                sunucu taraflı model çıkarım servisleri veya sunucu üzerinden kimliksiz iletilen{" "}
                <strong className="text-[var(--md-sys-color-on-surface)]">iTunes Search API</strong>{" "}
                müzik arama sorguları) yerine getirilmesi sırasında teknik nitelikli sınırlı
                verilerin yurt dışında bulunan sunucular üzerinden işlenmesi söz konusu olabilir.
              </p>
              <p>
                Bu nitelikteki her türlü yurt dışı veri aktarımı, 6698 sayılı KVKK&apos;nın 2024
                değişiklikleriyle yürürlüğe giren güncel 9. maddesi uyarınca; Kişisel Verileri
                Koruma Kurulu tarafından verilen{" "}
                <strong className="text-[var(--md-sys-color-on-surface)]">yeterlilik kararı</strong>,
                yeterlilik kararı bulunmaması hâlinde{" "}
                <strong className="text-[var(--md-sys-color-on-surface)]">
                  standart sözleşmeler ve uygun güvenceler
                </strong>{" "}
                veya arızi hâllerde kanunda öngörülen istisnai şartlar sağlanarak, veri
                minimizasyonu ve şifreleme tedbirleri altında gerçekleştirilir.
              </p>
            </section>

            {/* MADDE 9 */}
            <section id="madde-9" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  9
                </span>
                Saklama Süreleri ve Periyodik İmha Esasları (KVKK m.7)
              </h2>
              <p>
                Kişisel verileriniz; üyeliğiniz devam ettiği sürece ve ilgili mevzuatta (özellikle
                5651 sayılı Kanun kapsamındaki 2 yıllık trafik/erişim kayıt yükümlülüğü ve 6098
                sayılı Türk Borçlar Kanunu zamanaşımı süreleri) öngörülen yasal süreler boyunca
                saklanır. İşleme şartlarının tamamı ortadan kalktığında veya hesabınızı kalıcı olarak
                sildiğinizde kişisel verileriniz, Kişisel Verilerin Silinmesi, Yok Edilmesi veya
                Anonim Hâle Getirilmesi Hakkında Yönetmelik uyarınca resen veya talebiniz üzerine
                ilk periyodik imha döngüsünde (en geç 6 ay içinde, ilişkili hesap verilerinde ise
                silme anında) geri döndürülemez biçimde silinir, yok edilir veya anonimleştirilir.
              </p>
            </section>

            {/* MADDE 10 */}
            <section id="madde-10" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  10
                </span>
                Veri Güvenliğine İlişkin Teknik ve İdari Tedbirler (KVKK m.12)
              </h2>
              <p>
                Veri Sorumlusu, KVKK&apos;nın 12. maddesi uyarınca kişisel verilerin hukuka aykırı
                işlenmesini ve erişilmesini önlemek amacıyla aşağıdaki temel tedbirleri uygular:
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">Teknik Tedbirler:</strong>{" "}
                  Argon2id parola özetleme, AES tabanlı hassas anahtar şifreleme, TLS/HTTPS
                  aktarım şifrelemesi, HttpOnly/Secure oturum çerezleri, 2FA (TOTP) desteği,
                  Cloudflare Turnstile bot koruması, IP bazlı hız sınırlandırması (rate-limiting),
                  CSP/HSTS güvenlik başlıkları, parametrik veritabanı sorguları ve erişim loglaması.
                </li>
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">İdari Tedbirler:</strong>{" "}
                  Yetki matrisi ve en az ayrıcalık (least privilege) prensibi, yetkili moderatör ve
                  yönetici erişimlerinin denetim kaydı altına alınması, gizlilik taahhütleri,
                  düzenli güvenlik testleri ve veri ihlali acil müdahale planı.
                </li>
              </ul>
            </section>

            {/* MADDE 11: KVKK Article 11 Rights */}
            <section id="madde-11" className="space-y-3 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  11
                </span>
                İlgili Kişinin KVKK Madde 11 Kapsamındaki Hakları
              </h2>
              <p>
                6698 sayılı KVKK&apos;nın 11. maddesi uyarınca kişisel veri sahibi (ilgili kişi)
                olarak Veri Sorumlusuna başvurarak aşağıdaki hakların tamamını kullanabilirsiniz:
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                {[
                  "Kişisel verilerinizin işlenip işlenmediğini öğrenme,",
                  "Kişisel verileriniz işlenmişse buna ilişkin bilgi talep etme,",
                  "Kişisel verilerinizin işlenme amacını ve bunların amacına uygun kullanılıp kullanılmadığını öğrenme,",
                  "Yurt içinde veya yurt dışında kişisel verilerinizin aktarıldığı üçüncü kişileri bilme,",
                  "Kişisel verilerinizin eksik veya yanlış işlenmiş olması hâlinde bunların düzeltilmesini isteme,",
                  "KVKK m. 7’de öngörülen şartlar çerçevesinde kişisel verilerinizin silinmesini veya yok edilmesini isteme,",
                  "Düzeltme, silme ve yok etme işlemlerinin kişisel verilerin aktarıldığı üçüncü kişilere bildirilmesini isteme,",
                  "İşlenen verilerin münhasıran otomatik sistemler vasıtasıyla analiz edilmesi suretiyle aleyhinize bir sonucun ortaya çıkmasına itiraz etme,",
                  "Kişisel verilerinizin kanuna aykırı olarak işlenmesi sebebiyle zarara uğramanız hâlinde zararın giderilmesini talep etme.",
                ].map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] text-xs sm:text-sm text-[var(--md-sys-color-on-surface)]"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </section>

            {/* MADDE 12: Application Method */}
            <section id="madde-12" className="space-y-4 scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  12
                </span>
                Veri Sorumlusuna Başvuru Usulü, Süreler ve Kurula Şikâyet Hakkı (m.13)
              </h2>
              <p>
                Düzeltme, gizlilik tercihi değiştirme, Web Push izni iptali ve kalıcı hesap/veri
                silme haklarınızı doğrudan platform içi{" "}
                <strong className="text-[var(--md-sys-color-on-surface)]">Ayarlar</strong> menüsü
                (<em>Profil</em>, <em>Hesap Güvenliği</em>, <em>Gizlilik &amp; Engelleme</em> ve{" "}
                <em>Bildirimler</em>) üzerinden anında kullanabilirsiniz.
              </p>
              <p>
                KVKK m.11 kapsamındaki diğer tüm taleplerinizi,{" "}
                <em>Veri Sorumlusuna Başvuru Usul ve Esasları Hakkında Tebliğ</em>&apos;e uygun
                olarak;
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  Platformda kayıtlı e-posta adresiniz üzerinden{" "}
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    gencsosyall@gmail.com
                  </strong>{" "}
                  adresine e-posta göndererek veya
                </li>
                <li>
                  Oturum açmış hesabınızdan{" "}
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Ayarlar &gt; Yardım &amp; Destek
                  </strong>{" "}
                  ekranı aracılığıyla &quot;KVKK Bilgi/İmha Talebi&quot; başlığıyla
                </li>
              </ul>
              <p>
                Veri Sorumlusuna iletebilirsiniz. Başvurunuzda ad-soyadınız, kullanıcı adınız,
                tebligata esas e-posta/iletişim bilginiz ve talep konunuzun açıkça belirtilmesi
                gerekmektedir. Başvurularınız talebin niteliğine göre en kısa sürede ve her hâlükârda{" "}
                <strong className="text-[var(--md-sys-color-on-surface)]">
                  en geç 30 (otuz) gün içinde ücretsiz
                </strong>{" "}
                olarak sonuçlandırılır (işlemin ayrıca bir maliyet gerektirmesi hâlinde Kişisel
                Verileri Koruma Kurulu tarafından belirlenen tarife uygulanabilir).
              </p>

              <div className="p-4 rounded-[20px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] flex items-start gap-3">
                <AlertCircle className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0 mt-1" />
                <p className="text-xs sm:text-sm">
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    Kurula Şikâyet Hakkı (KVKK m.14):
                  </strong>{" "}
                  Başvurunuzun reddedilmesi, verilen cevabın yetersiz bulunması veya süresinde
                  başvuruya cevap verilmemesi hâllerinde; cevabımızı öğrendiğiniz tarihten itibaren
                  30 (otuz) gün ve her hâlde başvuru tarihinden itibaren 60 (altmış) gün içinde
                  Kişisel Verileri Koruma Kurulu&apos;na şikâyette bulunma hakkınız saklıdır.
                </p>
              </div>

              <div className="p-5 rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3 text-xs sm:text-sm">
                  <Mail className="w-5 h-5 text-[var(--md-sys-color-primary)] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-[var(--md-sys-color-on-surface)]">
                      İlgili Diğer Yasal Dokümanlar
                    </p>
                    <p className="mt-0.5">
                      Veri güvenliği ayrıntıları ve üyelik sözleşmesi için Gizlilik Politikası ile
                      Kullanım Şartları sayfalarımızı da inceleyebilirsiniz.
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
                    to="/terms"
                    className="inline-flex items-center justify-center px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:opacity-90 text-xs font-bold transition-opacity"
                  >
                    Kullanım Şartları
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
