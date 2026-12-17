// Artist page: builds the work gallery from js/artists.js and runs the photo viewer.
// Loaded before main.js so the gallery exists when the scroll animations are set up.
(() => {
  const page = document.querySelector("[data-artist]");
  if (!page) return;
  const slug = page.dataset.artist;
  const artist = window.LUCENT_ARTISTS[slug];
  const t = key => {
    const lang = document.documentElement.lang === "bg" ? "bg" : "en";
    return window.LUCENT_I18N[lang][key] || key;
  };

  page.style.setProperty("--artist", artist.color);

  /* ---------- gallery ---------- */
  const grid = document.querySelector("[data-gallery]");
  const count = document.querySelector("[data-count]");
  const base = `../assets/img/works/${slug}/`;
  // same tilt for the same photo on every visit
  const tilt = i => (((i * 37) % 11) - 5) * 0.6;

  // a table covered in polaroids, edge to edge: the works are thrown down in a loose overlapping pile
  // (repeated as needed to fill the table), each at its own depth. Pointing at one lifts it off the table;
  // the pile drifts with the scroll and the mouse, nearer photos moving more.
  grid.className = "pwall";
  const rnd = i => { const x = Math.sin(i * 127.1 + slug.length * 311.7) * 43758.5453; return x - Math.floor(x); };
  const num = i => String(i + 1).padStart(2, "0");
  const workCard = (file, i, clone) => `
    <figure class="pw" data-pw${clone ? ' aria-hidden="true"' : ""}>
      <button class="pw__photo" type="button" data-open="${i}" aria-label="${artist.name} ${num(i)}"${clone ? ' tabindex="-1"' : ""}>
        <img src="${base}${file}" alt="" loading="lazy">
      </button>
      <figcaption><span>${artist.name}</span><span>Lucent · № ${num(i)}</span></figcaption>
    </figure>`;
  const soonCard = (key, clone) => `
    <figure class="pw pw--soon" data-pw${clone ? ' aria-hidden="true"' : ""}>
      <div class="pw__photo"><span class="hand" data-i18n="${key}">${t(key)}</span></div>
      <figcaption><span>${artist.name}</span><span data-i18n="works.soon">${t("works.soon")}</span></figcaption>
    </figure>`;
  const igCard = clone => `
    <figure class="pw pw--ig" data-pw${clone ? ' aria-hidden="true"' : ""}>
      <a class="pw__photo" href="https://www.instagram.com/${artist.instagram}/" target="_blank" rel="noopener"${clone ? ' tabindex="-1"' : ""}>
        <span class="pw__ig-text" data-i18n="d.more">${t("d.more")}</span>
        <span class="pw__ig-handle"><svg aria-hidden="true"><use href="#i-ig"/></svg>@${artist.instagram}</span>
      </a>
      <figcaption><span>Instagram</span><span>↗</span></figcaption>
    </figure>`;
  // one full set (works or "coming soon" cards, then Instagram), and clones of it to fill the table
  const set = [...(artist.works.length ? artist.works.map((f, i) => clone => workCard(f, i, clone)) : artist.styles.map(k => clone => soonCard(k, clone))), igCard];
  let cards = [];
  let built = 0;
  function build(n) {
    if (n === built) return;
    built = n;
    const out = [];
    // the Instagram card only every third round, so the dark squares don't take over the table
    const loop = set.length - 1;
    for (let i = 0, k = 0; out.length < n; k++) {
      const round = Math.floor(k / set.length), j = k % set.length;
      if (j === loop && round % 3 !== 0) continue;
      out.push(set[j](k >= set.length)); i++;
    }
    grid.innerHTML = out.join("");
    cards = [...grid.querySelectorAll("[data-pw]")];
    parallax();
  }

  function layout() {
    const W = grid.clientWidth, vh = window.innerHeight;
    const small = W < 720;
    const cw = small ? W * 0.62 : Math.min(400, Math.max(270, W * 0.25));   // polaroid width: big, like prints on a table
    const ch = cw * 1.2;
    const stepX = cw * 0.98, stepY = ch * 0.8;                              // they only overlap at the edges
    const cols = Math.ceil((W + cw * 0.3) / stepX) + (small ? 0 : 1);
    const rows = Math.max(small ? 4 : 3, Math.ceil(vh * 1.1 / stepY), Math.ceil(set.length / cols));   // enough to show every work once
    const pile = artist.works.length > 0;   // no photos yet: just the few cards, side by side in the middle
    build(pile ? cols * rows : set.length);
    cards.forEach((c, i) => {
      let col = i % cols, row = Math.floor(i / cols);
      if (!pile) row = Math.floor(i / (small ? 2 : set.length));
      const d = rnd(i + 11);                                                 // depth: 0 far, 1 near
      const w = cw * (0.9 + d * 0.18);
      let x = -cw * 0.3 + col * stepX + (row % 2) * stepX * 0.45 + (rnd(i + 50) - 0.5) * stepX * 0.3;
      let y = row * stepY + (rnd(i + 90) - 0.5) * stepY * 0.35;
      const r = (rnd(i + 130) - 0.5) * 14;
      if (!pile) {   // spread out, not piled
        const per = small ? 2 : set.length, k = i % per;
        x = W / 2 + (k - (per - 1) / 2) * cw * 1.04 - w / 2;
        y = 40 + row * ch * 1.1 + (rnd(i + 90) - 0.5) * 30;
      }
      c.style.width = w + "px";
      c.style.setProperty("--pad", (w * 0.055).toFixed(1) + "px");
      c.style.setProperty("--x", x.toFixed(1) + "px");
      c.style.setProperty("--y", (y + (pile ? 90 : 0)).toFixed(1) + "px");   // room above for a lifted photo
      c.style.setProperty("--r", r.toFixed(1) + "deg");
      c.style.setProperty("--d", d.toFixed(2));
      c.style.zIndex = 1 + Math.round(d * 40);
    });
    const usedRows = pile ? rows : Math.ceil(set.length / (small ? 2 : set.length));
    grid.style.height = (usedRows - 1) * stepY + ch * (pile ? 0.9 : 1.4) + (pile ? 180 : 0) + "px";
  }

  const motion = window.gsap && window.ScrollTrigger && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let tweens = [];
  function parallax() {
    if (!motion) return;
    gsap.registerPlugin(ScrollTrigger);
    tweens.forEach(t => { t.scrollTrigger?.kill(); t.kill(); });
    // drift with the scroll: near photos travel further than far ones
    tweens = cards.map(c => {
      const d = +c.style.getPropertyValue("--d") || rnd(cards.indexOf(c) + 11);
      return gsap.fromTo(c, { "--py": () => (40 + d * 110) + "px" }, { "--py": () => -(40 + d * 110) + "px", ease: "none", immediateRender: true,
        scrollTrigger: { trigger: grid, start: "top bottom", end: "bottom top", scrub: .6, invalidateOnRefresh: true } });
    });
  }
  layout();
  let lastW = grid.clientWidth;
  new ResizeObserver(() => { if (Math.abs(grid.clientWidth - lastW) > 2) { lastW = grid.clientWidth; layout(); window.ScrollTrigger?.refresh(); } }).observe(grid);

  // and with the mouse
  if (motion && window.matchMedia("(hover: hover)").matches) {
    const mx = gsap.quickTo(grid, "--mx", { duration: 1, ease: "power3.out" });
    const my = gsap.quickTo(grid, "--my", { duration: 1, ease: "power3.out" });
    grid.addEventListener("pointermove", e => {
      const r = grid.getBoundingClientRect();
      mx((e.clientX - r.left) / r.width * 2 - 1);
      my((e.clientY - r.top) / r.height * 2 - 1);
    });
    grid.addEventListener("pointerleave", () => { mx(0); my(0); });
  }
  if (count) count.textContent = artist.works.length || "";

  /* ---------- photo viewer ---------- */
  const box = document.querySelector("[data-lightbox]");
  const img = box.querySelector("img");
  const counter = box.querySelector("[data-lb-count]");
  let index = 0;

  function show(i) {
    index = (i + artist.works.length) % artist.works.length;
    img.src = base + artist.works[index];
    img.alt = `${artist.name}, ${index + 1} / ${artist.works.length}`;
    counter.textContent = `${index + 1} / ${artist.works.length}`;
    if (window.gsap) gsap.fromTo(img, { opacity: 0, scale: .97 }, { opacity: 1, scale: 1, duration: .35, ease: "power2.out" });
  }
  function open(i) {
    show(i);
    box.showModal();
    window.Lucent?.lenis?.stop();
  }
  function close() {
    box.close();
  }
  box.addEventListener("close", () => window.Lucent?.lenis?.start());

  grid.addEventListener("click", e => {
    const btn = e.target.closest("[data-open]");
    if (btn) open(+btn.dataset.open);
  });
  box.querySelector("[data-lb-close]").addEventListener("click", close);
  box.querySelector("[data-lb-prev]").addEventListener("click", () => show(index - 1));
  box.querySelector("[data-lb-next]").addEventListener("click", () => show(index + 1));
  box.addEventListener("click", e => { if (e.target === box) close(); });
  box.addEventListener("keydown", e => {
    if (e.key === "ArrowLeft") show(index - 1);
    if (e.key === "ArrowRight") show(index + 1);
  });

  // swipe between photos on touch screens
  let startX = null;
  img.addEventListener("pointerdown", e => { startX = e.clientX; });
  img.addEventListener("pointerup", e => {
    if (startX === null) return;
    const dx = e.clientX - startX;
    startX = null;
    if (Math.abs(dx) > 40) show(index + (dx < 0 ? 1 : -1));
  });

  // the viewer's button labels follow the language switch
  const label = () => box.querySelectorAll("[data-lb-label]").forEach(b => b.setAttribute("aria-label", t(b.dataset.lbLabel)));
  label();
  new MutationObserver(label).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
})();
