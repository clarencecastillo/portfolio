#!/usr/bin/env python3
"""Runs every card of the demo to its end and presses every control on its other pages, at four widths, light and dark, under the page's own content policy.

    python3 scripts/app_check.py SITE_DIR [OUT_DIR]     SITE_DIR holds control/app/. Needs Playwright and Chromium.
"""
import functools, http.server, sys, tempfile, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

SIZES = ((320, 640), (390, 844), (768, 1024), (1280, 800))
PAGES = ("home", "fleet", "jobs", "artefacts", "stats", "projects", "calendar", "policies")


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        if self.path.startswith("/portfolio/frame"):          # stands in for the main page
            w = self.path.split("=")[-1]
            body = (f"<!DOCTYPE html><html lang=en><meta name=viewport content='width=device-width'><meta http-equiv=Content-Security-Policy content=\"default-src 'none'; frame-src 'self'\"><title>f</title>"
                    f"<h1>Outside</h1><iframe title=demo src='control/app/' width={w} height=760></iframe>").encode()
            self.send_response(200); self.send_header("Content-Type", "text/html"); self.end_headers(); self.wfile.write(body); return
        super().do_GET()


def serve(site):
    root = tempfile.mkdtemp(); (Path(root) / "portfolio").symlink_to(Path(site).resolve())
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=root))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{srv.server_port}/portfolio"


class Run:
    def __init__(s, b, base, w, h, scheme, out, bad, done, hook=None, motion="reduce"):
        s.w, s.phone, s.at, s.out, s.bad, s.done, s.hook, s.base = w, w < 768, f"{w} {scheme}", out, bad, done, hook, base
        s.c = b.new_context(viewport={"width": w, "height": h}, color_scheme=scheme, reduced_motion=motion, has_touch=s.phone, is_mobile=s.phone, permissions=["clipboard-read", "clipboard-write"])
        s.c.set_default_timeout(6000)
        s.g = g = s.c.new_page()
        g.on("console", lambda m: bad.append(f"{s.at}: console {m.text}") if m.type in ("error", "warning") else None)
        g.on("pageerror", lambda e: bad.append(f"{s.at}: {e}"))
        g.on("request", lambda r: None if r.url.startswith(base) else bad.append(f"{s.at}: outside request {r.url}"))
        g.clock.install()
        g.goto(base + "/control/app/", wait_until="networkidle")
        s.tick()

    def want(s, name, ok):
        s.done.append(name)
        if not ok:
            s.bad.append(f"{s.at}: {name}")
            if s.out: s.g.screenshot(path=f"{s.out}/FAIL-{len(s.bad)}.png")

    def tick(s):
        if s.hook: s.hook(s.g)
        wide = s.g.evaluate("document.documentElement.scrollWidth > innerWidth ? [...document.querySelectorAll('*')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).slice(0,3).map(e => e.tagName + '.' + e.className).join(' ') || 'yes' : ''")
        if wide: s.want(f"sideways scroll: {wide}", False)

    def adv(s, ms):
        while ms > 0:
            s.g.clock.run_for(min(ms, 600)); ms -= 600; s.tick()

    def shot(s, n):
        s.tick()
        if s.out: s.g.screenshot(path=f"{s.out}/{s.at.replace(' ', '-')}-{n}.png")

    def z(s, i): return f"#item-{i}" if s.phone else "#pane"
    def cur(s, i): return f"#item-{i} > details[open]" if s.phone else f"#item-{i}.cursor"
    def click(s, sel): s.g.locator(sel).first.click(); s.tick()
    def has(s, sel): return s.g.locator(sel).count() > 0
    def text(s, sel): return s.g.locator(sel).first.inner_text()

    def open(s, i):
        if s.phone and s.g.locator(f"#item-{i} > details").get_attribute("open") is not None: return
        s.click(f"#item-{i} summary")

    def tab(s, v): s.click(f".tabs [value={v}]")
    def again(s): s.click("[data-act=again]"); s.want("start again: four open cards", s.g.locator("#list .card").count() == 4 and s.text(".tabs [value=open] .n") == "4"); s.adv(4200)
    def answer(s, i, k, wait=11400):
        s.open(i); s.click(f"{s.z(i)} [data-act=answer][data-k='{k}']"); s.want(f"C-{i} answer {k}: undo bar", s.g.locator("#toast .undo").is_visible())
        if wait: s.adv(wait)

    def menu(s, i, name):
        s.click(f"#item-{i} .menu-btn" if s.phone else f"#pane .dmenu-btn"); s.want("menu shows", s.g.locator("#menu").is_visible())
        box = s.g.locator("#menu").bounding_box(); s.want("menu inside the window", box["x"] >= 0 and box["y"] >= 0 and box["x"] + box["width"] <= s.w + 1 and box["y"] + box["height"] <= s.g.viewport_size["height"] + 1)
        if name: s.click(f"#menu >> text='{name}'")

    # ---- the flows
    def cards(s):
        z = s.z
        s.want("four cards", s.g.locator("#list .card").count() == 4); s.shot("01-list")
        s.open(4); s.shot("02-script")
        s.want("safety, three steps and pre-check show", all(x in s.text(z(4)).lower() for x in ("safety review", "pre-check", "post-check", "medium risk", "passed")))
        s.click(f"{z(4)} [data-act=sf]"); s.adv(2400); s.click(f"{z(4)} [data-act=precheck]"); s.adv(2400)
        s.click(f"{z(4)} .script-out summary"); s.want("pre-check output opens", s.g.locator(f"{z(4)} .script-out pre").is_visible())
        s.answer(4, 1, 0); s.shot("03-undo"); s.click("#toast .undo"); s.adv(6600)
        s.want("undo brings Run back", s.has(f"{z(4)} [data-act=answer][data-k='1']") if not s.phone else s.text(".tabs [value=open] .n") == "4")
        s.answer(4, 1, 0); s.adv(6100); seen = set()
        for n in range(24):
            s.adv(300); t = s.text(z(4))
            for x in ("Queued", "Running the script", "Running the post-check", "Done"): seen.update([x] if x in t else [])
            if n == 8: s.shot("04-running")
        s.want(f"script states {sorted(seen)}", len(seen) == 4)
        t = s.text(z(4)); s.want("output of all three steps", all(x in t for x in ("pre-check · ok", "script · exit 0", "post-check · ok"))); s.want("script outcome", "91% to 78%" in t); s.shot("05-done")
        s.open(3); s.shot("06-mail"); s.want("incoming mail shows", "Can I come on Thursday" in s.text(z(3)))
        s.g.locator("#m-text").fill("Hi Sam,\n\nThursday is fine. <b>x</b>"); s.g.locator("#m-cc").fill("home@example.org"); s.tick()
        s.answer(3, 1, 0); s.adv(6700); s.want("mail: sending", "Sending" in s.text(z(3))); s.shot("07-sending"); s.adv(3000)
        t = s.text(z(3)); s.want("mail: sent with the edited text", "Sent" in t and "Thursday is fine. <b>x</b>" in t and "home@example.org" in t); s.shot("08-sent")
        s.open(2); s.shot("09-approval"); s.answer(2, 1); s.want("approval outcome", "12 albums" in s.text(z(2))); s.shot("10-approved")
        s.open(1); s.shot("11-choice"); s.g.locator(f"{z(1)} [data-act=answer][data-k='3']").click(force=True); s.tick(); s.want("Other asks for a note", s.g.locator(f"{z(1)} .need-note").is_visible() and not s.g.locator("#toast").is_visible())
        s.g.locator(f"{z(1)} [name=note]").fill("Shorter title"); s.answer(1, 3); t = s.text(z(1)); s.want("Other keeps the note", "Shorter title" in t and "ask again" in t)
        s.tab("answered"); s.want("four answered", s.g.locator("#list .card").count() == 4); s.shot("12-answered"); s.tab("parked"); s.want("parked is empty", "Nothing parked" in s.text("#list")); s.tab("all"); s.tab("open"); s.shot("13-empty"); s.want("open is empty", "Nothing waiting" in s.text("#list"))
        s.again()
        for i, k, x in ((4, 2, "Declined"), (3, 2, "Discarded"), (2, 2, "Denied"), (1, 2, "Keep it private")):
            s.answer(i, k); s.want(f"{x}: outcome", x in s.text(z(i)))
        s.again(); s.answer(1, 1); s.want("published outcome", "Published" in s.text(z(1))); s.open(3); s.g.locator(f"{z(3)} [name=note]").fill("Ask for Friday"); s.answer(3, 3); s.want("mail other", "Ask for Friday" in s.text(z(3)))
        s.again()

    def tools(s):
        z = s.z; s.open(2); s.menu(2, None); s.shot("20-menu"); s.g.keyboard.press("Escape"); s.tick()
        s.menu(2, "Still valid?") if s.phone else s.click("#pane .dicons .recheck"); s.adv(2400); s.want("still valid: update box", "Still valid. Nothing changed" in s.text(z(2))); s.shot("21-update"); s.click(f"{z(2)} .du-close")
        s.menu(2, "Pin"); s.want("pinned card goes first", s.g.locator("#list .card").first.get_attribute("id") == "item-2"); s.shot("22-pinned"); s.menu(2, "Undo last action"); s.want("undo last action unpins", s.g.locator("#list .card").first.get_attribute("id") == "item-4"); s.adv(4200)
        s.menu(2, "Copy link"); s.g.wait_for_timeout(50); s.want("link copied", s.g.evaluate("navigator.clipboard.readText()").endswith("#c-2")); s.adv(4200)
        s.menu(2, "Add a comment"); box = "#float textarea" if s.phone else "#pane .ctop textarea"
        s.want("comment box has focus", s.g.evaluate("document.activeElement.name") == "text"); s.g.locator(box).fill("Will my photos stay?"); s.shot("23-comment"); s.click("#float .csend" if s.phone else "#pane .ctop .csend")
        s.adv(1500); s.adv(1800); s.want("agent replies", "not your photos" in s.text(f"{z(2)} .comments")); s.shot("24-reply")
        s.click(f"{z(2)} .creply"); s.g.locator("#float textarea" if s.phone else "#pane .crep textarea").fill("Thanks"); s.shot("25-in-thread"); s.g.keyboard.press("Enter"); s.adv(3600); s.want("reply in the thread", s.g.locator(f"{z(2)} .creplies .comment").count() >= 2)
        s.click(f"{z(2)} .rate-up"); s.want("thumb stays", s.has(f"{z(2)} .rate-up.on")); s.adv(4200)
        if s.phone: s.click(f"{z(2)} .cadd"); s.g.keyboard.press("Escape"); s.want("Escape folds the comment box", not s.has("#float form"))
        s.menu(2, "Park until…"); s.shot("26-park"); s.g.locator("#menu [data-park]").nth(1).click(); s.adv(7200); s.tab("parked"); s.want("parked until", s.has("#item-2")); s.open(2); s.shot("27-parked"); s.click(f"{z(2)} [data-act=unpark]"); s.tab("open"); s.want("brought back", s.has("#item-2")); s.adv(4200)
        s.open(2); s.menu(2, "Park until…"); s.g.locator("#menu [name=at]").fill("2030-05-01T09:00"); s.click("#menu .pk-pick .primary"); s.adv(7200); s.tab("parked"); s.want("parked until a picked time", "1 May" in s.text("#list")); s.open(2); s.menu(2, "Bring back"); s.tab("open"); s.adv(4200)
        s.open(2); s.click(f"{z(2)} [data-act=park]"); s.adv(900); s.click("#toast .undo"); s.want("undo a park", s.text(".tabs [value=open] .n") == "4"); s.adv(6600)
        s.open(2) if not s.has(f"{z(2)} .answer") else None
        s.menu(2, "Not mine to clear…"); s.shot("28-wait"); s.g.locator("#menu [name=who]").fill("the plumber"); s.g.locator("#menu [name=when]").select_option("in 2 days"); s.click("#menu .primary"); s.want("waits below the others", "waiting on the plumber" in s.text("#item-2") and s.g.locator("#list .card").last.get_attribute("id") == "item-2"); s.shot("29-waiting"); s.menu(2, "No longer waiting"); s.want("no longer waiting", "waiting on" not in s.text("#item-2")); s.adv(4200)
        s.menu(2, "Close without answering"); s.adv(7200); s.want("closed", s.text(".tabs [value=open] .n") == "3"); s.tab("answered"); s.want("closed card is under Answered", s.has("#item-2")); s.open(2); s.tick(); s.tab("open")
        s.open(1); s.click(f"{z(1)} [data-act=park]"); s.adv(600); s.open(4); s.click(f"{z(4)} [data-act=answer][data-k='2']"); s.want("two at once: Undo all", "Undo all (2)" in s.text("#toast")); s.shot("30-undo-all"); s.click("#toast [data-id=all]"); s.adv(6600)
        s.want("Undo all brings both back", s.text(".tabs [value=open] .n") == "3"); s.again()
        # search, filters, theme, the other windows
        if s.phone: s.click(".search-btn")
        s.g.locator(".search").fill("tap"); s.tick(); s.want("search finds the mail", s.g.locator("#list .card").count() == 1 and s.has("#item-3")); s.shot("31-search"); s.g.locator(".search").fill("zzz"); s.tick(); s.want("no match text", "Nothing matches" in s.text("#list")); s.g.locator(".search").fill(""); s.tick()
        if s.phone: s.click(".search-btn"); s.click(".filter-fab"); s.shot("32-filters")
        elif s.w < 1024: s.click(".filters-btn"); s.shot("32-filters")
        s.g.locator("[name=kind]").select_option("choice"); s.tick(); s.want("kind filter", s.has("#item-1") and not s.has("#item-3")); s.g.locator("[name=kind]").select_option(""); s.g.locator("[name=agent]").select_option("Mail agent"); s.tick(); s.want("agent filter", s.has("#item-3") and not s.has("#item-1")); s.g.locator("[name=agent]").select_option(""); s.g.locator("[name=sort]").select_option("oldest"); s.tick(); s.want("sort", s.g.locator("#list .card").first.get_attribute("id") == "item-1")
        if s.phone: s.click("#clear"); s.click("[data-act=next]"); s.click("[data-act=next]"); s.click("[data-act=prev]"); s.click("[popovertarget=drawer]"); s.want("pages drawer", s.g.locator("#drawer").is_visible()); s.shot("33-drawer"); s.go("fleet", False); s.go("inbox")
        else:
            if s.w < 1024: s.click("#filter-sheet [data-shut]")
            s.go("fleet"); s.go("inbox"); s.click(".st-hints [data-act=keys]"); s.want("keys window", s.g.locator("#keys").is_visible()); s.shot("33-keys"); s.click("#keys [data-shut]"); s.g.locator("[name=sort]").select_option("")
        s.click(".user-btn"); s.shot("34-theme"); bg = lambda: s.g.evaluate("getComputedStyle(document.body).backgroundColor"); s.click("[data-theme-v=dark]"); d = bg(); s.click("[data-theme-v=light]"); s.want("theme changes", bg() != d); s.click("[data-theme-v=system]"); s.g.keyboard.press("Escape"); s.tick()
        s.click(f"{z(4)} .copy-btn") if not s.phone else None; s.again()
        s.g.set_viewport_size({"width": 1280 if s.phone else 390, "height": 800}); s.g.wait_for_timeout(50); s.tick(); s.g.set_viewport_size({"width": s.w, "height": 800}); s.g.wait_for_timeout(50); s.tick()

    FOCUS = """() => { const e = document.activeElement; if (!e || e === document.body) return ['BODY', true, true];
      const see = x => { const c = getComputedStyle(x), a = getComputedStyle(x, '::after'); return (c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0) || c.boxShadow !== 'none' || (a.outlineStyle !== 'none' && parseFloat(a.outlineWidth) > 0); };
      const r = e.getBoundingClientRect(); if (e.dataset.seen) return ['BODY', true, true]; e.dataset.seen = 1; return [e.tagName + '.' + e.className + '#' + (e.id || e.dataset.act || e.name || ''), see(e) || see(e.parentElement) || !!(e.closest('.card, .composer, .search-wrap') && see(e.closest('.card, .composer, .search-wrap'))), r.width > 0 && r.height > 0]; }"""

    def keyboard(s):
        g, K = s.g, s.g.keyboard; g.locator("body").focus() if False else None
        seen, first = [], None
        for n in range(90):
            K.press("Tab"); name, vis, size = g.evaluate(s.FOCUS); s.hook and s.hook(g)
            if name == "BODY": break
            first = first or name; seen.append(name)
            if not vis or not size: s.want(f"focus not visible on {name}", False)
        s.want(f"Tab walks {len(seen)} controls", len(seen) > 12)
        g.locator("#item-2 summary").focus(); K.press("Enter"); s.tick(); s.want("Enter opens a card", s.has(f"{s.z(2)} .answer")); s.shot("40-focus")
        K.press("m"); s.tick(); s.want("M opens the menu, focus inside", g.evaluate("!!document.activeElement.closest('#menu')")); K.press("ArrowDown"); K.press("ArrowDown"); K.press("Escape"); s.tick(); s.want("focus returns to the card", g.evaluate("!!document.activeElement.closest('#item-2, #pane')"))
        K.press("p"); s.tick(); s.want("P parks", g.locator("#toast").is_visible()); g.locator("#toast .undo").focus(); K.press("Enter"); s.tick(); s.want("undo by keyboard, focus on the card", g.evaluate("!!document.activeElement.closest('#list, #pane')")); s.adv(6600)
        K.press("j"); s.tick(); s.want("J goes to the next card", s.has(s.cur(1))); K.press("k"); s.tick(); s.want("K goes back", s.has(s.cur(2)))
        K.press("c"); s.tick(); K.type("1p?"); s.want("typing in a field triggers nothing", g.evaluate("document.activeElement.value") == "1p?" and not g.locator("#toast").is_visible()); K.press("Escape"); g.evaluate("document.activeElement.blur()"); s.tick()
        K.press("?"); s.tick(); s.want("? opens the keys", g.locator("#keys").is_visible()); K.press("Escape"); s.tick()
        if not s.phone: K.press("/"); s.want("/ goes to search", g.evaluate("document.activeElement.name") == "q"); g.evaluate("document.activeElement.blur()")
        K.press("a"); s.tick(); s.want("A approves", "Approved" in s.text("#toast")); s.adv(9600); K.press("j"); s.tick(); K.press("2"); s.tick(); s.want("2 answers", "Keep it private" in s.text("#toast")); s.adv(9600); s.again()

    # ---- the other pages
    def go(s, page, drawer=True):
        if s.phone and drawer: s.click("[popovertarget=drawer]")
        s.click(f"{'#drawer' if s.phone else 'header nav'} [data-page={page}]")
        s.want(f"{page}: page opens", s.g.locator("body").get_attribute("data-page") == page and s.g.locator("#inbox").is_visible() == (page == "inbox") and s.g.locator("#page").is_visible() == (page != "inbox"))
        s.want(f"{page}: marked in the menu", s.g.locator("nav [aria-current=page]").get_attribute("data-page") == page)
        if s.phone: s.want(f"{page}: menu shuts", not s.g.locator("#drawer").is_visible())

    def shut(s):
        if s.g.locator("dialog[open]").count(): s.g.keyboard.press("Escape"); s.tick(); s.want("window shuts", not s.g.locator("dialog[open]").count())

    def every(s, page):
        """Presses each control of a page once, with a fresh page for each, and the controls of any window it opens."""
        def keys(root): return s.g.locator(root).evaluate_all("l => l.filter(e => e.checkVisibility() && !e.disabled && !e.matches('input, select')).map(e => [e.dataset.t, e.dataset.v ?? null])")
        def one(root, t, v): return s.g.locator(f"{root} [data-t='{t}']" + ("" if v is None else f"[data-v='{v}']") + ":visible").first
        seen = set()
        for t, v in keys("#page [data-t]"):
            if (t, v) in seen or t in ("day", "pickday") and len([k for k in seen if k[0] == t]) > 2: continue
            seen.add((t, v)); one("#page", t, v).click(); s.tick(); s.done.append(f"{page}: {t} {v}")
            if s.g.locator("#tsheet[open]").count():
                for u, w in keys("#tsheet [data-t]"):
                    if not s.g.locator("#tsheet[open]").count(): one("#page", t, v).click(); s.tick()
                    if one("#tsheet", u, w).count(): one("#tsheet", u, w).click(); s.tick(); s.done.append(f"{page}: {t} {v}: {u} {w}")
                    if s.g.locator("body").get_attribute("data-page") != page: s.shut(); s.go(page)
            s.shut(); s.adv(3000)
            if s.g.locator("body").get_attribute("data-page") != page: s.go(page)
            s.click("[data-act=again]"); s.adv(600)
        s.want(f"{page}: has controls", len(seen) > 0)

    def pages(s):
        g, box = s.g, "#tsheet" if s.phone else "#page"
        for page in PAGES:
            s.go(page); s.shot(f"50-{page}"); s.want(f"{page}: not empty", len(s.text("#page")) > 80)
            s.every(page)
        s.go("fleet"); s.click("#page [data-t=row]"); s.shot("51-agent"); s.click(f"{box} [data-t=ftab][data-v=chat]")
        g.locator("#say").fill("How far are you?"); g.keyboard.press("Enter"); s.tick(); s.adv(1800); s.want("chat: the agent answers", "How far are you?" in s.text(box) and any(x in s.text(box) for x in ("Got it", "Noted"))); s.shot("52-chat"); s.shut()
        s.go("home"); g.locator("#ask").fill("Is the storage full?"); g.locator("#ask").press("Enter"); s.adv(3000); s.want("ask box: an answer names the agent", "Storage has it" in s.text("body")); s.shot("53-ask"); s.click("[data-act=again]")
        if not s.phone:
            s.go("fleet"); n = g.locator("#page .t-table tbody th button").count(); g.locator("#page .t-find input").fill("mail"); s.tick(); s.want("fleet: search", 0 < g.locator("#page .t-table tbody th button").count() < n); g.locator("#page .t-find input").fill(""); s.tick(); g.locator("h1").first.evaluate("e => document.activeElement.blur()")
            a = g.locator("#page").inner_html(); g.keyboard.press("j"); s.tick(); s.want("J: next row", g.locator("#page").inner_html() != a); g.keyboard.press("k"); s.tick()
            g.keyboard.press("/"); s.want("/: search", g.evaluate("document.activeElement.matches('.t-find input')"))
            s.go("calendar"); a = s.text("#page .t-calh h2"); g.keyboard.press("j"); s.tick(); s.want("J: next month", s.text("#page .t-calh h2") != a); g.keyboard.press("t"); s.tick(); s.want("T: today", s.text("#page .t-calh h2") == a)
        s.click("[data-act=again]"); s.go("inbox"); s.want("inbox is back", g.locator("#list .card").count() == 4)

    def close(s):
        s.c.close()


def main(site, out=None, hook=None, end=None):
    base, bad, done, seen = serve(site), [], [], 0
    with sync_playwright() as p:
        b = p.chromium.launch()
        for w, h in SIZES:
            for scheme in ("light", "dark"):
                for flow in ("cards", "tools", "keyboard", "pages"):
                    r = Run(b, base, w, h, scheme, out, bad, done, hook, "no-preference" if scheme == "dark" and flow == "cards" else "reduce")
                    try: getattr(r, flow)()
                    except Exception as e:
                        bad.append(f"{r.at} {flow}: stopped: {str(e)[:500]}")
                        if out: r.g.screenshot(path=f"{out}/STOP-{w}-{scheme}-{flow}.png")
                    if end: end(r.g)
                    r.close(); print(w, scheme, flow, "problems so far:", len(bad), *bad[seen:], sep="\n  " if len(bad) > seen else " ", flush=True); seen = len(bad)
        g = b.new_context(java_script_enabled=False).new_page(); g.goto(base + "/control/app/"); done.append("noscript"); "needs JavaScript" in g.locator("noscript").inner_text() or bad.append("noscript text")
        if out: g.screenshot(path=f"{out}/noscript.png")
        for w in (320, 390, 1240):
            g = b.new_page(viewport={"width": max(w, 360) + 40, "height": 900}); g.on("console", lambda m: bad.append(f"frame: {m.text}") if m.type == "error" else None)
            g.goto(f"{base}/frame?w={w}", wait_until="networkidle"); f = g.frames[1]; f.locator("#item-2 summary").click(); z = "#item-2" if w < 768 else "#pane"; f.locator(f"{z} [data-act=answer][data-k='1']").click(); done.append(f"in a frame of {w}")
            if not f.locator("#toast").is_visible() or f.evaluate("document.documentElement.scrollWidth > innerWidth"): bad.append(f"frame {w}")
            if out: g.screenshot(path=f"{out}/frame-{w}.png")
            if w == 390:                                        # once with the real clock
                f.wait_for_selector("text=12 albums", timeout=15000); done.append("real clock")
            g.close()
        b.close()
    print(f"{len(done)} checks, {len(bad)} problems"); print("\n".join(bad[:150])); return bad


if __name__ == "__main__":
    sys.exit(1 if main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None) else 0)
