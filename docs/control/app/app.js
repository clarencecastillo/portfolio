// A small copy of the Control inbox with made-up data. Nothing is sent, loaded or stored.
(() => {
"use strict";
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const ic = (n, sm) => `<svg class="ic ic-${n}${sm ? " " + sm : ""}" aria-hidden="true" focusable="false"><use href="#i-${n}"></use></svg>`;
const narrow = matchMedia("(max-width: 767.98px)");
const UNDO = 6;            // seconds an answer waits before it is sent (30 in the app)

$(".whose").hidden = window.top !== window; // only when the demo is open on its own

/* ---------- the made-up story ---------- */
const PRE = "14 copies are older than 30 days (6.1 GB)\n30 newer copies stay\nnothing deleted: this was a trial";
const RUN = "deleted 14 copies (6.1 GB)\nkept 30 copies\ndisk: 91% full -> 78% full";
const POST = "opened the newest copy: all files read\n30 copies listed";
const STEPS = [["pre-check", "Pre-check", "at Run · non-zero stops it", "prune-copies --older-than 30d --trial"],
  ["script", "Script", "", "prune-copies --older-than 30d"],
  ["post-check", "Post-check", "after it · holds the card until it passes", "check-copies --open-newest"]];
const KIND = { script: "Script", mail: "Mail", approval: "Approval", choice: "Choice" };
const story = () => [
  { id: 4, kind: "script", agent: "Storage agent", title: "Delete backup copies older than 30 days?",
    short: "The backup disk is 91% full. I recommend deleting the 14 oldest copies, which frees about 6 GB.",
    body: [["In short", "the backup disk is 91% full. I recommend deleting the 14 oldest copies, which frees about 6 GB."], ["What stays", "the newest 30 copies."]],
    opts: { 1: "Run", 2: "Declined" }, reply: "The newest 30 copies always stay. The pre-check lists what would go before anything is deleted.",
    hist: ["asked", "safety review by Security agent: Medium risk", "pre-check passed"], out: { 2: "Nothing was deleted. The disk stays at 91%." } },
  { id: 3, kind: "mail", agent: "Mail agent", title: "Reply to the plumber about Thursday?",
    short: "Sam can fix the tap on Thursday at 10. Your calendar is free until noon, so the draft says yes.",
    body: [["In short", "Sam can fix the tap on Thursday at 10. Your calendar is free until noon, so the draft says yes."]],
    mail: { from: "me@example.org", to: "sam@plumbing.example.com", cc: "", subject: "Re: The dripping tap",
      text: "Hi Sam,\n\nThursday at 10 works. Please ring the bell when you arrive.\n\nThank you" },
    opts: { 1: "Sent", 2: "Discarded", 3: "Other" }, reply: "Your calendar has nothing before noon on Thursday. You can change any word in the draft before you tap Send.",
    hist: ["asked"], out: { 1: "Mail sent", 2: "Nothing was sent.", 3: "I rewrite the draft with your note and ask again." } },
  { id: 2, kind: "approval", agent: "Photos agent", title: "May I update the photo app to the new version?",
    short: "Yes means I take a backup, install the update and check every album. It is offline for about two minutes.",
    body: [["In short", "yes means I take a backup, install the update and check every album. It is offline for about two minutes."], ["Why", "the new version fixes a security problem."], ["Undo", "go back to the old version and restore the backup."]],
    opts: { 1: "Approved", 2: "Denied" }, reply: "The update changes the app only, not your photos. I check every album afterwards.",
    hist: ["asked"], out: { 1: "Updated. All 12 albums open, and the backup is kept.", 2: "Nothing changed. The app stays on the old version." } },
  { id: 1, kind: "choice", agent: "Website agent", title: "Should this draft post go public?",
    short: "The post about the garden sensors is ready. I recommend publishing it.",
    body: [["In short", "the post about the garden sensors is ready. I recommend publishing it."], ["Checked", "I read it for addresses, names and passwords. None found."], ["If you publish", "I read the page from outside, as a visitor, and report with the link."]],
    opts: { 1: "Publish it", 2: "Keep it private", 3: "Other" }, reply: "I found no addresses, names or passwords in the text or the pictures. The post stays private until you answer.",
    hist: ["asked"], out: { 1: "Published. I opened the page as a visitor: it reads well and shows nothing private.", 2: "The draft stays private.", 3: "I change the draft with your note and ask again." } }];

let S;
const fresh = () => ({ sel: null, tab: "open", q: "", agent: "", kind: "", sort: "", drafts: {}, open: {}, decided: 0, compose: null, replyTo: null,
  start: Date.now(), acts: [], run: {}, items: story().map(i => ({ ...i, status: "open", at: Date.now(), cm: [], hist: i.hist.map(t => [Date.now(), t]) })) });
const item = id => S.items.find(i => i.id === +id);
const ref = i => "C-" + i.id;
let gen = 0;               // Start again makes every older timer a no-op
const later = (ms, fn) => { const g = gen; setTimeout(() => { if (g === gen) { fn(); render(); } }, ms); };
const ago = (t, long) => { const m = Math.floor((Date.now() - t) / 60000); return m < 1 ? "now" : m + "m" + (long ? " ago" : ""); };
const log = (i, t) => i.hist.push([Date.now(), t]);
const opened = i => i.status === "open" && !i.pend;
const isPhone = () => narrow.matches;
const noSide = matchMedia("(max-width: 1279.98px)");  // no room for the side window: the script shows in the card

/* ---------- parts, with the markup of the app ---------- */
const abox = n => `<span class="abox"><i class="wdot off" role="img" aria-label="agent"></i><span class="sess">${esc(n)}</span></span>`;
const pre = (text, what) => `<div class="snippet codeblock"><pre><code>${esc(text)}</code></pre><button type="button" class="copy copy-btn quiet" data-act="copy" aria-label="Copy ${esc(what)}">Copy</button></div>`;
const risk = (r, t) => `<span class="risk r-${r}">${t}</span>`;
const para = i => i.body.map(([l, t]) => `<p><strong>${l}:</strong> ${esc(t)}</p>`).join("");
const steps = (names, at) => `<ol class="pd-steps cw-steps" aria-label="${names.join(", ")}">${names.map((n, x) => `<li class="${x < at ? "done" : x === at ? "now" : ""}"><i aria-hidden="true"></i>${n}</li>`).join("")}</ol>`;
const rate = (key, who, label) => { const v = S.open["rate" + key];
  return `<div class="rate${label ? "" : " rate-bare"}"><div class="rate-bar">${label ? `<span class="rate-l">${label}</span>` : ""}<span class="rate-thumbs">
    <button type="button" class="rate-b rate-up${v === 1 ? " on" : ""}" data-act="rate" data-id="${key}" data-k="1" aria-pressed="${v === 1}" aria-label="Like">${ic("like")}</button>
    <button type="button" class="rate-b rate-down${v === 2 ? " on" : ""}" data-act="rate" data-id="${key}" data-k="2" aria-pressed="${v === 2}" aria-label="Dislike">${ic("dislike")}</button></span>${label ? `<span class="rate-w">${esc(who)}</span>` : ""}</div></div>`; };

const safety = i => `<section class="safety r-medium" aria-label="Safety review"><div class="sf-body">
  <header class="sf-head">${ic("shield", "sm")}<b>Safety review</b>${risk("medium", "Medium risk")}</header>
  <dl class="sf-lines"><div><dt>Purpose matches</dt><dd><span class="sf-yes">${ic("check", "sm")}Yes</span>, it deletes old backup copies, nothing else.</dd></div>
  <div><dt>Steps</dt><dd><ol class="sf-steps"><li>${risk("medium", "Medium")}<span><code>prune-copies</code>: deletes the 14 copies older than 30 days.</span></li><li>${risk("low", "Low")}<span><code>check-copies</code>: read-only, opens the newest copy.</span></li></ol></dd></div>
  <div><dt>Undo</dt><dd>None. A deleted copy is gone.</dd></div><div><dt>Risk</dt><dd>Medium (step 1): a delete can't be undone.</dd></div>
  <div><dt>Checked</dt><dd>The newest copy was restored as a test today.</dd></div></dl></div>
  <footer class="sf-foot"><span>Reviewed by <span class="agn"><span class="adot st-alive"></span>Security agent</span> · ${i.sfBusy ? "reviewing again" : ago(i.sfAt || i.at, 1)}</span>${opened(i) ? `<button type="button" class="quiet sf-recheck" data-act="sf" data-id="${i.id}"${i.sfBusy ? " disabled" : ""}>${ic("refresh", "sm")}Re-check</button>` : ""}</footer></section>`;
const scriptSteps = () => `<ol class="script-steps">${STEPS.map(([k, n, w, c], x) => `<li class="script-step" data-step="${k}"><p class="script-step-h"><span class="script-step-n">${x + 1}</span> <b>${n}</b> ${w ? `<span class="script-step-when">${w}</span>` : ""}</p>${pre(c, n + " command")}</li>`).join("")}</ol>`;
const DIGEST = `Delete old backup copies · v3 · digest <code>3f9a12c07b44</code>`;
const evid = i => { const n = { queued: 0, claimed: 1, ran: 2, done: 3 }[i.run] || 0; return [["pre-check · ok", PRE], ["script · exit 0", RUN], ["post-check · ok", POST]].slice(0, n); };
const runChip = i => ({ queued: `<span class="answer-chip">Queued</span>`, claimed: `<span class="answer-chip">Running the script</span>`, ran: `<span class="answer-chip">Running the post-check</span>`, done: `<span class="answer-chip ok">Done ${ic("check", "sm")} exit 0</span>` }[i.run]);

function swin(i) {
  const out = i.run ? `<h3>Output</h3><p class="swin-state" data-state="${i.run === "ran" ? "claimed" : i.run}">${runChip(i)}</p>${evid(i).map(([m, t]) => `<p class="swin-meta">${m}</p><div class="swin-code">${pre(t, m + " output")}</div>`).join("")}`
    : i.status === "answered" ? `<h3>Output · nothing ran</h3>` : `<h3>Output · appears here once you tap Run</h3>`;
  return `<aside class="swin" data-tab="script" aria-label="Attached to ${ref(i)}"><div class="swin-h"><div class="swin-tabs"><span class="swin-tab" aria-selected="true">Script</span></div>
    <span class="swin-acts"><button type="button" class="quiet swin-copy" data-act="copyall">${ic("copy", "sm")}<span>Copy</span></button></span></div>
    <section class="swin-p swin-script" tabindex="0" aria-label="Script"><div class="swin-sec swin-safety">${safety(i)}</div>
    <div class="swin-sec"><h3>Command · runs on the storage server as you</h3><div class="swin-code">${scriptSteps()}</div><p class="swin-meta">${DIGEST}</p></div>
    <div class="swin-sec"><h3>Pre-check ${i.preBusy ? `<span class="answer-chip">running</span>` : `<span class="answer-chip ok">passed</span> · ${ago(i.preAt || i.at, 1)}`} · <span class="swin-runner online">runner online</span></h3><div class="swin-code">${pre(PRE, "pre-check output")}</div></div>
    <div class="swin-sec swin-out">${out}</div></section></aside>`;
}

const icons = (i, where) => { const hdr = where === "head", c = "ic-act" + (hdr ? " dact" : ""), b = (cls, act, icon, label, extra = "") => `<button type="button" class="${cls} ${c}" data-act="${act}" data-id="${i.id}" aria-label="${label}"${extra}>${ic(icon)}</button>`;
  const menu = `<button type="button" class="${hdr ? "dmenu-btn" : "row-menu"}" popovertarget="menu" data-menu="${i.id}" aria-label="more actions for ${ref(i)}">${ic("more")}</button>`;
  if (!opened(i) && !(i.status === "parked" && !i.pend)) return hdr ? menu : "";
  return (i.status === "open" && !i.waiting ? b(hdr ? "dpark" : "park", "park", "park", "Park", ' data-k="P"') : "") + b("recheck", "valid", "refresh", "Still valid? Ask for a re-check") +
    (i.status === "open" ? b("pin-act" + (i.pinned ? " on" : ""), "pin", "pin", i.pinned ? "Unpin" : "Pin", ` aria-pressed="${!!i.pinned}"`) : "") + menu +
    (["approval", "choice"].includes(i.kind) ? b("close-act danger", "close", "close", "Close without answering") : ""); };

const noteBox = i => `<textarea name="note" rows="2" placeholder="Note (optional)" aria-label="Note" data-draft="note${i.id}">${esc(S.drafts["note" + i.id] || "")}</textarea>`;
const opt = (i, k, label, cls = "", extra = "") => { const need = k === 3, off = need && !(S.drafts["note" + i.id] || "").trim();
  return `<button type="button" class="${cls}" data-act="answer" data-id="${i.id}" data-k="${k}"${label.includes("rec-star") ? " data-acc" : ""}${need ? ` data-needs-note aria-disabled="${off}"` : ""}>${label}${extra}</button>`; };
const needNote = `<p class="hint need-note" hidden role="status">Other needs a note: say what instead.</p>`;
const acts = i => `<div class="card-actions">${icons(i, "row")}</div>`;
const inCard = i => safety(i) + `<div class="script-meta"><p class="script-runs-on">runs on the storage server as you</p>${scriptSteps()}<p class="opwrite-meta">${DIGEST}</p><p class="runner-line online">runner online · last seen 9 s ago</p></div>`;
function answerForm(i, phone) {
  if (i.kind === "mail") return `<form class="mail-ctrls"><div class="buttons mail-btns btn-grid halves">${opt(i, 1, "Send", "primary span-all")}${opt(i, 2, "Discard")}${opt(i, 3, "Other")}</div>
    <p class="mail-all">Nothing leaves until you tap Send.</p>${noteBox(i)}${needNote}</form>${acts(i)}`;
  if (i.kind === "script") return `<form class="answer">${phone ? inCard(i) : ""}
    <div class="script-result" data-state="proposed"><p class="script-last-check" data-ok="1">${i.preBusy ? `<span>Pre-check running…</span>` : `${ic("check", "sm")}<span>Pre-check passed ${ago(i.preAt || i.at, 1)}</span>`}</p>
    <details class="script-out" data-open="pre${i.id}"${S.open["pre" + i.id] ? " open" : ""}><summary>Pre-check output</summary>${pre(PRE, "pre-check output")}</details></div>
    <div class="buttons btn-grid">${opt(i, 1, "Run", "primary with-detail span-all", "<small>pre-check runs first; the script only if it passes</small>")}${opt(i, 2, "Decline")}<button type="button" class="script-recheck with-detail" data-act="precheck" data-id="${i.id}"${i.preBusy ? " disabled" : ""}>Re-check<small>pre-check only; never runs the script</small></button></div>
    ${noteBox(i)}${acts(i)}</form>`;
  const star = " " + ic("star", "sm rec-star");
  return `<form class="answer"><div class="buttons btn-grid halves">${i.kind === "approval" ? opt(i, 1, "Approve" + star, "primary") + opt(i, 2, "Deny") : opt(i, 1, "Publish it" + star, "primary span-all") + opt(i, 2, "Keep it private") + opt(i, 3, "Other")}</div>${noteBox(i)}${i.kind === "choice" ? needNote : ""}${acts(i)}</form>`;
}
function answered(i, phone) {
  if (i.pend) return `<div class="answered pending-state"><p><b>${i.pend.label}</b>, ${i.pend.op === "answer" ? "sending" : "applies"} in <b class="countdown">${i.pend.left}</b> s</p></div>`;
  if (i.status === "parked") return `<div class="answered"><p>Parked ${ago(i.parkAt, 1)}; it doesn't block anyone meanwhile.${i.until ? ` Back ${i.until}.` : ""}</p></div><div class="state-actions"><div class="buttons btn-grid"><button type="button" class="unpark" data-act="unpark" data-id="${i.id}" data-k="1">Bring back</button></div>${acts(i)}</div>`;
  if (i.status === "closed") return `<div class="answered"><p>Closed without an answer ${ago(i.ansAt, 1)}.</p></div>`;
  return `<div class="answered">${phone && i.kind === "script" ? safety(i) : ""}<div class="ans"><b>${esc(i.ans)}</b>${i.note ? ` · “${esc(i.note)}”` : ""} · owner · <time>${ago(i.ansAt, 1)}</time></div>
    ${i.run ? `<p class="script-state" data-state="${i.run === "ran" ? "claimed" : i.run}">${runChip(i)}</p>${phone || noSide.matches ? evid(i).map(([m, t]) => `<details class="evidence" data-open="${m}"${S.open[m] ? " open" : ""}><summary>${m}</summary>${pre(t, m)}</details>`).join("") : ""}` : ""}
    ${i.outcome ? `<div class="outcome"><div class="mdp"><b>What I did with your answer:</b> ${esc(i.outcome)}</div>${rate("o" + i.id, i.agent, "Rate this result")}</div>` : ""}</div>`;
}
const answerPart = (i, phone) => opened(i) ? answerForm(i, phone) : answered(i, phone);

function mailPart(i) {
  const m = i.mail, row = (l, v, c = "") => `<div class="mail-row"><span class="mail-l">${l}</span><div class="mail-v mail-ro${c}">${esc(v)}</div></div>`;
  const ro = row("From", m.from) + row("To", m.to) + (m.cc ? row("Cc", m.cc) : "") + row("Subject", m.subject) + row("Message", m.text, " mail-body");
  const thr = `<p class="mail-thr">${ic("link", "sm")} Replies in the original thread</p>`;
  const quote = `<details class="mail-quote" data-open="quote"${S.open.quote === false ? "" : " open"}><summary><span class="mail-dots" aria-hidden="true">•••</span> On Monday, Sam (plumber) wrote</summary><div class="mail-qbody"><p>Hi,</p><p>Can I come on Thursday at 10 to fix the tap? It takes about an hour.</p><p>Sam</p></div></details>`;
  if (i.sent) return `<div class="mail-card" data-state="sent"><p class="mail-pill ok">Sent · <time>${ago(i.sent)}</time></p>${ro}${quote}${thr}</div>`;
  if (i.status === "answered" && i.k === 1) return `<div class="mail-thread mail-draft mail-live" data-state="sending"><p class="mail-cap">${ic("type", "sm")} Draft reply · being sent</p><p class="mail-status busy"><span class="mail-dot" aria-hidden="true"></span><b>Sending…</b> You can leave this page: the card updates when the mail is out.</p><div class="mail-in">${ro}</div></div>`;
  if (!opened(i)) return `<div class="mail-thread mail-draft"><p class="mail-cap">${ic("type", "sm")} Draft reply</p><div class="mail-in">${ro}${quote}</div></div>`;
  const f = (k, l, x = "") => `<div class="mail-row"><label class="mail-l" for="m-${k}">${l}</label><div class="mail-v"><input type="text"${k === "subject" ? "" : ' inputmode="email" autocapitalize="off" spellcheck="false"'} id="m-${k}" data-mail="${k}" value="${esc(m[k])}" autocomplete="off"${x}></div></div>`;
  return `<div class="mail-thread mail-draft" role="group" aria-label="Draft"><p class="mail-cap">${ic("type", "sm")} Draft reply · change anything, then Send</p><form class="mail-form mail-in">
    ${f("from", "From", ' readonly')}${f("to", "To", '')}${f("cc", "Cc", ' placeholder="Add Cc"')}${f("subject", "Subject")}
    <div class="mail-row"><label class="mail-l" for="m-text">Message</label><div class="mail-v"><textarea id="m-text" data-mail="text" rows="8">${esc(m.text)}</textarea></div></div>${quote}${thr}</form></div>`;
}

const composer = (i, reply, floating) => { const key = (reply ? "r" : "c") + i.id, who = reply ? `Reply on ${ref(i)}` : `New thread on ${ref(i)}`;
  return `<form class="comment-form composer ${reply || floating ? "crep" : "ctop"}${floating ? " floating" : ""}" data-send="${i.id}"${reply ? ` data-reply="${reply}"` : ""}>
    <p class="cmt-on"><span class="cchip"><span class="who">${who}</span><button type="button" class="creply-cancel" data-act="fold" aria-label="Fold the box, keep the draft">${ic("close", "sm")}</button></span></p>
    <textarea name="text" rows="1" maxlength="600" placeholder="${reply ? "Reply…" : "Start a new thread…"}" aria-label="Comment for ${esc(i.agent)}" data-draft="${key}">${esc(S.drafts[key] || "")}</textarea>
    <div class="cbar"><button type="submit" class="primary csend" aria-label="Send"><span class="csend-t">Send</span>${ic("arrow-up")}</button></div></form>`; };
const one = (c, i, t) => `<div class="comment ${c.me ? "by-owner" : "by-agent"}"><div class="cbody"><p class="chead"><b class="cname">${c.me ? "You" : abox(i.agent)}</b> <span class="meta">· <time>${ago(c.at)}</time></span></p>
  <div class="ctext"><p>${esc(c.t)}</p></div><div class="cacts"><button type="button" class="quiet creply" data-act="reply" data-id="${i.id}" data-k="${t}">Reply</button>${c.me ? "" : rate("c" + i.id + c.at, i.agent)}</div></div></div>`;
function comments(i, card) {
  const n = i.cm.reduce((a, t) => a + t.length, 0);
  return `<section class="dcomments${card ? " in-card" : ""}"><h2 class="chd"><span class="ccount">Comments${n ? " · " + n : ""}</span></h2>
    <button type="button" class="cadd" data-act="compose" data-id="${i.id}" data-k="C">Add a comment</button>
    ${n ? "" : `<p class="cempty">No comments yet. Ask a question or add a note${i.status === "open" ? " before you answer" : ""}.</p>`}${card ? "" : composer(i)}
    <ol class="comments">${i.cm.map((t, x) => `<li class="cthread"><div class="cthread-b">${one(t[0], i, x + 1)}${t.length > 1 ? `<ol class="creplies">${t.slice(1).map(c => `<li>${one(c, i, x + 1)}</li>`).join("")}</ol>` : ""}</div>${!card && S.replyTo === i.id + "/" + (x + 1) ? composer(i, x + 1) : ""}</li>`).reverse().join("")}</ol></section>`;
}
const update = i => i.upd ? `<section class="dupdate" aria-label="Update"><div class="du-head"><b>Update</b><button type="button" class="du-close quiet ic-only" data-act="updx" data-id="${i.id}" aria-label="Dismiss the update">${ic("close", "sm")}</button></div><p class="du-meta">${ago(i.upd.at, 1)} · ${esc(i.agent)}</p><ul class="du-lines"><li>${esc(i.upd.t)}</li></ul></section>` : "";
const waitMark = i => i.waiting ? `<span class="wait-mark">${ic("lock", "sm")}waiting on ${esc(i.waiting.who)}${i.waiting.when ? " · check " + i.waiting.when : ""}</span>` : "";
const chips = i => i.pend ? `<span class="state pend"><span class="pend-what">${i.pend.label}</span><span class="pend-st"> · pending</span></span>`
  : i.waiting && i.status === "open" ? `<span class="state wait">waiting</span>` : `<span class="state ${i.status === "closed" ? "answered" : i.status}">${i.sent ? "Sent" : i.status}</span>`;

function pane(i) {
  if (!i) return `<div class="pane-empty empty"><span class="pane-title">Nothing selected</span><small><kbd>j</kbd> / <kbd>k</kbd> move · <kbd>Enter</kbd> opens · <kbd>?</kbd> every key</small></div>`;
  const h = i.hist, full = S.open["h" + i.id], li = ([t, x]) => `<li><time>${ago(t, 1)}</time><b>${esc(x)}</b></li>`;
  return `<div id="pane-detail" class="detail k-${i.kind} s-${i.status === "closed" ? "answered" : i.status}${i.pend ? " pending" : ""}">
    <header class="dhead"><p class="dtags"><span class="kind">${KIND[i.kind]}</span>${i.kind === "script" ? `<span class="risk r-medium">${ic("shield", "sm")}Medium</span>` : ""}<b class="cid">${ref(i)}</b>${chips(i)}<span class="dicons">${icons(i, "head")}</span></p>
    <h1 tabindex="-1">${esc(i.title)}</h1>${i.pend && i.pend.op === "answer" ? `<div class="dcw">${steps(["Sent", "Picked up", "Working"], 0)}</div>` : i.busy ? `<div class="dcw">${steps(["Sent", "Picked up", "Working"], i.busy)}</div>` : ""}
    <p class="dmeta"><span class="agn dabox">${abox(i.agent)}</span> · asked <time>${ago(i.at, 1)}</time>${i.waiting ? " · " + waitMark(i) : ""} · <button type="button" class="link ic-only copy-link" data-act="link" data-id="${i.id}" aria-label="Copy link to ${ref(i)}">${ic("link", "sm")}</button></p>${update(i)}</header>
    <div class="dgrid"><div class="dmain"><section class="dbody">${para(i)}${i.mail ? mailPart(i) : ""}${i.kind === "script" && noSide.matches ? inCard(i) : ""}</section>${rate("i" + i.id, i.agent, "Rate this item")}${comments(i)}</div>
    <aside class="dside"><section class="dhistory-s"><details class="dhistory" data-open="h${i.id}"${full ? " open" : ""}><summary><span class="ic-chev" aria-hidden="true"></span><h2>History · <span class="dh-n">${h.length}</span></h2></summary><ol class="timeline">${h.map(li).join("")}</ol></details>${full ? "" : `<ol class="timeline dh-peek">${li(h[h.length - 1])}</ol>`}</section></aside></div>
    ${i.kind === "script" ? swin(i) : ""}<section class="danswer"><h2>${opened(i) ? "Your answer" : "Answer"}</h2>${answerPart(i)}</section></div>`;
}

function card(i) {
  const n = i.cm.reduce((a, t) => a + t.length, 0), ph = isPhone(), op = ph && S.sel === i.id && !i.pend, done = i.status === "answered" || i.status === "closed";
  const tail = i.pend ? "" : i.cbusy ? steps(["Picked up", "Working"], 1).replace("cw-steps", "cw-steps wk-steps")
    : done ? `<p class="ans-note">${i.status === "closed" ? "closed" : `<b>You:</b> ${esc(i.ans)}`}</p>${i.busy || (i.run && i.run !== "done") ? `<span class="tag ws-state ws-sent busy"><i class="ring" aria-hidden="true"></i><span class="verb">${i.kind === "script" ? "Running…" : i.mail ? "Sending…" : "Working…"}</span></span>` : ""}`
    : i.status === "parked" ? `<p class="ans-note">parked${i.until ? " · back " + i.until : ""}</p>` : "";
  return `<article id="item-${i.id}" class="card k-${i.kind} s-${i.status === "closed" ? "answered" : i.status}${S.sel === i.id && !ph ? " cursor" : ""}${i.pinned ? " pinned" : ""}${i.waiting ? " waiting" : ""}${i.pend ? " pending op-" + i.pend.op : ""}${n ? " has-cmt" : ""}">
    ${i.pend ? `<div class="progress" aria-hidden="true"><i data-bar="${i.id}"></i></div>` : ""}${n ? `<button type="button" class="card-cmt" data-act="open" data-id="${i.id}" aria-label="${n} comment${n > 1 ? "s" : ""}">${ic("chat", "sm")}<span class="n">${n}</span></button>` : ""}
    <button type="button" class="menu-btn" popovertarget="menu" data-menu="${i.id}" aria-label="actions for ${ref(i)}">${ic("more")}</button>
    <details${op ? " open" : ""}><summary data-sel="${i.id}"><span class="kind">${KIND[i.kind]}</span>${i.kind === "script" ? `<span class="risk r-medium">${ic("shield", "sm")}Medium</span>` : ""}<span class="title">${esc(i.title)}</span>${i.pend ? "" : `<span class="in-short">${esc(i.short)}</span>`}<span class="meta"><span class="m1"><span class="cid">${ref(i)}</span> · ${abox(i.agent)}${i.waiting ? " · " + waitMark(i) : ""}</span><span class="m-sep"> · </span><span class="m2"><span class="age"><time>${ago(i.at)}</time></span></span></span>${i.pinned ? `<span class="pin" role="img" aria-label="pinned">${ic("pin", "sm")}</span>` : ""}${tail}</summary>
    ${op ? `<div class="body">${update(i)}${para(i)}${i.mail ? mailPart(i) : ""}${comments(i, 1)}${answerPart(i, 1)}</div>` : `<div class="body"></div>`}</details>
    ${i.pend ? `<div class="pending-row"><span class="pending-text"><b>${i.pend.label}</b></span></div>` : ""}</article>`;
}

/* ---------- the list ---------- */
const inTab = (i, t) => t === "all" || (t === "open" ? i.status === "open" || (i.status === "answered" && i.keep) : t === "parked" ? i.status === "parked" : i.status === "answered" || i.status === "closed");
const count = t => S.items.filter(i => t === "all" || (t === "open" ? opened(i) : t === "parked" ? i.status === "parked" : ["answered", "closed"].includes(i.status))).length;
function shown() {
  const q = S.q.trim().toLowerCase();
  const l = S.items.filter(i => inTab(i, S.tab) && (!S.agent || i.agent === S.agent) && (!S.kind || i.kind === S.kind) && (!q || (ref(i) + i.title + i.short + i.agent + i.body.join(" ")).toLowerCase().includes(q)));
  const by = { oldest: (a, b) => a.id - b.id, agent: (a, b) => a.agent.localeCompare(b.agent) }[S.sort] || ((a, b) => b.id - a.id);
  return l.sort((a, b) => (!!a.waiting - !!b.waiting) || (!!b.pinned - !!a.pinned) || by(a, b));
}
const EMPTY = { open: "Nothing waiting for you.", parked: "Nothing parked.", answered: "No answers yet.", all: "Nothing here." };
function list() {
  const l = shown(), head = (t, n) => `<header class="grp-head ny-head"><span class="gl">${t}</span> <span class="gn">${n}</span></header>`;
  if (!l.length) return `<p class="empty"><span class="el-line">${S.q || S.agent || S.kind ? "Nothing matches the search or filters." : EMPTY[S.tab]}</span></p>`;
  const w = l.filter(i => i.waiting), r = l.filter(i => !i.waiting);
  return (S.tab === "open" ? head("Needs you", r.filter(opened).length) : "") + r.map(card).join("") + (w.length ? head("Waiting", w.length) : "") + w.map(card).join("");
}

/* ---------- drawing ---------- */
const last = {};
const put = (sel, html) => { const el = $(sel); if (last[sel] === html) return; last[sel] = html; el.innerHTML = html; };
const keyOf = e => e && ["act", "id", "k", "menu", "sel", "draft", "mail", "open"].map(k => (e.closest("[data-open]") && k === "open" && e.tagName === "SUMMARY" ? e.parentNode.dataset.open : e.dataset[k]) || "").join("|");
let menuOpen = false, stale = false, paneFor = null;
function render() {
  if (menuOpen) { stale = true; return; }
  stale = false;
  const a = document.activeElement, zone = a && a.closest("#list, #pane"), k = zone && keyOf(a), pos = a && "selectionStart" in a ? [a.selectionStart, a.selectionEnd] : null;
  const same = paneFor === S.sel, tops = same ? [".dgrid", ".dmain", ".swin-p", ".danswer", ".detail"].map(s => { const e = $("#pane " + s); return [s, e ? e.scrollTop : 0]; }) : [];
  const i = S.sel && item(S.sel);
  put("#list", list()); put("#pane", isPhone() ? "" : pane(i)); paneFor = S.sel;
  $("#pane").classList.toggle("swin-on", !!i && i.kind === "script");
  tops.forEach(([s, t]) => { const e = $("#pane " + s); if (e && t) e.scrollTop = t; });
  if (zone && !document.contains(a)) {
    const z = $("#" + zone.id), t = $$("button, summary, input, textarea", z).find(e => keyOf(e) === k && !e.disabled) || (zone.id === "pane" ? $("h1", z) : $(`[data-sel="${S.sel}"]`, z) || $("summary", z));
    if (t) { t.focus({ preventScroll: true }); if (pos && pos[0] !== null && "setSelectionRange" in t) try { t.setSelectionRange(...pos); } catch (_) { /* not a text field */ } }
  }
  $$(".tabs button").forEach(b => { const n = count(b.value); if (b.value === S.tab) b.setAttribute("aria-pressed", "true"); else b.removeAttribute("aria-pressed"); $(".n", b).textContent = n; b.setAttribute("aria-label", `${b.dataset.l} ${n}`); });
  const n = count("open"); $$(".js-open").forEach(e => { e.textContent = n; }); $$(".hcounts, #counts").forEach(e => { e.hidden = !n; });
  const mins = Math.max(1, Math.ceil((Date.now() - S.start) / 60000)), on = S.decided > 0;
  put("#session-slot", `<section id="session-card" class="sess-card${on ? " on" : ""}" aria-label="session">${on ? `<span class="sess-dot" aria-hidden="true"></span>` : ""}<p class="sess-t"><span class="sess-line">${on ? `In a session · ${mins} min` : "No session yet · today 0 decided"}</span>${on ? `<span class="sess-sub">${S.decided} decided · today ${S.decided} decided · 1 session · ${mins} min</span>` : ""}<span class="sess-short">${on ? `In a session · ${mins}m · ${S.decided} decided` : "No session yet"}</span></p></section>`);
  hints(i); floating(); toast(); tick();
}
function hints(i) {
  if (document.body.dataset.page !== "inbox") return;
  const o = i && opened(i), h = (a, k, t) => `<button type="button" data-act="${a}" data-id="${i ? i.id : ""}">${k.map(x => `<kbd class="hk">${x}</kbd>`).join("")}${t}</button>`;
  put(".st-hints", (o ? (i.id < 3 ? `<span><kbd class="hk">A</kbd>accept</span>` : "") + h("park", ["P"], "park") : "") + (i ? h("menukey", ["M"], "menu") + h("link", ["L"], "copy link") + h("compose", ["C"], "comment") : "") + h("next", ["J", "K"], "next card") + h("keys", ["?"], "all keys"));
}
function floating() {
  const c = isPhone() && S.compose, i = c && item(c.id), was = !!$(".cmt-float");
  document.documentElement.classList.toggle("has-composer", !!c);
  const html = c ? `<div class="dcomments cmt-float"><div class="cveil" data-act="fold"></div>${composer(i, c.reply, true)}</div>` : "";
  if (last.float === html && was === !!c) return;
  if (was && c) return;                                  // keep what is being typed
  last.float = html; $("#float").innerHTML = html;
  if (c) { const f = $("#float form"); document.documentElement.style.setProperty("--cmp-h", f.offsetHeight + "px"); $("textarea", f).focus({ preventScroll: true }); }
}
const pops = { toast: $("#toast"), note: $("#note") };
const pop = (el, on) => { el.classList.toggle("show", on); if (!el.showPopover) return; if (on && !el.matches(":popover-open")) el.showPopover(); if (!on && el.matches(":popover-open")) el.hidePopover(); };
function toast() {
  const p = S.items.filter(i => i.pend).sort((a, b) => b.pend.at - a.pend.at);
  if (!p.length) { if (last["#toast"]) { const had = pops.toast.contains(document.activeElement); put("#toast", ""); pop(pops.toast, false); if (had) backFocus(); } stack(); return; }
  const t = p[0], w = t.pend.op === "answer" ? `${ref(t)} → ${t.pend.label}` : `${ref(t)} ${t.pend.op === "park" ? "parked" : "closed"}`, had = document.activeElement && document.activeElement.dataset.act === "undo";
  put("#toast", `<span class="meta"><b class="ut-what">${w}</b> · ${t.pend.op === "answer" ? "sending" : "applies"} in <b class="countdown" data-for="${t.id}">${t.pend.left}</b> s${p.length > 1 ? ` <span class="ut-more">+${p.length - 1} more</span>` : ""}</span>${p.length > 1 ? `<button type="button" class="undo-newest" data-act="undo" data-id="${t.id}" aria-label="Undo ${ref(t)}">Undo</button>` : ""}<button type="button" class="primary undo" data-act="undo" data-id="${p.length > 1 ? "all" : t.id}">${p.length > 1 ? `Undo all (${p.length})` : "Undo"}</button>`);
  pop(pops.toast, true); if (had && !pops.toast.contains(document.activeElement)) $(".undo", pops.toast).focus({ preventScroll: true }); stack();
}
const stack = () => pops.note.style.setProperty("--stack-y", pops.toast.classList.contains("show") ? pops.toast.offsetHeight + 8 + "px" : "0px");
const backFocus = () => { const e = (!isPhone() && $("#pane h1")) || $(`[data-sel="${S.sel}"]`) || $("#list summary"); if (e) e.focus({ preventScroll: true }); };
let noteT;
function note(t) { clearTimeout(noteT); pops.note.innerHTML = `<span>${esc(t)}</span>`; pop(pops.note, true); stack(); noteT = setTimeout(() => { pop(pops.note, false); pops.note.innerHTML = ""; }, 4000); }
function tick() {                                        // the seconds and the bars, without drawing the page again
  S.items.forEach(i => { if (!i.pend) return; const s = Math.max(0, (i.pend.end - Date.now()) / 1000), b = $(`[data-bar="${i.id}"]`); i.pend.left = UNDO;
    if (b) b.style.transform = `scaleX(${Math.min(1, s / UNDO)})`;
    const n = Math.max(1, Math.ceil(s)); $$(`#toast [data-for="${i.id}"]`).forEach(e => { e.textContent = n; }); if (S.sel === i.id) $$(".pending-state .countdown").forEach(e => { e.textContent = n; }); });
}
setInterval(() => { if (S.items.some(i => i.pend)) tick(); }, 250);
setInterval(() => { if (!document.activeElement || !document.activeElement.matches("input, textarea")) render(); }, 30000);

/* ---------- what the buttons do ---------- */
function stage(i, op, label, fn) {
  i.pend = { op, label, at: Date.now(), end: Date.now() + UNDO * 1000, left: UNDO }; const p = i.pend;
  if (S.compose) S.compose = null;
  later(UNDO * 1000, () => { if (i.pend === p) { i.pend = null; fn(); } });
  render();
}
function answer(i, k) {
  if (!opened(i)) return;
  const n = (S.drafts["note" + i.id] || "").trim();
  if (k === 3 && !n) { const h = $(`${isPhone() ? "#item-" + i.id : "#pane"} .need-note`); if (h) { h.hidden = false; $(`[data-draft="note${i.id}"]`).focus({ preventScroll: true }); } return; }
  const label = i.mail && k === 1 ? "Send" : i.mail && k === 2 ? "Discard" : i.opts[k];
  stage(i, "answer", label, () => {
    Object.assign(i, { status: "answered", keep: true, k, ans: i.opts[k], note: n, ansAt: Date.now(), waiting: null }); delete S.drafts["note" + i.id]; S.decided++; log(i, "answered: " + i.ans);
    if (i.kind === "script" && k === 1) return run(i);
    i.busy = 1; later(1100, () => { i.busy = 2; }); later(3000, () => { i.busy = 0; i.outcome = i.out[k]; if (i.mail && k === 1) i.sent = Date.now(); log(i, i.sent ? "mail sent" : "done"); });
  });
}
function run(i) {
  i.run = "queued";
  later(1200, () => { i.run = "claimed"; log(i, "pre-check passed"); });
  later(3200, () => { i.run = "ran"; log(i, "script ran: exit 0"); });
  later(5000, () => { i.run = "done"; log(i, "post-check passed"); i.outcome = "Deleted 14 old copies. The disk went from 91% to 78% full, and the newest copy opens."; });
}
function comment(i, t, reply) {
  let th = reply ? i.cm[reply - 1] : null; if (!th) i.cm.push(th = []);
  th.push({ me: 1, at: Date.now(), t }); delete S.drafts[(reply ? "r" : "c") + i.id]; S.compose = S.replyTo = null; log(i, "comment by owner");
  later(900, () => { i.cbusy = true; });
  later(2800, () => { i.cbusy = false; th.push({ at: Date.now(), t: th.some(c => !c.me) || i.cm.length > 1 ? "Noted. Agents don't read this demo, so this answer is the same for every comment." : i.reply }); log(i, "reply by " + i.agent); note(`${i.agent} replied on ${ref(i)}`); });
  render();
}
const park = (i, until) => { if (!opened(i)) return; stage(i, "park", "Parking", () => { i.status = "parked"; i.until = until; i.parkAt = Date.now(); log(i, "parked"); S.acts.push([`${ref(i)} is back in Open`, () => { if (i.status === "parked") i.status = "open"; }]); }); };
function select(id, focus) {
  S.items.forEach(i => { if (i.id !== S.sel || i.id !== id) if (i.outcome && !i.busy) i.keep = i.id === id; });
  S.sel = id; S.replyTo = null; render();
  if (focus) { const s = $(`#item-${id} summary`); if (s) { s.focus({ preventScroll: true }); toTop(id); } }
}
const toTop = id => { const e = $("#item-" + id); if (e && isPhone()) window.scrollTo({ top: e.getBoundingClientRect().top + scrollY - 60, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
function step(d) { const l = shown(); if (!l.length) return; const x = l.findIndex(i => i.id === S.sel); select(l[x < 0 ? 0 : Math.min(l.length - 1, Math.max(0, x + d))].id, true); }
async function copy(t, what) { try { await navigator.clipboard.writeText(t); note(what); } catch (_) { note("The browser didn't allow copying."); } }
const act = {
  answer: (i, b) => answer(i, +b.dataset.k), park: i => park(i),
  unpark: i => { i.status = "open"; i.until = ""; log(i, "brought back"); note(`${ref(i)} is back in Open`); render(); },
  pin: i => { i.pinned = !i.pinned; const p = i.pinned; S.acts.push([`${ref(i)} ${p ? "unpinned" : "pinned"}`, () => { i.pinned = !p; }]); note(`${p ? "Pinned" : "Unpinned"} ${ref(i)}`); render(); },
  close: i => { const was = i.status; stage(i, "close", "Closing", () => { i.status = "closed"; i.keep = false; i.waiting = null; i.ansAt = Date.now(); log(i, "closed without an answer"); S.acts.push([`${ref(i)} is open again`, () => { i.status = was; }]); }); },
  valid: i => { note(`Asked ${i.agent} to check ${ref(i)} again`); later(1800, () => { i.upd = { at: Date.now(), t: "Still valid. Nothing changed since I asked." }; log(i, "re-checked: still valid"); }); },
  updx: i => { i.upd = null; render(); },
  sf: i => { i.sfBusy = true; render(); later(1800, () => { i.sfBusy = false; i.sfAt = Date.now(); log(i, "safety review by Security agent: Medium risk"); }); },
  precheck: i => { i.preBusy = true; render(); later(1600, () => { i.preBusy = false; i.preAt = Date.now(); log(i, "pre-check passed"); }); },
  link: i => copy(location.href.split("#")[0] + "#c-" + i.id, `Copied the link to ${ref(i)}`),
  compose: i => { if (isPhone()) { S.compose = { id: i.id }; render(); } else { S.replyTo = null; if (S.sel !== i.id) S.sel = i.id; render(); const t = $("#pane .ctop textarea"); if (t) t.focus(); } },
  reply: (i, b) => { if (isPhone()) S.compose = { id: i.id, reply: +b.dataset.k }; else S.replyTo = i.id + "/" + b.dataset.k; render(); const t = $("#pane .crep textarea"); if (t) t.focus(); },
  fold: () => { const c = S.compose; S.compose = S.replyTo = null; render(); if (c) { const b = $(`#item-${c.id} .cadd`); if (b) b.focus({ preventScroll: true }); } },
  rate: (_, b) => { const k = "rate" + b.dataset.id, v = +b.dataset.k; S.open[k] = S.open[k] === v ? 0 : v; render(); },
  copy: (_, b) => copy($("code", b.parentNode).textContent, "Copied"), copyall: () => copy(STEPS.map(s => s[3]).join("\n"), "Copied the three commands"),
  undo: (_, b) => { const l = b.dataset.id === "all" ? S.items.filter(i => i.pend) : [item(b.dataset.id)]; l.forEach(i => { i.pend = null; }); note(l.length > 1 ? `Undone: ${l.length} actions` : `Undone: ${ref(l[0])} is as it was`); render(); if (!S.items.some(i => i.pend)) backFocus(); },
  undolast: () => { const p = S.items.filter(i => i.pend).sort((a, b) => b.pend.at - a.pend.at)[0]; if (p) { p.pend = null; note(`Undone: ${ref(p)} is as it was`); } else { const l = S.acts.pop(); if (l) { l[1](); note("Undone: " + l[0]); } else note("Nothing to undo"); } render(); },
  open: i => { S.sel = i.id; render(); }, next: () => step(1), prev: () => step(-1), menukey: i => openMenu(i), keys: () => $("#keys").showModal(), search: () => { const o = document.documentElement.classList.toggle("searching"); window.scrollTo(0, 0); if (o) $(".search").focus(); else { S.q = $(".search").value = ""; render(); } }, filter: () => $("#filter-sheet").showModal(),
  page: (_, b) => window.tabs.go(b.dataset.page),
  again: () => { gen++; S = fresh(); if (!isPhone()) S.sel = 4; $("#filters").reset(); $$("dialog[open]").forEach(d => d.close()); Object.keys(last).forEach(k => { if (k !== "#toast") delete last[k]; }); paneFor = null; render(); window.tabs.reset(); window.scrollTo(0, 0); note("Started again: four cards wait for you"); }
};

/* ---------- the menu and its sheets: one popover, filled for the card it opens on ---------- */
const menu = $("#menu"); let menuId = 0;
const WHEN = () => { const n = new Date(), t = d => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }), l = new Date(+n + 3 * 36e5), m = new Date(+n + ((8 - n.getDay()) % 7 || 7) * 864e5);
  return [["until you bring it back", "", "Park"], [(l.getDate() === n.getDate() ? "today " : "tomorrow ") + t(l), 1, "Later today"], ["tomorrow 08:00", 1, "Tomorrow morning"], [m.toLocaleDateString("en-GB", { day: "numeric", month: "short" }) + " 08:00", 1, "Monday"]]; };
function fillMenu(i, sheet) {
  menuId = i.id; menu.className = "menu" + (sheet === "park" ? " park-sheet" : sheet === "wait" ? " wait-form-pop" : "");
  const b = (a, t, c = "") => `<button type="button" class="${c}" data-mi="${a}">${t}</button>`, o = opened(i), pk = i.status === "parked";
  menu.setAttribute("aria-label", sheet === "park" ? "Park " + ref(i) : sheet === "wait" ? "Waiting on someone else" : "Actions for " + ref(i));
  if (sheet === "park") menu.innerHTML = `<p class="menu-title">Park ${ref(i)}</p>` + WHEN().map(([at, u, t]) => `<button type="button" data-park="${u ? at : ""}">${t}<span class="pk-at">${at}</span></button>`).join("") + `<form class="pk-pick" data-pick><label>Pick a time <input type="datetime-local" name="at" required></label><button class="primary">Park until then</button></form><button type="button" class="cancel" data-mi="cancel">Cancel</button>`;
  else if (sheet === "wait") menu.innerHTML = `<form class="wait-form" data-wait><p class="menu-title">Waiting on someone else</p><label>Who <input name="who" required maxlength="40" placeholder="a role or a person" autocomplete="off"></label><label>Check again <select name="when"><option value="">none</option><option>in 2 days</option><option>in 1 week</option></select></label><div class="buttons"><button class="primary">Mark as waiting</button><button type="button" class="cancel" data-mi="cancel">Cancel</button></div></form>`;
  else menu.innerHTML = `<p class="menu-title">${ref(i)} ${esc(i.title)}</p>${o || (pk && !i.pend) ? b("valid", "Still valid?", "recheck-mi") : ""}${b("compose", "Add a comment", "ask-act")}${b("link", "Copy link")}${o ? b("pin", i.pinned ? "Unpin" : "Pin") : ""}${b("undolast", "Undo last action")}${pk && !i.pend ? b("unpark", "Bring back") : ""}${o && !i.waiting ? b("sheet-park", "Park until…", "park-until-open") : ""}${o ? (i.waiting ? b("nowait", "No longer waiting") : b("sheet-wait", "Not mine to clear…", "wait-open")) : ""}${["approval", "choice"].includes(i.kind) && o ? b("close", "Close without answering", "danger") : ""}`;
}
function place() {                                       // next to the button it was opened from
  if (isPhone() || menu.classList.contains("park-sheet")) { menu.style.cssText = ""; return; }
  const b = $("[data-from]") || $(`[data-menu="${menuId}"]`); if (!b) return;
  const r = b.getBoundingClientRect(), h = menu.offsetHeight, w = menu.offsetWidth;
  Object.assign(menu.style, { position: "fixed", margin: "0", right: "auto", bottom: "auto", left: Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + "px", top: Math.max(8, r.bottom + h + 8 > innerHeight ? r.top - h - 4 : r.bottom + 4) + "px" });
}
const inMenu = () => $$("button, input, select", menu).filter(e => e.offsetWidth);
const openMenu = i => { const b = (!isPhone() && $(`#pane [data-menu="${i.id}"]`)) || $(`[data-menu="${i.id}"]`); if (b) b.click(); };
menu.addEventListener("toggle", e => { menuOpen = e.newState === "open"; if (menuOpen) { place(); const f = inMenu()[0]; if (f && !menu.contains(document.activeElement)) f.focus({ preventScroll: true }); } else { $$("[data-from]").forEach(x => x.removeAttribute("data-from")); if (stale) render(); } });
const shut = () => { if (menu.matches(":popover-open")) menu.hidePopover(); menuOpen = false; };
menu.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; const i = item(menuId), a = b.dataset.mi;
  if ("park" in b.dataset) { shut(); return park(i, b.dataset.park); }
  if (!a) return;
  if (a.startsWith("sheet-")) { fillMenu(i, a.slice(6)); place(); inMenu()[0].focus({ preventScroll: true }); return; }
  shut(); if (a === "nowait") { i.waiting = null; log(i, "no longer waiting"); render(); } else if (a !== "cancel") act[a](i, b); else if (stale) render();
});
menu.addEventListener("keydown", e => { if (!["ArrowDown", "ArrowUp"].includes(e.key) || e.target.matches("input, select")) return; e.preventDefault(); const l = inMenu(), x = l.indexOf(document.activeElement); l[(x + (e.key === "ArrowDown" ? 1 : l.length - 1)) % l.length].focus(); });

/* ---------- events ---------- */
document.addEventListener("click", e => { const m = e.target.closest("[data-menu]"); if (m) { fillMenu(item(m.dataset.menu)); m.setAttribute("data-from", ""); } }, true);
document.addEventListener("click", e => {
  const s = e.target.closest("[data-sel]"); if (s) { e.preventDefault(); const id = +s.dataset.sel; if (isPhone() && item(id).pend) return; select(isPhone() && S.sel === id ? null : id); return; }
  const t = e.target.closest(".tabs button"); if (t) { if (t.value !== S.tab) S.items.forEach(i => { if (!i.busy) i.keep = false; }); S.tab = t.value; if (S.sel && !shown().some(i => i.id === S.sel)) S.sel = null; render(); return; }
  const th = e.target.closest("[data-theme-v]"); if (th) { theme(th.dataset.themeV); return; }
  const x = e.target.closest("[data-shut]"); if (x) { x.closest("dialog").close(); return; }
  if (e.target.matches("dialog")) { e.target.close(); return; }
  const b = e.target.closest("[data-act]"); if (b && !b.disabled) { e.preventDefault(); act[b.dataset.act](b.dataset.id ? item(b.dataset.id) : null, b); }
});
document.addEventListener("input", e => { const t = e.target, d = t.dataset;
  if (d.draft) { S.drafts[d.draft] = t.value; if (d.draft.startsWith("note")) { $$("[data-needs-note]").forEach(b => b.setAttribute("aria-disabled", !t.value.trim())); if (t.value.trim()) $$(".need-note").forEach(h => { h.hidden = true; }); } }
  if (d.mail) item(3).mail[d.mail] = t.value;
  if (t.name === "q") { S.q = t.value; render(); } });
document.addEventListener("change", e => { const t = e.target; if (t.closest("#filter-sheet") && t.name) { S[t.name] = t.value; render(); } });
document.addEventListener("toggle", e => { const k = e.target.dataset && e.target.dataset.open; if (!k || !!S.open[k] === e.target.open && k !== "quote") return; S.open[k] = e.target.open; if (k[0] === "h") render(); }, true);
document.addEventListener("submit", e => {
  e.preventDefault(); const f = e.target;
  if (f.dataset.send) { const t = $("textarea", f), v = t.value.trim(); if (!v) { t.focus(); return; } t.value = ""; comment(item(f.dataset.send), v, +f.dataset.reply || 0); }
  else if ("pick" in f.dataset) { const d = new Date(f.at.value), i = item(menuId); shut(); park(i, d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })); }
  else if ("wait" in f.dataset) { const i = item(menuId); i.waiting = { who: f.who.value.trim(), when: f.when.value }; log(i, "waiting on " + i.waiting.who); shut(); note(`${ref(i)} waits on ${i.waiting.who}`); render(); }
});
$("#clear").addEventListener("click", () => { S.agent = S.kind = S.sort = S.q = ""; $("#filters").reset(); if ($("#filter-sheet").open) $("#filter-sheet").close(); render(); });
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && (S.compose || S.replyTo)) { act.fold(); return; }
  const f = e.target.closest("input, textarea, select");
  if (f && f.closest(".comment-form") && e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); f.form.requestSubmit(); return; }
  if (document.body.dataset.page !== "inbox" || f || e.metaKey || e.ctrlKey || e.altKey || menuOpen || $("dialog[open]:modal") || $("[popover]:popover-open:not(.toast)")) return;
  const i = S.sel && item(S.sel), k = e.key.toLowerCase();
  if (k === "j" || k === "k") step(k === "j" ? 1 : -1); else if (k === "?") act.keys(); else if (k === "/" && !isPhone()) $(".search").focus();
  else if (!i) return; else if (/^[1-3]$/.test(k)) { if (i.opts[k]) answer(i, +k); if (i.status === "parked" && k === "1" && !i.pend) act.unpark(i); }
  else if (k === "a" && i.id < 3 && opened(i)) answer(i, 1); else if (k === "p") { if (opened(i) && !i.waiting) park(i); } else if (k === "m") openMenu(i); else if (k === "l") act.link(i); else if (k === "c") act.compose(i); else return;
  e.preventDefault();
});
function theme(v) { const r = document.documentElement; if (v === "system") r.removeAttribute("data-theme"); else r.dataset.theme = v; $$("[data-theme-v]").forEach(b => { if (b.dataset.themeV === v) b.setAttribute("aria-pressed", "true"); else b.removeAttribute("aria-pressed"); }); }
const wide = () => { document.documentElement.classList.toggle("kc-card", !isPhone()); if (!isPhone()) { S.compose = null; if (!S.sel) S.sel = shown()[0] ? shown()[0].id : null; } Object.keys(last).forEach(k => { if (k !== "#toast") delete last[k]; }); render(); };
narrow.addEventListener("change", wide); noSide.addEventListener("change", wide);
if (window.visualViewport) visualViewport.addEventListener("resize", () => { const v = visualViewport; document.documentElement.style.setProperty("--cmp-gap", Math.max(0, Math.round(innerHeight - v.height * v.scale - v.offsetTop)) + "px"); });

window.inbox = { $, $$, esc, ic, note, isPhone, count, narrow, redraw: () => { delete last[".st-hints"]; render(); } };
S = fresh();
const h = /^#c-([1-4])$/.exec(location.hash); if (h) S.sel = +h[1];
wide();
document.documentElement.classList.add("ready");
})();
