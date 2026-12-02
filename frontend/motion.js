// holdfast / landing motion
//
// Liquidity landscape: every ridge is the pool's liquidity across price at one block. New blocks
// arrive at the front and older ones recede. Other LPs (ink) pull out when volatility rises and
// drift back when it calms; your position (khaki) stays put. The ink trail is the price path.
// Moving the cursor fast over the hero adds volatility.
//
// Also: statement words light up on scroll, sticky bar state, dock highlight, scroll reveals.

const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const DPR = Math.min(window.devicePixelRatio || 1, 2);
const INK = [40, 45, 58];
const LINEN = "#e9e8e1";
const KHAKI = "#8b7553";

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function gauss() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// Soft-edged range: concentrated liquidity is flat inside its ticks.
function plateau(x, lo, hi, edge) {
  const a = 1 / (1 + Math.exp(-(x - lo) / edge));
  const b = 1 / (1 + Math.exp(-(hi - x) / edge));
  return a * b;
}

/* ---------- Liquidity landscape ---------- */
function landscape() {
  const hero = document.querySelector(".hero");
  const canvas = document.querySelector(".terrain");
  if (!hero || !canvas) return;
  const ctx = canvas.getContext("2d");
  const outVol = document.querySelector('[data-t="vol"]');
  const outDepth = document.querySelector('[data-t="depth"]');

  const ROWS = 46, COLS = 150, TICK_MS = 95;
  const YOU = { lo: 0.44, hi: 0.6, amp: 0.55 };
  let W = 0, H = 0;
  let visible = true;

  const s = {
    price: 0.52, vel: 0, vol: 0.004, regime: 0, stir: 0, mult: 1,
    rets: [], mercs: [], rows: [], baseline: 1, norm: 1,
  };

  function newMerc(center, shown = 0) {
    const c = center + gauss() * 0.17;
    const half = 0.015 + Math.random() * 0.07;
    return { lo: c - half, hi: c + half, amp: 0.1 + Math.random() * 0.45, shown, leaving: false };
  }
  for (let i = 0; i < 38; i++) s.mercs.push(newMerc(0.5, 1));

  function profile() {
    const lp = new Float32Array(COLS);
    const you = new Float32Array(COLS);
    for (let i = 0; i < COLS; i++) {
      const x = i / (COLS - 1);
      let v = 0;
      for (const m of s.mercs) if (m.shown > 0.01) v += m.amp * m.shown * plateau(x, m.lo, m.hi, 0.006);
      lp[i] = v;
      you[i] = YOU.amp * plateau(x, YOU.lo, YOU.hi, 0.005);
    }
    return { lp, you, price: s.price };
  }

  function depthAtPrice(row) {
    const i = Math.round(clamp(row.price, 0, 1) * (COLS - 1));
    return row.lp[i] + row.you[i];
  }

  function tick() {
    // Volatility regimes plus whatever the cursor stirred up.
    if (--s.regime <= 0) {
      const storm = Math.random() < 0.25;
      s.vol = storm ? 0.012 + Math.random() * 0.008 : 0.003 + Math.random() * 0.003;
      s.regime = (storm ? 30 : 70) + Math.random() * 70;
    }
    const vol = s.vol + s.stir * 0.02;
    s.stir *= 0.96;
    const prev = s.price;
    s.price = clamp(s.price + gauss() * vol - (s.price - 0.52) * 0.02, 0.08, 0.92);
    s.rets.push(s.price - prev);
    if (s.rets.length > 22) s.rets.shift();
    const sd = Math.sqrt(s.rets.reduce((a, r) => a + r * r, 0) / s.rets.length);
    s.mult = 1 + clamp((sd - 0.004) / 0.012, 0, 1) * 0.5;

    // Other LPs leave in storms or when the price walks out of their range; they return when calm.
    for (const m of s.mercs) {
      if (!m.leaving) {
        const out = s.price < m.lo || s.price > m.hi;
        if (Math.random() < (s.mult > 1.25 ? 0.045 : 0) + (out ? 0.01 : 0)) m.leaving = true;
      }
      m.shown += ((m.leaving ? 0 : 1) - m.shown) * 0.12;
    }
    s.mercs = s.mercs.filter((m) => !(m.leaving && m.shown < 0.02));
    if (s.mult < 1.12 && s.mercs.length < 42 && Math.random() < 0.2) s.mercs.push(newMerc(s.price));

    s.rows.unshift(profile());
    if (s.rows.length > ROWS + 1) s.rows.pop();

    if (outVol) outVol.textContent = s.mult.toFixed(2) + "×";
    if (outDepth) outDepth.textContent = String(s.mercs.filter((m) => !m.leaving).length + 1);
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    W = r.width; H = r.height;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  function draw(frac) {
    ctx.clearRect(0, 0, W, H);
    const narrow = W < 700;
    const horizon = H * (narrow ? 0.12 : 0.2);
    const front = H * (narrow ? 0.96 : 0.84);
    const spread = narrow ? 1.5 : 0.95;
    const cx = narrow ? W / 2 : W * 0.6;
    const ampBase = H * (narrow ? 0.5 : 0.42);
    const n = s.rows.length;
    const hs = 1 / s.norm;
    let prevPt = null;

    for (let r = n - 1; r >= 0; r--) {
      const row = s.rows[r];
      const t = clamp((r + frac) / ROWS, 0, 1);
      const z = 1 + t * 3.2;
      const k = 1 / z;
      const kk = (k - 1 / 4.2) / (1 - 1 / 4.2);
      const yBase = horizon + (front - horizon) * kk;
      const amp = ampBase * k;
      const half = W * spread * 0.5 * k;
      const X = (u) => cx + (u - 0.5) * 2 * half;
      const fade = r === n - 1 ? 1 - frac : 1;
      const alpha = (0.12 + 0.6 * (1 - t)) * fade;

      // Ridge: fill with linen to hide what is behind, then stroke.
      ctx.beginPath();
      ctx.moveTo(X(0), yBase);
      for (let i = 0; i < COLS; i++) {
        const u = i / (COLS - 1);
        ctx.lineTo(X(u), yBase - (row.lp[i] + row.you[i]) * hs * amp);
      }
      ctx.lineTo(X(1), yBase);
      ctx.closePath();
      ctx.fillStyle = LINEN;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = `rgba(${INK[0]}, ${INK[1]}, ${INK[2]}, ${alpha})`;
      ctx.stroke();

      // Your position on this ridge
      ctx.beginPath();
      let on = false;
      for (let i = 0; i < COLS; i++) {
        if (row.you[i] > 0.02) {
          const u = i / (COLS - 1);
          const y = yBase - (row.lp[i] + row.you[i]) * hs * amp;
          if (!on) { ctx.moveTo(X(u), y); on = true; } else ctx.lineTo(X(u), y);
        }
      }
      ctx.globalAlpha = Math.min(1, alpha * 1.6);
      ctx.strokeStyle = KHAKI;
      ctx.lineWidth = 1.2 + 1.4 * (1 - t);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Price trail: a point on the ridge where the price sat at that block.
      const pi = Math.round(clamp(row.price, 0, 1) * (COLS - 1));
      const pt = { x: X(row.price), y: yBase - (row.lp[pi] + row.you[pi]) * hs * amp - 2 };
      if (prevPt) {
        ctx.beginPath();
        ctx.moveTo(prevPt.x, prevPt.y);
        ctx.lineTo(pt.x, pt.y);
        ctx.strokeStyle = `rgba(${INK[0]}, ${INK[1]}, ${INK[2]}, ${Math.min(1, alpha * 1.5)})`;
        ctx.lineWidth = 1 + 1.2 * (1 - t);
        ctx.stroke();
      }
      prevPt = pt;

      if (r === 0) {
        ctx.fillStyle = `rgb(${INK.join(",")})`;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = `rgba(${INK.join(",")}, 0.3)`;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 11 + Math.sin(performance.now() / 300) * 2, 0, Math.PI * 2); ctx.stroke();
      }
    }
  }

  // Cursor speed stirs volatility.
  let lx = null, ly = null, lt = 0;
  hero.addEventListener("pointermove", (e) => {
    const now = performance.now();
    if (lx !== null) {
      const dt = Math.max(8, now - lt);
      const speed = Math.hypot(e.clientX - lx, e.clientY - ly) / dt;
      s.stir = clamp(s.stir + Math.max(0, speed - 0.6) * 0.08, 0, 1);
    }
    lx = e.clientX; ly = e.clientY; lt = now;
  }, { passive: true });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(hero);
  }
  window.addEventListener("resize", () => { resize(); draw(0); });

  resize();
  for (let i = 0; i < ROWS + 1; i++) tick();
  s.baseline = Math.max(0.01, s.rows.reduce((a, r) => a + depthAtPrice(r), 0) / s.rows.length);
  // Normalise heights so the tallest starting ridge fills the frame.
  s.norm = Math.max(0.01, ...s.rows.map((r) => Math.max(...r.lp.map((v, i) => v + r.you[i]))));
  draw(0);
  if (reduce) return;

  let acc = 0, last = 0;
  (function frame(t) {
    if (visible) {
      acc += Math.min(200, t - (last || t));
      while (acc >= TICK_MS) { tick(); acc -= TICK_MS; }
      draw(acc / TICK_MS);
    }
    last = t;
    requestAnimationFrame(frame);
  })(0);
}

/* ---------- Hold or exit ---------- */
// The mark is drawn as a field of square pixels. While the switch is on Hold the pixels stay
// assembled, the cursor nudges them, and score, tenure and tier grow. Switching to Exit drops
// the pixels to the floor and resets everything, the same way an exiting LP loses its standing.
function holdOrExit() {
  const section = document.querySelector(".hold");
  if (!section) return;
  const stage = section.querySelector(".hold-stage");
  const canvas = section.querySelector(".pixels");
  const toggle = section.querySelector(".toggle");
  const ctx = canvas.getContext("2d");
  const out = (k) => section.querySelector(`[data-h="${k}"]`);
  const TIERS = [
    { name: "Bronze", score: 120, blocks: 60, color: "#9a6b3f" },
    { name: "Silver", score: 420, blocks: 200, color: "#8d939c" },
    { name: "Gold", score: 950, blocks: 420, color: "#c29a45" },
  ];
  let W = 0, H = 0, cell = 8, parts = [], dust = [];
  let on = true, visible = false, score = 0, tenure = 0, tier = -1, acc = 0, last = 0;
  const mouse = { x: -1e4, y: -1e4 };

  function build() {
    const r = canvas.getBoundingClientRect();
    W = r.width; H = r.height;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    // Rasterise the mark offscreen and sample it on a grid.
    const size = Math.min(W, H) * 0.56;
    cell = Math.max(5, Math.round(size / 30));
    const off = document.createElement("canvas");
    off.width = Math.ceil(W); off.height = Math.ceil(H);
    const o = off.getContext("2d");
    const x0 = W / 2 - size / 2, y0 = H * 0.42 - size / 2, u = size / 64;
    const rr = (x, y, w, h, rad) => { o.beginPath(); o.roundRect(x, y, w, h, rad); o.fill(); };
    o.fillStyle = "#f00";
    rr(x0 + 12 * u, y0 + 10 * u, 10 * u, 44 * u, 5 * u);
    rr(x0 + 42 * u, y0 + 10 * u, 10 * u, 44 * u, 5 * u);
    o.fillStyle = "#0f0";
    o.beginPath(); o.arc(x0 + 32 * u, y0 + 32 * u, 7 * u, 0, Math.PI * 2); o.fill();
    const img = o.getImageData(0, 0, off.width, off.height).data;

    const old = parts;
    parts = [];
    dust = [];
    for (let y = cell / 2; y < H; y += cell) {
      for (let x = cell / 2; x < W; x += cell) {
        const i = (Math.floor(y) * off.width + Math.floor(x)) * 4;
        const isBar = img[i] > 128, isDot = img[i + 1] > 128;
        if (isBar || isDot) {
          parts.push({ hx: x, hy: y, x, y, vx: 0, vy: 0, dot: isDot, delay: 0, rest: false });
        } else if (Math.random() < 0.05) {
          dust.push({ x, y, a: 0.05 + Math.random() * 0.12 });
        }
      }
    }
    if (!on) parts.forEach((p) => { p.y = H - 118 - Math.random() * cell * 3; p.x = p.hx + (Math.random() - 0.5) * 80; p.rest = true; });
    return old;
  }

  function scatter() {
    parts.forEach((p) => {
      p.vx = (Math.random() - 0.5) * 6 + (p.hx - W / 2) * 0.02;
      p.vy = -Math.random() * 5 - 1;
      p.delay = Math.random() * 18;
      p.rest = false;
    });
  }
  function gather() {
    parts.forEach((p) => {
      p.delay = (Math.abs(p.hx - W / 2) + Math.abs(p.hy - H / 2)) / 18 + Math.random() * 6;
      p.rest = false;
    });
  }

  function physics() {
    const floor = H - 118;
    for (const p of parts) {
      if (p.delay > 0) { p.delay--; continue; }
      if (on) {
        p.vx += (p.hx - p.x) * 0.09;
        p.vy += (p.hy - p.y) * 0.09;
        const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy);
        if (d < 80 && d > 0.01) { const f = (1 - d / 80) * 5; p.vx += (dx / d) * f; p.vy += (dy / d) * f; }
        p.vx *= 0.74; p.vy *= 0.74;
      } else if (!p.rest) {
        p.vy += 0.45;
        p.vx *= 0.99;
        if (p.y >= floor) { p.y = floor; p.vy *= -0.28; p.vx *= 0.7; if (Math.abs(p.vy) < 0.6) { p.vy = 0; p.rest = true; } }
        if (p.x < cell / 2 || p.x > W - cell / 2) p.vx *= -0.6;
      }
      p.x += p.vx; p.y += p.vy;
    }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "rgb(40, 45, 58)";
    for (const d of dust) { ctx.globalAlpha = d.a; ctx.fillRect(d.x - 1, d.y - 1, 2, 2); }
    ctx.globalAlpha = 1;
    const sz = cell * 0.78;
    const dotColor = tier >= 0 ? TIERS[tier].color : KHAKI;
    for (const p of parts) {
      ctx.fillStyle = p.dot ? dotColor : "#282d3a";
      ctx.fillRect(p.x - sz / 2, p.y - sz / 2, sz, sz);
    }
  }

  function tick() {
    if (on) {
      tenure += 1;
      score += 1.6 + Math.random() * 0.8;
      const next = TIERS[tier + 1];
      if (next && score >= next.score && tenure >= next.blocks) tier++;
    } else {
      score *= 0.7; tenure = Math.floor(tenure * 0.7); tier = -1;
      if (score < 0.5) score = 0;
    }
    out("score").textContent = Math.round(score).toLocaleString("en-US");
    out("tenure").textContent = tenure.toLocaleString("en-US");
    out("tier").textContent = tier >= 0 ? TIERS[tier].name : "None";
  }

  function setOn(v) {
    on = v;
    toggle.classList.toggle("is-on", on);
    toggle.setAttribute("aria-checked", String(on));
    toggle.setAttribute("aria-label", on ? "Hold position" : "Exited position");
    section.classList.toggle("is-off", !on);
    if (on) gather(); else scatter();
  }

  toggle.addEventListener("click", () => setOn(!on));
  stage.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
  }, { passive: true });
  stage.addEventListener("pointerleave", () => { mouse.x = mouse.y = -1e4; });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(stage);
  } else visible = true;
  window.addEventListener("resize", () => { build(); draw(); });

  build();
  tick();
  draw();
  (function frame(t) {
    if (visible) {
      acc += Math.min(200, t - (last || t));
      while (acc >= 100) { tick(); acc -= 100; }
      if (!reduce) physics();
      else parts.forEach((p) => { if (on) { p.x = p.hx; p.y = p.hy; } else { p.y = H - 118; } });
      draw();
    }
    last = t;
    requestAnimationFrame(frame);
  })(0);
}

/* ---------- Dial turns with the page ---------- */
function dial() {
  const band = document.querySelector(".dial-band");
  if (!band) return;
  const rot = band.querySelector(".dial-rot");
  const ticks = band.querySelector(".dial-ticks");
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
  let ticking = false;
  const update = () => {
    const r = band.getBoundingClientRect();
    const p = (window.innerHeight - r.top) / (window.innerHeight + r.height);
    rot.style.transform = `rotate(${(p * 220 - 60).toFixed(2)}deg)`;
    ticks.style.transform = `rotate(${(-p * 90).toFixed(2)}deg)`;
    ticking = false;
  };
  window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  update();
}

/* ---------- Statement: words light up as you scroll ---------- */
function statement() {
  const p = document.querySelector("[data-lit]");
  if (!p) return;
  const words = p.textContent.trim().split(/\s+/);
  p.innerHTML = words.map((w) => `<span class="w">${w}</span> `).join("");
  const spans = Array.from(p.querySelectorAll(".w"));
  if (reduce) { spans.forEach((s) => s.classList.add("on")); return; }
  const update = () => {
    const r = p.getBoundingClientRect();
    const vh = window.innerHeight;
    const prog = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.3), 0, 1);
    const lit = Math.round(prog * spans.length);
    spans.forEach((s, i) => s.classList.toggle("on", i < lit));
  };
  window.addEventListener("scroll", update, { passive: true });
  update();
}

/* ---------- Top bar and dock ---------- */
function chrome() {
  const top = document.querySelector(".top");
  const onScroll = () => top && top.classList.toggle("scrolled", window.scrollY > 24);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const links = Array.from(document.querySelectorAll(".dock a[href^='#']"));
  const targets = links.map((a) => {
    const id = a.getAttribute("href").slice(1);
    return id === "top" ? document.querySelector(".hero") : document.getElementById(id);
  });
  if (!("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const i = targets.indexOf(e.target);
      links.forEach((a, j) => a.classList.toggle("active", j === i));
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  targets.forEach((t) => t && io.observe(t));
}

/* ---------- Scroll reveal ---------- */
function reveal() {
  if (reduce || !("IntersectionObserver" in window)) return;
  const sel = ".block-head h2, .block-lead, .line, .card, .tile, .tier, .flow, .steps li, .addrs a, .cta a, .hold-copy > *, .hold-stage, .dial, .dial-copy";
  const els = Array.from(document.querySelectorAll(sel));
  els.forEach((el) => {
    const group = Array.from(el.parentElement.children).filter((x) => x.matches(sel));
    el.style.setProperty("--d", `${group.indexOf(el) * 70}ms`);
    el.classList.add("rv");
  });
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    });
  }, { rootMargin: "0px 0px -8% 0px" });
  els.forEach((el) => io.observe(el));
}

landscape();
holdOrExit();
dial();
statement();
chrome();
reveal();
