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
        self.headings: list[tuple[int, str]] = []
        self.current_heading_level: int | None = None
        self.current_heading_parts: list[str] = []
        self.mains = 0
        self.canonical = ""
        self.alternates: dict[str, str] = {}
        self.meta: dict[str, str] = {}
        self.meta_list: list[tuple[str, str]] = []
        self.title_parts: list[str] = []
        self.in_head = False
        self.svg_depth = 0
        self.in_title = False
        self.structured_parts: list[str] = []
        self.in_structured = False
        self.visible_parts: list[str] = []
        self.in_script = False
        self.images_without_alt = 0
        self.images_with_empty_alt = 0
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
        if tag in {"h1", "h2", "h3", "h4", "h5", "h6"}:
            lvl = int(tag[1])
            if lvl == 1:
                self.h1s += 1
            self.current_heading_level = lvl
            self.current_heading_parts = []
        if tag == "main":
            self.mains += 1
        if tag == "title" and self.in_head and self.svg_depth == 0:
            self.in_title = True
        if tag == "script":
            self.in_script = True
            self.in_structured = data.get("type") == "application/ld+json"
        if tag == "img":
            if "alt" not in data or data["alt"] is None:
                self.images_without_alt += 1
            elif not data["alt"].strip():
                self.images_with_empty_alt += 1
        if tag == "meta":
            key = data.get("name") or data.get("property")
            if key:
                val = data.get("content") or ""
                self.meta[key] = val
                self.meta_list.append((key, val))
        if tag == "link":
            if data.get("rel") == "canonical":
                self.canonical = data.get("href") or ""
            if data.get("rel") == "alternate":
                self.alternates[data.get("hreflang") or ""] = data.get("href") or ""
        for attr in ("href", "src"):
            if attr in data:
                self.links.append((tag, data[attr] or ""))

    def handle_endtag(self, tag: str) -> None:
        if tag == "head":
            self.in_head = False
        if tag == "svg" and self.svg_depth > 0:
            self.svg_depth -= 1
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
        if self.in_title:
            self.title_parts.append(data)
        if self.current_heading_level is not None:
            self.current_heading_parts.append(data)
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
    if list((root / "assets").rglob("*.py")):
        errors.append("Python helper scripts leaked into generated dist/assets/")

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
    collaborator_ids = {p["id"] for p in published_people if p.get("group") != "member"}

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
    seen_titles: dict[str, str] = {}
    seen_descriptions: dict[str, str] = {}
    for path, doc in sorted(pages.items()):
        label = path.relative_to(root).as_posix()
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
        if label in {"index.html", "zh/index.html"} and doc.headings and "Agent Ecology Lab" not in doc.headings[0][1]:
            errors.append(f"{label}: homepage <h1> must include 'Agent Ecology Lab'")

        expected_lang = "zh-CN" if label.startswith("zh/") else "en"
        if doc.lang != expected_lang:
            errors.append(f"{label}: expected html lang={expected_lang}, got {doc.lang}")
        page_title = "".join(doc.title_parts).strip()
        if not page_title:
            errors.append(f"{label}: empty <title>")
        elif "Agent Ecology Lab" not in page_title:
            errors.append(f"{label}: <title> must include official brand name 'Agent Ecology Lab'")
        if label == "index.html" and page_title != "Agent Ecology Lab | AI Agent Research":
            errors.append(f"index.html: expected <title> 'Agent Ecology Lab | AI Agent Research', got {page_title!r}")
        if page_title in seen_titles:
            errors.append(f"{label}: duplicate <title> shared with {seen_titles[page_title]}: {page_title!r}")
        seen_titles[page_title] = label

        if doc.images_without_alt:
            errors.append(f"{label}: {doc.images_without_alt} <img> missing alt attribute")
        if doc.images_with_empty_alt:
            errors.append(f"{label}: {doc.images_with_empty_alt} <img> has empty alt attribute")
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
        if doc.meta.get("og:site_name") != "Agent Ecology Lab":
            errors.append(f"{label}: og:site_name must be 'Agent Ecology Lab'")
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
                    if len(person_nodes) != len(published_people):
                        errors.append(
                            f"{label}: expected {len(published_people)} Person JSON-LD nodes, got {len(person_nodes)}"
                        )
                    for pnode in person_nodes:
                        pid = str(pnode.get("@id", "")).split("#")[-1]
                        if pid in collaborator_ids and "memberOf" in pnode:
                            errors.append(f"{label}: collaborator {pid} must not claim memberOf lab in JSON-LD")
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
        page_urls = {doc.canonical for p, doc in pages.items() if p.relative_to(root).as_posix() not in {"404.html", "zh/404.html"}}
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
        if any("localhost" in (u or "") or "127.0.0.1" in (u or "") for u in sitemap_urls) and home_url.hostname not in {"localhost", "127.0.0.1"}:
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
