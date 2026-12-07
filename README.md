# First Team Parents

A phone-friendly guide for parents about travel ball and club sports. The pages live in Markdown files, so a new guide is a new file rather than a new database entry.

## Run it locally (Windows PowerShell)

Open PowerShell, go to this project folder, then:

```powershell
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The page refreshes when you save a file. Stop the server with Ctrl+C.

To check the production build the same way the host will:

```powershell
npm run build
```

## How the pieces fit

- `src/app/globals.css` — the design tokens and layout from the approved preview. Colors, type, and spacing live here as CSS variables. Tailwind’s font stack points at the same faces.
- `src/app` — the routes. `/` is the homepage. A guide page is `src/app/[slug]/page.js`, which reads one file from `content/pages`.
- `src/components` — the header, footer, the guide chapter list (`GuideLayout.js`), and the tags used inside Markdown (term cards, the comparison table, the checklist, the sage “what to do next” box).
- `src/lib/content.js` — reads `content/` and turns a file into a page. This is the part that makes a new file into a new URL.
- `src/lib/site.js` — the eight chapters, in order, and the coming-soon text for chapters that do not have a file yet.
- `content/pages` — the guides (Start here, Costs, and the rest as they are written).
- `content/articles` — longer pieces, listed at `/articles`.
- `content/reviews` — short gear reviews, listed at `/gear`. The Amazon Associates tag lives in `src/lib/affiliate.js`.
- `public` — the pennant logos. `src/fonts` — Instrument Sans (titles) and Inter (body). Review photos, when a review has one, go in `public/images/reviews`.

## Add a guide page

1. Create a file in `content/pages`. The filename is the address: `content/pages/choosing-a-program.mdx` becomes `/choosing-a-program`. Use lowercase letters, numbers, and hyphens. `.md` and `.mdx` both work.
2. Start the file with frontmatter (the `---` block). `title` and `description` are required. `description` is the summary search engines and link previews use.

```md
---
title: "Choosing a program"
description: "Red flags, questions to ask, and what good actually looks like."
dek: "Red flags, questions to ask, and what good actually looks like."
lede: "The intro paragraph under the title. One or two sentences is enough."
---

## A section heading

Ordinary paragraphs, **bold**, and links to [Costs](/costs) are enough for most of a page.

- A plain list looks like this.
```

3. Save, and refresh the browser. If the new address does not show up, stop the dev server and run `npm run dev` again.

`dek` is the line directly under the title. `lede` is the longer intro under that. `metaTitle` is optional; use it when the browser-tab title should be longer than the on-page title (Costs does this).

If the filename matches a link that currently says “still being written” (for example `choosing-a-program`), the real page replaces that note. You do not have to delete anything from `src/lib/site.js` for that to happen.

The homepage header and the chapter list are the `chapters` array in `src/lib/site.js`. A new guide shows up at its address as soon as the file exists. Add it to `chapters` only when it should appear in that list.

### When a page needs the designed blocks

You do not import these. Write the tag in the file.

```md
## Where the money goes

<Cards>

<Card title="Team fees" label="The flyer number">

The paragraph inside the card.

<Ask>The darker line at the bottom of a card.</Ask>

</Card>

</Cards>

## Side by side

<Compare>

| Cost | What it usually covers |
| --- | --- |
| Team fees | Dues and a basic uniform |

<Note>The small line under a table.</Note>

</Compare>

<AddUp>

## How to add it up

<Checklist>

- First question to ask.
- Second question to ask.

</Checklist>

</AddUp>

<Next>

A short lead-in to the links below.

<NextLinks>

<NextLink href="/costs" description="What the flyer leaves out.">Costs</NextLink>

</NextLinks>

</Next>
```

Leave a blank line between a tag and the Markdown inside it. That blank line is what lets the paragraphs and lists stay Markdown.

Start here (`content/pages/start-here.mdx`) and Costs (`content/pages/costs.mdx`) are the working examples. Copy from those.

## Add an article

1. Create `content/articles/your-question.mdx`. The address will be `/articles/your-question`.
2. Frontmatter needs `title`, `description`, and `date` as `YYYY-MM-DD`. `dek` is optional. `coverImage` is an optional path under `public` (for example `/images/articles/photo.webp`) and `coverAlt` describes that picture. The newest article is the card on the homepage. Set `placeholder: true` only for a sample that should wear the Sample label.
3. Write the article under the frontmatter, the same way as a guide. It is listed on `/articles`, newest date first.

```md
---
title: "One question, answered plainly"
description: "The sentence that shows on the articles list."
dek: "The line under the title."
date: "2026-11-10"
coverImage: "/images/articles/photo.webp"
coverAlt: "A short description of the picture."
---

The article starts here.
```

The articles section needs at least one file in order to build. `content/articles/travel-baseball-cost-per-year.mdx` is a finished article.

Internal links start with `/`, for example `/costs`. Do not use the old `.html` names.

## Add a review

Gear reviews are short: an overview and a link to buy. There is no product database. A new review is a new file, the same way a guide is.

1. Copy `content/reviews/_example.mdx.template` to `content/reviews/your-slug.mdx`. The filename is the last part of the address. `content/reviews/sideline-chair.mdx` with `category: for-parents` becomes `/gear/for-parents/sideline-chair`. Use lowercase letters, numbers, and hyphens. The template ends in `.template`, not `.mdx`, so it is never published. Do not rename the template itself.
2. Set `category` to one of: `baseball-softball`, `soccer`, `basketball`, `volleyball`, `for-parents`.
3. Set `asin` to the product’s Amazon ASIN (the 10-character code in the product URL). The buy button is built as `https://www.amazon.com/dp/<ASIN>?tag=<tag>`. The tag is set in `src/lib/affiliate.js`. A host can override it with the `NEXT_PUBLIC_AMAZON_TAG` environment variable. If you already have a full Amazon URL, set `affiliateUrl` instead of `asin`. On an `amazon.com` link, the tag is added when the URL does not already have one.
4. Set `usedIt` to `true` if you have used the item, or `false` if the overview is from the manufacturer’s details. That choice is shown on the review.
5. Write a short overview under the frontmatter. Do not put a price, a star rating, or a score in the file. The page does not display prices.
6. Set `draft` to `false` when the review should go live. While it is `true`, the review is left out of the site and the sitemap.
7. Commit and push. The next build publishes the review. Gear is added to the header and the footer once at least one review is not a draft. Until then, `/gear` and the category pages stay up with an empty state.

A photo is optional. Put a local one in `public/images/reviews` and set `image` to `/images/reviews/your-photo.jpg`, or use an `https://m.media-amazon.com/images/...` URL. When you set `image`, also set `imageAlt`. Remove both lines if there is no photo. The buy button can also be written in the overview as `<AmazonButton asin="B0XXXXXXXX" />` or `<ProductCard />`. The page already renders a product card from the frontmatter, so the overview usually does not need either tag.
