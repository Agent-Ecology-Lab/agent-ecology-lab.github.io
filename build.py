#!/usr/bin/env python3
"""Build the Agent Ecology Lab static website using only the Python 3 standard library.

Reads structured JSON data from data/*.json, validates public publishing, directory groups,
and example-isolation contracts, pre-renders semantic bilingual HTML (English root + /zh/
Chinese counterpart) in the Warm Paper & Etched Teal design system, and emits dist/ ready
for GitHub Pages.
"""

from __future__ import annotations

import argparse
from base64 import b64encode
from hashlib import sha256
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
MAIN_PAGES = ("home", "research", "projects", "people", "publications", "contact", "logo")
LANGUAGES = ("en", "zh")
MARKER = ".ael-generated"
PUBLIC_SCOPES = {"lab-work", "member-prior-work"}
PUB_TYPES = {"preprint", "conference", "workshop", "journal"}
RESEARCH_AREAS = ("micro", "meso", "macro")
RESPONSIBILITIES = ("lab-lead", "researcher", "coordinator")
NEWS_ICONS = {"anthropic", "microsoft", "deepmind", "google"}
GROUP_ANCHORS = {
    "member": "members",
    "advisor": "advisors",
    "collaborator": "collaborators",
    "alumnus": "alumni",
}

BOOK_SVG = (
    '<svg class="icon book" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" '
    'stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'
    '<path d="M12 6C9 4 6 3.5 2 4.6v14c3.4-1.1 7-.7 10 1.4 3-2.1 6.6-2.5 10-1.4v-14C18 3.5 15 4 12 6Zm0 0v14"/>'
    "</svg>"
)

WORKSHOP_SVG = (
    '<svg class="icon workshop" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" '
    'stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'
    '<path d="M12 2.75 20 7.38v9.24L12 21.25 4 16.62V7.38Z"/>'
    '<path d="M10.35 8.85 15.8 12l-5.45 3.15Z"/>'
    "</svg>"
)


def agent_logo_svg(css_class: str = "agent-logo-icon") -> str:
    """Official AEL Six-Dot Regular Octahedron mark with live online emerald pulse on the 3 primary foreground nodes."""
    return (
        f'<svg class="{esc(css_class)}" viewBox="0 0 64 64" aria-hidden="true" fill="none">'
        '<g class="ael-logo-edges" stroke="currentColor" stroke-width="1.25" stroke-opacity="0.2" stroke-linecap="round">'
        '<path d="M39.46 19.02 44.57 21.97"/><path d="M48.65 29.05v5.9"/>'
        '<path d="M41.2 47.86 36.09 50.81"/><path d="M27.91 50.81 22.8 47.86"/>'
        '<path d="M15.35 34.95v-5.9"/><path d="M19.43 21.97 24.54 19.02"/>'
        "</g>"
        '<g class="ael-logo-back" fill="currentColor" fill-opacity="0.78">'
        '<circle cx="48.65" cy="24.33" r="4.72"/>'
        '<circle cx="32" cy="53.17" r="4.72"/>'
        '<circle cx="15.35" cy="24.33" r="4.72"/>'
        "</g>"
        '<g class="ael-logo-halos">'
        '<circle class="ael-halo ael-halo-1" cx="32" cy="14.71" r="11.2"/>'
        '<circle class="ael-halo ael-halo-2" cx="48.65" cy="43.56" r="11.2"/>'
        '<circle class="ael-halo ael-halo-3" cx="15.35" cy="43.56" r="11.2"/>'
        "</g>"
        '<g class="ael-logo-front">'
        '<circle class="ael-front-dot ael-front-dot-1" cx="32" cy="14.71" r="8.61"/>'
        '<circle class="ael-front-dot ael-front-dot-2" cx="48.65" cy="43.56" r="8.61"/>'
        '<circle class="ael-front-dot ael-front-dot-3" cx="15.35" cy="43.56" r="8.61"/>'
        "</g></svg>"
    )


def home_divider() -> str:
    """Taper the two runs of dots toward the rules, keeping the mark at its original proportions."""
    dots = ((6, 1), (16, 1.25), (26, 1.55), (37, 2), (49, 2.45), (62, 3), (76, 3.6))

    def wing(right: bool) -> str:
        # The phase follows the x position across the full 100 + 44 + 100 unit motif.
        circles = "".join(
            f'<circle cx="{100 - x if right else x}" cy="10" r="{r}" style="--x:{244 - x if right else x}"/>'
            for x, r in dots
        )
        return f'<svg class="divider-dots" viewBox="0 0 100 20">{circles}</svg>'

    return (
        '<div class="wrap home-divider" aria-hidden="true">'
        f'{wing(False)}{agent_logo_svg("divider-mark")}{wing(True)}'
        "</div>"
    )


PERSPECTIVE_ICONS = {
    "single": '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="4.4"/></svg>',
    "multiple": (
        '<svg viewBox="0 0 20 20" aria-hidden="true">'
        '<path d="M10 4 3.5 15h13z" stroke="currentColor" stroke-width="1.2" fill="none"/>'
        '<circle cx="10" cy="4" r="3"/><circle cx="3.5" cy="15" r="3"/><circle cx="16.5" cy="15" r="3"/>'
        "</svg>"
    ),
    "system": (
        '<svg viewBox="0 0 20 20" aria-hidden="true">'
        '<path d="M10 2 17 6v8l-7 4-7-4V6Z" stroke="currentColor" stroke-width="1.4" fill="none"/>'
        '<circle cx="10" cy="2.25" r="2.15" transform="rotate(0 10 10)"/>'
        '<circle cx="10" cy="2.25" r="1.55" transform="rotate(60 10 10)"/>'
        '<circle cx="10" cy="2.25" r="2.15" transform="rotate(120 10 10)"/>'
        '<circle cx="10" cy="2.25" r="1.55" transform="rotate(180 10 10)"/>'
        '<circle cx="10" cy="2.25" r="2.15" transform="rotate(240 10 10)"/>'
        '<circle cx="10" cy="2.25" r="1.55" transform="rotate(300 10 10)"/>'
        "</svg>"
    ),
}

LAB_SOURCE_ICONS = {
    "anthropic": (
        '<svg class="icon anthropic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" '
        'stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'
        '<g fill="#1d1d1b" stroke="none">'
        '<path fill-rule="evenodd" d="M0 20 6.3 4H10l6.4 16h-3.7l-1.3-3.4H4.95L3.65 20H0ZM6.05 13.6h4.2L8.16 8Z"/>'
        '<path d="M13 4h3.7L23 20h-3.71Z"/>'
        "</g></svg>"
    ),
    "microsoft": (
        '<svg class="icon microsoft" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" '
        'stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'
        '<g stroke="none">'
        '<path fill="#f35325" d="M1 1h10.4v10.4H1z"/>'
        '<path fill="#81bc06" d="M12.6 1H23v10.4H12.6z"/>'
        '<path fill="#05a6f0" d="M1 12.6h10.4V23H1z"/>'
        '<path fill="#ffba08" d="M12.6 12.6H23V23H12.6z"/>'
        "</g></svg>"
    ),
    "deepmind": (
        '<svg class="icon deepmind" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" '
        'stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'
        '<g stroke="none">'
        '<circle cx="12" cy="12" r="11.5" fill="#1d6be9"/>'
        '<path fill="#4b9cfb" d="M1.5 16.6C-1 8.6 6.8 4.1 12.2 7a5.3 5.3 0 0 1 3.1 4.8c0 2.8-2.9 5.3-6.2 3.5-4.1-2.3-1.9-6.8 1.2-7.2C3.8 8 2.2 12.6 1.5 16.6Z"/>'
        '<path d="M22.7 7.6C21.6 2.5 13.2-1.9 7 4.1 2.5 8.5 5.1 18.6 12.6 18.2c3.9-.2 6.8-3.4 6.4-7.3-.3-2.8-2.3-5.1-5.3-5.6 5.5 2.4 3.9 10.8-1.7 10.7a4.4 4.4 0 0 1-4.3-4.4C7.7 4.3 18 1 22.7 7.6" fill="#94c7ff"/>'
        '<circle fill="white" cx="12" cy="12" r="3.7"/>'
        "</g></svg>"
    ),
    "google": (
        '<svg class="icon google" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" '
        'stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'
        '<g stroke="none">'
        '<path fill="#4285F4" d="M23.5 12.25c0-.78-.07-1.53-.2-2.25H12v4.5h6.44a5.54 5.54 0 0 1-2.38 3.63v3h3.85c2.26-2.08 3.59-5.16 3.59-8.88Z"/>'
        '<path fill="#34A853" d="M12 24c3.24 0 5.96-1.08 7.95-2.92l-3.85-3c-3.86 2.47-9.23 1-10.85-3.74h-4v3.06A12 12 0 0 0 12 24Z"/>'
        '<path fill="#FBBC05" d="M5.25 14.34a7.4 7.4 0 0 1 0-4.68V6.6H1.26a12 12 0 0 0 0 10.8Z"/>'
        '<path fill="#EA4335" d="M12 4.7c1.77 0 3.37.61 4.62 1.8L20.1 3A11.58 11.58 0 0 0 12 0 12 12 0 0 0 1.26 6.6l4 3.06A7.1 7.1 0 0 1 12 4.7Z"/>'
        "</g></svg>"
    ),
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


def parse_google_analytics_id(raw_value: object) -> str | None:
    """Normalize optional Google Analytics 4 Measurement ID (G-XXXXXXXXXX) from site.json."""
    if raw_value is None:
        return None
    if not isinstance(raw_value, str):
        raise ValueError("site.seo.googleAnalyticsId must be null or a GA4 Measurement ID string (G-XXXXXXXXXX)")
    candidate = raw_value.strip()
    if not candidate:
        return None
    placeholder_ids = {"g-xxxxxxxxxx", "g-xxxxxxxx", "g-todo", "g-placeholder", "todo", "tbd", "placeholder"}
    if candidate.lower() in placeholder_ids or not re.fullmatch(r"G-[A-Z0-9]{6,32}", candidate):
        raise ValueError(
            f"Invalid site.seo.googleAnalyticsId {candidate!r}: expected real GA4 Measurement ID like 'G-XXXXXXXXXX'"
        )
    return candidate


def analytics_init(ga_id: str, *, workshop: bool) -> str:
    # Game URLs can contain match IDs and room invitations. Keep only the path.
    page_fields = (
        "\n    gtag('set', 'page_location', location.origin + location.pathname);"
        "\n    gtag('set', 'page_referrer', document.referrer.split(/[?#]/)[0]);"
        if workshop else ""
    )
    return (
        "\n    window.dataLayer = window.dataLayer || [];"
        "\n    function gtag(){dataLayer.push(arguments);}"
        "\n    gtag('js', new Date());"
        f"{page_fields}"
        f"\n    gtag('config', '{esc(ga_id)}');"
        "\n  "
    )


def google_analytics_tag(ga_id: str | None, *, workshop: bool = False) -> str:
    if not ga_id:
        return ""
    return (
        "\n  <!-- Google tag (gtag.js) -->"
        f'\n  <script async src="https://www.googletagmanager.com/gtag/js?id={esc(ga_id)}"></script>'
        f"\n  <script>{analytics_init(ga_id, workshop=workshop)}</script>"
    )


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


def area_icon(area: str) -> str:
    shapes = {
        "all": '<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>',
        "micro": '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="4" fill="currentColor"/>',
        "meso": (
            '<path d="m10.4 6.7-5 9M13.6 6.7l5 9M7 18.5h10"/>'
            '<circle cx="12" cy="4.5" r="2.6"/><circle cx="4.5" cy="18.5" r="2.6"/><circle cx="19.5" cy="18.5" r="2.6"/>'
        ),
        "macro": '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.2" ry="9.5"/><path d="M2.5 12h19"/>',
    }
    return (
        '<svg class="area-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
        f'stroke-width="1.7" stroke-linejoin="round" aria-hidden="true">{shapes[area]}</svg>'
    )


def index_directory(
    people: list[dict],
    projects: list[dict],
    publications: list[dict],
) -> tuple[dict[str, list[dict]], dict[str, dict[str, list[dict]]]]:
    """Group published people and build reverse links from projects and publications."""
    groups: dict[str, list[dict]] = {key: [] for key in GROUP_ANCHORS}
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


def validate_choices(values: object, choices: tuple[str, ...] | list[str], field: str) -> None:
    if not isinstance(values, list) or any(not isinstance(v, str) or v not in choices for v in values):
        raise ValueError(f"{field}: expected a list of values from {list(choices)}")
    if len(set(values)) != len(values):
        raise ValueError(f"{field}: duplicate values")


def validate_data(
    site: dict,
    research: list[dict],
    people: list[dict],
    projects: list[dict],
    publications: list[dict],
    news: list[dict],
    featured_research: dict,
) -> list[str]:
    warnings: list[str] = []
    if site.get("name") != "Agent Ecology Lab":
        raise ValueError("site.name must be 'Agent Ecology Lab'")
    if site.get("defaultShowExamples") is not False:
        raise ValueError("site.defaultShowExamples must be false in production")
    workshop = [item.get("path") for item in site["navigation"] if item["id"] == "workshop"]
    if workshop != ["/workshop/"]:
        raise ValueError("Expected one local Agent Workshop navigation entry")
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

    assistant_cfg = site.get("agentAssistant")
    if not isinstance(assistant_cfg, dict):
        raise ValueError("site.agentAssistant must be a configured object")
    require_web_url(assistant_cfg.get("chatUrl"), "site.agentAssistant.chatUrl")
    require_web_url(assistant_cfg.get("contactUrl"), "site.agentAssistant.contactUrl")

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
    parse_google_analytics_id(seo_cfg.get("googleAnalyticsId"))
    en_home_seo = ((site.get("i18n") or {}).get("en") or {}).get("seo", {}).get("pages", {}).get("home", {})
    if en_home_seo.get("title") != "Agent Ecology Lab | What emerges when AI agents share a world?":
        raise ValueError(
            "site.i18n.en.seo.pages.home.title must be 'Agent Ecology Lab | What emerges when AI agents share a world?'"
        )
    for lk in LANGUAGES:
        home_copy = ((site.get("i18n") or {}).get(lk) or {}).get("home") or {}
        for cta_field in ("primaryCta", "publicationsCta", "workshopCta"):
            if not isinstance(home_copy.get(cta_field), str) or not home_copy[cta_field].strip():
                raise ValueError(f"site.i18n.{lk}.home.{cta_field}: required non-empty string")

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
        if grp not in GROUP_ANCHORS:
            raise ValueError(f"{ctx}.group: must be one of {list(GROUP_ANCHORS)}, got {grp!r}")
        validate_choices(person.get("researchAreas"), RESEARCH_AREAS, f"{ctx}.researchAreas")
        validate_choices(person.get("responsibilities"), RESPONSIBILITIES, f"{ctx}.responsibilities")
        for flag in ("isFounder", "advisorConfirmed"):
            if flag in person:
                require_bool(person, flag, ctx)
        if pub:
            published_person_ids.add(pid)
            if grp == "advisor" and person.get("advisorConfirmed") is not True:
                raise ValueError(f"{ctx}: public advisor listing requires advisorConfirmed=true")
            if not isinstance(person.get("name"), str) or not person["name"].strip():
                raise ValueError(f"{ctx}.name: required non-empty string")
            for localized in (person, person.get("zh") or {}):
                for field in ("position", "bio", "nextPosition"):
                    if not isinstance(localized.get(field, ""), str):
                        raise ValueError(f"{ctx}.{field}: must be a string")
                topics = localized.get("researchInterests", [])
                if not isinstance(topics, list) or not all(isinstance(t, str) and t.strip() for t in topics):
                    raise ValueError(f"{ctx}.researchInterests: expected a list of topics")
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
            for field in ("projectLeadIds", "researchGuidanceIds"):
                if field in proj:
                    validate_choices(proj[field], proj.get("peopleIds") or [], f"{ctx}.{field}")
            for res_idx, res in enumerate(proj.get("resources") or []):
                require_web_url(res.get("url"), f"{ctx}.resources[{res_idx}].url")

    news_ids: set[str] = set()
    for idx, story in enumerate(news):
        ctx = f"news[{idx}]"
        pub = require_bool(story, "publish", ctx)
        ex = require_bool(story, "isExample", ctx)
        if ex:
            raise ValueError(f"{ctx}: example news stories are forbidden in production data/news.json")
        sid = story.get("id", "")
        if not isinstance(sid, str) or not re.fullmatch(r"s[0-9]+", sid) or sid in news_ids:
            raise ValueError(f"{ctx}.id: expected unique story id like 's0'")
        news_ids.add(sid)
        if pub:
            require_bool(story, "featured", ctx)
            if story.get("icon") not in NEWS_ICONS:
                raise ValueError(f"{ctx}.icon: must be one of {sorted(NEWS_ICONS)}")
            require_web_url(story.get("url"), f"{ctx}.url")
            if story.get("relatedProjectSlug") not in project_slugs:
                raise ValueError(f"{ctx}.relatedProjectSlug: unknown project slug {story.get('relatedProjectSlug')!r}")
            for field in ("source", "datetime", "dateLabel", "studyTitle", "title", "excerpt", "labQuestion"):
                if not isinstance(story.get(field), str) or not story[field].strip():
                    raise ValueError(f"{ctx}.{field}: required non-empty string")

    fr_pub = require_bool(featured_research, "publish", "featuredResearch")
    fr_ex = require_bool(featured_research, "isExample", "featuredResearch")
    if fr_ex:
        raise ValueError("featuredResearch: example record is forbidden in production data/featured-research.json")
    if "archive" in featured_research and not isinstance(featured_research["archive"], list):
        raise ValueError("featuredResearch.archive: must be an array when present")
    if fr_pub:
        issue_id = featured_research.get("issueId", "")
        if not isinstance(issue_id, str) or not re.fullmatch(r"[a-z0-9][a-z0-9-]*", issue_id):
            raise ValueError("featuredResearch.issueId: invalid slug")
        topic = featured_research.get("topic", "")
        if not isinstance(topic, str) or not topic.strip():
            raise ValueError("featuredResearch.topic: required non-empty string")
        fig_rel = featured_research.get("figureTemplate", "")
        if not isinstance(fig_rel, str) or not fig_rel.strip():
            raise ValueError("featuredResearch.figureTemplate: required non-empty relative SVG template path")
        fig_path = (SOURCE_DIR / fig_rel).resolve()
        if not fig_path.is_relative_to(SOURCE_DIR.resolve()) or not fig_path.is_file() or fig_path.suffix.lower() != ".svg":
            raise ValueError(f"featuredResearch.figureTemplate does not point to an SVG under source/: {fig_rel}")
        fr_slug = featured_research.get("projectSlug")
        fr_url = featured_research.get("customUrl")
        if fr_url is not None:
            require_web_url(fr_url, "featuredResearch.customUrl")
        elif not isinstance(fr_slug, str) or fr_slug not in project_slugs:
            raise ValueError(
                f"featuredResearch.projectSlug must match a known project slug or customUrl must be set (got {fr_slug!r})"
            )
        fr_pub_id = featured_research.get("publicationId")
        if fr_pub_id is not None and fr_pub_id not in pub_ids:
            raise ValueError(f"featuredResearch.publicationId references unknown publication {fr_pub_id!r}")
        for lk in LANGUAGES:
            lctx = f"featuredResearch.{lk}"
            lsec = featured_research.get(lk)
            if not isinstance(lsec, dict):
                raise ValueError(f"{lctx}: required language object")
            require_bool(lsec, "headingBreakBeforeEmphasis", lctx)
            for req_field in (
                "eyebrow",
                "headingEmphasis",
                "summary",
                "figureAria",
                "noteClosedLabel",
                "noteOpenLabel",
                "mechanismHeading",
                "paperHeading",
                "paperTitle",
                "paperAuthors",
                "ctaLabel",
            ):
                if not isinstance(lsec.get(req_field), str) or not lsec[req_field].strip():
                    raise ValueError(f"{lctx}.{req_field}: required non-empty string")
            for opt_str in ("headingPrefix", "headingSuffix"):
                if not isinstance(lsec.get(opt_str, ""), str):
                    raise ValueError(f"{lctx}.{opt_str}: must be a string")
            for list_field in ("figcaptionLines", "mechanismParagraphs", "paperVenueLines"):
                arr = lsec.get(list_field)
                if not isinstance(arr, list) or not arr or not all(isinstance(x, str) and x.strip() for x in arr):
                    raise ValueError(f"{lctx}.{list_field}: required non-empty array of non-empty strings")
            fig_labels = lsec.get("figureLabels")
            if fig_labels is not None:
                if not isinstance(fig_labels, dict) or not all(
                    isinstance(k, str) and isinstance(v, str) for k, v in fig_labels.items()
                ):
                    raise ValueError(f"{lctx}.figureLabels: must be an object mapping placeholder names to strings")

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
        news: list[dict],
        featured_research: dict,
    ) -> None:
        self.site = site
        self.featured_research = featured_research
        self.base = normalize_base(site.get("basePath", ""))
        self.ga_id = parse_google_analytics_id((site.get("seo") or {}).get("googleAnalyticsId"))
        self.origin = site["siteOrigin"].rstrip("/")
        self.template = Template((SOURCE_DIR / "templates/base.html").read_text(encoding="utf-8"))
        self.ecology_template = Template(
            (SOURCE_DIR / "templates/home-ecology.fragment.html").read_text(encoding="utf-8")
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
        self.news = [n for n in news if n.get("publish") is True and n.get("isExample") is False]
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

    def workshop_path(self, lang: str) -> str:
        path = next(item["path"] for item in self.site["navigation"] if item["id"] == "workshop")
        return f"{self.base}{path}?lang={lang}"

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
        cls = "secondary" if secondary else "primary"
        attrs = f'class="{cls}" href="{esc(href)}"'
        if external:
            opens = self.copy(lang)["opensNewTab"]
            al = aria_label or f"{label} ({opens})"
            attrs += f' target="_blank" rel="noopener noreferrer" aria-label="{esc(al)}"'
        elif aria_label:
            attrs += f' aria-label="{esc(aria_label)}"'
        return f'<a {attrs}><span>{esc(label)}</span><span aria-hidden="true">{arrow}</span></a>'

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
        title_lang_attr = ' lang="en"' if lang == "zh" else ""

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
                f"<{heading_tag}{title_lang_attr}>{title_html}</{heading_tag}>"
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
                plabel = str(
                    self.loc(proj, "navLabel", lang)
                    or self.loc(proj, "shortTitle", lang)
                    or self.loc(proj, "title", lang)
                )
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
            f"<{heading_tag}{title_lang_attr}>{title_html}</{heading_tag}>"
            + (f'<p class="publication-authors">{authors_html}</p>' if authors_html else "")
            + (f'<p class="publication-scope">{esc(scope_note)}</p>' if scope_note else "")
            + actions_html
            + "</div></article>"
        )

    def render_home_dialogs(self, lang: str) -> str:
        n_copy = self.copy(lang)["home"]["news"]
        dialogs: list[str] = []
        for idx, story in enumerate(self.news):
            sid = story["id"]
            title_id = f"story-title-{idx}"
            icon_svg = LAB_SOURCE_ICONS[story["icon"]]
            date_lbl = str(self.loc(story, "dateLabel", lang))
            stitle = str(self.loc(story, "title", lang))
            paras = self.loc(story, "paragraphs", lang) or []
            paras_html = "".join(f"<p>{esc(p)}</p>" for p in paras)
            lab_q = str(self.loc(story, "labQuestion", lang))
            rel_slug = story["relatedProjectSlug"]
            rel_lbl = str(self.loc(story, "relatedProjectLabel", lang))
            rel_href = self.project_path(lang, rel_slug)
            dialogs.append(
                f'\n  <dialog id="{esc(sid)}" aria-labelledby="{esc(title_id)}">'
                f'<div class="sheet">'
                f'<button class="close" type="button" aria-label="{esc(n_copy["closeLabel"])}" autofocus>'
                f'<svg class="icon close" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" '
                f'stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5l14 14M5 19 19 5"/></svg>'
                f"</button>"
                f'<div class="info"><span>{icon_svg}{esc(story["source"])}</span>'
                f'<time datetime="{esc(story["datetime"])}">{esc(date_lbl)}</time></div>'
                f'<h2 id="{esc(title_id)}">{esc(stitle)}</h2>'
                f"{paras_html}"
                f'<div class="related">'
                f'<strong>{esc(n_copy["labQuestionHeading"])}</strong>'
                f"<h3>{esc(lab_q)}</h3>"
                f'<a class="text-link" href="{esc(rel_href)}">{esc(rel_lbl)}</a>'
                f"</div>"
                f'<a class="source" href="{esc(story["url"])}" target="_blank" rel="noopener noreferrer">'
                f"{BOOK_SVG}"
                f'<span><b>{esc(n_copy["readOriginalLabel"])}</b><small lang="en">{esc(story["studyTitle"])}</small></span>'
                f"</a>"
                f"</div></dialog>"
            )
        return "".join(dialogs)

    def render_featured_research(self, lang: str) -> str:
        fr = self.featured_research
        if fr.get("publish") is not True or fr.get("isExample") is True:
            return ""
        loc_fr = fr[lang]
        html_lang = self.copy(lang)["htmlLang"]
        raw_svg = (SOURCE_DIR / fr["figureTemplate"]).read_text(encoding="utf-8").strip()
        subs: dict[str, str] = {"figure_aria": esc(loc_fr["figureAria"])}
        for key, val in (loc_fr.get("figureLabels") or {}).items():
            escaped_val = esc(val)
            subs[key] = escaped_val
            subs[re.sub(r"([a-z0-9])([A-Z])", r"\1_\2", key).lower()] = escaped_val
        figure_svg = Template(raw_svg).safe_substitute(subs)
        unreplaced = re.findall(r"\$[A-Za-z_][A-Za-z0-9_]*", figure_svg)
        if unreplaced:
            raise ValueError(f"Unreplaced SVG template placeholders in {fr['figureTemplate']} ({lang}): {unreplaced}")

        br_html = "<br>" if loc_fr.get("headingBreakBeforeEmphasis") else ""
        heading_html = (
            f'{esc(loc_fr.get("headingPrefix", ""))}{br_html}'
            f'<em>{esc(loc_fr["headingEmphasis"])}</em>'
            f'{esc(loc_fr.get("headingSuffix", ""))}'
        )
        figcaption_html = "<br>".join(esc(line) for line in loc_fr["figcaptionLines"])
        mech_paras_html = "\n".join(f"      <p>{esc(p)}</p>" for p in loc_fr["mechanismParagraphs"])
        venue_html = "<br>".join(esc(line) for line in loc_fr["paperVenueLines"])
        paper_lang = str(fr.get("paperLang") or "en")

        if fr.get("customUrl"):
            cta_href = str(fr["customUrl"])
            cta_ext = ' target="_blank" rel="noopener noreferrer"'
        else:
            cta_href = self.project_path(lang, fr["projectSlug"])
            cta_ext = ""

        return (
            f'  <section id="research" class="ael-study" lang="{esc(html_lang)}" aria-labelledby="research-heading">\n'
            f'    <div class="study-page">\n'
            f'      <div class="study-grid">\n'
            f'        <div class="study-copy">\n'
            f'          <div class="study-eyebrow"><span>{esc(loc_fr["eyebrow"])}</span><i aria-hidden="true"></i><span>{esc(fr["topic"])}</span></div>\n'
            f'          <h2 id="research-heading">{heading_html}</h2>\n'
            f'          <p>{esc(loc_fr["summary"])}</p>\n'
            f"        </div>\n"
            f'        <figure class="study-figure">\n'
            f"          {figure_svg}\n"
            f"          <figcaption>{figcaption_html}</figcaption>\n"
            f"        </figure>\n"
            f"      </div>\n"
            f'      <details class="study-note">\n'
            f'        <summary><span class="note-closed">{esc(loc_fr["noteClosedLabel"])}</span><span class="note-open">{esc(loc_fr["noteOpenLabel"])}</span>'
            f'<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M2 10h16M10 2v16"/></svg></summary>\n'
            f'        <div class="study-inside">\n'
            f"          <div>\n"
            f'            <h3>{esc(loc_fr["mechanismHeading"])}</h3>\n'
            f"{mech_paras_html}\n"
            f"          </div>\n"
            f"          <div>\n"
            f'            <h3>{esc(loc_fr["paperHeading"])}</h3>\n'
            f'            <p><cite lang="{esc(paper_lang)}">{esc(loc_fr["paperTitle"])}</cite></p>\n'
            f'            <p class="study-byline" lang="{esc(paper_lang)}">{esc(loc_fr["paperAuthors"])}</p>\n'
            f'            <p class="study-byline">{venue_html}</p>\n'
            f'            <a href="{esc(cta_href)}"{cta_ext}>{esc(loc_fr["ctaLabel"])} '
            f'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><path d="M3 13 13 3M4 3h9v9"/></svg></a>\n'
            f"          </div>\n"
            f"        </div>\n"
            f"      </details>\n"
            f"    </div>\n"
            f"  </section>\n"
        )

    def render_home(self, lang: str) -> str:
        h = self.copy(lang)["home"]
        asset_base = f"{self.base}/assets"

        perspective_btns: list[str] = []
        caption_blocks: list[str] = []
        for p_item in h["perspectives"]:
            v = p_item["view"]
            pressed = "true" if v == "system" else "false"
            perspective_btns.append(
                f'<button type="button" aria-controls="agents level-text" aria-pressed="{pressed}" '
                f'data-view="{esc(v)}" data-description="{esc(p_item["description"])}" title="{esc(p_item["title"])}">'
                f'{PERSPECTIVE_ICONS[v]}{esc(p_item["label"])}</button>'
            )
            caption_blocks.append(
                f'<div data-copy="{esc(v)}"><strong>{esc(p_item["captionTitle"])}</strong>'
                f'<span>{esc(p_item["captionTopics"])}</span></div>'
            )

        ecology_svg = self.ecology_template.substitute(ecology_aria=esc(h["ecologyDefaultAria"]))

        news_cfg = h["news"]
        story_cards: list[str] = []
        for story in self.news:
            cls = "story" if story.get("featured") else "story extra"
            icon_svg = LAB_SOURCE_ICONS[story["icon"]]
            date_lbl = str(self.loc(story, "dateLabel", lang))
            stitle = str(self.loc(story, "title", lang))
            excerpt = str(self.loc(story, "excerpt", lang))
            story_cards.append(
                f'<article class="{cls}">'
                f'<div class="info"><span>{icon_svg}{esc(story["source"])}</span>'
                f'<time datetime="{esc(story["datetime"])}">{esc(date_lbl)}</time></div>'
                f'<h3><a href="{esc(story["url"])}" data-modal="{esc(story["id"])}" aria-haspopup="dialog">{esc(stitle)}</a></h3>'
                f"<p>{esc(excerpt)}</p>"
                f"</article>"
            )

        featured_research_html = self.render_featured_research(lang)

        sp = h["selectedProjects"]
        proj_entries: list[str] = []
        for p_item in sp["items"]:
            href = self.project_path(lang, p_item["slug"])
            icon = PERSPECTIVE_ICONS.get(p_item.get("view"), "")
            proj_entries.append(
                f'<a class="entry project" href="{esc(href)}">'
                f'<span class="key">{icon}{esc(p_item["key"])}</span>'
                f'<div><h3>{esc(p_item["title"])}</h3><p>{esc(p_item["question"])}</p></div>'
                f"</a>"
            )

        pub_sec = h["publicationsSection"]
        pub_entries: list[str] = []
        for pub_cfg in pub_sec["items"]:
            pub = self.pub_by_id.get(pub_cfg["id"])
            if not pub:
                continue
            href = pub_cfg.get("href") or f'{self.page_path(lang, "publications")}#{pub["id"]}'
            external = bool(re.match(r"^https?://", href, re.IGNORECASE))
            ext_attrs = ' target="_blank" rel="noopener noreferrer"' if external else ""
            authors_plain = ", ".join(
                (a["name"] if isinstance(a, dict) else str(a)) for a in (pub.get("authors") or [])
            )
            pub_entries.append(
                f'<a class="entry paper" href="{esc(href)}"{ext_attrs}>'
                f'<div class="key">{esc(pub_cfg["venueKey"])}<small>{esc(pub_cfg["venueNote"])}</small></div>'
                f'<div><h3 lang="en">{esc(pub["title"])}</h3><p>{esc(authors_plain)}</p></div>'
                f"</a>"
            )

        return (
            f'  <section class="hero" data-level="system" aria-labelledby="question">\n'
            f'    <div class="wrap intro">\n'
            f'      <div class="perspectives" hidden role="group" aria-label="{esc(h["perspectivesAria"])}">'
            f'{"".join(perspective_btns)}</div>\n'
            f'      <h1 id="question">{esc(h["headlinePrefix"])}<br><em>{esc(h["headlineEmphasis"])}</em></h1>\n'
            f'      <p class="purpose">{esc(h["purpose"])}</p>\n'
            f'      <div class="actions">'
            f'<a class="primary" href="{esc(self.page_path(lang, "research"))}">{esc(h["primaryCta"])}</a>'
            f'<div class="secondary-actions">'
            f'<a class="secondary" href="{esc(self.page_path(lang, "publications"))}">{BOOK_SVG}{esc(h["publicationsCta"])}</a>'
            f'<a class="secondary" href="{esc(self.workshop_path(lang))}">{WORKSHOP_SVG}{esc(h["workshopCta"])}</a>'
            f"</div></div>\n"
            f"    </div>\n"
            f'    <figure class="research-view">\n'
            f'      <div class="lab-scene" id="agents">\n'
            f"{ecology_svg}\n"
            f'        <canvas class="globe" width="480" height="480" aria-hidden="true"></canvas>\n'
            f'        <button class="motion" type="button" hidden aria-label="{esc(h["pauseAllAria"])}" '
            f'data-pause="{esc(h["pauseAllAria"])}" data-play="{esc(h["playAllAria"])}">'
            f'<svg viewBox="0 0 20 20" aria-hidden="true"><path class="pause" d="M6 4h2.5v12H6zM11.5 4H14v12h-2.5z"/><path class="play" d="M6 3 16 10 6 17Z"/></svg>'
            f"</button>\n"
            f"      </div>\n"
            f'      <figcaption id="level-text" data-ael-clear aria-live="polite" aria-atomic="true">{"".join(caption_blocks)}</figcaption>\n'
            f"    </figure>\n"
            f'    <script src="{esc(asset_base)}/ael-particles.js" defer></script>\n'
            f"  </section>\n"
            f"  {home_divider()}\n"
            f'  <section id="news" class="wrap section" aria-labelledby="news-heading">\n'
            f'    <div class="section-head">\n'
            f'      <h2 id="news-heading">{esc(news_cfg["heading"])}</h2>\n'
            f'      <button id="more-news" type="button" aria-expanded="false" aria-controls="news-list" hidden>'
            f'<span>{esc(news_cfg["viewAll"])}</span><span>{esc(news_cfg["showHighlights"])}</span>'
            f'<svg class="icon plus" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" '
            f'stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16M12 4v16"/></svg>'
            f"</button>\n"
            f"    </div>\n"
            f'    <div id="news-list" class="stories">{"".join(story_cards)}</div>\n'
            f"  </section>\n"
            f"{featured_research_html}"
            f'  <section class="section wrap register" id="projects" aria-labelledby="selected-projects-heading">\n'
            f'    <div class="section-head">\n'
            f'      <h2 id="selected-projects-heading">{esc(sp["heading"])}</h2>\n'
            f'      <div class="project-links">\n'
            f'        {self.text_link(self.page_path(lang, "research"), sp["allDirectionsCta"], lang)}\n'
            f'        {self.text_link(self.page_path(lang, "projects"), sp["allProjectsCta"], lang)}\n'
            f"      </div>\n"
            f"    </div>\n"
            f'    <div class="selected-projects">{"".join(proj_entries)}</div>\n'
            f"  </section>\n"
            f'  <section class="section wrap register" id="publications" aria-labelledby="home-publications-heading">\n'
            f'    <div class="section-head">\n'
            f'      <h2 id="home-publications-heading">{esc(pub_sec["heading"])}</h2>\n'
            f'      {self.text_link(self.page_path(lang, "publications"), pub_sec["allPublicationsCta"], lang)}\n'
            f"    </div>\n"
            f'    {"".join(pub_entries)}\n'
            f"  </section>"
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
            kw_html = f'<p class="research-focus">{esc(" · ".join(keywords))}</p>' if keywords else ""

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
                    work_links.append(
                        self.text_link(f'{self.page_path(lang, "publications")}#{pub["id"]}', venue_short, lang)
                    )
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
        kicker_html = f'      <div class="kicker">{esc(r["kicker"])}</div>\n' if r.get("kicker") else ""

        return (
            f'    <section class="page-heading">\n'
            f"{kicker_html}"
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
        kicker_html = f'      <div class="kicker">{esc(p["kicker"])}</div>\n' if p.get("kicker") else ""
        return (
            f'    <section class="page-heading">\n'
            f"{kicker_html}"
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
            body_sections.append(
                f'<section class="detail-section" id="{esc(full_id)}"><h2>{esc(heading)}</h2>{inner}</section>'
            )

        add_section("overview", d["overview"], self.loc(proj, "overview", lang))
        add_section("findings", d["findings"], self.loc(proj, "findings", lang))
        add_section("questions", d["questions"], self.loc(proj, "researchQuestions", lang))
        add_section("approach", d["approach"], self.loc(proj, "approach", lang))
        add_section("limitations", d["limitations"], self.loc(proj, "limitations", lang))

        linked_themes = [
            self.theme_by_id[tid] for tid in dict.fromkeys(proj.get("themeIds") or []) if tid in self.theme_by_id
        ]
        if linked_themes and d.get("themes"):
            toc_items.append(f'<li><a href="#detail-themes">{esc(d["themes"])}</a></li>')
            tlinks = "".join(
                self.text_link(
                    f'{self.page_path(lang, "research")}#{theme["id"]}', str(self.loc(theme, "title", lang)), lang
                )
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
                    (res.get("labelZh") if lang == "zh" and res.get("labelZh") else res.get("label"))
                    or pretty_label(res.get("type", "Resource"), lang),
                    lang,
                )
                for res in resources
            )
            body_sections.append(
                f'<section class="detail-section" id="detail-resources"><h2>{esc(d["resources"])}</h2>'
                f'<div class="link-row">{rlinks}</div></section>'
            )

        linked_people = [
            self.person_by_id[pid] for pid in dict.fromkeys(proj.get("peopleIds") or []) if pid in self.person_by_id
        ]
        directory = self.copy(lang)["people"]
        for group, anchor in GROUP_ANCHORS.items():
            links = []
            for person in linked_people:
                if person["group"] != group:
                    continue
                pid = person["id"]
                parts = [person["name"]]
                if pid in proj.get("projectLeadIds", []):
                    parts.append(directory["projectLead"])
                if pid in proj.get("researchGuidanceIds", []):
                    parts.append(directory["researchGuidance"])
                links.append(self.text_link(f'{self.page_path(lang, "people")}#{pid}', " · ".join(parts), lang))
            if links:
                section_id = "detail-people" if group == "member" else f"detail-{anchor}"
                heading = {"member": d["people"], "collaborator": d["collaborators"]}.get(
                    group, directory["groups"][group]["heading"]
                )
                toc_items.append(f'<li><a href="#{section_id}">{esc(heading)}</a></li>')
                body_sections.append(
                    f'<section class="detail-section" id="{section_id}"><h2>{esc(heading)}</h2>'
                    f'<div class="link-row">{"".join(links)}</div></section>'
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
                (res.get("labelZh") if lang == "zh" and res.get("labelZh") else res.get("label"))
                or pretty_label(res.get("type", "Resource"), lang),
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

    def render_area_filters(self, lang: str) -> str:
        c = self.copy(lang)["people"]
        buttons = []
        for area in ("all", *RESEARCH_AREAS):
            label = c["allAreas"] if area == "all" else area.title()
            subtitle = f'<small>{esc(c["areas"][area])}</small>' if area != "all" else ""
            count = sum(area == "all" or area in p["researchAreas"] for p in self.people)
            buttons.append(
                f'<button type="button" data-area-filter="{area}" aria-controls="people-list" '
                f'aria-pressed="{str(area == "all").lower()}">{area_icon(area)}'
                f'<span>{esc(label)}{subtitle}</span><span class="area-count">{count}</span></button>'
            )
        return (
            '<div id="area-filters" role="group" aria-labelledby="area-label" hidden>'
            f'<div id="area-label">{esc(c["areaLabel"])}</div>{"".join(buttons)}'
            f'<p class="visually-hidden" role="status">{esc(c["resultsLabel"])} <span>{len(self.people)}</span></p>'
            '</div>'
        )

    def render_profile_details(self, person: dict, name: str, lang: str) -> str:
        c = self.copy(lang)["people"]
        work = self.directory_links[person["id"]]
        parts = []

        def add_section(label: str, content: str) -> None:
            if content:
                parts.append(f'<div><dt>{esc(c[label])}</dt><dd>{content}</dd></div>')

        bio = self.loc(person, "bio", lang)
        projects = []
        for proj in work["projects"]:
            if person["group"] == "member" and proj["status"].lower() in {"completed", "archived"}:
                continue
            label = self.loc(proj, "shortTitle", lang) or self.loc(proj, "title", lang)
            projects.append(self.text_link(self.project_path(lang, proj["slug"]), str(label), lang))
        add_section("projectsLabel", "".join(projects))

        papers = []
        for paper in work["papers"]:
            label = self.loc(paper, "navLabel", lang) or self.loc(paper, "title", lang)
            papers.append(self.text_link(f'{self.page_path(lang, "publications")}#{paper["id"]}', str(label), lang))
        add_section("papersLabel", "".join(papers))

        background = [self.loc(person, "position", lang)]
        affiliation = self.loc(person, "affiliation", lang)
        short = self.loc(person, "affiliationShort", lang)
        if short and affiliation != short:
            background.append(affiliation)
        add_section("backgroundLabel", "".join(f"<p>{esc(s)}</p>" for s in background if s))
        if person["group"] == "alumnus":
            add_section("nextPosition", esc(self.loc(person, "nextPosition", lang) or ""))

        links = person.get("links") or {}
        keys = dict.fromkeys(("website", "openreview", "scholar", "github", "orcid", *links))
        add_section("profilesLabel", "".join(
            self.text_link(links[key], pretty_label(key, lang), lang) for key in keys if links.get(key)
        ))
        if not parts and not bio:
            return ""
        return (
            '<details class="person-details">'
            f'<summary><span class="visually-hidden">{esc(c["profileLabel"])} · {esc(name)}</span>'
            '<span class="profile-toggle" aria-hidden="true"></span></summary>'
            '<div class="profile-body">'
            + (f'<p>{esc(bio)}</p>' if bio else "")
            + (f'<dl>{"".join(parts)}</dl>' if parts else "")
            + '</div></details>'
        )

    def render_profile(self, person: dict, lang: str) -> str:
        c = self.copy(lang)["people"]
        name = person["name"]
        if person.get("preferredName"):
            name += f' ({person["preferredName"]})'
        name = str(self.loc(person, "displayName", lang) or name)
        words = person["name"].split()
        initials = person.get("initials") or (words[0][0] + (words[-1][0] if len(words) > 1 else "")).upper()
        if person.get("avatarUrl"):
            portrait = f'<img class="person-portrait" src="{esc(person["avatarUrl"])}" alt="{esc(name)}" width="64" height="64">'
        else:
            portrait = f'<span class="person-portrait" aria-hidden="true">{esc(initials)}</span>'

        founder = f'<span class="person-founder">{esc(c["founder"])}</span>' if person.get("isFounder") else ""
        metadata = [c["responsibilities"][role] for role in person["responsibilities"]]
        if person.get("activeYears") and person["group"] != "member":
            years = person["activeYears"]
            metadata.append(years if person["group"] == "alumnus" else f'{c["formerMember"]} {years}')
        metadata.append(self.loc(person, "affiliationShort", lang) or self.loc(person, "affiliation", lang))
        byline = " · ".join(esc(value) for value in metadata if value)
        focus = self.loc(person, "researchInterests", lang) or []
        focus_line = " · ".join(esc(value) for value in focus if value)
        tags = "".join(
            f'<span data-area="{a}">{area_icon(a)}{a.title()}<span class="visually-hidden"> · {esc(c["areas"][a])}</span></span>'
            for a in person["researchAreas"]
        )
        details = self.render_profile_details(person, name, lang)
        name_lang = ' lang="en"' if lang == "zh" and name.isascii() else ""
        return (
            f'<article class="person" id="{esc(person["id"])}" data-areas="{esc(" ".join(person["researchAreas"]))}">'
            f'<div class="person-summary">{portrait}<div class="person-identity">'
            f'<div class="person-name"><h3{name_lang}>{esc(name)}</h3>{founder}</div>'
            + (f'<p>{byline}</p>' if byline else "")
            + (f'<p class="person-focus">{focus_line}</p>' if focus_line else "")
            + '</div>'
            + (f'<div class="person-areas">{tags}</div>' if tags else "")
            + f'</div>{details}</article>'
        )

    def render_people(self, lang: str) -> str:
        c = self.copy(lang)["people"]
        jumps, sections = [], []
        for group, people in self.directory_groups.items():
            anchor = GROUP_ANCHORS[group]
            labels = c["groups"][group]
            count = f'<span class="directory-count">{len(people)}</span>'
            jumps.append(f'<a href="#{anchor}">{esc(labels["jump"])} {count}<span aria-hidden="true">↓</span></a>')
            profiles = "".join(self.render_profile(p, lang) for p in people)
            sections.append(
                f'<section class="directory-group" id="{anchor}" aria-labelledby="{anchor}-heading">'
                f'<h2 id="{anchor}-heading">{esc(labels["heading"])} {count}</h2>{profiles}</section>'
            )

        jump_nav = (
            f'<nav class="directory-jumps" aria-label="{esc(c["jumpsAria"])}">{"".join(jumps)}</nav>'
            if len(jumps) > 1 else ""
        )
        network = (SOURCE_DIR / "templates/people-network.svg").read_text(encoding="utf-8")
        header = f'<div class="directory-heading"><h1>{esc(c["title"])}</h1>{jump_nav}{network}</div>'
        if not sections:
            empty = self.render_empty_state(
                c["emptyTitle"], c["emptyBody"], c["exploreResearchCta"], self.page_path(lang, "research"), lang=lang
            )
            return f'{header}<div id="people-list">{empty}</div>'

        return (
            f'{header}<div class="directory-layout">'
            f'<div class="directory-tools">{self.render_area_filters(lang)}'
            f'<div class="directory-links">{self.text_link(self.page_path(lang, "research"), c["exploreResearchCta"], lang)}'
            f'{self.text_link(self.page_path(lang, "contact"), c["contactCta"], lang)}</div></div>'
            f'<div id="people-list">{"".join(sections)}<p id="people-no-match" hidden>{esc(c["noMatch"])}</p>'
            f'<p class="content-note">{esc(c["affiliationNote"])}</p></div></div>'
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
        kicker_html = f'      <div class="kicker">{esc(c["kicker"])}</div>\n' if c.get("kicker") else ""
        return (
            f'    <section class="page-heading">\n'
            f"{kicker_html}"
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

        agent_btn = (
            f'<button class="primary contact-agent-btn" id="open-agent-assistant" type="button" '
            f'data-modal="agent-assistant-dialog" aria-haspopup="dialog" aria-label="{esc(c["assistantButtonAria"])}">'
            f'{agent_logo_svg("icon agent-mark-icon agent-logo-icon")}'
            f'<span>{esc(c["assistantButton"])}</span><span aria-hidden="true">→</span></button>'
        )

        if self.site.get("email"):
            mailto = "mailto:" + quote(self.site["email"], safe="@.+-")
            primary_action = (
                f'<div class="contact-actions">'
                f"{agent_btn}"
                f'{self.button_link(mailto, c["emailButton"], lang, secondary=True)}'
                f"</div>"
                f'<p class="contact-email-addr"><a href="{esc(mailto)}">{esc(self.site["email"])}</a></p>'
            )
        else:
            primary_action = (
                f'<div class="contact-actions">'
                f"{agent_btn}"
                f"</div>"
                f'<p class="contact-scope-note">{esc(c["assistantScopeNote"])}</p>'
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
        kicker_html = f'      <div class="kicker">{esc(c["kicker"])}</div>\n' if c.get("kicker") else ""

        return (
            f'    <section class="page-heading">\n'
            f"{kicker_html}"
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

    def render_contact_dialog(self, lang: str, dock: bool = False) -> str:
        c = self.copy(lang)["contact"]
        d = c["assistantDialog"]
        acfg = self.site["agentAssistant"]
        ui_json = json.dumps(d, ensure_ascii=False)
        chips_html = "".join(
            f'<button class="agent-chip" type="button" data-prompt="{esc(chip)}">{esc(chip)}</button>'
            for chip in d["chips"]
        )
        dialog_cls = "agent-dialog agent-dialog-dock" if dock else "agent-dialog"
        return (
            f'\n  <dialog id="agent-assistant-dialog" class="{dialog_cls}" aria-labelledby="agent-dialog-title" '
            f'data-chat-url="{esc(acfg["chatUrl"])}" data-contact-url="{esc(acfg["contactUrl"])}" '
            f'data-ui="{esc(ui_json)}">'
            f'<div class="agent-sheet">'
            f'<div class="agent-head">'
            f'<div class="agent-identity">'
            f'<span class="agent-badge-mark" aria-hidden="true">'
            f'{agent_logo_svg("agent-logo-icon")}</span>'
            f'<div><h2 id="agent-dialog-title">{esc(d["title"])}</h2>'
            f'<p class="agent-subtitle">{esc(d["subtitle"])}</p></div>'
            f"</div>"
            f'<button class="close agent-close" type="button" aria-label="{esc(d["closeLabel"])}">'
            f'<svg class="icon close" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" '
            f'stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5l14 14M5 19 19 5"/></svg>'
            f"</button>"
            f"</div>"
            f'<div class="agent-log" id="agent-chat-log" role="log" aria-live="polite">'
            f'<div class="agent-msg agent-msg-assistant">{esc(d["welcome"])}</div>'
            f'<div class="agent-chips" id="agent-starter-chips">{chips_html}</div>'
            f"</div>"
            f'<div class="agent-toolbar">'
            f'<button class="agent-card-trigger" id="agent-prepare-card" type="button">{esc(d["prepareCardAction"])}</button>'
            f"</div>"
            f'<form class="agent-composer" id="agent-chat-form">'
            f'<textarea id="agent-chat-input" rows="1" maxlength="1000" '
            f'placeholder="{esc(d["inputPlaceholder"])}" aria-label="{esc(d["inputAria"])}"></textarea>'
            f'<button class="primary agent-send-btn" id="agent-chat-send" type="submit">{esc(d["sendLabel"])}</button>'
            f"</form>"
            f"</div></dialog>"
        )

    def render_home_assistant_dock(self, lang: str) -> str:
        c = self.copy(lang)["contact"]
        open_aria = str(c["assistantButtonAria"])
        close_aria = str(c.get("assistantCloseAria") or c["assistantDialog"]["closeLabel"])
        pill_label = str(c.get("assistantDockPill") or c["assistantButton"])
        launcher_html = (
            f'\n  <div class="agent-dock" id="agent-assistant-dock">'
            f'<button class="agent-dock-launcher" id="open-agent-assistant" type="button" '
            f'aria-haspopup="dialog" aria-expanded="false" aria-controls="agent-assistant-dialog" '
            f'aria-label="{esc(open_aria)}" data-open-aria="{esc(open_aria)}" data-close-aria="{esc(close_aria)}">'
            f'<span class="agent-dock-pill" aria-hidden="true">{esc(pill_label)}</span>'
            f'<span class="agent-dock-medallion" aria-hidden="true">'
            f'{agent_logo_svg("agent-logo-icon agent-dock-glyph-open")}'
            f'<canvas class="agent-dock-canvas" aria-hidden="true"></canvas>'
            f'<svg class="agent-dock-glyph-close" viewBox="0 0 24 24" aria-hidden="true" fill="none" '
            f'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
            f'<path d="m6.5 9.5 5.5 5.5 5.5-5.5"/></svg>'
            f"</span></button></div>"
        )
        return launcher_html + self.render_contact_dialog(lang, dock=True)

    def render_logo(self, lang: str) -> str:
        c = self.copy(lang)["logo"]
        brand_base = f"{self.base}/assets/brand"
        downloads = (
            [
                ("AEL-Octahedron.svg", "正视图 SVG"),
                ("AEL-Oblique.svg", "斜视图 SVG"),
                ("AEL-Wordmark.svg", "横排字标 SVG"),
                ("AEL-Octahedron.png", "正视图 PNG"),
                ("AEL-GitHub.png", "GitHub 头像"),
            ]
            if lang == "zh"
            else [
                ("AEL-Octahedron.svg", "Octahedron SVG"),
                ("AEL-Oblique.svg", "Oblique SVG"),
                ("AEL-Wordmark.svg", "Wordmark SVG"),
                ("AEL-Octahedron.png", "Octahedron PNG"),
                ("AEL-GitHub.png", "GitHub Avatar"),
            ]
        )
        dl_links = "".join(
            f'<a class="text-link" href="{esc(brand_base + "/" + fname)}"><span>{esc(label)}</span></a>'
            for fname, label in downloads
        )
        return (
            f'    <section class="logo-studio">\n'
            f'      <div class="logo-studio-head">\n'
            f"        <div>\n"
            f'          <div class="kicker">{esc(c["kicker"])}</div>\n'
            f'          <h1>{esc(c["title"])}</h1>\n'
            f'          <p>{esc(c["lead"])}</p>\n'
            f"        </div>\n"
            f'        <button class="logo-export-btn" id="export" type="button" aria-label="{esc(c["exportAria"])}">'
            f'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'
            f'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>'
            f'<span>{esc(c["exportLabel"])}</span></button>\n'
            f"      </div>\n"
            f'      <canvas id="model" tabindex="0" role="img" aria-label="{esc(c["canvasAria"])}"></canvas>\n'
            f'      <p class="logo-hint"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'
            f'<path d="M12 2v20m-3-17 3-3 3 3M9 19l3 3 3-3M2 12h20m-17 3-3-3 3-3m14 6 3-3-3-3"/></svg>{esc(c["hint"])}</p>\n'
            f'      <div class="logo-buttons" role="group" aria-label="{esc(c["groupAria"])}">\n'
            f'        <button id="face" type="button" aria-pressed="false">'
            f'<svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true">'
            f'<circle cx="12" cy="4" r="3"/><circle cx="19" cy="8" r="1.8"/><circle cx="19" cy="16" r="3"/>'
            f'<circle cx="12" cy="20" r="1.8"/><circle cx="5" cy="16" r="3"/><circle cx="5" cy="8" r="1.8"/></svg>'
            f'{esc(c["faceLabel"])}</button>\n'
            f'        <button id="oblique" type="button" aria-pressed="true">'
            f'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
            f'<path d="M3 8 15 2l6 14-13 6L3 8l6 5 6-11m6 14L9 13l-1 9" stroke-width="1.3"/>'
            f'<g fill="currentColor" stroke="none"><circle cx="3" cy="8" r="1.9"/><circle cx="9" cy="13" r="2.5"/>'
            f'<circle cx="15" cy="2" r="1.9"/><circle cx="21" cy="16" r="1.9"/><circle cx="8" cy="22" r="1.9"/>'
            f'<circle cx="15" cy="11" r="1.3"/></g></svg>{esc(c["obliqueLabel"])}</button>\n'
            f'        <button id="animate" type="button" data-play="{esc(c["playLabel"])}" '
            f'data-pause="{esc(c["pauseLabel"])}" data-resume="{esc(c["resumeLabel"])}">'
            f'<svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><path id="glyph" d="M6 3 21 12 6 21Z"/></svg>'
            f'<span>{esc(c["playLabel"])}</span></button>\n'
            f"      </div>\n"
            f'      <div class="logo-downloads">\n'
            f'        <span class="logo-spec">{esc(c["specText"])}</span>\n'
            f'        <div class="logo-asset-links">{dl_links}</div>\n'
            f"      </div>\n"
            f"    </section>"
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
        }
        c = self.copy(lang)["people"]
        roles = [c["responsibilities"][key] for key in person["responsibilities"]]
        if roles:
            node["jobTitle"] = " · ".join(roles)
        if person["researchAreas"]:
            node["knowsAbout"] = [c["areas"][key] for key in person["researchAreas"]]
        description = self.loc(person, "position", lang) or " · ".join(self.loc(person, "researchInterests", lang) or [])
        if description:
            node["description"] = description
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
        theme_keywords = [
            self.theme_title(tid, lang) for tid in (item.get("themeIds") or []) if tid in self.theme_by_id
        ]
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
        logo_url = self.absolute(f"{self.base}/assets/brand/AEL-Octahedron.png")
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
                "width": 2048,
                "height": 2048,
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
            founders = [p for p in self.people if p.get("group") == "member" and p.get("isFounder")]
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

        page_schema_type = (
            "ContactPage"
            if page_id == "contact"
            else ("WebPage" if page_id in {"project-detail", "logo"} else "CollectionPage")
        )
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
            linked_pids = [
                pid for pid in dict.fromkeys(project.get("peopleIds") or []) if pid in self.person_by_id
            ]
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
                {
                    "@type": "ScholarlyArticle",
                    "@id": f"{en_pubs_url}#{pub_id}",
                    "name": str(self.loc(self.pub_by_id[pub_id], "title", lang)),
                }
                for pub_id in (project.get("publicationIds") or [])
                if pub_id in self.pub_by_id
            ]
            if linked_pubs:
                proj_node["subjectOf"] = linked_pubs
            theme_kws = [
                self.theme_title(tid, lang) for tid in (project.get("themeIds") or []) if tid in self.theme_by_id
            ]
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
            nid = item["id"]
            label = item["labelZh"] if lang == "zh" else item["label"]
            if nid == "workshop":
                href = self.workshop_path(lang)
                current = ""
            elif nid == "news":
                href = "#news" if page_id == "home" else f'{self.page_path(lang, "home")}#news'
                current = ""
            else:
                href = self.page_path(lang, nid)
                current = ' aria-current="page"' if (not is_404 and active_nav == nid) else ""
            nav_items.append(f'<a href="{esc(href)}"{current}>{esc(label)}</a>')
            footer_nav_items.append(f'<a href="{esc(href)}">{esc(label)}</a>')

        if is_404:
            alternates = ""
            og_locale_alternate_meta = ""
            language_url = f"{self.base}/404.html" if lang == "zh" else f"{self.base}/zh/404.html"
        else:
            alternates = (
                "\n  ".join(
                    f'<link rel="alternate" hreflang="{esc(self.copy(l)["htmlLang"])}" href="{esc(self.absolute(self.page_path(l, route_slug)))}">'
                    for l in LANGUAGES
                )
                + f'\n  <link rel="alternate" hreflang="x-default" href="{esc(self.absolute(self.page_path("en", route_slug)))}">'
            )
            og_locale_alternate_meta = f'\n  <meta property="og:locale:alternate" content="{esc(self.copy(other)["ogLocale"])}">'
            language_url = self.page_path(other, route_slug)

        seo_copy = c.get("seo") or {}
        social_image_alt = str(seo_copy.get("socialImageAlt") or self.site["name"])

        gsc_tokens = parse_google_verification_tokens((self.site.get("seo") or {}).get("googleSiteVerification"))
        google_verification_meta = "".join(
            f'\n  <meta name="google-site-verification" content="{esc(tok)}">' for tok in gsc_tokens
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
            contact_email_link = f'\n          <a href="{esc(mailto)}">{esc(self.site["email"])}</a>'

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
        main_class = "" if page_id == "home" else ' class="wrap"'
        if page_id == "home":
            dialogs_html = self.render_home_dialogs(lang) + self.render_home_assistant_dock(lang)
        elif page_id == "contact":
            dialogs_html = self.render_contact_dialog(lang)
        else:
            dialogs_html = ""

        # Deduplicate institutional disclaimer on /people/ and keep homepage footer clean as in AEL-Home
        footer_note_text = "" if page_id in {"home", "people", "logo"} else esc(c["footerNote"])

        return self.template.substitute(
            html_lang=esc(c["htmlLang"]),
            page_title=esc(page_title),
            description=esc(description),
            robots="noindex,follow" if is_404 else "index,follow",
            google_analytics_tag=google_analytics_tag(self.ga_id),
            google_verification_meta=google_verification_meta,
            canonical=esc(canonical),
            alternates=alternates,
            lab_name=esc(self.site["name"]),
            og_locale=esc(c["ogLocale"]),
            og_locale_alternate_meta=og_locale_alternate_meta,
            social_image_meta=social_image_meta,
            twitter_card="summary_large_image" if social_image_meta else "summary",
            twitter_image_alt_meta=twitter_image_alt_meta,
            asset_base=asset_base_escaped,
            extra_head="",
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
            main_class=main_class,
            body=body_html,
            footer_tagline=esc(c["footerTagline"]),
            footer_nav_aria=esc(c["footerNavAria"]),
            footer_navigation="".join(footer_nav_items),
            logo_url=esc(self.page_path(lang, "logo")),
            logo_nav_label=esc(c["logoNavLabel"]),
            contact_email_link=contact_email_link,
            footer_note=footer_note_text,
            copyright_year=esc(self.site.get("copyrightYear", 2026)),
            dialogs=dialogs_html,
        )


WORKSHOP_ROUTES = ("", "glee", "bell", "scml", "frontier", "rankings", "feedback", "me")
WORKSHOP_NOTICES = {
    Path("THIRD-PARTY-NOTICES.txt"), Path("fonts/inter-OFL.txt"), Path("fonts/fraunces-OFL.txt"),
}
WORKSHOP_EXTENSIONS = {
    ".html", ".css", ".js", ".mjs", ".png", ".jpg", ".jpeg", ".webp", ".svg",
    ".ico", ".gif", ".avif", ".woff", ".woff2", ".ttf", ".otf",
}


def add_workshop_analytics(content: bytes, relative: Path, ga_id: str) -> bytes:
    page = content.decode("utf-8")
    # The standalone game uses HTML's optional head tags in the upstream bundle.
    if relative == Path("Before_the_Bell.html") and "<head>" not in page:
        page = page.replace("<meta charset=", "<head>\n<meta charset=", 1)
        page = page.replace("<main>", "</head>\n<main>", 1)
    if not (0 <= page.find("<head>") < page.find("</title>") < page.find("</head>")):
        raise ValueError(f"Expected a title inside the Agent Workshop head: {relative}")

    if relative == Path("feedback/index.html"):
        # Keep the feedback board's existing CSP and allow only this inline bootstrap.
        meta = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]+)">', page)
        if not meta or meta.end() > page.index("</title>"):
            raise ValueError("Expected feedback Content-Security-Policy before analytics")
        policy = dict(part.strip().split(" ", 1) for part in meta[1].split(";") if part.strip())
        digest = b64encode(sha256(analytics_init(ga_id, workshop=True).encode()).digest()).decode()
        endpoints = "https://www.googletagmanager.com https://*.google-analytics.com"
        policy["script-src"] += f" https://www.googletagmanager.com/gtag/ 'sha256-{digest}'"
        policy["connect-src"] += f" {endpoints} https://analytics.google.com https://*.analytics.google.com"
        policy["img-src"] = f"{policy.get('img-src', policy['default-src'])} {endpoints}"
        page = page.replace(meta[1], "; ".join(f"{key} {value}" for key, value in policy.items()), 1)

    tag = google_analytics_tag(ga_id, workshop=True)
    return page.replace("</title>", "</title>" + tag, 1).encode("utf-8")


def workshop_files(source: Path, base: str, ga_id: str | None = None) -> dict[Path, bytes]:
    """Package only the published browser bundle, never the game servers or local state."""
    if source.is_symlink() or not source.is_dir():
        raise ValueError(f"Expected a real Agent Workshop directory at {source}")
    files = {}
    for path in sorted(source.rglob("*")):
        relative = path.relative_to(source)
        if path.is_symlink() or any(part.startswith(".") for part in relative.parts):
            raise ValueError(f"Hidden file or symlink in Agent Workshop: {relative}")
        if path.is_dir():
            continue
        if not path.is_file() or (path.suffix not in WORKSHOP_EXTENSIONS and relative not in WORKSHOP_NOTICES):
            raise ValueError(f"Unexpected file in Agent Workshop: {relative}")
        content = path.read_bytes()
        if path.suffix == ".html":
            content = content.replace(
                b'data-workshop-base="/workshop/"', f'data-workshop-base="{base}/workshop/"'.encode()
            )
            if ga_id:
                content = add_workshop_analytics(content, relative, ga_id)
        files[relative] = content
    entries = {Path(route) / "index.html" for route in WORKSHOP_ROUTES}
    entries.add(Path("Before_the_Bell.html"))
    for required in sorted(entries | WORKSHOP_NOTICES):
        if not files.get(required):
            raise ValueError(f"Missing Agent Workshop file: {required}")
    return files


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
    parser.add_argument("--google-analytics-id", help="Override Google Analytics 4 Measurement ID (G-XXXXXXXXXX)")
    args = parser.parse_args()

    site = load_json(DATA_DIR / "site.json")
    research = load_json(DATA_DIR / "research.json")
    people = load_json(DATA_DIR / "people.json")
    projects = load_json(DATA_DIR / "projects.json")
    publications = load_json(DATA_DIR / "publications.json")
    news = load_json(DATA_DIR / "news.json")
    featured_research = load_json(DATA_DIR / "featured-research.json")

    if not isinstance(site, dict):
        raise ValueError("data/site.json must be a JSON object")
    if not isinstance(featured_research, dict):
        raise ValueError("data/featured-research.json must be a JSON object")
    if not all(isinstance(x, list) for x in (research, people, projects, publications, news)):
        raise ValueError("research, people, projects, publications, and news JSON files must be arrays")

    if args.site_url is not None:
        site["siteOrigin"] = args.site_url
    if args.base_path is not None:
        site["basePath"] = args.base_path
    if args.google_site_verification is not None:
        site.setdefault("seo", {})["googleSiteVerification"] = args.google_site_verification
    if args.google_analytics_id is not None:
        site.setdefault("seo", {})["googleAnalyticsId"] = args.google_analytics_id

    validate_data(site, research, people, projects, publications, news, featured_research)
    builder = SiteBuilder(site, research, people, projects, publications, news, featured_research)

    workshop = workshop_files(SOURCE_DIR / "workshop", builder.base, builder.ga_id)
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
    shutil.copyfile(SOURCE_DIR / "assets/brand/favicon.ico", output / "favicon.ico")

    title_sep = str((site.get("seo") or {}).get("titleSeparator") or "|").strip() or "|"
    sitemap_entries: list[tuple[str, str]] = []
    page_renderers = {
        "home": builder.render_home,
        "research": builder.render_research,
        "projects": builder.render_projects,
        "people": builder.render_people,
        "publications": builder.render_publications,
        "contact": builder.render_contact,
        "logo": builder.render_logo,
    }

    for lang in LANGUAGES:
        c = builder.copy(lang)
        seo_pages = (c.get("seo") or {}).get("pages") or {}
        for slug in MAIN_PAGES:
            page_seo = seo_pages.get(slug) or {}
            if slug == "home":
                title = str(
                    page_seo.get("title") or f'{site["name"]} {title_sep} What emerges when AI agents share a world?'
                )
                desc = str(page_seo.get("description") or c["siteDescription"])
                active = None
            else:
                sec = c[slug]
                title = str(page_seo.get("title") or f'{sec["title"]} {title_sep} {site["name"]}')
                desc = str(
                    page_seo.get("description") or sec.get("lead") or sec.get("collabBody") or c["siteDescription"]
                )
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

    legacy = output / "playground/index.html"
    legacy.parent.mkdir(parents=True)
    shutil.copyfile(SOURCE_DIR / "templates/playground.html", legacy)
    for relative, content in workshop.items():
        dest = output / "workshop" / relative
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(content)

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

    extra = " + Agent Workshop + /playground/ redirect"
    print(f"Built {len(sitemap_entries)} indexable bilingual pages + 404.html + zh/404.html{extra} in {output}")
    print(f"Canonical site: {builder.absolute(builder.base + '/')}")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, TypeError, OSError) as err:
        raise SystemExit(f"Build failed: {err}") from err
