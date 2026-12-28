// The event diagram: draws the lines between the boxes, then follows one made-up event at a time.
{
  const find = (id) => document.getElementById(id);
  const map = document.querySelector(".map"), wires = map.querySelector(".wires");
  const events = [...map.querySelectorAll("button")], story = find("story"), pause = find("pause");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const names = ["Event", "Triage", "Agent", "Policy", "Result"];
  let current = events[0], shown = 0, timer, playing = false;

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
    for (let i = 1; i < shown; i++) line(path[i - 1], path[i], "lit");
  }

  // What the agent looks up before it works, and the layers of the policy check.
  function details(at) {
    if (at === 2) return current.dataset.prep.split("|");
    if (at === 3) return ["Rules of the model provider: fine", "Rules of the tool the agent runs in: fine", `Control’s policies: ${current.dataset.end === "ask" ? "ask first" : "go ahead"}`];
    return [];
  }

  function step() {
    const path = boxes(current), [what, why, work, rule] = current.dataset.story.split("|");
    const agent = path[2].querySelector("b").textContent;
    const texts = [what, `${agent}: ${why}`, work, rule, current.dataset.end === "ask" ? "One card on my phone" : "Done, with a report"];
    if (shown) line(path[shown - 1], path[shown], "lit");
    path[shown].classList.add("on");
    const item = document.createElement("li"), name = document.createElement("b"), text = document.createElement("span");
    name.textContent = names[shown];
    text.textContent = texts[shown];
    item.append(name, text);
    const more = details(shown);
    if (more.length) {
      const list = document.createElement("ul");
      for (const line of more) list.append(Object.assign(document.createElement("li"), { textContent: line }));
      item.append(list);
    }
    story.append(item);
    shown++;
  }

  function start(event) {
    clearTimeout(timer);
    for (const box of map.querySelectorAll(".on")) box.classList.remove("on");
    for (const box of events) box.setAttribute("aria-pressed", box === event);
    current = event;
    shown = 0;
    story.replaceChildren();
    draw();
    if (still.matches) while (shown < names.length) step();
    else next();
  }

  function next() {
    if (shown < names.length) {
      step();
      timer = setTimeout(next, 900 + 450 * details(shown - 1).length);
    } else if (playing) {
      timer = setTimeout(() => start(events[(events.indexOf(current) + 1) % events.length]), 2200);
    }
  }

  function play(on) {
    playing = on;
    pause.textContent = on ? "Pause" : "Play";
  }

  for (const event of events) {
    event.disabled = false;
    event.addEventListener("click", () => {
      play(false);
      story.setAttribute("aria-live", "polite");
      start(event);
    });
  }
  pause.addEventListener("click", () => {
    play(!playing);
    clearTimeout(timer);
    story.removeAttribute("aria-live");
    if (playing) shown < names.length ? next() : start(events[(events.indexOf(current) + 1) % events.length]);
  });
  story.hidden = find("play").hidden = false;
  pause.hidden = still.matches;
  new ResizeObserver(draw).observe(map);
  if (still.matches) start(current);
  else new IntersectionObserver((entries, watcher) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    watcher.disconnect();
    if (shown) return;
    play(true);
    start(current);
  }, { threshold: 0.3 }).observe(map);
}
