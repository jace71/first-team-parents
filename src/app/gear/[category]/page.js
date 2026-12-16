import { notFound } from "next/navigation";
import GuideLayout from "@/components/GuideLayout";
import {
  AffiliateDisclosure,
  Breadcrumbs,
  JsonLd,
  ReviewCard,
} from "@/components/gear";
import { listReviews } from "@/lib/content";
import { breadcrumbJsonLd, gearCategories, gearCategory } from "@/lib/gear";
import { pageMetadata } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return gearCategories.map((category) => ({ category: category.slug }));
}

export async function generateMetadata({ params }) {
  const { category: slug } = await params;
  const category = gearCategory(slug);
  if (!category) {
    return {
      title: "Page not found",
      robots: { index: false, follow: false },
    };
  }
  const index = listReviews().some((review) => review.category === category.slug);
  return pageMetadata({
    title: category.label,
    description: category.description,
    path: `/gear/${category.slug}`,
    index,
  });
}

export default async function GearCategoryPage({ params }) {
  const { category: slug } = await params;
  const category = gearCategory(slug);
  if (!category) notFound();

  const reviews = listReviews().filter((review) => review.category === category.slug);
  const jsonLd = breadcrumbJsonLd([
    { name: "Gear", path: "/gear" },
    { name: category.label, path: `/gear/${category.slug}` },
  ]);

  return (
    <GuideLayout>
      <JsonLd data={jsonLd} />
      <div className="prose-block">
        <Breadcrumbs
          items={[
            { href: "/gear", label: "Gear" },
            { label: category.label },
          ]}
        />
        <h1 className="page-title">{category.label}</h1>
        <p className="page-dek">{category.description}</p>
        <AffiliateDisclosure />
      </div>
      <div className="card-stack">
        {reviews.length === 0 ? (
          <article className="card">
            <p className="empty-state">Reviews for this category are on the way.</p>
          </article>
        ) : (
          reviews.map((review) => <ReviewCard key={review.slug} review={review} />)
        )}
      </div>
    </GuideLayout>
  );
}
