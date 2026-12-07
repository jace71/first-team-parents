// Turns files in /content into page data.
//
// A guide page is a file in content/pages. An article is a file in
// content/articles. The App Router pages call `listPages` / `listArticles`
// from `generateStaticParams`, so adding a .md or .mdx file creates a URL
// the next time the site builds. No database and no CMS.
//
// Frontmatter (the block between --- lines at the top of a file) holds the
// title and description. An article can also set coverImage (a path under
// public, such as /images/articles/photo.webp) and coverAlt. The rest of the
// file is Markdown, plus a few tags such as <Card> when a page needs the
// designed cards or tables. Those tags are provided in
// src/components/mdx-components.js — authors do not import them.

import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { CORE_SCHEMA, load as loadYaml } from "js-yaml";
import { evaluate } from "@mdx-js/mdx";
import * as runtime from "react/jsx-runtime";
import * as devRuntime from "react/jsx-dev-runtime";
import remarkGfm from "remark-gfm";
import { mdxComponents } from "@/components/mdx-components";

const CONTENT_ROOT = path.join(process.cwd(), "content");

// The filename becomes the URL, so it has to be a plain slug.
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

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

// Optional article cover. coverImage is a file in public/. Width and height
// come from the file so next/image can reserve the right aspect ratio.
function readCover(data, filePath) {
  const coverImage =
    typeof data.coverImage === "string" ? data.coverImage.trim() : "";
  const coverAlt = typeof data.coverAlt === "string" ? data.coverAlt.trim() : "";
  if (!coverImage) {
    return { coverImage: "", coverAlt, coverWidth: 0, coverHeight: 0 };
  }
  if (
    !/^\/(?!\/)/.test(coverImage) ||
    coverImage.includes("\\") ||
    coverImage.includes("..")
  ) {
    throw new Error(
      `${filePath} coverImage must be a path inside public, starting with /, such as /images/articles/photo.webp.`,
    );
  }
  const { width, height } = readPublicImageSize(coverImage, filePath);
  return { coverImage, coverAlt, coverWidth: width, coverHeight: height };
}

function readPublicImageSize(publicPath, filePath) {
  const publicRoot = path.resolve(process.cwd(), "public");
  const resolved = path.resolve(publicRoot, publicPath.replace(/^\/+/, ""));
  if (resolved !== publicRoot && !resolved.startsWith(`${publicRoot}${path.sep}`)) {
    throw new Error(`${filePath} coverImage must stay inside public/.`);
  }
  if (!fs.existsSync(resolved)) {
    throw new Error(
      `${filePath} coverImage ${publicPath} was not found in public/.`,
    );
  }
  const file = fs.openSync(resolved, "r");
  try {
    const length = Math.min(fs.fstatSync(file).size, 512 * 1024);
    const buffer = Buffer.alloc(length);
    const read = fs.readSync(file, buffer, 0, length, 0);
    const size = imageSize(buffer.subarray(0, read));
    if (!size) {
      throw new Error(
        `${filePath} coverImage must be a PNG, JPEG, or WebP so the page can reserve its width and height.`,
      );
    }
    return size;
  } finally {
    fs.closeSync(file);
  }
}

function imageSize(buffer) {
  if (
    buffer.length >= 24 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    const chunk = buffer.toString("ascii", 12, 16);
    if (chunk === "VP8X" && buffer.length >= 30) {
      return {
        width: 1 + buffer.readUIntLE(24, 3),
        height: 1 + buffer.readUIntLE(27, 3),
      };
    }
    if (
      chunk === "VP8 " &&
      buffer.length >= 30 &&
      buffer[23] === 0x9d &&
      buffer[24] === 0x01 &&
      buffer[25] === 0x2a
    ) {
      return {
        width: buffer.readUInt16LE(26) & 0x3fff,
        height: buffer.readUInt16LE(28) & 0x3fff,
      };
    }
    if (chunk === "VP8L" && buffer.length >= 25 && buffer[20] === 0x2f) {
      const bits = buffer.readUInt32LE(21);
      return {
        width: (bits & 0x3fff) + 1,
        height: ((bits >> 14) & 0x3fff) + 1,
      };
    }
  }

  if (
    buffer.length >= 24 &&
    buffer[0] === 0x89 &&
    buffer.toString("ascii", 1, 4) === "PNG"
  ) {
    return {
      width: buffer.readUInt32BE(16),
      height: buffer.readUInt32BE(20),
    };
  }

  if (buffer.length >= 4 && buffer[0] === 0xff && buffer[1] === 0xd8) {
    let index = 2;
    while (index + 8 < buffer.length) {
      if (buffer[index] !== 0xff) return null;
      while (buffer[index] === 0xff) index += 1;
      const marker = buffer[index];
      index += 1;
      if (marker === 0xd9 || marker === 0xda) return null;
      if (marker >= 0xd0 && marker <= 0xd7) continue;
      if (index + 1 >= buffer.length) return null;
      const segmentLength = buffer.readUInt16BE(index);
      const isStartOfFrame =
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf);
      if (isStartOfFrame && index + 6 < buffer.length) {
        return {
          height: buffer.readUInt16BE(index + 3),
          width: buffer.readUInt16BE(index + 5),
        };
      }
      index += segmentLength;
    }
  }

  return null;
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

  const cover =
    folder === "articles"
      ? readCover(data, filePath)
      : { coverImage: "", coverAlt: "", coverWidth: 0, coverHeight: 0 };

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
    coverImage: cover.coverImage,
    coverAlt: cover.coverAlt,
    coverWidth: cover.coverWidth,
    coverHeight: cover.coverHeight,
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
