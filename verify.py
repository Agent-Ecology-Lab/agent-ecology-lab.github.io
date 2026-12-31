#!/usr/bin/env python3
"""Verify generated static pages, bilingual alternates, SEO metadata, Warm Paper & Etched Teal theme, 3D octahedron brand marks, self-hosted fonts, and local links."""

from __future__ import annotations

import argparse
from collections import Counter
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import struct
from urllib.parse import unquote, urljoin, urlparse
import xml.etree.ElementTree as ET

from build import parse_google_analytics_id, workshop_files

ROOT = Path(__file__).resolve().parent
REQUIRED_TEAL_TOKENS = {
    "--paper": "#fafaf7",
    "--ink": "#202826",
    "--teal": "#00675b",
    "--soft": "#174d41",
    "--line": "#bfd3cd",
    "--panel": "#eff6f2",
}


class Document(HTMLParser):
    def __init__(self, text: str) -> None:
        super().__init__(convert_charrefs=True)
        self.ids: list[str] = []
        self.links: list[tuple[str, str]] = []
        self.lang = ""
        self.h1s = 0
        self.headings: list[tuple[int, str]] = []
        self.current_heading_level: int | None = None
        self.current_heading_parts: list[str] = []
        self.mains = 0
        self.canonical = ""
        self.alternates: dict[str, str] = {}
        self.icons: list[dict[str, str]] = []
        self.meta: dict[str, str] = {}
        self.meta_list: list[tuple[str, str]] = []
        self.title_parts: list[str] = []
        self.in_head = False
        self.ga_loaders: list[tuple[str, bool]] = []
        self.ga_configs: list[tuple[str, bool]] = []
        self.svg_depth = 0
        self.brand_link_depth = 0
        self.in_title = False
        self.structured_parts: list[str] = []
        self.in_structured = False
        self.visible_parts: list[str] = []
        self.in_script = False
        self.images_without_alt = 0
        self.content_images_with_empty_alt = 0
        self.directory_groups: list[str] = []
        self.section_groups: list[str] = []
        self.profiles: dict[str, tuple[str, list[str] | None]] = {}
        self.area_filters: list[str] = []
        self.feed(text)

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        data = dict(attrs)
        if data.get("id"):
            self.ids.append(data["id"] or "")
        if tag == "html":
            self.lang = data.get("lang") or ""
        if tag == "head":
            self.in_head = True
        if tag == "svg":
            self.svg_depth += 1
        if tag == "a" and "brand" in (data.get("class") or "").split():
            self.brand_link_depth += 1
        elif self.brand_link_depth > 0 and tag == "a":
            self.brand_link_depth += 1
        if tag in {"h1", "h2", "h3", "h4", "h5", "h6"}:
            lvl = int(tag[1])
            if lvl == 1:
                self.h1s += 1
            self.current_heading_level = lvl
            self.current_heading_parts = []
        if tag == "main":
            self.mains += 1
        if tag == "section":
            group = self.section_groups[-1] if self.section_groups else ""
            if "directory-group" in (data.get("class") or "").split():
                group = data.get("id") or ""
                self.directory_groups.append(group)
            self.section_groups.append(group)
        if tag == "article":
            group = self.section_groups[-1] if self.section_groups else ""
            if group or "data-areas" in data:
                areas = data.get("data-areas")
                self.profiles[data.get("id") or ""] = (group, sorted(areas.split()) if areas is not None else None)
        if tag == "button" and "data-area-filter" in data:
            self.area_filters.append(data.get("data-area-filter") or "")
        if tag == "title" and self.in_head and self.svg_depth == 0:
            self.in_title = True
        if tag == "script":
            self.in_script = True
            self.in_structured = data.get("type") == "application/ld+json"
            src = data.get("src") or ""
            if "googletagmanager.com/gtag/js" in src:
                self.ga_loaders.append((src, self.in_head))
        if tag == "img":
            if "alt" not in data or data["alt"] is None:
                self.images_without_alt += 1
            elif not data["alt"].strip() and self.brand_link_depth == 0:
                self.content_images_with_empty_alt += 1
        if tag == "meta":
            key = data.get("name") or data.get("property")
            if key:
                val = data.get("content") or ""
                self.meta[key] = val
                self.meta_list.append((key, val))
        if tag == "link":
            rel_val = (data.get("rel") or "").strip().lower()
            if rel_val == "canonical":
                self.canonical = data.get("href") or ""
            if rel_val == "alternate":
                self.alternates[data.get("hreflang") or ""] = data.get("href") or ""
            if rel_val in {"icon", "shortcut icon", "apple-touch-icon", "apple-touch-icon-precomposed"}:
                self.icons.append(
                    {
                        "rel": rel_val,
                        "type": (data.get("type") or "").strip().lower(),
                        "sizes": (data.get("sizes") or "").strip().lower(),
                        "href": data.get("href") or "",
                    }
                )
        for attr in ("href", "src"):
            if attr in data:
                self.links.append((tag, data[attr] or ""))

    def handle_endtag(self, tag: str) -> None:
        if tag == "head":
            self.in_head = False
        if tag == "section" and self.section_groups:
            self.section_groups.pop()
        if tag == "svg" and self.svg_depth > 0:
            self.svg_depth -= 1
        if tag == "a" and self.brand_link_depth > 0:
            self.brand_link_depth -= 1
        if tag in {"h1", "h2", "h3", "h4", "h5", "h6"} and self.current_heading_level == int(tag[1]):
            text = " ".join("".join(self.current_heading_parts).split())
            self.headings.append((self.current_heading_level, text))
            self.current_heading_level = None
            self.current_heading_parts = []
        if tag == "title":
            self.in_title = False
        if tag == "script":
            self.in_script = False
            self.in_structured = False

    def handle_data(self, data: str) -> None:
        if self.in_script and not self.in_structured:
            for ga_id in re.findall(r"\bgtag\s*\(\s*['\"]config['\"]\s*,\s*['\"]([^'\"]+)['\"]", data):
                self.ga_configs.append((ga_id, self.in_head))
        if self.in_title:
            self.title_parts.append(data)
        if self.current_heading_level is not None:
            self.current_heading_parts.append(data)
        if self.in_structured:
            self.structured_parts.append(data)
        if not self.in_script:
            self.visible_parts.append(data)

    def check_analytics(self, label: str, ga_id: str | None, errors: list[str]) -> None:
        if not ga_id:
            if self.ga_loaders or self.ga_configs:
                errors.append(f"{label}: unexpected GA4 loader or config")
            return
        src = f"https://www.googletagmanager.com/gtag/js?id={ga_id}"
        if self.ga_loaders != [(src, True)]:
            errors.append(f"{label}: expected one GA4 loader for {ga_id} inside <head>")
        if self.ga_configs != [(ga_id, True)]:
            errors.append(f"{label}: expected one GA4 config for {ga_id} inside <head>")

    def check_directory(self, label: str, people: list[dict], errors: list[str]) -> None:
        if "people-list" not in self.ids:
            errors.append(f"{label}: missing #people-list container")
        groups = {"member": "members", "advisor": "advisors", "collaborator": "collaborators", "alumnus": "alumni"}
        populated = {p["group"] for p in people}
        expected_groups = [anchor for group, anchor in groups.items() if group in populated]
        if self.directory_groups != expected_groups:
            errors.append(f"{label}: expected directory sections {expected_groups}, got {self.directory_groups}")
        filters = ["all", "micro", "meso", "macro"] if people else []
        if self.area_filters != filters:
            errors.append(f"{label}: expected area filters {filters}, got {self.area_filters}")
        for person in people:
            pid = person["id"]
            expected = (groups[person["group"]], sorted(person["researchAreas"]))
            if self.profiles.get(pid) != expected:
                errors.append(f"{label}: expected profile #{pid} in {expected}, got {self.profiles.get(pid)}")
        for pid in self.profiles.keys() - {p["id"] for p in people}:
            errors.append(f"{label}: unexpected directory profile #{pid}")


def read_png_size(path: Path) -> tuple[int, int] | None:
    raw = path.read_bytes()
    if len(raw) < 24 or raw[:8] != b"\x89PNG\r\n\x1a\n" or raw[12:16] != b"IHDR":
        return None
    w, h = struct.unpack(">II", raw[16:24])
    return int(w), int(h)


def read_ico_sizes(path: Path) -> set[tuple[int, int]] | None:
    raw = path.read_bytes()
    if len(raw) < 6:
        return None
    reserved, ico_type, count = struct.unpack("<HHH", raw[:6])
    if reserved != 0 or ico_type != 1 or count < 1 or len(raw) < 6 + 16 * count:
        return None
    sizes: set[tuple[int, int]] = set()
    for idx in range(count):
        entry = raw[6 + 16 * idx : 22 + 16 * idx]
        w_byte, h_byte = entry[0], entry[1]
        sizes.add((w_byte or 256, h_byte or 256))
    return sizes


def check_brand_fonts_and_css(root: Path, errors: list[str]) -> None:
    brand_dir = root / "assets/brand"
    svg_checks = [
        ("AEL-Octahedron.svg", 6, 6),
        ("mark.svg", 6, 6),
        ("AEL-Oblique.svg", 6, 12),
        ("favicon.svg", 6, 0),
    ]
    for fname, exp_circles, exp_paths in svg_checks:
        fpath = brand_dir / fname
        if not fpath.is_file():
            errors.append(f"Missing required brand SVG: assets/brand/{fname}")
            continue
        raw_svg = fpath.read_text(encoding="utf-8")
        if "#00675b" not in raw_svg.lower():
            errors.append(f"assets/brand/{fname}: expected signature AEL Teal (#00675B)")
        tree = ET.parse(fpath)
        circles = tree.findall(".//{*}circle")
        paths = tree.findall(".//{*}path")
        if len(circles) != exp_circles or len(paths) != exp_paths:
            errors.append(
                f"assets/brand/{fname}: expected {exp_circles} circles and {exp_paths} paths, got {len(circles)} and {len(paths)}"
            )

    for asset in (
        "AEL-Wordmark.svg",
        "AEL-Octahedron.png",
        "AEL-GitHub.png",
        "favicon.ico",
        "favicon-16.png",
        "favicon-32.png",
        "favicon-48.png",
        "favicon-96.png",
        "favicon-192.png",
        "apple-touch-icon-180.png",
        "og-cover.svg",
        "og-cover.png",
    ):
        if not (brand_dir / asset).is_file():
            errors.append(f"Missing required brand asset: assets/brand/{asset}")

    expected_png_sizes = {
        "favicon-16.png": (16, 16),
        "favicon-32.png": (32, 32),
        "favicon-48.png": (48, 48),
        "favicon-96.png": (96, 96),
        "favicon-192.png": (192, 192),
        "apple-touch-icon-180.png": (180, 180),
    }
    for png_name, want_size in expected_png_sizes.items():
        png_path = brand_dir / png_name
        if png_path.is_file() and read_png_size(png_path) != want_size:
            errors.append(f"assets/brand/{png_name}: expected PNG dimensions {want_size}, got {read_png_size(png_path)}")

    brand_ico = brand_dir / "favicon.ico"
    root_ico = root / "favicon.ico"
    if brand_ico.is_file():
        ico_sizes = read_ico_sizes(brand_ico)
        required_ico_sizes = {(16, 16), (32, 32), (48, 48)}
        if ico_sizes is None or not required_ico_sizes.issubset(ico_sizes):
            errors.append(f"assets/brand/favicon.ico: expected embedded sizes {sorted(required_ico_sizes)}, got {ico_sizes}")
    if not root_ico.is_file():
        errors.append("Missing root /favicon.ico fallback for search crawlers")
    elif brand_ico.is_file() and root_ico.read_bytes() != brand_ico.read_bytes():
        errors.append("Root /favicon.ico must match assets/brand/favicon.ico")

    # Ensure obsolete pure-B&W assets do not remain
    for obsolete in ("mark-black.svg", "mark-white.svg", "wordmark-horizontal-black.svg"):
        if (brand_dir / obsolete).exists():
            errors.append(f"Obsolete B&W brand file still present: assets/brand/{obsolete}")

    fonts_dir = root / "assets/fonts"
    for font_asset in (
        "inter-regular.woff",
        "inter-bold.woff",
        "fraunces-regular.woff",
        "fraunces-italic.woff",
        "OFL.txt",
    ):
        if not (fonts_dir / font_asset).is_file():
            errors.append(f"Missing self-hosted font asset: assets/fonts/{font_asset}")

    if not (root / "assets/ael-particles.js").is_file():
        errors.append("Missing required hero particle script: assets/ael-particles.js")
    if (root / "assets/home/glee-negotiation.webp").exists():
        errors.append("Obsolete GLEE raster illustration still present: assets/home/glee-negotiation.webp")

    tokens_path = root / "assets/design-tokens.css"
    if not tokens_path.is_file():
        errors.append("Missing design-tokens.css")
    else:
        tokens_txt = tokens_path.read_text(encoding="utf-8").lower()
        for tok, hex_val in REQUIRED_TEAL_TOKENS.items():
            if not re.search(rf"{re.escape(tok)}\s*:\s*{re.escape(hex_val)}\b", tokens_txt):
                errors.append(f"design-tokens.css missing required Teal token {tok}: {hex_val}")
        if '[data-surface="inverse"]' in tokens_txt:
            errors.append("design-tokens.css contains obsolete B&W inverse surface rule")

    for css_path in sorted((root / "assets").rglob("*.css")):
        rel_css = css_path.relative_to(root).as_posix()
        css_txt = css_path.read_text(encoding="utf-8")
        if re.search(r"@import\s+url\s*\(\s*['\"]?https?://", css_txt, re.IGNORECASE):
            errors.append(f"{rel_css}: external CSS @import is forbidden")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", nargs="?", default="dist")
    parser.add_argument("--base-path", default=None, help="Override prefix inferred from the home canonical URL")
    parser.add_argument("--google-analytics-id", help="Match the build override, or pass an empty string to disable")
    args = parser.parse_args()

    root = Path(args.directory)
    if not root.is_absolute():
        root = ROOT / root
    root = root.resolve()

    errors: list[str] = []
    if not root.is_dir():
        raise SystemExit(f"Verification failed: output directory does not exist: {root}")

    if (root / "examples").exists() or list(root.rglob("*.example.json")):
        errors.append("Example data files leaked into production output")
    if list((root / "assets").rglob("*.py")):
        errors.append("Python helper scripts leaked into generated dist/assets/")

    site_cfg = json.loads((ROOT / "data/site.json").read_text(encoding="utf-8"))
    expected_ga_id = parse_google_analytics_id(
        args.google_analytics_id if args.google_analytics_id is not None
        else (site_cfg.get("seo") or {}).get("googleAnalyticsId")
    )
    published_people = [
        p
        for p in json.loads((ROOT / "data/people.json").read_text(encoding="utf-8"))
        if p.get("publish") is True and p.get("isExample") is False
    ]
    published_pubs = [
        p
        for p in json.loads((ROOT / "data/publications.json").read_text(encoding="utf-8"))
        if p.get("publish") is True and p.get("isExample") is False
    ]
    published_news = [
        n
        for n in json.loads((ROOT / "data/news.json").read_text(encoding="utf-8"))
        if n.get("publish") is True and n.get("isExample") is False
    ]
    featured_research = json.loads((ROOT / "data/featured-research.json").read_text(encoding="utf-8"))
    featured_active = (
        isinstance(featured_research, dict)
        and featured_research.get("publish") is True
        and featured_research.get("isExample") is False
    )
    member_ids = {p["id"] for p in published_people if p["group"] == "member"}

    check_brand_fonts_and_css(root, errors)

    raw_pages = {path.resolve(): path.read_text(encoding="utf-8") for path in root.rglob("*.html")}
    # Workshop pages have their own navigation and share one URL per language pair.
    workshop = root / "workshop"
    pages = {}
    workshop_pages = {}
    redirect_path = root / "playground/index.html"
    for path, txt in raw_pages.items():
        collection = workshop_pages if path.is_relative_to(workshop) else pages
        doc = Document(txt)
        doc.check_analytics(path.relative_to(root).as_posix(), None if path == redirect_path else expected_ga_id, errors)
        collection[path] = doc
    redirect = pages.pop(redirect_path, None)
    if not redirect:
        errors.append("Missing /playground/ redirect")
    else:
        if redirect.meta.get("referrer") != "no-referrer" or redirect.meta.get("robots") != "noindex,follow":
            errors.append("Playground redirect must suppress referrers and indexing")
        if redirect.links != [("a", "../workshop/?lang=en"), ("a", "../workshop/?lang=zh")]:
            errors.append("Legacy Playground links must stay on the website")
        legacy = raw_pages[redirect_path]
        if 'new URL("../workshop/", location.href)' not in legacy or "location.replace(target.href)" not in legacy:
            errors.append("Legacy Playground must replace the history entry with /workshop/")

    home = pages.get((root / "index.html").resolve())
    if home is None:
        raise SystemExit("Verification failed: generated index.html is missing")

    home_url = urlparse(home.canonical)
    base = args.base_path.rstrip("/") if args.base_path is not None else home_url.path.rstrip("/")
    origin = f"{home_url.scheme}://{home_url.netloc}"

    def local_path(url_path: str) -> Path | None:
        decoded = unquote(url_path)
        if base and not (decoded == base or decoded.startswith(base + "/")):
            return None
        relative = decoded[len(base) :].lstrip("/")
        result = (root / relative).resolve()
        if not result.is_relative_to(root):
            return None
        if decoded.endswith("/") or not relative:
            result /= "index.html"
        return result

    expected = workshop_files(ROOT / "source/workshop", base, expected_ga_id)
    if expected != workshop_files(workshop, ""):
        errors.append("The published Agent Workshop files differ from the public bundle")
    for path, doc in workshop_pages.items():
        label = path.relative_to(root).as_posix()
        if path.name == "index.html" and f'data-workshop-base="{base}/workshop/"' not in raw_pages[path]:
            errors.append(f"{label}: incorrect Agent Workshop base path")
        if re.search(r"<iframe\b", raw_pages[path], re.I):
            errors.append(f"{label}: Agent Workshop must run without a frame")
        if any("mark.svg" in ic["href"] for ic in doc.icons):
            errors.append(f"{label}: Agent Workshop must use tiled favicon.svg rather than bare mark.svg")
        for tag, link in doc.links:
            url = urlparse(urljoin(f"{origin}{base}/{label}", link))
            if url.scheme in {"http", "https"} and url.netloc == home_url.netloc:
                # The workshop also links to the absolute, unprefixed academic website.
                target = local_path(url.path)
                if target is None and base and tag == "a" and link.startswith(origin + "/"):
                    target = local_path(base + url.path)
                if target is None or not target.is_file():
                    errors.append(f"{label}: broken local {tag} link {link}")

    expected_routes = [
        "index.html",
        "research/index.html",
        "projects/index.html",
        "people/index.html",
        "publications/index.html",
        "contact/index.html",
        "logo/index.html",
        "zh/index.html",
        "zh/research/index.html",
        "zh/projects/index.html",
        "zh/people/index.html",
        "zh/publications/index.html",
        "zh/contact/index.html",
        "zh/logo/index.html",
        "404.html",
        "zh/404.html",
    ]
    for rel in expected_routes:
        if not (root / rel).is_file():
            errors.append(f"Missing expected page: {rel}")

    seen_canonicals: set[str] = set()
    seen_titles: dict[str, str] = {}
    seen_descriptions: dict[str, str] = {}
    for path, doc in sorted(pages.items()):
        label = path.relative_to(root).as_posix()
        raw_html = raw_pages[path]
        is_error_page = label in {"404.html", "zh/404.html"}
        if doc.h1s != 1 or doc.mains != 1:
            errors.append(f"{label}: expected 1 <h1> and 1 <main>, got h1={doc.h1s}, main={doc.mains}")
        if not doc.headings or doc.headings[0][0] != 1:
            errors.append(f"{label}: first heading must be <h1>")
        prev_lvl = 0
        for lvl, htxt in doc.headings:
            if prev_lvl and lvl > prev_lvl + 1:
                errors.append(f"{label}: skipped heading level h{prev_lvl} -> h{lvl} ({htxt!r})")
            prev_lvl = lvl

        if '<span class="logoframe">' not in raw_html or "<canvas" not in raw_html:
            errors.append(f"{label}: missing interactive masthead .logoframe canvas")

        expected_lang = "zh-CN" if label.startswith("zh/") else "en"
        lang = "zh" if label.startswith("zh/") else "en"
        expected_workshop_links = 3 if label in {"index.html", "zh/index.html"} else 2
        if doc.links.count(("a", f"{base}/workshop/?lang={lang}")) != expected_workshop_links:
            errors.append(
                f"{label}: expected {expected_workshop_links} localized Agent Workshop links, "
                f"got {doc.links.count(('a', f'{base}/workshop/?lang={lang}'))}"
            )
        if doc.lang != expected_lang:
            errors.append(f"{label}: expected html lang={expected_lang}, got {doc.lang}")
        page_title = "".join(doc.title_parts).strip()
        if not page_title:
            errors.append(f"{label}: empty <title>")
        elif "Agent Ecology Lab" not in page_title:
            errors.append(f"{label}: <title> must include official brand name 'Agent Ecology Lab'")
        if label == "index.html" and page_title != "Agent Ecology Lab | What emerges when AI agents share a world?":
            errors.append(
                f"index.html: expected <title> 'Agent Ecology Lab | What emerges when AI agents share a world?', got {page_title!r}"
            )
        if label == "zh/index.html" and page_title != "Agent Ecology Lab | 当 AI 智能体共享一个世界，会涌现出什么？":
            errors.append(
                f"zh/index.html: expected <title> 'Agent Ecology Lab | 当 AI 智能体共享一个世界，会涌现出什么？', got {page_title!r}"
            )
        if page_title in seen_titles:
            errors.append(f"{label}: duplicate <title> shared with {seen_titles[page_title]}: {page_title!r}")
        seen_titles[page_title] = label

        if doc.meta.get("theme-color", "").upper() != "#FAFAF7":
            errors.append(f"{label}: expected meta theme-color=#FAFAF7, got {doc.meta.get('theme-color')!r}")

        if doc.images_without_alt:
            errors.append(f"{label}: {doc.images_without_alt} <img> missing alt attribute")
        if doc.content_images_with_empty_alt:
            errors.append(f"{label}: {doc.content_images_with_empty_alt} content <img> has empty alt attribute")
        duplicates = [k for k, cnt in Counter(doc.ids).items() if cnt > 1]
        if duplicates:
            errors.append(f"{label}: duplicate element IDs: {duplicates}")
        if doc.canonical in seen_canonicals:
            errors.append(f"{label}: duplicate canonical URL {doc.canonical}")
        seen_canonicals.add(doc.canonical)
        if local_path(urlparse(doc.canonical).path) != path:
            errors.append(f"{label}: canonical URL {doc.canonical} does not resolve to file")

        required_meta = (
            "description",
            "viewport",
            "theme-color",
            "application-name",
            "og:type",
            "og:site_name",
            "og:title",
            "og:description",
            "og:url",
            "og:locale",
            "og:image",
            "og:image:alt",
            "twitter:card",
            "twitter:title",
            "twitter:description",
            "twitter:image",
            "twitter:image:alt",
        )
        for meta_key in required_meta:
            if not doc.meta.get(meta_key):
                errors.append(f"{label}: missing meta {meta_key}")
        if doc.meta.get("application-name") != "Agent Ecology Lab":
            errors.append(f"{label}: application-name must be 'Agent Ecology Lab'")
        if doc.meta.get("og:site_name") != "Agent Ecology Lab":
            errors.append(f"{label}: og:site_name must be 'Agent Ecology Lab'")
        png_icon_sizes = {ic["sizes"] for ic in doc.icons if ic["rel"] == "icon" and ic["type"] == "image/png"}
        for req_sz in ("16x16", "32x32", "48x48", "96x96", "192x192"):
            if req_sz not in png_icon_sizes:
                errors.append(f"{label}: missing Google Search / tab PNG icon size {req_sz}")
        if not any(ic["rel"] == "icon" and ic["type"] == "image/svg+xml" and ic["sizes"] == "any" for ic in doc.icons):
            errors.append(f"{label}: missing <link rel='icon' type='image/svg+xml' sizes='any'>")
        if any("?v=" not in ic["href"] for ic in doc.icons):
            errors.append(f"{label}: all favicon and apple-touch-icon links must include a ?v= version parameter")
        if doc.meta.get("og:url") != doc.canonical:
            errors.append(f"{label}: og:url does not match canonical")
        if doc.meta.get("og:image"):
            img_parsed = urlparse(doc.meta["og:image"])
            img_local = local_path(img_parsed.path)
            if img_local is None or not img_local.is_file():
                errors.append(f"{label}: og:image does not point to an existing generated asset: {doc.meta['og:image']}")

        desc_val = (doc.meta.get("description") or "").strip()
        if not is_error_page:
            if desc_val in seen_descriptions:
                errors.append(f"{label}: duplicate meta description shared with {seen_descriptions[desc_val]}")
            seen_descriptions[desc_val] = label
            if doc.meta.get("robots") != "index,follow":
                errors.append(f"{label}: expected robots=index,follow on public page, got {doc.meta.get('robots')!r}")
            if not doc.meta.get("og:locale:alternate"):
                errors.append(f"{label}: missing og:locale:alternate")
            if set(doc.alternates) != {"en", "zh-CN", "x-default"}:
                errors.append(f"{label}: incomplete hreflang alternates {set(doc.alternates)}")
            for alt_lang, alt_href in doc.alternates.items():
                target_file = local_path(urlparse(alt_href).path)
                target_doc = pages.get(target_file) if target_file else None
                want_lang = "en" if alt_lang == "x-default" else alt_lang
                if target_doc is None or target_doc.lang != want_lang:
                    errors.append(f"{label}: invalid {alt_lang} alternate -> {alt_href}")
        elif doc.meta.get("robots") != "noindex,follow":
            errors.append(f"{label}: expected robots=noindex,follow")

        visible_text = " ".join(doc.visible_parts)
        if re.search(
            r"\b(?:TODO|TBD|PLACEHOLDER|Lorem ipsum|design-example)\b|example\.com|Preview example content|Design pack index",
            visible_text,
            re.IGNORECASE,
        ):
            errors.append(f"{label}: placeholder or preview-only text leaked into visible HTML")

        for mkey, mval in doc.meta_list:
            if mkey == "google-site-verification" and not re.fullmatch(r"[A-Za-z0-9_-]{8,256}", mval):
                errors.append(f"{label}: invalid google-site-verification meta content {mval!r}")

        try:
            structured = json.loads("".join(doc.structured_parts))
            if structured.get("@context") != "https://schema.org":
                errors.append(f"{label}: JSON-LD missing @context=https://schema.org")
            graph = structured.get("@graph")
            if not isinstance(graph, list) or not graph:
                errors.append(f"{label}: JSON-LD expected non-empty @graph list")
            else:
                def node_types(node: dict) -> set[str]:
                    t = node.get("@type")
                    if isinstance(t, list):
                        return {str(x) for x in t}
                    return {str(t)} if t else set()

                all_types: set[str] = set()
                for gnode in graph:
                    if isinstance(gnode, dict):
                        all_types |= node_types(gnode)

                if not ({"Organization", "ResearchOrganization"} & all_types):
                    errors.append(f"{label}: JSON-LD @graph missing Organization/ResearchOrganization")
                if label in {"index.html", "zh/index.html"}:
                    if "Organization" not in all_types or "WebSite" not in all_types:
                        errors.append(f"{label}: homepage JSON-LD must include both Organization and WebSite")
                if not is_error_page and label not in {"index.html", "zh/index.html"}:
                    if "BreadcrumbList" not in all_types:
                        errors.append(f"{label}: inner page JSON-LD missing BreadcrumbList")
                if label in {"people/index.html", "zh/people/index.html"}:
                    person_nodes = [n for n in graph if isinstance(n, dict) and "Person" in node_types(n)]
                    person_ids = [str(n.get("@id", "")).split("#")[-1] for n in person_nodes]
                    if Counter(person_ids) != Counter(p["id"] for p in published_people):
                        errors.append(f"{label}: Person JSON-LD nodes must match the published directory")
                    for pid, pnode in zip(person_ids, person_nodes):
                        if pid in member_ids:
                            if pnode.get("memberOf") != {"@id": f"{home.canonical}#organization"}:
                                errors.append(f"{label}: missing lab memberOf for {pid} in JSON-LD")
                        elif "memberOf" in pnode:
                            errors.append(f"{label}: non-member {pid} must not claim memberOf lab in JSON-LD")
                if label in {"publications/index.html", "zh/publications/index.html"}:
                    art_nodes = [n for n in graph if isinstance(n, dict) and "ScholarlyArticle" in node_types(n)]
                    if len(art_nodes) != len(published_pubs):
                        errors.append(
                            f"{label}: expected {len(published_pubs)} ScholarlyArticle JSON-LD nodes, got {len(art_nodes)}"
                        )
                if "/projects/" in f"/{label}" and not label.endswith("projects/index.html"):
                    if "ResearchProject" not in all_types:
                        errors.append(f"{label}: project detail JSON-LD missing ResearchProject")
        except json.JSONDecodeError:
            errors.append(f"{label}: invalid JSON-LD structured data")

        for tag, link in doc.links:
            if not link:
                errors.append(f"{label}: empty {tag} link attribute")
                continue
            parsed = urlparse(link)
            if parsed.scheme in {"mailto", "tel"}:
                continue
            if parsed.scheme and parsed.scheme not in {"http", "https"}:
                errors.append(f"{label}: unsupported URL scheme {parsed.scheme}")
                continue
            if tag == "link" and parsed.netloc in {"fonts.googleapis.com", "fonts.gstatic.com"}:
                errors.append(f"{label}: external font CDN link is forbidden ({link})")
                continue
            absolute = urlparse(urljoin(doc.canonical or (origin + "/"), link))
            if absolute.netloc != home_url.netloc:
                continue
            target = local_path(absolute.path)
            if target is None or not target.is_file():
                errors.append(f"{label}: broken local URL {link}")
            elif absolute.fragment and target.suffix == ".html":
                dest_doc = pages.get(target)
                if dest_doc is None or unquote(absolute.fragment) not in dest_doc.ids:
                    errors.append(f"{label}: broken local anchor {link}")

    try:
        sitemap = ET.parse(root / "sitemap.xml")
        url_nodes = sitemap.findall("{*}url")
        sitemap_urls = {node.findtext("{*}loc") for node in url_nodes}
        page_urls = {
            doc.canonical
            for p, doc in pages.items()
            if p.relative_to(root).as_posix() not in {"404.html", "zh/404.html"}
        }
        if sitemap_urls != page_urls:
            errors.append(f"sitemap.xml mismatch: sitemap={len(sitemap_urls)} vs indexable={len(page_urls)}")
        for unode in url_nodes:
            xhtml_alts = {
                link.attrib.get("hreflang")
                for link in unode.findall("{http://www.w3.org/1999/xhtml}link")
                if link.attrib.get("rel") == "alternate"
            }
            if xhtml_alts != {"en", "zh-CN", "x-default"}:
                errors.append(f"sitemap.xml entry {unode.findtext('{*}loc')} missing xhtml:link hreflang alternates")
        if any("localhost" in (u or "") or "127.0.0.1" in (u or "") for u in sitemap_urls) and home_url.hostname not in {
            "localhost",
            "127.0.0.1",
        }:
            errors.append("sitemap.xml contains localhost URLs")
    except (ET.ParseError, OSError) as err:
        errors.append(f"sitemap.xml error: {err}")

    robots_path = root / "robots.txt"
    if not robots_path.is_file():
        errors.append("robots.txt is missing")
    else:
        robots_txt = robots_path.read_text(encoding="utf-8")
        if f"Sitemap: {origin}{base}/sitemap.xml" not in robots_txt:
            errors.append("robots.txt missing expected Sitemap directive")
        if "Allow: /" not in robots_txt or re.search(r"^\s*Disallow:\s*/\s*$", robots_txt, re.MULTILINE):
            errors.append("robots.txt blocks root crawling")
    if not (root / ".nojekyll").is_file():
        errors.append(".nojekyll is missing")

    # Verify new AEL-Teal homepage interactive sections & 3-scale hero
    for home_rel in ("index.html", "zh/index.html"):
        home_file = root / home_rel
        if home_file.is_file():
            htext = home_file.read_text(encoding="utf-8")
            hdoc = pages[(root / home_rel).resolve()]
            hlang = "zh" if home_rel.startswith("zh/") else "en"
            hero_workshop_href = f'class="secondary" href="{base}/workshop/?lang={hlang}"'
            if hero_workshop_href not in htext:
                errors.append(f"{home_rel}: missing localized Agent Workshop hero CTA ({hero_workshop_href})")
            for view_key in ("single", "multiple", "system"):
                if f'data-view="{view_key}"' not in htext or f'data-copy="{view_key}"' not in htext:
                    errors.append(f"{home_rel}: missing 3-scale perspective {view_key!r}")
            if len(re.findall(r'class="machine\b', htext)) != 6:
                errors.append(f"{home_rel}: expected 6 inline .machine agents inside #ecology")
            if 'class="globe"' not in htext:
                errors.append(f"{home_rel}: missing emerging particle sphere canvas (.globe)")
            if "ael-particles.js" not in htext:
                errors.append(f"{home_rel}: missing hero particle ribbon script (ael-particles.js)")
            for req_id in (
                "ecology",
                "news",
                "news-list",
                "more-news",
                "projects",
                "publications",
                "agent-assistant-dock",
                "open-agent-assistant",
                "agent-assistant-dialog",
                "agent-chat-log",
                "agent-chat-form",
                "agent-chat-input",
                "agent-prepare-card",
            ):
                if req_id not in hdoc.ids:
                    errors.append(f"{home_rel}: missing required homepage element #{req_id}")
            if 'class="agent-dialog agent-dialog-dock"' not in htext or 'agent-logo-icon' not in htext:
                errors.append(f"{home_rel}: missing bottom-right Contact Agent Assistant dock or official logo online mark")
            if featured_active:
                for req_id in ("research", "research-heading"):
                    if req_id not in hdoc.ids:
                        errors.append(f"{home_rel}: missing Featured Research element #{req_id}")
                for marker in (
                    'class="ael-study"',
                    'class="study-eyebrow"',
                    'class="study-figure"',
                    'details class="study-note"',
                    'class="study-inside"',
                ):
                    if marker not in htext:
                        errors.append(f"{home_rel}: missing Featured Research markup ({marker})")
            if 'id="price"' in htext or "glee-negotiation.webp" in htext:
                errors.append(f"{home_rel}: obsolete GLEE price-slider module still present")
            for story in published_news:
                if story["id"] not in hdoc.ids:
                    errors.append(f"{home_rel}: missing news dialog #{story['id']}")

    # Verify /logo/ and /zh/logo/ interactive 3D octahedron studio
    for logo_rel in ("logo/index.html", "zh/logo/index.html"):
        logo_doc = pages.get((root / logo_rel).resolve())
        if logo_doc:
            for req_id in ("model", "face", "oblique", "animate", "export"):
                if req_id not in logo_doc.ids:
                    errors.append(f"{logo_rel}: missing required logo studio control #{req_id}")

    # Verify /contact/ and /zh/contact/ Contact Agent Assistant interactive dialog
    for contact_rel in ("contact/index.html", "zh/contact/index.html"):
        contact_doc = pages.get((root / contact_rel).resolve())
        if contact_doc:
            for req_id in (
                "open-agent-assistant",
                "agent-assistant-dialog",
                "agent-chat-log",
                "agent-chat-form",
                "agent-chat-input",
                "agent-prepare-card",
            ):
                if req_id not in contact_doc.ids:
                    errors.append(f"{contact_rel}: missing Contact Agent Assistant element #{req_id}")
    if not (root / "assets/ai/lab-assistant-index.md").is_file():
        errors.append("Missing generated assistant knowledge base: assets/ai/lab-assistant-index.md")

    # Verify People & Publications anchors
    for ppl_rel in ("people/index.html", "zh/people/index.html"):
        ppl_doc = pages.get((root / ppl_rel).resolve())
        if ppl_doc:
            ppl_doc.check_directory(ppl_rel, published_people, errors)
    for pub_rel in ("publications/index.html", "zh/publications/index.html"):
        pub_doc = pages.get((root / pub_rel).resolve())
        if pub_doc:
            for pub in published_pubs:
                if pub["id"] not in pub_doc.ids:
                    errors.append(f"{pub_rel}: missing publication anchor #{pub['id']}")

    if errors:
        print("Verification failed:")
        for err in errors:
            print(f"- {err}")
        raise SystemExit(1)

    total_bytes = sum(p.stat().st_size for p in root.rglob("*") if p.is_file())
    en_count = sum(
        1
        for p in pages
        if p.relative_to(root).as_posix() not in {"404.html", "zh/404.html"}
        and not p.relative_to(root).as_posix().startswith("zh/")
    )
    zh_count = sum(
        1
        for p in pages
        if p.relative_to(root).as_posix() != "zh/404.html"
        and p.relative_to(root).as_posix().startswith("zh/")
    )
    extra = f" + {len(workshop_pages)} Agent Workshop pages + /playground/ redirect"
    if expected_ga_id:
        print(f"GA4: {expected_ga_id} verified on {len(pages)} main and {len(workshop_pages)} Workshop pages. /playground/ excluded.")
    else:
        print("GA4: disabled on all pages.")
    print(
        f"PASS: {len(raw_pages)} HTML pages verified ({en_count} English routes + {zh_count} Chinese /zh/ routes + 404.html + zh/404.html{extra}); "
        "Warm Paper & Etched Teal (#FAFAF7/#00675B) tokens, self-hosted Inter & Fraunces fonts, 3D octahedron marks, "
        "3-scale hero, news dialogs & Featured Research spotlight, canonical/hreflang, JSON-LD, local links & sitemap all valid."
    )
    print(f"Static output size: {total_bytes:,} bytes.")


if __name__ == "__main__":
    main()
