import Image from "next/image";
import Link from "next/link";
import { affiliateLinkRel, amazonProductUrl } from "@/lib/affiliate";
import { affiliateDisclosure, usedItLabel } from "@/lib/gear";

export function JsonLd({ data }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}

export function AffiliateDisclosure() {
  return (
    <p className="affiliate-disclosure" role="note">
      {affiliateDisclosure}
    </p>
  );
}

export function Breadcrumbs({ items }) {
  return (
    <nav className="breadcrumb" aria-label="Breadcrumb">
      <ol>
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} aria-current={last ? "page" : undefined}>
              {item.href && !last ? (
                <Link href={item.href}>{item.label}</Link>
              ) : (
                item.label
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function AmazonButton({
  href,
  asin,
  affiliateUrl,
  productName,
  children,
}) {
  const url = amazonProductUrl({ href, asin, affiliateUrl });
  if (!url) return null;
  const name = typeof productName === "string" ? productName.trim() : "";
  return (
    <a
      className="btn btn-primary"
      href={url}
      target="_blank"
      rel={affiliateLinkRel}
      aria-label={children == null && name ? `Check price on Amazon: ${name}` : undefined}
    >
      {children ?? "Check price on Amazon"}
    </a>
  );
}

export function ProductCard({
  productName,
  brand,
  image,
  imageAlt,
  goodFor,
  usedIt,
  href,
  asin,
  affiliateUrl,
}) {
  const reasons = Array.isArray(goodFor)
    ? goodFor.filter((item) => typeof item === "string" && item.trim())
    : typeof goodFor === "string" && goodFor.trim()
      ? [goodFor.trim()]
      : [];
  const name = typeof productName === "string" ? productName.trim() : "";
  const photo = typeof image === "string" ? image.trim() : "";
  const alt = typeof imageAlt === "string" && imageAlt.trim() ? imageAlt.trim() : name;

  return (
    <article className="card product-card">
      {photo ? (
        <div className="product-photo">
          <Image
            src={photo}
            alt={alt || "Product"}
            fill
            sizes="(max-width: 880px) 90vw, 640px"
            style={{ objectFit: "contain" }}
          />
        </div>
      ) : null}
      <div className="product-card-body">
        {typeof brand === "string" && brand.trim() ? (
          <p className="product-brand">{brand.trim()}</p>
        ) : null}
        {name ? <p className="product-name">{name}</p> : null}
        {typeof usedIt === "boolean" ? (
          <p className="used-note">{usedItLabel(usedIt)}</p>
        ) : null}
        {reasons.length > 0 ? (
          <>
            <p className="good-for-label">Good for</p>
            <ul className="good-for">
              {reasons.map((reason, index) => (
                <li key={`${reason}-${index}`}>{reason.trim()}</li>
              ))}
            </ul>
          </>
        ) : null}
        <AmazonButton
          href={href}
          asin={asin}
          affiliateUrl={affiliateUrl}
          productName={name}
        />
      </div>
    </article>
  );
}

export function ReviewCard({ review, categoryLabel, headingLevel = 2 }) {
  const Title = headingLevel === 3 ? "h3" : "h2";
  return (
    <article className="card">
      {categoryLabel ? <p className="kicker kicker-sage">{categoryLabel}</p> : null}
      <Title>{review.title}</Title>
      <p>{review.description}</p>
      <p className="used-note">{usedItLabel(review.usedIt)}</p>
      <div className="review-actions">
        <AmazonButton href={review.buyUrl} productName={review.productName} />
        <Link className="card-link" href={`/gear/${review.category}/${review.slug}`}>
          Read the overview <span aria-hidden="true">→</span>
        </Link>
      </div>
    </article>
  );
}
