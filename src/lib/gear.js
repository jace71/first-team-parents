// Gear categories and the affiliate disclosure. Review files live in
// content/reviews and point at one of these slugs. No product data lives here.

import { siteUrl } from "@/lib/seo";

export const affiliateDisclosure =
  "First Team Parents earns a commission if you buy through links on this page, at no extra cost to you. As an Amazon Associate I earn from qualifying purchases.";

export const amazonAssociateFooter =
  "As an Amazon Associate I earn from qualifying purchases.";

export const gearCategories = [
  {
    slug: "baseball-softball",
    label: "Baseball & softball",
    description:
      "Bats, gloves, helmets, and the other gear a baseball or softball player packs for the field.",
  },
  {
    slug: "soccer",
    label: "Soccer",
    description:
      "Cleats, balls, bags, and the rest of what a soccer player carries to practice.",
  },
  {
    slug: "basketball",
    label: "Basketball",
    description:
      "Shoes, balls, and the gear a basketball player uses from the driveway to the gym.",
  },
  {
    slug: "volleyball",
    label: "Volleyball",
    description:
      "Shoes, knee pads, balls, and the gear that lives in a volleyball bag.",
  },
  {
    slug: "for-parents",
    label: "For parents",
    description:
      "Stadium seats, camp chairs, coolers, and other sideline gear for the hours between games.",
  },
];

export function gearCategory(slug) {
  return gearCategories.find((category) => category.slug === slug) ?? null;
}

export function usedItLabel(usedIt) {
  return usedIt ? "We've used this" : "Based on manufacturer details";
}

// BreadcrumbList only. Review and Product schema want ratings or prices,
// and these pages show neither.
export function breadcrumbJsonLd(crumbs) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: crumb.path === "/" ? siteUrl : `${siteUrl}${crumb.path}`,
    })),
  };
}
