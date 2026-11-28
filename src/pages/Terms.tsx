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
} from "lucide-react";
import { useSEO } from "../hooks/useSEO";

export function Terms() {
  const navigate = useNavigate();

  useSEO({
    title: "Kullanım Şartları ve Topluluk Kuralları | Genç Sosyal",
    description:
      "Genç Sosyal platformu kullanım şartları, üyelik sözleşmesi, proje ve fikri mülkiyet hakları, mavi tik doğrulama kuralları ve moderasyon ilkeleri.",
    canonicalPath: "/terms",
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] py-8 sm:py-12 px-4 transition-colors">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Top Legal Center Navigation */}
        <div className="m3-card rounded-[28px] p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs sm:text-sm font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)] hover:text-[var(--md-sys-color-on-surface)] transition-colors self-start sm:self-auto"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Geri Dön</span>
          </button>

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
                  Üyelik Sözleşmesi &amp; Topluluk Kuralları • Sürüm 2026.2
                </span>
                <h1 className="text-2xl sm:text-3xl font-black text-[var(--md-sys-color-on-surface)] tracking-tight">
                  Kullanım Şartları ve Hizmet Koşulları
                </h1>
                <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-2xl leading-relaxed">
                  Bu Kullanım Şartları, Genç Sosyal platformuna erişiminizi, hesap oluşturmanızı,
                  proje ve içerik paylaşımlarınızı, topluluk yönetimini ve doğrulama süreçlerini
                  düzenleyen bağlayıcı kuralları içerir.
                </p>
                <p className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] opacity-80 pt-1 tabular-nums">
                  Yürürlük ve Son Güncelleme Tarihi: 10 Kasım 2026
                </p>
              </div>
              <div className="hidden sm:flex w-14 h-14 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] items-center justify-center shrink-0">
                <FileText className="w-7 h-7" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mt-6 pt-6 border-t border-[var(--md-sys-color-outline-variant)]">
              <div className="p-4 rounded-[22px] bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface)] mb-1.5">
                  <Rocket className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                  <span>Üretici Hakları</span>
                </div>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                  Paylaştığınız yazılım, tasarım ve TEKNOFEST projelerinin fikri mülkiyeti size ve
                  takımınıza aittir.
                </p>
              </div>

              <div className="p-4 rounded-[22px] bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface)] mb-1.5">
                  <BadgeCheck className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                  <span>Adil Doğrulama</span>
                </div>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                  Mavi tik yalnızca kriterleri sağlayan özgün hesaplara verilir; manipülasyon
                  durumunda geri alınır.
                </p>
              </div>

              <div className="p-4 rounded-[22px] bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface)] mb-1.5">
                  <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Güvenli Topluluk</span>
                </div>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                  Zorbalık, nefret söylemi, bot etkileşim ve spam faaliyetlerine sıfır tolerans
                  uygulanır.
                </p>
              </div>
            </div>
          </header>

          <div className="p-6 sm:p-10 space-y-8 text-sm sm:text-[15px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
            <section className="space-y-3">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  1
                </span>
                Genel Hükümler ve Hizmetin Tanımı
              </h2>
              <p>
                Genç Sosyal; gençlerin, öğrencilerin, geliştiricilerin, teknoloji takımlarının ve
                toplulukların gönderi paylaşabildiği, projelerini sergileyebildiği, ekip arkadaşı
                bulabildiği ve bilgi yarışmalarına katılabildiği sosyal bir üretim platformudur.
                Platformda hesap oluşturarak veya hizmetleri kullanarak bu Kullanım Şartlarını
                kabul etmiş sayılırsınız.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  2
                </span>
                Üyelik, Yaş Sınırları ve Hesap Güvenliği
              </h2>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">Doğru Bilgi Beyanı:</strong> Kayıt sırasında geçerli bir e-posta adresi
                  ve doğru doğum tarihi bilgisi vermekle yükümlüsünüz.
                </li>
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">10 Ekim 2026 Yönetmeliği ve Yaş Sınıflandırması:</strong> 15 yaş altı
                  kullanıcıların platformda standart hesap açması mevzuat gereği kısıtlanmıştır.
                  15-18 yaş aralığındaki genç kullanıcılar için çocuk güvenliği kuralları,
                  varsayılan takipçi görünürlüğü ve ebeveyn denetimi hükümleri uygulanır.
                </li>
                <li>
                  <strong className="text-[var(--md-sys-color-on-surface)]">Hesap Güvenliği:</strong> Şifrenizin ve varsa İki Faktörlü Doğrulama
                  (2FA) kurtarma kodlarınızın gizliliğinden tamamen kullanıcı sorumludur.
                </li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  3
                </span>
                İçerik Mülkiyeti, Projeler ve Ortak Yayınlar
              </h2>
              <p>
                Platformda paylaştığınız gönderi, görsel, kaynak kodu bağlantısı, makale ve
                projelerin fikri mülkiyet hakları size aittir. İçeriğinizi herkese açık olarak
                paylaştığınızda, Genç Sosyal&apos;e bu içeriği platform akışında, arama
                sonuçlarında ve ilgili topluluk sayfalarında görüntüleme, indeksleme ve teknik
                olarak çoğaltma konusunda münhasır olmayan, ücretsiz bir gösterim lisansı vermiş
                olursunuz. Başkasına ait telifli içerikleri veya projeleri kendinize aitmiş gibi
                paylaşmak yasaktır.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  4
                </span>
                Mavi Tik (Doğrulanmış Hesap) Kuralları
              </h2>
              <p>
                Genç Sosyal&apos;de Mavi Tik rozeti; hesabın gerçek bir kişiyi, içerik üreticisini,
                kurumu, aktif bir topluluğu veya özgün bir projeyi temsil ettiğini gösterir.
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  Mavi tik otomatik verilmez ve hiçbir şekilde satın alınamaz veya devredilemez.
                </li>
                <li>
                  Başvuru için asgari şartları (en az 1.000 gerçek takipçi veya aktif proje/topluluk
                  varlığı, en az 90 gün hesap yaşı, %100 tamamlanmış profil, son 30 günde düzenli
                  etkinlik ve temiz topluluk sicili) karşılamak mavi tikin otomatik onaylanacağı
                  anlamına gelmez.
                </li>
                <li>
                  Yanıltıcı beyanda bulunan, sahte/bot takipçi satın alan, kullanıcı adını veya
                  hesap kimliğini doğrulama sonrasında kötüye kullanan ya da topluluk kurallarını
                  ihlal eden hesapların mavi tik rozeti yönetici kararıyla derhâl geri alınır
                  (`revoked`).
                </li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  5
                </span>
                Topluluk Standartları ve Yasaklı Davranışlar
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                <div className="p-4 rounded-[22px] bg-rose-500/8 border border-rose-500/25 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-700 dark:text-rose-300">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Taciz, Nefret Söylemi ve Zorbalık</span>
                  </div>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                    Kişilere veya gruplara yönelik hakaret, siber zorbalık, ayrımcılık, tehdit ve
                    hedef gösterme kesinlikle yasaktır.
                  </p>
                </div>

                <div className="p-4 rounded-[22px] bg-rose-500/8 border border-rose-500/25 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-700 dark:text-rose-300">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Platform Manipülasyonu ve Bot Etkileşim</span>
                  </div>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                    Takipçi satın alma, otomatik botlarla beğeni/yorum/puan üretme ve Genç Lig /
                    Genç Quiz yarışmalarında hile yapma yasaktır.
                  </p>
                </div>

                <div className="p-4 rounded-[22px] bg-rose-500/8 border border-rose-500/25 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-700 dark:text-rose-300">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Kişisel Verilerin İfşası (Doxxing)</span>
                  </div>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                    Başka bireylerin kimlik bilgilerini, telefon numaralarını, adreslerini veya özel
                    yazışmalarını izinsiz paylaşmak yasaktır.
                  </p>
                </div>

                <div className="p-4 rounded-[22px] bg-rose-500/8 border border-rose-500/25 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-700 dark:text-rose-300">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Zararlı Yazılım ve Sistem Güvenliği İhlali</span>
                  </div>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                    API uç noktalarına aşırı yük bindirme, yetkisiz erişim denemesi ve zararlı
                    bağlantı paylaşımı hesabın kalıcı olarak kapatılması sebebidir.
                  </p>
                </div>
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  6
                </span>
                Moderasyon, Yaptırımlar ve İtiraz Hakkı (Appeals)
              </h2>
              <p>
                Genç Sosyal; topluluk güvenliğini korumak amacıyla otomatik içerik filtreleme ve
                yetkili moderatör incelemesini birlikte kullanır. Topluluk kurallarını ihlal eden
                içerikler yayından kaldırılabilir ve ilgili hesaplar geçici veya kalıcı olarak
                askıya alınabilir. Hesabı askıya alınan kullanıcılar, askıya alınma ekranı
                (`/account-suspended`) üzerinden insan incelemesi talep ederek resmî itiraz
                başvurusunda bulunma hakkına sahiptir.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-black flex items-center justify-center shrink-0">
                  7
                </span>
                Yürürlük ve Güncellemeler
              </h2>
              <p>
                Genç Sosyal, yasal mevzuat değişiklikleri veya yeni platform özellikleri
                doğrultusunda bu Kullanım Şartlarını güncelleyebilir. Güncellenen metinler
                yayınlandığı tarihte yürürlüğe girer ve önemli değişiklikler sistem duyuruları
                üzerinden kullanıcılara bildirilir.
              </p>
            </section>
          </div>
        </article>
      </div>
    </div>
  );
}
