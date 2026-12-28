// "How the parts fit": plays one route over the map (wide screens) or down its list of steps (small ones).
{
  const map = document.getElementById("arch"), wires = map.querySelector(".wires"), caption = document.getElementById("caption");
  const routes = [...document.querySelectorAll(".route")], picks = document.getElementById("picks");
  const box = (name) => document.getElementById(`m-${name}`);
  const hosts = ["events", "control", "mac", "cloud", "work"].map((name) => document.getElementById(`h-${name}`));
  let current, steps = [], lines = [], shown = 0;

  const PACE = 2100;
  const column = (item) => (item.id === "m-me" ? 0 : hosts.indexOf(item.closest(".host")));
  const low = (item) => Boolean(item.closest(".low"));

  // The corners of a line from one box to the next. Lines run in the gaps between the places, never over a box.
  function corners(a, b, k) {
    const home = map.getBoundingClientRect();
    const rect = (item) => { const r = item.getBoundingClientRect(); return { l: r.left - home.left, r: r.right - home.left, t: r.top - home.top, b: r.bottom - home.top, x: r.left - home.left + r.width / 2, y: r.top - home.top + r.height / 2 }; };
    const [events, control, mac, cloud, work] = hosts.map(rect), A = rect(a), B = rect(b);
    const shift = ((k % 3) - 1) * 8;
    const gap = [(events.r + control.l) / 2 + shift, (control.r + mac.l) / 2 + shift, (mac.r + cloud.l) / 2 + shift / 1.5];
    const across = (Math.max(control.b, rect(box("me")).b) + work.t) / 2 + shift, below = work.b + 14;
    const beside = (item) => { const c = column(item); return c === 0 ? 0 : c === 3 ? 2 : 1; };  // the gap a box opens to
    const side = (R, x) => (x > R.x ? [R.r, R.y] : [R.l, R.y]);
    const free = (item) => item.id === "m-me" || item.id === "m-cards";                          // nothing under it
    if (low(a) && low(b)) {
      if (a.nextElementSibling === b) return [[A.r, A.y], [B.l, B.y]];
      return [[A.x, A.b], [A.x, below], [B.x, below], [B.x, B.b]];
    }
    if (low(b)) {
      if (free(a)) return Math.abs(A.x - B.x) < 40 ? [[B.x, A.b], [B.x, B.t]] : [[A.x, A.b], [A.x, across], [B.x, across], [B.x, B.t]];
      const x = gap[beside(a)];
      return [side(A, x), [x, A.y], [x, across], [B.x, across], [B.x, B.t]];
    }
    if (low(a)) {
      if (free(b)) return [[A.x, A.t], [A.x, across], [B.x, across], [B.x, B.b]];
      const x = gap[beside(b)];
      return [[A.x, A.t], [A.x, across], [x, across], [x, B.y], side(B, x)];
    }
    const from = column(a), to = column(b);
    if (from === to) {
      if (a.nextElementSibling === b) return [[A.x, A.b], [B.x, B.t]];
      if (b.nextElementSibling === a) return [[A.x, A.t], [B.x, B.b]];
      const x = gap[beside(a)];
      return [side(A, x), [x, A.y], [x, B.y], side(B, x)];
    }
    if (Math.abs(from - to) === 1) {
      const x = gap[Math.min(from, to)];
      return [side(A, x), [x, A.y], [x, B.y], side(B, x)];
    }
    const out = gap[from < to ? from : from - 1], into = gap[from < to ? to - 1 : to];
    return [side(A, out), [out, A.y], [out, across], [into, across], [into, B.y], side(B, into)];
  }

  function draw() {
    for (const line of lines) line.remove();
    lines = [];
    if (!map.offsetParent || getComputedStyle(wires).display === "none") return;
    lines = steps.slice(1).map((step, i) => {
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      const points = corners(box(steps[i].dataset.at), box(step.dataset.at), i);
      const last = points.at(-1), before = points.at(-2), dx = Math.sign(last[0] - before[0]), dy = Math.sign(last[1] - before[1]);
      points[points.length - 1] = [last[0] - 3 * (Math.abs(last[0] - before[0]) > 1 ? dx : 0), last[1] - 3 * (Math.abs(last[1] - before[1]) > 1 ? dy : 0)];
      path.setAttribute("d", "M" + points.map((point) => point.map((n) => n.toFixed(1)).join(" ")).join("L"));
      path.setAttribute("marker-end", "url(#tip)");
      wires.append(path);
      return path;
    });
    show(shown);
  }

  function show(time) {
    shown = time;
    const at = Math.min(steps.length - 1, Math.floor(time / PACE)), numbers = new Map();
    steps.forEach((step, i) => {
      step.classList.toggle("on", i <= at);
      step.classList.toggle("now", i === at);
      if (i <= at) numbers.set(step.dataset.at, [...(numbers.get(step.dataset.at) || []), i + 1]);
    });
    lines.forEach((line, i) => { line.classList.toggle("go", i < at); line.classList.toggle("last", i === at - 1); });
    for (const item of map.querySelectorAll(".box")) {
      const mine = numbers.get(item.id.slice(2)), badge = item.querySelector(".n");
      item.classList.toggle("on", Boolean(mine));
      item.classList.toggle("now", item === box(steps[at].dataset.at));
      if (!mine) badge?.remove();
      else {
        const label = badge || item.appendChild(Object.assign(document.createElement("i"), { className: "n" }));
        if (label.textContent !== mine.join(" + ")) label.textContent = mine.join(" + ");
      }
    }
    const words = `${at + 1} of ${steps.length}`;
    if (caption.firstChild.textContent !== words || caption.dataset.route !== current.id) {
      caption.dataset.route = current.id;
      caption.firstChild.textContent = words;
      caption.lastChild.textContent = steps[at].querySelector("span").textContent;
    }
  }

  function load(route) {
    current = route;
    for (const other of routes) other.hidden = other !== route;
    for (const button of picks.children) button.setAttribute("aria-pressed", button.value === route.id);
    steps = [...route.querySelectorAll("li")];
    shown = 0;
    control.load(steps.map((_, i) => i * PACE), steps.map((step) => step.querySelector("span").textContent), steps.length * PACE);
    draw();
  }

  const control = player(document.getElementById("run"), show);
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let touched = false;
  for (const route of routes) {
    const button = Object.assign(document.createElement("button"), { type: "button", value: route.id, textContent: route.querySelector("h3").textContent });
    button.addEventListener("click", () => {
      touched = true;
      load(route);
      if (still.matches) control.end(); else control.play();
    });
    picks.append(button);
  }
  for (const type of ["pointerdown", "keydown", "input"]) document.getElementById("run").addEventListener(type, () => { touched = true; });
  document.getElementById("parts-section").classList.add("live");
  picks.hidden = caption.hidden = false;
  load(routes[0]);
  new ResizeObserver(draw).observe(map);
  whenSeen(picks, () => { if (!touched) control.play(); }, () => control.end());
}
