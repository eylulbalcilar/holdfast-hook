// holdfast / landing motion
// Header state, a gentle tilt on the hero badge, the loop dial turning with scroll, and
// scroll reveals. Everything is decorative; the page reads fine without it.

const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function header() {
  const hd = document.querySelector(".hd");
  if (!hd) return;
  const on = () => hd.classList.toggle("scrolled", window.scrollY > 20);
  window.addEventListener("scroll", on, { passive: true });
  on();
}

// The badge leans a few degrees toward the cursor, like turning a product in your hand.
function tilt() {
  const hero = document.querySelector(".hero");
  const obj = document.querySelector(".obj");
  if (!hero || !obj || reduce) return;
  let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
  const loop = () => {
    cx += (tx - cx) * 0.08;
    cy += (ty - cy) * 0.08;
    obj.style.transform = `rotateX(${cy.toFixed(2)}deg) rotateY(${cx.toFixed(2)}deg)`;
    raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.01 ? requestAnimationFrame(loop) : 0;
  };
  hero.addEventListener("pointermove", (e) => {
    const r = hero.getBoundingClientRect();
    tx = ((e.clientX - r.left) / r.width - 0.5) * 12;
    ty = -((e.clientY - r.top) / r.height - 0.5) * 10;
    if (!raf) raf = requestAnimationFrame(loop);
  }, { passive: true });
  hero.addEventListener("pointerleave", () => { tx = 0; ty = 0; if (!raf) raf = requestAnimationFrame(loop); });
}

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
  let busy = false;
  const update = () => {
    const r = band.getBoundingClientRect();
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
  const sel = ".intro > *, .loop-head h2, .cell, .sh-row, .tiers-h, .tiers-num, .trow, .dial, .dial-copy, .cycle h2, .g-row, .specs-l > *, .specs-t > div";
  const els = Array.from(document.querySelectorAll(sel));
  els.forEach((el) => {
    const group = Array.from(el.parentElement.children).filter((x) => x.matches(sel));
    el.style.setProperty("--d", `${Math.min(group.indexOf(el), 8) * 70}ms`);
    el.classList.add("rv");
  });
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    });
  }, { rootMargin: "0px 0px -6% 0px" });
  els.forEach((el) => io.observe(el));
}

header();
tilt();
dial();
reveal();
