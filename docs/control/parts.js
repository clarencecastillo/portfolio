// The architecture diagram: numbers the boxes one made-up request passes through, and tells what happens at each.
{
  const arch = document.querySelector(".arch"), trace = document.getElementById("trace"), routes = document.getElementById("routes");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const buttons = [...routes.querySelectorAll("button")];
  let timer;

  function light(box, number) {
    let badge = box.querySelector(".n");
    if (!badge) {
      badge = document.createElement("span");
      badge.className = "n";
      badge.setAttribute("aria-hidden", "true");
      box.append(badge);
    }
    badge.textContent += badge.textContent ? ` · ${number}` : number;
    box.classList.add("on");
  }

  // The text shows at once, so nothing below it moves; only the boxes light one by one.
  function follow(button, moving) {
    clearTimeout(timer);
    for (const box of arch.querySelectorAll(".on")) box.classList.remove("on");
    for (const badge of arch.querySelectorAll(".n")) badge.remove();
    for (const other of buttons) other.setAttribute("aria-pressed", other === button);
    const rows = [...document.getElementById(button.dataset.route).content.children];
    const boxes = rows.map((row) => document.getElementById(`p-${row.dataset.at}`));
    trace.replaceChildren(...rows.map((row, i) => {
      const item = document.createElement("li"), name = document.createElement("b"), text = document.createElement("span");
      name.textContent = `${i + 1}. ${boxes[i].querySelector("b").textContent}`;
      text.textContent = row.textContent;
      item.append(name, text);
      return item;
    }));
    let done = 0;
    const next = () => {
      light(boxes[done], ++done);
      if (done < boxes.length) moving ? timer = setTimeout(next, 700) : next();
    };
    next();
  }

  for (const button of buttons) button.addEventListener("click", () => {
    trace.setAttribute("aria-live", "polite");
    follow(button, !still.matches);
  });
  routes.hidden = trace.hidden = false;
  follow(buttons[0], false);
}
