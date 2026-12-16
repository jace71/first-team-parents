import Link from "next/link";
import GuideLayout from "@/components/GuideLayout";
import {
  AffiliateDisclosure,
  ReviewCard,
} from "@/components/gear";
import { listReviews } from "@/lib/content";
import { gearCategories, gearCategory } from "@/lib/gear";
import { pageMetadata } from "@/lib/seo";

export function generateMetadata() {
  return pageMetadata({
    title: "Gear",
    description:
      "Short overviews of gear for baseball, softball, soccer, basketball, volleyball, and the sideline.",
    path: "/gear",
    index: listReviews().length > 0,
  });
}

export default function GearPage() {
  const reviews = listReviews();

  return (
    <GuideLayout>
      <div className="prose-block">
        <h1 className="page-title">Gear</h1>
        <p className="page-dek">
          Short overviews of gear for players and for parents on the sideline.
        </p>
        <aside className="callout" aria-labelledby="how-we-pick">
          <p className="kicker" id="how-we-pick">
            How we pick gear
          </p>
          <p>
            Reviews are short overviews with a link to buy, not scored tests.
            Each review says whether we&apos;ve used the item: “We&apos;ve used
            this” or “Based on manufacturer details.”
          </p>
        </aside>
        <AffiliateDisclosure />
      </div>

      <h2>Categories</h2>
      <div className="gear-grid">
        {gearCategories.map((category) => (
          <article className="card" key={category.slug}>
            <h3>{category.label}</h3>
            <p>{category.description}</p>
            <Link className="card-link" href={`/gear/${category.slug}`}>
              See the category <span aria-hidden="true">→</span>
            </Link>
          </article>
        ))}
      </div>

      <h2>Latest reviews</h2>
      <div className="card-stack">
        {reviews.length === 0 ? (
          <article className="card">
            <p className="empty-state">
              No reviews yet. They will show up here as they are added.
            </p>
          </article>
        ) : (
          reviews.map((review) => (
            <ReviewCard
              key={review.slug}
              review={review}
              categoryLabel={gearCategory(review.category)?.label}
              headingLevel={3}
            />
          ))
        )}
      </div>
    </GuideLayout>
  );
}
