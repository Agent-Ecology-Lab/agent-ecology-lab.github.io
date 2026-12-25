![Agent Ecology Lab](./source/assets/brand/AEL-Wordmark.svg)

# agent-ecology-lab.github.io

Official website of **Agent Ecology Lab (AEL)** — an independent research group studying individual AI agents, their interactions, and the economic systems they form.

## Architecture & Design System

- **Warm Paper & Etched Teal editorial system (`#FAFAF7` / `#00675B` / `#202826`)** with self-hosted `Inter` and `Fraunces` WOFF typography (`source/assets/fonts/`, SIL Open Font License 1.1).
- **Six-dot regular-octahedron brand identity** (`source/assets/brand/AEL-Octahedron.svg`, `AEL-Oblique.svg`, `AEL-Wordmark.svg`, `AEL-Octahedron.png`, `AEL-GitHub.png`, adaptive `favicon.svg` + `favicon.ico`, and `og-cover.png`). The masthead lockup renders a live Canvas 2D projection that rotates smoothly from the front six-dot hexagon (`850 ms`) to the oblique 12-edge octahedron on hover or keyboard focus and returns in `900 ms`, plus an interactive 3D explorer and SVG exporter at `/logo/` (`/zh/logo/`).
- **Three-scale interactive homepage**: switches seamlessly across **Micro** (an individual agent planning under constraints), **Meso** (relationships among agents and their principals: loyalty, negotiation, opponent modeling), and **Macro** (economies formed by agents around an emerging 3D particle sphere), paired with ambient edge particle ribbons (`source/assets/ael-particles.js`), Frontier Lab News modal digests (`data/news.json`), and a modular **Featured Research spotlight column** (`data/featured-research.json` + `source/templates/featured/*.svg`).
- **Zero external runtime dependencies**: built with the Python 3 standard library (`build.py` + `verify.py`), static semantic HTML, `source/assets/design-tokens.css`, `source/assets/styles.css`, and progressive-enhancement `source/assets/app.js`.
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

## Updating Content

| Content Type | File to Edit | Required Fields |
|---|---|---|
| Contact Agent Assistant index | `source/assets/ai/lab-assistant-index.md` | Index-focused Markdown reference read directly by the Gemini-powered Contact Agent Assistant (`worker/src/lab-chat.js`); edits merged to `main` go live within ~5 minutes |
| Contact email / site metadata / SEO & GSC | `data/site.json` | Set `agentAssistant.chatUrl` and `agentAssistant.contactUrl` for the Contact Agent Assistant dialog; optionally set `email` and `links.email`; set `seo.googleSiteVerification` to your Google Search Console HTML verification token |
| Featured Research spotlight (`#research`) | `data/featured-research.json` + `source/templates/featured/*.svg` | Update `issueId`, `topic`, `projectSlug` (or `customUrl`), `publicationId`, `figureTemplate`, and bilingual `en` / `zh` copy & `figureLabels` (`publish: true`, `isExample: false`); optionally move previous issues into `archive` |
| Frontier Lab News | `data/news.json` | `id` (`s0`..), `source`, `icon`, `datetime`, `dateLabel`, `featured`, `url`, `studyTitle`, `title`, `excerpt`, `paragraphs`, `labQuestion`, `relatedProjectSlug`, `relatedProjectLabel`, `zh`, `publish: true`, `isExample: false` |
| Research themes (Micro / Meso / Macro) | `data/research.json` | `id`, `levelEyebrow`, `title`, `shortDescription`, `description`, `questions`, `keywords`, `zh`, `publish: true`, `isExample: false` |
| People / directory | `data/people.json` | `id`, `group` (`"member"`, `"collaborator"`, `"advisor"`, `"alumnus"`), `name`, `role`, `position`, `affiliation`, `zh`, `publish: true`, `isExample: false` |
| Research projects | `data/projects.json` | `id`, `slug`, `title`, `summary`, `themeIds`, `status`, `scope` (`"lab-work"` or `"member-prior-work"`), `resources`, `peopleIds`, `publicationIds`, `publish: true`, `isExample: false` |
| Publications | `data/publications.json` | `id`, `title`, `authors`, `venue`, `year`, `type` (`"preprint"`, `"conference"`, `"workshop"`, `"journal"`), `status`, `scope` (`"lab-work"` or `"member-prior-work"`), `links`, optional `bibtex`, `publish: true`, `isExample: false` |

After editing any file in `data/`:

1. Run `python3 build.py && python3 verify.py dist` locally.
2. Commit on a branch, open a pull request to `main`, and ensure the `Verify website` workflow passes.
3. After merging to `main`, trigger the manual **Publish website** (`pages.yml`) workflow via GitHub Actions (`workflow_dispatch`).

## License

Website scaffold code is released under the [MIT License](LICENSE). Self-hosted `Inter` and `Fraunces` fonts are distributed under the [SIL Open Font License 1.1](source/assets/fonts/OFL.txt). Brand marks, research papers, and project contents retain their respective rights and licenses.
