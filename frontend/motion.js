// holdfast / landing motion
// Pixel illustrations, the loop dial turning with scroll, the steps slider and scroll reveals.

const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// X = on, H = highlight, . = faint grid cell, space = empty
const ART = {
  score: [
    "...........",
    ".........H.",
    ".........H.",
    ".......X.H.",
    ".......X.H.",
    ".....X.X.H.",
    "...X.X.X.H.",
    ".X.X.X.X.H.",
    "XXXXXXXXXXX",
  ],
  tier: [
    "....HHH....",
    "...H...H...",
    "...........",
    "..XXXXXXX..",
    ".X.......X.",
    "...........",
    ".XXXXXXXXX.",
    "X.........X",
    "...........",
  ],
  yield: [
    "...XXXXX...",
    "..X.....X..",
    ".X.......X.",
    ".X...H...X.",
    ".X..HHH..X.",
    ".X...H...X.",
    ".X.......XH",
    "..X.....XHH",
    "...XXXXX.H.",
  ],
  sub: [
    "XXXXXXXXXXX",
    "X.........X",
    "X....H....X",
    "X....H....X",
    "X..HHHHH..X",
    "X....H....X",
    "X....H....X",
    "X.........X",
    "XXXXXXXXXXX",
  ],
  claim: [
    ".....H.....",
    ".....H.....",
    ".....H.....",
    "...H.H.H...",
    "....HHH....",
    ".....H.....",
    "X.........X",
    "X.........X",
    "XXXXXXXXXXX",
  ],
};

function pixelArt() {
  const build = (el, rows) => {
    const g = document.createElement("div");
    g.className = "pix";
    g.style.gridTemplateColumns = `repeat(${rows[0].length}, auto)`;
    const cells = [];
    rows.forEach((row) => [...row].forEach((ch) => {
      const i = document.createElement("i");
      i.dataset.k = ch;
      if (ch === ".") i.className = "dim";
      g.appendChild(i);
      if (ch === "X" || ch === "H") cells.push(i);
    }));
    el.appendChild(g);
    return cells;
  };
  const light = (cells) => cells.forEach((c, n) => {
    const on = () => c.classList.add(c.dataset.k === "H" ? "hl" : "on");
    if (reduce) on(); else setTimeout(on, n * 18);
  });
  const all = [];
  document.querySelectorAll("[data-pix]").forEach((el) => {
    const rows = ART[el.dataset.pix];
    if (rows) all.push([el, build(el, rows)]);
  });
  // Decorative scattered pixels in the hero
  document.querySelectorAll(".pixels").forEach((el, k) => {
    const cols = k === 0 ? 4 : 5, rows = k === 0 ? 6 : 3;
    el.style.gridTemplateColumns = `repeat(${cols}, 14px)`;
    for (let i = 0; i < cols * rows; i++) {
      const c = document.createElement("i");
      c.style.opacity = Math.random() < 0.45 ? (0.15 + Math.random() * 0.75).toFixed(2) : "0";
      el.appendChild(c);
    }
  });
  if (!("IntersectionObserver" in window) || reduce) { all.forEach(([, c]) => light(c)); return; }
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    const hit = all.find(([el]) => el === e.target);
    if (hit) light(hit[1]);
    io.unobserve(e.target);
  }), { threshold: 0.4 });
  all.forEach(([el]) => io.observe(el));
}

function dial() {
  const d = document.querySelector(".dial");
  if (!d) return;
  const rot = d.querySelector(".dial-rot");
  const ticks = d.querySelector(".dial-ticks");
  const ns = "http://www.w3.org/2000/svg";
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    const r1 = 270, r2 = i % 10 === 0 ? 288 : 278;
    const l = document.createElementNS(ns, "line");
    l.setAttribute("x1", 300 + r1 * Math.cos(a)); l.setAttribute("y1", 300 + r1 * Math.sin(a));
    l.setAttribute("x2", 300 + r2 * Math.cos(a)); l.setAttribute("y2", 300 + r2 * Math.sin(a));
    ticks.appendChild(l);
  }
  if (reduce) return;
  let busy = false;
  const update = () => {
    const r = d.getBoundingClientRect();
    const p = (window.innerHeight - r.top) / (window.innerHeight + r.height);
    rot.style.transform = `rotate(${(p * 220 - 60).toFixed(2)}deg)`;
    ticks.style.transform = `rotate(${(-p * 90).toFixed(2)}deg)`;
    busy = false;
  };
  window.addEventListener("scroll", () => { if (!busy) { busy = true; requestAnimationFrame(update); } }, { passive: true });
  update();
}

function slider() {
  const track = document.querySelector(".track");
  if (!track) return;
  document.querySelectorAll(".sbtn").forEach((b) => b.addEventListener("click", () => {
    const card = track.querySelector(".scard");
    const step = card ? card.getBoundingClientRect().width + 14 : 320;
    track.scrollBy({ left: Number(b.dataset.dir) * step, behavior: reduce ? "auto" : "smooth" });
  }));
}

function reveal() {
  if (reduce || !("IntersectionObserver" in window)) return;
  const sel = ".st-big, .st-foot, .ft-head > *, .fcard, .steps-head, .scard, .rcard, .foot-top > *";
  const els = Array.from(document.querySelectorAll(sel));
  els.forEach((el) => {
    const group = Array.from(el.parentElement.children).filter((x) => x.matches(sel));
    el.style.setProperty("--d", `${Math.min(group.indexOf(el), 6) * 80}ms`);
    el.classList.add("rv");
  });
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }), { rootMargin: "0px 0px -6% 0px" });
  els.forEach((el) => io.observe(el));
}

pixelArt();
dial();
slider();
reveal();
