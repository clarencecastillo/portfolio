#!/usr/bin/env python3
"""Checks docs/ before a commit, and with --release before anything is published.

Always: local links and files exist, nothing loads from another site, no running scripts or inline styles.
--release: also refuses any placeholder or draft text. Standard library only.
"""
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / "docs"
LOADS = {("link", "href"), ("img", "src"), ("img", "srcset"), ("source", "src"), ("source", "srcset"),
         ("iframe", "src"), ("video", "src"), ("audio", "src"), ("object", "data"), ("embed", "src")}


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.found, self.ids, self.bad = [], set(), []

    def handle_starttag(self, tag, attrs):
        if tag == "script" and ("type", "application/ld+json") in attrs:
            return  # data for search engines and agents; browsers don't run it
        if tag in ("script", "style"):
            self.bad.append(f"<{tag}> is not allowed")
        for key, value in attrs:
            if key == "style" or key.startswith("on"):
                self.bad.append(f"inline {key}= on <{tag}>")
            if key == "id":
                self.ids.add(value)
            if (tag, key) in LOADS or (tag, key) == ("a", "href"):
                self.found.append((tag, key, value or ""))


def local(site, page, value):
    """The file behind an address used on a page; an address that ends in / means its index.html."""
    target = site / value.lstrip("/") if value.startswith("/") else page.parent / value
    return target / "index.html" if value.endswith("/") else target


def check(site=SITE, release=False):
    errors = []
    for f in sorted(site.rglob("*.html")):
        text, page = f.read_text(), Page()
        page.feed(text)
        errors += [f"{f.name}: {b}" for b in page.bad]
        for tag, key, value in page.found:
            if re.match(r"(https?:)?//", value):
                if (tag, key) in LOADS:
                    errors.append(f"{f.name}: <{tag}> loads from another site: {value}")
            elif value.startswith("#"):
                if value[1:] not in page.ids:
                    errors.append(f"{f.name}: no element with id {value}")
            elif not value.startswith("mailto:"):
                if value.startswith("/") and f.name != "404.html":
                    errors.append(f"{f.name}: use a relative address, the site may sit in a folder: {value}")
                if not local(site, f, value).is_file():
                    errors.append(f"{f.name}: missing file {value}")
        if 'http-equiv="Content-Security-Policy"' not in text:
            errors.append(f"{f.name}: no content security policy")
        for block in re.findall(r'<script type="application/ld\+json">(.*?)</script>', text, re.S):
            try:
                json.loads(block)
            except ValueError as e:
                errors.append(f"{f.name}: broken JSON-LD: {e}")
        if release and ("placeholder" in text.lower() or "data-draft" in text):
            errors.append(f"{f.name}: placeholder or draft text is still there")
    for f in sorted(site.rglob("*.css")):
        for url in re.findall(r"""url\(\s*["']?([^"')]+)""", f.read_text()):
            if url.startswith("/") or not local(site, f, url).is_file():
                errors.append(f"{f.name}: not a relative address of a local file: {url}")
        if "@import" in f.read_text():
            errors.append(f"{f.name}: @import is not allowed")
    return errors


if __name__ == "__main__":
    problems = check(release="--release" in sys.argv[1:])
    print("\n".join(problems) or "ok")
    sys.exit(bool(problems))
