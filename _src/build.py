"""Build the site's HTML pages from _src/.

The whole site is one page: _src/index.html starts with a <!--meta {...} --> line, followed by
the page's <main> content. _layout.html holds the shared header, section bar, footer and scripts.
The old separate pages (services.html, tires.html...) are written as tiny redirects to the
matching section of the home page, so old links and bookmarks still work.

Run from the repository root:   python _src/build.py

Shop details (phone, hours, specials, services...) are NOT here: they live in
content.json and are edited through admin.html. Only run this after changing layout.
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
    assert "{{" not in html, src.name
    (ROOT / src.name).write_text(html, encoding="utf-8", newline="\n")
    built.append(src.name)

# Old page -> section of the home page. Query strings (like ?service=Brake%20Repair) are kept.
REDIRECTS = {"services": "services", "tires": "tires", "specials": "specials", "pricing": "pricing",
             "about": "about", "location": "location", "quote": "quote"}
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
