// holdfast / landing motion
// A live pool simulation that runs the Holdfast rules on toy data, plus a title intro and
// scroll reveals. Everything here is decorative; the page reads fine without it.

const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const DPR = Math.min(window.devicePixelRatio || 1, 2);
const INK = "#282d3a";
const KHAKI = "#8b7553";

function fitCanvas(canvas) {
  const r = canvas.getBoundingClientRect();
  canvas.width = Math.max(1, Math.round(r.width * DPR));
  canvas.height = Math.max(1, Math.round(r.height * DPR));
  const ctx = canvas.getContext("2d");
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  return { w: r.width, h: r.height, ctx };
}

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

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const fmt = (n, d = 2) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

/* ---------- Live pool simulator ---------- */
// Price moves on a log scale around an entry of 2,400 USDC per WETH. Positions are ranges on
// that scale. The rules mirror the hook: score accrues from liquidity share x volatility while
// in range, tiers need both score and tenure, 15% of the swap fee (scaled 1.0x to 1.5x by
// volatility) goes to the bonus pool, the pool earns Aave yield, and the tier arm pays
// 70% x (Bronze 25 / Silver 35 / Gold 40). Thresholds are scaled down for the demo.
function simulator() {
  const root = document.querySelector(".sim");
  if (!root) return;
  const canvas = root.querySelector("canvas");
  const logEl = root.querySelector(".sim-log");
  const btnStorm = root.querySelector("[data-storm]");
  const btnExit = root.querySelector("[data-exit]");
  const out = (k) => root.querySelector(`[data-k="${k}"]`);
  const segs = Array.from(root.querySelectorAll("[data-seg]"));
  const visible = onScreen(root);

  const P0 = 2400, K = 0.012, SPAN = 14, BINS = 64, BLOCK_MS = 110, HALF = 3.5;
  const FEE = 0.003, CAPTURE = 0.15, AAVE_PER_BLOCK = 0.000004;
  const TIERS = [
    { name: "Bronze", score: 40, blocks: 120, share: 0.25 },
    { name: "Silver", score: 120, blocks: 320, share: 0.35 },
    { name: "Gold", score: 300, blocks: 640, share: 0.40 },
  ];

  let W = 0, H = 0, ctx;
  let s;

  function newMerc(center) {
    const c = center + gauss() * 3;
    const half = 1 + Math.random() * 3.5;
    return { lo: c - half, hi: c + half, liq: 6 + Math.random() * 16, shown: 0, leaving: false };
  }

  function reset() {
    s = {
      block: 0, w: 0, vol: 0.5, regime: 0, storm: 0, rets: [],
      mercs: Array.from({ length: 26 }, () => ({ ...newMerc(0), shown: 1 })),
      you: { lo: -HALF, hi: HALF, liq: 26, active: true, shown: 1, score: 0, tenure: 0, tier: -1, entry: 0 },
      pool: 0, yieldEarned: 0, mult: 1, baseline: 1,
      pulses: [], leftCount: 0, leftDepth: 0, capWindow: 0, scale: 0,
    };
    s.baseline = depthAt(0, true);
  }

  const price = (w) => P0 * Math.exp(w * K);

  function depthAt(w, includeYou) {
    let d = 0;
    for (const m of s.mercs) if (!m.leaving && w >= m.lo && w <= m.hi) d += m.liq;
    if (includeYou && s.you.active && w >= s.you.lo && w <= s.you.hi) d += s.you.liq;
    return d;
  }

  function log(text, tag, kind = "") {
    const li = document.createElement("li");
    if (kind) li.className = kind;
    li.innerHTML = `<b>${tag}</b><span>${text}</span>`;
    logEl.prepend(li);
    while (logEl.children.length > 5) logEl.lastChild.remove();
  }

  function flash(k) {
    const el = out(k);
    if (!el) return;
    el.classList.add("flash");
    setTimeout(() => el.classList.remove("flash"), 500);
  }

  function step() {
    s.block++;

    // Market: calm and stormy regimes, mean-reverting walk.
    if (s.storm > 0) { s.storm--; s.vol = 2.6; }
    else if (--s.regime <= 0) {
      const stormy = Math.random() < 0.25;
      s.vol = stormy ? 1.6 + Math.random() * 1.2 : 0.3 + Math.random() * 0.5;
      s.regime = (stormy ? 35 : 90) + Math.random() * 80;
    }
    const prev = s.w;
    s.w = clamp(s.w + gauss() * s.vol * 0.45 - s.w * 0.015, -SPAN + 1, SPAN - 1);
    s.rets.push(s.w - prev);
    if (s.rets.length > 24) s.rets.shift();
    const n = s.rets.length;
    const mean = s.rets.reduce((a, b) => a + b, 0) / n;
    const sd = Math.sqrt(s.rets.reduce((a, b) => a + (b - mean) ** 2, 0) / n);
    s.mult = 1 + clamp((sd - 0.25) / 1.0, 0, 1) * 0.5;

    // Mercenary LPs: leave in storms or when out of range, drift back in calm.
    for (const m of s.mercs) {
      if (m.leaving) continue;
      const inRange = s.w >= m.lo && s.w <= m.hi;
      const p = (s.mult > 1.25 ? 0.05 : 0) + (!inRange ? 0.012 : 0);
      if (Math.random() < p) {
        m.leaving = true;
        s.leftCount++;
        if (inRange) s.leftDepth += m.liq;
      }
    }
    s.mercs = s.mercs.filter((m) => !(m.leaving && m.shown < 0.02));
    if (s.mult < 1.1 && s.mercs.length < 30 && Math.random() < 0.1) s.mercs.push(newMerc(s.w));
    if (s.leftCount && s.block % 20 === 0) {
      const pct = Math.round((s.leftDepth / Math.max(1, s.baseline)) * 100);
      log(`${s.leftCount} LP position${s.leftCount > 1 ? "s" : ""} left the pool${pct ? `, about ${pct}% of depth at price` : ""}.`, "Exit");
      s.leftCount = 0; s.leftDepth = 0;
    }

    // Swaps: 15% of the fee, scaled by volatility, goes to the bonus pool.
    if (Math.random() < 0.7) {
      const size = Math.abs(gauss()) * (0.25 + s.vol * 0.35);
      const captured = size * price(s.w) * FEE * CAPTURE * s.mult;
      s.pool += captured;
      s.capWindow += captured;
      if (!reduce) s.pulses.push({ w: s.w, r: 0 });
    }
    const y = s.pool * AAVE_PER_BLOCK;
    s.pool += y;
    s.yieldEarned += y;
    if (s.block % 40 === 0 && s.capWindow > 0) {
      log(`Swaps captured +${fmt(s.capWindow)} USDC into the bonus pool at ${s.mult.toFixed(2)}× volatility.`, "Capture");
      s.capWindow = 0;
      flash("pool");
    }

    // Your position.
    const y0 = s.you;
    if (y0.active) {
      y0.tenure++;
      if (s.w >= y0.lo && s.w <= y0.hi) {
        const share = y0.liq / (y0.liq + depthAt(s.w, false));
        y0.score += share * s.mult * 1.4;
      }
      const next = TIERS[y0.tier + 1];
      if (next && y0.score >= next.score && y0.tenure >= next.blocks) {
        y0.tier++;
        log(`${next.name} reached. Badge minted for score ${Math.round(y0.score)} after ${y0.tenure} blocks.`, "Tier", "k-tier");
        flash("tier");
      }
    }
  }

  function render() {
    // Readouts
    const y0 = s.you;
    out("block").textContent = s.block.toLocaleString("en-US");
    out("price").textContent = fmt(price(s.w), 0) + " USDC";
    out("mult").textContent = s.mult.toFixed(2) + "×";
    out("depth").textContent = Math.round((depthAt(s.w, true) / Math.max(1, s.baseline)) * 100) + "%";
    out("score").textContent = y0.active ? fmt(y0.score, 1) : "0 (exited)";
    out("tenure").textContent = `${y0.tenure.toLocaleString("en-US")} blocks`;
    const r = y0.active ? price(s.w) / price(y0.entry) : 1;
    out("il").textContent = (y0.active ? ((2 * Math.sqrt(r)) / (1 + r) - 1) * 100 : 0).toFixed(2) + "%";
    out("tier").textContent = y0.tier >= 0 ? TIERS[y0.tier].name : "None";
    out("pool").textContent = fmt(s.pool) + " USDC";
    out("yield").textContent = fmt(s.yieldEarned, 4);
    out("claim").textContent = y0.tier >= 0 ? `${fmt(s.pool * 0.7 * TIERS[y0.tier].share)} USDC` : "Reach Bronze";

    segs.forEach((seg, i) => {
      const t = TIERS[i];
      let p;
      if (i <= y0.tier) p = 1;
      else if (i === y0.tier + 1) p = Math.min(y0.score / t.score, y0.tenure / t.blocks, 1);
      else p = 0;
      seg.querySelector("i").style.setProperty("--p", `${(p * 100).toFixed(1)}%`);
      seg.classList.toggle("done", i <= y0.tier);
    });
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const padB = 28, padT = 26;
    const chartH = H - padB - padT;
    const xOf = (w) => ((w + SPAN) / (2 * SPAN)) * W;
    const bw = W / BINS;

    // Ease positions in and out.
    for (const m of s.mercs) m.shown += ((m.leaving ? 0 : 1) - m.shown) * 0.08;
    s.you.shown += ((s.you.active ? 1 : 0) - s.you.shown) * 0.1;

    const lp = new Array(BINS).fill(0);
    const you = new Array(BINS).fill(0);
    for (let b = 0; b < BINS; b++) {
      const w = -SPAN + (b + 0.5) * (2 * SPAN / BINS);
      for (const m of s.mercs) if (w >= m.lo && w <= m.hi) lp[b] += m.liq * m.shown;
      if (w >= s.you.lo && w <= s.you.hi) you[b] = s.you.liq * s.you.shown;
    }
    const maxBin = Math.max(30, ...lp.map((v, i) => v + you[i]));
    s.scale = s.scale ? s.scale + (maxBin - s.scale) * 0.05 : maxBin;
    const hOf = (v) => (v / s.scale) * chartH * 0.92;

    // Axis
    ctx.strokeStyle = "rgba(40, 45, 58, 0.25)";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, H - padB + 0.5); ctx.lineTo(W, H - padB + 0.5); ctx.stroke();
    ctx.fillStyle = "rgba(40, 45, 58, 0.55)";
    ctx.font = "10px 'IBM Plex Mono', monospace";
    ctx.textAlign = "center";
    for (let w = -12; w <= 12; w += 6) ctx.fillText(fmt(price(w), 0), xOf(w), H - 10);

    // Bars: other LPs, then your position stacked on top.
    for (let b = 0; b < BINS; b++) {
      const x = b * bw + 1;
      const h1 = hOf(lp[b]);
      const h2 = hOf(you[b]);
      ctx.fillStyle = "rgba(40, 45, 58, 0.2)";
      ctx.fillRect(x, H - padB - h1, bw - 2, h1);
      if (h2 > 0.5) {
        ctx.fillStyle = KHAKI;
        ctx.fillRect(x, H - padB - h1 - h2, bw - 2, h2);
      }
    }

    // Your range edges
    if (s.you.shown > 0.05) {
      ctx.save();
      ctx.globalAlpha = s.you.shown;
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = KHAKI;
      for (const w of [s.you.lo, s.you.hi]) {
        ctx.beginPath(); ctx.moveTo(xOf(w), padT - 6); ctx.lineTo(xOf(w), H - padB); ctx.stroke();
      }
      ctx.restore();
    }

    // Swap pulses at the price
    for (const p of s.pulses) {
      p.r += 1.6;
      ctx.strokeStyle = `rgba(139, 117, 83, ${Math.max(0, 0.6 - p.r / 40)})`;
      ctx.beginPath(); ctx.arc(xOf(p.w), H - padB, p.r, Math.PI, 0); ctx.stroke();
    }
    s.pulses = s.pulses.filter((p) => p.r < 24);

    // Price marker
    const px = xOf(s.w);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px, padT); ctx.lineTo(px, H - padB); ctx.stroke();
    const label = fmt(price(s.w), 0);
    ctx.font = "500 11px 'IBM Plex Mono', monospace";
    const tw = ctx.measureText(label).width + 12;
    const lx = clamp(px - tw / 2, 2, W - tw - 2);
    ctx.fillStyle = INK;
    ctx.fillRect(lx, padT - 20, tw, 18);
    ctx.fillStyle = "#e9e8e1";
    ctx.textAlign = "left";
    ctx.fillText(label, lx + 6, padT - 7);
  }

  btnStorm.addEventListener("click", () => {
    s.storm = 70;
    log("Volatility spike. Watch other LPs pull liquidity while yours stays in.", "Storm");
  });

  btnExit.addEventListener("click", () => {
    const y0 = s.you;
    if (y0.active) {
      const lost = y0.tier >= 0 ? `${TIERS[y0.tier].name} tier, ` : "";
      log(`You exited. Lost ${lost}score ${fmt(y0.score, 1)} and ${y0.tenure} blocks of tenure. That is what mercenary capital gives up.`, "You");
      Object.assign(y0, { active: false, score: 0, tenure: 0, tier: -1 });
      btnExit.textContent = "Re-enter pool";
      btnExit.classList.add("is-out");
    } else {
      Object.assign(y0, { active: true, lo: s.w - HALF, hi: s.w + HALF, entry: s.w });
      log("Re-entered around the current price. Score and tenure start from zero.", "You");
      btnExit.textContent = "Exit position";
      btnExit.classList.remove("is-out");
    }
  });

  let acc = 0, last = 0;
  function frame(t) {
    if (visible()) {
      acc += Math.min(200, t - (last || t));
      while (acc >= BLOCK_MS) { step(); acc -= BLOCK_MS; }
      draw();
      render();
    }
    last = t;
    requestAnimationFrame(frame);
  }

  function build() { ({ w: W, h: H, ctx } = fitCanvas(canvas)); }
  window.addEventListener("resize", () => { build(); draw(); });

  reset();
  build();
  log("Your position is subscribed and in range. Score starts accruing.", "Start");
  draw();
  render();
  requestAnimationFrame(frame);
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

/* ---------- Scroll reveal ---------- */
function reveal() {
  if (reduce || !("IntersectionObserver" in window)) return;
  const sel = ".section-head h2, .section-head .lead, .note, .rule-grid article, .row, .steps li, .addr-table a, .flow, .sim-grid";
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
simulator();
reveal();
