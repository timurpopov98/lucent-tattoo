// Shared by every page: language, nav, smooth scroll, cursor label, handwriting, heading reveals.
(() => {
  const I18N = window.LUCENT_I18N;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hasGsap = typeof window.gsap !== "undefined";
  const listeners = [];   // other scripts subscribe to language changes

  /* ---------- headings split into words ---------- */
  function split(el) {
    const words = el.textContent.trim().split(/\s+/);
    el.innerHTML = words.map(w => `<span class="split-line"><span>${w}</span></span>`).join(" ");
  }

  /* ---------- language ---------- */
  const STORE_KEY = "lucent-lang";
  function readLang() {
    try { const v = localStorage.getItem(STORE_KEY); if (v && I18N[v]) return v; } catch (e) {}
    return (navigator.language || "").toLowerCase().startsWith("bg") ? "bg" : "en";
  }
  let currentLang = readLang();
  let writer = null;
  const t = (key, vars) => {
    let v = (I18N[currentLang] && I18N[currentLang][key]) ?? I18N.en[key] ?? key;
    if (vars) Object.keys(vars).forEach(k => { v = v.replace(`{${k}}`, vars[k]); });
    return v;
  };

  function setLang(lang) {
    currentLang = lang;
    const dict = I18N[lang];
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-i18n]").forEach(el => {
      const v = dict[el.dataset.i18n];
      if (v != null) el.innerHTML = v;
    });
    document.querySelectorAll("[data-i18n-ph]").forEach(el => {
      const v = dict[el.dataset.i18nPh];
      if (v != null) el.placeholder = v;
    });
    document.querySelectorAll("[data-split]").forEach(split);
    document.querySelectorAll("[data-lang]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.lang === lang)));
    listeners.forEach(fn => fn(lang));
    if (writer) writer.refresh();
    try { localStorage.setItem(STORE_KEY, lang); } catch (e) {}
    if (hasGsap && window.ScrollTrigger) ScrollTrigger.refresh();
  }

  document.querySelectorAll("[data-lang]").forEach(b => b.addEventListener("click", () => {
    if (b.dataset.lang === currentLang) return;
    if (hasGsap && !reduced) {
      gsap.fromTo("main [data-i18n], main [data-split]", { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .45, stagger: .003, ease: "power2.out" });
    }
    setLang(b.dataset.lang);
  }));

  const year = document.querySelector("[data-year]");
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- nav and mobile menu ---------- */
  const nav = document.querySelector("[data-nav]");
  const menu = document.querySelector("[data-menu]");
  const toggle = document.querySelector("[data-menu-toggle]");
  let lastY = 0;
  function onScroll(y) {
    if (!nav) return;
    nav.classList.toggle("is-scrolled", y > 40);
    const menuOpen = toggle && toggle.getAttribute("aria-expanded") === "true";
    nav.classList.toggle("is-hidden", !menuOpen && y > lastY + 2 && y > 500);
    if (y < lastY - 2) nav.classList.remove("is-hidden");
    lastY = y;
  }
  window.addEventListener("scroll", () => onScroll(window.scrollY), { passive: true });

  function setMenu(open) {
    if (!menu || !toggle) return;
    toggle.setAttribute("aria-expanded", String(open));
    menu.hidden = !open;
    document.body.style.overflow = open ? "hidden" : "";
    if (window.Lucent && window.Lucent.lenis) open ? window.Lucent.lenis.stop() : window.Lucent.lenis.start();
    if (open && hasGsap && !reduced) gsap.from(menu.querySelectorAll("nav a"), { yPercent: 60, opacity: 0, duration: .6, stagger: .05, ease: "expo.out" });
  }
  if (toggle) {
    toggle.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") !== "true"));
    menu.querySelectorAll("a").forEach(a => a.addEventListener("click", () => setMenu(false)));
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !menu.hidden) { setMenu(false); toggle.focus(); } });
  }

  // highlight the section in view
  const navLinks = [...document.querySelectorAll('.nav__links a[href^="#"]')];
  if (navLinks.length && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) return;
      navLinks.forEach(a => a.classList.toggle("is-active", a.getAttribute("href") === "#" + e.target.id));
    }), { rootMargin: "-45% 0px -50% 0px" });
    navLinks.forEach(a => { const s = document.querySelector(a.getAttribute("href")); if (s) io.observe(s); });
  }

  /* ---------- cursor label over things you can drag or turn ---------- */
  const cursor = document.querySelector(".cursor");
  if (cursor && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    const label = cursor.querySelector(".cursor__label");
    let x = -100, y = -100, cx = x, cy = y, raf = 0;
    const loop = () => {
      cx += (x - cx) * .25; cy += (y - cy) * .25;
      cursor.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      raf = Math.abs(x - cx) + Math.abs(y - cy) > .3 ? requestAnimationFrame(loop) : 0;
    };
    window.addEventListener("pointermove", e => {
      x = e.clientX; y = e.clientY;
      if (!raf) raf = requestAnimationFrame(loop);
      const target = e.target.closest && e.target.closest("[data-cursor]");
      if (target && !e.target.closest("a, button, input, label")) {
        label.textContent = t("cursor." + target.dataset.cursor);
        cursor.classList.add("is-on");
      } else cursor.classList.remove("is-on");
    }, { passive: true });
    document.addEventListener("pointerleave", () => cursor.classList.remove("is-on"));
  }

  window.Lucent = { t, lang: () => currentLang, onLang: fn => listeners.push(fn), reduced, lenis: null };

  setLang(currentLang);

  if (!hasGsap) return;
  gsap.registerPlugin(ScrollTrigger);
  if (reduced) return;

  /* ---------- smooth scroll ---------- */
  if (window.Lenis) {
    const lenis = new Lenis({ lerp: 0.1 });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(time => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    window.Lucent.lenis = lenis;
    document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener("click", e => {
      const id = a.getAttribute("href");
      const target = id === "#top" ? 0 : document.querySelector(id);
      if (target == null) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: id === "#top" ? 0 : -70, duration: 1.3 });
      history.replaceState(null, "", id);
    }));
  }

  /* ---------- handwriting writes itself, letter by letter ---------- */
  writer = (() => {
    const esc = c => c.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const isHand = el => getComputedStyle(el).fontFamily.includes("Permanent Marker");
    function prep(el) {
      const text = el.textContent;
      el.setAttribute("aria-label", text.trim());
      el.innerHTML = text.split(/(\s+)/).map(part => /^\s*$/.test(part) ? part :
        `<span class="w" aria-hidden="true">${[...part].map(c => `<span class="ch">${esc(c)}</span>`).join("")}</span>`).join("");
      gsap.set(el.querySelectorAll(".ch"), { opacity: 0, clipPath: "inset(-30% 100% -30% 0)" });
    }
    function write(el) {
      gsap.to(el.querySelectorAll(".ch"), {
        opacity: 1, clipPath: "inset(-30% 0% -30% 0)", duration: .2, ease: "power1.inOut", stagger: .04,
        delay: el.closest(".hero") ? 1.4 : el.closest(".dossier") ? .9 : .1
      });
    }
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      write(e.target);
    }), { threshold: .5 });
    return {
      refresh() {
        document.querySelectorAll("[data-i18n], [data-write]").forEach(el => {
          if (el.querySelector("[data-i18n]") || el.closest("[data-marquee]") || !isHand(el)) return;
          io.unobserve(el);
          prep(el);
          io.observe(el);
        });
      }
    };
  })();
  writer.refresh();

  /* ---------- headings rise word by word ---------- */
  const riseHeadings = () => document.querySelectorAll("[data-split]").forEach(el => {
    gsap.from(el.querySelectorAll(".split-line > span"), {
      yPercent: 105, duration: 1.05, ease: "expo.out", stagger: .06,
      scrollTrigger: { trigger: el, start: "top 88%", once: true }
    });
  });
  riseHeadings();

  if (nav) gsap.from(nav, { opacity: 0, y: -12, duration: .9, delay: .2, ease: "expo.out", clearProps: "transform,opacity" });
  window.addEventListener("load", () => ScrollTrigger.refresh());
})();
