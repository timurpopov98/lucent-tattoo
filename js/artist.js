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

  // a wall of polaroids thrown on the table: every work is a polaroid, they overlap a little,
  // straighten up and come forward when you point at them
  grid.className = "pwall";
  const rnd = i => { const x = Math.sin(i * 127.1 + slug.length * 311.7) * 43758.5453; return x - Math.floor(x); };
  const num = i => String(i + 1).padStart(2, "0");
  const items = [
    ...artist.works.map((file, i) => `
    <figure class="pw" data-pw>
      <button class="pw__photo" type="button" data-open="${i}" aria-label="${artist.name} ${num(i)}">
        <img src="${base}${file}" alt="" loading="${i < 6 ? "eager" : "lazy"}">
      </button>
      <figcaption><span>${artist.name}</span><span>Lucent · № ${num(i)}</span></figcaption>
    </figure>`),
    ...(artist.works.length ? [] : artist.styles.map(key => `
    <figure class="pw pw--soon" data-pw>
      <div class="pw__photo"><span class="hand" data-i18n="${key}">${t(key)}</span></div>
      <figcaption><span>${artist.name}</span><span data-i18n="works.soon">${t("works.soon")}</span></figcaption>
    </figure>`)),
    `
    <figure class="pw pw--ig" data-pw>
      <a class="pw__photo" href="https://www.instagram.com/${artist.instagram}/" target="_blank" rel="noopener">
        <span class="pw__ig-text" data-i18n="d.more">${t("d.more")}</span>
        <span class="pw__ig-handle"><svg aria-hidden="true"><use href="#i-ig"/></svg>@${artist.instagram}</span>
      </a>
      <figcaption><span>Instagram</span><span>↗</span></figcaption>
    </figure>`
  ];
  grid.innerHTML = items.join("");
  const cards = [...grid.querySelectorAll("[data-pw]")];

  function layout() {
    const W = grid.clientWidth;
    const cols = W > 1100 ? 4 : W > 720 ? 3 : 2;
    const cell = W / cols;
    const base = Math.min(cell * (cols === 2 ? 0.92 : 0.82), 340);
    let bottom = 0;
    cards.forEach((c, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      const w = base * (0.86 + rnd(i) * 0.26);
      const x = col * cell + (cell - w) / 2 + (rnd(i + 50) - 0.5) * cell * 0.34;
      const y = row * base * 1.02 + (col % 2) * base * 0.36 + (rnd(i + 90) - 0.5) * base * 0.22;
      const r = (i % 2 ? 1 : -1) * (2.5 + rnd(i + 130) * 7);   // always a little crooked, alternating sides
      c.style.width = w + "px";
      c.style.setProperty("--pad", (w * 0.055).toFixed(1) + "px");
      c.style.setProperty("--x", Math.max(0, Math.min(W - w, x)) + "px");
      c.style.setProperty("--y", y + "px");
      c.style.setProperty("--r", r.toFixed(1) + "deg");
      c.style.zIndex = 1 + ((i * 7) % cards.length);
      bottom = Math.max(bottom, y + w * 1.22);
    });
    grid.style.height = bottom + 40 + "px";
  }
  layout();
  new ResizeObserver(layout).observe(grid);
  grid.querySelectorAll("img").forEach(im => im.addEventListener("load", layout, { once: true }));

  // float at slightly different speeds while the page scrolls
  if (window.gsap && window.ScrollTrigger && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    gsap.registerPlugin(ScrollTrigger);
    cards.forEach((c, i) => {
      const amp = () => Math.min(1, grid.clientWidth / 1100);   // smaller drift on narrow screens
      gsap.fromTo(c, { "--py": () => (30 + rnd(i + 7) * 70) * amp() + "px" }, { "--py": () => -(25 + rnd(i + 3) * 60) * amp() + "px", ease: "none", immediateRender: true,
        scrollTrigger: { trigger: grid, start: "top bottom", end: "bottom top", scrub: .6, invalidateOnRefresh: true } });
    });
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
