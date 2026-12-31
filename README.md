![Agent Ecology Lab](./source/assets/brand/AEL-Wordmark.svg)

# agent-ecology-lab.github.io

Official website of **Agent Ecology Lab (AEL)** — an independent research group studying individual AI agents, their interactions, and the economic systems they form.

## Architecture & Design System

- **Warm Paper & Etched Teal editorial system (`#FAFAF7` / `#00675B` / `#202826`)** with self-hosted `Inter` and `Fraunces` WOFF typography (`source/assets/fonts/`, SIL Open Font License 1.1).
- **Six-dot regular-octahedron brand identity** (`source/assets/brand/AEL-Octahedron.svg`, `AEL-Oblique.svg`, `AEL-Wordmark.svg`, `AEL-Octahedron.png`, `AEL-GitHub.png`, adaptive `favicon.svg` + 48px-multiple `favicon-{16,32,48,96,192}.png` + multi-size `favicon.ico` at `/favicon.ico`, and `og-cover.png`). The masthead lockup renders a live Canvas 2D projection that rotates smoothly from the front six-dot hexagon (`850 ms`) to the oblique 12-edge octahedron on hover or keyboard focus and returns in `900 ms`, plus an interactive 3D explorer and SVG exporter at `/logo/` (`/zh/logo/`).
- **Three-scale interactive homepage**: switches seamlessly across **Micro** (an individual agent planning under constraints), **Meso** (relationships among agents and their principals: loyalty, negotiation, opponent modeling), and **Macro** (economies formed by agents around an emerging 3D particle sphere), paired with ambient edge particle ribbons (`source/assets/ael-particles.js`), Frontier Lab News modal digests (`data/news.json`), and a modular **Featured Research spotlight column** (`data/featured-research.json` + `source/templates/featured/*.svg`).
- **Offline site build** uses the Python 3 standard library (`build.py` + `verify.py`), static semantic HTML, `source/assets/design-tokens.css`, `source/assets/styles.css`, and progressive-enhancement `source/assets/app.js`.
- **Bilingual routes**: English root (`/`, `/research/`, `/projects/`, `/people/`, `/publications/`, `/contact/`, `/logo/`, `/projects/[slug]/`, `/404.html`) and matching Chinese counterparts under `/zh/`.
- **Single source of truth**: structured JSON files in `data/` (`site.json`, `featured-research.json`, `research.json`, `people.json`, `projects.json`, `publications.json`, `news.json`). Only records with `"publish": true` and `"isExample": false` are rendered.

## Local Build, Verification & Preview

Requires Python 3.10+:

```bash
python3 build.py
python3 verify.py dist
python3 -m http.server 8765 --bind 127.0.0.1 --directory dist
```

Then open `http://127.0.0.1:8765/` (English) or `http://127.0.0.1:8765/zh/` (Chinese).

To preview without recording local visits, pass `--google-analytics-id ""` to both `build.py` and `verify.py dist`. Building and verifying alone do not send analytics events.

## Agent Workshop · 智能体工坊

The site serves [Agent Workshop](https://agent-ecology-lab.github.io/workshop/) directly from GitHub Pages. The header and footer use `/workshop/?lang=en` or `/workshop/?lang=zh`. Previous `/playground/` links stay on the site, preserve only the supported language and offer both languages when JavaScript is disabled.

The website build copies the public browser bundle from `source/workshop/` to `dist/workshop/` without downloading dependencies. To update the interface, replace the complete bundle, including the third-party notices and font licenses. Keep game servers, databases, credentials and source maps outside this directory. The build checks file types and required routes. Review new browser code and assets before publishing.

The main site and Workshop share the GA4 stream configured in `data/site.json`. The build adds the tag to each Workshop HTML page and leaves the upstream bundle unchanged. Workshop sets the page and referrer URLs without query strings or fragments to keep match IDs and invitations out of these fields. The legacy `/playground/` redirect has no tag. Only the destination page records the visit.

For previews mounted below the domain root, pass `--base-path /lab` to `build.py` and serve the output under `/lab/`. The builder adjusts the workshop base path in HTML. Live sessions, rankings and feedback use a separate HTTPS API, so local static verification does not establish server availability.

## Updating Content

| Content Type | File to Edit | Required Fields |
|---|---|---|
| Contact Agent Assistant index | `source/assets/ai/lab-assistant-index.md` | Index-focused Markdown reference read directly by the Gemini-powered Contact Agent Assistant (`worker/src/lab-chat.js`); edits merged to `main` go live within ~5 minutes |
| Contact email / site metadata / SEO, GSC & GA4 | `data/site.json` | Set `agentAssistant.chatUrl` and `agentAssistant.contactUrl` for the Contact Agent Assistant dialog; optionally set `email` and `links.email`; set `seo.googleSiteVerification` to your Google Search Console HTML verification token; set `seo.googleAnalyticsId` to your GA4 Measurement ID (`G-XXXXXXXXXX`, or `null` to disable) |
| Featured Research spotlight (`#research`) | `data/featured-research.json` + `source/templates/featured/*.svg` | Update `issueId`, `topic`, `projectSlug` (or `customUrl`), `publicationId`, `figureTemplate`, and bilingual `en` / `zh` copy & `figureLabels` (`publish: true`, `isExample: false`); optionally move previous issues into `archive` |
| Frontier Lab News | `data/news.json` | `id` (`s0`..), `source`, `icon`, `datetime`, `dateLabel`, `featured`, `url`, `studyTitle`, `title`, `excerpt`, `paragraphs`, `labQuestion`, `relatedProjectSlug`, `relatedProjectLabel`, `zh`, `publish: true`, `isExample: false` |
| Research themes (Micro / Meso / Macro) | `data/research.json` | `id`, `levelEyebrow`, `title`, `shortDescription`, `description`, `questions`, `keywords`, `zh`, `publish: true`, `isExample: false` |
| People / directory | `data/people.json` | `id`, `name`, `group`, `researchAreas`, `responsibilities`, `publish: true`, `isExample: false`. See the directory guide below. |
| Research projects | `data/projects.json` | `id`, `slug`, `title`, `summary`, `themeIds`, `status`, `scope` (`"lab-work"` or `"member-prior-work"`), `resources`, `peopleIds`, `publicationIds`, `publish: true`, `isExample: false` |
| Publications | `data/publications.json` | `id`, `title`, `authors`, `venue`, `year`, `type` (`"preprint"`, `"conference"`, `"workshop"`, `"journal"`), `status`, `scope` (`"lab-work"` or `"member-prior-work"`), `links`, optional `bibtex`, `publish: true`, `isExample: false` |

### People directory

Keep one stable `id` per person so links from projects and publications survive changes in membership. Use only public information the person has agreed to share. The repository itself is public, so keep internal assignments, availability and feedback arrangements elsewhere.

| Dimension | Where to edit | How it appears |
|---|---|---|
| Relationship | `people.json` → `group` | One of `member`, `advisor`, `collaborator`, `alumnus`. Empty sections disappear. Set `isFounder: true` for the founder badge within Members. Set `advisorConfirmed: true` only after both parties agree to a continuing advisory role and its public title. |
| Research area | `people.json` → `researchAreas` | Any combination of `micro`, `meso`, `macro`. Each person appears once in All areas and in every matching filter. Edit these independently of a project's broader `themeIds`. |
| Responsibility | `people.json` → `responsibilities` | Any combination of `lab-lead`, `researcher`, `coordinator`. Use an empty list when no public responsibility is specified. |
| Project contributions | `projects.json` → `peopleIds` | For a particular project, optionally list participants in `projectLeadIds` or `researchGuidanceIds`. These credits appear only on that project's detail page. |

Use `researchInterests` for a short list of topics, `position` for academic background, and `zh` for translations. Project and publication links come from project participants and publication authors. Keep the Contact Agent Assistant index in sync.

When a member leaves, change the same record to `alumnus`, clear inactive responsibilities and optionally include `activeYears` and an approved `nextPosition`. If they return as a collaborator, change the group to `collaborator` and retain `activeYears` for the Former Member line. A former external collaborator is only eligible for Alumni if they were also a member.

### Checking changes

After editing any file in `data/`, follow the release process below.

1. Run `python3 build.py && python3 verify.py dist` locally.
2. Commit on a branch, open a pull request to `main`, and ensure the `Verify website` workflow passes.
3. After merging to `main`, trigger the manual **Publish website** (`pages.yml`) workflow via GitHub Actions (`workflow_dispatch`).

## License

Website scaffold code is released under the [MIT License](LICENSE). Self-hosted `Inter` and `Fraunces` fonts are distributed under the [SIL Open Font License 1.1](source/assets/fonts/OFL.txt). Brand marks, research papers, and project contents retain their respective rights and licenses.

The workshop bundle includes [third-party notices](source/workshop/THIRD-PARTY-NOTICES.txt) and font licenses for [Inter](source/workshop/fonts/inter-OFL.txt) and [Fraunces](source/workshop/fonts/fraunces-OFL.txt).
