#!/usr/bin/env python3
"""Tries the Control page in three browsers, at phone and computer width, under the page's own content policy:
all four answers in the demo's frame, both diagrams, the ways in and out. `app_check.py` tries the demo's own controls.

The site is served in a folder, /portfolio/, as GitHub Pages does before the domain is set.

    python3 scripts/demo_check.py [OUT_DIR]    # with OUT_DIR: also saves pictures. Needs Playwright and its browsers.
"""
import functools
import http.server
import sys
import tempfile
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

SITE = Path(__file__).resolve().parent.parent / "docs"
ENGINES = ("chromium", "firefox", "webkit")
DONE = {4: "91% to 78%", 3: "Sent", 2: "12 albums", 1: "Published"}  # what each card says once its agent is done


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def main(out=None, engines=ENGINES):
    root = tempfile.mkdtemp()
    (Path(root) / "portfolio").symlink_to(SITE)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=root))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base, bad = f"http://127.0.0.1:{srv.server_port}/portfolio", []

    def want(name, ok):
        if not ok:
            bad.append(name)

    with sync_playwright() as p:
      for engine in engines:
        b = getattr(p, engine).launch()
        for width, height in ((320, 640), (390, 844), (1280, 800)):
            for scheme in ("light", "dark"):
                at = f"{engine} {width} {scheme}"
                c = b.new_context(viewport={"width": width, "height": height}, color_scheme=scheme, reduced_motion="reduce")
                g = c.new_page()
                # Firefox warns about its own test timing, so its warnings don't count
                g.on("console", lambda m: bad.append(f"{at}: {m.text}") if m.type == "error" or m.type == "warning" and engine == "chromium" else None)
                g.on("pageerror", lambda e: bad.append(f"{at}: {e}"))
                g.on("request", lambda r: want(f"{at}: outside request {r.url}", r.url.startswith(base)))
                shot = lambda n: out and engine != "webkit" and g.screenshot(path=f"{out}/{engine}-{width}-{scheme}-{n}.png", full_page=True)
                g.clock.install()
                g.goto(base + "/control/", wait_until="networkidle")
                f = g.frames[1]
                fits = lambda: all(x.evaluate("document.documentElement.scrollWidth <= innerWidth") for x in g.frames)
                want(f"{at}: too wide", fits())
                shot("start")
                wide = f.evaluate("innerWidth >= 768")
                want(f"{at}: layout", wide == (width == 1280))
                for card, text in DONE.items():
                    f.locator(f"#item-{card} summary").click()
                    place = f.locator("#pane" if wide else f"#item-{card}")
                    place.locator("[data-act=answer][data-k='1']").click()
                    for _ in range(26):  # six seconds to undo, then the agent works; one jump would skip its steps
                        g.clock.run_for(600)
                    want(f"{at}: card {card} never says {text!r}", text in place.inner_text())
                    want(f"{at}: too wide after card {card}", fits())
                want(f"{at}: count", f.locator(".js-open").first.text_content() == "0")
                f.locator("[data-act=again]").first.click()
                want(f"{at}: start again", f.locator(".js-open").first.text_content() == "4")
                want(f"{at}: diagram moves although motion is off", g.locator("#story > li").count() == 5)
                for event in g.locator(".map button").all():  # every event leads to its agent and result
                    event.click()
                    end = {"go": "Done, with a report", "ask": "One card on my phone"}[event.get_attribute("data-end")]
                    want(f"{at}: diagram, {event.inner_text()}", g.locator(".map .on").count() == 5
                         and g.locator(".wires .lit").count() == 4 and end in g.locator("#story").inner_text()
                         and g.locator("#story ul").count() == 2)
                for route in g.locator("#routes button").all():  # every step has its box, numbered
                    route.click()
                    n = g.evaluate("id => document.getElementById(id).content.children.length", route.get_attribute("data-route"))
                    badges = "·".join(g.locator(".arch .n").all_inner_texts()).split("·")
                    want(f"{at}: parts, {route.inner_text()}", g.locator("#trace li").count() == n == len(badges)
                         and route.get_attribute("aria-pressed") == "true")
                want(f"{at}: too wide after routes", fits())
                shot("all")
                c.close()
        g = b.new_context().new_page()  # the home page, its files and the way to the Control page and back
        g.on("console", lambda m: bad.append(f"{engine} home: {m.text}") if m.type == "error" or m.type == "warning" and engine == "chromium" else None)
        g.on("requestfailed", lambda q: bad.append(f"home: failed {q.url}"))
        g.goto(base + "/", wait_until="networkidle")
        want("home: font not loaded", g.evaluate("[...document.fonts].some(f => f.status === 'loaded')"))
        g.locator("a[href='control/']").first.click()
        want("home: no way to the Control page", g.url == base + "/control/")
        g.locator("header a").first.click()
        want("control: no way back home", g.url == base + "/")
        for js in (True, False):  # the old address forwards, with scripts off too
            g = b.new_context(java_script_enabled=js).new_page()
            g.goto(base + "/agents/")
            g.wait_for_url(base + "/control/", timeout=10000)
        g = b.new_context().new_page()  # with motion: the diagram plays by itself once in view, and stops when asked
        g.goto(base + "/control/")
        want("motion: diagram plays before it is seen", g.locator("#story > li").count() == 0)
        g.locator(".map").scroll_into_view_if_needed()
        g.locator(".map button[aria-pressed=true]", has_text="Calendar").wait_for(timeout=15000)
        g.locator("#pause").click()
        n = g.locator("#story > li").count()
        g.wait_for_timeout(2500)
        want("motion: pause", g.locator("#story > li").count() == n and g.locator("#pause").inner_text() == "Play")
        g = b.new_context(java_script_enabled=False).new_page()
        g.goto(base + "/control/")
        want("no JavaScript: no pointer to the text copy", g.locator(".demo a[href='llms.txt']").is_visible())
        want("no JavaScript: the frame says nothing", g.frames[1].locator("noscript p").is_visible())
        b.close()
    print("\n".join(bad) or "ok")
    return bool(bad)


if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:2]))
