#!/usr/bin/env python3
"""Build the Agent Ecology Lab static website using only the Python 3 standard library.

Reads structured JSON data from data/*.json, validates public publishing and example-isolation
contracts, pre-renders semantic bilingual HTML (English root + /zh/ Chinese counterpart) using
the approved six-node pure-black-and-white design system, and emits dist/ ready for GitHub Pages.
"""

from __future__ import annotations

import argparse
import html
import json
from pathlib import Path
import re
import shutil
from string import Template
from urllib.parse import quote, urlparse

ROOT = Path(__file__).resolve().parent
DATA_DIR = ROOT / "data"
SOURCE_DIR = ROOT / "source"
MAIN_PAGES = ("home", "research", "projects", "people", "publications", "contact")
LANGUAGES = ("en", "zh")
MARKER = ".ael-generated"
PUBLIC_SCOPES = {"lab-work", "member-prior-work"}
PUB_TYPES = {"preprint", "conference", "workshop", "journal"}


def esc(value: object) -> str:
    return html.escape(str(value), quote=True)


def load_json(path: Path) -> object:
    return json.loads(path.read_text(encoding="utf-8"))


def normalize_base(value: str) -> str:
    if not value or value == "/":
        return ""
    value = "/" + value.strip("/")
    if not re.fullmatch(r"(?:/[A-Za-z0-9_-]+)+", value):
        raise ValueError("basePath must contain only ordinary URL path segments")
    return value


def require_web_url(value: object, field: str) -> None:
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{field}: expected a non-empty http(s) URL string")
    parts = urlparse(value)
    if parts.scheme not in {"https", "http"} or not parts.netloc or parts.username or parts.password:
        raise ValueError(f"{field}: expected an absolute http(s) URL")


def require_bool(record: dict, key: str, context: str) -> bool:
    val = record.get(key)
    if not isinstance(val, bool):
        raise ValueError(f"{context}.{key}: must be a strict JSON boolean")
    return val


def validate_data(
    site: dict,
    research: list[dict],
    people: list[dict],
    projects: list[dict],
    publications: list[dict],
) -> None:
    if site.get("name") != "Agent Ecology Lab":
        raise ValueError("site.name must be 'Agent Ecology Lab'")
    if site.get("defaultShowExamples") is not False:
        raise ValueError("site.defaultShowExamples must be false in production")
    require_web_url(site.get("siteOrigin"), "site.siteOrigin")
    parsed_origin = urlparse(site["siteOrigin"])
    if parsed_origin.path not in {"", "/"} or parsed_origin.query or parsed_origin.fragment:
        raise ValueError("site.siteOrigin must be origin only; use basePath for prefix")
    require_web_url(site.get("githubUrl"), "site.githubUrl")
    if site.get("links", {}).get("github") != site.get("githubUrl"):
        raise ValueError("site.links.github must match site.githubUrl")
    if site.get("email") is not None:
        email = site["email"]
        if not isinstance(email, str) or not re.fullmatch(r"[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+", email):
            raise ValueError("site.email must be null or a valid email address")
    if site.get("links", {}).get("email") != site.get("email"):
        raise ValueError("site.links.email must match site.email")

    if site.get("socialImage"):
        img = (SOURCE_DIR / site["socialImage"]).resolve()
        if not img.is_relative_to((SOURCE_DIR / "assets").resolve()) or not img.is_file():
            raise ValueError(f"site.socialImage does not exist under source/assets: {site['socialImage']}")
        if img.suffix.lower() not in {".png", ".jpg", ".jpeg", ".webp"}:
            raise ValueError("site.socialImage must be PNG, JPEG, or WebP")

    if not isinstance(research, list) or len(research) < 1:
        raise ValueError("research.json must be a non-empty array")
    theme_ids: set[str] = set()
    for idx, theme in enumerate(research):
        ctx = f"research[{idx}]"
        pub = require_bool(theme, "publish", ctx)
        ex = require_bool(theme, "isExample", ctx)
        if ex:
            raise ValueError(f"{ctx}: example records must not be placed in production research.json")
        tid = theme.get("id", "")
        if not isinstance(tid, str) or not re.fullmatch(r"[a-z][a-z0-9-]+", tid):
            raise ValueError(f"{ctx}.id: invalid slug")
        if tid in theme_ids:
            raise ValueError(f"{ctx}.id: duplicate theme id {tid}")
        theme_ids.add(tid)
        if pub:
            for field in ("title", "shortDescription", "description"):
                if not isinstance(theme.get(field), str) or not theme[field].strip():
                    raise ValueError(f"{ctx}.{field}: required non-empty string")

    person_ids: set[str] = set()
    for idx, person in enumerate(people):
        ctx = f"people[{idx}]"
        pub = require_bool(person, "publish", ctx)
        ex = require_bool(person, "isExample", ctx)
        if ex:
            raise ValueError(f"{ctx}: example records must not be placed in production people.json")
        pid = person.get("id", "")
        if not isinstance(pid, str) or not re.fullmatch(r"[a-z][a-z0-9-]+", pid):
            raise ValueError(f"{ctx}.id: invalid slug")
        if pid in person_ids:
            raise ValueError(f"{ctx}.id: duplicate person id {pid}")
        person_ids.add(pid)
        if pub:
            for field in ("name", "role", "position"):
                if not isinstance(person.get(field), str) or not person[field].strip():
                    raise ValueError(f"{ctx}.{field}: required non-empty string")
            if not isinstance(person.get("bio", ""), str):
                raise ValueError(f"{ctx}.bio: must be a string")
            for lk, lv in (person.get("links") or {}).items():
                if lv is not None:
                    require_web_url(lv, f"{ctx}.links.{lk}")

    pub_ids: set[str] = set()
    for idx, item in enumerate(publications):
        ctx = f"publications[{idx}]"
        pub = require_bool(item, "publish", ctx)
        ex = require_bool(item, "isExample", ctx)
        if ex:
            raise ValueError(f"{ctx}: example publications are forbidden in production data/publications.json")
        pid = item.get("id", "")
        if not isinstance(pid, str) or not pid.strip() or pid in pub_ids:
            raise ValueError(f"{ctx}.id: must be unique non-empty string")
        pub_ids.add(pid)
        if pub:
            if item.get("scope") not in PUBLIC_SCOPES:
                raise ValueError(f"{ctx}.scope: published items must be lab-work or member-prior-work")
            if item.get("type") not in PUB_TYPES:
                raise ValueError(f"{ctx}.type: must be one of {sorted(PUB_TYPES)}")
            for field in ("title", "status"):
                if not isinstance(item.get(field), str) or not item[field].strip():
                    raise ValueError(f"{ctx}.{field}: required non-empty string")
            authors = item.get("authors")
            if not isinstance(authors, list) or not authors:
                raise ValueError(f"{ctx}.authors: non-empty author list required")
            for lk, lv in (item.get("links") or {}).items():
                if lv is not None:
                    require_web_url(lv, f"{ctx}.links.{lk}")

    project_slugs: set[str] = set()
    for idx, proj in enumerate(projects):
        ctx = f"projects[{idx}]"
        pub = require_bool(proj, "publish", ctx)
        ex = require_bool(proj, "isExample", ctx)
        if ex:
            raise ValueError(f"{ctx}: example projects are forbidden in production data/projects.json")
        slug = proj.get("slug", "")
        if not isinstance(slug, str) or not re.fullmatch(r"[a-z0-9][a-z0-9-]*", slug):
            raise ValueError(f"{ctx}.slug: invalid URL slug")
        if slug in project_slugs:
            raise ValueError(f"{ctx}.slug: duplicate project slug {slug}")
        project_slugs.add(slug)
        if pub:
            if proj.get("scope") not in PUBLIC_SCOPES:
                raise ValueError(f"{ctx}.scope: published projects must be lab-work or member-prior-work")
            for field in ("title", "summary", "status"):
                if not isinstance(proj.get(field), str) or not proj[field].strip():
                    raise ValueError(f"{ctx}.{field}: required non-empty string")
            for tid in proj.get("themeIds") or []:
                if tid not in theme_ids:
                    raise ValueError(f"{ctx}.themeIds: unknown theme id {tid}")
            for res_idx, res in enumerate(proj.get("resources") or []):
                require_web_url(res.get("url"), f"{ctx}.resources[{res_idx}].url")

    # Optional jsonschema check when jsonschema package is installed in the environment
    schema_path = DATA_DIR / "content.schema.json"
    if schema_path.is_file():
        try:
            import jsonschema  # type: ignore
            combined = {
                "site": site,
                "research": research,
                "people": people,
                "projects": projects,
                "publications": publications,
                "exampleProjects": [],
                "examplePublications": [],
            }
            schema = load_json(schema_path)
            jsonschema.validate(instance=combined, schema=schema)
        except ImportError:
            pass


def pretty_label(value: str, lang: str = "en") -> str:
    low = value.lower()
    special_en = {
        "paper": "Paper",
        "pdf": "PDF",
        "code": "Code",
        "doi": "DOI",
        "orcid": "ORCID",
        "github": "GitHub",
        "openreview": "OpenReview",
        "scholar": "Google Scholar",
        "website": "Website",
    }
    special_zh = {
        "paper": "论文页",
        "pdf": "PDF",
        "code": "代码",
        "doi": "DOI",
        "orcid": "ORCID",
        "github": "GitHub",
        "openreview": "OpenReview",
        "scholar": "Google Scholar",
        "website": "个人主页",
    }
    table = special_zh if lang == "zh" else special_en
    if low in table:
        return table[low]
    cleaned = value.replace("-", " ").replace("_", " ").strip()
    return cleaned[:1].upper() + cleaned[1:] if cleaned else ""


class SiteBuilder:
    def __init__(
        self,
        site: dict,
        research: list[dict],
        people: list[dict],
        projects: list[dict],
        publications: list[dict],
    ) -> None:
        self.site = site
        self.base = normalize_base(site.get("basePath", ""))
        self.origin = site["siteOrigin"].rstrip("/")
        self.template = Template((SOURCE_DIR / "templates/base.html").read_text(encoding="utf-8"))
        self.hero_network_template = Template(
            (SOURCE_DIR / "templates/agent-network.fragment.html").read_text(encoding="utf-8")
        )
        self.research = sorted(
            [r for r in research if r.get("publish") is True and r.get("isExample") is False],
            key=lambda item: item.get("order", 0),
        )
        self.people = [p for p in people if p.get("publish") is True and p.get("isExample") is False]
        self.projects = [p for p in projects if p.get("publish") is True and p.get("isExample") is False]
        self.publications = sorted(
            [p for p in publications if p.get("publish") is True and p.get("isExample") is False],
            key=lambda item: (-(item.get("year") or 0), item.get("title", "")),
        )
        self.theme_by_id = {t["id"]: t for t in self.research}
        self.person_by_id = {p["id"]: p for p in self.people}
        self.pub_by_id = {p["id"]: p for p in self.publications}

    def copy(self, lang: str) -> dict:
        return self.site["i18n"][lang]

    def page_path(self, lang: str, slug: str = "home") -> str:
        prefix = "zh/" if lang == "zh" else ""
        tail = "" if slug == "home" else slug.strip("/") + "/"
        return f"{self.base}/{prefix}{tail}"

    def project_path(self, lang: str, project_slug: str) -> str:
        return self.page_path(lang, f"projects/{project_slug}")

    def absolute(self, path: str) -> str:
        return self.origin + path

    def loc(self, item: dict, field: str, lang: str) -> object:
        if lang == "zh" and isinstance(item.get("zh"), dict) and field in item["zh"] and item["zh"][field] is not None:
            return item["zh"][field]
        return item.get(field)

    def theme_title(self, theme_id: str, lang: str) -> str:
        theme = self.theme_by_id.get(theme_id)
        if not theme:
            return pretty_label(theme_id)
        return str(self.loc(theme, "title", lang))

    def text_link(self, href: str, label: str, lang: str, css: str = "text-link") -> str:
        external = bool(re.match(r"^https?://", href, re.IGNORECASE))
        arrow = "↗" if external else "→"
        attrs = f'class="{esc(css)}" href="{esc(href)}"'
        if external:
            opens = self.copy(lang)["opensNewTab"]
            attrs += f' target="_blank" rel="noopener noreferrer" aria-label="{esc(label)} ({esc(opens)})"'
        return f'<a {attrs}><span>{esc(label)}</span><span class="arrow" aria-hidden="true">{arrow}</span></a>'

    def button_link(self, href: str, label: str, lang: str, secondary: bool = False, aria_label: str | None = None) -> str:
        external = bool(re.match(r"^https?://", href, re.IGNORECASE))
        arrow = "↗" if external else "→"
        cls = "button button-secondary" if secondary else "button"
        attrs = f'class="{cls}" href="{esc(href)}"'
        if external:
            opens = self.copy(lang)["opensNewTab"]
            al = aria_label or f"{label} ({opens})"
            attrs += f' target="_blank" rel="noopener noreferrer" aria-label="{esc(al)}"'
        elif aria_label:
            attrs += f' aria-label="{esc(aria_label)}"'
        return f'<a {attrs}><span>{esc(label)}</span><span aria-hidden="true">{arrow}</span></a>'

    def render_tag_list(self, values: list[str]) -> str:
        if not values:
            return ""
        items = "".join(f"<li>{esc(v)}</li>" for v in values)
        return f'<ul class="tag-list">{items}</ul>'

    def render_empty_state(
        self,
        title: str,
        body: str,
        cta_label: str | None = None,
        cta_href: str | None = None,
        lang: str = "en",
        elem_id: str | None = None,
        hidden: bool = False,
    ) -> str:
        id_attr = f' id="{esc(elem_id)}"' if elem_id else ""
        hid_attr = " hidden" if hidden else ""
        cta_html = self.text_link(cta_href, cta_label, lang) if (cta_label and cta_href) else ""
        return (
            f'<section class="empty-state"{id_attr}{hid_attr}>'
            f"<h2>{esc(title)}</h2>"
            f"<p>{esc(body)}</p>"
            f"{cta_html}"
            f"</section>"
        )

    def render_project_row(self, proj: dict, lang: str, heading_tag: str = "h2") -> str:
        c = self.copy(lang)["projects"]
        title = str(self.loc(proj, "title", lang))
        summary = str(self.loc(proj, "summary", lang))
        status = pretty_label(str(self.loc(proj, "status", lang) or proj["status"]))
        tids = proj.get("themeIds") or []
        theme_labels = [self.theme_title(tid, lang) for tid in tids]
        href = self.project_path(lang, proj["slug"])
        search_blob = " ".join(
            [
                title,
                summary,
                str(self.loc(proj, "overview", lang) or ""),
                " ".join(theme_labels),
                " ".join(self.loc(proj, "researchQuestions", lang) or []),
            ]
        )
        res_links = []
        for res in proj.get("resources") or []:
            if res.get("url"):
                rlabel = (res.get("labelZh") if lang == "zh" and res.get("labelZh") else res.get("label")) or pretty_label(res.get("type", "Resource"), lang)
                res_links.append(self.text_link(res["url"], rlabel, lang))
        res_html = f'<div class="project-resources">{"".join(res_links)}</div>' if res_links else ""
        return (
            f'<article class="project-card" data-record-id="{esc(proj["id"])}" '
            f'data-themes="{esc(",".join(tids))}" data-search="{esc(search_blob)}">'
            f'<div class="project-meta"><span class="badge">{esc(status)}</span>{self.render_tag_list(theme_labels)}</div>'
            f'<div class="project-summary"><{heading_tag}><a href="{esc(href)}">{esc(title)}</a></{heading_tag}>'
            f'<p class="summary">{esc(summary)}</p>{res_html}</div>'
            f'<div class="project-action">{self.text_link(href, c["viewProject"], lang)}</div>'
            f"</article>"
        )

    def render_publication_row(self, item: dict, lang: str, heading_tag: str = "h3") -> str:
        c = self.copy(lang)["publications"]
        title = str(self.loc(item, "title", lang))
        year = str(item.get("year") or "—")
        status = pretty_label(str(self.loc(item, "status", lang) or item["status"]))
        scope_badge = c["priorWorkBadge"] if item.get("scope") == "member-prior-work" else c["labWorkBadge"]
        authors = ", ".join(a["name"] if isinstance(a, dict) else str(a) for a in (item.get("authors") or []))
        venue = self.loc(item, "venue", lang)
        scope_note = self.loc(item, "scopeNote", lang)
        summary = self.loc(item, "summary", lang)
        links_obj = item.get("links") or {}
        primary_url = links_obj.get("paper") or links_obj.get("doi") or links_obj.get("pdf")
        title_html = (
            f'<a href="{esc(primary_url)}" target="_blank" rel="noopener noreferrer">{esc(title)}</a>'
            if primary_url
            else esc(title)
        )
        link_items = []
        for key in ("paper", "pdf", "openreview", "code", "doi"):
            url = links_obj.get(key)
            if url:
                link_items.append(self.text_link(url, pretty_label(key, lang), lang))
        links_html = f'<div class="publication-links">{"".join(link_items)}</div>' if link_items else ""
        bibtex_html = ""
        if item.get("bibtex"):
            bibtex_html = (
                f'<details class="citation">'
                f'<summary>{esc(c["bibtexLabel"])}</summary>'
                f'<pre><code>{esc(item["bibtex"])}</code></pre>'
                f"</details>"
            )
        return (
            f'<article class="publication" data-type="{esc(item.get("type", ""))}">'
            f'<div class="publication-side"><span class="publication-year">{esc(year)}</span></div>'
            f'<div class="publication-content">'
            f'<div class="publication-badges"><span class="badge">{esc(status)}</span><span class="badge">{esc(scope_badge)}</span></div>'
            f"<{heading_tag}>{title_html}</{heading_tag}>"
            + (f'<p class="publication-authors">{esc(authors)}</p>' if authors else "")
            + (f'<p class="publication-venue">{esc(venue)}</p>' if venue else "")
            + (f'<p class="publication-scope">{esc(scope_note)}</p>' if scope_note else "")
            + (f'<p class="publication-summary">{esc(summary)}</p>' if summary else "")
            + links_html
            + bibtex_html
            + "</div></article>"
        )

    def render_home(self, lang: str) -> str:
        h = self.copy(lang)["home"]
        headline = "".join(f"<span>{esc(line)}</span>" for line in h["headlineLines"])
        hero_actions = [self.text_link(self.page_path(lang, "research"), h["primaryCta"], lang)]
        if self.projects:
            hero_actions.append(self.text_link(self.page_path(lang, "projects"), h["projectsCta"], lang))
        hero_actions.append(self.text_link(self.site["githubUrl"], h["githubCta"], lang))

        theme_cards = []
        for idx, theme in enumerate(self.research, 1):
            num = f"{idx:02d}"
            title = str(self.loc(theme, "title", lang))
            short_desc = str(self.loc(theme, "shortDescription", lang))
            href = f'{self.page_path(lang, "research")}#{theme["id"]}'
            theme_cards.append(
                f'<article class="theme-card">'
                f'<span class="theme-number">{esc(num)}</span>'
                f'<h3><a href="{esc(href)}">{esc(title)}</a></h3>'
                f"<p>{esc(short_desc)}</p>"
                f"</article>"
            )

        selected_projects_html = ""
        if self.projects:
            rows = "".join(self.render_project_row(p, lang, heading_tag="h3") for p in self.projects[:3])
            selected_projects_html = (
                f'<section class="section" aria-labelledby="selected-projects-heading">'
                f'<div class="section-header-row">'
                f'<h2 class="section-heading" id="selected-projects-heading">{esc(h["selectedProjectsHeading"])}</h2>'
                f'{self.text_link(self.page_path(lang, "projects"), h["allProjectsCta"], lang)}'
                f"</div>"
                f'<div class="project-grid">{rows}</div>'
                f"</section>"
            )

        recent_pubs_html = ""
        if self.publications:
            rows = "".join(self.render_publication_row(p, lang, heading_tag="h3") for p in self.publications[:3])
            recent_pubs_html = (
                f'<section class="section" aria-labelledby="recent-publications-heading">'
                f'<div class="section-header-row">'
                f'<h2 class="section-heading" id="recent-publications-heading">{esc(h["recentPublicationsHeading"])}</h2>'
                f'{self.text_link(self.page_path(lang, "publications"), h["allPublicationsCta"], lang)}'
                f"</div>"
                f'<div class="publication-list">{rows}</div>'
                f"</section>"
            )

        hero_network_html = self.hero_network_template.substitute(
            svg_title=esc(h["networkSvgTitle"]),
            svg_desc=esc(h["networkSvgDesc"]),
            label_pause=esc(h["networkPauseLabel"]),
            label_play=esc(h["networkPlayLabel"]),
            label_reduced=esc(h["networkReducedLabel"]),
        )

        return (
            f'    <section class="hero" aria-labelledby="home-heading">\n'
            f'      <div class="hero-grid">\n'
            f"        <div>\n"
            f'          <p class="eyebrow">{esc(h["eyebrow"])}</p>\n'
            f'          <h1 id="home-heading">{headline}</h1>\n'
            f'          <p class="lead">{esc(h["lead"])}</p>\n'
            f'          <div class="link-row">{"".join(hero_actions)}</div>\n'
            f"        </div>\n"
            f'        <figure class="hero-mark" aria-label="{esc(h["markFigureLabel"])}">\n'
            f"{hero_network_html}\n"
            f"        </figure>\n"
            f"      </div>\n"
            f"    </section>\n"
            f'    <section class="section" aria-labelledby="directions-heading">\n'
            f'      <h2 class="section-heading" id="directions-heading">{esc(h["directionsHeading"])}</h2>\n'
            f'      <div class="theme-grid" id="home-research">{"".join(theme_cards)}</div>\n'
            f"    </section>\n"
            f"{selected_projects_html}"
            f"{recent_pubs_html}"
            f'    <section class="question-section" aria-labelledby="question-heading">\n'
            f'      <p class="eyebrow">{esc(h["questionEyebrow"])}</p>\n'
            f'      <h2 id="question-heading">{esc(h["questionHeading"])}</h2>\n'
            f'      <p class="lead">{esc(h["questionLead"])}</p>\n'
            f'      {self.text_link(self.page_path(lang, "research"), h["questionCta"], lang)}\n'
            f"    </section>\n"
            f'    <section class="collaboration-strip" aria-labelledby="collaboration-heading">\n'
            f'      <h2 id="collaboration-heading">{esc(h["collabHeading"])}</h2>\n'
            f'      {self.text_link(self.page_path(lang, "contact"), h["collabCta"], lang)}\n'
            f"    </section>"
        )

    def render_research(self, lang: str) -> str:
        r = self.copy(lang)["research"]
        jumps = "".join(
            f'<li><a href="#{esc(t["id"])}">{esc(self.loc(t, "jumpLabel", lang) or t["title"])}</a></li>'
            for t in self.research
        )
        levels = "".join(
            f'<div class="level-card"><p class="eyebrow">{esc(lv["eyebrow"])}</p><p>{esc(lv["body"])}</p></div>'
            for lv in r["levels"]
        )
        sections = []
        for idx, theme in enumerate(self.research, 1):
            num = f"{idx:02d}"
            tid = theme["id"]
            heading_id = f"{tid}-heading"
            title = str(self.loc(theme, "title", lang))
            desc = str(self.loc(theme, "description", lang))
            questions = self.loc(theme, "questions", lang) or []
            keywords = self.loc(theme, "keywords", lang) or []
            q_html = ""
            if questions:
                lis = "".join(f"<li>{esc(q)}</li>" for q in questions)
                q_html = f'<p class="mini-heading">{esc(r["questionsLabel"])}</p><ul class="research-questions">{lis}</ul>'
            kw_html = ""
            if keywords:
                kw_html = f'<p class="mini-heading">{esc(r["focusLabel"])}</p><p class="research-focus">{esc(" · ".join(keywords))}</p>'
            linked_projects = [p for p in self.projects if tid in (p.get("themeIds") or [])]
            rel_html = ""
            if linked_projects:
                rel_href = f'{self.page_path(lang, "projects")}?theme={quote(tid)}'
                rel_html = f'<div class="research-related">{self.text_link(rel_href, r["relatedProjectsLabel"], lang)}</div>'
            sections.append(
                f'<section class="research-item" id="{esc(tid)}" aria-labelledby="{esc(heading_id)}">'
                f'<div class="research-number" aria-hidden="true">{esc(num)}</div>'
                f'<div class="research-body">'
                f'<h2 id="{esc(heading_id)}">{esc(title)}</h2>'
                f'<p class="lead">{esc(desc)}</p>'
                f"{q_html}{kw_html}{rel_html}"
                f"</div></section>"
            )

        return (
            f'    <section class="page-heading">\n'
            f'      <h1>{esc(r["title"])}</h1>\n'
            f'      <p class="lead">{esc(r["lead"])}</p>\n'
            f'      <ul class="section-jumps" aria-label="{esc(r["jumpsAria"])}">{jumps}</ul>\n'
            f"    </section>\n"
            f'    <section class="levels-section" aria-label="{esc(r["levelsHeading"])}">\n'
            f'      <div class="levels-grid">{levels}</div>\n'
            f"    </section>\n"
            f'    <div id="research-sections">{"".join(sections)}</div>\n'
            f'    <p class="end-note">{esc(r["endNote"])}</p>\n'
            f'    <section class="collaboration-strip" aria-labelledby="research-collab-heading">\n'
            f'      <h2 id="research-collab-heading">{esc(r["collabHeading"])}</h2>\n'
            f'      {self.text_link(self.page_path(lang, "contact"), r["collabCta"], lang)}\n'
            f"    </section>"
        )

    def render_projects(self, lang: str) -> str:
        p = self.copy(lang)["projects"]
        filter_btns = [
            f'<button class="filter-button" type="button" data-theme="" aria-pressed="true">{esc(p["allThemes"])}</button>'
        ]
        for theme in self.research:
            filter_btns.append(
                f'<button class="filter-button" type="button" data-theme="{esc(theme["id"])}" aria-pressed="false">'
                f'{esc(self.loc(theme, "title", lang))}</button>'
            )
        rows = "".join(self.render_project_row(proj, lang, heading_tag="h2") for proj in self.projects)
        empty_default = self.render_empty_state(
            p["emptyTitle"],
            p["emptyBody"],
            p["emptyCta"],
            self.page_path(lang, "research"),
            lang=lang,
            elem_id="project-empty-default",
            hidden=bool(self.projects),
        )
        empty_nomatch = self.render_empty_state(
            p["noMatchTitle"],
            p["noMatchBody"],
            None,
            None,
            lang=lang,
            elem_id="project-empty-nomatch",
            hidden=True,
        )
        return (
            f'    <section class="page-heading">\n'
            f'      <h1>{esc(p["title"])}</h1>\n'
            f'      <p class="lead">{esc(p["lead"])}</p>\n'
            f"    </section>\n"
            f'    <div class="controls-panel">\n'
            f'      <form class="search-form" id="project-search-form" role="search">\n'
            f'        <label for="project-search">{esc(p["searchLabel"])}</label>\n'
            f'        <div class="search-line">\n'
            f'          <input id="project-search" name="q" type="search" placeholder="{esc(p["searchPlaceholder"])}" autocomplete="off">\n'
            f'          <button class="button" type="submit">{esc(p["searchButton"])}</button>\n'
            f"        </div>\n"
            f"      </form>\n"
            f'      <fieldset class="filter-set">\n'
            f'        <legend>{esc(p["themeLegend"])}</legend>\n'
            f'        <div class="filter-buttons" id="project-filters">{"".join(filter_btns)}</div>\n'
            f"      </fieldset>\n"
            f"    </div>\n"
            f'    <div class="results-heading">\n'
            f'      <p id="project-count" role="status" aria-live="polite">{len(self.projects)} {esc(p["countSuffix"])}</p>\n'
            f'      <button class="text-button" id="project-reset" type="button">{esc(p["resetFilters"])}</button>\n'
            f"    </div>\n"
            f'    <div class="project-grid" id="project-results" data-count-suffix="{esc(p["countSuffix"])}">'
            f"{rows}{empty_default}{empty_nomatch}</div>\n"
            f'    <section class="collaboration-strip" aria-labelledby="projects-collab-heading">\n'
            f'      <h2 id="projects-collab-heading">{esc(p["collabHeading"])}</h2>\n'
            f'      {self.text_link(self.page_path(lang, "contact"), p["collabCta"], lang)}\n'
            f"    </section>"
        )

    def render_project_detail(self, proj: dict, lang: str) -> str:
        d = self.copy(lang)["projectDetail"]
        title = str(self.loc(proj, "title", lang))
        summary = str(self.loc(proj, "summary", lang))
        status = pretty_label(str(self.loc(proj, "status", lang) or proj["status"]))
        toc_items: list[str] = []
        body_sections: list[str] = []

        def add_section(sec_id: str, heading: str, value: object) -> None:
            if not value or (isinstance(value, list) and not value):
                return
            full_id = f"detail-{sec_id}"
            toc_items.append(f'<li><a href="#{esc(full_id)}">{esc(heading)}</a></li>')
            if isinstance(value, list):
                lis = "".join(f"<li>{esc(v)}</li>" for v in value)
                inner = f"<ul>{lis}</ul>"
            else:
                paras = [para.strip() for para in str(value).split("\n\n") if para.strip()]
                inner = "".join(f"<p>{esc(para)}</p>" for para in paras)
            body_sections.append(f'<section class="detail-section" id="{esc(full_id)}"><h2>{esc(heading)}</h2>{inner}</section>')

        add_section("overview", d["overview"], self.loc(proj, "overview", lang))
        add_section("questions", d["questions"], self.loc(proj, "researchQuestions", lang))
        add_section("approach", d["approach"], self.loc(proj, "approach", lang))
        add_section("findings", d["findings"], self.loc(proj, "findings", lang))
        add_section("limitations", d["limitations"], self.loc(proj, "limitations", lang))

        resources = [r for r in (proj.get("resources") or []) if r.get("url")]
        if resources:
            toc_items.append(f'<li><a href="#detail-resources">{esc(d["resources"])}</a></li>')
            rlinks = "".join(
                self.text_link(
                    res["url"],
                    (res.get("labelZh") if lang == "zh" and res.get("labelZh") else res.get("label")) or pretty_label(res.get("type", "Resource"), lang),
                    lang,
                )
                for res in resources
            )
            body_sections.append(
                f'<section class="detail-section" id="detail-resources"><h2>{esc(d["resources"])}</h2>'
                f'<div class="link-row">{rlinks}</div></section>'
            )

        linked_people = [self.person_by_id[pid] for pid in (proj.get("peopleIds") or []) if pid in self.person_by_id]
        if linked_people:
            toc_items.append(f'<li><a href="#detail-people">{esc(d["people"])}</a></li>')
            plinks = "".join(
                self.text_link(f'{self.page_path(lang, "people")}#{person["id"]}', person["name"], lang)
                for person in linked_people
            )
            body_sections.append(
                f'<section class="detail-section" id="detail-people"><h2>{esc(d["people"])}</h2>'
                f'<div class="link-row">{plinks}</div></section>'
            )

        linked_pubs = [self.pub_by_id[pid] for pid in (proj.get("publicationIds") or []) if pid in self.pub_by_id]
        if linked_pubs:
            toc_items.append(f'<li><a href="#detail-publications">{esc(d["publications"])}</a></li>')
            pub_rows = "".join(self.render_publication_row(pub, lang, heading_tag="h3") for pub in linked_pubs)
            body_sections.append(
                f'<section class="detail-section" id="detail-publications"><h2>{esc(d["publications"])}</h2>'
                f'<div class="publication-list">{pub_rows}</div></section>'
            )

        hero_links = [
            self.button_link(
                res["url"],
                (res.get("labelZh") if lang == "zh" and res.get("labelZh") else res.get("label")) or pretty_label(res.get("type", "Resource"), lang),
                lang,
                secondary=(i > 0),
            )
            for i, res in enumerate(resources[:2])
        ]
        hero_links.append(self.text_link(self.page_path(lang, "contact"), d["contactCta"], lang))

        return (
            f'    <section class="page-heading detail-heading">\n'
            f'      <a class="back-link" href="{esc(self.page_path(lang, "projects"))}"><span aria-hidden="true">←&nbsp;</span>{esc(d["backToProjects"])}</a>\n'
            f'      <div><span class="badge">{esc(status)}</span></div>\n'
            f"      <h1>{esc(title)}</h1>\n"
            f'      <p class="lead">{esc(summary)}</p>\n'
            f'      <div class="link-row">{"".join(hero_links)}</div>\n'
            f"    </section>\n"
            f'    <div class="detail-layout">\n'
            f'      <div class="detail-content">{"".join(body_sections)}</div>\n'
            f'      <nav class="detail-nav" aria-label="{esc(d["onThisPageAria"])}">\n'
            f'        <h2>{esc(d["onThisPage"])}</h2>\n'
            f'        <ul>{"".join(toc_items)}</ul>\n'
            f"      </nav>\n"
            f"    </div>"
        )

    def render_people(self, lang: str) -> str:
        c = self.copy(lang)["people"]
        cards = []
        multi = len(self.people) > 1
        for person in self.people:
            display_name = str(self.loc(person, "displayName", lang) or (
                f'{person["name"]} ({person["preferredName"]})' if person.get("preferredName") else person["name"]
            ))
            role = str(self.loc(person, "role", lang))
            position = str(self.loc(person, "position", lang) or "").strip()
            affiliation = str(self.loc(person, "affiliation", lang) or "").strip()
            bio = str(self.loc(person, "bio", lang) or "").strip()
            interests = list(self.loc(person, "researchInterests", lang) or [])
            parts = [part for part in person["name"].split() if part]
            default_initials = (parts[0][0] + parts[-1][0]).upper() if len(parts) >= 2 else "".join(p[0] for p in parts)[:2].upper()
            initials = str(person.get("initials") or default_initials).upper()
            inst_label = c["institutionsLabel"] if person.get("affiliationPlural") else c["institutionLabel"]
            img_size = "88" if multi else "220"

            if person.get("avatarUrl"):
                portrait_html = (
                    f'<img class="person-avatar" src="{esc(person["avatarUrl"])}" '
                    f'width="{img_size}" height="{img_size}" alt="{esc(person["name"])}">'
                )
            else:
                portrait_html = (
                    f'<div class="initials-portrait" role="img" aria-label="{esc(c["monogramAriaPrefix"] + person["name"])}">'
                    f'<span class="initials">{esc(initials)}</span>'
                    f"</div>"
                )

            meta_rows = []
            if position:
                meta_rows.append(
                    f'<div class="person-meta-item"><dt>{esc(c["academicBackgroundLabel"])}</dt><dd>{esc(position)}</dd></div>'
                )
            if affiliation:
                meta_rows.append(
                    f'<div class="person-meta-item"><dt>{esc(inst_label)}</dt><dd>{esc(affiliation)}</dd></div>'
                )
            meta_html = f'<dl class="person-meta">{"".join(meta_rows)}</dl>' if meta_rows else ""

            ext_links = []
            link_order = ("website", "openreview", "scholar", "github", "orcid")
            person_links = person.get("links") or {}
            ordered_keys = [k for k in link_order if k in person_links] + [k for k in person_links if k not in link_order]
            for key in ordered_keys:
                url = person_links.get(key)
                if url:
                    ext_links.append(self.text_link(url, pretty_label(key, lang), lang))
            links_html = f'<div class="link-row person-links">{"".join(ext_links)}</div>' if ext_links else ""

            cards.append(
                f'<article class="person-card" id="{esc(person["id"])}">'
                f"{portrait_html}"
                f'<div class="person-info">'
                f'<p class="eyebrow">{esc(role)}</p>'
                f"<h2>{esc(display_name)}</h2>"
                + meta_html
                + (f'<p class="bio">{esc(bio)}</p>' if bio else "")
                + self.render_tag_list(interests)
                + links_html
                + "</div></article>"
            )

        grid_cls = "people-list people-grid" if multi else "people-list"
        eyebrow_html = f'<p class="eyebrow people-section-eyebrow">{esc(c["sectionEyebrow"])}</p>\n    ' if (cards and c.get("sectionEyebrow")) else ""
        note_html = f'\n    <p class="content-note">{esc(c["affiliationNote"])}</p>' if (cards and c.get("affiliationNote")) else ""
        body_html = (
            f'{eyebrow_html}<div class="{grid_cls}" id="people-list">{"".join(cards)}</div>{note_html}'
            if cards
            else self.render_empty_state(
                c["emptyTitle"],
                c["emptyBody"],
                self.copy(lang)["projects"]["emptyCta"],
                self.page_path(lang, "research"),
                lang=lang,
            )
        )

        return (
            f'    <section class="page-heading">\n'
            f'      <h1>{esc(c["title"])}</h1>\n'
            f'      <p class="lead">{esc(c["lead"])}</p>\n'
            f"    </section>\n"
            f"    {body_html}\n"
            f'    <section class="collaboration-strip" aria-labelledby="people-collab-heading">\n'
            f'      <h2 id="people-collab-heading">{esc(c["collabHeading"])}</h2>\n'
            f'      {self.text_link(self.page_path(lang, "contact"), c["collabCta"], lang)}\n'
            f"    </section>"
        )

    def render_publications(self, lang: str) -> str:
        c = self.copy(lang)["publications"]
        type_btns = []
        for idx, (tval, tlabel) in enumerate(c["types"]):
            pressed = "true" if idx == 0 else "false"
            type_btns.append(
                f'<button class="filter-button" type="button" data-type="{esc(tval)}" aria-pressed="{pressed}">{esc(tlabel)}</button>'
            )

        lab_pubs = [p for p in self.publications if p.get("scope") == "lab-work"]
        prior_pubs = [p for p in self.publications if p.get("scope") == "member-prior-work"]
        groups_html = ""
        if lab_pubs:
            rows = "".join(self.render_publication_row(item, lang, heading_tag="h3") for item in lab_pubs)
            heading = f'<h2 class="publication-group-heading">{esc(c["labWorkHeading"])}</h2>' if prior_pubs else ""
            groups_html += f'<div data-publication-group="lab-work">{heading}<div class="publication-list">{rows}</div></div>'
        if prior_pubs:
            rows = "".join(self.render_publication_row(item, lang, heading_tag="h3") for item in prior_pubs)
            groups_html += (
                f'<div data-publication-group="member-prior-work">'
                f'<h2 class="publication-group-heading">{esc(c["priorWorkHeading"])}</h2>'
                f'<div class="publication-list">{rows}</div></div>'
            )

        empty_default = self.render_empty_state(
            c["emptyTitle"],
            c["emptyBody"],
            c["emptyCta"],
            self.page_path(lang, "research"),
            lang=lang,
            elem_id="publication-empty-default",
            hidden=bool(self.publications),
        )
        empty_nomatch = self.render_empty_state(
            c["noMatchTitle"],
            c["noMatchBody"],
            None,
            None,
            lang=lang,
            elem_id="publication-empty-nomatch",
            hidden=True,
        )

        return (
            f'    <section class="page-heading">\n'
            f'      <h1>{esc(c["title"])}</h1>\n'
            f'      <p class="lead">{esc(c["lead"])}</p>\n'
            f"    </section>\n"
            f'    <div class="controls-panel">\n'
            f'      <fieldset class="filter-set">\n'
            f'        <legend>{esc(c["typeLegend"])}</legend>\n'
            f'        <div class="filter-buttons" id="publication-filters">{"".join(type_btns)}</div>\n'
            f"      </fieldset>\n"
            f"    </div>\n"
            f'    <div class="results-heading">\n'
            f'      <p id="publication-count" role="status" aria-live="polite">{len(self.publications)} {esc(c["countSuffix"])}</p>\n'
            f'      <button class="text-button" id="publication-reset" type="button">{esc(c["resetFilters"])}</button>\n'
            f"    </div>\n"
            f'    <div id="publication-results" data-count-suffix="{esc(c["countSuffix"])}">'
            f"{groups_html}{empty_default}{empty_nomatch}</div>\n"
            f'    <p class="content-note">{esc(c["contentNote"])}</p>'
        )

    def render_contact(self, lang: str) -> str:
        c = self.copy(lang)["contact"]
        left_heading = "<br>".join(esc(line) for line in c["leftHeadingLines"])
        suggested_items = "".join(f"<li>{esc(item)}</li>" for item in c["suggestedItems"])
        theme_links = "".join(
            f'<li><a href="{esc(self.page_path(lang, "research") + "#" + t["id"])}">'
            f'<span>{esc(self.loc(t, "title", lang))}</span><span aria-hidden="true">→</span></a></li>'
            for t in self.research
        )
        email_block = ""
        if self.site.get("email"):
            mailto = "mailto:" + quote(self.site["email"], safe="@.+-")
            email_block = f'<p class="mini-heading">{esc(c["emailHeading"])}</p><p><a href="{esc(mailto)}">{esc(self.site["email"])}</a></p>'
        gh_display = self.site["githubUrl"].replace("https://", "").replace("http://", "")

        return (
            f'    <section class="page-heading">\n'
            f'      <h1>{esc(c["title"])}</h1>\n'
            f'      <p class="lead">{esc(c["lead"])}</p>\n'
            f"    </section>\n"
            f'    <div class="contact-grid">\n'
            f'      <section aria-labelledby="contact-research-heading">\n'
            f'        <h2 id="contact-research-heading">{left_heading}</h2>\n'
            f'        <p>{esc(c["leftBody"])}</p>\n'
            f'        <div class="contact-suggested">\n'
            f'          <h3>{esc(c["suggestedHeading"])}</h3>\n'
            f"          <ul>{suggested_items}</ul>\n"
            f"        </div>\n"
            f'        <ul class="contact-themes">{theme_links}</ul>\n'
            f"      </section>\n"
            f'      <section class="contact-card" aria-labelledby="contact-github-heading">\n'
            f'        <p class="eyebrow">{esc(c["cardEyebrow"])}</p>\n'
            f'        <h2 id="contact-github-heading">{esc(c["cardTitle"])}</h2>\n'
            f'        <p>{esc(c["cardBody"])}</p>\n'
            f'        {self.button_link(self.site["githubUrl"], c["cardButton"], lang, aria_label=c["cardButtonAria"])}\n'
            f"        {email_block}\n"
            f'        <p class="contact-url">{esc(gh_display)}</p>\n'
            f"      </section>\n"
            f"    </div>"
        )

    def render_404(self, lang: str = "en") -> str:
        c = self.copy(lang)["notFound"]
        other_home = self.page_path("zh" if lang == "en" else "en", "home")
        return (
            f'    <section class="error-page">\n'
            f'      <p class="error-code">{esc(c["code"])}</p>\n'
            f'      <h1>{esc(c["title"])}</h1>\n'
            f'      <p class="lead">{esc(c["lead"])}</p>\n'
            f'      <div class="link-row">\n'
            f'        {self.button_link(self.page_path(lang, "home"), c["homeCta"], lang)}\n'
            f'        {self.text_link(self.page_path(lang, "research"), c["researchCta"], lang)}\n'
            f'        {self.text_link(other_home, c["zhHomeCta"], lang)}\n'
            f"      </div>\n"
            f"    </section>"
        )

    def wrap_page(
        self,
        lang: str,
        page_id: str,
        route_slug: str,
        page_title: str,
        description: str,
        body_html: str,
        active_nav: str | None,
        is_404: bool = False,
    ) -> str:
        c = self.copy(lang)
        other = "zh" if lang == "en" else "en"
        alternate_html_lang = self.copy(other)["htmlLang"]

        canonical_path = f"{self.base}/404.html" if is_404 else self.page_path(lang, route_slug)
        canonical = self.absolute(canonical_path)

        nav_items = []
        footer_nav_items = []
        for item in self.site["navigation"]:
            label = item["labelZh"] if lang == "zh" else item["label"]
            href = self.page_path(lang, item["id"])
            current = ' aria-current="page"' if (not is_404 and active_nav == item["id"]) else ""
            nav_items.append(f'<a href="{esc(href)}"{current}>{esc(label)}</a>')
            footer_nav_items.append(f'<a href="{esc(href)}">{esc(label)}</a>')

        if is_404:
            alternates = ""
            language_url = self.page_path(other, "home")
        else:
            alternates = "\n  ".join(
                f'<link rel="alternate" hreflang="{esc(self.copy(l)["htmlLang"])}" href="{esc(self.absolute(self.page_path(l, route_slug)))}">'
                for l in LANGUAGES
            ) + f'\n  <link rel="alternate" hreflang="x-default" href="{esc(self.absolute(self.page_path("en", route_slug)))}">'
            language_url = self.page_path(other, route_slug)

        social_image_meta = ""
        if self.site.get("socialImage"):
            image_url = self.absolute(f'{self.base}/{self.site["socialImage"].lstrip("/")}')
            social_image_meta = (
                f'<meta property="og:image" content="{esc(image_url)}">'
                f'<meta property="og:image:width" content="1200">'
                f'<meta property="og:image:height" content="630">'
                f'<meta property="og:image:alt" content="{esc(self.site["name"])}">'
                f'<meta name="twitter:image" content="{esc(image_url)}">'
            )

        contact_email_link = ""
        if self.site.get("email"):
            mailto = "mailto:" + quote(self.site["email"], safe="@.+-")
            contact_email_link = f'<a href="{esc(mailto)}">{esc(self.site["email"])}</a>'

        structured = {
            "@context": "https://schema.org",
            "@type": "ResearchOrganization",
            "name": self.site["name"],
            "url": self.absolute(self.page_path("en", "home")),
            "logo": self.absolute(f"{self.base}/assets/brand/mark-black-1024.png"),
            "sameAs": [self.site["githubUrl"]],
            "description": c["siteDescription"],
        }

        asset_base_escaped = esc(f"{self.base}/assets")
        extra_head = ""
        if page_id == "home":
            extra_head = (
                f'\n  <link rel="stylesheet" href="{asset_base_escaped}/agent-network/agent-network.css">'
                f'\n  <script defer src="{asset_base_escaped}/agent-network/agent-network.js"></script>'
            )

        return self.template.substitute(
            html_lang=esc(c["htmlLang"]),
            page_title=esc(page_title),
            description=esc(description),
            robots="noindex,follow" if is_404 else "index,follow",
            canonical=esc(canonical),
            alternates=alternates,
            lab_name=esc(self.site["name"]),
            og_locale=esc(c["ogLocale"]),
            social_image_meta=social_image_meta,
            twitter_card="summary_large_image" if social_image_meta else "summary",
            asset_base=asset_base_escaped,
            extra_head=extra_head,
            structured_data=json.dumps(structured, ensure_ascii=False).replace("<", "\\u003c"),
            page_id=esc(page_id),
            skip_link=esc(c["skipLink"]),
            home_url=esc(self.page_path(lang, "home")),
            brand_home_aria=esc(c["brandHomeAria"]),
            home_current=' aria-current="page"' if (not is_404 and page_id == "home") else "",
            menu_label=esc(c["menuLabel"]),
            nav_aria=esc(c["navAria"]),
            navigation="".join(nav_items),
            github_url=esc(self.site["githubUrl"]),
            github_label=esc(c["githubLabel"]),
            github_aria=esc(c["githubAria"]),
            language_url=esc(language_url),
            alternate_lang=esc(alternate_html_lang),
            switch_title=esc(c["switchTitle"]),
            switch_label=esc(c["switchLabel"]),
            body=body_html,
            footer_tagline=esc(c["footerTagline"]),
            footer_nav_aria=esc(c["footerNavAria"]),
            footer_navigation="".join(footer_nav_items),
            contact_email_link=contact_email_link,
            footer_note=esc(c["footerNote"]),
            copyright_year=esc(self.site.get("copyrightYear", 2026)),
        )


def prepare_output(output: Path) -> None:
    if output.is_symlink():
        raise ValueError("Output must not be a symlink")
    output = output.resolve()
    if (
        output == ROOT
        or not output.is_relative_to(ROOT)
        or output.is_relative_to(SOURCE_DIR)
        or output.is_relative_to(DATA_DIR)
        or output.is_relative_to(ROOT / ".github")
    ):
        raise ValueError("Output must be a generated subdirectory inside this website repository")
    if output.exists():
        if any(output.iterdir()) and not (output / MARKER).is_file():
            raise ValueError(f"Refusing to overwrite unrecognized nonempty directory: {output}")
        shutil.rmtree(output)
    output.mkdir(parents=True)
    (output / MARKER).write_text("Generated by Agent Ecology Lab build.py. Do not edit manually.\n", encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", default="dist", help="Generated output directory inside the repository")
    parser.add_argument("--site-url", help="Override siteOrigin, e.g. http://127.0.0.1:8765")
    parser.add_argument("--base-path", help="Override URL basePath prefix, e.g. /lab-preview")
    args = parser.parse_args()

    site = load_json(DATA_DIR / "site.json")
    research = load_json(DATA_DIR / "research.json")
    people = load_json(DATA_DIR / "people.json")
    projects = load_json(DATA_DIR / "projects.json")
    publications = load_json(DATA_DIR / "publications.json")

    if not isinstance(site, dict):
        raise ValueError("data/site.json must be a JSON object")
    if not all(isinstance(x, list) for x in (research, people, projects, publications)):
        raise ValueError("research, people, projects, and publications JSON files must be arrays")

    if args.site_url is not None:
        site["siteOrigin"] = args.site_url
    if args.base_path is not None:
        site["basePath"] = args.base_path

    validate_data(site, research, people, projects, publications)
    builder = SiteBuilder(site, research, people, projects, publications)

    output = Path(args.output)
    if not output.is_absolute():
        output = ROOT / output
    prepare_output(output)
    output = output.resolve()

    shutil.copytree(SOURCE_DIR / "assets", output / "assets")

    sitemap_urls: list[str] = []
    page_renderers = {
        "home": builder.render_home,
        "research": builder.render_research,
        "projects": builder.render_projects,
        "people": builder.render_people,
        "publications": builder.render_publications,
        "contact": builder.render_contact,
    }

    for lang in LANGUAGES:
        c = builder.copy(lang)
        for slug in MAIN_PAGES:
            if slug == "home":
                title = site["name"]
                desc = c["siteDescription"]
                active = None
            else:
                sec = c[slug]
                title = f'{sec["title"]} · {site["name"]}'
                desc = sec["lead"]
                active = slug
            html_out = builder.wrap_page(
                lang=lang,
                page_id=slug,
                route_slug=slug,
                page_title=title,
                description=desc,
                body_html=page_renderers[slug](lang),
                active_nav=active,
            )
            rel_dir = ("zh/" if lang == "zh" else "") + ("" if slug == "home" else f"{slug}/")
            dest = output / rel_dir / "index.html"
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(html_out, encoding="utf-8")
            sitemap_urls.append(builder.absolute(builder.page_path(lang, slug)))

        for proj in builder.projects:
            p_title = str(builder.loc(proj, "title", lang))
            p_desc = str(builder.loc(proj, "summary", lang))
            route_slug = f'projects/{proj["slug"]}'
            html_out = builder.wrap_page(
                lang=lang,
                page_id="project-detail",
                route_slug=route_slug,
                page_title=f'{p_title} · {site["name"]}',
                description=p_desc,
                body_html=builder.render_project_detail(proj, lang),
                active_nav="projects",
            )
            rel_dir = ("zh/" if lang == "zh" else "") + f"{route_slug}/"
            dest = output / rel_dir / "index.html"
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(html_out, encoding="utf-8")
            sitemap_urls.append(builder.absolute(builder.page_path(lang, route_slug)))

    not_found_html = builder.wrap_page(
        lang="en",
        page_id="404",
        route_slug="404",
        page_title=f'Page not found · {site["name"]}',
        description=builder.copy("en")["siteDescription"],
        body_html=builder.render_404("en"),
        active_nav=None,
        is_404=True,
    )
    (output / "404.html").write_text(not_found_html, encoding="utf-8")

    sitemap_xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(f"  <url><loc>{esc(u)}</loc></url>" for u in sitemap_urls)
        + "\n</urlset>\n"
    )
    (output / "sitemap.xml").write_text(sitemap_xml, encoding="utf-8")
    (output / "robots.txt").write_text(
        f"User-agent: *\nAllow: /\nSitemap: {builder.absolute(builder.base + '/sitemap.xml')}\n",
        encoding="utf-8",
    )
    (output / ".nojekyll").write_text("", encoding="utf-8")

    print(f"Built {len(sitemap_urls)} indexable bilingual pages + 404.html in {output}")
    print(f"Canonical site: {builder.absolute(builder.base + '/')}")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, TypeError, OSError) as err:
        raise SystemExit(f"Build failed: {err}") from err
