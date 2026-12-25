# Website Validation Checklist

## Automated Static & Schema Checks (`python3 verify.py dist`)

- Validates all JSON records in `data/` (`site.json`, `featured-research.json`, `research.json`, `people.json`, `projects.json`, `publications.json`, `news.json`) against strict boolean `publish` / `isExample` contracts and `data/content.schema.json`.
- Verifies all 14 main bilingual pages (7 English + 7 Chinese `/zh/`, including `/logo/`) plus all published `/projects/[slug]/` detail routes (`8 × 2 = 16`) and `404.html` / `zh/404.html` (32 HTML pages total).
- Confirms single `<h1>` and `<main>` per page, strict non-skipping `H1`–`H3` heading hierarchy, matching `lang` (`en` / `zh-CN`), `<meta name="theme-color" content="#FAFAF7">`, unique `<title>` (`Agent Ecology Lab | What emerges when AI agents share a world?` on English home) and unique `<meta name="description">`, descriptive `<img alt>` attributes, unique `canonical` URLs, bidirectional `hreflang` (`en`, `zh-CN`, `x-default`) in both HTML `<head>` and `sitemap.xml`, Open Graph / Twitter Card metadata (`og-cover.png`, `og:locale:alternate`, `twitter:image:alt`), and Schema.org `@graph` JSON-LD (`Organization` + `WebSite` on Home, `Person` on People, `ScholarlyArticle` on Publications, `ResearchProject` on Project Detail, and `BreadcrumbList` on inner pages).
- Enforces the Warm Paper & Etched Teal design system (`--paper: #FAFAF7`, `--teal: #00675B`, `--ink: #202826`, `--soft: #174D41`, `--line: #bfd3cd`, `--panel: #eff6f2`), self-hosted `Inter` and `Fraunces` WOFF fonts (`assets/fonts/`), zero external font/CDN requests, and the regular-octahedron SVG brand family (`AEL-Octahedron.svg`, `AEL-Oblique.svg`, `AEL-Wordmark.svg`, `favicon.svg`, `favicon.ico`, `og-cover.png`).
- Verifies homepage 3-scale perspectives (`Micro`, `Meso`, `Macro`), 6 etched-teal robots (`#ecology`), emerging 3D particle sphere (`.globe`), edge particle ribbons (`ael-particles.js`), Frontier Lab News modal dialogs (`s0`–`s5`), Featured Research spotlight (`#research.ael-study`, inline SVG figure, and `<details class="study-note">` experiment & paper disclosure), and `/logo/` 3D studio controls.
- Confirms zero broken local links, assets, or `#anchor` targets, and zero leaked placeholder strings or example records.

## Browser & Accessibility Checks

- Responsive layout checked at `1440px`, `768px`, `390px`, and `320px` viewports across English and Chinese pages with zero horizontal overflow.
- Header navigation collapses cleanly below `970px` into an accessible `.toggle` disclosure button (`aria-expanded`, `aria-controls`, `Escape` key closes and restores focus) while preserving masthead 3D octahedron interaction (`850ms` hover/focus oblique transition, `900ms` return, touch tap play-once, `prefers-reduced-motion: reduce` safe).
- Primary content is statically pre-rendered in semantic HTML and remains readable and navigable when JavaScript is disabled.
- Interactive homepage Micro/Meso/Macro switcher, unified pause button, news `<dialog>` sheets, Featured Research `<details>` experiment disclosure, `/logo/` 3D rotation & SVG exporter, Projects search + theme filter, and Publications BibTeX disclosure operate client-side with zero external network calls.
