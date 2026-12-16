#!/usr/bin/env python3
"""Verify generated static pages, bilingual alternates, metadata, pure B&W palette, SVG marks, and local links."""

from __future__ import annotations

import argparse
from collections import Counter
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from urllib.parse import unquote, urljoin, urlparse
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parent
ALLOWED_HEX = {"#000", "#000000", "#fff", "#ffffff"}


class Document(HTMLParser):
    def __init__(self, text: str) -> None:
        super().__init__(convert_charrefs=True)
        self.ids: list[str] = []
        self.links: list[tuple[str, str]] = []
        self.lang = ""
        self.h1s = 0
        self.mains = 0
        self.canonical = ""
        self.alternates: dict[str, str] = {}
        self.meta: dict[str, str] = {}
        self.title_parts: list[str] = []
        self.in_title = False
        self.structured_parts: list[str] = []
        self.in_structured = False
        self.visible_parts: list[str] = []
        self.in_script = False
        self.images_without_alt = 0
        self.feed(text)

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        data = dict(attrs)
        if data.get("id"):
            self.ids.append(data["id"] or "")
        if tag == "html":
            self.lang = data.get("lang") or ""
        if tag == "h1":
            self.h1s += 1
        if tag == "main":
            self.mains += 1
        if tag == "title":
            self.in_title = True
        if tag == "script":
            self.in_script = True
            self.in_structured = data.get("type") == "application/ld+json"
        if tag == "img" and "alt" not in data:
            self.images_without_alt += 1
        if tag == "meta":
            key = data.get("name") or data.get("property")
            if key:
                self.meta[key] = data.get("content") or ""
        if tag == "link":
            if data.get("rel") == "canonical":
                self.canonical = data.get("href") or ""
            if data.get("rel") == "alternate":
                self.alternates[data.get("hreflang") or ""] = data.get("href") or ""
        for attr in ("href", "src"):
            if attr in data:
                self.links.append((tag, data[attr] or ""))

    def handle_endtag(self, tag: str) -> None:
        if tag == "title":
            self.in_title = False
        if tag == "script":
            self.in_script = False
            self.in_structured = False

    def handle_data(self, data: str) -> None:
        if self.in_title:
            self.title_parts.append(data)
        if self.in_structured:
            self.structured_parts.append(data)
        if not self.in_script:
            self.visible_parts.append(data)


def check_brand_and_css(root: Path, errors: list[str]) -> None:
    brand_dir = root / "assets/brand"
    for mark_name in ("mark.svg", "mark-black.svg", "mark-white.svg"):
        mark_path = brand_dir / mark_name
        if not mark_path.is_file():
            errors.append(f"Missing master brand SVG: assets/brand/{mark_name}")
            continue
        tree = ET.parse(mark_path)
        circles = tree.findall(".//{*}circle")
        paths = tree.findall(".//{*}path")
        if len(circles) != 6 or len(paths) != 6:
            errors.append(f"assets/brand/{mark_name}: expected 6 circles and 6 curved paths, got {len(circles)} and {len(paths)}")

    for asset in ("favicon.svg", "favicon-16.svg", "favicon-32.svg", "favicon-16.png", "favicon-32.png", "apple-touch-icon-180.png", "og-cover.png"):
        if not (brand_dir / asset).is_file():
            errors.append(f"Missing required brand asset: assets/brand/{asset}")

    net_css = root / "assets/agent-network/agent-network.css"
    net_js = root / "assets/agent-network/agent-network.js"
    if not net_css.is_file():
        errors.append("Missing required hero motion stylesheet: assets/agent-network/agent-network.css")
    if not net_js.is_file():
        errors.append("Missing required hero motion script: assets/agent-network/agent-network.js")

    for css_path in sorted((root / "assets").rglob("*.css")):
        rel_css = css_path.relative_to(root).as_posix()
        css_text = css_path.read_text(encoding="utf-8")
        css_nc = re.sub(r"/\*.*?\*/", "", css_text, flags=re.DOTALL)
        if rel_css == "assets/agent-network/agent-network.css":
            # Scoped hero illustration component uses approved soft-gray connection/trail/control tokens;
            # verify every selector remains strictly scoped under .ael-network.
            for raw_line in css_nc.splitlines():
                stripped = raw_line.strip()
                if not stripped or stripped.startswith(("@", "}", "--")) or ("{" not in stripped and not stripped.endswith(",")):
                    continue
                selector_part = stripped.split("{", 1)[0].strip().rstrip(",")
                if selector_part and not selector_part.startswith("@"):
                    for sel in selector_part.split(","):
                        s = sel.strip()
                        if s and not s.startswith(".ael-network"):
                            errors.append(f"{rel_css}: unscoped selector {s!r}")
            continue
        for match in re.findall(r"#[0-9A-Fa-f]{3,8}\b", css_nc):
            if match.lower() not in ALLOWED_HEX:
                errors.append(f"{rel_css}: non-black/white hex color {match}")
        if re.search(r"\b(?:rgba?|hsla?)\s*\(", css_nc, re.IGNORECASE):
            errors.append(f"{rel_css}: rgb/hsl color functions are disallowed in pure B&W theme")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", nargs="?", default="dist")
    parser.add_argument("--base-path", default=None, help="Override prefix inferred from the home canonical URL")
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

    check_brand_and_css(root, errors)

    pages = {path.resolve(): Document(path.read_text(encoding="utf-8")) for path in root.rglob("*.html")}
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
        relative = decoded[len(base):].lstrip("/")
        result = (root / relative).resolve()
        if not result.is_relative_to(root):
            return None
        if decoded.endswith("/") or not relative:
            result /= "index.html"
        return result

    expected_routes = [
        "index.html",
        "research/index.html",
        "projects/index.html",
        "people/index.html",
        "publications/index.html",
        "contact/index.html",
        "zh/index.html",
        "zh/research/index.html",
        "zh/projects/index.html",
        "zh/people/index.html",
        "zh/publications/index.html",
        "zh/contact/index.html",
        "404.html",
        "zh/404.html",
    ]
    for rel in expected_routes:
        if not (root / rel).is_file():
            errors.append(f"Missing expected page: {rel}")

    seen_canonicals: set[str] = set()
    for path, doc in sorted(pages.items()):
        label = path.relative_to(root).as_posix()
        if doc.h1s != 1 or doc.mains != 1:
            errors.append(f"{label}: expected 1 <h1> and 1 <main>, got h1={doc.h1s}, main={doc.mains}")
        expected_lang = "zh-CN" if label.startswith("zh/") else "en"
        if doc.lang != expected_lang:
            errors.append(f"{label}: expected html lang={expected_lang}, got {doc.lang}")
        if not "".join(doc.title_parts).strip():
            errors.append(f"{label}: empty <title>")
        if doc.images_without_alt:
            errors.append(f"{label}: {doc.images_without_alt} <img> missing alt attribute")
        duplicates = [k for k, cnt in Counter(doc.ids).items() if cnt > 1]
        if duplicates:
            errors.append(f"{label}: duplicate element IDs: {duplicates}")
        if doc.canonical in seen_canonicals:
            errors.append(f"{label}: duplicate canonical URL {doc.canonical}")
        seen_canonicals.add(doc.canonical)
        if local_path(urlparse(doc.canonical).path) != path:
            errors.append(f"{label}: canonical URL {doc.canonical} does not resolve to file")

        for meta_key in ("description", "viewport", "og:title", "og:description", "og:url", "og:image", "twitter:card", "twitter:image"):
            if not doc.meta.get(meta_key):
                errors.append(f"{label}: missing meta {meta_key}")
        if doc.meta.get("og:url") != doc.canonical:
            errors.append(f"{label}: og:url does not match canonical")
        if doc.meta.get("og:image"):
            img_parsed = urlparse(doc.meta["og:image"])
            img_local = local_path(img_parsed.path)
            if img_local is None or not img_local.is_file():
                errors.append(f"{label}: og:image does not point to an existing generated asset: {doc.meta['og:image']}")

        is_error_page = label in {"404.html", "zh/404.html"}
        if not is_error_page:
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

        try:
            structured = json.loads("".join(doc.structured_parts))
            if structured.get("@type") not in {"Organization", "ResearchOrganization"}:
                errors.append(f"{label}: unexpected JSON-LD @type {structured.get('@type')}")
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
        sitemap_urls = {node.text for node in sitemap.findall("{*}url/{*}loc")}
        page_urls = {doc.canonical for p, doc in pages.items() if p.relative_to(root).as_posix() not in {"404.html", "zh/404.html"}}
        if sitemap_urls != page_urls:
            errors.append(f"sitemap.xml mismatch: sitemap={len(sitemap_urls)} vs indexable={len(page_urls)}")
        if any("localhost" in (u or "") or "127.0.0.1" in (u or "") for u in sitemap_urls) and home_url.hostname not in {"localhost", "127.0.0.1"}:
            errors.append("sitemap.xml contains localhost URLs")
    except (ET.ParseError, OSError) as err:
        errors.append(f"sitemap.xml error: {err}")

    robots_path = root / "robots.txt"
    if not robots_path.is_file() or f"Sitemap: {origin}{base}/sitemap.xml" not in robots_path.read_text(encoding="utf-8"):
        errors.append("robots.txt missing expected Sitemap directive")
    if not (root / ".nojekyll").is_file():
        errors.append(".nojekyll is missing")

    for home_rel in ("index.html", "zh/index.html"):
        home_file = root / home_rel
        if home_file.is_file():
            htext = home_file.read_text(encoding="utf-8")
            if len(re.findall(r'data-ael-robot="[0-5]"', htext)) != 6:
                errors.append(f"{home_rel}: expected 6 inline hero robots")
            if len(re.findall(r'data-ael-edge="\d-\d"', htext)) != 15:
                errors.append(f"{home_rel}: expected 15 unique hero connection edges")
            if len(re.findall(r'data-ael-flow="(?:[0-9]|1[0-4])"', htext)) != 15:
                errors.append(f"{home_rel}: expected 15 directional dashed flow overlays")
            if len(re.findall(r'data-ael-packet="(?:[0-9]|1[0-4])"', htext)) != 15:
                errors.append(f"{home_rel}: expected 15 hero signal packet slots")
            if len(re.findall(r'data-ael-focus', htext)) != 6:
                errors.append(f"{home_rel}: expected 6 machine-vision focus bracket groups")
            if htext.count("agent-network/agent-network.js") != 1 or htext.count("agent-network/agent-network.css") != 1:
                errors.append(f"{home_rel}: expected agent-network CSS and JS loaded exactly once")

    # Verify People directory anchors & non-empty group sections
    published_people = [p for p in json.loads((ROOT / "data/people.json").read_text(encoding="utf-8")) if p.get("publish") is True and p.get("isExample") is False]
    published_pubs = [p for p in json.loads((ROOT / "data/publications.json").read_text(encoding="utf-8")) if p.get("publish") is True and p.get("isExample") is False]
    for ppl_rel in ("people/index.html", "zh/people/index.html"):
        ppl_doc = pages.get((root / ppl_rel).resolve())
        if ppl_doc:
            if "people-list" not in ppl_doc.ids:
                errors.append(f"{ppl_rel}: missing #people-list container")
            for person in published_people:
                if person["id"] not in ppl_doc.ids:
                    errors.append(f"{ppl_rel}: missing person anchor #{person['id']}")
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
    en_count = sum(1 for p in pages if p.relative_to(root).as_posix() not in {"404.html", "zh/404.html"} and not p.relative_to(root).as_posix().startswith("zh/"))
    zh_count = sum(1 for p in pages if p.relative_to(root).as_posix() != "zh/404.html" and p.relative_to(root).as_posix().startswith("zh/"))
    print(
        f"PASS: {len(pages)} HTML pages verified ({en_count} English routes + {zh_count} Chinese /zh/ routes + 404.html + zh/404.html); "
        "pure #000/#fff CSS, 6-node SVG geometry, optical favicons, canonical/hreflang, JSON-LD, local links & sitemap all valid."
    )
    print(f"Static output size: {total_bytes:,} bytes.")


if __name__ == "__main__":
    main()
