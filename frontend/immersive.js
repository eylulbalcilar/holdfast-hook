// holdfast / landing motion
// Kelp field, volatility strip, scroll reveals and a small cursor parallax on the hero mark.
// Everything here is decorative; the page reads fine without it.

const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const DPR = Math.min(window.devicePixelRatio || 1, 2);
const INK = "#282d3a";
const KHAKI = "#8b7553";
const CREAM = "#f3efe6";

function fitCanvas(canvas) {
  const r = canvas.getBoundingClientRect();
  canvas.width = Math.max(1, Math.round(r.width * DPR));
  canvas.height = Math.max(1, Math.round(r.height * DPR));
  const ctx = canvas.getContext("2d");
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  return { w: r.width, h: r.height, ctx };
}

// Run the loop only while the element is on screen.
function onScreen(el) {
  let visible = false;
  if (!("IntersectionObserver" in window)) return () => true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(el);
  return () => visible;
}

function gauss() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/* ---------- Kelp field ---------- */
// Blades sway on their own, lean away from the cursor and catch a gust when the page scrolls.
function kelpField() {
  const wrap = document.querySelector(".field");
  if (!wrap) return;
  const canvas = wrap.querySelector("canvas");
  const visible = onScreen(wrap);
  let W = 0, H = 0, ctx, blades = [];
  let gust = 0, lastScroll = window.scrollY;
  const mouse = { x: -1e4, active: false };

  function build() {
    ({ w: W, h: H, ctx } = fitCanvas(canvas));
    const n = Math.floor(W / 5);
    blades = [];
    for (let i = 0; i < n; i++) {
      const tall = Math.random();
      blades.push({
        x: (i + Math.random() * 0.8) * (W / n),
        h: H * (0.3 + 0.62 * tall * tall),
        ph: Math.random() * Math.PI * 2,
        sp: 0.5 + Math.random() * 0.9,
        w: 0.7 + Math.random() * 1.5,
        dark: Math.random() < 0.2,
        a: 0.45 + Math.random() * 0.45,
        off: 0,
        v: 0,
      });
    }
  }

  function draw(time) {
    ctx.clearRect(0, 0, W, H);
    for (const b of blades) {
      let target = gust;
      if (mouse.active) {
        const dx = b.x - mouse.x;
        const ad = Math.abs(dx);
        if (ad < 180) target += Math.sign(dx || 1) * Math.pow(1 - ad / 180, 1.5) * 80;
      }
      b.v += (target - b.off) * 0.05;
      b.v *= 0.86;
      b.off += b.v;

      const sway = Math.sin(time * b.sp + b.x * 0.012 + b.ph) * (5 + b.h * 0.05)
                 + Math.sin(time * 0.35 + b.x * 0.004) * 10;
      const bend = sway + b.off;
      const tipX = b.x + bend;
      const tipY = H - b.h + Math.min(b.h * 0.4, Math.abs(bend) * 0.3);
      const cx = b.x + bend * 0.2;
      const cy = H - b.h * 0.5;

      ctx.beginPath();
      ctx.moveTo(b.x - b.w, H);
      ctx.quadraticCurveTo(cx - b.w * 0.4, cy, tipX, tipY);
      ctx.quadraticCurveTo(cx + b.w * 0.4, cy, b.x + b.w, H);
      ctx.closePath();
      ctx.globalAlpha = b.dark ? 0.9 : b.a;
      ctx.fillStyle = b.dark ? INK : KHAKI;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function frame(t) {
    if (visible()) {
      draw(t / 1000);
      gust *= 0.93;
    }
    requestAnimationFrame(frame);
  }

  window.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = e.clientX - r.left;
    mouse.active = e.clientY > r.top - 80 && e.clientY < r.bottom + 40;
  }, { passive: true });
  wrap.addEventListener("pointerleave", () => { mouse.active = false; });
  window.addEventListener("scroll", () => {
    const d = window.scrollY - lastScroll;
    lastScroll = window.scrollY;
    gust = Math.max(-45, Math.min(45, gust + d * 0.35));
  }, { passive: true });
  window.addEventListener("resize", () => { build(); if (reduce) draw(0); });

  build();
  if (reduce) draw(0);
  else requestAnimationFrame(frame);
}

/* ---------- Volatility strip ---------- */
// A mean-reverting price walk with calm and stormy regimes. The readout mirrors the hook's
// 1.0x to 1.5x volatility multiplier on fee capture, and whether the price sits inside the range.
function volatilityStrip() {
  const fig = document.querySelector(".vol");
  if (!fig) return;
  const canvas = fig.querySelector("canvas");
  const outMult = fig.querySelector("[data-mult]");
  const outState = fig.querySelector("[data-state]");
  const visible = onScreen(fig);
  const N = 220, RANGE = 4, SPAN = 13, STEP_MS = 60, PAD = 18;
  let W = 0, H = 0, ctx;
  let pts = [], price = 0, vol = 0.6, regime = 0, acc = 0, last = 0, count = 0;

  function step() {
    if (--regime <= 0) {
      const storm = Math.random() < 0.38;
      vol = storm ? 1.6 + Math.random() * 1.4 : 0.35 + Math.random() * 0.5;
      regime = (storm ? 40 : 70) + Math.random() * 90;
    }
    price += gauss() * vol * 0.8 - price * 0.02;
    price = Math.max(-SPAN + 1, Math.min(SPAN - 1, price));
    pts.push(price);
    count++;
    if (pts.length > N + 2) pts.shift();
  }

  function multiplier() {
    const k = Math.min(30, pts.length - 1);
    if (k < 2) return 1;
    let s = 0, s2 = 0;
    for (let i = pts.length - k; i < pts.length; i++) {
      const r = pts[i] - pts[i - 1];
      s += r; s2 += r * r;
    }
    const sd = Math.sqrt(Math.max(0, s2 / k - (s / k) ** 2));
    return 1 + Math.max(0, Math.min(1, (sd - 0.35) / 1.6)) * 0.5;
  }

  const yOf = (p) => H / 2 - (p / SPAN) * (H / 2 - 8);

  function draw(frac) {
    ctx.clearRect(0, 0, W, H);
    const dx = W / N;
    const shift = frac * dx;

    // Grid scrolls with the data
    ctx.strokeStyle = "rgba(243, 239, 230, 0.12)";
    ctx.lineWidth = 1;
    const gridOff = ((count + frac) * dx) % (dx * 20);
    for (let gx = W - PAD - gridOff; gx > 0; gx -= dx * 20) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
    }

    // LP range band
    const top = yOf(RANGE), bot = yOf(-RANGE);
    ctx.fillStyle = "rgba(243, 239, 230, 0.1)";
    ctx.fillRect(0, top, W, bot - top);
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = "rgba(243, 239, 230, 0.55)";
    ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(W, top); ctx.moveTo(0, bot); ctx.lineTo(W, bot); ctx.stroke();
    ctx.setLineDash([]);

    // Price line, ink where it leaves the range
    const x0 = W - PAD - (pts.length - 1) * dx - shift;
    ctx.lineWidth = 1.75;
    ctx.lineJoin = "round";
    for (let i = 1; i < pts.length; i++) {
      const out = Math.abs(pts[i]) > RANGE || Math.abs(pts[i - 1]) > RANGE;
      ctx.strokeStyle = out ? INK : CREAM;
      ctx.beginPath();
      ctx.moveTo(x0 + (i - 1) * dx, yOf(pts[i - 1]));
      ctx.lineTo(x0 + i * dx, yOf(pts[i]));
      ctx.stroke();
    }

    // Head
    const hx = x0 + (pts.length - 1) * dx, hy = yOf(pts[pts.length - 1]);
    const outside = Math.abs(pts[pts.length - 1]) > RANGE;
    ctx.fillStyle = outside ? INK : CREAM;
    ctx.beginPath(); ctx.arc(hx, hy, 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = outside ? "rgba(40, 45, 58, 0.35)" : "rgba(243, 239, 230, 0.35)";
    ctx.beginPath(); ctx.arc(hx, hy, 10, 0, Math.PI * 2); ctx.stroke();

    if (outMult) outMult.textContent = multiplier().toFixed(2) + "×";
    if (outState) {
      outState.textContent = outside ? "Out of range" : "In range";
      outState.classList.toggle("is-out", outside);
    }
  }

  function frame(t) {
    if (visible()) {
      acc += Math.min(100, t - (last || t));
      while (acc >= STEP_MS) { step(); acc -= STEP_MS; }
      draw(acc / STEP_MS);
    }
    last = t;
    requestAnimationFrame(frame);
  }

  function build() { ({ w: W, h: H, ctx } = fitCanvas(canvas)); }
  window.addEventListener("resize", () => { build(); draw(0); });

  build();
  for (let i = 0; i < N; i++) step();
  draw(0);
  if (!reduce) requestAnimationFrame(frame);
}

/* ---------- Hero ---------- */
function heroTitle() {
  const title = document.querySelector(".hero-title");
  if (!title || reduce) return;
  const lines = title.innerHTML.split(/<br\s*\/?>/i);
  title.innerHTML = lines
    .map((l, i) => `<span class="ln"><span style="animation-delay:${120 + i * 110}ms">${l.trim()}</span></span>`)
    .join("");
  title.classList.add("is-split");
}

function heroParallax() {
  const art = document.querySelector(".hero-art");
  if (!art || reduce) return;
  const dot = art.querySelector("circle");
  const bars = art.querySelectorAll("rect");
  let tx = 0, ty = 0, cx = 0, cy = 0;
  window.addEventListener("pointermove", (e) => {
    const r = art.getBoundingClientRect();
    const mx = (e.clientX - (r.left + r.width / 2)) / window.innerWidth;
    const my = (e.clientY - (r.top + r.height / 2)) / window.innerHeight;
    tx = Math.max(-1, Math.min(1, mx * 2)) * 6;
    ty = Math.max(-1, Math.min(1, my * 2)) * 10;
  }, { passive: true });
  (function loop() {
    cx += (tx - cx) * 0.08;
    cy += (ty - cy) * 0.08;
    dot.setAttribute("transform", `translate(${cx.toFixed(2)} ${cy.toFixed(2)})`);
    bars.forEach((b, i) => b.setAttribute("transform", `translate(${(-cx * 0.25 * (i ? 1 : -1)).toFixed(2)} 0)`));
    requestAnimationFrame(loop);
  })();
}

/* ---------- Scroll reveal ---------- */
function reveal() {
  if (reduce || !("IntersectionObserver" in window)) return;
  const sel = ".section-head h2, .section-head .lead, .note, .rule-grid article, .row, .steps li, .addr-table a, .flow, .vol";
  const els = Array.from(document.querySelectorAll(sel));
  els.forEach((el) => {
    const group = Array.from(el.parentElement.children).filter((x) => x.matches(sel));
    el.style.setProperty("--d", `${group.indexOf(el) * 80}ms`);
    el.classList.add("rv");
  });
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    });
  }, { rootMargin: "0px 0px -8% 0px" });
  els.forEach((el) => io.observe(el));
}

heroTitle();
heroParallax();
kelpField();
volatilityStrip();
reveal();
