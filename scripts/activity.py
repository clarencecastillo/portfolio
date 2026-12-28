#!/usr/bin/env python3
"""Writes the two activity grids into docs/index.html, and their totals into both llms.txt files and the Control page.

data/activity.json holds the days with activity: GitHub as [contributions, GitHub's shade 1-4], tokens in millions.
Each grid also carries its counts per day for docs/activity.js, tokens rounded to the million.
--check changes nothing and fails when the pages don't match the data. Standard library only.
"""
import datetime as dt
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SHADES = (5, 10, 40)  # millions of tokens a day where shades 2, 3 and 4 start


def grid(end, level, count, label, kind):
    start = end - dt.timedelta((end.weekday() + 1) % 7 + 52 * 7)  # a Sunday, as on GitHub
    days = [start + dt.timedelta(i) for i in range((end - start).days + 1)]
    weeks = (len(days) + 6) // 7
    shapes = [""] * 5
    months = ""
    for i, day in enumerate(days):
        shapes[level(day)] += f"M{i // 7 * 10} {i % 7 * 10}h8v8h-8z"
        if day.day == 1:
            alt = ' class="alt"' if day.month % 2 == 0 else ""
            months += f'<text x="{i // 7 / weeks * 100:.2f}%" y="13"{alt}>{day:%b}</text>'
    paths = "".join(f'<path class="l{n}" d="{d}"/>' for n, d in enumerate(shapes) if d)
    counts = ",".join(count(day) for day in days)
    return (f'<svg class="months" aria-hidden="true">{months}</svg>\n'
            f'        <svg class="grid {kind}" data-days="{counts}" viewBox="0 0 {weeks * 10 - 2} 68" role="img" '
            f'aria-label="{label}">{paths}</svg>')


def render(data):
    end = dt.date.fromisoformat(data["to"])
    github, tokens = data["github"], data["tokens_million"]
    first = end - dt.timedelta((end.weekday() + 1) % 7 + 52 * 7)
    contributions = sum(n for day, (n, _) in github.items() if first.isoformat() <= day <= data["to"])
    begun = dt.date.fromisoformat(min(tokens))
    since = f"{begun.day} {begun:%B}" + ("" if begun.year == end.year else f" {begun.year}")
    total = sum(tokens.values())

    def token_level(day):
        value = tokens.get(day.isoformat(), 0)
        return 1 + sum(value >= s for s in SHADES) if value else 0

    def github_count(day):
        return str(github.get(day.isoformat(), [0])[0] or "")  # empty: none

    def token_count(day):
        value = tokens.get(day.isoformat(), 0)
        return str(round(value)) if value else ""  # empty: no count, 0: under 1 million

    html = f"""    <section class="activity" aria-label="Activity">
      <div>
        <p><strong>{contributions:,}</strong> GitHub contributions in the last year</p>
        {grid(end, lambda d: github.get(d.isoformat(), [0, 0])[1], github_count, "GitHub contributions per day in the last year", "github")}
      </div>
      <div>
        <p><strong>{total:,.0f} million</strong> AI tokens since {since}</p>
        {grid(end, token_level, token_count, "AI tokens per day in the last year", "tokens")}
      </div>
      <div class="note" data-end="{end}">
        <p>To {end.day} {end:%B}. My AI agents do much of this work.</p>
        <p class="day" aria-live="polite"></p>
      </div>
    </section>
"""
    text = (f"- Activity: {contributions:,} GitHub contributions in the last year, and {total:,.0f} million AI tokens "
            f"since {begun.day} {begun:%B %Y}, much of it by AI agents (to {end.day} {end:%B %Y})\n")
    line = (f'<p class="totals">{total:,.0f} million AI tokens and {contributions:,} GitHub contributions, '
            f"to {end.day} {end:%B}.</p>\n")
    return html, text, line


def main():
    html, text, line = render(json.loads((ROOT / "data/activity.json").read_text()))
    stale = []
    for name, pattern, new in (
            ("index.html", r"(?<=<!-- activity:start \(written by scripts/activity.py\) -->\n).*?(?=    <!-- activity:end -->)", html),
            ("llms.txt", r"^- Activity:.*\n", text),
            ("control/llms.txt", r"^- Activity:.*\n", text),
            ("control/index.html", r"(?<=<!-- totals: written by scripts/activity.py -->\n      ).*?\n", line)):
        path = ROOT / "docs" / name
        old = path.read_text()
        done, found = re.subn(pattern, lambda _: new, old, flags=re.S if name == "index.html" else re.M)
        if found != 1:
            sys.exit(f"{name}: expected one place for the activity, found {found}")
        if done != old:
            stale.append(name)
            if "--check" not in sys.argv[1:]:
                path.write_text(done)
    if "--check" in sys.argv[1:] and stale:
        sys.exit("doesn't match data/activity.json: " + ", ".join(stale))
    print("ok" if not stale else "updated " + ", ".join(stale))


if __name__ == "__main__":
    main()
