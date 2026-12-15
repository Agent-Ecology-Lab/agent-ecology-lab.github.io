# Website Validation Checklist

## Automated Static & Schema Checks (`python3 verify.py dist`)

- Validates all JSON records in `data/` against strict boolean `publish` / `isExample` contracts and `data/content.schema.json`.
- Verifies all 12 indexable bilingual pages (6 English + 6 Chinese `/zh/`) plus any published `/projects/[slug]/` detail routes and `404.html`.
- Confirms single `<h1>` and `<main>` per page, matching `lang` (`en` / `zh-CN`), unique `canonical` URLs, bidirectional `hreflang` (`en`, `zh-CN`, `x-default`), Open Graph / Twitter metadata (`og-cover.png`), and `ResearchOrganization` JSON-LD.
- Enforces pure `#000` / `#fff` CSS authoring (no gray hex values, no `rgb()`/`hsl()` colors) and checks six-node hexagonal SVG master geometry (6 circles + 6 inward-curved paths) and optical favicons (`16px` / `32px`).
- Confirms zero broken local links, assets, or `#anchor` targets, and zero leaked placeholder strings or example records.

## Browser & Accessibility Checks

- Responsive layout checked at `1440px`, `768px`, `390px`, and `320px` viewports across English and Chinese pages with zero horizontal overflow.
- Header navigation expands at `≥1120px` and collapses into an accessible disclosure `Menu` button (`aria-expanded`, `aria-controls`, `Escape` key closes and restores focus) below `1120px`.
- Primary content is statically pre-rendered in semantic HTML and remains readable and navigable when JavaScript is disabled.
- Interactive Projects search + theme filter and Publications type filter + native `<details>` BibTeX disclosure operate client-side without external requests.
