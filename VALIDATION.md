# Website Validation Checklist

## Automated Static & Schema Checks (`python3 verify.py dist`)

- Validates all JSON records in `data/` against strict boolean `publish` / `isExample` contracts and `data/content.schema.json`.
- Verifies all 12 indexable bilingual pages (6 English + 6 Chinese `/zh/`) plus any published `/projects/[slug]/` detail routes and `404.html`.
- Confirms single `<h1>` and `<main>` per page, strict non-skipping `H1`–`H3` heading hierarchy, matching `lang` (`en` / `zh-CN`), unique `<title>` (`Agent Ecology Lab | AI Agent Research` on English home) and unique `<meta name="description">`, descriptive `<img alt>` attributes, unique `canonical` URLs, bidirectional `hreflang` (`en`, `zh-CN`, `x-default`) in both HTML `<head>` and `sitemap.xml`, Open Graph / Twitter Card metadata (`og-cover.png`, `og:locale:alternate`, `twitter:image:alt`), and Schema.org `@graph` JSON-LD (`Organization` + `WebSite` on Home, `Person` on People, `ScholarlyArticle` on Publications, `ResearchProject` on Project Detail, and `BreadcrumbList` on inner pages).
- Enforces pure `#000` / `#fff` CSS authoring (no gray hex values, no `rgb()`/`hsl()` colors) and checks six-node hexagonal SVG master geometry (6 circles + 6 inward-curved paths) and optical favicons (`16px` / `32px`).
- Confirms zero broken local links, assets, or `#anchor` targets, and zero leaked placeholder strings or example records.

## Browser & Accessibility Checks

- Responsive layout checked at `1440px`, `768px`, `390px`, and `320px` viewports across English and Chinese pages with zero horizontal overflow.
- Header navigation expands at `≥1120px` and collapses into an accessible disclosure `Menu` button (`aria-expanded`, `aria-controls`, `Escape` key closes and restores focus) below `1120px`.
- Primary content is statically pre-rendered in semantic HTML and remains readable and navigable when JavaScript is disabled.
- Interactive Projects search + theme filter and Publications type filter + native `<details>` BibTeX disclosure operate client-side without external requests.
