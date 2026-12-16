import { siteUrl } from "@/lib/seo";
import { site } from "@/lib/site";

// Header pennant, served from public/. Wide mark, so this is not a square icon.
export const organizationLogo = {
  path: "/logo-header.webp",
  width: 360,
  height: 243,
};

// The About page says the guide is written by Jason Anderson.
export const authorName = "Jason Anderson";

export function organizationNode() {
  return {
    "@type": "Organization",
    "@id": `${siteUrl}/#organization`,
    name: site.name,
    url: siteUrl,
    logo: {
      "@type": "ImageObject",
      url: `${siteUrl}${organizationLogo.path}`,
      width: organizationLogo.width,
      height: organizationLogo.height,
    },
  };
}

export function siteGraphJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      organizationNode(),
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: site.name,
        url: siteUrl,
        publisher: { "@id": `${siteUrl}/#organization` },
      },
    ],
  };
}

export function articleJsonLd(article) {
  const url = `${siteUrl}/articles/${article.slug}`;
  const data = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.description,
    datePublished: article.date,
    mainEntityOfPage: url,
    author: {
      "@type": "Person",
      name: authorName,
      url: `${siteUrl}/about`,
    },
    publisher: organizationNode(),
  };

  if (article.updated) data.dateModified = article.updated;
  if (article.coverImage) {
    data.image = {
      "@type": "ImageObject",
      url: `${siteUrl}${article.coverImage}`,
      width: article.coverWidth,
      height: article.coverHeight,
    };
  }

  return data;
}
