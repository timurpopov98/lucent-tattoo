// Home page: the desk you can rearrange, the moth that goes from sketch to ink,
// the artist cards, the ear map, the request slip, tear-off flyers, the journal strip, the map.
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

  /* ---------- the desk: pick up a photo, throw it, it slides to a stop ---------- */
  const desk = document.querySelector("[data-desk]");
  if (desk) {
    let z = 10;
    desk.querySelectorAll("[data-drag]").forEach(el => {
      const st = { x: 0, y: 0, r: 0, s: 1 };
      const apply = () => {
        el.style.translate = `${st.x.toFixed(1)}px ${st.y.toFixed(1)}px`;
        el.style.rotate = `${st.r.toFixed(2)}deg`;
        el.style.scale = st.s.toFixed(3);
      };
      const bounds = () => {
        const w = el.offsetWidth, h = el.offsetHeight;
        return {
          minX: -el.offsetLeft - w * .35, maxX: desk.clientWidth - el.offsetLeft - w * .65,
          minY: -el.offsetTop - h * .2, maxY: desk.clientHeight - el.offsetTop - h * .55
        };
      };
      el.addEventListener("pointerdown", e => {
        if (e.button !== 0 || e.target.closest("button")) return;
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        el.classList.add("is-grabbed");
        el.style.zIndex = ++z;
        if (hasGsap) gsap.killTweensOf(st);
        let lx = e.clientX, ly = e.clientY, lt = performance.now(), vx = 0, vy = 0;
        if (hasGsap) gsap.to(st, { s: 1.04, duration: .25, ease: "power2.out", onUpdate: apply });

        const move = ev => {
          const now = performance.now(), dt = Math.max(1, now - lt);
          const dx = ev.clientX - lx, dy = ev.clientY - ly;
          st.x += dx; st.y += dy;
          vx = vx * .7 + (dx / dt) * 16 * .3;
          vy = vy * .7 + (dy / dt) * 16 * .3;
          st.r = clamp(st.r * .9 + vx * .35, -18, 18);
          lx = ev.clientX; ly = ev.clientY; lt = now;
          apply();
        };
        const up = () => {
          el.removeEventListener("pointermove", move);
          el.removeEventListener("pointerup", up);
          el.removeEventListener("pointercancel", up);
          el.classList.remove("is-grabbed");
          const b = bounds();
          const tx = clamp(st.x + vx * 14, b.minX, b.maxX);
          const ty = clamp(st.y + vy * 14, b.minY, b.maxY);
          const tr = clamp(st.r + vx * .6, -14, 14);
          if (hasGsap) gsap.to(st, { x: tx, y: ty, r: tr, s: 1, duration: reduced ? .01 : .9, ease: "power3.out", onUpdate: apply });
          else { Object.assign(st, { x: tx, y: ty, r: tr, s: 1 }); apply(); }
        };
        el.addEventListener("pointermove", move);
        el.addEventListener("pointerup", up);
        el.addEventListener("pointercancel", up);
      });
    });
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

    // photos are dropped onto the desk
    gsap.from(".desk > [data-drag]", {
      opacity: 0, y: -160, rotation: i => (i % 2 ? 26 : -26), scale: 1.15, duration: 1.1, stagger: .08, ease: "back.out(1.3)",
      clearProps: "transform,opacity", scrollTrigger: { trigger: ".deskzone", start: "top 65%", once: true }
    });
    gsap.from(".desk__hint", { opacity: 0, duration: .8, delay: 1.2, scrollTrigger: { trigger: ".deskzone", start: "top 65%", once: true } });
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

  /* ---------- the moth: sketch, stencil, ink ---------- */
  const drawing = document.querySelector("[data-drawing]");
  if (drawing) {
    const half = drawing.querySelector("[data-half]");
    const mirror = half.cloneNode(true);
    mirror.removeAttribute("data-half");
    mirror.setAttribute("transform", "translate(400 0) scale(-1 1)");
    half.after(mirror);

    const buttons = [...document.querySelectorAll("[data-stage]")];
    let userPicked = false;
    const setStage = (stage, fromUser) => {
      if (drawing.dataset.stageNow === stage) return;
      drawing.dataset.stageNow = stage;
      buttons.forEach(b => b.setAttribute("aria-checked", String(b.dataset.stage === stage)));
      if (fromUser && anim) gsap.fromTo(".drawing__sheet", { rotation: -1 }, { rotation: 1.4, duration: .8, ease: "elastic.out(1, .5)" });
    };
    buttons.forEach((b, i) => {
      b.addEventListener("click", () => { userPicked = true; drawing.classList.add("is-drawn"); setStage(b.dataset.stage, true); });
      b.addEventListener("keydown", e => {
        const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        const next = buttons[(i + d + buttons.length) % buttons.length];
        next.focus(); next.click();
      });
    });

    if (anim) {
      const lines = drawing.querySelectorAll(".moth__lines path, .moth__lines circle");
      lines.forEach(l => { l.setAttribute("pathLength", "1"); l.style.strokeDasharray = "1 1"; l.style.strokeDashoffset = "1"; });
      setStage("sketch");
      const auto = (stage, drawn) => () => { if (userPicked) return; if (drawn) drawing.classList.add("is-drawn"); setStage(stage, true); };
      gsap.timeline({ scrollTrigger: { trigger: drawing, start: "top 70%", once: true } })
        .to(lines, { strokeDashoffset: 0, duration: 1.1, stagger: .06, ease: "power1.inOut" })
        .add(auto("stencil", true), "+=0.5")
        .add(auto("ink", true), "+=1.3")
        .add(() => lines.forEach(l => { l.style.strokeDasharray = ""; l.style.strokeDashoffset = ""; }));
    } else {
      drawing.classList.add("is-drawn");
    }
  }

  /* ---------- artists: filter, tilt, turn over ---------- */
  const cards = [...document.querySelectorAll(".pcard")];
  cards.forEach(card => {
    const front = card.querySelector(".pcard__front");
    const back = card.querySelector(".pcard__back");
    const btn = card.querySelector("[data-turn]");
    back.inert = true;
    const turn = () => {
      const on = !card.classList.contains("is-turned");
      card.classList.toggle("is-turned", on);
      btn.setAttribute("aria-pressed", String(on));
      back.inert = !on;
      front.inert = on;
    };
    btn.addEventListener("click", turn);
    front.addEventListener("click", turn);
    if (anim && window.matchMedia("(hover: hover)").matches) {
      front.addEventListener("pointermove", e => {
        const r = front.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
        front.classList.add("is-tilting");
        front.style.setProperty("--ry", `${(px * 16).toFixed(2)}deg`);
        front.style.setProperty("--rx", `${(-py * 16).toFixed(2)}deg`);
      });
      front.addEventListener("pointerleave", () => {
        front.classList.remove("is-tilting");
        front.style.setProperty("--ry", "0deg");
        front.style.setProperty("--rx", "0deg");
      });
    }
  });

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
    gsap.from(".pcard", {
      opacity: 0, y: -90, rotation: i => (i % 2 ? 14 : -14), duration: 1, stagger: .08, ease: "back.out(1.4)",
      clearProps: "transform,opacity", scrollTrigger: { trigger: ".roster", start: "top 82%", once: true }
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
    gsap.from(".ticket__paper", { yPercent: -18, clipPath: "inset(0 0 100% 0)", duration: 1.4, ease: "power3.out",
      scrollTrigger: { trigger: ".book__grid", start: "top 70%", once: true } });
    gsap.from(".flyer", { opacity: 0, y: -120, rotation: i => (i % 2 ? 12 : -12), duration: 1, stagger: .12, ease: "back.out(1.4)",
      clearProps: "transform,opacity", scrollTrigger: { trigger: ".flyers", start: "top 80%", once: true } });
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
    const render = () => {
      const s = state();
      out.textContent = `${size.value} ${t("unit.cm")}`;
      setCell("artist", s.handle ? `${s.name}, @${s.handle}` : "");
      setCell("kind", s.kind);
      setCell("place", s.place);
      setCell("size", s.piercing ? "" : s.size);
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

  /* ---------- tear-off flyer tabs ---------- */
  document.querySelectorAll("[data-tabs]").forEach(group => {
    const tabs = [...group.querySelectorAll("button")];
    tabs.forEach(tab => tab.addEventListener("click", () => {
      if (tab.classList.contains("is-torn")) return;
      const finish = () => {
        tab.classList.add("is-torn");
        if (hasGsap) gsap.set(tab, { clearProps: "all" });
        if (tabs.every(x => x.classList.contains("is-torn"))) {
          setTimeout(() => {
            tabs.forEach(x => x.classList.remove("is-torn"));
            if (anim) gsap.from(tabs, { opacity: 0, y: -10, duration: .4, stagger: .05, clearProps: "all" });
          }, 900);
        }
      };
      if (anim) gsap.to(tab, { y: 160, x: (Math.random() - .5) * 60, rotation: (Math.random() - .5) * 90, opacity: 0, duration: .9, ease: "power2.in", onComplete: finish });
      else finish();
    }));
  });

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
