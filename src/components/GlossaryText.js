import Link from "next/link";

export default function GlossaryText({ parts }) {
  if (!parts) return null;
  return parts.map((part, index) =>
    part.href ? (
      <Link key={`${part.href}-${index}`} href={part.href} className="glossary-link">
        {part.text}
      </Link>
    ) : (
      part.text
    ),
  );
}
