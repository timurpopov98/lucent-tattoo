// Home page: the magnetic board you can rearrange,
// the artist cards, the ear map, the request slip, the washing line of events, the journal strip, the map.
(() => {
  const L = window.Lucent;
  const t = L.t;
  const reduced = L.reduced;
  const hasGsap = typeof window.gsap !== "undefined";
  const anim = hasGsap && !reduced;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- hero film pause ---------- */
  const video = document.querySelector("[data-hero-video]");
  const pauseBtn = document.querySelector("[data-pause]");
  const pauseLabel = document.querySelector("[data-pause-label]");
  function syncPause() {
    if (!video || !pauseBtn) return;
    const key = video.paused ? "hero.play" : "hero.pause";
    pauseLabel.dataset.i18n = key;
    pauseLabel.textContent = t(key);
    pauseBtn.setAttribute("aria-pressed", String(video.paused));
  }
  if (video && pauseBtn) {
    pauseBtn.addEventListener("click", e => { e.stopPropagation(); video.paused ? video.play() : video.pause(); });
    pauseBtn.addEventListener("pointerdown", e => e.stopPropagation());
    video.addEventListener("play", syncPause);
    video.addEventListener("pause", syncPause);
    if (reduced) video.pause();
    L.onLang(syncPause);
    syncPause();
  }

  /* ---------- the magnetic board ----------
     Everything on the board can be picked up: polaroids, letter beads, magnets, stickers.
     Whatever sits on top of the thing you grab travels with it, the way magnets hold a photo. */
  const board = document.querySelector("[data-board]");
  const boardItems = document.querySelector("[data-board-items]");
  if (board && boardItems) {
    const state = new WeakMap();
    let z = 1;
    const S = el => { let s = state.get(el); if (!s) state.set(el, s = { x: 0, y: 0, r: 0, s: 1, br: 0, riders: null }); return s; };
    const rand = (a, b) => a + Math.random() * (b - a);
    const rad = d => d * Math.PI / 180;
    const visible = el => el.offsetWidth > 0;

    function apply(el) {
      const s = S(el);
      el.style.translate = `${s.x.toFixed(1)}px ${s.y.toFixed(1)}px`;
      el.style.rotate = `${s.r.toFixed(2)}deg`;
      el.style.scale = s.s.toFixed(3);
      if (s.riders) moveRiders(el);
    }
    const center = el => { const s = S(el); return { x: el.offsetLeft + el.offsetWidth / 2 + s.x, y: el.offsetTop + el.offsetHeight / 2 + s.y }; };
    const angle = el => { const s = S(el); return s.br + s.r; };

    // is point p inside element el (taking its rotation into account)?
    function inside(el, p) {
      const c = center(el), a = -rad(angle(el)), dx = p.x - c.x, dy = p.y - c.y;
      const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
      return Math.abs(lx) < el.offsetWidth / 2 && Math.abs(ly) < el.offsetHeight / 2;
    }
    function moveRiders(el) {
      const s = S(el), c = center(el), dr = s.r - s.riders.r0, a = rad(dr);
      for (const rd of s.riders.list) {
        const rs = S(rd.el);
        const ox = rd.ox * Math.cos(a) - rd.oy * Math.sin(a), oy = rd.ox * Math.sin(a) + rd.oy * Math.cos(a);
        rs.x = c.x + ox - (rd.el.offsetLeft + rd.el.offsetWidth / 2);
        rs.y = c.y + oy - (rd.el.offsetTop + rd.el.offsetHeight / 2);
        rs.r = rd.r0 + dr;
        rd.el.style.translate = `${rs.x.toFixed(1)}px ${rs.y.toFixed(1)}px`;
        rd.el.style.rotate = `${rs.r.toFixed(2)}deg`;
      }
    }

    // place a bead or magnet at a point given in the polaroid's own coordinates
    function stick(pol, el, lx, ly, size, extraRot) {
      const c = center(pol), a = rad(angle(pol));
      const x = c.x + lx * Math.cos(a) - ly * Math.sin(a), y = c.y + lx * Math.sin(a) + ly * Math.cos(a);
      el.style.setProperty("--w", size + "px");
      el.style.width = size + "px";
      el.style.left = (x - size / 2) + "px";
      el.style.top = (y - size / 2) + "px";
      S(el).br = angle(pol) + extraRot;
      el.style.setProperty("--r", S(el).br + "deg");
      el.style.zIndex = ++z;
      boardItems.appendChild(el);
    }

    function layout() {
      boardItems.querySelectorAll(".bead, .mag").forEach(n => n.remove());
      z = 1;
      boardItems.querySelectorAll("[data-drag]").forEach(el => {
        const s = S(el); Object.assign(s, { x: 0, y: 0, r: 0, s: 1, riders: null });
        s.br = parseFloat(getComputedStyle(el).getPropertyValue("--r")) || 0;
        el.style.zIndex = ++z; apply(el);
      });
      const CHROME = ["star1", "spark1", "flower", "star2", "spark2", "star3"];
      boardItems.querySelectorAll("[data-pol]").forEach((pol, pi) => {
        const w = pol.offsetWidth, h = pol.offsetHeight;
        // a chrome magnet (star, sparkle or flower) holds the photo at the top
        const mag = document.createElement("span");
        mag.className = "mag mag--chrome"; mag.dataset.drag = ""; mag.setAttribute("aria-hidden", "true");
        mag.style.backgroundImage = `url("assets/img/board/chrome_${CHROME[pi % CHROME.length]}.webp")`;
        stick(pol, mag, rand(-.12, .12) * w, -h / 2 + h * .03, Math.max(32, w * .27), rand(-18, 18));
        // the name, spelled in letter beads on the white strip
        const letters = [...t(pol.dataset.name).toUpperCase()].filter(ch => ch.trim());
        const size = Math.max(14, Math.min(w * .13, (w * .86) / (letters.length * 1.1)));
        letters.forEach((ch, i) => {
          const b = document.createElement("span");
          b.className = "bead"; b.dataset.drag = ""; b.textContent = ch; b.setAttribute("aria-hidden", "true");
          const lx = (i - (letters.length - 1) / 2) * size * 1.1 + rand(-1.5, 1.5);
          stick(pol, b, lx, h * .39 + rand(-.08, .08) * size, size, rand(-9, 9));
        });
        pol.setAttribute("aria-label", t(pol.dataset.name));
      });
    }

    // pick up, carry, let go: it slides a little and clicks back onto the metal
    boardItems.addEventListener("pointerdown", e => {
      const el = e.target.closest("[data-drag]");
      if (!el || e.button !== 0) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      const s = S(el);
      if (hasGsap) gsap.killTweensOf(s);
      // things lying on top of it come along
      const myZ = +el.style.zIndex || 0;
      const c0 = center(el);
      const list = [...boardItems.querySelectorAll("[data-drag]")]
        .filter(o => o !== el && visible(o) && (+o.style.zIndex || 0) > myZ && inside(el, center(o)))
        .sort((a, b) => a.style.zIndex - b.style.zIndex)
        .map(o => { const oc = center(o); if (hasGsap) gsap.killTweensOf(S(o)); return { el: o, ox: oc.x - c0.x, oy: oc.y - c0.y, r0: S(o).r }; });
      s.riders = list.length ? { list, r0: s.r } : null;
      el.style.zIndex = ++z;
      list.forEach(rd => { rd.el.style.zIndex = ++z; });
      el.classList.add("is-grabbed");
      let lx = e.clientX, ly = e.clientY, lt = performance.now(), vx = 0, vy = 0;
      if (hasGsap) gsap.to(s, { s: 1.05, duration: .2, ease: "power2.out", onUpdate: () => apply(el) });

      const move = ev => {
        const now = performance.now(), dt = Math.max(1, now - lt);
        const dx = ev.clientX - lx, dy = ev.clientY - ly;
        s.x += dx; s.y += dy;
        vx = vx * .7 + (dx / dt) * 16 * .3;
        vy = vy * .7 + (dy / dt) * 16 * .3;
        s.r = clamp(s.r * .9 + vx * .3, -16, 16);
        lx = ev.clientX; ly = ev.clientY; lt = now;
        apply(el);
      };
      const up = () => {
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerup", up);
        el.removeEventListener("pointercancel", up);
        el.classList.remove("is-grabbed");
        const W = boardItems.clientWidth, H = boardItems.clientHeight, w = el.offsetWidth, h = el.offsetHeight;
        const tx = clamp(s.x + vx * 10, -el.offsetLeft - w * .3, W - el.offsetLeft - w * .7);
        const ty = clamp(s.y + vy * 10, -el.offsetTop - h * .3, H - el.offsetTop - h * .7);
        const tr = clamp(s.r + vx * .4, -12, 12);
        const done = () => { s.riders = null; };
        if (hasGsap && !reduced) {
          gsap.to(s, { x: tx, y: ty, r: tr, duration: .7, ease: "power3.out", onUpdate: () => apply(el), onComplete: done });
          gsap.to(s, { s: 1, duration: .55, ease: "elastic.out(1.1, .45)" });   // the click onto the metal
        } else { Object.assign(s, { x: tx, y: ty, r: tr, s: 1 }); apply(el); done(); }
      };
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", up);
    });

    // the metal catches the light where the pointer is
    board.addEventListener("pointermove", e => {
      const r = board.getBoundingClientRect();
      board.style.setProperty("--mx", ((e.clientX - r.left) / r.width * 100).toFixed(1) + "%");
      board.style.setProperty("--my", ((e.clientY - r.top) / r.height * 100).toFixed(1) + "%");
    }, { passive: true });

    const ready = () => {
      layout();
      // photos land first, then the magnets and letters click on
      if (anim) {
        const pols = boardItems.querySelectorAll("[data-drag]:not(.bead):not(.mag)");
        const bits = boardItems.querySelectorAll(".bead, .mag");
        gsap.set([...pols, ...bits], { opacity: 0 });
        ScrollTrigger.create({
          trigger: board, start: "top 70%", once: true,
          onEnter: () => {
            pols.forEach((el, i) => {
              const st = S(el);
              gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: .3, delay: i * .05, clearProps: "opacity" });
              gsap.fromTo(st, { y: -120, r: rand(-20, 20) }, { y: 0, r: 0, duration: .9, delay: i * .05, ease: "back.out(1.2)", onUpdate: () => apply(el) });
            });
            bits.forEach((el, i) => {
              const st = S(el), d = .7 + i * .018;
              gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: .15, delay: d, clearProps: "opacity" });
              gsap.fromTo(st, { s: 1.8 }, { s: 1, duration: .45, delay: d, ease: "back.out(2.5)", onUpdate: () => apply(el) });
            });
          }
        });
      }
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(ready); else ready();

    let lastW = boardItems.clientWidth;
    let rt;
    addEventListener("resize", () => {
      clearTimeout(rt);
      rt = setTimeout(() => { if (boardItems.clientWidth !== lastW) { lastW = boardItems.clientWidth; layout(); } }, 200);
    });
    L.onLang(() => layout());
  }

  /* ---------- hero entrance, then the film shrinks into a polaroid on the desk ---------- */
  const word = document.querySelector("[data-hero-word]");
  if (word) word.innerHTML = [...word.textContent].map(c => `<span class="ch">${c}</span>`).join("");
  if (anim && document.querySelector(".hero")) {
    gsap.timeline({ defaults: { ease: "expo.out" }, delay: .1 })
      .from(".hero__card", { scale: 1.12, duration: 2.2, ease: "power3.out", clearProps: "transform" }, 0)
      .from(".hero__word .ch", { yPercent: 105, duration: 1.4, stagger: .07 }, .25)
      .from(".hero__kind, .hero__actions, .hero__pause", { opacity: 0, y: 18, duration: 1, stagger: .1, clearProps: "transform,opacity" }, .8);

    const mm = gsap.matchMedia();
    mm.add({ wide: "(min-width: 861px)", narrow: "(max-width: 860px)" }, ctx => {
      const small = ctx.conditions.narrow;
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: ".hero", start: "top top", end: small ? "+=80%" : "+=110%", pin: true, scrub: .6, anticipatePin: 1 }
      });
      tl.to(".hero__text", { yPercent: -40, opacity: 0, duration: .35 }, 0)
        .to(".hero__shade, .hero__pause", { opacity: 0, duration: .25 }, 0)
        .to(".hero", { backgroundColor: "rgba(236,235,231,0)", duration: .4 }, .05)
        .to(".hero__card", { scale: small ? .78 : .52, rotation: -3.5, yPercent: small ? -4 : 2, duration: 1, ease: "power2.inOut" }, 0)
        .to(".hero__video", { clipPath: small ? "inset(3% 3% 13% 3%)" : "inset(2.6% 2.6% 13% 2.6%)", duration: .55, ease: "power1.inOut" }, .3)
        .to("[data-hero-cap]", { opacity: 1, duration: .25 }, .72)
        .to(".hero__card", { filter: "drop-shadow(0 30px 40px rgba(30,25,20,.28))", duration: .4 }, .5);
      return () => gsap.set(".hero, .hero__card, .hero__video, .hero__text, .hero__shade, .hero__pause, [data-hero-cap]", { clearProps: "all" });
    });

  }

  /* ---------- tape marquee, nudged by scroll speed ---------- */
  const track = document.querySelector("[data-marquee]");
  if (track && anim) {
    track.innerHTML += track.innerHTML;
    const loop = gsap.to(track, { xPercent: -50, duration: 40, ease: "none", repeat: -1 });
    if (L.lenis) L.lenis.on("scroll", ({ velocity }) => {
      gsap.to(loop, { timeScale: 1 + Math.min(Math.abs(velocity) / 5, 5), duration: .25, overwrite: true });
      gsap.to(loop, { timeScale: 1, duration: 1.2, delay: .3 });
    });
  }

  /* ---------- artists: folders that fan their works out, plus the style filter ---------- */
  const cards = [...document.querySelectorAll(".fcard")];
  const touchOnly = window.matchMedia("(hover: none)").matches;
  cards.forEach(card => {
    const works = [...card.querySelectorAll(".work")];
    works.forEach((w, i) => { w.style.setProperty("--i", i); w.style.setProperty("--n", works.length); });
    // on a phone the first tap opens the folder, the second follows the link
    const link = card.querySelector("a.fcard__link, div.fcard__link");
    link.addEventListener("click", e => {
      if (!touchOnly) return;
      if (!card.classList.contains("is-open")) {
        e.preventDefault();
        cards.forEach(c => c.classList.toggle("is-open", c === card));
      }
    });
  });
  if (touchOnly) document.addEventListener("click", e => { if (!e.target.closest(".fcard")) cards.forEach(c => c.classList.remove("is-open")); });

  const filter = document.querySelector("[data-filter]");
  const countEl = document.querySelector("[data-filter-count]");
  let currentStyle = "all";
  function renderCount() {
    if (!countEl) return;
    if (currentStyle === "all") { countEl.textContent = t("filter.count.all"); return; }
    const n = cards.filter(c => !c.classList.contains("is-out")).length;
    countEl.textContent = n === 1 ? t("filter.count.one") : t("filter.count.many", { n });
  }
  if (filter) {
    filter.addEventListener("click", e => {
      const b = e.target.closest("button[data-style]");
      if (!b) return;
      currentStyle = b.dataset.style;
      filter.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      let first = null;
      cards.forEach(c => {
        const match = currentStyle === "all" || c.dataset.styles.split(" ").includes(currentStyle);
        c.classList.toggle("is-out", !match);
        if (match && currentStyle !== "all") {
          first = first || c;
          c.classList.remove("is-pop"); void c.offsetWidth; c.classList.add("is-pop");
        }
      });
      const roster = document.querySelector("[data-roster]");
      if (first && roster.scrollWidth > roster.clientWidth + 4) {
        roster.scrollTo({ left: first.offsetLeft - (roster.clientWidth - first.offsetWidth) / 2, behavior: reduced ? "auto" : "smooth" });
      }
      renderCount();
    });
    cards.forEach(c => c.addEventListener("animationend", () => c.classList.remove("is-pop")));
    L.onLang(renderCount);
    renderCount();
  }

  if (anim) {
    gsap.from(".fcard", {
      opacity: 0, y: 80, rotation: i => (i % 2 ? 8 : -8), duration: 1, stagger: .08, ease: "back.out(1.4)",
      clearProps: "transform,opacity", scrollTrigger: { trigger: ".folders", start: "top 82%", once: true }
    });
  }

  /* ---------- section transitions ---------- */
  if (anim) {
    // the dark room opens like a camera iris
    gsap.fromTo(".piercing", { clipPath: "circle(8% at 50% 60%)" }, {
      clipPath: "circle(75% at 50% 50%)", ease: "power1.out",
      scrollTrigger: { trigger: ".piercing", start: "top 95%", end: "top 15%", scrub: .5 }
    });
    // the request slip slides out of the printer
    gsap.from(".rcpt__paper", { yPercent: -18, clipPath: "inset(0 0 100% 0)", duration: 1.4, ease: "power3.out",
      scrollTrigger: { trigger: ".book__grid", start: "top 70%", once: true } });
    // the tape strip slaps down across the page
    gsap.from(".tape-strip", { scaleX: 0, transformOrigin: "0% 50%", duration: 1.1, ease: "expo.out",
      scrollTrigger: { trigger: ".tape-strip", start: "top 92%", once: true } });
  }

  /* ---------- piercing: flashlight and the ear map ---------- */
  const spot = document.querySelector("[data-spot]");
  if (spot && window.matchMedia("(hover: hover)").matches) {
    spot.addEventListener("pointermove", e => {
      const r = spot.getBoundingClientRect();
      spot.style.setProperty("--mx", `${e.clientX - r.left}px`);
      spot.style.setProperty("--my", `${e.clientY - r.top}px`);
    });
  }
  const ear = document.querySelector("[data-ear]");
  if (ear) {
    const pts = [...ear.querySelectorAll("[data-pt]")];
    const nameEl = ear.querySelector("[data-ear-name]");
    const textEl = ear.querySelector("[data-ear-text]");
    const card = ear.querySelector(".ear__card");
    const pick = (pt, animate) => {
      pts.forEach(p => p.setAttribute("aria-pressed", String(p === pt)));
      const key = "ear." + pt.dataset.pt;
      nameEl.dataset.i18n = key; nameEl.textContent = t(key);
      textEl.dataset.i18n = key + ".t"; textEl.textContent = t(key + ".t");
      if (animate && anim) gsap.fromTo(card, { rotation: -4, y: 10, opacity: .4 }, { rotation: -1, y: 0, opacity: 1, duration: .6, ease: "back.out(2)" });
    };
    pts.forEach(p => p.addEventListener("click", () => pick(p, true)));
    pick(pts[0], false);
    if (anim) {
      const earLines = ear.querySelectorAll(".ear__line");
      earLines.forEach(l => { l.setAttribute("pathLength", "1"); l.style.strokeDasharray = "1 1"; l.style.strokeDashoffset = "1"; });
      gsap.to(earLines, { strokeDashoffset: 0, duration: 2, stagger: .15, ease: "power2.inOut", scrollTrigger: { trigger: ear, start: "top 75%", once: true } });
      gsap.from(pts, { scale: 0, duration: .5, stagger: .1, delay: 1.2, ease: "back.out(3)", scrollTrigger: { trigger: ear, start: "top 75%", once: true } });
    }
  }

  /* ---------- request slip ---------- */
  const form = document.querySelector("[data-slipform]");
  const ticket = document.querySelector("[data-ticket]");
  if (form && ticket) {
    const out = form.querySelector("[data-size-out]");
    const size = form.querySelector("#size");
    const idea = form.querySelector("#idea");
    const ideaOut = ticket.querySelector('[data-t="idea"]');
    const errArtist = form.querySelector('[data-error="artist"]');
    const note = document.querySelector("[data-send-note]");
    const prev = {};

    const state = () => {
      const a = form.querySelector('input[name="artist"]:checked');
      const k = form.querySelector('input[name="kind"]:checked');
      const p = form.querySelector('input[name="place"]:checked');
      return {
        handle: a ? a.value : "", name: a ? t(a.dataset.name) : "",
        kind: k ? t(k.value) : "", place: p ? t(p.value) : "",
        size: `≈ ${size.value} ${t("unit.cm")}`, idea: idea.value.trim(), piercing: k && k.value === "book.k.piercing"
      };
    };
    const setCell = (key, value) => {
      const cell = ticket.querySelector(`[data-t="${key}"]`);
      const v = value || "—";
      if (cell.textContent === v) return;
      cell.textContent = v;
      if (prev[key] !== undefined && anim) { cell.classList.remove("is-new"); void cell.offsetWidth; cell.classList.add("is-new"); }
      prev[key] = v;
    };
    // the receipt's own number, date and time
    const code = String(Math.floor(1000 + Math.random() * 9000));
    ticket.querySelector('[data-t="no"]').textContent = code;
    const stampTime = () => {
      const d = new Date(), z = n => String(n).padStart(2, "0");
      ticket.querySelector('[data-t="date"]').textContent = `${z(d.getDate())}.${z(d.getMonth() + 1)}.${d.getFullYear()}`;
      ticket.querySelector('[data-t="time"]').textContent = `${z(d.getHours())}:${z(d.getMinutes())}`;
      ticket.querySelector('[data-t="code"]').textContent = `#0 5100 ${code}`;
    };
    stampTime(); setInterval(stampTime, 30000);
    const render = () => {
      const s = state();
      out.textContent = `${size.value} ${t("unit.cm")}`;
      setCell("artist", s.name);
      ticket.querySelector('[data-t="handle"]').textContent = s.handle ? `@${s.handle}` : "";
      const k = form.querySelector('input[name="kind"]:checked');
      ticket.querySelectorAll("[data-check]").forEach(c => c.classList.toggle("is-on", !!k && c.dataset.check === k.value));
      setCell("place", s.place);
      setCell("size", s.piercing ? "" : s.size);
      setCell("total", s.piercing ? "" : size.value);
      form.querySelector("[data-size-field]").hidden = !!s.piercing;
      if (s.idea) { ideaOut.removeAttribute("data-i18n"); ideaOut.textContent = s.idea; ideaOut.classList.remove("is-empty"); }
      else { ideaOut.dataset.i18n = "ticket.empty"; ideaOut.textContent = t("ticket.empty"); ideaOut.classList.add("is-empty"); }
      ticket.classList.toggle("is-ready", !!(s.handle && (s.place || s.piercing)));
      if (s.handle) errArtist.hidden = true;
    };
    form.addEventListener("input", render);
    form.addEventListener("change", e => {
      if (e.target.name === "artist") {
        const kindPiercing = form.querySelector('input[name="kind"][value="book.k.piercing"]');
        if (e.target.hasAttribute("data-piercer")) {
          kindPiercing.checked = true;
          const earPlace = form.querySelector('input[name="place"][value="p.ear"]');
          if (!form.querySelector('input[name="place"]:checked')) earPlace.checked = true;
        } else if (kindPiercing.checked) {
          form.querySelector('input[name="kind"][value="book.k.tattoo"]').checked = true;
        }
      }
      render();
    });
    form.addEventListener("submit", e => e.preventDefault());
    // an artist page links here with ?artist=<instagram handle> to pick that artist
    const pick = new URLSearchParams(location.search).get("artist");
    const pre = pick && [...form.querySelectorAll('input[name="artist"]')].find(i => i.value === pick);
    if (pre) { pre.checked = true; pre.dispatchEvent(new Event("change", { bubbles: true })); }
    L.onLang(render);
    render();

    document.querySelector("[data-send]").addEventListener("click", () => {
      const s = state();
      if (!s.handle) {
        errArtist.hidden = false;
        const first = form.querySelector('input[name="artist"]');
        first.focus({ preventScroll: true });
        if (L.lenis) L.lenis.scrollTo(form, { offset: -110 }); else form.scrollIntoView({ behavior: "smooth" });
        return;
      }
      const lines = [t("msg.hello", { name: s.name })];
      if (s.kind) lines.push(`${t("msg.kind")}: ${s.kind}`);
      if (s.place) lines.push(`${t("msg.place")}: ${s.place}`);
      if (!s.piercing) lines.push(`${t("msg.size")}: ${s.size}`);
      if (s.idea) lines.push(`${t("msg.idea")}: ${s.idea}`);
      const msg = lines.join("\n");
      const open = () => window.open(`https://ig.me/m/${s.handle}`, "_blank", "noopener");
      const done = () => { note.removeAttribute("data-i18n"); note.textContent = t("ticket.copied"); };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(msg).then(done, () => {}).finally(open);
      else { open(); }
      if (anim) gsap.fromTo(ticket, { y: 0 }, { y: -14, duration: .18, yoyo: true, repeat: 1, ease: "power2.out" });
    });
  }

  /* ---------- the washing line ----------
     Cards hang from clothespins on sagging ropes. Brush past one and it swings;
     grab one to slide it along the rope or pull it down, let go and it bounces back. */
  const line = document.querySelector("[data-line]");
  const ropesSvg = document.querySelector("[data-ropes]");
  if (line && ropesSvg) {
    const NS = "http://www.w3.org/2000/svg";
    const cards = [...line.querySelectorAll("[data-hang]")].map((el, i) => ({ el, i, x: 0, homeX: 0, pull: 0, vp: 0, th: 0, w: 0, rope: 0, phase: Math.random() * 6 }));
    let ropes = [], W = 0, running = false, visibleNow = false, grabbed = null, last = performance.now(), clock = 0;
    const OVER = 60;   // ropes run past the screen edges

    function layout() {
      W = line.clientWidth;
      const per = W >= 1100 ? 4 : W >= 700 ? 3 : 2;
      const rows = Math.ceil(cards.length / per);
      cards.forEach(c => { c.w = c.el.offsetWidth; c.h = c.el.offsetHeight; });
      const gap = W < 700 ? 60 : 90;
      const sag = Math.min(70, W * .045);
      ropes = [];
      ropesSvg.innerHTML = "";
      let y = 40;
      for (let r = 0; r < rows; r++) {
        const y0 = y;
        y += Math.max(...cards.slice(r * per, r * per + per).map(c => c.h)) + sag + gap;
        const rope = { y0, sag, cards: [] };
        rope.base = x => { const t = (x + OVER) / (W + 2 * OVER); return y0 + 4 * sag * t * (1 - t); };
        rope.path = document.createElementNS(NS, "path"); rope.path.setAttribute("class", "rope");
        rope.twist = document.createElementNS(NS, "path"); rope.twist.setAttribute("class", "rope-twist");
        ropesSvg.append(rope.path, rope.twist);
        ropes.push(rope);
      }
      cards.forEach((c, k) => {
        const r = Math.floor(k / per), j = k % per, inRow = Math.min(per, cards.length - r * per);
        c.rope = r; ropes[r].cards.push(c);
        c.homeX = c.x = W * (j + .5) / inRow + (Math.random() - .5) * W * .03;
        c.pull = 0; c.vp = 0;
      });
      line.style.height = (y - gap + 30) + "px";
      draw();
    }

    // a smooth curve through the clothespins (Catmull-Rom turned into Béziers)
    function curve(pts) {
      let d = `M${pts[0][0]},${pts[0][1]}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
        d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`;
      }
      return d;
    }
    const pinY = c => ropes[c.rope].base(c.x) + c.pull;

    function draw() {
      for (const rope of ropes) {
        const sorted = [...rope.cards].sort((a, b) => a.x - b.x);
        const pts = [[-OVER, rope.y0], ...sorted.map(c => [c.x, pinY(c)]), [W + OVER, rope.y0]];
        const d = curve(pts);
        rope.path.setAttribute("d", d); rope.twist.setAttribute("d", d);
      }
      for (const c of cards) {
        c.el.style.transform = `translate(${(c.x - c.w / 2).toFixed(1)}px, ${(pinY(c) + 2).toFixed(1)}px) rotate(${c.th.toFixed(2)}deg)`;
      }
    }

    function step(now) {
      const dt = Math.min(.033, (now - last) / 1000); last = now; clock += dt;
      for (const c of cards) {
        // swing: a damped pendulum, plus a faint breeze
        const breeze = reduced ? 0 : Math.sin(clock * 1.1 + c.phase) * 1.2 + Math.sin(clock * 2.3 + c.phase * 2) * .4;
        const acc = -26 * (c.th - breeze) - 2.4 * (c.om || 0);
        c.om = (c.om || 0) + acc * dt; c.th += c.om * dt;
        c.th = clamp(c.th, -40, 40);
        if (c !== grabbed) {   // the rope springs back up
          const ap = -140 * c.pull - 7 * c.vp;
          c.vp += ap * dt; c.pull += c.vp * dt;
        }
      }
      draw();
      if (running) requestAnimationFrame(step);
    }
    const start = () => { if (!running && visibleNow) { running = true; last = performance.now(); requestAnimationFrame(step); } };
    new IntersectionObserver(es => { visibleNow = es[0].isIntersecting; if (visibleNow) start(); else running = false; }).observe(line);

    // brushing past a card makes it swing
    let px = null, pt = 0;
    line.addEventListener("pointermove", e => {
      if (e.pointerType !== "mouse") return;
      const r = line.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, now = performance.now();
      if (px !== null && !grabbed) {
        const vx = (x - px) / Math.max(8, now - pt) * 16;
        for (const c of cards) {
          const top = pinY(c);
          if (Math.abs(x - c.x) < c.w / 2 && y > top && y < top + c.h) c.om = (c.om || 0) - vx * 4.5 * ((y - top) / c.h + .3);
        }
      }
      px = x; pt = now;
    });
    line.addEventListener("pointerleave", () => { px = null; });

    // grab: slide along the rope, pull it down; let go and it bounces
    line.addEventListener("pointerdown", e => {
      const el = e.target.closest("[data-hang]");
      if (!el || e.button !== 0) return;
      const c = cards.find(k => k.el === el);
      el.setPointerCapture(e.pointerId);
      grabbed = c; el.classList.add("is-grabbed");
      const r = line.getBoundingClientRect();
      const offX = e.clientX - r.left - c.x, startY = e.clientY, startPull = c.pull;
      let lx = e.clientX, lt = performance.now(), vy = 0, ly = e.clientY;
      const rope = ropes[c.rope];
      const move = ev => {
        const now = performance.now(), dt = Math.max(8, now - lt);
        const sorted = [...rope.cards].sort((a, b) => a.x - b.x), idx = sorted.indexOf(c);
        const prev = sorted[idx - 1], next = sorted[idx + 1];
        const minX = prev ? prev.x + (prev.w + c.w) * .32 : c.w * .3;
        const maxX = next ? next.x - (next.w + c.w) * .32 : W - c.w * .3;
        const nx = clamp(ev.clientX - r.left - offX, minX, maxX);
        c.om = (c.om || 0) - (nx - c.x) / dt * 16 * 6;
        c.x = nx;
        c.pull = clamp(startPull + (ev.clientY - startY) * .8, -15, 170);
        vy = (ev.clientY - ly) / dt * 1000; ly = ev.clientY; lx = ev.clientX; lt = now;
      };
      const up = () => {
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerup", up);
        el.removeEventListener("pointercancel", up);
        el.classList.remove("is-grabbed");
        c.vp = clamp(vy * .4, -900, 900);
        grabbed = null;
      };
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", up);
    });

    // the cards come in on the wind
    let laid = false;
    const init = () => { layout(); laid = true;
      if (anim) {
        cards.forEach((c, k) => { c.pull = -60; c.th = (k % 2 ? 1 : -1) * 30; c.vp = 0; });
        draw();
        cards.forEach(c => c.el.style.opacity = 0);
        ScrollTrigger.create({ trigger: line, start: "top 80%", once: true, onEnter: () => {
          cards.forEach((c, k) => setTimeout(() => { c.el.style.transition = "opacity .4s"; c.el.style.opacity = 1; c.vp = 300; }, k * 110));
        } });
      }
    };
    const imgs = [...line.querySelectorAll("img")];
    Promise.all(imgs.map(im => im.complete ? 0 : new Promise(res => { im.addEventListener("load", res, { once: true }); im.addEventListener("error", res, { once: true }); im.loading = "eager"; })))
      .then(() => (document.fonts ? document.fonts.ready : 0)).then(init);
    let lw = 0, rt;
    addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { if (laid && line.clientWidth !== lw) { lw = line.clientWidth; layout(); } }, 200); });
    L.onLang(() => setTimeout(() => { if (laid) layout(); }, 50));
  }

  /* ---------- journal strip: drag with the mouse, it glides ---------- */
  const strip = document.querySelector("[data-strip]");
  if (strip) {
    let down = false, sx = 0, sl = 0, moved = 0, lx = 0, lt = 0, v = 0;
    strip.addEventListener("pointerdown", e => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      down = true; moved = 0; sx = lx = e.clientX; sl = strip.scrollLeft; lt = performance.now(); v = 0;
      if (hasGsap) gsap.killTweensOf(strip);
    });
    window.addEventListener("pointermove", e => {
      if (!down) return;
      const dx = e.clientX - sx;
      moved = Math.max(moved, Math.abs(dx));
      if (moved > 5) strip.classList.add("is-dragging");
      strip.scrollLeft = sl - dx;
      const now = performance.now();
      v = (e.clientX - lx) / Math.max(1, now - lt); lx = e.clientX; lt = now;
    });
    window.addEventListener("pointerup", () => {
      if (!down) return;
      down = false;
      strip.classList.remove("is-dragging");
      if (hasGsap && !reduced) gsap.to(strip, { scrollLeft: strip.scrollLeft - v * 400, duration: .9, ease: "power3.out" });
    });
    strip.addEventListener("click", e => { if (moved > 5) { e.preventDefault(); e.stopPropagation(); } }, true);
    if (anim) gsap.from(".cut", { opacity: 0, x: 120, rotation: 8, duration: 1, stagger: .1, ease: "expo.out", clearProps: "transform,opacity",
      scrollTrigger: { trigger: strip, start: "top 85%", once: true } });
  }

  /* ---------- guest spots: split-flap board + boarding pass stub ---------- */
  const flapboard = document.querySelector("[data-flapboard]");
  if (flapboard) {
    const CHARS = " ABCDEFGHIJKLMNOPQRSTUVWXYZАБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЬЮЯ0123456789.-?";
    const groups = [...flapboard.querySelectorAll("[data-flaps]")];
    const textOf = g => (g.dataset.text || t(g.dataset.key) || g.textContent || "").toUpperCase();
    groups.forEach(g => {
      const n = +g.dataset.flaps;
      g.setAttribute("aria-label", textOf(g));
      g.innerHTML = Array.from({ length: n }, () => '<span class="flap" aria-hidden="true"> </span>').join("");
    });
    const timers = new WeakMap();
    const flipTo = (g, instant) => {
      const target = textOf(g).slice(0, +g.dataset.flaps).padEnd(+g.dataset.flaps, " ");
      g.setAttribute("aria-label", target.trim());
      const cells = [...g.children];
      clearInterval(timers.get(g));
      if (instant || reduced) { cells.forEach((c, i) => (c.textContent = target[i])); return; }
      const left = cells.map((c, i) => (target[i] === " " && c.textContent === " " ? 0 : 3 + i + Math.floor(Math.random() * 5)));
      const id = setInterval(() => {
        let busy = false;
        cells.forEach((c, i) => {
          if (left[i] <= 0) return;
          left[i]--; busy = true;
          c.textContent = left[i] ? CHARS[Math.floor(Math.random() * CHARS.length)] : target[i];
          c.classList.remove("is-flip"); void c.offsetWidth; c.classList.add("is-flip");
        });
        if (!busy) clearInterval(id);
      }, 70);
      timers.set(g, id);
    };
    const rows = [...flapboard.querySelectorAll("[data-flaprow]")];
    const flipRow = (row, delay = 0) => setTimeout(() => row.querySelectorAll("[data-flaps]").forEach(g => flipTo(g)), delay);
    const flipAll = () => rows.forEach((r, i) => flipRow(r, i * 260));
    let seen = false;
    if (anim) ScrollTrigger.create({ trigger: flapboard, start: "top 80%", once: true, onEnter: () => { seen = true; flipAll(); } });
    else { seen = true; groups.forEach(g => flipTo(g, true)); }
    rows.forEach(r => r.addEventListener("pointerenter", () => seen && flipRow(r)));
    L.onLang?.(() => (seen ? flipAll() : groups.forEach(g => g.setAttribute("aria-label", textOf(g)))));

    const clock = flapboard.querySelector("[data-clock]");
    const tick = () => {
      if (clock) clock.textContent = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Sofia" }).format(new Date());
    };
    tick(); setInterval(tick, 20000);
  }
  const pass = document.querySelector("[data-pass]");
  const stub = pass?.querySelector("[data-stub]");
  if (stub) {
    stub.addEventListener("click", () => {
      if (pass.classList.contains("is-torn")) return;
      pass.classList.add("is-torn"); stub.classList.add("is-torn");
      setTimeout(() => {
        stub.classList.remove("is-torn"); pass.classList.remove("is-torn");
        if (!reduced) stub.animate([{ opacity: 0, transform: "translateY(-20px)" }, { opacity: 1, transform: "none" }], { duration: 500, easing: "ease-out" });
      }, 4200);
    });
    if (anim) gsap.from(pass, { y: 80, rotation: 8, opacity: 0, duration: 1.1, ease: "back.out(1.3)", clearProps: "transform,opacity",
      scrollTrigger: { trigger: pass, start: "top 85%", once: true } });
  }

  /* ---------- the map: a real Google map pinned up like a photo ---------- */
  const map = document.querySelector("[data-map]");
  const mapFrame = document.querySelector("[data-map-iframe]");
  if (mapFrame) {
    // the map labels follow the site language
    const setMapLang = l => {
      const url = new URL(mapFrame.src);
      if (url.searchParams.get("hl") === l) return;
      url.searchParams.set("hl", l);
      mapFrame.src = url.href;
    };
    window.Lucent?.onLang?.(setMapLang);
    if (window.Lucent?.lang && window.Lucent.lang() !== "en") setMapLang(window.Lucent.lang());
  }
  if (map && anim) {
    gsap.from(map, { y: -140, rotation: -9, opacity: 0, duration: 1.2, ease: "back.out(1.4)",
      scrollTrigger: { trigger: map, start: "top 85%", once: true } });
  }

  /* ---------- footer word ---------- */
  const footWord = document.querySelector("[data-footword]");
  if (footWord) {
    footWord.innerHTML = [...footWord.textContent].map(c => `<span class="ch" aria-hidden="true">${c}</span>`).join("");
    if (anim) gsap.from(footWord.querySelectorAll(".ch"), {
      yPercent: 80, rotation: i => (i % 2 ? 10 : -10), opacity: 0, stagger: .07, duration: 1.2, ease: "expo.out",
      clearProps: "transform,opacity", scrollTrigger: { trigger: ".foot", start: "top 85%", once: true }
    });
  }
})();
