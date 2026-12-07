// Turns files in /content into page data.
//
// A guide page is a file in content/pages. An article is a file in
// content/articles. A gear review is a file in content/reviews. The App
// Router pages call `listPages` / `listArticles` / `listReviews` from
// `generateStaticParams`, so adding a .md or .mdx file creates a URL the
// next time the site builds. No database and no CMS. A review with
// `draft: true` is checked, then left out of those lists and the sitemap.
//
// Frontmatter (the block between --- lines at the top of a file) holds the
// title and description. The rest of the file is Markdown, plus a few tags
// such as <Card> when a page needs the designed cards or tables. Those tags
// are provided in src/components/mdx-components.js — authors do not import them.

import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { CORE_SCHEMA, load as loadYaml } from "js-yaml";
import { evaluate } from "@mdx-js/mdx";
import * as runtime from "react/jsx-runtime";
import * as devRuntime from "react/jsx-dev-runtime";
import remarkGfm from "remark-gfm";
import { amazonProductUrl } from "@/lib/affiliate";
import { gearCategories } from "@/lib/gear";
import { mdxComponents } from "@/components/mdx-components";

const CONTENT_ROOT = path.join(process.cwd(), "content");

// The filename becomes the URL, so it has to be a plain slug.
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ASIN_PATTERN = /^[A-Z0-9]{10}$/;
const LOCAL_REVIEW_IMAGE =
  /^\/images\/reviews\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9][A-Za-z0-9._-]*\.(?:jpe?g|png|webp|gif)$/;
const gearCategorySlugs = new Set(gearCategories.map((category) => category.slug));

// The default YAML parser turns an unquoted 2026-11-01 into a Date, and the
// calendar day can shift on servers that are not in UTC. CORE_SCHEMA keeps
// that value as text. Booleans like `placeholder: true` still parse.
const frontmatterOptions = {
  engines: {
    yaml: {
      parse: (input) => loadYaml(input, { schema: CORE_SCHEMA }) ?? {},
    },
  },
};

function assertSlug(slug, filePath) {
  if (!SLUG_PATTERN.test(slug)) {
    throw new Error(
      `${filePath} must use a lowercase filename of letters, numbers, and hyphens. "${slug}" cannot be a page address.`,
    );
  }
}

function requiredText(value, filePath, field) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${filePath} is missing ${field} in its frontmatter.`);
  }
  return value.trim();
}

// Optional. The visible FAQ stays in the article. This copy is only for
// FAQPage JSON-LD, and only articles that set it get the script tag.
function readFaq(value, filePath) {
  if (value == null) return [];
  if (!Array.isArray(value)) {
    throw new Error(`${filePath} has a faq that is not a list.`);
  }
  return value.map((item, index) => {
    const label = `faq item ${index + 1}`;
    if (item == null || typeof item !== "object" || Array.isArray(item)) {
      throw new Error(
        `${filePath} ${label} must have a question and an answer.`,
      );
    }
    return {
      question: requiredText(item.question, filePath, `a question for ${label}`),
      answer: requiredText(item.answer, filePath, `an answer for ${label}`),
    };
  });
}

function readDocument(filePath, folder) {
  const filename = path.basename(filePath);
  const slug = filename.replace(/\.mdx?$/, "");
  assertSlug(slug, filePath);

  const raw = fs.readFileSync(filePath, "utf8");
  const { data, content } = matter(raw, frontmatterOptions);

  const title = requiredText(data.title, filePath, "a title");
  const description = requiredText(data.description, filePath, "a description");

  let date = "";
  if (data.date != null && String(data.date).trim() !== "") {
    date = String(data.date).trim();
  }
  if (folder === "articles" && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(
      `${filePath} needs a date in its frontmatter, written as YYYY-MM-DD.`,
    );
  }

  const metaTitle =
    typeof data.metaTitle === "string" && data.metaTitle.trim()
      ? data.metaTitle.trim()
      : title;

  return {
    slug,
    title,
    description,
    metaTitle,
    dek: typeof data.dek === "string" ? data.dek.trim() : "",
    lede: typeof data.lede === "string" ? data.lede.trim() : "",
    date,
    placeholder: data.placeholder === true,
    faq: readFaq(data.faq, filePath),
    // The Markdown body, compiled later by renderBody.
    body: content,
  };
}

function listFolder(folder) {
  const dir = path.join(CONTENT_ROOT, folder);
  if (!fs.existsSync(dir)) return [];

  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".md") || name.endsWith(".mdx"))
    .map((name) => readDocument(path.join(dir, name), folder));
}

export function listPages() {
  return listFolder("pages");
}

export function listArticles() {
  return listFolder("articles").sort((a, b) => {
    if (a.date === b.date) return a.title.localeCompare(b.title);
    return a.date < b.date ? 1 : -1;
  });
}

export function getPage(slug) {
  return listPages().find((page) => page.slug === slug) ?? null;
}

export function getArticle(slug) {
  return listArticles().find((article) => article.slug === slug) ?? null;
}

function optionalString(value) {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value !== "string") return "";
  return value.trim();
}

function readGoodFor(value, filePath) {
  if (value == null) return [];
  if (!Array.isArray(value)) {
    throw new Error(`${filePath} goodFor must be a list of short phrases.`);
  }
  return value.map((item, index) => {
    if (typeof item !== "string" || item.trim() === "") {
      throw new Error(
        `${filePath} goodFor item ${index + 1} must be a short phrase.`,
      );
    }
    return item.trim();
  });
}

function readReviewImage(data, filePath) {
  const image = optionalString(data.image);
  if (!image) return { image: "", imageAlt: "" };

  if (image.startsWith("/")) {
    if (
      image.includes("..") ||
      image.includes("\\") ||
      !LOCAL_REVIEW_IMAGE.test(image)
    ) {
      throw new Error(
        `${filePath} image must be a jpg, png, webp, or gif under /images/reviews.`,
      );
    }
    const diskPath = path.join(process.cwd(), "public", image);
    if (!fs.existsSync(diskPath)) {
      throw new Error(
        `${filePath} points at ${image}, which is not in the public folder.`,
      );
    }
  } else {
    let url = null;
    try {
      url = new URL(image);
    } catch {
      url = null;
    }
    if (
      !url ||
      url.protocol !== "https:" ||
      url.hostname !== "m.media-amazon.com" ||
      !url.pathname.startsWith("/images/")
    ) {
      throw new Error(
        `${filePath} image must be a file under /images/reviews or an https://m.media-amazon.com/images URL.`,
      );
    }
  }

  return {
    image,
    imageAlt: requiredText(data.imageAlt, filePath, "imageAlt"),
  };
}

function readReview(filePath) {
  const filename = path.basename(filePath);
  const slug = filename.replace(/\.mdx?$/, "");
  assertSlug(slug, filePath);

  const raw = fs.readFileSync(filePath, "utf8");
  const { data, content } = matter(raw, frontmatterOptions);

  const title = requiredText(data.title, filePath, "a title");
  const description = requiredText(data.description, filePath, "a description");
  const category = requiredText(data.category, filePath, "a category");
  if (!gearCategorySlugs.has(category)) {
    throw new Error(
      `${filePath} category must be one of: ${[...gearCategorySlugs].join(", ")}.`,
    );
  }

  const date = optionalString(data.date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(
      `${filePath} needs a date in its frontmatter, written as YYYY-MM-DD.`,
    );
  }

  const productName = requiredText(data.productName, filePath, "a productName");
  const brand = optionalString(data.brand);

  let asin = "";
  if (data.asin != null && String(data.asin).trim() !== "") {
    asin = optionalString(data.asin).toUpperCase();
    if (!ASIN_PATTERN.test(asin)) {
      throw new Error(
        `${filePath} asin must be 10 letters or numbers. Quote it if it is all digits.`,
      );
    }
  }

  const affiliateUrl = optionalString(data.affiliateUrl);
  if (!asin && !affiliateUrl) {
    throw new Error(`${filePath} needs an asin or an affiliateUrl.`);
  }

  let buyUrl = "";
  try {
    buyUrl = amazonProductUrl({ asin, affiliateUrl });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid affiliate link.";
    throw new Error(`${filePath} has an affiliate link that could not be used. ${message}`);
  }
  if (!buyUrl) {
    throw new Error(`${filePath} needs an asin or an affiliateUrl.`);
  }

  if (typeof data.usedIt !== "boolean") {
    throw new Error(`${filePath} needs usedIt set to true or false.`);
  }
  if (data.draft != null && typeof data.draft !== "boolean") {
    throw new Error(`${filePath} draft must be true or false.`);
  }

  const { image, imageAlt } = readReviewImage(data, filePath);

  return {
    slug,
    title,
    description,
    category,
    date,
    asin,
    affiliateUrl,
    buyUrl,
    productName,
    brand,
    image,
    imageAlt,
    goodFor: readGoodFor(data.goodFor, filePath),
    usedIt: data.usedIt,
    draft: data.draft === true,
    body: content,
  };
}

function listReviewFiles() {
  const dir = path.join(CONTENT_ROOT, "reviews");
  if (!fs.existsSync(dir)) return [];

  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".md") || name.endsWith(".mdx"))
    .map((name) => readReview(path.join(dir, name)));
}

// Published reviews only, newest first. Drafts stay out of the pages and
// the sitemap. The files are still read, so a broken draft fails the build.
export function listReviews() {
  return listReviewFiles()
    .filter((review) => !review.draft)
    .sort((a, b) => {
      if (a.date === b.date) return a.title.localeCompare(b.title);
      return a.date < b.date ? 1 : -1;
    });
}

export function hasPublishedReviews() {
  return listReviews().length > 0;
}

export function getReview(category, slug) {
  return (
    listReviews().find(
      (review) => review.category === category && review.slug === slug,
    ) ?? null
  );
}

// Pinned to UTC so the label does not change with the machine's time zone.
export function formatDate(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

// Compiles one file's body into React. Markdown tables, lists, and links
// work, and the tags in mdxComponents (Card, Checklist, Next, CostCalculator,
// and so on) are available with no import line in the file.
export async function renderBody(source) {
  const development = process.env.NODE_ENV === "development";
  const { default: Content } = await evaluate(source, {
    ...(development ? devRuntime : runtime),
    remarkPlugins: [remarkGfm],
    development,
  });

  return <Content components={mdxComponents} />;
}
