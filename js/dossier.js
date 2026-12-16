// Artist page opening: the folder is dropped on the table, the photo is clipped on,
// the private fields get blacked out with a marker. The photo and stickers can be peeled off and moved.
(() => {
  const folder = document.querySelector("[data-folder]");
  if (!folder) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- drag the polaroid and the stickers around ---------- */
  let z = 10;
  folder.querySelectorAll("[data-drag]").forEach(el => {
    const s = { x: 0, y: 0 };
    let start = null;
    el.addEventListener("pointerdown", e => {
      if (e.button !== 0) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      start = { px: e.clientX, py: e.clientY, x: s.x, y: s.y };
      el.style.zIndex = ++z;
      el.classList.add("is-grabbed");
    });
    el.addEventListener("pointermove", e => {
      if (!start) return;
      s.x = start.x + e.clientX - start.px;
      s.y = start.y + e.clientY - start.py;
      el.style.translate = `${s.x}px ${s.y}px`;
    });
    const drop = () => { start = null; el.classList.remove("is-grabbed"); };
    el.addEventListener("pointerup", drop);
    el.addEventListener("pointercancel", drop);
  });

  if (!window.gsap || reduced) return;

  gsap.timeline({ defaults: { ease: "expo.out" } })
    .from(folder, { opacity: 0, y: 60, rotation: 3, scale: .97, duration: 1.2, clearProps: "opacity,scale" })
    .from("[data-sheet]", { y: 30, opacity: 0, duration: .9 }, "-=0.8")
    .from(".clip", { y: -40, opacity: 0, duration: .6, ease: "back.out(2)" }, "-=0.5")
    .from("[data-polaroid]", { opacity: 0, y: -80, rotation: 14, scale: 1.1, duration: 1, ease: "back.out(1.4)" }, "-=0.6")
    .from(".dossier__beads .bead", { opacity: 0, y: -30, scale: 1.6, duration: .45, stagger: .09, ease: "back.out(2.5)" }, "-=0.4")
    .from(".chip", { opacity: 0, scale: 1.4, rotation: -6, duration: .45, stagger: .12, ease: "back.out(2.5)" }, "-=0.4")
    .from("[data-redact]", { scaleX: 0, duration: .5, stagger: .18, ease: "power2.inOut" }, "-=0.2")
    .from("[data-prints]", { opacity: 0, x: 60, rotation: 8, duration: .9, ease: "back.out(1.3)" }, "-=0.8")
    .from(".dossier__bit", { opacity: 0, scale: 1.8, duration: .5, stagger: .1, ease: "back.out(2)" }, "-=0.6")
    .from(".pen", { opacity: 0, x: 140, y: 40, duration: 1.1 }, "-=0.7");

  gsap.from(".book-sticky", { y: 120, duration: .9, delay: 1.6, ease: "back.out(1.6)",
    clearProps: "transform,translate,rotate,scale" });
})();
