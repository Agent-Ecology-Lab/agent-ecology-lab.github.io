#!/usr/bin/env python3
"""Build the Agent Ecology Lab static website using only the Python 3 standard library.

Reads structured JSON data from data/*.json, validates public publishing, directory groups,
and example-isolation contracts, pre-renders semantic bilingual HTML (English root + /zh/
Chinese counterpart), and emits dist/ ready for GitHub Pages.
"""

from __future__ import annotations

import argparse
import html
import json
from pathlib import Path
import re
import shutil
from string import Template
import subprocess
import sys
from urllib.parse import quote, urlparse

ROOT = Path(__file__).resolve().parent
DATA_DIR = ROOT / "data"
SOURCE_DIR = ROOT / "source"
MAIN_PAGES = ("home", "research", "projects", "people", "publications", "contact")
LANGUAGES = ("en", "zh")
MARKER = ".ael-generated"
PUBLIC_SCOPES = {"lab-work", "member-prior-work"}
PUB_TYPES = {"preprint", "conference", "workshop", "journal"}
PERSON_GROUPS = ("member", "collaborator", "advisor", "alumnus")
GROUP_ANCHORS = {
    "member": "members",
    "collaborator": "collaborators",
    "advisor": "advisors",
    "alumnus": "alumni",
}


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


def parse_google_verification_tokens(raw_value: object) -> list[str]:
    """Normalize optional Google Search Console HTML-tag verification tokens from site.json."""
    if raw_value is None:
        return []
    values: list[object]
    if isinstance(raw_value, str):
        values = [raw_value] if raw_value.strip() else []
    elif isinstance(raw_value, list):
        values = raw_value
    else:
        raise ValueError("site.seo.googleSiteVerification must be null, a token string, or a list of token strings")

    tokens: list[str] = []
    placeholder_tokens = {"todo", "tbd", "placeholder", "your_token", "your-token", "replace_me"}
    for item in values:
        if not isinstance(item, str) or not item.strip():
            raise ValueError("site.seo.googleSiteVerification entries must be non-empty strings")
        candidate = item.strip()
        if "<meta" in candidate.lower():
            match = re.search(r'content\s*=\s*["\']([^"\']+)["\']', candidate, re.IGNORECASE)
            if not match:
                raise ValueError("Could not extract content=... from google-site-verification <meta> tag")
            candidate = match.group(1).strip()
        if candidate.lower() in placeholder_tokens or not re.fullmatch(r"[A-Za-z0-9_-]{8,256}", candidate):
            raise ValueError(
                f"Invalid site.seo.googleSiteVerification token {candidate!r}: expected real GSC verification code"
            )
        if candidate not in tokens:
            tokens.append(candidate)
    return tokens


def detect_git_lastmod() -> str | None:
    """Return deterministic YYYY-MM-DD commit date from git if available."""
    try:
        res = subprocess.run(
            ["git", "log", "-1", "--format=%cs"],
            cwd=ROOT,
            capture_output=True,
            text=True,
            timeout=3,
            check=False,
        )
        candidate = res.stdout.strip()
        if res.returncode == 0 and re.fullmatch(r"\d{4}-\d{2}-\d{2}", candidate):
            return candidate
    except OSError:
        pass
    return None


def index_directory(
    people: list[dict],
    projects: list[dict],
    publications: list[dict],
) -> tuple[dict[str, list[dict]], dict[str, dict[str, list[dict]]]]:
    """Group published people and build reverse links from projects and publications."""
    groups: dict[str, list[dict]] = {key: [] for key in PERSON_GROUPS}
    links: dict[str, dict[str, list[dict]]] = {}
    for person in people:
        pid = person["id"]
        if pid in links or person.get("group") not in groups:
            raise ValueError(f"Check people.json record {pid}")
        groups[person["group"]].append(person)
        links[pid] = {"projects": [], "papers": []}
    for proj in projects:
        for pid in dict.fromkeys(proj.get("peopleIds") or []):
            if pid in links:
                links[pid]["projects"].append(proj)
    for paper in publications:
        for author in paper.get("authors") or []:
            pid = author.get("personId") if isinstance(author, dict) else None
            if pid in links:
                links[pid]["papers"].append(paper)
    return {key: rows for key, rows in groups.items() if rows}, links


def validate_data(
    site: dict,
    research: list[dict],
    people: list[dict],
    projects: list[dict],
    publications: list[dict],
) -> list[str]:
    warnings: list[str] = []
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

    seo_cfg = site.get("seo") or {}
    if not isinstance(seo_cfg, dict):
        raise ValueError("site.seo must be an object when present")
    parse_google_verification_tokens(seo_cfg.get("googleSiteVerification"))
    en_home_seo = ((site.get("i18n") or {}).get("en") or {}).get("seo", {}).get("pages", {}).get("home", {})
    if en_home_seo.get("title") != "Agent Ecology Lab | AI Agent Research":
        raise ValueError("site.i18n.en.seo.pages.home.title must be 'Agent Ecology Lab | AI Agent Research'")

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
    published_person_ids: set[str] = set()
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
        grp = person.get("group")
        if grp not in PERSON_GROUPS:
            raise ValueError(f"{ctx}.group: must be one of {list(PERSON_GROUPS)}, got {grp!r}")
        if pub:
            published_person_ids.add(pid)
            for field in ("name", "role"):
                if not isinstance(person.get(field), str) or not person[field].strip():
                    raise ValueError(f"{ctx}.{field}: required non-empty string")
            if not isinstance(person.get("position", ""), str):
                raise ValueError(f"{ctx}.position: must be a string")
            if grp == "member" and not person.get("position", "").strip():
                raise ValueError(f"{ctx}.position: required non-empty academic background for group='member'")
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
            for a_idx, author in enumerate(authors):
                if isinstance(author, dict) and author.get("personId") is not None:
                    apid = author["personId"]
                    if apid not in published_person_ids:
                        warnings.append(
                            f"{ctx}.authors[{a_idx}].personId={apid!r} is not a published person; rendering as plain text"
                        )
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
            for pid in proj.get("peopleIds") or []:
                if pid not in published_person_ids:
                    warnings.append(f"{ctx}.peopleIds references unpublished/unknown person {pid!r}; omitting link")
            for res_idx, res in enumerate(proj.get("resources") or []):
                require_web_url(res.get("url"), f"{ctx}.resources[{res_idx}].url")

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

    for w in warnings:
        sys.stderr.write(f"Notice: {w}\n")
    return warnings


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
        "scholar": "Scholar",
        "website": "Website",
        "early-stage": "Early stage",
        "in-progress": "In progress",
        "active": "Active",
    }
    special_zh = {
        "paper": "论文页",
        "pdf": "PDF",
        "code": "代码",
        "doi": "DOI",
        "orcid": "ORCID",
        "github": "GitHub",
        "openreview": "OpenReview",
        "scholar": "Scholar",
        "website": "个人主页",
        "early-stage": "早期研究",
        "in-progress": "进行中",
        "active": "进行中",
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
        self.project_by_id = {p["id"]: p for p in self.projects}
        self.project_by_slug = {p["slug"]: p for p in self.projects}
        self.pub_by_id = {p["id"]: p for p in self.publications}
        self.directory_groups, self.directory_links = index_directory(
            self.people, self.projects, self.publications
        )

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
            return pretty_label(theme_id, lang)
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

    def render_project_row(
        self,
        proj: dict,
        lang: str,
        index: int | None = None,
        heading_tag: str = "h2",
        compact: bool = False,
    ) -> str:
        c = self.copy(lang)["projects"]
        short_title = str(self.loc(proj, "shortTitle", lang) or self.loc(proj, "title", lang))
        full_title = str(self.loc(proj, "title", lang))
        question = str(self.loc(proj, "leadQuestion", lang) or self.loc(proj, "summary", lang))
        evidence_meta = str(self.loc(proj, "evidenceMeta", lang) or "")
        status = pretty_label(str(self.loc(proj, "status", lang) or proj["status"]), lang)
        tids = proj.get("themeIds") or []
        theme_labels = [self.theme_title(tid, lang) for tid in tids]
        href = self.project_path(lang, proj["slug"])
        search_blob = " ".join(
            [
                short_title,
                full_title,
                question,
                evidence_meta,
                str(self.loc(proj, "summary", lang) or ""),
                str(self.loc(proj, "overview", lang) or ""),
                " ".join(theme_labels),
                " ".join(self.loc(proj, "researchQuestions", lang) or []),
            ]
        )
        num_html = f'<span class="project-index">{index:02d}</span>' if index is not None else ""
        meta_line_html = f'<p class="project-evidence">{esc(evidence_meta)}</p>' if (evidence_meta and not compact) else ""
        cls = "project-card project-card-compact" if compact else "project-card"
        return (
            f'<article class="{cls}" data-record-id="{esc(proj["id"])}" '
            f'data-themes="{esc(",".join(tids))}" data-search="{esc(search_blob)}">'
            f'<div class="project-meta">{num_html}<span class="project-status">{esc(status)}</span></div>'
            f'<div class="project-summary"><{heading_tag}><a href="{esc(href)}">{esc(short_title)}</a></{heading_tag}>'
            f'<p class="project-question">{esc(question)}</p>{meta_line_html}</div>'
            f'<div class="project-action">{self.text_link(href, c["viewProject"], lang)}</div>'
            f"</article>"
        )

    def render_authors_html(self, item: dict, lang: str) -> str:
        parts: list[str] = []
        for author in item.get("authors") or []:
            if isinstance(author, dict):
                aname = author["name"]
                apid = author.get("personId")
                if apid and apid in self.person_by_id:
                    href = f'{self.page_path(lang, "people")}#{apid}'
                    parts.append(f'<a class="author-link" href="{esc(href)}">{esc(aname)}</a>')
                else:
                    parts.append(esc(aname))
            else:
                parts.append(esc(str(author)))
        return ", ".join(parts)

    def render_publication_row(
        self,
        item: dict,
        lang: str,
        heading_tag: str = "h3",
        compact: bool = False,
        include_id: bool = False,
    ) -> str:
        c = self.copy(lang)["publications"]
        title = str(self.loc(item, "title", lang))
        year = str(item.get("year") or "—")
        status = pretty_label(str(self.loc(item, "status", lang) or item["status"]), lang)
        scope_badge = c["priorWorkBadge"] if item.get("scope") == "member-prior-work" else c["labWorkBadge"]
        authors_html = self.render_authors_html(item, lang)
        venue = str(self.loc(item, "venue", lang) or "")
        scope_note = self.loc(item, "scopeNote", lang)
        summary = self.loc(item, "summary", lang)
        links_obj = item.get("links") or {}
        id_attr = f' id="{esc(item["id"])}"' if include_id else ""
        status_meta = f"{status} · {scope_badge}"

        if compact:
            pub_anchor = f'{self.page_path(lang, "publications")}#{item["id"]}'
            title_html = f'<a href="{esc(pub_anchor)}">{esc(title)}</a>'
            return (
                f'<article class="publication publication-compact"{id_attr} data-type="{esc(item.get("type", ""))}">'
                f'<div class="publication-side"><span class="publication-year">{esc(year)}</span></div>'
                f'<div class="publication-content">'
                f'<div class="publication-topline">'
                + (f'<span class="publication-venue">{esc(venue)}</span>' if venue else "")
                + f'<span class="publication-status">{esc(status_meta)}</span></div>'
                f"<{heading_tag}>{title_html}</{heading_tag}>"
                + (f'<p class="publication-authors">{authors_html}</p>' if authors_html else "")
                + "</div></article>"
            )

        primary_url = links_obj.get("paper") or links_obj.get("doi") or links_obj.get("pdf")
        title_html = (
            f'<a href="{esc(primary_url)}" target="_blank" rel="noopener noreferrer">{esc(title)}</a>'
            if primary_url
            else esc(title)
        )
        action_items: list[str] = []
        for key in ("paper", "pdf", "openreview", "code", "doi"):
            url = links_obj.get(key)
            if url:
                action_items.append(self.text_link(url, pretty_label(key, lang), lang))
        if summary:
            action_items.append(
                f'<details class="pub-disclosure">'
                f'<summary><span>{esc(c["abstractLabel"])}</span><span class="disclosure-symbol" aria-hidden="true">+</span></summary>'
                f'<div class="pub-panel"><p>{esc(summary)}</p></div>'
                f"</details>"
            )
        if item.get("bibtex"):
            action_items.append(
                f'<details class="pub-disclosure pub-bibtex">'
                f'<summary><span>{esc(c["bibtexLabel"])}</span><span class="disclosure-symbol" aria-hidden="true">+</span></summary>'
                f'<div class="pub-panel"><pre><code>{esc(item["bibtex"])}</code></pre></div>'
                f"</details>"
            )
        for proj_id in item.get("projectIds") or []:
            proj = self.project_by_id.get(proj_id)
            if proj:
                plabel = str(self.loc(proj, "navLabel", lang) or self.loc(proj, "shortTitle", lang) or self.loc(proj, "title", lang))
                action_items.append(self.text_link(self.project_path(lang, proj["slug"]), plabel, lang))
        for theme_id in item.get("themeIds") or []:
            if theme_id in self.theme_by_id:
                tlabel = self.theme_title(theme_id, lang)
                action_items.append(self.text_link(f'{self.page_path(lang, "research")}#{theme_id}', tlabel, lang))

        actions_html = f'<div class="publication-actions">{"".join(action_items)}</div>' if action_items else ""

        return (
            f'<article class="publication"{id_attr} data-type="{esc(item.get("type", ""))}">'
            f'<div class="publication-side"><span class="publication-year">{esc(year)}</span></div>'
            f'<div class="publication-content">'
            f'<div class="publication-topline">'
            + (f'<span class="publication-venue">{esc(venue)}</span>' if venue else "")
            + f'<span class="publication-status">{esc(status_meta)}</span></div>'
            f"<{heading_tag}>{title_html}</{heading_tag}>"
            + (f'<p class="publication-authors">{authors_html}</p>' if authors_html else "")
            + (f'<p class="publication-scope">{esc(scope_note)}</p>' if scope_note else "")
            + actions_html
            + "</div></article>"
        )

    def render_home(self, lang: str) -> str:
        h = self.copy(lang)["home"]
        headline_lines = " ".join(f"<span>{esc(line)}</span>" for line in h["headlineLines"])
        headline = f'<span class="eyebrow">{esc(h["eyebrow"])}</span> {headline_lines}'
        hero_actions = [self.text_link(self.page_path(lang, "research"), h["primaryCta"], lang)]
        if self.projects:
            hero_actions.append(self.text_link(self.page_path(lang, "projects"), h["projectsCta"], lang))
        if self.people and h.get("peopleCta"):
            hero_actions.append(self.text_link(self.page_path(lang, "people"), h["peopleCta"], lang))
        hero_actions.append(self.text_link(self.site["githubUrl"], h["githubCta"], lang, css="text-link hero-github-link"))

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
            rows = "".join(
                self.render_project_row(p, lang, index=idx, heading_tag="h3", compact=True)
                for idx, p in enumerate(self.projects[:3], 1)
            )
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
            rows = "".join(
                self.render_publication_row(p, lang, heading_tag="h3", compact=True, include_id=False)
                for p in self.publications[:3]
            )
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
        sections = []
        for idx, theme in enumerate(self.research, 1):
            num = f"{idx:02d}"
            tid = theme["id"]
            heading_id = f"{tid}-heading"
            level_eyebrow = str(self.loc(theme, "levelEyebrow", lang) or "")
            title = str(self.loc(theme, "title", lang))
            lead_q = str(self.loc(theme, "leadQuestion", lang) or "")
            desc = str(self.loc(theme, "description", lang))
            keywords = self.loc(theme, "keywords", lang) or []

            eyebrow_html = f'<p class="eyebrow">{esc(level_eyebrow)}</p>' if level_eyebrow else ""
            q_html = f'<p class="research-core-question">{esc(lead_q)}</p>' if lead_q else ""
            kw_html = (
                f'<p class="research-focus">{esc(" · ".join(keywords))}</p>'
                if keywords
                else ""
            )

            work_links: list[str] = []
            for pslug in theme.get("featuredProjectSlugs") or []:
                proj = self.project_by_slug.get(pslug)
                if proj:
                    plabel = str(self.loc(proj, "shortTitle", lang) or self.loc(proj, "title", lang))
                    work_links.append(self.text_link(self.project_path(lang, proj["slug"]), plabel, lang))
            for pub_id in theme.get("featuredPublicationIds") or []:
                pub = self.pub_by_id.get(pub_id)
                if pub:
                    venue_short = str(self.loc(pub, "venue", lang) or pub["title"]).split("·")[0].strip()
                    work_links.append(self.text_link(f'{self.page_path(lang, "publications")}#{pub["id"]}', venue_short, lang))
            linked_projects = [p for p in self.projects if tid in (p.get("themeIds") or [])]
            if len(linked_projects) > 1:
                rel_href = f'{self.page_path(lang, "projects")}?theme={quote(tid)}'
                work_links.append(self.text_link(rel_href, r["relatedProjectsLabel"], lang))

            rel_html = f'<div class="research-related">{"".join(work_links)}</div>' if work_links else ""
            sections.append(
                f'<section class="research-item" id="{esc(tid)}" aria-labelledby="{esc(heading_id)}">'
                f'<div class="research-number" aria-hidden="true">{esc(num)}</div>'
                f'<div class="research-body">'
                f"{eyebrow_html}"
                f'<h2 id="{esc(heading_id)}">{esc(title)}</h2>'
                f"{q_html}"
                f"<p>{esc(desc)}</p>"
                f"{kw_html}{rel_html}"
                f"</div></section>"
            )

        hub_links = []
        if self.projects and r.get("allProjectsCta"):
            hub_links.append(self.text_link(self.page_path(lang, "projects"), r["allProjectsCta"], lang))
        if self.publications and r.get("allPublicationsCta"):
            hub_links.append(self.text_link(self.page_path(lang, "publications"), r["allPublicationsCta"], lang))
        if self.people and r.get("peopleCta"):
            hub_links.append(self.text_link(self.page_path(lang, "people"), r["peopleCta"], lang))
        hub_links_html = f'<div class="link-row end-note-links">{"".join(hub_links)}</div>' if hub_links else ""

        return (
            f'    <section class="page-heading">\n'
            f'      <h1>{esc(r["title"])}</h1>\n'
            f'      <p class="lead">{esc(r["lead"])}</p>\n'
            f'      <ul class="section-jumps" aria-label="{esc(r["jumpsAria"])}">{jumps}</ul>\n'
            f"    </section>\n"
            f'    <div id="research-sections">{"".join(sections)}</div>\n'
            f'    <div class="end-note"><p>{esc(r["endNote"])}</p>{hub_links_html}</div>\n'
            f'    <section class="collaboration-strip" aria-labelledby="research-collab-heading">\n'
            f'      <h2 id="research-collab-heading">{esc(r["collabHeading"])}</h2>\n'
            f'      {self.text_link(self.page_path(lang, "contact"), r["collabCta"], lang)}\n'
            f"    </section>"
        )

    def render_projects(self, lang: str) -> str:
        p = self.copy(lang)["projects"]
        filter_btns = [
            f'<button class="filter-tab" type="button" data-theme="" aria-pressed="true">{esc(p["allThemes"])}</button>'
        ]
        for theme in self.research:
            filter_btns.append(
                f'<button class="filter-tab" type="button" data-theme="{esc(theme["id"])}" aria-pressed="false">'
                f'{esc(self.loc(theme, "title", lang))}</button>'
            )
        rows = "".join(
            self.render_project_row(proj, lang, index=idx, heading_tag="h2", compact=False)
            for idx, proj in enumerate(self.projects, 1)
        )
        count_word = p["countSingular"] if len(self.projects) == 1 else p["countSuffix"]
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
        search_toggle_html = (
            f'<button class="search-toggle" id="project-search-toggle" type="button" '
            f'aria-expanded="false" aria-controls="project-search-panel">'
            f'<span>{esc(p["searchToggle"])}</span><span class="disclosure-symbol" aria-hidden="true">+</span></button>'
            if self.projects
            else ""
        )
        return (
            f'    <section class="page-heading">\n'
            f'      <div class="page-title-row">\n'
            f'        <h1>{esc(p["title"])}</h1>\n'
            f"        {search_toggle_html}\n"
            f"      </div>\n"
            f'      <p class="lead">{esc(p["lead"])}</p>\n'
            f"    </section>\n"
            f'    <div class="search-panel" id="project-search-panel" hidden>\n'
            f'      <form class="search-form" id="project-search-form" role="search">\n'
            f'        <label class="visually-hidden" for="project-search">{esc(p["searchLabel"])}</label>\n'
            f'        <div class="search-line">\n'
            f'          <input id="project-search" name="q" type="search" placeholder="{esc(p["searchPlaceholder"])}" autocomplete="off">\n'
            f'          <button class="button" type="submit">{esc(p["searchButton"])}</button>\n'
            f"        </div>\n"
            f"      </form>\n"
            f"    </div>\n"
            f'    <div class="filter-strip">\n'
            f'      <div class="filter-tabs" id="project-filters" role="group" aria-label="{esc(p["themeLegend"])}">'
            f'{"".join(filter_btns)}'
            f'<button class="text-button" id="project-reset" type="button" hidden>{esc(p["resetFilters"])}</button></div>\n'
            f'      <p id="project-count" class="results-count" role="status" aria-live="polite">{len(self.projects)} {esc(count_word)}</p>\n'
            f"    </div>\n"
            f'    <div class="project-grid" id="project-results" data-count-singular="{esc(p["countSingular"])}" data-count-suffix="{esc(p["countSuffix"])}">'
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
        status = pretty_label(str(self.loc(proj, "status", lang) or proj["status"]), lang)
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
        add_section("findings", d["findings"], self.loc(proj, "findings", lang))
        add_section("questions", d["questions"], self.loc(proj, "researchQuestions", lang))
        add_section("approach", d["approach"], self.loc(proj, "approach", lang))
        add_section("limitations", d["limitations"], self.loc(proj, "limitations", lang))

        linked_themes = [self.theme_by_id[tid] for tid in dict.fromkeys(proj.get("themeIds") or []) if tid in self.theme_by_id]
        if linked_themes and d.get("themes"):
            toc_items.append(f'<li><a href="#detail-themes">{esc(d["themes"])}</a></li>')
            tlinks = "".join(
                self.text_link(f'{self.page_path(lang, "research")}#{theme["id"]}', str(self.loc(theme, "title", lang)), lang)
                for theme in linked_themes
            )
            body_sections.append(
                f'<section class="detail-section" id="detail-themes"><h2>{esc(d["themes"])}</h2>'
                f'<div class="link-row">{tlinks}</div></section>'
            )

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

        linked_people = [self.person_by_id[pid] for pid in dict.fromkeys(proj.get("peopleIds") or []) if pid in self.person_by_id]
        linked_members = [p for p in linked_people if p.get("group") in {"member", "alumnus"}]
        linked_collabs = [p for p in linked_people if p.get("group") in {"collaborator", "advisor"}]
        if linked_members:
            toc_items.append(f'<li><a href="#detail-people">{esc(d["people"])}</a></li>')
            plinks = "".join(
                self.text_link(f'{self.page_path(lang, "people")}#{person["id"]}', person["name"], lang)
                for person in linked_members
            )
            body_sections.append(
                f'<section class="detail-section" id="detail-people"><h2>{esc(d["people"])}</h2>'
                f'<div class="link-row">{plinks}</div></section>'
            )
        if linked_collabs:
            toc_items.append(f'<li><a href="#detail-collaborators">{esc(d["collaborators"])}</a></li>')
            clinks = "".join(
                self.text_link(f'{self.page_path(lang, "people")}#{person["id"]}', person["name"], lang)
                for person in linked_collabs
            )
            body_sections.append(
                f'<section class="detail-section" id="detail-collaborators"><h2>{esc(d["collaborators"])}</h2>'
                f'<div class="link-row">{clinks}</div></section>'
            )

        linked_pubs = [self.pub_by_id[pid] for pid in (proj.get("publicationIds") or []) if pid in self.pub_by_id]
        if linked_pubs:
            toc_items.append(f'<li><a href="#detail-publications">{esc(d["publications"])}</a></li>')
            pub_rows = "".join(
                self.render_publication_row(pub, lang, heading_tag="h3", compact=True, include_id=False)
                for pub in linked_pubs
            )
            body_sections.append(
                f'<section class="detail-section" id="detail-publications"><h2>{esc(d["publications"])}</h2>'
                f'<div class="publication-list">{pub_rows}</div></section>'
            )

        contact_href = f'{self.page_path(lang, "contact")}?project={quote(proj["slug"])}'
        hero_links = [
            self.button_link(
                res["url"],
                (res.get("labelZh") if lang == "zh" and res.get("labelZh") else res.get("label")) or pretty_label(res.get("type", "Resource"), lang),
                lang,
                secondary=(i > 0),
            )
            for i, res in enumerate(resources[:2])
        ]
        hero_links.append(self.text_link(contact_href, d["contactCta"], lang))

        return (
            f'    <section class="page-heading detail-heading">\n'
            f'      <div class="detail-top-meta">'
            f'<a class="back-link" href="{esc(self.page_path(lang, "projects"))}"><span aria-hidden="true">←&nbsp;</span>{esc(d["backToProjects"])}</a>'
            f'<span class="badge">{esc(status)}</span></div>\n'
            f"      <h1>{esc(title)}</h1>\n"
            f'      <p class="lead">{esc(summary)}</p>\n'
            f'      <div class="link-row">{"".join(hero_links)}</div>\n'
            f"    </section>\n"
            f'    <div class="detail-layout">\n'
            f'      <div class="detail-content">{"".join(body_sections)}</div>\n'
            f'      <nav class="detail-nav" aria-label="{esc(d["onThisPageAria"])}">\n'
            f'        <details class="detail-toc" data-desktop-open>\n'
            f'          <summary><span>{esc(d["onThisPage"])}</span><span class="disclosure-symbol" aria-hidden="true">+</span></summary>\n'
            f'          <ul>{"".join(toc_items)}</ul>\n'
            f"        </details>\n"
            f"      </nav>\n"
            f"    </div>"
        )

    def render_directory_row(self, person: dict, gkey: str, lang: str) -> str:
        c = self.copy(lang)["people"]
        display_name = str(
            self.loc(person, "displayName", lang)
            or (f'{person["name"]} ({person["preferredName"]})' if person.get("preferredName") else person["name"])
        )
        raw_role = str(person.get("role") or "").strip()
        loc_role = str(self.loc(person, "role", lang) or "").strip()
        show_role = raw_role == "Founder" or (
            gkey == "member" and raw_role not in {"", "Team Member", "Member"}
        )
        role_html = f' <span class="person-role">{esc(loc_role)}</span>' if (show_role and loc_role) else ""

        aff_full = str(self.loc(person, "affiliation", lang) or "").strip()
        aff_short = str(self.loc(person, "affiliationShort", lang) or aff_full).strip()
        active_years = str(person.get("activeYears") or "").strip()
        if active_years and gkey == "alumnus":
            aff_short = f"{aff_short} · {active_years}" if aff_short else active_years

        if aff_short and aff_full and aff_short != aff_full:
            edu_html = (
                f'<details class="edu-disclosure">'
                f'<summary><span class="visually-hidden">{esc(c["educationLabel"])}: </span>{esc(aff_short)}</summary>'
                f'<span class="edu-full">{esc(aff_full)}</span>'
                f"</details>"
            )
        elif aff_short:
            edu_html = f'<p class="directory-affiliation"><span class="visually-hidden">{esc(c["educationLabel"])}: </span>{esc(aff_short)}</p>'
        else:
            edu_html = ""

        parts = [part for part in person["name"].split() if part]
        default_initials = (
            (parts[0][0] + parts[-1][0]).upper()
            if len(parts) >= 2
            else "".join(p[0] for p in parts)[:2].upper()
        )
        initials = str(person.get("initials") or default_initials).upper()

        if person.get("avatarUrl"):
            portrait_html = (
                f'<img class="person-avatar" src="{esc(person["avatarUrl"])}" '
                f'width="48" height="48" alt="{esc(display_name)} — {esc(self.site["name"])}">'
            )
        else:
            portrait_html = (
                f'<div class="initials-portrait" aria-hidden="true">'
                f'<span class="initials">{esc(initials)}</span>'
                f"</div>"
            )

        gmeta = c["groups"][gkey]
        position = str(self.loc(person, "position", lang) or "").strip()
        if position:
            bg_parts = [
                f'<span class="bg-segment">{esc(seg.strip())}</span>'
                for seg in position.split("·")
                if seg.strip()
            ]
            bg_body = " · ".join(bg_parts)
            bg_html = f'<div class="directory-background"><span class="visually-hidden">{esc(gmeta["colBg"])}: </span>{bg_body}</div>'
        else:
            bg_html = ""

        rec_links = self.directory_links.get(person["id"], {"projects": [], "papers": []})
        work_anchors: list[str] = []
        active_projects = [
            proj for proj in rec_links["projects"]
            if str(proj.get("status") or "").lower() not in {"completed", "archived"}
        ] if gkey == "member" else rec_links["projects"]
        for proj in active_projects:
            plabel = str(self.loc(proj, "navLabel", lang) or self.loc(proj, "shortTitle", lang) or self.loc(proj, "title", lang))
            work_anchors.append(self.text_link(self.project_path(lang, proj["slug"]), plabel, lang))
        for paper in rec_links["papers"]:
            yr = str(paper.get("year") or "")
            nav_lbl = self.loc(paper, "navLabel", lang)
            if nav_lbl:
                plabel = str(nav_lbl)
            else:
                venue_head = str(self.loc(paper, "venue", lang) or paper["title"]).split("·")[0].strip()
                plabel = f"{venue_head} ({yr})" if (yr and yr not in venue_head) else venue_head
            work_anchors.append(self.text_link(f'{self.page_path(lang, "publications")}#{paper["id"]}', plabel, lang))

        work_html = ""
        if work_anchors:
            if len(work_anchors) <= 3:
                inner_work = "".join(work_anchors)
            else:
                visible_work = "".join(work_anchors[:3])
                extra_work = "".join(work_anchors[3:])
                inner_work = (
                    f"{visible_work}"
                    f'<details class="work-more"><summary>+{len(work_anchors) - 3} {esc(c["moreWorkLabel"])}</summary>'
                    f'<div class="work-more-list">{extra_work}</div></details>'
                )
            work_html = f'<div class="directory-work"><span class="visually-hidden">{esc(gmeta["colWork"])}: </span>{inner_work}</div>'

        ext_links: list[str] = []
        link_order = ("website", "openreview", "scholar", "github", "orcid")
        person_links = person.get("links") or {}
        ordered_keys = [k for k in link_order if k in person_links] + [k for k in person_links if k not in link_order]
        for key in ordered_keys:
            url = person_links.get(key)
            if url:
                ext_links.append(self.text_link(url, pretty_label(key, lang), lang))
        links_html = (
            f'<div class="directory-links"><span class="visually-hidden">{esc(c["profilesLabel"])}: </span>{"".join(ext_links)}</div>'
            if ext_links
            else ""
        )

        return (
            f'<article class="directory-row" id="{esc(person["id"])}">'
            f'<div class="directory-identity">{portrait_html}<div><h3>{esc(display_name)}{role_html}</h3>{edu_html}</div></div>'
            f"{bg_html}{work_html}{links_html}"
            f"</article>"
        )

    def render_people(self, lang: str) -> str:
        c = self.copy(lang)["people"]
        header_cta_label = c["discussCta"] if self.site.get("email") else c["contactOptionsCta"]
        header_cta = self.text_link(self.page_path(lang, "contact"), header_cta_label, lang)

        jumps_html = ""
        if len(self.directory_groups) >= 2:
            jitems = []
            for gkey, rows in self.directory_groups.items():
                anchor = GROUP_ANCHORS[gkey]
                gmeta = c["groups"][gkey]
                jitems.append(
                    f'<li><a href="#{esc(anchor)}">{esc(gmeta["jump"])}&nbsp;<span class="directory-count">{len(rows):02d}</span></a></li>'
                )
            jumps_html = f'<ul class="section-jumps directory-jumps" aria-label="{esc(c["jumpsAria"])}">{"".join(jitems)}</ul>\n'

        if not self.directory_groups:
            body_html = (
                f'<div id="people-list">'
                + self.render_empty_state(
                    c["emptyTitle"],
                    c["emptyBody"],
                    self.copy(lang)["projects"]["emptyCta"],
                    self.page_path(lang, "research"),
                    lang=lang,
                )
                + "</div>"
            )
        else:
            group_sections: list[str] = []
            for gkey, rows in self.directory_groups.items():
                anchor = GROUP_ANCHORS[gkey]
                gmeta = c["groups"][gkey]
                rows_html = "".join(self.render_directory_row(person, gkey, lang) for person in rows)
                group_sections.append(
                    f'<section class="directory-group" id="{esc(anchor)}" aria-labelledby="{esc(anchor)}-heading">'
                    f'<div class="directory-group-header">'
                    f'<h2 id="{esc(anchor)}-heading">{esc(gmeta["heading"])} <span class="directory-count">{len(rows):02d}</span></h2>'
                    f"</div>"
                    f'<div class="directory">'
                    f'<div class="directory-head" aria-hidden="true">'
                    f'<span>{esc(gmeta["colName"])}</span>'
                    f'<span>{esc(gmeta["colBg"])}</span>'
                    f'<span>{esc(gmeta["colWork"])}</span>'
                    f'<span>{esc(gmeta["colLinks"])}</span>'
                    f"</div>"
                    f"{rows_html}"
                    f"</div></section>"
                )
            note_html = f'\n    <p class="content-note directory-note">{esc(c["affiliationNote"])}</p>' if c.get("affiliationNote") else ""
            explore_links = []
            if c.get("exploreResearchCta"):
                explore_links.append(self.text_link(self.page_path(lang, "research"), c["exploreResearchCta"], lang))
            if self.projects and c.get("exploreProjectsCta"):
                explore_links.append(self.text_link(self.page_path(lang, "projects"), c["exploreProjectsCta"], lang))
            if self.publications and c.get("explorePublicationsCta"):
                explore_links.append(self.text_link(self.page_path(lang, "publications"), c["explorePublicationsCta"], lang))
            explore_html = f'\n    <div class="link-row">{"".join(explore_links)}</div>' if explore_links else ""
            body_html = f'<div id="people-list">{"".join(group_sections)}</div>{note_html}{explore_html}'

        lead_block = (
            f'      <div class="page-lead-row">\n'
            f'        <p class="lead">{esc(c["lead"])}</p>\n'
            f"        {jumps_html.strip()}\n"
            f"      </div>\n"
            if jumps_html
            else f'      <p class="lead">{esc(c["lead"])}</p>\n'
        )
        return (
            f'    <section class="page-heading">\n'
            f'      <div class="page-title-row">\n'
            f'        <h1>{esc(c["title"])}</h1>\n'
            f"        {header_cta}\n"
            f"      </div>\n"
            f"{lead_block}"
            f"    </section>\n"
            f"    {body_html}"
        )

    def render_publications(self, lang: str) -> str:
        c = self.copy(lang)["publications"]
        distinct_types = {p.get("type") for p in self.publications if p.get("type")}
        single_type = len(distinct_types) <= 1

        if len(self.publications) > 0 and distinct_types == {"workshop"}:
            count_word = c["workshopCountSingular"] if len(self.publications) == 1 else c["workshopCountSuffix"]
        else:
            count_word = c["countSingular"] if len(self.publications) == 1 else c["countSuffix"]

        present_types = {""} | distinct_types
        type_btns = []
        for idx, (tval, tlabel) in enumerate(c["types"]):
            if tval and tval not in present_types:
                continue
            pressed = "true" if idx == 0 else "false"
            type_btns.append(
                f'<button class="filter-tab" type="button" data-type="{esc(tval)}" aria-pressed="{pressed}">{esc(tlabel)}</button>'
            )

        lab_pubs = [p for p in self.publications if p.get("scope") == "lab-work"]
        prior_pubs = [p for p in self.publications if p.get("scope") == "member-prior-work"]
        groups_html = ""
        if lab_pubs:
            lab_item_heading = "h3" if prior_pubs else "h2"
            rows = "".join(
                self.render_publication_row(item, lang, heading_tag=lab_item_heading, compact=False, include_id=True)
                for item in lab_pubs
            )
            heading = f'<h2 class="publication-group-heading">{esc(c["labWorkHeading"])}</h2>' if prior_pubs else ""
            groups_html += f'<div data-publication-group="lab-work">{heading}<div class="publication-list">{rows}</div></div>'
        if prior_pubs:
            rows = "".join(
                self.render_publication_row(item, lang, heading_tag="h3", compact=False, include_id=True)
                for item in prior_pubs
            )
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

        filter_attr = " hidden" if single_type else ""
        return (
            f'    <section class="page-heading">\n'
            f'      <div class="page-title-row">\n'
            f'        <h1>{esc(c["title"])}</h1>\n'
            f'        <p id="publication-count" class="results-count" role="status" aria-live="polite">{len(self.publications)} {esc(count_word)}</p>\n'
            f"      </div>\n"
            f'      <p class="lead">{esc(c["lead"])}</p>\n'
            f"    </section>\n"
            f'    <div class="filter-strip" id="publication-filter-strip"{filter_attr}>\n'
            f'      <div class="filter-tabs" id="publication-filters" role="group" aria-label="{esc(c["typeLegend"])}">'
            f'{"".join(type_btns)}'
            f'<button class="text-button" id="publication-reset" type="button" hidden>{esc(c["resetFilters"])}</button></div>\n'
            f"    </div>\n"
            f'    <div id="publication-results" data-count-singular="{esc(c["countSingular"])}" data-count-suffix="{esc(c["countSuffix"])}">'
            f"{groups_html}{empty_default}{empty_nomatch}</div>\n"
            f'    <p class="content-note">{esc(c["contentNote"])}</p>'
        )

    def render_contact(self, lang: str) -> str:
        c = self.copy(lang)["contact"]
        project_map = {
            proj["slug"]: str(self.loc(proj, "shortTitle", lang) or self.loc(proj, "title", lang))
            for proj in self.projects
        }
        project_map_json = json.dumps(project_map, ensure_ascii=False)

        if self.site.get("email"):
            mailto = "mailto:" + quote(self.site["email"], safe="@.+-")
            primary_action = (
                f'<div class="contact-actions">'
                f'{self.button_link(mailto, c["emailButton"], lang)}'
                f'{self.text_link(self.site["githubUrl"], c["githubButton"], lang)}'
                f"</div>"
                f'<p class="contact-email-addr"><a href="{esc(mailto)}">{esc(self.site["email"])}</a></p>'
            )
        else:
            primary_action = (
                f'<div class="contact-actions">'
                f'{self.button_link(self.site["githubUrl"], c["githubButton"], lang, aria_label=c["githubButtonAria"])}'
                f"</div>"
                f'<p class="contact-scope-note">{esc(c["githubScopeNote"])}</p>'
            )

        explore_items: list[str] = []
        for proj in self.projects:
            ptitle = str(self.loc(proj, "shortTitle", lang) or self.loc(proj, "title", lang))
            explore_items.append(
                f'<li><a href="{esc(self.project_path(lang, proj["slug"]))}">'
                f'<span>{esc(ptitle)}</span><span aria-hidden="true">→</span></a></li>'
            )
        for t in self.research:
            explore_items.append(
                f'<li><a href="{esc(self.page_path(lang, "research") + "#" + t["id"])}">'
                f'<span>{esc(self.loc(t, "title", lang))}</span><span aria-hidden="true">→</span></a></li>'
            )

        return (
            f'    <section class="page-heading">\n'
            f'      <h1>{esc(c["title"])}</h1>\n'
            f"    </section>\n"
            f'    <div class="contact-grid">\n'
            f'      <section class="contact-primary" aria-labelledby="contact-collab-heading">\n'
            f'        <p class="contact-project-banner" id="contact-project-context" '
            f'data-prefix="{esc(c["projectContextPrefix"])}" data-projects="{esc(project_map_json)}" hidden></p>\n'
            f'        <h2 id="contact-collab-heading">{esc(c["collabHeading"])}</h2>\n'
            f'        <p>{esc(c["collabBody"])}</p>\n'
            f"        {primary_action}\n"
            f'        <p class="contact-technical-note">{esc(c["technicalNote"])}</p>\n'
            f"      </section>\n"
            f'      <section class="contact-explore" aria-labelledby="contact-explore-heading">\n'
            f'        <h2 class="mini-heading" id="contact-explore-heading">{esc(c["exploreHeading"])}</h2>\n'
            f'        <ul class="contact-themes">{"".join(explore_items)}</ul>\n'
            f"      </section>\n"
            f"    </div>"
        )

    def render_404(self, lang: str = "en") -> str:
        c = self.copy(lang)["notFound"]
        primary_home = self.page_path(lang, "home")
        other_home = self.page_path("zh" if lang == "en" else "en", "home")
        return (
            f'    <section class="error-page">\n'
            f'      <p class="error-code">{esc(c["code"])}</p>\n'
            f'      <h1>{esc(c["title"])}</h1>\n'
            f'      <p class="lead">{esc(c["lead"])}</p>\n'
            f'      <p class="error-secondary" lang="{"zh-CN" if lang == "en" else "en"}">{esc(c["leadSecondary"])}</p>\n'
            f'      <div class="link-row">\n'
            f'        {self.button_link(primary_home, c["homeCta"], lang)}\n'
            f'        {self.button_link(other_home, c["zhHomeCta"], lang, secondary=True)}\n'
            f'        {self.text_link(self.page_path(lang, "research"), c["researchCta"], lang)}\n'
            f"      </div>\n"
            f"    </section>"
        )

    def build_person_schema(self, person: dict, lang: str) -> dict:
        en_people_url = self.absolute(self.page_path("en", "people"))
        local_people_url = self.absolute(self.page_path(lang, "people"))
        org_id = f'{self.absolute(self.page_path("en", "home"))}#organization'
        person_links = person.get("links") or {}
        same_as = [url for url in person_links.values() if isinstance(url, str) and url.strip()]
        primary_url = person_links.get("website") or f'{local_people_url}#{person["id"]}'

        node: dict[str, object] = {
            "@type": "Person",
            "@id": f'{en_people_url}#{person["id"]}',
            "name": person["name"],
            "url": primary_url,
            "jobTitle": str(self.loc(person, "role", lang) or person["role"]),
        }
        position = str(self.loc(person, "position", lang) or "").strip()
        if position:
            node["description"] = position
        if person.get("group") == "member":
            node["memberOf"] = {"@id": org_id}
        aff_raw = str(self.loc(person, "affiliation", lang) or "").strip()
        if aff_raw:
            aff_items = [
                {"@type": "EducationalOrganization", "name": seg.strip()}
                for seg in aff_raw.split("·")
                if seg.strip()
            ]
            if aff_items:
                node["affiliation"] = aff_items[0] if len(aff_items) == 1 else aff_items
        if person.get("avatarUrl"):
            node["image"] = person["avatarUrl"]
        if same_as:
            node["sameAs"] = same_as
        return node

    def build_scholarly_article_schema(self, item: dict, lang: str) -> dict:
        en_pubs_url = self.absolute(self.page_path("en", "publications"))
        local_pubs_url = self.absolute(self.page_path(lang, "publications"))
        en_people_url = self.absolute(self.page_path("en", "people"))
        org_id = f'{self.absolute(self.page_path("en", "home"))}#organization'

        authors_schema: list[dict[str, object]] = []
        for author in item.get("authors") or []:
            if isinstance(author, dict):
                a_node: dict[str, object] = {"@type": "Person", "name": author["name"]}
                apid = author.get("personId")
                if apid and apid in self.person_by_id:
                    person = self.person_by_id[apid]
                    a_node["@id"] = f"{en_people_url}#{apid}"
                    p_web = (person.get("links") or {}).get("website")
                    a_node["url"] = p_web or f'{self.absolute(self.page_path(lang, "people"))}#{apid}'
                authors_schema.append(a_node)
            else:
                authors_schema.append({"@type": "Person", "name": str(author)})

        links_obj = item.get("links") or {}
        primary_url = (
            links_obj.get("paper")
            or links_obj.get("doi")
            or links_obj.get("openreview")
            or f'{local_pubs_url}#{item["id"]}'
        )
        same_as = [
            links_obj[k]
            for k in ("paper", "openreview", "doi", "code")
            if isinstance(links_obj.get(k), str) and links_obj[k].strip()
        ]

        title = str(self.loc(item, "title", lang))
        article: dict[str, object] = {
            "@type": "ScholarlyArticle",
            "@id": f'{en_pubs_url}#{item["id"]}',
            "headline": title,
            "name": title,
            "author": authors_schema,
            "inLanguage": "en",
            "url": primary_url,
        }
        if item.get("year"):
            article["datePublished"] = str(item["year"])
        venue = str(self.loc(item, "venue", lang) or "").strip()
        if venue:
            article["isPartOf"] = {"@type": "CreativeWork", "name": venue}
        summary = str(self.loc(item, "summary", lang) or "").strip()
        if summary:
            article["abstract"] = summary
            article["description"] = summary
        if links_obj.get("pdf"):
            article["encoding"] = {
                "@type": "MediaObject",
                "contentUrl": links_obj["pdf"],
                "encodingFormat": "application/pdf",
            }
        if item.get("scope") == "lab-work":
            article["sourceOrganization"] = {"@id": org_id}
        theme_keywords = [self.theme_title(tid, lang) for tid in (item.get("themeIds") or []) if tid in self.theme_by_id]
        if theme_keywords:
            article["keywords"] = theme_keywords
        if same_as:
            article["sameAs"] = same_as
        return article

    def build_structured_data(
        self,
        lang: str,
        page_id: str,
        route_slug: str,
        canonical: str,
        page_title: str,
        description: str,
        is_404: bool = False,
        project: dict | None = None,
    ) -> dict:
        c = self.copy(lang)
        en_home_url = self.absolute(self.page_path("en", "home"))
        local_home_url = self.absolute(self.page_path(lang, "home"))
        en_people_url = self.absolute(self.page_path("en", "people"))
        en_pubs_url = self.absolute(self.page_path("en", "publications"))
        org_id = f"{en_home_url}#organization"
        website_id = f"{en_home_url}#website"
        logo_url = self.absolute(f"{self.base}/assets/brand/mark-black-1024.png")
        og_image_url = (
            self.absolute(f'{self.base}/{self.site["socialImage"].lstrip("/")}')
            if self.site.get("socialImage")
            else logo_url
        )

        org_node: dict[str, object] = {
            "@type": ["Organization", "ResearchOrganization"],
            "@id": org_id,
            "name": self.site["name"],
            "url": en_home_url,
            "logo": {
                "@type": "ImageObject",
                "url": logo_url,
                "width": 1024,
                "height": 1024,
            },
            "sameAs": [self.site["githubUrl"]],
            "description": c["siteDescription"],
        }
        if self.site.get("shortName"):
            org_node["alternateName"] = self.site["shortName"]
        if self.site.get("email"):
            org_node["email"] = self.site["email"]

        if is_404:
            return {
                "@context": "https://schema.org",
                "@graph": [
                    org_node,
                    {
                        "@type": "WebPage",
                        "@id": canonical,
                        "url": canonical,
                        "name": page_title,
                        "inLanguage": c["htmlLang"],
                        "about": {"@id": org_id},
                    },
                ],
            }

        if page_id == "home":
            org_node["image"] = og_image_url
            seo_keywords = (self.site.get("seo") or {}).get("keywords") or []
            if seo_keywords:
                org_node["knowsAbout"] = seo_keywords
            founders = [p for p in self.people if p.get("group") == "member" and p.get("role") == "Founder"]
            if founders:
                f_person = founders[0]
                f_url = (f_person.get("links") or {}).get("website") or f'{self.absolute(self.page_path(lang, "people"))}#{f_person["id"]}'
                org_node["founder"] = {
                    "@type": "Person",
                    "@id": f'{en_people_url}#{f_person["id"]}',
                    "name": f_person["name"],
                    "url": f_url,
                }
            members = [
                {
                    "@type": "Person",
                    "@id": f'{en_people_url}#{m["id"]}',
                    "name": m["name"],
                }
                for m in self.people
                if m.get("group") == "member"
            ]
            if members:
                org_node["member"] = members

            website_node = {
                "@type": "WebSite",
                "@id": website_id,
                "name": self.site["name"],
                "alternateName": self.site.get("shortName") or "AEL",
                "url": en_home_url,
                "description": c["siteDescription"],
                "inLanguage": ["en", "zh-CN"],
                "publisher": {"@id": org_id},
            }
            webpage_node = {
                "@type": "WebPage",
                "@id": canonical,
                "url": canonical,
                "name": page_title,
                "description": description,
                "inLanguage": c["htmlLang"],
                "isPartOf": {"@id": website_id},
                "about": {"@id": org_id},
            }
            return {"@context": "https://schema.org", "@graph": [org_node, website_node, webpage_node]}

        home_crumb_name = "首页" if lang == "zh" else "Home"
        crumbs: list[dict[str, object]] = [
            {"@type": "ListItem", "position": 1, "name": home_crumb_name, "item": local_home_url}
        ]
        if page_id == "project-detail" and project is not None:
            crumbs.append(
                {
                    "@type": "ListItem",
                    "position": 2,
                    "name": c["projects"]["title"],
                    "item": self.absolute(self.page_path(lang, "projects")),
                }
            )
            crumbs.append(
                {
                    "@type": "ListItem",
                    "position": 3,
                    "name": str(self.loc(project, "shortTitle", lang) or self.loc(project, "title", lang)),
                    "item": canonical,
                }
            )
        else:
            sec_title = c.get(page_id, {}).get("title") or self.site["name"]
            crumbs.append({"@type": "ListItem", "position": 2, "name": sec_title, "item": canonical})

        breadcrumb_node = {
            "@type": "BreadcrumbList",
            "@id": f"{canonical}#breadcrumb",
            "itemListElement": crumbs,
        }

        page_schema_type = "ContactPage" if page_id == "contact" else ("WebPage" if page_id == "project-detail" else "CollectionPage")
        webpage_node = {
            "@type": page_schema_type,
            "@id": canonical,
            "url": canonical,
            "name": page_title,
            "description": description,
            "inLanguage": c["htmlLang"],
            "isPartOf": {"@id": website_id},
            "about": {"@id": org_id},
            "breadcrumb": {"@id": f"{canonical}#breadcrumb"},
        }
        graph: list[dict[str, object]] = [org_node, webpage_node, breadcrumb_node]

        if page_id == "people":
            person_nodes = [self.build_person_schema(p, lang) for p in self.people]
            webpage_node["mainEntity"] = {
                "@type": "ItemList",
                "numberOfItems": len(person_nodes),
                "itemListElement": [
                    {"@type": "ListItem", "position": idx, "item": {"@id": pnode["@id"]}}
                    for idx, pnode in enumerate(person_nodes, 1)
                ],
            }
            graph.extend(person_nodes)
        elif page_id == "publications":
            pub_nodes = [self.build_scholarly_article_schema(item, lang) for item in self.publications]
            webpage_node["mainEntity"] = {
                "@type": "ItemList",
                "numberOfItems": len(pub_nodes),
                "itemListElement": [
                    {"@type": "ListItem", "position": idx, "item": {"@id": anode["@id"]}}
                    for idx, anode in enumerate(pub_nodes, 1)
                ],
            }
            graph.extend(pub_nodes)
        elif page_id == "project-detail" and project is not None:
            en_proj_url = self.absolute(self.project_path("en", project["slug"]))
            proj_node: dict[str, object] = {
                "@type": "ResearchProject",
                "@id": f"{en_proj_url}#project",
                "name": str(self.loc(project, "title", lang)),
                "description": str(self.loc(project, "summary", lang)),
                "url": canonical,
            }
            if project.get("scope") == "lab-work":
                proj_node["parentOrganization"] = {"@id": org_id}
            linked_pids = [pid for pid in dict.fromkeys(project.get("peopleIds") or []) if pid in self.person_by_id]
            proj_members = [
                {"@type": "Person", "@id": f"{en_people_url}#{pid}", "name": self.person_by_id[pid]["name"]}
                for pid in linked_pids
                if self.person_by_id[pid].get("group") == "member"
            ]
            proj_contributors = [
                {"@type": "Person", "@id": f"{en_people_url}#{pid}", "name": self.person_by_id[pid]["name"]}
                for pid in linked_pids
                if self.person_by_id[pid].get("group") != "member"
            ]
            if proj_members:
                proj_node["member"] = proj_members
            if proj_contributors:
                proj_node["contributor"] = proj_contributors
            linked_pubs = [
                {"@type": "ScholarlyArticle", "@id": f"{en_pubs_url}#{pub_id}", "name": str(self.loc(self.pub_by_id[pub_id], "title", lang))}
                for pub_id in (project.get("publicationIds") or [])
                if pub_id in self.pub_by_id
            ]
            if linked_pubs:
                proj_node["subjectOf"] = linked_pubs
            theme_kws = [self.theme_title(tid, lang) for tid in (project.get("themeIds") or []) if tid in self.theme_by_id]
            if theme_kws:
                proj_node["keywords"] = theme_kws
            webpage_node["mainEntity"] = {"@id": proj_node["@id"]}
            graph.append(proj_node)

        return {"@context": "https://schema.org", "@graph": graph}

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
        project: dict | None = None,
    ) -> str:
        c = self.copy(lang)
        other = "zh" if lang == "en" else "en"
        alternate_html_lang = self.copy(other)["htmlLang"]

        if is_404:
            canonical_path = f"{self.base}/zh/404.html" if lang == "zh" else f"{self.base}/404.html"
        else:
            canonical_path = self.page_path(lang, route_slug)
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
            og_locale_alternate_meta = ""
            language_url = f"{self.base}/404.html" if lang == "zh" else f"{self.base}/zh/404.html"
        else:
            alternates = "\n  ".join(
                f'<link rel="alternate" hreflang="{esc(self.copy(l)["htmlLang"])}" href="{esc(self.absolute(self.page_path(l, route_slug)))}">'
                for l in LANGUAGES
            ) + f'\n  <link rel="alternate" hreflang="x-default" href="{esc(self.absolute(self.page_path("en", route_slug)))}">'
            og_locale_alternate_meta = f'\n  <meta property="og:locale:alternate" content="{esc(self.copy(other)["ogLocale"])}">'
            language_url = self.page_path(other, route_slug)

        seo_copy = c.get("seo") or {}
        brand_logo_alt = str(seo_copy.get("brandLogoAlt") or self.site["name"])
        social_image_alt = str(seo_copy.get("socialImageAlt") or self.site["name"])

        gsc_tokens = parse_google_verification_tokens((self.site.get("seo") or {}).get("googleSiteVerification"))
        google_verification_meta = "".join(
            f'\n  <meta name="google-site-verification" content="{esc(tok)}">'
            for tok in gsc_tokens
        )

        social_image_meta = ""
        twitter_image_alt_meta = ""
        if self.site.get("socialImage"):
            image_url = self.absolute(f'{self.base}/{self.site["socialImage"].lstrip("/")}')
            social_image_meta = (
                f'<meta property="og:image" content="{esc(image_url)}">'
                f'<meta property="og:image:type" content="image/png">'
                f'<meta property="og:image:width" content="1200">'
                f'<meta property="og:image:height" content="630">'
                f'<meta property="og:image:alt" content="{esc(social_image_alt)}">'
                f'<meta name="twitter:image" content="{esc(image_url)}">'
            )
            twitter_image_alt_meta = f'\n  <meta name="twitter:image:alt" content="{esc(social_image_alt)}">'

        contact_email_link = ""
        if self.site.get("email"):
            mailto = "mailto:" + quote(self.site["email"], safe="@.+-")
            contact_email_link = f'<a href="{esc(mailto)}">{esc(self.site["email"])}</a>'

        structured = self.build_structured_data(
            lang=lang,
            page_id=page_id,
            route_slug=route_slug,
            canonical=canonical,
            page_title=page_title,
            description=description,
            is_404=is_404,
            project=project,
        )

        asset_base_escaped = esc(f"{self.base}/assets")
        extra_head = ""
        if page_id == "home":
            extra_head = (
                f'\n  <link rel="stylesheet" href="{asset_base_escaped}/agent-network/agent-network.css">'
                f'\n  <script defer src="{asset_base_escaped}/agent-network/agent-network.js"></script>'
            )

        # Deduplicate institutional disclaimer on /people/, where it sits directly below the directory
        footer_note_text = "" if page_id == "people" else esc(c["footerNote"])

        return self.template.substitute(
            html_lang=esc(c["htmlLang"]),
            page_title=esc(page_title),
            description=esc(description),
            robots="noindex,follow" if is_404 else "index,follow",
            google_verification_meta=google_verification_meta,
            canonical=esc(canonical),
            alternates=alternates,
            lab_name=esc(self.site["name"]),
            brand_logo_alt=esc(brand_logo_alt),
            og_locale=esc(c["ogLocale"]),
            og_locale_alternate_meta=og_locale_alternate_meta,
            social_image_meta=social_image_meta,
            twitter_card="summary_large_image" if social_image_meta else "summary",
            twitter_image_alt_meta=twitter_image_alt_meta,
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
            footer_note=footer_note_text,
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
        for child in output.iterdir():
            if child.is_dir() and not child.is_symlink():
                shutil.rmtree(child)
            else:
                child.unlink()
    else:
        output.mkdir(parents=True)
    (output / MARKER).write_text("Generated by Agent Ecology Lab build.py. Do not edit manually.\n", encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", default="dist", help="Generated output directory inside the repository")
    parser.add_argument("--site-url", help="Override siteOrigin, e.g. http://127.0.0.1:8765")
    parser.add_argument("--base-path", help="Override URL basePath prefix, e.g. /lab-preview")
    parser.add_argument("--google-site-verification", help="Override Google Search Console HTML verification token")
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
    if args.google_site_verification is not None:
        site.setdefault("seo", {})["googleSiteVerification"] = args.google_site_verification

    validate_data(site, research, people, projects, publications)
    builder = SiteBuilder(site, research, people, projects, publications)

    output = Path(args.output)
    if not output.is_absolute():
        output = ROOT / output
    prepare_output(output)
    output = output.resolve()

    shutil.copytree(
        SOURCE_DIR / "assets",
        output / "assets",
        ignore=shutil.ignore_patterns("*.py", "__pycache__", ".DS_Store"),
    )

    title_sep = str((site.get("seo") or {}).get("titleSeparator") or "|").strip() or "|"
    sitemap_entries: list[tuple[str, str]] = []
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
        seo_pages = (c.get("seo") or {}).get("pages") or {}
        for slug in MAIN_PAGES:
            page_seo = seo_pages.get(slug) or {}
            if slug == "home":
                title = str(page_seo.get("title") or f'{site["name"]} {title_sep} AI Agent Research')
                desc = str(page_seo.get("description") or c["siteDescription"])
                active = None
            else:
                sec = c[slug]
                title = str(page_seo.get("title") or f'{sec["title"]} {title_sep} {site["name"]}')
                desc = str(page_seo.get("description") or sec.get("lead") or sec.get("collabBody") or c["siteDescription"])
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
            sitemap_entries.append((lang, slug))

        for proj in builder.projects:
            p_title = str(builder.loc(proj, "title", lang))
            p_summary = str(builder.loc(proj, "summary", lang))
            if site["name"] in p_summary:
                p_desc = p_summary
            elif lang == "zh":
                p_desc = f'{site["name"]} 研究项目：{p_summary}'
            else:
                p_desc = f'{p_summary} Research project at {site["name"]}.'
            route_slug = f'projects/{proj["slug"]}'
            html_out = builder.wrap_page(
                lang=lang,
                page_id="project-detail",
                route_slug=route_slug,
                page_title=f'{p_title} {title_sep} {site["name"]}',
                description=p_desc,
                body_html=builder.render_project_detail(proj, lang),
                active_nav="projects",
                project=proj,
            )
            rel_dir = ("zh/" if lang == "zh" else "") + f"{route_slug}/"
            dest = output / rel_dir / "index.html"
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(html_out, encoding="utf-8")
            sitemap_entries.append((lang, route_slug))

    not_found_en = builder.wrap_page(
        lang="en",
        page_id="404",
        route_slug="404",
        page_title=f'Page not found {title_sep} {site["name"]}',
        description=builder.copy("en")["notFound"]["lead"],
        body_html=builder.render_404("en"),
        active_nav=None,
        is_404=True,
    )
    (output / "404.html").write_text(not_found_en, encoding="utf-8")

    not_found_zh = builder.wrap_page(
        lang="zh",
        page_id="404",
        route_slug="zh/404",
        page_title=f'未找到该页面 {title_sep} {site["name"]}',
        description=builder.copy("zh")["notFound"]["lead"],
        body_html=builder.render_404("zh"),
        active_nav=None,
        is_404=True,
    )
    (output / "zh").mkdir(parents=True, exist_ok=True)
    (output / "zh" / "404.html").write_text(not_found_zh, encoding="utf-8")

    lastmod = detect_git_lastmod()
    lastmod_xml = f"\n    <lastmod>{esc(lastmod)}</lastmod>" if lastmod else ""
    url_blocks: list[str] = []
    for _lang, route_slug in sitemap_entries:
        loc_url = builder.absolute(builder.page_path(_lang, route_slug))
        en_alt = builder.absolute(builder.page_path("en", route_slug))
        zh_alt = builder.absolute(builder.page_path("zh", route_slug))
        url_blocks.append(
            "  <url>\n"
            f"    <loc>{esc(loc_url)}</loc>{lastmod_xml}\n"
            f'    <xhtml:link rel="alternate" hreflang="en" href="{esc(en_alt)}"/>\n'
            f'    <xhtml:link rel="alternate" hreflang="zh-CN" href="{esc(zh_alt)}"/>\n'
            f'    <xhtml:link rel="alternate" hreflang="x-default" href="{esc(en_alt)}"/>\n'
            "  </url>"
        )

    sitemap_xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n'
        '        xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'
        + "\n".join(url_blocks)
        + "\n</urlset>\n"
    )
    (output / "sitemap.xml").write_text(sitemap_xml, encoding="utf-8")
    sitemap_abs_url = builder.absolute(builder.base + "/sitemap.xml")
    (output / "robots.txt").write_text(
        f"User-agent: *\nAllow: /\n\nUser-agent: Googlebot\nAllow: /\n\nSitemap: {sitemap_abs_url}\n",
        encoding="utf-8",
    )
    (output / ".nojekyll").write_text("", encoding="utf-8")

    print(f"Built {len(sitemap_entries)} indexable bilingual pages + 404.html + zh/404.html in {output}")
    print(f"Canonical site: {builder.absolute(builder.base + '/')}")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, TypeError, OSError) as err:
        raise SystemExit(f"Build failed: {err}") from err
