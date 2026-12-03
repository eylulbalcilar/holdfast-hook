// holdfast / ticks
// A field of thin vertical lines across a price range: the pool's liquidity per tick. Your position's
// range is drawn in lime and the price marker drifts slowly through it. Used behind the hero and,
// dimmer and without labels, behind the footer.

const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const DPR = Math.min(window.devicePixelRatio || 1, 2);

function ticks(canvas, opts) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const { maxH, dim, labels } = opts;
  let W = 0, H = 0, visible = true;

  const size = () => {
    const r = canvas.getBoundingClientRect();
    W = r.width; H = r.height;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  };

  const g = (x, c, s) => Math.exp(-((x - c) * (x - c)) / (2 * s * s));

  const draw = (t) => {
    ctx.clearRect(0, 0, W, H);
    const gap = W < 700 ? 5 : 6;
    const n = Math.floor(W / gap);
    const lo = 0.42, hi = 0.58;
    const price = 0.5 + 0.06 * Math.sin(t * 0.25) + 0.025 * Math.sin(t * 0.61);
    const base = labels ? H - 34 : H - 1;
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) / n;
      let d = 0.55 * g(x, 0.5 + 0.04 * Math.sin(t * 0.2), 0.16)
            + 0.25 * g(x, 0.28 + 0.03 * Math.sin(t * 0.17 + 1), 0.07)
            + 0.22 * g(x, 0.74 + 0.03 * Math.sin(t * 0.13 + 2), 0.08)
            + 0.04 * Math.sin(i * 1.7 + t * 0.9) + 0.04;
      const inRange = x >= lo && x <= hi;
      if (inRange) d += 0.18;
      const h = Math.max(2, d * H * maxH);
      ctx.fillStyle = inRange ? `rgba(186, 255, 78, ${0.85 * dim})` : `rgba(248, 247, 244, ${0.2 * dim})`;
      ctx.fillRect(Math.round(x * W), base - h, 1, h);
    }
    // Price marker
    const px = Math.round(price * W);
    ctx.fillStyle = `rgba(248, 247, 244, ${0.9 * dim})`;
    ctx.fillRect(px, base - H * maxH * 1.05, 1, H * maxH * 1.05);
    if (labels) {
      ctx.beginPath();
      ctx.arc(px + 0.5, base - H * maxH * 1.05, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "11px 'Geist Mono', ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(248, 247, 244, 0.6)";
      ctx.fillText("PRICE", px, base - H * maxH * 1.05 - 12);
      const inside = price >= lo && price <= hi;
      ctx.fillStyle = "rgba(186, 255, 78, 0.95)";
      ctx.fillRect(lo * W, base + 8, (hi - lo) * W, 1);
      ctx.fillText(inside ? "YOUR RANGE · IN RANGE, EARNING" : "YOUR RANGE · OUT OF RANGE", (lo + hi) / 2 * W, base + 24);
    }
    // Baseline
    ctx.fillStyle = `rgba(248, 247, 244, ${0.25 * dim})`;
    ctx.fillRect(0, base, W, 1);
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

ticks(document.getElementById("ticks"), { maxH: 0.42, dim: 1, labels: true });
ticks(document.getElementById("ticks2"), { maxH: 0.5, dim: 0.55, labels: false });
