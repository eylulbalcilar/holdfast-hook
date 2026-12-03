// holdfast / landing motion
// Hero: liquidity depth drawn as mint dot-matrix bars rising from the bottom, taller at the edges
// so the centre stays clear for the headline. The bars drift slowly like depth moving with price.
// Also the loop dial turning with scroll, and scroll reveals.

const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const DPR = Math.min(window.devicePixelRatio || 1, 2);
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

function depth() {
  const canvas = document.getElementById("depth");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  let W = 0, H = 0, cell = 8, visible = true;

  const size = () => {
    const r = canvas.getBoundingClientRect();
    W = r.width; H = r.height;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    cell = W < 700 ? 7 : 8;
  };

  const draw = (t) => {
    ctx.clearRect(0, 0, W, H);
    const cols = Math.ceil(W / cell), rows = Math.ceil(H / cell);
    const dot = cell * 0.42;
    for (let c = 0; c < cols; c++) {
      const x = c / cols;
      const edge = Math.abs(x - 0.5) * 2;
      const wave = 0.5 + 0.5 * Math.sin(x * 9 + t * 0.6) * Math.sin(x * 3.3 - t * 0.35);
      const h = H * (0.08 + 0.5 * Math.pow(edge, 1.7) + 0.07 * wave);
      const n = Math.floor(h / cell);
      for (let i = 0; i < n; i++) {
        const rel = i / Math.max(1, n);
        const thr = BAYER[(c % 4) + (i % 4) * 4];
        if (thr > 1 - rel * 0.92) continue;
        ctx.globalAlpha = 0.3 + 0.7 * (1 - rel);
        ctx.fillStyle = "#35d69d";
        ctx.fillRect(c * cell + (cell - dot) / 2, H - (i + 1) * cell + (cell - dot) / 2, dot, dot);
      }
    }
    // faint matrix texture
    ctx.globalAlpha = 0.05;
    ctx.fillStyle = "#f5f7f8";
    for (let c = 0; c < cols; c += 2) for (let r = 0; r < rows; r += 2) ctx.fillRect(c * cell + cell / 2 - 0.5, r * cell + cell / 2 - 0.5, 1, 1);
    ctx.globalAlpha = 1;
  };

  window.addEventListener("resize", () => { size(); draw(performance.now() / 1000); });
  if ("IntersectionObserver" in window) new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; }).observe(canvas);
  size();
  draw(0);
  if (reduce) return;
  let last = 0;
  (function frame(now) {
    if (visible && now - last > 33) { draw(now / 1000); last = now; }
    requestAnimationFrame(frame);
  })(0);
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
  const sel = ".f-row, .loyal-l, .gcard, .tile, .dial-h, .how h2, .tr, .end > *";
  const els = Array.from(document.querySelectorAll(sel));
  els.forEach((el) => {
    const group = Array.from(el.parentElement.children).filter((x) => x.matches(sel));
    el.style.setProperty("--d", `${Math.min(group.indexOf(el), 6) * 70}ms`);
    el.classList.add("rv");
  });
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }), { rootMargin: "0px 0px -6% 0px" });
  els.forEach((el) => io.observe(el));
}

depth();
dial();
reveal();
