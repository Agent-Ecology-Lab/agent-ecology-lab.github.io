# agent-ecology-lab.github.io

Official website of **Agent Ecology Lab (AEL)** — an independent, interdisciplinary research group studying strategic decision-making, agent behavior, and collective intelligence in AI systems.

## Architecture & Design System

- **Pure black-and-white editorial theme (`#000` / `#fff`)** with the approved six-node hexagonal mark (`source/assets/brand/mark.svg`, `mark-black.svg`, `mark-white.svg`) and dedicated optical favicon variants (`favicon.svg`, `favicon-32.png`, `favicon-16.png`, `apple-touch-icon-180.png`).
- **Zero external runtime dependencies**: built with Python 3 standard library (`build.py` + `verify.py`), system font stack, static semantic HTML, `source/assets/design-tokens.css`, `source/assets/styles.css`, and progressive-enhancement `source/assets/app.js`.
- **Bilingual routes**: English root (`/`, `/research/`, `/projects/`, `/people/`, `/publications/`, `/contact/`, `/projects/[slug]/`, `/404.html`) and matching Chinese counterparts under `/zh/`.
- **Single source of truth**: structured JSON files in `data/` (`site.json`, `research.json`, `people.json`, `projects.json`, `publications.json`), validated against `data/content.schema.json`. Only records with `"publish": true` and `"isExample": false` are rendered.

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
| Contact email / site metadata / SEO & GSC | `data/site.json` | Set `email` and `links.email` to a verified address (or keep `null` for GitHub fallback); set `seo.googleSiteVerification` to your Google Search Console HTML verification token (or keep `null` before verification) |
| Research themes | `data/research.json` | `id`, `title`, `shortDescription`, `description`, `questions`, `keywords`, `zh`, `publish: true`, `isExample: false` |
| People / directory | `data/people.json` | `id`, `group` (`"member"`, `"collaborator"`, `"advisor"`, `"alumnus"`), `name`, `role`, `position`, `affiliation`, `zh`, `publish: true`, `isExample: false` |
| Research projects | `data/projects.json` | `id`, `slug`, `title`, `summary`, `themeIds`, `status`, `scope` (`"lab-work"` or `"member-prior-work"`), `resources`, `peopleIds`, `publicationIds`, `publish: true`, `isExample: false` |
| Publications | `data/publications.json` | `id`, `title`, `authors`, `venue`, `year`, `type` (`"preprint"`, `"conference"`, `"workshop"`, `"journal"`), `status`, `scope` (`"lab-work"` or `"member-prior-work"`), `links`, optional `bibtex`, `publish: true`, `isExample: false` |

After editing any file in `data/`:

1. Run `python3 build.py && python3 verify.py dist` locally.
2. Commit on a branch, open a pull request to `main`, and ensure the `Verify website` workflow passes.
3. After merging to `main`, trigger the manual **Publish website** (`pages.yml`) workflow via GitHub Actions (`workflow_dispatch`).

## License

Website scaffold code is released under the [MIT License](LICENSE). Brand marks, research papers, and project contents retain their respective rights and licenses.
