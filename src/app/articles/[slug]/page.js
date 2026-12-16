import { notFound } from "next/navigation";
import GlossaryText from "@/components/GlossaryText";
import GuideLayout from "@/components/GuideLayout";
import JsonLd from "@/components/JsonLd";
import { formatDate, getArticle, listArticles, renderBody } from "@/lib/content";
import { linkPlainText } from "@/lib/glossary-links";
import { pageMetadata } from "@/lib/seo";
import { articleJsonLd } from "@/lib/schema";

export function generateStaticParams() {
  const articles = listArticles();
  if (articles.length === 0) {
    throw new Error(
      "Add at least one file in content/articles. The articles route needs one page to build.",
    );
  }
  return articles.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const article = getArticle(slug);
  if (!article) {
    return {
      title: "Page not found",
      robots: { index: false, follow: false },
    };
  }
  return pageMetadata({
    title: article.metaTitle,
    description: article.description,
    path: `/articles/${slug}`,
    type: "article",
    publishedTime: `${article.date}T00:00:00.000Z`,
    image: article.coverImage
      ? {
          url: article.coverImage,
          width: article.coverWidth,
          height: article.coverHeight,
          alt: article.coverAlt || article.title,
        }
      : undefined,
  });
}

export default async function ArticlePage({ params }) {
  const { slug } = await params;
  const article = getArticle(slug);
  if (!article) notFound();

  const linkedTerms = new Set();
  const dekParts = article.dek ? linkPlainText(article.dek, linkedTerms) : null;

  const jsonLd =
    article.faq.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: article.faq.map((item) => ({
            "@type": "Question",
            name: item.question,
            acceptedAnswer: {
              "@type": "Answer",
              text: item.answer,
            },
          })),
        }
      : null;

  return (
    <GuideLayout>
      <JsonLd data={articleJsonLd(article)} />
      {jsonLd ? <JsonLd data={jsonLd} /> : null}
      <div className="prose-block">
        {article.placeholder ? (
          <p className="sample-note">
            Sample — this article is a placeholder, not a finished guide
          </p>
        ) : null}
        <h1 className="page-title">{article.title}</h1>
        {dekParts ? (
          <p className="page-dek">
            <GlossaryText parts={dekParts} />
          </p>
        ) : null}
        <p className="page-meta">
          <time dateTime={article.date}>{formatDate(article.date)}</time>
        </p>
      </div>
      <div
        className={
          article.placeholder ? "guide-body" : "guide-body article-body"
        }
      >
        {await renderBody(article.body, { alreadyLinked: [...linkedTerms] })}
      </div>
    </GuideLayout>
  );
}
