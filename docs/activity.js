// Point at a square to see its day's counts in the line below; click or tap to keep them, once more to let go.
const activity = document.querySelector(".activity");
const note = activity.querySelector(".note");
const grids = [...activity.querySelectorAll(".grid")].map(svg => {
  const mark = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  mark.setAttribute("class", "mark");
  mark.setAttribute("width", 12);
  mark.setAttribute("height", 12);
  const shades = [...svg.querySelectorAll("path")];
  svg.append(mark);
  svg.setAttribute("tabindex", 0);
  return { svg, mark, shades, days: svg.dataset.days.split(",") };
});
const last = grids[0].days.length - 1;
const first = Number(grids[0].svg.dataset.first);
const weeks = grids[0].svg.viewBox.baseVal.width / 10;
const end = Date.parse(note.dataset.end);
let kept = null;
let shown = null;

function show(i) {
  if (i === shown) return;
  shown = i;
  activity.classList.toggle("picked", i !== null);
  if (i === null) return;
  const x = Math.floor(i / 7) * 10, y = i % 7 * 10;
  for (const { mark, shades } of grids) {
    const shade = shades.find(path => path.getAttribute("d").includes(`M${x} ${y}h`));
    mark.setAttribute("class", `mark ${shade.getAttribute("class")}`);
    mark.setAttribute("x", x - 2);
    mark.setAttribute("y", y - 2);
  }
  const date = new Date(end - (last - i) * 864e5).toLocaleDateString("en-GB",
    { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" }).replace(",", "");
  const [github, tokens] = grids.map(grid => grid.days[i]);
  note.lastElementChild.textContent = `${date}: ${github || "no"} GitHub contribution${github === "1" ? "" : "s"}, ` +
    (tokens === "" ? "no AI token count" : tokens === "0" ? "under 1\u00a0million AI tokens" : `${tokens}\u00a0million AI tokens`);
}

function at(svg, event) {
  const area = svg.getBoundingClientRect();
  const week = Math.min(Math.floor(weeks), Math.max(0, Math.floor((event.clientX - area.left) / area.width * weeks)));
  const day = Math.min(6, Math.max(0, Math.floor((event.clientY - area.top) / area.height * 6.8)));
  const i = week * 7 + day;
  return i >= first && i <= last ? i : null;
}

const steps = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 };
for (const { svg } of grids) {
  svg.addEventListener("pointermove", event => { if (event.pointerType === "mouse") show(at(svg, event) ?? kept); });
  svg.addEventListener("pointerleave", () => show(kept));
  svg.addEventListener("click", event => {
    const day = at(svg, event);
    kept = day === kept ? null : day;
    show(kept);
  });
  svg.addEventListener("keydown", event => {
    if (event.key === "Escape") kept = null;
    else if (event.key in steps) kept = kept === null ? last : Math.min(last, Math.max(first, kept + steps[event.key]));
    else return;
    event.preventDefault();
    show(kept);
  });
}
