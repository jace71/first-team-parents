import { notFound } from "next/navigation";
import ComingSoon from "@/components/ComingSoon";
import GlossaryText from "@/components/GlossaryText";
import GuideLayout from "@/components/GuideLayout";
import { JsonLd } from "@/components/gear";
import RelatedReading from "@/components/RelatedReading";
import { getArticle, getPage, listPages, renderBody } from "@/lib/content";
import { linkPlainText } from "@/lib/glossary-links";
import { breadcrumbJsonLd } from "@/lib/gear";
import { pageMetadata, unlistedSlugs } from "@/lib/seo";
import { chapterIndex, chapterLabel, plannedPages, relatedArticles } from "@/lib/site";

// One route for every file in content/pages, plus a coming-soon page for
// each chapter that does not have a file yet.
export function generateStaticParams() {
  const fromFiles = listPages().map((page) => ({ slug: page.slug }));
  const written = new Set(fromFiles.map((page) => page.slug));
  const fromPlanned = plannedPages
    .filter((page) => !written.has(page.slug))
    .map((page) => ({ slug: page.slug }));

  return [...fromFiles, ...fromPlanned];
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const page = getPage(slug);
  if (page) {
    return pageMetadata({
      title: page.metaTitle,
      description: page.description,
      path: `/${slug}`,
      index: !unlistedSlugs.has(slug),
    });
  }

  // No file yet: the route renders the “still being written” page.
  const planned = plannedPages.find((item) => item.slug === slug);
  if (planned) {
    return pageMetadata({
      title: planned.title,
      description: planned.description,
      path: `/${slug}`,
      index: false,
    });
  }

  return {
    title: "Page not found",
    robots: { index: false, follow: false },
  };
}

export default async function Page({ params }) {
  const { slug } = await params;
  const page = getPage(slug);
  const kicker = chapterLabel(slug);

  if (page) {
    const relatedSlug = relatedArticles[slug];
    const related = relatedSlug ? getArticle(relatedSlug) : null;
    const onGlossary = slug === "glossary";
    const linkedTerms = new Set();
    const dekParts = page.dek
      ? linkPlainText(page.dek, linkedTerms, { onGlossary })
      : null;
    const ledeParts = page.lede
      ? linkPlainText(page.lede, linkedTerms, { onGlossary })
      : null;
    const breadcrumbs =
      chapterIndex(slug) >= 0
        ? breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: page.title, path: `/${slug}` },
          ])
        : null;

    return (
      <GuideLayout slug={slug}>
        {breadcrumbs ? <JsonLd data={breadcrumbs} /> : null}
        <div className="prose-block">
          {kicker ? <p className="chapter-kicker">{kicker}</p> : null}
          <h1 className="page-title">{page.title}</h1>
          {dekParts ? (
            <p className="page-dek">
              <GlossaryText parts={dekParts} />
            </p>
          ) : null}
          {ledeParts ? (
            <p className="page-lede">
              <GlossaryText parts={ledeParts} />
            </p>
          ) : null}
        </div>
        <div className="guide-body">
          {await renderBody(page.body, {
            onGlossary,
            alreadyLinked: [...linkedTerms],
          })}
        </div>
        {related ? <RelatedReading article={related} /> : null}
      </GuideLayout>
    );
  }

  const planned = plannedPages.find((item) => item.slug === slug);
  if (!planned) notFound();

  return <ComingSoon slug={slug} title={planned.title} summary={planned.summary} />;
}
