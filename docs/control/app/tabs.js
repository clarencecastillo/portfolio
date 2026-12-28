/* The other pages of the demo: Home, Fleet, Jobs, Artefacts, Stats, Projects, Calendar and Policies.
   Everything is made up and lives in this tab: nothing is loaded, sent or stored. */
"use strict";
(() => {
const { $, $$, esc, ic, note, isPhone, count, redraw, narrow } = window.inbox;
const page = $("#page"), sheet = $("#tsheet"), body = document.body;
const NAMES = { home: "Home", inbox: "Inbox", fleet: "Fleet", jobs: "Jobs", artefacts: "Artefacts", stats: "Stats", projects: "Projects", calendar: "Calendar", policies: "Policies" };
const DAY = 864e5, day0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const plus = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const fmt = (d, o) => d.toLocaleDateString("en-GB", o);
const dm = d => fmt(d, { day: "numeric", month: "short" });
const hm = d => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const back = m => hm(new Date(Date.now() - m * 6e4));
const noise = n => { let x = n * 2654435761 % 4294967296; x = (x ^ x >>> 15) >>> 0; return x % 1000 / 1000; };   // the same numbers on every visit
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const sum = l => l.reduce((a, b) => a + b, 0);

/* ---------- small parts ---------- */
const btn = (t, v, label, cls = "", x = "") => `<button type="button" class="${cls}" data-t="${t}" data-v="${v}" ${x}>${label}</button>`;
const segm = (t, on, list, name, cls = "") => `<div class="seg t-seg ${cls}" role="group" aria-label="${name}">${list.map(([v, l, n]) => btn(t, v, `${l}${n === undefined ? "" : ` <span class="n">${n}</span>`}`, "", v === on ? `aria-pressed="true"` : "")).join("")}</div>`;
const pick = (key, on, name, list) => `<label class="t-fld"><span>${name}</span><select data-t="pick" data-v="${key}" aria-label="${name}">${list.map(([v, l]) => `<option value="${esc(v)}"${v === on ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
const tile = (label, big, sub, more = "", cls = "") => `<section class="t-tile ${cls}"><h2>${label}</h2>${big === "" ? "" : `<p class="t-big">${big}</p>`}${more}${sub ? `<p class="t-sub">${sub}</p>` : ""}</section>`;
const chip = (c, t) => `<span class="t-chip c-${c}">${t}</span>`;
const dot = (c, t = "") => `<i class="t-dot c-${c}"${t ? ` role="img" aria-label="${t}"` : ` aria-hidden="true"`}></i>`;
const dl = l => `<dl class="t-dl">${l.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>`;
const sec = (t, html) => `<section class="t-sec"><h3>${t}</h3>${html}</section>`;
const key = l => `<p class="t-key">${l.map(([c, t]) => `<span><i class="k-${c}" aria-hidden="true"></i>${t}</span>`).join("")}</p>`;
/* columns: [[bottom, top], …]; one title each, so a pointer reads the number */
function bars(cols, name, colors, tip, h = 34) {
  const max = Math.max(1, ...cols.map(sum)), w = 10;
  return `<svg class="t-bars" viewBox="0 0 ${cols.length * w} ${h}" preserveAspectRatio="none" role="img" aria-label="${name}">${cols.map((c, x) => { let y = h; return `<g><title>${tip(c, x)}</title><rect x="${x * w}" y="0" width="${w}" height="${h}" fill="transparent"/>${c.map((v, k) => { const t = v / max * (h - 1); y -= t; return v ? `<rect class="f-${colors[k]}" x="${x * w + 1.2}" y="${y.toFixed(1)}" width="${w - 2.4}" height="${Math.max(.8, t - (k ? .8 : 0)).toFixed(1)}"/>` : ""; }).join("")}</g>`; }).join("")}</svg>`;
}
const wide = () => Math.max(260, Math.min(page.clientWidth || innerWidth, 1600) - (isPhone() ? 24 : 32));
/* lines on one axis. series: [[colour, name, values, dashed]] */
function lines(w, h, series, xl, ymax, name) {
  const L = 30, R = 12, T = 10, B = 22, n = Math.max(...series.map(s => s[2].length)), pts = xl.length > n ? xl.length : n;
  const X = i => L + i * (w - L - R) / (pts - 1), Y = v => T + (h - T - B) * (1 - v / ymax);
  return `<svg class="t-lines" viewBox="0 0 ${w} ${h}" role="img" aria-label="${name}">${[0, 1, 2, 3, 4].map(k => { const v = ymax * k / 4; return `<line class="g" x1="${L}" x2="${w - R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`; }).join("")}${xl.map((t, i) => t ? `<text x="${X(i)}" y="${h - 4}" text-anchor="${i > pts - 3 ? "end" : i ? "middle" : "start"}">${t}</text>` : "").join("")}${series.map(([c, nm, v, dash]) => `<polyline class="s-${c}${dash ? " dash" : ""}" points="${v.map((y, i) => X(i).toFixed(1) + "," + Y(y).toFixed(1)).join(" ")}"/>${dash ? "" : `<circle class="s-${c}" cx="${X(v.length - 1).toFixed(1)}" cy="${Y(v[v.length - 1]).toFixed(1)}" r="4"><title>${nm}: ${v[v.length - 1]}</title></circle>`}`).join("")}</svg>`;
}

/* ---------- the made-up world: the same agents as in the inbox ---------- */
const world = () => ({
  agents: [
    ["storage", "Storage", "Home computer", "Operator", "frontier-large", 36, "Old backup copies", "now", "run", "backups, disks", "0.6M", "3 h 12 min", 1, ["checking last night's copies", "Your yes on 14 old copies"], [[41, "asked to delete 14 old copies"], [62, "tested one restore"], [980, "database copy finished"]]],
    ["mail", "Mail", "Home computer", "Liaison", "frontier-large", 25, "Reply to the plumber", "4 min", "idle", "the mailbox, drafts only", "0.3M", "9 h 40 min", 1, ["", "Your yes on one draft"], [[44, "wrote a draft for Sam"], [75, "sorted 6 new letters"], [190, "nothing new"]]],
    ["photos", "Photos", "Home computer", "Operator", "frontier-large", 23, "Photo app update", "now", "run", "the photo app", "0.4M", "1 h 05 min", 1, ["reading the notes of the new version", "Your yes on the update"], [[38, "asked to update the photo app"], [66, "took a trial backup"]]],
    ["security", "Security", "Home computer", "Analyst", "frontier-large", 31, "Weekly review", "12 min", "idle", "reads everything, changes nothing", "0.5M", "2 d 4 h", 0, ["", ""], [[12, "reviewed one script: Medium risk"], [130, "checked 14 doors, all shut"]]],
    ["home", "Home", "Home computer", "Operator", "frontier-small", 0, "", "yesterday", "off", "lights, heating", "0", "", 0, ["", ""], [[1500, "stopped by you"]]],
    ["assistant", "Assistant", "Home computer · local model", "Operator", "open-weight-27b", 41, "Joining alerts", "now", "run", "alerts, first look", "1.1M", "6 d 2 h", 0, ["joining three alerts into one", ""], [[1, "joined three alerts into one"], [33, "read 12 mails, all private, none left the house"]]],
    ["website", "Website", "Cloud", "Builder", "frontier-large", 53, "Garden sensors post", "now", "run", "the website", "0.8M", "52 min", 1, ["checking the post for addresses", "Your choice on the post"], [[40, "asked if the post can go public"], [58, "drew the chart"]]],
    ["builder", "Builder", "Cloud", "Builder", "frontier-large", 12, "Calendar filter", "8 min", "idle", "code, on its own branch", "0.4M", "31 min", 0, ["", ""], [[8, "tests passed, waits for the next build"], [29, "started on #9003"]]],
    ["tester", "Tester", "Cloud", "Analyst", "frontier-small", 14, "Release 2.4", "26 min", "idle", "reads code, runs tests", "0.1M", "44 min", 0, ["", ""], [[26, "613 checks, no problem"]]]
  ].map(a => ({ id: a[0], name: a[1], host: a[2], role: a[3], model: a[4], ctx: a[5], task: a[6], seen: a[7], st: a[8], scope: a[9], tok: a[10], up: a[11], needs: a[12], now: a[13][0], wait: a[13][1], turns: a[14].map(([m, t]) => [m > 900 ? "yday" : back(m), t]), chat: [] })),
  jobs: [
    ["website-build", "Website build", "Cloud", "Routine", "frontier-large", "every 30 min", back(19), "in 11 min", "ok", "Website", "Builds the site and reads it as a visitor would.", "2 min"],
    ["feature-build", "Feature build", "Cloud", "Routine", "frontier-large", "every 30 min", back(23), "in 7 min", "ok", "Builder", "Takes the next task from the queue, builds it and tests it.", "18 min"],
    ["release-test", "Release test", "Cloud", "Routine", "frontier-small", "hourly", back(41), "in 19 min", "ok", "Tester", "Runs every check on the newest version.", "9 min"],
    ["ideas", "Ideas round", "Cloud", "Routine", "frontier-small", "weekly", "Sun", "Sun", "ok", "Tester", "Suggests three small improvements. You pick, or none.", "6 min"],
    ["paper", "Paper intake", "Home computer", "Schedule", "script", "hourly", back(2), "in 58 min", "run", "Mail", "Reads scanned letters and files them.", "3 min"],
    ["alerts", "Alert check", "Home computer", "Schedule", "script", "every 5 min", back(2), "in 3 min", "ok", "Assistant", "Looks at every machine. Silent when all is well.", "4 s"],
    ["mail-sort", "Mail sorting", "Home computer", "Schedule", "local model", "hourly", back(36), "in 24 min", "ok", "Mail", "Sorts new mail on the home computer, so no mail leaves the house.", "1 min"],
    ["db-copy", "Database copy", "Home computer", "Schedule", "script", "daily 02:00", "02:00", "02:00", "ok", "Storage", "Copies every database before the file backup starts, so the backup holds a clean copy.", "4 min"],
    ["file-backup", "File backup", "Home computer", "Schedule", "script", "daily 03:00", "03:00", "03:00", "ok", "Storage", "Copies all files to a second disk and to a store outside the house.", "22 min"],
    ["restore", "Restore test", "Home computer", "Schedule", "script", "weekly", "Sat", "Sat", "ok", "Storage", "Restores one backup and opens it. A backup nobody restored is a guess.", "11 min"],
    ["certs", "Certificate check", "Home computer", "Schedule", "script", "daily 06:00", "06:00", "06:00", "bad", "Security", "Warns ten days before a certificate ends.", "2 s"],
    ["usage", "Usage figures", "Home computer", "Schedule", "script", "daily 00:30", "00:30", "00:30", "ok", "Storage", "Adds up what the agents did and what it cost.", "8 s"]
  ].map((j, n) => ({ id: j[0], name: j[1], host: j[2], kind: j[3], as: j[4], when: j[5], last: j[6], next: j[7], st: j[8], owner: j[9], why: j[10], took: j[11], logs: false,
    runs: range(14, x => [Math.round(4 + noise(n * 37 + x) * 8), j[8] === "bad" && x === 13 || n === 1 && x === 3]) })),
  policies: [
    ["P-2", "Never send a mail without a yes on its own card", "tool", "3 h ago", 3, 0, "Every mail an agent writes waits on its own card. The tool that sends mail refuses anything else.", 12, 0, [["16:52", "Mail · reply without a card"], ["Sat", "Assistant · forward to a new address"]], "Every agent", 40, "when you end it"],
    ["P-5", "Passwords and keys never appear in a card, a log or a commit", "tool", "2 d ago", 1, 0, "A check reads every card, log line and commit before it is stored. It stops the write and tells the agent why.", 4, 0, [["Sat", "Builder · a key in a test file"]], "Every agent", 61, "when you end it"],
    ["P-1", "Clear backup copies older than 60 days once a restore test has passed", "text", "yesterday", 0, 5, "The agent does it without asking and reports each time. Anything younger still needs a card.", 0, 21, [], "Storage", 33, "when you end it"],
    ["P-3", "Restart a failed app once; if it fails again, file a card", "text", "2 d ago", 0, 3, "One restart is allowed at any hour. The second failure is yours to see.", 0, 9, [], "Assistant, Storage", 27, "in 3 days"],
    ["P-4", "Take a snapshot before every upgrade", "text", "4 d ago", 0, 1, "The agent names the snapshot on the card, so the way back is known before the change starts.", 0, 6, [], "Every agent", 52, "when you end it"],
    ["P-0", "Ask before every restart", "text", "5 weeks ago", 0, 0, "Replaced by P-3, once restarts had gone well for a month.", 0, 0, [], "Every agent", 70, "ended"]
  ].map(p => ({ id: p[0], name: p[1], kind: p[2], last: p[3], blocks: p[4], reports: p[5], text: p[6], b30: p[7], r30: p[8], recent: p[9], who: p[10], since: p[11], end: p[12], on: p[0] !== "P-0" })),
  arts: [
    ["power", "Power use this year", "Assistant", "green", 0, 14, 3, 0], ["trip", "Trip map", "Assistant", "lilac", 1, 22, 2, 1],
    ["kitchen", "Kitchen plan, three layouts", "Website", "sand", 2, 9, 3, 0], ["backup", "Backup report", "Storage", "blue", 4, 5, 1, 0]
  ].map(a => ({ id: a[0], name: a[1], who: a[2], tint: a[3], age: a[4], views: a[5], v: a[6], pub: !!a[7], versions: false }))
});
let W, P, gen = 0;
const later = (ms, f) => { const g = gen; setTimeout(() => { if (g === gen) { f(); draw(); } }, ms); };
const start = () => { gen++; W = world(); P = {
  fleet: { seg: "all", q: "", sel: "storage", tab: "details" }, jobs: { seg: "all", q: "", sel: "db-copy" }, policies: { seg: "on", q: "", sort: "hits", sel: "P-2" },
  art: { seg: "all", q: "", who: "", sort: "new", sel: "power" }, cal: { view: "month", at: day0(), off: {} }, stats: { span: "weeks" }, proj: { on: "control", by: "week" }, more: {}, asks: [] }; };

/* ---------- Fleet, Jobs and Policies: one list page, three sets of columns ---------- */
const ST = { run: ["ok", "working"], idle: ["accent", "idle"], off: ["off", "stopped"], pause: ["warn", "paused"], start: ["warn", "starting"] };
const JT = { ok: ["ok", "ok"], bad: ["hot", "failed"], run: ["accent", "running"], pause: ["warn", "paused"] };
const uniq = l => [...new Set(l)];
const meter = v => v ? `<span class="t-ctx"><svg viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><rect class="f-track" width="100" height="6"/><rect class="f-accent" width="${v}" height="6"/></svg><span>${v}%</span></span>` : `<span class="t-mute">none</span>`;
const mini = r => bars(r.map(([v, b]) => [v]), "last 14 runs", ["ok"], ([v], x) => r[x][1] ? "failed" : "ok", 16).replace(/<g><title>failed<\/title>(.*?)<\/g>/g, m => m.replace(/f-ok/g, "f-hot"));
const running = () => W.jobs.filter(j => j.st === "run"), failing = () => W.jobs.filter(j => j.st === "bad"), inForce = () => W.policies.filter(p => p.on);
const LISTS = {
  fleet: {
    rows: () => W.agents, noun: "agent", find: "Search fleet", group: r => r.host, text: r => [r.name, r.role, r.model, r.task, r.host].join(" "),
    stats: () => { const n = s => W.agents.filter(a => a.st === s).length; return [["ok", `${n("run")} working`], ["accent", `${n("idle")} idle`], ["off", `${n("off") + n("pause") + n("start")} stopped`], ["hot", "0 near the context limit"]]; },
    tiles: () => { const n = W.agents.length, act = range(42, x => { const v = noise(x + 5) * (x % 14 > 2 ? 9 : 4); return [Math.round(v), Math.round(noise(x + 91) * 4)]; });
      return [tile("Agents", n, `Home computer 5 · local model 1 · cloud 3`), tile("Tokens", "4.2M", "today · 23M this week"), tile("Activity · 14 days", "", key([["accent", "large models"], ["ok", "small and local"]]), bars(act, "turns, 14 days, all agents", ["accent", "ok"], c => `${c[0]} large, ${c[1]} small and local`), "wide")]; },
    segs: [["all", "All", () => true], ["run", "Working", r => r.st === "run"], ["idle", "Idle", r => r.st === "idle"], ["needs", "Needs you", r => r.needs], ["off", "Stopped", r => !["run", "idle"].includes(r.st)]],
    picks: [["host", "Host", r => r.host], ["role", "Role", r => r.role], ["model", "Model", r => r.model]],
    cols: [["", r => dot(...ST[r.st]), "c-dot"], ["Name", 0], ["Role", r => r.role, "opt2"], ["Model", r => r.model, "opt"], ["Context", r => meter(r.ctx)], ["Task", r => r.task || "–"], ["Seen", r => r.seen, "opt mono"]],
    chip: r => chip(...ST[r.st]), line: r => [r.task || "no task", r.model, r.seen].join(" · "), head: r => [r.name, `${r.role} · ${r.model}${r.up ? ` · up ${r.up}` : ""}`],
    pane: r => { const t = P.fleet.tab;
      const now = [["Turn", r.now || (r.st === "off" ? "stopped" : "waiting for the next turn")], ["Task", r.task || "none"], ...(r.wait ? [["Waits for", `${r.wait}. <a href="#inbox" data-t="go" data-v="inbox">Open the inbox</a>`]] : [])];
      const tabs = segm("ftab", t, [["details", "Details"], ["chat", "Chat"], ["actions", "Actions"]], "about this agent", "t-tabs");
      if (t === "chat") return tabs + `<section class="t-sec t-chat">${[["a", r.turns[0][1]], ...r.chat].map(([w, x]) => `<p class="${w === "me" ? "me" : "it"}"><b>${w === "me" ? "You" : r.name}</b>${esc(x)}</p>`).join("")}<form class="t-say" data-f="say"><label class="t-vh" for="say">Message to ${r.name}</label><input id="say" type="text" autocomplete="off" placeholder="Message ${r.name}"><button class="primary" aria-label="send">${ic("arrow-up")}</button></form></section>`;
      if (t === "actions") return tabs + sec("What it did", `<ol class="t-log">${r.turns.map(([a, b]) => `<li><time>${a}</time><span>${esc(b)}</span></li>`).join("")}</ol>`) + sec("What it may do", dl([["Scope", r.scope], ["Without asking", "read, test, draft"], ["With your yes", "change, send, delete"]]));
      return tabs + sec("Now", dl(now)) + sec("Context", r.ctx ? `<div class="t-wide">${meter(r.ctx)}</div><p class="t-sub">${Math.round(r.ctx * 1.67)}K of 167K tokens</p>` : `<p class="t-sub">Empty: it is stopped.</p>`) + sec("Last turns", `<ol class="t-log">${r.turns.map(([a, b]) => `<li><time>${a}</time><span>${esc(b)}</span></li>`).join("")}</ol>`) + sec("Details", dl([["Host", r.host], ["Scope", r.scope], ["Tokens", `${r.tok} today`]])); },
    acts: r => (r.st === "off" || r.st === "pause" ? btn("agent", "start", r.st === "off" ? "Start" : "Resume", "primary") : btn("ftab", "chat", "Message", "primary") + btn("agent", "restart", "Restart") + btn("agent", "pause", "Pause"))
  },
  jobs: {
    rows: () => W.jobs, noun: "job", find: "Find a job", group: r => r.host, text: r => [r.name, r.kind, r.as, r.when, r.owner].join(" "),
    stats: () => [["", `${W.jobs.length} jobs`], ["accent", `${running().length} running`], ["hot", `${failing().length} failed in 24 h`], ["ok", "341 runs in 24 h"]],
    tiles: () => [tile("Running now", running().length, running().length ? running().map(j => j.name).join(", ") : "38 done today"), tile("Failing now", failing().length, failing().length ? failing().map(j => j.name).join(", ") : "all good"), tile("Next up", "Alert check", "in 3 min, then Feature build"), tile("Runs per day · 14 days", "", key([["ok", "ok"], ["hot", "failed"]]), bars(range(14, x => [Math.round(300 + noise(x + 3) * 60), x === 13 ? 9 : x === 4 ? 14 : 0]), "runs per day", ["ok", "hot"], c => `${c[0]} ok, ${c[1]} failed`))],
    segs: [["Routine", "Routines", r => r.kind === "Routine"], ["Schedule", "Scripts", r => r.kind === "Schedule"], ["all", "All", () => true]],
    picks: [["host", "Runs on", r => r.host], ["st", "Status", r => JT[r.st][1]]],
    cols: [["", r => dot(...JT[r.st]), "c-dot"], ["Job", 0], ["Runs as", r => r.as, "opt"], ["Schedule", r => r.when, "opt2"], ["Last", r => r.last, "mono"], ["Next", r => r.st === "pause" ? "paused" : r.next, "mono"], ["Last 14", r => mini(r.runs), "opt c-mini"]],
    chip: r => chip(...JT[r.st]), line: r => `${r.when} · last ${r.last} · next ${r.st === "pause" ? "paused" : r.next}`, head: r => [r.name, `Runs ${r.when} · ${r.as}`],
    pane: r => sec("Last runs", `<ol class="t-log">${(r.fresh ? [[r.fresh, "ok, started by you"]] : []).concat(r.st === "run" ? [["now", "running"]] : [], [[r.last, r.st === "bad" ? "failed: one certificate ends in 9 days" : `ok · ${r.took}`], ["before", `ok · ${r.took}`]]).map(([a, b]) => `<li><time>${a}</time><span>${b}</span></li>`).join("")}</ol>`)
      + (r.logs ? sec("Log", `<pre class="t-pre">${r.st === "bad" ? "checked 12 certificates\n11 fine\n1 ends in 9 days\nexit 1: a card was filed" : `started ${r.name.toLowerCase()}\nall steps done\nexit 0`}</pre>`) : "") + sec("Why", `<p>${r.why}</p>`) + sec("Details", dl([["Runs on", r.host], ["Owner", r.owner], ["If it fails", "one alert, then a card"]])),
    acts: r => btn("job", "run", r.st === "run" ? "Running" : "Run now", "primary", r.st === "run" ? "disabled" : "") + btn("job", "logs", r.logs ? "Hide log" : "Log") + btn("job", "pause", r.st === "pause" ? "Resume" : "Pause", "", r.st === "run" ? "disabled" : "")
  },
  policies: {
    rows: () => W.policies, noun: "policy", find: "Find a policy", group: r => !r.on ? "Ended" : r.kind === "tool" ? "Checked by a tool" : "Instructions", text: r => [r.id, r.name, r.who, r.text].join(" "),
    stats: () => [["ok", `${inForce().length} in force`], ["hot", `${sum(inForce().map(p => p.blocks))} blocks in 7 days`], ["accent", `${sum(inForce().map(p => p.reports))} reports in 7 days`], ["off", `${W.policies.length - inForce().length} ended`]],
    tiles: () => { const on = inForce(), b = sum(on.map(p => p.blocks)); return [tile("In force", on.length, `${on.filter(p => p.kind === "tool").length} checked by a tool`), tile("Blocks · 7 days", b, "stopped before they happened"), tile("Reports · 7 days", sum(on.map(p => p.reports)), "done without asking you"), tile("Hits per day · 14 days", "", key([["accent", "reports"], ["hot", "blocks"]]), bars(range(14, x => [[1, 0, 1, 2, 1, 1, 0, 1, 2, 1, 2, 1, 2, 0][x], [0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 2, 0, 1][x]]), "hits per day", ["accent", "hot"], c => `${c[0]} reports, ${c[1]} blocks`))]; },
    segs: [["on", "In force", r => r.on], ["ended", "Ended", r => !r.on], ["all", "All", () => true]],
    picks: [["kind", "Kind", r => r.kind === "tool" ? "Checked by a tool" : "Instruction"], ["who", "Agent", r => r.who]], sorts: [["hits", "Most hits"], ["id", "Number"]],
    order: s => (a, b) => (a.on ? a.kind === "tool" ? 0 : 1 : 2) - (b.on ? b.kind === "tool" ? 0 : 1 : 2) || (s === "id" ? a.id.localeCompare(b.id) : b.blocks + b.reports - a.blocks - a.reports),
    cols: [["", r => `<span class="mono">${r.id}</span>`, "c-id"], ["Policy", 0], ["Last hit", r => r.last, "opt mono"], ["Blocks 7 d", r => r.blocks, "opt2 num"], ["Reports 7 d", r => r.reports, "opt2 num"]],
    under: r => LISTS.policies.chip(r) + `<span class="t-mute">${r.kind === "tool" ? "Checked by a tool" : "Instruction"}</span>`,
    chip: r => !r.on ? chip("off", "ended") : r.end.startsWith("in ") ? chip("warn", `ends ${r.end}`) : chip("ok", "in force"), line: r => `${r.id} · ${r.who} · ${r.kind === "tool" ? "checked by a tool" : "instruction"}`, head: r => [`${r.id} · ${r.name}`, r.text],
    pane: r => sec("Last 30 days", `<div class="t-nums"><p><b>${r.b30}</b>blocks</p><p><b>${r.r30}</b>reports</p><p><b>${r.last}</b>last hit</p></div>${r.b30 + r.r30 ? bars(range(30, x => { const v = noise(x * 7 + r.b30 * 3 + r.r30) < (r.b30 + r.r30) / 34 ? 1 : 0; return r.b30 ? [0, v] : [v, 0]; }), "days with a hit, 30 days", ["accent", "hot"], (c, x) => `${dm(plus(day0(), x - 29))}: ${sum(c) ? "hit" : "none"}`, 28) + `<p class="t-axis"><span>${dm(plus(day0(), -29))}</span><span>today</span></p>` : ""}`)
      + (r.recent.length ? sec("Recent blocks", dl(r.recent)) : "") + sec("Details", dl([["Applies to", r.who], ["Comes from", `your yes, ${dm(plus(day0(), -r.since))}`], ["Ends", r.on ? r.end : "ended by you"]])),
    acts: r => r.on ? btn("policy", "end", "End it") + (r.end.startsWith("in ") ? btn("policy", "keep", "Keep it", "primary") : "") : btn("policy", "back", "Bring it back", "primary")
  }
};
const listed = (L, S) => { const f = L.segs.find(s => s[0] === S.seg)[2], q = S.q.trim().toLowerCase(), l = L.rows().filter(r => f(r) && L.picks.every(([k, , g]) => !S[k] || g(r) === S[k]) && (!q || L.text(r).toLowerCase().includes(q))); if (L.order) l.sort(L.order(S.sort)); return l; };
const picksOf = (L, S) => L.picks.map(([k, n, g]) => pick(k, S[k] || "", n, [["", "Any"], ...uniq(L.rows().map(g)).map(v => [v, v])])).join("") + (L.sorts ? pick("sort", S.sort, "Sort", L.sorts) : "");
const paneOf = (L, r) => { const [h, s] = L.head(r); return `<header class="t-ph"><p>${L.chip(r)}<span class="t-mute">${L.group(r)}</span></p><h2 tabindex="-1">${esc(h)}</h2><p class="t-sub">${s}</p></header>${L.pane(r)}`; };
function listBody(L, S) {
  const l = listed(L, S), groups = uniq(l.map(L.group)), sel = l.find(r => r.id === S.sel);
  const none = `<p class="t-none">No ${L.noun} matches. <button type="button" class="link" data-t="clear" data-v="1">Clear the filters</button></p>`;
  if (isPhone()) return l.length ? groups.map(g => `<section class="t-card"><h2>${g} <span class="t-mute">${l.filter(r => L.group(r) === g).length}</span></h2>${l.filter(r => L.group(r) === g).map(r => `<button type="button" class="t-item" data-t="row" data-v="${r.id}"><b>${esc(r.name)}</b><span class="t-line">${L.chip(r)}<span>${esc(L.line(r))}</span></span></button>`).join("")}</section>`).join("") : none;
  return `<div class="t-big-card"><div class="t-scroll" tabindex="-1">${l.length ? `<table class="t-table"><thead><tr>${L.cols.map(([h, , c = ""]) => `<th scope="col" class="${c}">${h || `<span class="t-vh">${L.noun === "policy" ? "Number" : "Status"}</span>`}</th>`).join("")}</tr></thead>${groups.map(g => `<tbody><tr class="t-grp"><th scope="rowgroup" colspan="${L.cols.length}">${g} · ${l.filter(r => L.group(r) === g).length}</th></tr>${l.filter(r => L.group(r) === g).map(r => `<tr data-t="row" data-v="${r.id}" class="${r === sel ? "on" : ""}${["off", "pause"].includes(r.st) || r.on === false ? " dim" : ""}">${L.cols.map(([, f, c = ""]) => f ? `<td class="${c}">${f(r)}</td>` : `<th scope="row"><button type="button" data-t="row" data-v="${r.id}"${r === sel ? ` aria-current="true"` : ""}>${esc(r.name)}</button>${L.under ? `<span class="t-line">${L.under(r)}</span>` : ""}</th>`).join("")}</tr>`).join("")}</tbody>`).join("")}</table>` : none}</div>
    <aside class="t-pane" aria-label="details">${sel ? `<div class="t-pbody">${paneOf(L, sel)}</div><footer class="t-acts">${L.acts(sel)}</footer>` : `<p class="t-none">Pick a row to read more.</p>`}</aside></div>`;
}
const find = (S, ph) => `<label class="t-find"><span class="t-vh">${ph}</span><input type="search" class="search" data-t="find" data-v="q" placeholder="${ph}" autocomplete="off" value="${esc(S.q)}"></label>`;
const tiles = (l, k) => isPhone() ? `<div class="t-tiles n${Math.min(3, l.length)}">${l.slice(0, 3).join("")}</div>${l.length > 3 || l[2].includes(" wide") ? `<div class="t-more">${btn("more", k, `${P.more[k] ? "Hide" : "Show"} details ${ic(P.more[k] ? "up" : "down", "sm")}`, "link", `aria-expanded="${!!P.more[k]}"`)}</div>${P.more[k] ? `<div class="t-tiles n1">${l.slice(3).join("") || ""}</div>` : ""}` : ""}` : `<div class="t-tiles">${l.join("")}</div>`;
const fab = `<button type="button" class="filter-fab t-fab" data-t="filters" data-v="1" aria-label="filters and search">${ic("filter")}</button>`;
function listPage(k) {
  const L = LISTS[k], S = P[k], seg = segm("seg", S.seg, L.segs.map(([v, l, f]) => [v, l, L.rows().filter(f).length]), "show", "t-fill"), st = L.stats();
  const top = `<p class="t-stats">${st.map(([c, t]) => `<span>${c ? dot(c) : ""}${t}</span>`).join("")}</p>`;
  if (isPhone()) { const t = L.tiles(), more = P.more[k]; return `<div class="t-tiles n3">${t.filter(x => !x.includes("t-bars")).slice(0, 3).join("") + (k === "fleet" ? tile("Need you", W.agents.filter(a => a.needs).length, "cards wait") : "")}</div><div class="t-more">${btn("more", k, `${more ? "Hide" : "Show"} details ${ic(more ? "up" : "down", "sm")}`, "link", `aria-expanded="${!!more}"`)}</div>${more ? `<div class="t-tiles n1">${t.filter(x => x.includes("t-bars")).join("")}</div>${top}` : ""}${seg}<div id="tbody">${listBody(L, S)}</div>${fab}`; }
  return `${top}${tiles(L.tiles(), k)}<div class="t-bar">${seg}${picksOf(L, S)}${find(S, L.find)}</div><div id="tbody">${listBody(L, S)}</div>`;
}

/* ---------- Artefacts: four small pages the agents made ---------- */
const KWH = [62, 58, 55, 44, 38, 41, 52, 54, 43, 40, 47, 59];
const ART = {
  power: big => big ? `<h1 tabindex="-1">Power use this year</h1><p>593 kWh, 9% less than last year. The new drives sleep at night.</p><svg class="a-svg" viewBox="0 0 600 230" role="img" aria-label="kWh per month: ${KWH.join(", ")}">${KWH.map((v, i) => `<g><title>${v} kWh</title><rect class="f-ok" x="${i * 50 + 7}" y="${200 - v * 2.7}" width="36" height="${v * 2.7}" rx="2"/><text x="${i * 50 + 25}" y="${192 - v * 2.7}">${v}</text><text x="${i * 50 + 25}" y="220">${"JFMAMJJASOND"[i]}</text></g>`).join("")}</svg><p class="t-sub">kWh per month</p>`
    : `<svg viewBox="0 0 240 90" aria-hidden="true">${KWH.map((v, i) => `<rect fill="#1f7a4d" x="${i * 18 + 13}" y="${80 - v}" width="13" height="${v}"/>`).join("")}</svg>`,
  trip: big => { const m = `<path d="M0 60 Q60 20 120 50 T240 30 V90 H0Z" fill="#d6e6c9"/><path d="M0 74 Q70 56 130 72 T240 62 V90 H0Z" fill="#b9d3e8"/><path d="M24 62 L78 38 L132 54 L206 28" fill="none" stroke="#5b3a8c" stroke-width="2.5" stroke-dasharray="5 4"/>${[[24, 62], [78, 38], [132, 54], [206, 28]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="6" fill="#5b3a8c"/><text x="${x}" y="${y + 2.6}" fill="#fff" font-size="7.5" text-anchor="middle">${i + 1}</text>`).join("")}`;
    return big ? `<h1 tabindex="-1">Trip map</h1><p>Four stops in five days, 410 km by train. No day has more than three hours of travel.</p><svg class="a-svg a-map" viewBox="0 0 240 90" role="img" aria-label="a route with four stops">${m}</svg><ol class="a-list"><li><b>Harbour town</b> two nights, the boat museum</li><li><b>Old mill</b> lunch and a walk</li><li><b>Lake</b> one night, swim before breakfast</li><li><b>Hill station</b> two nights, the long trail</li></ol>` : `<svg viewBox="0 0 240 90" aria-hidden="true">${m}</svg>`; },
  kitchen: big => { const plan = (x, s) => `<g transform="translate(${x} 10)"><rect width="62" height="66" fill="#fffdf8" stroke="#7a5a2b" stroke-width="2"/>${s.map(([a, b, c, d, f = "#d9b98a"]) => `<rect x="${a}" y="${b}" width="${c}" height="${d}" fill="${f}"/>`).join("")}</g>`, all = plan(12, [[2, 2, 58, 12], [2, 14, 12, 40]]) + plan(89, [[2, 2, 58, 12], [18, 32, 28, 14, "#b98f55"]]) + plan(166, [[2, 2, 12, 62], [48, 2, 12, 62]]);
    return big ? `<h1 tabindex="-1">Kitchen plan, three layouts</h1><p>Same room, same budget. The second one is my pick: two people can cook without meeting.</p><svg class="a-svg a-map" viewBox="0 0 240 86" role="img" aria-label="three floor plans: corner, island, two rows">${all}</svg><ol class="a-list"><li><b>Corner</b> most floor left, one short worktop</li><li><b>Island</b> longest worktop, seats three</li><li><b>Two rows</b> cheapest, a narrow walk</li></ol>` : `<svg viewBox="0 0 240 90" aria-hidden="true">${all}</svg>`; },
  backup: big => big ? `<h1 tabindex="-1">Backup report</h1><p>All 6 databases and 4 file sets have a copy from last night. One restore was tested and opened.</p><table class="a-table"><thead><tr><th scope="col">What</th><th scope="col">Copies</th><th scope="col">Newest</th><th scope="col">Restore tested</th></tr></thead><tbody>${[["Databases", 14, "02:04", "Saturday"], ["Photos", 44, "03:19", "2 weeks ago"], ["Documents", 44, "03:21", "last week"], ["Settings", 44, "03:22", "last month"]].map(r => `<tr><th scope="row">${r[0]}</th>${r.slice(1).map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table><p class="t-sub">Disk: 91% full. A card about the 14 oldest copies waits in the inbox.</p>`
    : `<svg viewBox="0 0 240 90" aria-hidden="true">${range(4, i => `<rect x="20" y="${14 + i * 17}" width="${[90, 70, 82, 60][i]}" height="7" fill="#2558c9"/><rect x="150" y="${14 + i * 17}" width="34" height="7" fill="#8fa9dc"/><path d="M204 ${17 + i * 17} l4 4 l8 -8" fill="none" stroke="#1f7a4d" stroke-width="2.5"/>`).join("")}</svg>`
};
const artList = () => { const S = P.art, q = S.q.trim().toLowerCase(); return W.arts.filter(a => (S.seg === "all" || (S.seg === "pub") === a.pub) && (!S.who || a.who === S.who) && (!q || (a.name + a.who).toLowerCase().includes(q))).sort((a, b) => S.sort === "views" ? b.views - a.views : a.age - b.age); };
const artChips = a => `${chip("info", `v${a.v}`)}${a.pub ? chip("ok", "Published") : chip("warn", "Draft")}`;
const artSub = a => `${a.pub ? "Anyone with the link" : "Only you"} · ${dm(plus(day0(), -a.age))} · ${a.views} views · ${a.who}`;
const artView = a => `<div class="t-paper">${ART[a.id](true)}</div>${a.versions ? sec("Versions", `<ol class="t-log">${range(a.v, i => `<li><time>v${a.v - i}</time><span>${i === a.v - 1 ? "first draft" : i ? "changed the wording" : "after your comment"}</span></li>`).join("")}</ol>`) : ""}`;
const artActs = a => btn("art", "pub", a.pub ? "Withdraw" : "Publish", a.pub ? "" : "primary") + btn("art", "versions", a.versions ? "Hide versions" : "Versions");
const artPicks = () => pick("who", P.art.who, "Agent", [["", "Any"], ...uniq(W.arts.map(a => a.who)).map(v => [v, v])]) + pick("sort", P.art.sort, "Sort", [["new", "Newest"], ["views", "Most views"]]);
function artBody() {
  const l = artList(), a = l.find(x => x.id === P.art.sel) || (isPhone() ? null : l[0]), cards = l.map(x => `<button type="button" class="t-art${x === a && !isPhone() ? " on" : ""}" data-t="arow" data-v="${x.id}"${x === a && !isPhone() ? ` aria-current="true"` : ""}><span class="a-thumb a-${x.tint}">${ART[x.id](false)}</span><span class="a-cap"><b>${x.name}</b> ${artChips(x)}<span class="t-sub">${artSub(x)}</span></span></button>`).join("");
  if (!l.length) return `<p class="t-none">No artefact matches. <button type="button" class="link" data-t="clear" data-v="1">Clear the filters</button></p>`;
  return isPhone() ? cards : `<div class="t-big-card arts"><div class="t-scroll" tabindex="-1">${cards}</div><section class="t-pane" aria-label="the page"><header class="t-ph row"><h2>${a.name}</h2>${artChips(a)}<span class="sp"></span>${artActs(a)}</header><div class="t-pbody">${artView(a)}</div></section></div>`;
}
function artefacts() {
  const n = W.arts, pub = n.filter(a => a.pub).length, t = [tile("Artefacts", n.length, `${pub} published · ${n.length - pub} drafts`), tile("Storage", "46 KB", "of 5 GB"), tile("Views", sum(n.map(a => a.views)), "last 14 days"), tile("Views per day · 14 days", "", "", bars([2, 1, 4, 3, 0, 2, 5, 6, 3, 2, 7, 4, 5, 6].map(v => [v]), "views per day", ["accent"], c => `${c[0]} views`))];
  const seg = segm("seg", P.art.seg, [["all", "All", n.length], ["draft", "Drafts", n.length - pub], ["pub", "Published", pub]], "show", "t-fill");
  return `${tiles(t, "art")}${isPhone() ? seg : `<div class="t-bar">${seg}${artPicks()}${find(P.art, "Search title, agent")}</div>`}<div id="tbody">${artBody()}</div>${isPhone() ? fab : ""}`;
}

/* ---------- Calendar ---------- */
const CALS = [["control", "Control", "accent"], ["home", "Home", "ok"], ["ends", "Endings", "hot"]];
const events = () => { const t = day0(), thu = plus(t, (4 - t.getDay() + 7) % 7), on = (d, time, cal, title, sub = "") => ({ at: d, time, cal, title, sub });
  return [on(plus(t, -6), "", "control", "Release 2.3", "went out"), on(plus(t, -2), "09:00", "control", "Restore test", "passed"), on(t, "", "control", "Calendar filter", "build"), on(t, "18:30", "home", "Bins out"), on(plus(t, 1), "", "control", "Release 2.4", "after the tests"), on(plus(t, 1), "14:00", "home", "Parcel arrives"), on(plus(t, 3), "22:00", "control", "Server upgrade", "about 20 minutes offline"),
    on(plus(t, 3), "", "ends", "P-3 ends", "Restart a failed app once"), on(thu, "10:00", "home", "Plumber", "the draft waits in the inbox"), on(plus(t, 9), "", "ends", "Certificate ends", "Security renews it"), ...range(6, i => on(plus(t, 5 + 7 * i), "08:00", "control", "Weekly review", "Security")), on(plus(t, 12), "19:00", "home", "Dinner with friends"), on(plus(t, 24), "", "home", "Train to the harbour", "see the trip map"), on(plus(t, 45), "", "ends", "Internet contract ends", "Mail asks for two offers")]
    .filter(e => !P.cal.off[e.cal]).sort((a, b) => a.at - b.at || a.time.localeCompare(b.time)); };
const same = (a, b) => a.toDateString() === b.toDateString();
const monday = d => plus(d, -((d.getDay() + 6) % 7));
const calColor = c => CALS.find(x => x[0] === c)[2];
const evt = (e, full) => `<div class="t-ev c-${calColor(e.cal)}">${full ? `<b>${e.title}</b>${e.sub ? `<span>${e.sub}</span>` : ""}` : `${e.time ? `<time>${e.time}</time> ` : ""}${e.title}`}</div>`;
function grid(first, ev, cell) { const s = monday(first), last = new Date(first.getFullYear(), first.getMonth() + 1, 0), n = Math.ceil((Math.round((last - s) / DAY) + 1) / 7) * 7; return range(n, i => cell(plus(s, i), ev.filter(e => same(e.at, plus(s, i))), plus(s, i).getMonth() !== first.getMonth())).join(""); }
const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const dayBtn = (d, l, out, full) => btn("day", +d, `<span class="d">${d.getDate()}</span>${full ? "" : `<span class="pts">${l.slice(0, 3).map(e => dot(calColor(e.cal))).join("")}</span>`}`, `t-day${out ? " out" : ""}${same(d, day0()) ? " today" : ""}`, `aria-label="${fmt(d, { weekday: "long", day: "numeric", month: "long" })}, ${l.length} ${l.length === 1 ? "event" : "events"}"${same(d, P.cal.at) ? ` aria-current="date"` : ""}`);
const smallMonth = (first, ev) => `<div class="t-mini"><div class="wd" aria-hidden="true">${WD.map(w => `<span>${w[0]}</span>`).join("")}</div><div class="ds">${grid(first, ev, (d, l, out) => dayBtn(d, l, out))}</div></div>`;
const agenda = (ev, from, to) => { const l = ev.filter(e => e.at >= from && e.at < to), days = uniq(l.map(e => +e.at)); return days.length ? days.map(t => `<section class="t-ag"><h3>${fmt(new Date(t), { weekday: "short", day: "numeric", month: "short" })}${same(new Date(t), day0()) ? " · today" : ""}</h3>${l.filter(e => +e.at === t).map(e => `<div class="t-agr"><time>${e.time || "all day"}</time>${evt(e, true)}</div>`).join("")}</section>`).join("") : `<p class="t-none">Nothing planned.</p>`; };
const calBoxes = () => CALS.map(([k, n, c]) => `<label class="t-cal"><input type="checkbox" data-t="cal" data-v="${k}"${P.cal.off[k] ? "" : " checked"}> ${dot(c)} ${n}</label>`).join("");
function calendar() {
  const S = P.cal, a = S.at, ev = events(), first = new Date(a.getFullYear(), a.getMonth(), 1), ph = isPhone(), wk = monday(a);
  const title = S.view === "year" ? a.getFullYear() : S.view === "day" ? fmt(a, ph ? { day: "numeric", month: "short" } : { weekday: "long", day: "numeric", month: "long" }) : S.view === "week" ? `${dm(wk)} – ${dm(plus(wk, 6))}` : fmt(a, { month: ph ? "short" : "long", year: "numeric" });
  const seg = segm("cview", S.view, [["year", "Year"], ["month", "Month"], ["week", "Week"], ["day", "Day"]], "view", "t-fill");
  const nav = btn("cmove", -1, "‹", "t-sq", `aria-label="previous ${S.view}"`), nxt = btn("cmove", 1, "›", "t-sq", `aria-label="next ${S.view}"`), today = btn("ctoday", 1, "Today");
  const year = `<div class="t-year">${range(12, m => { const f = new Date(a.getFullYear(), m, 1); return `<section><h3>${fmt(f, { month: "long" })}</h3>${smallMonth(f, ev)}</section>`; }).join("")}</div>`;
  const next = agenda(ev, day0(), plus(day0(), 90));
  if (ph) return `${seg}<div class="t-calh">${nav}<h2>${title}</h2>${nxt}<span class="sp"></span>${btn("calsheet", 1, "Calendars")}${today}</div>${S.view === "year" ? year : S.view === "day" ? agenda(ev, a, plus(a, 1)) : `${S.view === "month" ? smallMonth(first, ev) : `<div class="t-strip">${range(7, i => { const d = plus(wk, i), l = ev.filter(e => same(e.at, d)); return btn("pickday", +d, `<span>${WD[i]}</span><span class="d">${d.getDate()}</span><span class="pts">${l.slice(0, 3).map(e => dot(calColor(e.cal))).join("")}</span>`, `t-day${same(d, day0()) ? " today" : ""}`, same(d, a) ? `aria-current="date"` : ""); }).join("")}</div>`}<h2 class="t-h">${S.view === "week" ? "This week" : "Coming up"}</h2>${S.view === "week" ? agenda(ev, wk, plus(wk, 7)) : next}`}`;
  const main = S.view === "year" ? year : S.view === "month" ? `<div class="t-month"><div class="wd" aria-hidden="true">${WD.map(w => `<span>${w}</span>`).join("")}</div><div class="ds">${grid(first, ev, (d, l, out) => `<div class="cell${out ? " out" : ""}${same(d, day0()) ? " now" : ""}">${dayBtn(d, l, out, true)}${l.slice(0, 2).map(e => evt(e)).join("")}${l.length > 2 ? `<span class="t-mute">${l.length - 2} more</span>` : ""}</div>`)}</div></div>`
    : S.view === "week" ? `<div class="t-week">${range(7, i => { const d = plus(wk, i), l = ev.filter(e => same(e.at, d)); return `<section class="${same(d, day0()) ? "now" : ""}"><h3>${WD[i]} ${dayBtn(d, l, false, true)}</h3>${l.map(e => `<div class="t-wk"><time>${e.time || "all day"}</time>${evt(e, true)}</div>`).join("")}</section>`; }).join("")}</div>`
    : `<div class="t-dayv">${[["all day", e => !e.time], ...range(16, h => [`${String(h + 7).padStart(2, "0")}:00`, e => e.time && +e.time.slice(0, 2) === h + 7])].map(([h, f]) => `<div><time>${h}</time><div>${ev.filter(e => same(e.at, a) && f(e)).map(e => evt(e, true)).join("")}</div></div>`).join("")}</div>`;
  return `<div class="t-big-card cal"><aside class="t-side" aria-label="calendars"><h2>Calendars</h2>${calBoxes()}<span class="sp"></span><h2>${fmt(first, { month: "long", year: "numeric" })}</h2>${smallMonth(first, ev)}</aside>
    <section class="t-cmain" aria-label="${title}"><header class="t-calh"><h2>${title}</h2><span class="sp"></span>${seg}${nav}${nxt}${today}</header><div class="t-cbody">${main}</div></section><aside class="t-next" aria-label="coming up"><h2>Coming up <span class="t-mute">next 90 days</span></h2>${next}</aside></div>`;
}

/* ---------- Stats ---------- */
function stats() {
  const ph = isPhone(), w = wide(), h = new Date().getHours(), hrs = Math.max(2, h + 1), up = (seed, most, from) => { let v = 0; return range(hrs, x => { if (x >= from) v += Math.round(noise(seed + x) * most); return v; }); };
  const dec = up(11, 3.2, 7), filed = up(23, 4, 5), done = up(37, 3, 6), top = Math.max(8, Math.ceil(Math.max(...dec, ...filed, ...done) / 4) * 4), n = P.stats.span === "days", weeks = ph ? 22 : w < 900 ? 52 : 100;
  const per = i => { const d = plus(day0(), -i), we = [0, 6].includes(d.getDay()); return i > 640 ? 0 : Math.round(noise(i + 7) * (we ? 7 : 16)); }, wd = (day0().getDay() + 6) % 7, c = ph ? 13 : 10.6, lev = v => v ? Math.min(4, 1 + Math.floor(v / 4)) : 0, week = range(7, i => per(6 - i));
  const heat = `<svg class="t-heat" viewBox="0 0 ${weeks * c} ${7 * c + 16}" role="img" aria-label="decisions per day, last ${weeks} weeks">${range(weeks, x => { const f = plus(day0(), -((weeks - 1 - x) * 7 + wd)); return (f.getDate() <= 7 && x < weeks - 2 ? `<text x="${x * c}" y="10">${fmt(f, { month: "short" })}</text>` : "") + range(7, y => { const i = (weeks - 1 - x) * 7 + wd - y; return i < 0 ? "" : `<rect class="h${lev(per(i))}" x="${x * c}" y="${16 + y * c}" width="${c - 2}" height="${c - 2}" rx="1.5"><title>${dm(plus(day0(), -i))}: ${per(i)}</title></rect>`; }).join(""); }).join("")}</svg><p class="t-key">Less ${[0, 1, 2, 3, 4].map(l => `<i class="h${l}" aria-hidden="true"></i>`).join("")} More</p>`;
  const seven = `<svg class="t-lines" viewBox="0 0 ${w} 150" role="img" aria-label="decisions, last 7 days: ${week.join(", ")}">${week.map((v, i) => { const s = w / 7, t = v / 16 * 100; return `<rect class="f-accent" x="${i * s + s * .2}" y="${122 - t}" width="${s * .6}" height="${t}" rx="2"/><text x="${i * s + s / 2}" y="${116 - t}" text-anchor="middle">${v}</text><text x="${i * s + s / 2}" y="142" text-anchor="middle">${fmt(plus(day0(), i - 6), { weekday: "short" })}</text>`; }).join("")}</svg>`;
  const who = [["Storage", 31], ["Mail", 27], ["Website", 22], ["Photos", 14], ["Builder", 12], ["Security", 6]];
  return `<div class="t-col"><h2 class="t-h">Today</h2><section class="t-tile">${lines(w - 32, ph ? 190 : 220, [["warn", "filed", filed], ["accent", "decided", dec], ["ok", "closed", done]], range(24, x => x % 6 ? "" : String(x).padStart(2, "0")), top, "today, by hour")}${key([["accent", `decided ${dec[hrs - 1]}`], ["warn", `filed ${filed[hrs - 1]}`], ["ok", `closed ${done[hrs - 1]}`]])}</section>
    <h2 class="t-h">Inbox</h2><div class="t-tiles${ph ? " n2" : ""}">${tile("Open", `<span class="js-open">${count("open")}</span>`, "wait for you")}${tile("Answered", sum(week), "last 7 days")}${tile("Median answer", "9 min", "from asked to answered")}${tile("As recommended", "86%", "of your answers")}</div>
    <div class="t-hrow"><h2 class="t-h">Decisions per day</h2>${segm("span", P.stats.span, [["days", "7 days"], ["weeks", `${weeks} weeks`]], "span")}</div><section class="t-tile">${n ? seven : heat}</section>
    <div class="t-two"><section><h2 class="t-h">Cards by agent, 30 days</h2><div class="t-tile">${who.map(([a, v]) => `<div class="t-hbar"><span>${a}</span><svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><rect class="f-accent" width="${v / 31 * 100}" height="8"/></svg><b>${v}</b></div>`).join("")}</div></section><section><h2 class="t-h">What you answered, 30 days</h2><div class="t-tile">${[["Yes", 71], ["Another option", 19], ["Changed first", 14], ["No", 8]].map(([a, v]) => `<div class="t-hbar"><span>${a}</span><svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><rect class="f-ok" width="${v / 71 * 100}" height="8"/></svg><b>${v}</b></div>`).join("")}</div></section></div></div>`;
}

/* ---------- Projects ---------- */
const PROJ = {
  control: { name: "Control", rel: ["2.3", 14], ms: [["Calendar", 1, 4], ["Search", 5, 8], ["First version", 9, 9]], now: ["#9003", "Calendar filter", "Builder"], next: [["#9002", "Search by voice"], ["#9006", "Larger text on phones"]], pace: [1, 0, 2, 1, 1, 0, 3, 1, 2, 1, 2, 1], scope: 21 },
  home: { name: "Home", rel: ["", 0], ms: [["Quiet heating", 2, 5], ["Garden sensors", 4, 5]], now: ["#9011", "Garden sensors post", "Website"], next: [["#9014", "Rain warning"], ["#9015", "Heating off when away"]], pace: [0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 1], scope: 10 },
  other: { name: "Other", rel: ["", 0], ms: [["Trip", 3, 4]], now: ["#9021", "Train times", "Assistant"], next: [["#9022", "Packing list"]], pace: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1], scope: 4 },
  keep: { name: "Housekeeping", rel: ["", 0], ms: [["Backups", 6, 7], ["Fewer alerts", 3, 6]], now: ["#9031", "Old backup copies", "Storage"], next: [["#9033", "Certificate renewal"], ["#9034", "Photo app update"]], pace: [1, 1, 0, 1, 0, 1, 1, 0, 1, 2, 0, 1], scope: 13 }
};
function projects() {
  const p = PROJ[P.proj.on], done = sum(p.ms.map(m => m[1])), all = sum(p.ms.map(m => m[2])), ph = isPhone(), w = ph ? wide() - 32 : Math.max(300, (wide() - 12) / 2 - 32), base = done - sum(p.pace); let c = base;
  const run = p.pace.map(v => c += v), step = all > 12 ? Math.ceil(all / 4) * 4 : Math.max(4, Math.ceil(all / 4) * 4), by = P.proj.by, cols = by === "month" ? [0, 1, 2].map(m => sum(p.pace.slice(m * 4, m * 4 + 4))) : p.pace, wks = i => fmt(plus(day0(), -7 * (11 - i)), { day: "numeric", month: "short" }), most = Math.max(...cols, 1), bw = w / cols.length;
  return `<div class="t-col">${segm("proj", P.proj.on, Object.entries(PROJ).map(([k, v]) => [k, v.name]), "project", ph ? "t-fill" : "")}
    <div class="t-tiles${ph ? " n2" : ""}">${tile("Complete", `${Math.round(done / all * 100)}%`, `${done} of ${all} tasks`)}${tile("Open", all - done, "1 in progress")}${tile("Done", sum(p.pace.slice(-4)), "last 4 weeks")}${p.rel[0] ? tile("Latest release", p.rel[0], `${dm(plus(day0(), -6))} · 2.4 comes tomorrow`) : tile("Next", p.next[0][0], p.next[0][1])}</div>
    <div class="t-two"><section><h2 class="t-h">Milestones</h2><div class="t-tile">${p.ms.map(([n, a, b]) => `<div class="t-ms"><p><b>${n}</b><span class="t-mute">${a} of ${b} · ${Math.round(a / b * 100)}%</span></p><svg viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><rect class="f-track" width="100" height="6"/><rect class="f-${a === b ? "ok" : "accent"}" width="${a / b * 100}" height="6"/></svg></div>`).join("")}</div></section>
    <section><h2 class="t-h">Planned and done, 12 weeks</h2><div class="t-tile">${lines(w, 170, [["off", "planned", range(12, () => all), true], ["accent", "done", run]], range(12, i => [0, 4, 8, 11].includes(i) ? wks(i) : ""), step, "tasks planned and done")}${key([["off", `planned ${all}`], ["accent", `done ${done}`]])}</div></section>
    <section><h2 class="t-h">In progress</h2><div class="t-tile"><p><span class="t-mute">${p.now[0]}</span> <b>${p.now[1]}</b></p><p class="t-sub">${p.now[2]} has it</p><h3 class="t-cap">Next</h3><ol class="t-nx">${p.next.map(([a, b]) => `<li><span class="t-mute">${a}</span> ${b}</li>`).join("")}</ol></div></section>
    <section><div class="t-hrow"><h2 class="t-h">Done</h2>${segm("pby", by, [["week", "Per week"], ["month", "Per 4 weeks"]], "group by")}</div><div class="t-tile"><svg class="t-lines" viewBox="0 0 ${w} 150" role="img" aria-label="done: ${cols.join(", ")}">${cols.map((v, i) => { const t = v / most * 100; return `<rect class="f-accent" x="${i * bw + bw * .2}" y="${122 - t}" width="${bw * .6}" height="${t}" rx="2"/><text x="${i * bw + bw / 2}" y="${116 - t}" text-anchor="middle">${v}</text>`; }).join("")}<text x="0" y="144">${wks(0)}</text><text x="${w}" y="144" text-anchor="end">this week</text></svg></div></section></div></div>`;
}

/* ---------- Home ---------- */
const TO = [[/photo|album|picture/i, "Photos"], [/mail|letter|reply|write to/i, "Mail"], [/backup|disk|storage|file/i, "Storage"], [/post|site|page|web/i, "Website"], [/safe|risk|password|certificate/i, "Security"], [/build|feature|fix|bug/i, "Builder"]];
const asked = () => P.asks.slice(-3).reverse().map(a => `<li class="t-tile"><p><b>${esc(a.t)}</b></p><ol class="t-trail">${["Sent", "Triage read it", `${a.to} has it`].map((x, i) => `<li class="${i <= a.at ? "on" : ""}">${x}</li>`).join("")}</ol></li>`).join("");
function home() { const h = new Date().getHours(), n = count("open");
  return `<div class="t-home"><h1 tabindex="-1">Good ${h < 12 ? "morning" : h < 18 ? "afternoon" : "evening"}, owner</h1><p class="t-sub"><a href="#inbox" data-t="go" data-v="inbox">${n ? `${n} ${n === 1 ? "item waits" : "items wait"} for you` : "Nothing waits for you"}</a></p><form data-f="ask" class="t-ask"><label class="t-vh" for="ask">Ask or describe a task</label><input id="ask" type="text" autocomplete="off" placeholder="How can I help you today?"><button class="primary" aria-label="send">${ic("arrow-up")}</button></form><p class="t-try">${["Find the photos from the lake", "Is the backup fine?"].map(x => btn("try", x, x, "quiet")).join("")}</p><ol class="t-asked" aria-live="polite">${asked()}</ol></div>`; }
function ask(t) { t = t.trim().slice(0, 140); if (!t) return; const m = TO.find(([r]) => r.test(t)), a = { t, to: m ? m[1] : "Assistant", at: 0 }; P.asks.push(a); if (P.page !== "home") note(`Sent. ${a.to} gets it once Triage has read it.`); later(1200, () => { a.at = 1; later(1400, () => { a.at = 2; if (P.page !== "home") note(`${a.to} has your task`); }); }); }

/* ---------- drawing ---------- */
const VIEW = { home, fleet: () => listPage("fleet"), jobs: () => listPage("jobs"), policies: () => listPage("policies"), artefacts, stats, projects, calendar };
const askBar = `<form data-f="ask" class="t-askbar"><label class="t-vh" for="askb">Ask or describe a task</label><input id="askb" type="text" autocomplete="off" placeholder="Ask or describe a task"><button class="primary" aria-label="send">${ic("arrow-up")}</button></form>`;
const state = () => P[P.page === "artefacts" ? "art" : P.page];
const keyOf = e => e && (e.id || (e.dataset && e.dataset.t ? `${e.dataset.t}:${e.dataset.v}` : ""));
let P0 = "inbox", mode = null;
const focusOn = (root, k) => { const e = k && $$("[data-t], input, [id]", root).find(x => keyOf(x) === k && x.tagName !== "TR" && !x.disabled); if (e) e.focus({ preventScroll: true }); return !!e; };
function redo(el, html) {
  const a = document.activeElement, inside = el.contains(a), k = inside && keyOf(a), typed = inside && a.matches("input[type=text], input[type=search]") ? [a.value, a.selectionStart] : null;
  const tops = [".t-scroll", ".t-pbody", ".t-cbody", ".t-next"].map(s => { const e = $(s, el); return [s, e ? e.scrollTop : 0]; });
  el.innerHTML = html; tops.forEach(([s, t]) => { const e = $(s, el); if (e && t) e.scrollTop = t; });
  if (inside && focusOn(el, k) && typed) { document.activeElement.value = typed[0]; document.activeElement.setSelectionRange(typed[1], typed[1]); }
}
function draw(part) {
  if (P0 === "inbox") return;
  P.page = P0; const L = LISTS[P0];
  if (part && $("#tbody")) redo($("#tbody"), L ? listBody(L, P[P0]) : artBody());
  else redo(page, (P0 === "home" ? "" : `<h1 class="t-vh" tabindex="-1">${NAMES[P0]}</h1>`) + VIEW[P0]() + (isPhone() && P0 !== "home" ? askBar : ""));
  if (sheet.open) fillSheet();
  $(".st-hints").innerHTML = (state() && "q" in state() ? `<span><kbd class="hk">/</kbd>search</span><span><kbd class="hk">J</kbd><kbd class="hk">K</kbd>next row</span>` : P0 === "calendar" ? `<span><kbd class="hk">T</kbd>today</span><span><kbd class="hk">J</kbd><kbd class="hk">K</kbd>next ${P.cal.view}</span>` : "");
}
function fillSheet() {
  const L = LISTS[P0], S = state(); let t, b, f = `<button type="button" class="${mode === "row" ? "" : "primary"}" data-shut>${mode === "row" ? "Close" : "Done"}</button>`;
  if (mode === "filter") { t = "Search and filters"; b = `<div class="t-fs">${find(S, L ? L.find : "Search title, agent")}${L ? picksOf(L, S) : artPicks()}</div>`; f = btn("clear", 1, "Clear all") + f; }
  else if (mode === "cals") { t = "Calendars"; b = calBoxes(); }
  else if (L) { const r = L.rows().find(x => x.id === S.sel); t = r.name; b = paneOf(L, r); f = L.acts(r) + f; }
  else { const a = W.arts.find(x => x.id === S.sel); t = a.name; b = `<p class="t-line">${artChips(a)}</p>${artView(a)}`; f = artActs(a) + f; }
  sheet.setAttribute("aria-label", t); redo(sheet, `<div class="tk-grip" aria-hidden="true"></div><div class="t-pbody sheet-body m-${mode}">${mode === "row" ? "" : `<h2 class="t-h">${t}</h2>`}${b}</div><footer class="sheet-foot">${f}</footer>`);
}
const openSheet = m => { mode = m; if (sheet.open) return fillSheet(); fillSheet(); sheet.showModal(); const h = $("h1, h2", sheet); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } };
sheet.addEventListener("close", () => { const k = mode === "row" ? `${P0 === "artefacts" ? "arow" : "row"}:${state().sel}` : mode === "filter" ? "filters:1" : "calsheet:1"; sheet.innerHTML = ""; focusOn(page, k); });
function go(p, silent) {
  const d = $("#drawer"); if (d.matches(":popover-open")) d.hidePopover(); if (sheet.open) sheet.close();
  if (!(p in NAMES)) p = "inbox"; if (p === P0 && !silent) return;
  P0 = p; body.dataset.page = p; $("#inbox").hidden = p !== "inbox"; page.hidden = p === "inbox"; page.className = "t-page p-" + p;
  $$("#drawer nav a").forEach(a => { if (a.dataset.page === p) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); }); $(".page-name").textContent = NAMES[p];
  document.documentElement.classList.toggle("on-page", p !== "inbox");
  if (p === "inbox") { page.innerHTML = ""; redraw(); } else draw();
  if (!silent) { try { history.replaceState(null, "", "#" + p); } catch (_) { /* no address bar here */ } window.scrollTo(0, 0); const h = $("h1", p === "inbox" ? $("#inbox") : page); if (h) h.focus({ preventScroll: true }); }
}
const move = n => { const S = P.cal, a = S.at; S.at = S.view === "year" ? new Date(a.getFullYear() + n, a.getMonth(), 1) : S.view === "month" ? new Date(a.getFullYear(), a.getMonth() + n, 1) : plus(a, n * (S.view === "week" ? 7 : 1)); };
const rowOf = () => LISTS[P0].rows().find(r => r.id === state().sel);
const DO = {
  go: v => go(v), more: v => { P.more[v] = !P.more[v]; }, seg: v => { state().seg = v; }, filters: () => openSheet("filter"), calsheet: () => openSheet("cals"),
  clear: () => { const S = state(); S.q = ""; ["host", "role", "model", "st", "kind", "who"].forEach(k => { if (k in S) S[k] = ""; }); if (P0 !== "artefacts") S.seg = P0 === "policies" ? "on" : "all"; else S.seg = "all"; if (mode === "filter" && sheet.open) sheet.close(); },
  row: v => { state().sel = v; if (P0 === "fleet") P.fleet.tab = "details"; if (isPhone()) { openSheet("row"); return true; } }, arow: v => { P.art.sel = v; if (isPhone()) { openSheet("row"); return true; } },
  ftab: v => { P.fleet.tab = v; if (v === "chat") setTimeout(() => { const i = $("#say"); if (i && !isPhone()) i.focus(); }, 0); },
  agent: v => { const r = rowOf(); if (v === "pause") { r.st = "pause"; note(`${r.name} is paused. Its task waits.`); } else { const was = r.ctx; r.st = "start"; if (v === "restart") note(`${r.name} restarts and reads its notes`); later(1800, () => { r.st = "run"; r.ctx = v === "restart" || !was ? 6 : was; r.seen = "now"; r.up = "1 min"; r.turns.unshift([hm(new Date()), v === "restart" ? "restarted, read its notes" : "back at work"]); }); } },
  job: v => { const r = rowOf(); if (v === "logs") r.logs = !r.logs; else if (v === "pause") { r.st = r.st === "pause" ? "ok" : "pause"; note(r.st === "pause" ? `${r.name} is paused` : `${r.name} runs again as planned`); } else { const bad = r.st === "bad"; r.st = "run"; note(`${r.name} started`); later(2600, () => { r.st = bad ? "bad" : "ok"; if (bad) note(`${r.name} failed again: one certificate ends in 9 days`); else { r.fresh = r.last = hm(new Date()); note(`${r.name} finished`); } r.runs = r.runs.slice(1).concat([[8, bad]]); }); } },
  policy: v => { const r = rowOf(); if (v === "keep") { r.end = "when you end it"; note(`${r.id} stays until you end it`); } else { r.on = v === "back"; if (r.on && r.end === "ended") r.end = "when you end it"; note(r.on ? `${r.id} is in force again` : `${r.id} ended. Agents ask again from now on.`); if (P.policies.seg !== "all") P.policies.seg = "all"; } },
  art: v => { const a = W.arts.find(x => x.id === P.art.sel) || artList()[0]; if (v === "versions") a.versions = !a.versions; else { a.pub = !a.pub; if (P.art.seg !== "all") P.art.seg = "all"; note(a.pub ? `${a.name} is published (in this demo only)` : `${a.name} is a draft again`); } },
  cview: v => { P.cal.view = v; }, cmove: v => move(+v), ctoday: () => { P.cal.at = day0(); }, day: v => { P.cal.at = new Date(+v); P.cal.view = "day"; }, pickday: v => { P.cal.at = new Date(+v); P.cal.view = "day"; },
  span: v => { P.stats.span = v; }, proj: v => { P.proj.on = v; }, pby: v => { P.proj.by = v; }, try: v => ask(v)
};
document.addEventListener("click", e => { const b = e.target.closest("[data-t]"); if (!b || b.disabled || b.matches("select, input")) return; e.preventDefault(); if (DO[b.dataset.t](b.dataset.v) !== true) draw(); });
document.addEventListener("change", e => { const t = e.target, d = t.dataset; if (d.t === "pick") { state()[d.v] = t.value; draw(); } if (d.t === "cal") { P.cal.off[d.v] = !t.checked; draw(); } });
document.addEventListener("input", e => { if (e.target.dataset.t === "find") { state().q = e.target.value; draw(true); } });
document.addEventListener("submit", e => { const f = e.target.dataset.f, i = f && $("input", e.target); if (!f) return; const v = i.value.trim(); if (!v) { i.focus(); return; } i.value = "";
  if (f === "ask") ask(v); else { const r = rowOf(); r.chat.push(["me", v.slice(0, 300)]); later(1500, () => { r.chat.push(["it", r.st === "off" || r.st === "pause" ? "I am stopped. I read this when you start me." : r.wait ? "Noted. I keep it with my task and still wait for your answer in the inbox." : "Got it. I start with a look and file a card before I change anything."]); }); }
  draw(); });
document.addEventListener("keydown", e => {
  if (P0 === "inbox" || e.metaKey || e.ctrlKey || e.altKey || e.target.closest("input, textarea, select") || $("dialog[open]") || $("[popover]:popover-open:not(.toast)")) return;
  const k = e.key.toLowerCase(), d = k === "j" ? 1 : k === "k" ? -1 : 0, S = state();
  if (k === "/" && !isPhone() && $(".t-find input", page)) $(".t-find input", page).focus();
  else if (P0 === "calendar" && (d || k === "t")) { if (d) move(d); else P.cal.at = day0(); draw(); }
  else if (d && !isPhone() && S && "sel" in S) { const l = LISTS[P0] ? $$(".t-table tbody th button").map(b => b.dataset.v) : artList().map(a => a.id), x = l.indexOf(S.sel); if (!l.length) return; S.sel = l[Math.max(0, Math.min(l.length - 1, x + d))]; draw(true); focusOn(page, `${LISTS[P0] ? "row" : "arow"}:${S.sel}`); document.activeElement.scrollIntoView({ block: "nearest" }); }
  else return;
  e.preventDefault();
});
narrow.addEventListener("change", () => { if (sheet.open) sheet.close(); draw(); });
let wait; addEventListener("resize", () => { if (!["stats", "projects"].includes(P0)) return; clearTimeout(wait); wait = setTimeout(draw, 150); });

window.tabs = { go, reset: () => { start(); if (sheet.open) sheet.close(); draw(); } };
start();
const at = location.hash.slice(1); if (at in NAMES && at !== "inbox") go(at, true);
})();
