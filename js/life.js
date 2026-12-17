// Life at Lucent: photos fly towards you along a slowly turning spiral tunnel.
// It never stops on its own; the whole tunnel leans after the mouse (or a finger),
// and pointing at a photo brakes the spin so you can look at it.
// To swap the photos, change the <img> tags inside [data-life-world] in index.html.
(() => {
  const root = document.querySelector("[data-life]");
  if (!root) return;
  const stage = root.querySelector("[data-life-stage]");
  const world = root.querySelector("[data-life-world]");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // fill the tunnel: repeat the photos until there are enough cards
  const originals = [...world.children];
  const N = Math.max(22, originals.length);
  for (let i = originals.length; i < N; i++) {
    const c = originals[i % originals.length].cloneNode(true);
    c.setAttribute("aria-hidden", "true");
    world.appendChild(c);
  }
  const rnd = i => { const x = Math.sin(i * 91.7 + 13.3) * 43758.5453; return x - Math.floor(x); };
  const cards = [...world.children].map((el, i) => ({
    el, phase: i / N, turn: i * 2.39996,   // golden angle spreads them round the tunnel
    size: 0.8 + rnd(i) * 0.45, tilt: (rnd(i + 9) - 0.5) * 14, hot: 0
  }));

  let W = 1, H = 1;
  const measure = () => { W = stage.clientWidth; H = stage.clientHeight; };
  measure();
  new ResizeObserver(measure).observe(stage);

  // pointer: parallax and braking
  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  let hovered = null;
  root.addEventListener("pointermove", e => {
    const r = root.getBoundingClientRect();
    look.tx = (e.clientX - r.left) / r.width * 2 - 1;
    look.ty = (e.clientY - r.top) / r.height * 2 - 1;
  });
  root.addEventListener("pointerleave", () => { look.tx = 0; look.ty = 0; hovered = null; });
  cards.forEach(c => {
    c.el.addEventListener("pointerenter", () => { hovered = c; });
    c.el.addEventListener("pointerleave", () => { if (hovered === c) hovered = null; });
  });
  // a finger held on the section also brakes it
  let held = false;
  root.addEventListener("touchstart", () => { held = true; }, { passive: true });
  root.addEventListener("touchend", () => { held = false; hovered = null; }, { passive: true });

  const DEPTH = 3200;          // how deep the tunnel goes (px in 3D)
  const BASE = 0.022;          // trips through the tunnel per second
  let t = 0.37, speed = reduced ? 0 : BASE, visible = false, last = 0, raf = 0;

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    const target = reduced || hovered || held ? 0 : BASE;
    speed += (target - speed) * (1 - Math.exp(-dt * (target ? 2 : 6)));
    t += speed * dt;
    look.x += (look.tx - look.x) * (1 - Math.exp(-dt * 3));
    look.y += (look.ty - look.y) * (1 - Math.exp(-dt * 3));
    world.style.transform = `rotateY(${look.x * 14}deg) rotateX(${-look.y * 10}deg) translate3d(${-look.x * W * 0.04}px, ${-look.y * H * 0.04}px, 0)`;

    const R = Math.min(W * 0.46, H * 0.7 + W * 0.14);
    const base = Math.max(90, Math.min(W, H * 1.3) * 0.145);
    for (const c of cards) {
      const u = (c.phase + t) % 1;                    // 0 = far away, 1 = right at the camera
      const z = -DEPTH + u * (DEPTH + 520);
      const a = c.turn + u * 2.6 + t * 1.4;            // the spiral turns as the cards come closer
      const x = Math.cos(a) * R, y = Math.sin(a) * R * 0.7;
      const fade = Math.min(1, u / 0.4) * Math.min(1, (1 - u) / 0.12);   // far cards sink into the dark
      c.hot += ((hovered === c ? 1 : 0) - c.hot) * (1 - Math.exp(-dt * 8));
      const s = c.size * (1 + c.hot * 0.25);
      c.el.style.width = base + "px";
      c.el.style.transform = `translate3d(${x}px, ${y}px, ${z + c.hot * 140}px) rotateY(${-x / W * 40}deg) rotateX(${y / H * 30}deg) rotate(${c.tilt * (1 - c.hot)}deg) scale(${s})`;
      c.el.style.opacity = fade.toFixed(3);
      c.el.style.zIndex = Math.round(u * 1000) + (c.hot > 0.5 ? 2000 : 0);
      c.el.style.pointerEvents = fade > 0.4 ? "auto" : "none";
    }
    if (visible) raf = requestAnimationFrame(frame);
  }
  new IntersectionObserver(es => {
    visible = es[0].isIntersecting;
    if (visible) { last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); }
  }, { rootMargin: "100px 0px" }).observe(root);
  frame(performance.now());   // place the cards once even before it scrolls into view
})();
