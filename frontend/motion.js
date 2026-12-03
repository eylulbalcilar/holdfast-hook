// holdfast / landing motion
// Feature tabs, the reasons card stack, the loop dial turning with scroll, and scroll reveals.

const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function tabs() {
  const btns = Array.from(document.querySelectorAll(".tabs button"));
  const panes = Array.from(document.querySelectorAll(".pane"));
  const bar = document.querySelector(".glow-bar i");
  const label = document.querySelector(".glow span:first-child");
  const val = document.querySelector(".glow-v");
  const GLOW = [
    { l: "Score", w: 62, v: "62% to Gold" },
    { l: "Tier", w: 66, v: "Silver, 2 of 3" },
    { l: "Capture", w: 45, v: "15% × 1.27" },
    { l: "IL arm", w: 30, v: "30% of the pool" },
  ];
  const show = (i) => {
    btns.forEach((b, j) => b.setAttribute("aria-selected", String(i === j)));
    panes.forEach((p, j) => p.classList.toggle("is-on", i === j));
    if (bar) bar.style.width = GLOW[i].w + "%";
    if (label) label.textContent = GLOW[i].l;
    if (val) val.textContent = GLOW[i].v;
  };
  btns.forEach((b, i) => b.addEventListener("click", () => show(i)));
}

function stack() {
  const cards = Array.from(document.querySelectorAll(".scard"));
  const out = document.querySelector("[data-i]");
  if (!cards.length) return;
  let cur = 0;
  const n = cards.length;
  const layout = () => {
    cards.forEach((c, i) => {
      const k = (i - cur + n) % n;
      c.style.transform = `translate(${k * 14}px, ${-k * 14}px) scale(${1 - k * 0.04})`;
      c.style.opacity = k < 3 ? String(1 - k * 0.28) : "0";
      c.style.zIndex = String(n - k);
      c.setAttribute("aria-hidden", String(k !== 0));
    });
    if (out) out.textContent = String(cur + 1);
  };
  document.querySelectorAll(".arrows button").forEach((b) => b.addEventListener("click", () => {
    cur = (cur + Number(b.dataset.dir) + n) % n;
    layout();
  }));
  layout();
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

function reveal() {
  if (reduce || !("IntersectionObserver" in window)) return;
  const sel = ".pf-r h2, .panel, .why-l, .stack, .swapw, .rw-r, .tiers-head, .tcard, .ft-top";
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

tabs();
stack();
dial();
reveal();
