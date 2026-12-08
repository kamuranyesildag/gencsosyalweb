import React, { useMemo } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, ArrowRight, BookOpen, Calendar, CheckCircle2, Clock, HelpCircle, User } from "lucide-react";
import { GUIDES, getGuideBySlug } from "../data/guides";
import { useSEO } from "../hooks/useSEO";
import NotFound from "./NotFound";

export function GuideDetail() {
  const { slug } = useParams<{ slug: string }>();
  const guide = slug ? getGuideBySlug(slug) : undefined;

  const jsonLd = useMemo(() => {
    if (!guide) return undefined;
    const domain = "https://gencsosyal.com";
    const url = `${domain}/rehber/${guide.slug}`;
    return [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Ana Sayfa", item: `${domain}/` },
          { "@type": "ListItem", position: 2, name: "Rehber Merkezi", item: `${domain}/rehber` },
          { "@type": "ListItem", position: 3, name: guide.title, item: url },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: guide.title,
        description: guide.metaDescription,
        keywords: guide.keywords,
        articleSection: guide.category,
        inLanguage: "tr-TR",
        url,
        mainEntityOfPage: url,
        datePublished: `${guide.datePublished}T09:00:00+03:00`,
        dateModified: `${guide.dateModified}T12:00:00+03:00`,
        author: {
          "@type": "Person",
          name: guide.authorName,
          url: `${domain}/profile/gencsosyal`,
        },
        publisher: {
          "@type": "Organization",
          name: "Genç Sosyal",
          url: domain,
        },
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: guide.faqs.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.answer,
          },
        })),
      },
    ];
  }, [guide]);

  useSEO(
    guide
      ? {
          allowIndexing: true,
          title: guide.seoTitle,
          description: guide.metaDescription,
          keywords: guide.keywords,
          canonicalPath: `/rehber/${guide.slug}`,
          jsonLd,
        }
      : {
          allowIndexing: false,
          title: "Rehber Bulunamadı | Genç Sosyal",
          description: "Aradığınız rehber yazısı bulunamadı.",
        }
  );

  if (!guide) {
    return <NotFound />;
  }

  const relatedGuides = GUIDES.filter((g) => g.slug !== guide.slug);

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] transition-colors">
      <article className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {/* Breadcrumb */}
        <nav
          aria-label="Sayfa yolu"
          className="flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] mb-6"
        >
          <Link to="/" className="hover:text-[var(--md-sys-color-primary)] transition-colors">
            Ana Sayfa
          </Link>
          <span aria-hidden="true">/</span>
          <Link to="/rehber" className="hover:text-[var(--md-sys-color-primary)] transition-colors">
            Rehber Merkezi
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-[var(--md-sys-color-on-surface)] font-semibold">{guide.category}</span>
        </nav>

        {/* Article Header */}
        <header className="mb-8">
          <div className="flex items-center gap-2 text-xs font-bold tracking-wider uppercase text-[var(--md-sys-color-primary)] mb-3">
            <BookOpen className="w-4 h-4" />
            <span>{guide.category}</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)] leading-tight mb-5">
            {guide.title}
          </h1>

          {/* Author & Dates Metadata Bar */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[var(--md-sys-color-on-surface-variant)] pb-6 border-b border-[var(--md-sys-color-outline-variant)]">
            <span className="inline-flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
              <strong className="text-[var(--md-sys-color-on-surface)]">{guide.authorName}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>{guide.readTimeMinutes} dk okuma</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              <span>
                Yayın: <time dateTime={guide.datePublished}>{guide.datePublished}</time> · Güncelleme:{" "}
                <time dateTime={guide.dateModified}>{guide.dateModified}</time>
              </span>
            </span>
          </div>
        </header>

        {/* Direct Answer Summary */}
        <section
          aria-label="Kısa Özet"
          className="rounded-3xl bg-[var(--md-sys-color-surface-container)] p-5 sm:p-6 mb-8"
        >
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-primary)] mb-2">
            Kısa Yanıt
          </p>
          <p className="text-base leading-relaxed text-[var(--md-sys-color-on-surface)] font-medium">
            {guide.directAnswer}
          </p>
        </section>

        {/* Key Numeric Facts */}
        <section
          aria-label="Öne Çıkan Veriler"
          className="rounded-3xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]/70 p-5 sm:p-6 mb-10"
        >
          <h2 className="text-base font-bold text-[var(--md-sys-color-on-surface)] mb-3.5">
            Öne Çıkan Somut Veriler
          </h2>
          <ul className="space-y-2.5">
            {guide.keyFacts.map((fact) => (
              <li
                key={fact}
                className="flex items-start gap-2.5 text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed"
              >
                <CheckCircle2 className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0 mt-0.5" />
                <span>{fact}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Article Sections */}
        <div className="space-y-9">
          {guide.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)] mb-3.5">
                {section.heading}
              </h2>
              <div className="space-y-4">
                {section.paragraphs.map((paragraph, pIdx) => (
                  <p
                    key={pIdx}
                    className="text-base text-[var(--md-sys-color-on-surface-variant)] leading-7"
                  >
                    {paragraph}
                  </p>
                ))}
              </div>
              {section.steps && section.steps.length > 0 && (
                <ol className="mt-4 space-y-2.5 pl-1">
                  {section.steps.map((step, sIdx) => (
                    <li
                      key={sIdx}
                      className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]/50 px-4 py-3 text-sm sm:text-base text-[var(--md-sys-color-on-surface)] leading-relaxed"
                    >
                      {step}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          ))}
        </div>

        {/* Actionable Internal Links */}
        <section
          aria-label="İlgili Genç Sosyal Sayfaları"
          className="mt-12 rounded-3xl bg-[var(--md-sys-color-surface-container)] p-6"
        >
          <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] mb-4">
            Hemen Uygula — İlgili Genç Sosyal Modülleri
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {guide.internalLinks.map((item) => (
              <Link
                key={item.href}
                to={item.href}
                className="group flex items-start justify-between gap-3 rounded-2xl bg-[var(--md-sys-color-surface)] hover:bg-[var(--md-sys-color-secondary-container)] border border-[var(--md-sys-color-outline-variant)]/60 p-4 transition-colors"
              >
                <div>
                  <p className="text-sm font-bold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-on-secondary-container)]">
                    {item.label}
                  </p>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1 leading-relaxed">
                    {item.description}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0 mt-0.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            ))}
          </div>
        </section>

        {/* Visible FAQ Section (100% Parity with FAQPage JSON-LD) */}
        <section aria-label="Sıkça Sorulan Sorular" className="mt-12">
          <div className="flex items-center gap-2 mb-5">
            <HelpCircle className="w-5 h-5 text-[var(--md-sys-color-primary)]" />
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
              Sıkça Sorulan Sorular
            </h2>
          </div>
          <dl className="space-y-3.5">
            {guide.faqs.map((faq) => (
              <div
                key={faq.question}
                className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]/60 p-5"
              >
                <dt className="text-base font-bold text-[var(--md-sys-color-on-surface)] mb-2">
                  {faq.question}
                </dt>
                <dd className="text-sm sm:text-base text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                  {faq.answer}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Editorial Signature */}
        <footer className="mt-10 pt-6 border-t border-[var(--md-sys-color-outline-variant)] text-xs text-[var(--md-sys-color-on-surface-variant)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            Yayınlayan: <strong className="text-[var(--md-sys-color-on-surface)]">{guide.authorName}</strong> ({guide.authorRole})
          </div>
          <div>
            Son güncelleme: <time dateTime={guide.dateModified}>{guide.dateModified}</time>
          </div>
        </footer>

        {/* Other Guides */}
        <section aria-label="Diğer Rehberler" className="mt-12">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)]">Diğer Türkçe Rehberler</h2>
            <Link
              to="/rehber"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--md-sys-color-primary)] hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Tüm Rehberler</span>
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {relatedGuides.map((rel) => (
              <Link
                key={rel.slug}
                to={`/rehber/${rel.slug}`}
                className="group rounded-2xl bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/60 p-4 transition-colors"
              >
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--md-sys-color-primary)] mb-1">
                  {rel.category} · {rel.readTimeMinutes} dk
                </p>
                <p className="text-sm font-bold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors leading-snug">
                  {rel.title}
                </p>
              </Link>
            ))}
          </div>
        </section>
      </article>
    </div>
  );
}
