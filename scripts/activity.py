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


COUNTED = dt.date(2026, 12, 19)  # from here the agents' commits count on GitHub


def week(day):
    return day - dt.timedelta((day.weekday() + 1) % 7)  # its Sunday, as on GitHub


def grid(first, end, level, count, label, kind):
    start = week(first)
    days = [start + dt.timedelta(i) for i in range((end - start).days + 1)]
    weeks = (len(days) + 6) // 7
    shapes = [""] * 5
    months = ""
    for i, day in enumerate(days):
        if day >= first:
            shapes[level(day)] += f"M{i // 7 * 10} {i % 7 * 10}h8v8h-8z"
        if day.day == 1:
            alt = ' class="alt"' if weeks > 20 and day.month % 2 == 0 else ""
            months += f'<text x="{i // 7 / weeks * 100:.2f}%" y="13"{alt}>{day:%b}</text>'
    paths = "".join(f'<path class="l{n}" d="{d}"/>' for n, d in enumerate(shapes) if d)
    counts = ",".join(count(day) if day >= first else "" for day in days)
    return (f'<svg class="months" aria-hidden="true">{months}</svg>\n'
            f'        <svg class="grid {kind}" data-days="{counts}" data-first="{(first - start).days}" viewBox="0 0 {weeks * 10 - 2} 68" role="img" '
            f'aria-label="{label}">{paths}</svg>')


def render(data):
    end = dt.date.fromisoformat(data["to"])
    github, tokens = data["github"], data["tokens_million"]
    # both from the first day with a token count, a year at most
    first = max(dt.date.fromisoformat(min(tokens)), week(end) - dt.timedelta(52 * 7))
    contributions = sum(n for day, (n, _) in github.items() if first.isoformat() <= day <= data["to"])
    total = sum(n for day, n in tokens.items() if first.isoformat() <= day <= data["to"])
    years = first.year != end.year
    since = f"{first.day} {first:%B}" + (f" {first.year}" if years else "")
    to = f"{end.day} {end:%B}" + (f" {end.year}" if years else "")
    commits = f", and their commits count since {COUNTED.day} {COUNTED:%B}" if first < COUNTED else ""

    def token_level(day):
        value = tokens.get(day.isoformat(), 0)
        return 1 + sum(value >= s for s in SHADES) if value else 0

    def github_count(day):
        return str(github.get(day.isoformat(), [0])[0] or "")  # empty: none

    def token_count(day):
        value = tokens.get(day.isoformat(), 0)
        return str(round(value)) if value else ""  # empty: no count, 0: under 1 million

    html = f"""    <div class="activity">
      <div>
        <p><strong>{contributions:,}</strong> GitHub contributions</p>
        {grid(first, end, lambda d: github.get(d.isoformat(), [0, 0])[1], github_count, f"GitHub contributions per day since {since}", "github")}
      </div>
      <div>
        <p><strong>{total:,.0f} million</strong> AI tokens</p>
        {grid(first, end, token_level, token_count, f"AI tokens per day since {since}", "tokens")}
      </div>
      <div class="note" data-end="{end}">
        <p>{since} to {to}. My AI agents do much of this work{commits}.</p>
        <p class="day" aria-live="polite"></p>
      </div>
    </div>
"""
    text = (f"- Activity: {contributions:,} GitHub contributions and {total:,.0f} million AI tokens "
            f"from {first.day} {first:%B %Y} to {end.day} {end:%B %Y}, much of it by AI agents\n")
    line = (f'<p class="totals">{total:,.0f} million AI tokens and {contributions:,} GitHub contributions, '
            f"{since} to {to}.</p>\n")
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
