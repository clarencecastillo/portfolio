# Portfolio

Static pages for `clarencecastillo.me`. No build step, no tracking, no requests to other sites.

- `docs/`: everything that gets published. `index.html` holds the text, `styles.css` the look.
- `docs/control/`: the Control page, its two diagrams (`flow.js`, `parts.js`) and its demo, `docs/control/app/`: a page of its own,
  shown in a frame, that copies Control's inbox. Every request and event is made up. `llms.txt` there says the same in
  plain text; change both together. `docs/agents/` only forwards its old address.
- Hosting: GitHub Pages, from the `docs/` folder of `main`. It sends no headers of ours, so each page carries its content
  security policy in a meta tag. Addresses are relative; only `404.html`, which is served at any depth, needs the domain.
- `docs/fonts/figtree.woff2`: Figtree, cut down to Latin letters, weights 300 to 900
  (SIL Open Font License, `docs/fonts/OFL.txt`).
- `docs/llms.txt`: the full work history in plain text for AI agents. `index.html` also carries them as JSON-LD. Change all
  three together.
- `data/activity.json`: the days behind the two activity grids; exact daily figures, so it stays out of git
  (the page shows tokens rounded to the million). `scripts/activity.py` writes them into `index.html` and
  `llms.txt`; `scripts/activity.py --check` fails when they differ.
- `docs/activity.js`: shows a day's counts when you point at or tap a square. The page works without it.
- The last line of `index.html` gives the last update and the version of Control in use. The daily job keeps both current;
  when you publish by hand, set the date.
- `scripts/demo_check.py`: tries the Control page, its diagrams and the demo in its frame, in Chromium, Firefox and WebKit.
  `scripts/app_check.py docs` tries every control of the demo itself. Both need Playwright.
- `scripts/check.py`: run it before each commit. `scripts/check.py --release` also refuses placeholder text.
- Printing the page (or saving it as PDF) gives a one-page resume, without the grids: the `@media print` part of `styles.css`.
  `scripts/print_check.py` fails when it no longer fits one A4 or Letter page; run it after each text change (needs Playwright).

See it locally: `python3 -m http.server -d docs 8000`, then open http://localhost:8000.

Mark text that isn't final with a `data-draft` attribute; `scripts/check.py --release` refuses it.
