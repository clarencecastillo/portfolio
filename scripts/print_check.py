#!/usr/bin/env python3
"""Fails unless the page prints on one sheet, A4 and US Letter, with room to spare. Needs Playwright and Chromium.

    python3 scripts/print_check.py [OUT_DIR]    # with OUT_DIR: also saves the PDFs and a picture of both sheets
"""
import base64
import functools
import http.server
import re
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

SITE = Path(__file__).resolve().parent.parent / "docs"
MARGIN = (10, 13)  # mm, as @page in styles.css
SPARE = 8  # mm that must stay free: other browsers break lines a little differently
PAPERS = {"A4": (210, 297), "Letter": (215.9, 279.4)}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def px(mm):
    return round(mm / 25.4 * 96)


def main(out=None):
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(SITE)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url, ok, shots = f"http://127.0.0.1:{srv.server_port}/", True, []
    with sync_playwright() as p:
        b = p.chromium.launch()
        for name, (w, h) in PAPERS.items():
            for scheme in ("light", "dark"):
                g = b.new_context(color_scheme=scheme, bypass_csp=bool(out), device_scale_factor=2,
                                  viewport={"width": px(w - 2 * MARGIN[1]), "height": 900}).new_page()
                g.goto(url, wait_until="networkidle")
                pdf = g.pdf(format=name)
                pages = len(re.findall(rb"/Type\s*/Page\b", pdf))
                g.emulate_media(media="print", color_scheme=scheme)
                spare = h - 2 * MARGIN[0] - g.evaluate("document.body.getBoundingClientRect().height") / 96 * 25.4
                good = pages == 1 and spare >= SPARE
                ok &= good
                print(f"{name} {scheme}: {pages} page(s), {spare:.0f} mm to spare{'' if good else '  <- FAIL'}")
                if out and scheme == "light":
                    (Path(out) / f"print-{name}.pdf").write_bytes(pdf)
                    g.set_viewport_size({"width": px(w), "height": px(h)})
                    g.add_style_tag(content=f"body{{padding:{MARGIN[0]}mm {MARGIN[1]}mm !important}}")
                    shots.append((name, px(w), base64.b64encode(g.screenshot()).decode()))
        if out:
            g = b.new_context(device_scale_factor=2, viewport={"width": 1700, "height": 600}).new_page()
            g.set_content("<style>body{margin:0;padding:20px;background:#8b9098;display:flex;gap:20px;"
                          "align-items:flex-start;width:max-content;font:600 16px sans-serif}p{margin:0 0 8px}</style>"
                          + "".join(f'<div><p>Printed, {n}</p><img width={w} src="data:image/png;base64,{d}"></div>'
                                    for n, w, d in shots))
            g.locator("body").screenshot(path=str(Path(out) / "final-print.png"))
        b.close()
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:2]))
