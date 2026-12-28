// A play button and a bar to drag, for a diagram that is drawn from a time in milliseconds.
// player(root, show, ended): show(time) draws that moment, ended() runs when it has played to the end by itself.
function player(root, show, ended = () => {}) {
  const button = root.querySelector("button"), bar = root.querySelector("input"), ticks = root.querySelector(".ticks");
  let starts = [0], names = [""], total = 1, now = 0, playing = false, last = 0;

  function seek(time) {
    now = Math.max(0, Math.min(total, time));
    const step = starts.filter((start) => start <= now).length;
    bar.value = now;
    bar.style.setProperty("--at", `${(100 * now) / total}%`);
    bar.setAttribute("aria-valuetext", `Step ${step} of ${starts.length}: ${names[step - 1]}`);
    show(now);
  }
  function label() {
    button.setAttribute("aria-label", playing ? "Pause" : "Play");
    button.classList.toggle("playing", playing);
  }
  function tick(time) {
    if (!playing) return;
    seek(now + Math.min(time - last, 100));
    last = time;
    if (now >= total) { pause(); ended(); }
    else requestAnimationFrame(tick);
  }
  function play() {
    if (playing) return;
    if (now >= total) seek(0);
    playing = true;
    last = performance.now();
    label();
    requestAnimationFrame(tick);
  }
  function pause() { playing = false; label(); }
  function load(newStarts, newNames, newTotal) {
    starts = newStarts; names = newNames; total = newTotal;
    bar.max = total;
    ticks.replaceChildren(...starts.slice(1).map((start) => {
      const mark = document.createElement("i");
      mark.style.left = `${(100 * start) / total}%`;
      return mark;
    }));
    seek(0);
  }

  button.addEventListener("click", () => (playing ? pause() : play()));
  bar.addEventListener("input", () => { pause(); seek(Number(bar.value)); });
  bar.addEventListener("keydown", (event) => {  // the arrow keys go from step to step
    const next = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (!next) return;
    event.preventDefault();
    pause();
    seek(next > 0 ? starts.find((start) => start > now) ?? total : starts.filter((start) => start < now - 50).pop() ?? 0);
  });
  root.hidden = false;
  label();
  return { load, seek, play, pause, end: () => seek(total) };
}

// Starts a diagram the first time it is on screen. With reduced motion it shows the finished picture instead.
function whenSeen(element, start, finished) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return finished();
  new IntersectionObserver((entries, watcher) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    watcher.disconnect();
    start();
  }, { threshold: 0.3 }).observe(element);
}
