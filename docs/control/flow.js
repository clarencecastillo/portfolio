// The event diagram: draws the lines between the boxes, then follows one made-up event at a time.
{
  const find = (id) => document.getElementById(id);
  const map = document.querySelector(".map"), wires = map.querySelector(".wires"), story = find("story");
  const events = [...map.querySelectorAll("button")], names = ["Event", "Triage", "Agent", "Policy", "Result"];
  let current = events[0], touched = false, starts = [], parts = [], lit = [];

  const boxes = (event) => [event, find("triage"), find(`to-${event.dataset.to}`), find("policy"), find(`end-${event.dataset.end}`)];

  function line(from, to, className) {
    const home = map.getBoundingClientRect(), a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    const across = b.left >= a.right;
    const [x1, y1, x2, y2] = across
      ? [a.right, a.top + a.height / 2, b.left, b.top + b.height / 2]
      : [a.left + a.width / 2, a.bottom, b.left + b.width / 2, b.top];
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    const at = (x, y) => `${(x - home.left).toFixed(1)} ${(y - home.top).toFixed(1)}`;
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    path.setAttribute("d", across ? `M${at(x1, y1)}C${at(mx, y1)} ${at(mx, y2)} ${at(x2, y2)}` : `M${at(x1, y1)}C${at(x1, my)} ${at(x2, my)} ${at(x2, y2)}`);
    path.setAttribute("pathLength", "1");
    path.setAttribute("class", className);
    wires.append(path);
    return path;
  }

  function draw() {
    wires.replaceChildren();
    for (const event of events) line(event, find("triage"), "");
    for (const agent of map.querySelectorAll("[id^=to-]")) {
      line(find("triage"), agent, "");
      line(agent, find("policy"), "");
    }
    for (const end of map.querySelectorAll("[id^=end-]")) line(find("policy"), end, "");
    const path = boxes(current);
    lit = path.slice(1).map((box, i) => line(path[i], box, "lit"));
    if (starts.length) show(shown);
  }

  // What the agent looks up before it works, and the layers of the policy check.
  function details(at) {
    if (at === 2) return current.dataset.prep.split("|");
    if (at === 3) return [`Control’s policies: ${current.dataset.end === "ask" ? "ask first" : "go ahead"}`, "Rules it reads and tool settings: fine", "Model’s own rules: fine"];
    return [];
  }

  let shown = 0;
  function show(time) {
    shown = time;
    const path = boxes(current);
    starts.forEach((start, i) => {
      path[i].classList.toggle("on", time >= start);
      if (i) lit[i - 1].classList.toggle("go", time >= start);
    });
    for (const [start, item] of parts) item.classList.toggle("go", time >= start);
  }

  function load(event) {
    for (const box of map.querySelectorAll(".on")) box.classList.remove("on");
    for (const box of events) box.setAttribute("aria-pressed", box === event);
    current = event;
    const [what, why, work, rule] = event.dataset.story.split("|");
    const agent = boxes(event)[2].querySelector("b").textContent;
    const texts = [what, `${agent}: ${why}`, work, rule, event.dataset.end === "ask" ? "One card on my phone" : "Done, with a report"];
    let time = 0;
    starts = []; parts = [];
    story.replaceChildren(...texts.map((words, i) => {
      const item = document.createElement("li"), name = document.createElement("b"), text = document.createElement("span");
      name.textContent = names[i];
      text.textContent = words;
      item.append(name, text);
      starts.push(time);
      parts.push([time, item]);
      const more = details(i);
      if (more.length) {
        const list = document.createElement("ul");
        more.forEach((words, j) => {
          const entry = Object.assign(document.createElement("li"), { textContent: words });
          parts.push([time + 700 * (j + 1), entry]);
          list.append(entry);
        });
        item.append(list);
      }
      time += 1300 + 700 * more.length;
      return item;
    }));
    draw();
    control.load(starts, texts, time + 900);
  }

  const control = player(find("play"), show, () => {
    if (touched) return;
    load(events[(events.indexOf(current) + 1) % events.length]);
    control.play();
  });
  for (const type of ["pointerdown", "keydown", "input"]) find("play").addEventListener(type, () => { touched = true; });
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  for (const event of events) {
    event.disabled = false;
    event.addEventListener("click", () => {
      touched = true;
      load(event);
      if (still.matches) control.end(); else control.play();
    });
  }
  story.hidden = false;
  load(current);
  new ResizeObserver(draw).observe(map);
  whenSeen(map, () => { if (!touched) control.play(); }, () => control.end());
}
