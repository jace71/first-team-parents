import { notFound } from "next/navigation";
import GuideLayout from "@/components/GuideLayout";
import {
  AffiliateDisclosure,
  Breadcrumbs,
  JsonLd,
  ProductCard,
} from "@/components/gear";
import { formatDate, getReview, listReviews, renderBody } from "@/lib/content";
import { breadcrumbJsonLd, gearCategory } from "@/lib/gear";
import { pageMetadata } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return listReviews().map((review) => ({
    category: review.category,
    slug: review.slug,
  }));
}

export async function generateMetadata({ params }) {
  const { category, slug } = await params;
  const review = getReview(category, slug);
  if (!review) {
    return {
      title: "Page not found",
      robots: { index: false, follow: false },
    };
  }
  return pageMetadata({
    title: review.title,
    description: review.description,
    path: `/gear/${review.category}/${review.slug}`,
    type: "article",
    publishedTime: `${review.date}T00:00:00.000Z`,
  });
}

export default async function GearReviewPage({ params }) {
  const { category, slug } = await params;
  const review = getReview(category, slug);
  if (!review) notFound();

  const categoryInfo = gearCategory(review.category);
  const categoryLabel = categoryInfo?.label ?? review.category;
  const jsonLd = breadcrumbJsonLd([
    { name: "Gear", path: "/gear" },
    { name: categoryLabel, path: `/gear/${review.category}` },
    {
      name: review.title,
      path: `/gear/${review.category}/${review.slug}`,
    },
  ]);

  return (
    <GuideLayout>
      <JsonLd data={jsonLd} />
      <div className="prose-block">
        <Breadcrumbs
          items={[
            { href: "/gear", label: "Gear" },
            { href: `/gear/${review.category}`, label: categoryLabel },
            { label: review.title },
          ]}
        />
        <h1 className="page-title">{review.title}</h1>
        <p className="page-dek">{review.description}</p>
        <p className="page-meta">
          <time dateTime={review.date}>{formatDate(review.date)}</time>
        </p>
      </div>
      <AffiliateDisclosure />
      <ProductCard
        productName={review.productName}
        brand={review.brand}
        image={review.image}
        imageAlt={review.imageAlt}
        goodFor={review.goodFor}
        usedIt={review.usedIt}
        href={review.buyUrl}
      />
      <div className="guide-body article-body">{await renderBody(review.body)}</div>
    </GuideLayout>
  );
}
