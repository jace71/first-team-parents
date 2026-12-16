import Link from "next/link";

// A chapter card that points at a longer article. The title and summary are
// the article's own title and description.
export default function RelatedReading({ article }) {
  const href = `/articles/${article.slug}`;
  const headingId = `related-reading-${article.slug}`;

  return (
    <aside className="card related-reading" aria-labelledby={headingId}>
      <p className="kicker kicker-sage">Related reading</p>
      <h2 id={headingId}>
        <Link href={href}>{article.title}</Link>
      </h2>
      <p>{article.description}</p>
      <Link className="card-link" href={href}>
        Read the article <span aria-hidden="true">→</span>
      </Link>
    </aside>
  );
}
