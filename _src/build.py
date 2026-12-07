"""Build the site's HTML pages from _src/.

Each page in _src/<name>.html starts with a <!--meta {...} --> line, followed by the page's
<main> content. _layout.html holds the shared header, section bar, footer and scripts.

The home page holds the hero, shortcuts, oil changes, tire finder and specials. Links to those
are written as index.html?go=<section>; on the home page itself they become #<section> jumps.
Services, quote, pricing, about and location are their own pages. The old tires.html and
specials.html addresses are written as tiny redirects to the matching home page section.

Run from the repository root:   python _src/build.py

Shop details (phone, hours, specials, services...) are NOT here: they live in
content.json and are edited with the SAS Site Editor app. Only run this after changing layout.
"""
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "_src"

layout = (SRC / "_layout.html").read_text(encoding="utf-8")

built = []
for src in sorted(SRC.glob("*.html")):
    if src.name.startswith("_"):
        continue
    text = src.read_text(encoding="utf-8")
    first, body = text.split("\n", 1)
    meta = json.loads(re.match(r"<!--meta (.*) -->$", first.strip()).group(1))
    html = (layout
            .replace("{{TITLE}}", meta["title"])
            .replace("{{DESCRIPTION}}", meta["desc"].replace("&", "&amp;"))
            .replace("{{HEAD_EXTRA}}", meta.get("extra", ""))
            .replace("{{PAGE}}", meta["page"])
            .replace("{{BODY}}", body.rstrip()))
    page = meta["page"]
    if page == "home":
        html = html.replace('href="index.html?go=', 'href="#').replace('<a class="brand" href="index.html"', '<a class="brand" href="#top"')
    else:
        # light up this page in the section bar
        html = html.replace('data-jump="%s">' % page, 'data-jump="%s" class="is-active" aria-current="page">' % page)
    assert "{{" not in html, src.name
    (ROOT / src.name).write_text(html, encoding="utf-8", newline="\n")
    built.append(src.name)

# Old page -> section of the home page. Query strings (like ?service=Brake%20Repair) are kept.
REDIRECTS = {"tires": "tires", "specials": "specials"}
STUB = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>SAS Tire &amp; Auto</title>
<meta name="robots" content="noindex">
<link rel="canonical" href="index.html">
<meta http-equiv="refresh" content="0; url=index.html?go=%(go)s">
<script>location.replace("index.html?go=%(go)s" + (location.search ? "&" + location.search.slice(1) : ""));</script>
</head>
<body><p><a href="index.html?go=%(go)s">Continue to SAS Tire &amp; Auto</a></p></body>
</html>
"""
for name, go in REDIRECTS.items():
    (ROOT / (name + ".html")).write_text(STUB % {"go": go}, encoding="utf-8", newline="\n")
    built.append(name + ".html (redirect)")

print("Built:", ", ".join(built))
