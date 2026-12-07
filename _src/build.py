"""Build the site's HTML pages from _src/.

Each page in _src/<name>.html starts with a <!--meta {...} --> line, followed by the
page's <main> content. _layout.html holds the shared header, menu, footer and scripts.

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
cta = (SRC / "_cta.html").read_text(encoding="utf-8")


def mark_active(html, page):
    """Highlight the current page in the menu (class + aria-current)."""
    def repl(m):
        attrs = m.group(1)
        if 'class="' in attrs:
            return '<a %sdata-nav="%s" aria-current="page"' % (attrs, page)
        return '<a %sdata-nav="%s" class="is-active" aria-current="page"' % (attrs, page)
    return re.sub(r'<a ([^>]*?)data-nav="%s"' % re.escape(page), repl, html)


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
            .replace("{{BODY}}", body.rstrip())
            .replace("{{CTA}}", cta.rstrip() if meta.get("cta", True) else ""))
    html = mark_active(html, meta["page"])
    assert "{{" not in html, src.name
    (ROOT / src.name).write_text(html, encoding="utf-8", newline="\n")
    built.append(src.name)

print("Built:", ", ".join(built))
