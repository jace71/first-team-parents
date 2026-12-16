// Links the first occurrence of each glossary term in a chapter or article
// to that term's anchor on /glossary. Terms come from the Card titles in
// content/pages/glossary.mdx, so a new card is picked up on the next build.
// Headings and existing links are left alone. On the glossary page, a term
// is not linked inside its own card.

import fs from "node:fs";
import path from "node:path";

const GLOSSARY_FILE = path.join(process.cwd(), "content/pages/glossary.mdx");

const SKIP_JSX = new Set(["a", "Link", "NextLink", "AmazonButton"]);

let cachedTerms = null;
let cachedIndex = null;

function jsxAttribute(node, name) {
  if (!node?.attributes) return "";
  for (const attr of node.attributes) {
    if (attr?.type !== "mdxJsxAttribute" || attr.name !== name) continue;
    if (typeof attr.value === "string") return attr.value;
    if (attr.value && typeof attr.value.value === "string") return attr.value.value;
  }
  return "";
}

function phrasesFor(title) {
  const withoutNote = title.replace(/\s*\([^)]*\)\s*$/u, "").trim();
  const parts = withoutNote
    .split(/\s*\/\s*/u)
    .map((part) => part.trim())
    .filter((part) => part.length >= 3);

  const phrases = [];
  for (const part of parts) {
    phrases.push(part);
    if (!/s$/i.test(part)) phrases.push(`${part}s`);
  }
  return phrases;
}

export function glossaryTerms() {
  if (!fs.existsSync(GLOSSARY_FILE)) return [];
  const mtimeMs = fs.statSync(GLOSSARY_FILE).mtimeMs;
  if (cachedTerms && cachedTerms.mtimeMs === mtimeMs) return cachedTerms.terms;

  const source = fs.readFileSync(GLOSSARY_FILE, "utf8");
  const terms = [];
  const seen = new Set();
  const cardRe = /<Card\b([^>]*)>/g;
  let card = cardRe.exec(source);
  while (card) {
    const attrs = {};
    const attrRe = /([A-Za-z_:][\w:.-]*)\s*=\s*"([^"]*)"/g;
    let attr = attrRe.exec(card[1]);
    while (attr) {
      attrs[attr[1]] = attr[2];
      attr = attrRe.exec(card[1]);
    }
    const id = (attrs.id || "").trim();
    const title = (attrs.title || "").trim();
    if (id && title && !seen.has(id)) {
      seen.add(id);
      terms.push({ id, title, phrases: phrasesFor(title) });
    }
    card = cardRe.exec(source);
  }

  cachedTerms = { mtimeMs, terms };
  cachedIndex = null;
  return terms;
}

function glossaryIndex() {
  const terms = glossaryTerms();
  if (cachedIndex && cachedIndex.terms === terms) return cachedIndex;

  const byPhrase = new Map();
  for (const term of terms) {
    for (const phrase of term.phrases) {
      const key = phrase.toLowerCase();
      if (!byPhrase.has(key)) byPhrase.set(key, term);
    }
  }
  const alternation = [...byPhrase.keys()]
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp)
    .join("|");
  const pattern = alternation
    ? new RegExp(`(?<![\\p{L}\\p{N}])(${alternation})(?![\\p{L}\\p{N}])`, "giu")
    : null;

  cachedIndex = { terms, byPhrase, pattern };
  return cachedIndex;
}

// First occurrence in a plain string, such as a dek or lede that is not
// part of the Markdown body. `linked` is shared with the body pass.
function freshPattern(pattern) {
  return pattern ? new RegExp(pattern.source, pattern.flags) : null;
}

export function linkPlainText(value, linked, { onGlossary = false } = {}) {
  const { byPhrase, terms } = glossaryIndex();
  const pattern = freshPattern(glossaryIndex().pattern);
  if (!pattern || !value) return [{ text: value || "" }];

  const parts = [];
  let cursor = 0;
  let changed = false;
  pattern.lastIndex = 0;
  let match = pattern.exec(value);

  while (match) {
    if (match[0].length === 0) break;
    const term = byPhrase.get(match[1].toLowerCase());
    const start = match.index;
    const end = start + match[0].length;
    const skip = !term || linked.has(term.id);
    if (!skip) {
      if (start > cursor) parts.push({ text: value.slice(cursor, start) });
      parts.push({
        text: match[0],
        href: onGlossary ? `#${term.id}` : `/glossary#${term.id}`,
      });
      linked.add(term.id);
      changed = true;
      cursor = end;
      if (linked.size === terms.length) break;
    }
    match = pattern.exec(value);
  }

  if (!changed) return [{ text: value }];
  if (cursor < value.length) parts.push({ text: value.slice(cursor) });
  return parts;
}

function escapeRegExp(value) {
  return value.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");
}

function isBarrier(node) {
  if (!node) return false;
  if (node.type === "heading" || node.type === "link" || node.type === "linkReference") {
    return true;
  }
  if (
    (node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") &&
    SKIP_JSX.has(node.name)
  ) {
    return true;
  }
  return false;
}

function ancestorIds(ancestors) {
  const ids = new Set();
  for (const node of ancestors) {
    const id = jsxAttribute(node, "id");
    if (id) ids.add(id);
  }
  return ids;
}

function linkify(value, ancestors, state) {
  if (!value) return null;
  const blocked = state.onGlossary ? ancestorIds(ancestors) : null;
  state.pattern.lastIndex = 0;
  const parts = [];
  let cursor = 0;
  let changed = false;
  let match = state.pattern.exec(value);

  while (match) {
    if (match[0].length === 0) break;
    const term = state.byPhrase.get(match[1].toLowerCase());
    const start = match.index;
    const end = start + match[0].length;
    const skip =
      !term || state.linked.has(term.id) || (blocked && blocked.has(term.id));

    if (!skip) {
      if (start > cursor) {
        parts.push({ type: "text", value: value.slice(cursor, start) });
      }
      parts.push({
        type: "link",
        url: state.onGlossary ? `#${term.id}` : `/glossary#${term.id}`,
        children: [{ type: "text", value: match[0] }],
        data: { hProperties: { className: ["glossary-link"] } },
      });
      state.linked.add(term.id);
      changed = true;
      cursor = end;
      if (state.linked.size === state.termCount) state.done = true;
    }

    if (state.done) break;
    match = state.pattern.exec(value);
  }

  if (!changed) return null;
  if (cursor < value.length) {
    parts.push({ type: "text", value: value.slice(cursor) });
  }
  return parts;
}

function walk(node, ancestors, state) {
  if (!node || state.done || isBarrier(node)) return;

  if (node.type === "text") {
    const parent = ancestors[ancestors.length - 1];
    if (!parent || !Array.isArray(parent.children)) return;
    const parts = linkify(node.value, ancestors, state);
    if (!parts) return;
    const index = parent.children.indexOf(node);
    if (index < 0) return;
    parent.children.splice(index, 1, ...parts);
    return;
  }

  if (!Array.isArray(node.children)) return;
  const snapshot = node.children.slice();
  for (const child of snapshot) {
    walk(child, ancestors.concat(node), state);
    if (state.done) return;
  }
}

export function remarkGlossaryLinks(options = {}) {
  const { terms, byPhrase } = glossaryIndex();
  const pattern = freshPattern(glossaryIndex().pattern);

  return function transform(tree) {
    if (!pattern) return;
    const linked = new Set(options.alreadyLinked || []);
    walk(tree, [], {
      byPhrase,
      pattern,
      linked,
      termCount: terms.length,
      done: linked.size >= terms.length,
      onGlossary: options.onGlossary === true,
    });
  };
}
