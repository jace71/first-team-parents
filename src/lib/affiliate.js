// Amazon Associates tracking ID. This is the only place the tag is set.
// Set NEXT_PUBLIC_AMAZON_TAG on the host to override it without a code change.
// Review files store an ASIN or a full URL. They do not store the tag.

export const DEFAULT_AMAZON_TAG = "thecynichri-20";

// Visible buy links. Amazon requires sponsored, and we do not pass equity.
export const affiliateLinkRel = "sponsored nofollow noopener noreferrer";

const TAG_PATTERN = /^[A-Za-z0-9_-]+$/;
const ASIN_PATTERN = /^[A-Z0-9]{10}$/;

export function amazonAssociateTag() {
  const fromEnv = process.env.NEXT_PUBLIC_AMAZON_TAG;
  const tag =
    typeof fromEnv === "string" && fromEnv.trim()
      ? fromEnv.trim()
      : DEFAULT_AMAZON_TAG;
  if (!TAG_PATTERN.test(tag)) {
    throw new Error(
      "The Amazon Associates tag must use only letters, numbers, hyphens, and underscores.",
    );
  }
  return tag;
}

// Prefer a full URL when one is given. Otherwise build the standard /dp/ link.
// An amazon.com URL with no tag gets the Associates tag. Any tag already on
// the URL is left as the author wrote it. Other hosts are returned unchanged.
export function amazonProductUrl({ asin, affiliateUrl, href } = {}) {
  const tag = amazonAssociateTag();
  const provided = [href, affiliateUrl].find(
    (value) => typeof value === "string" && value.trim(),
  );
  if (provided) return withAmazonTag(provided.trim(), tag);

  const code = typeof asin === "string" ? asin.trim().toUpperCase() : "";
  if (!ASIN_PATTERN.test(code)) return "";
  return `https://www.amazon.com/dp/${code}?tag=${encodeURIComponent(tag)}`;
}

function withAmazonTag(raw, tag) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Affiliate URL is not a valid link.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Affiliate URL must start with http:// or https://.");
  }

  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  const isAmazon = host === "amazon.com" || host.endsWith(".amazon.com");
  if (isAmazon) {
    const existing = url.searchParams.get("tag");
    if (!existing || !existing.trim()) {
      url.searchParams.set("tag", tag);
    }
  }
  return url.toString();
}
