// The artists: five 3D folders standing in a ring, with the Lucent firefly dancing in the middle.
// Drag (or swipe) to turn the ring; it keeps turning slowly on its own.
// Point at a folder: it grows and the three works inside slide up out of it.
// Click it and the artist's page opens.
// The plain HTML folders stay in the page underneath for keyboards, screen readers and browsers without WebGL.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const section = document.querySelector('.artists');
const roster = document.querySelector('[data-roster]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (section && roster && !reduced) {
  const io = new IntersectionObserver(es => {
    if (es.some(e => e.isIntersecting)) { io.disconnect(); start(); }
  }, { rootMargin: '600px 0px' });
  io.observe(section);
}

const FOLDERS = {   // cover image and where its front flap starts (share of the height), as in the 2D folders
  anna: ['folder_green', 0.15], boris: ['folder_blue', 0.175], nikolay: ['folder_sky', 0.135],
  daria: ['folder_horses', 0.21], sasha: ['folder_red', 0.21],
};
const ease = t => 1 - Math.pow(1 - t, 3);
const lerp = (a, b, k) => a + (b - a) * k;

function start() {
  const L = window.Lucent || { t: k => k, onLang() {} };
  let running = false, visible = true, raf = 0, prev = performance.now(), clock = 0;   // render loop state
  const cards = [...roster.querySelectorAll('.fcard')];
  const people = cards.map(card => {
    const link = card.querySelector('a.fcard__link');
    const slug = link.getAttribute('href').match(/artists\/(\w+)\.html/)[1];
    return {
      card, link, slug, href: link.href,
      nameKey: card.querySelector('.afolder__name').dataset.i18n,
      roleKey: card.querySelector('.afolder__role').dataset.i18n,
      works: [...card.querySelectorAll('img.work')].map(i => i.getAttribute('src')),
      photo: card.querySelector('.afolder__photo img').getAttribute('src'),
    };
  });

  // ---------- DOM: stage + info strip ----------
  const stage = document.createElement('div');
  stage.className = 'ring3d';
  stage.innerHTML = `
    <canvas class="ring3d__canvas" aria-hidden="true"></canvas>
    <p class="ring3d__hint hand"><span data-hint-fine data-i18n="ring.hint">drag to turn, click a folder to open it</span><span data-hint-touch data-i18n="ring.hint.touch">swipe to turn, tap a folder to open it</span></p>
    <div class="ring3d__info" aria-hidden="true">
      <p class="ring3d__name"></p>
      <ul class="ring3d__styles"></ul>
      <a class="ring3d__ig" target="_blank" rel="noopener" tabindex="-1"></a>
    </div>
`;
  roster.before(stage);
  stage.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = L.t(el.dataset.i18n); });
  const canvas = stage.querySelector('canvas');
  const info = stage.querySelector('.ring3d__info');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch (e) { stage.remove(); return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  section.classList.add('is-3d');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8ad9c, 2.2));
  const sun = new THREE.DirectionalLight(0xfff3e0, 1.6); sun.position.set(3, 6, 5); scene.add(sun);

  const ring = new THREE.Group(); scene.add(ring);
  const loader = new THREE.TextureLoader();
  const tex = src => { const t = loader.load(src, () => kick()); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const img = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

  // soft shadow blob on the floor
  const blobCanvas = document.createElement('canvas'); blobCanvas.width = blobCanvas.height = 128;
  { const g = blobCanvas.getContext('2d'); const r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    r.addColorStop(0, 'rgba(40,30,20,.45)'); r.addColorStop(1, 'rgba(40,30,20,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
  const blobTex = new THREE.CanvasTexture(blobCanvas);
  const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false });

  const W = 1.7;           // folder width in world units
  const FLOOR = -0.95;
  const R = 3.1;           // ring radius
  const T = 0.024;         // cardboard thickness
  const GAP = 0.1;         // how far the front cover stands off the back at the spine
  const LEAN = 0.2;        // folders lean back a little, like they're propped up
  const N = people.length;
  const folders = [];
  const hitList = [];

  // a rounded rectangle, optionally with the folder tab on its top left
  function folderShape(w, h, r, tab) {
    const s = new THREE.Shape(), x0 = -w / 2, x1 = w / 2;
    s.moveTo(x0 + r, 0);
    s.lineTo(x1 - r, 0); s.quadraticCurveTo(x1, 0, x1, r);
    s.lineTo(x1, h - r); s.quadraticCurveTo(x1, h, x1 - r, h);
    if (tab) {
      const tx = x0 + w * 0.36, sl = tab * 1.3;
      s.lineTo(tx + sl, h);
      s.bezierCurveTo(tx + sl * 0.45, h, tx + sl * 0.55, h + tab, tx, h + tab);
      s.lineTo(x0 + r, h + tab); s.quadraticCurveTo(x0, h + tab, x0, h + tab - r);
    } else {
      s.lineTo(x0 + r, h); s.quadraticCurveTo(x0, h, x0, h - r);
    }
    s.lineTo(x0, r); s.quadraticCurveTo(x0, 0, x0 + r, 0);
    return s;
  }
  function board(w, h, tab, hRef) {
    const geo = new THREE.ExtrudeGeometry(folderShape(w, h, 0.06, tab), {
      depth: T, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 10,
    });
    const pos = geo.attributes.position, uv = geo.attributes.uv;   // the faces show the image edge to edge
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + w / 2) / w, pos.getY(i) / hRef);
    return geo;
  }
  const sample = (im, x, y) => {   // average colour of a small patch of an image
    const c = document.createElement('canvas'); c.width = c.height = 8;
    const g = c.getContext('2d'); g.drawImage(im, im.width * x - 6, im.height * y - 6, 12, 12, 0, 0, 8, 8);
    const d = g.getImageData(0, 0, 8, 8).data; let r = 0, gg = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; }
    return n ? new THREE.Color(`rgb(${Math.round(r / n)},${Math.round(gg / n)},${Math.round(b / n)})`) : new THREE.Color(0x999999);
  };

  people.forEach((p, i) => {
    const [file, front] = FOLDERS[p.slug] || ['folder_green', 0.15];
    const f = { ...p, i, front, hover: 0, dim: 0, near: 0, open: 0.06 };
    const g = new THREE.Group();      // placed on the ring
    const body = new THREE.Group();   // scaled / tilted on hover
    const lean = new THREE.Group();   // leans back, pivoting on the bottom edge
    g.add(body); body.add(lean);
    body.position.y = FLOOR; lean.rotation.x = -LEAN;
    const a = i / N * Math.PI * 2;
    g.position.set(Math.sin(a) * R, 0, Math.cos(a) * R);
    g.rotation.y = a;
    ring.add(g);
    f.g = g; f.body = body; f.lean = lean; f.angle = a;
    const mats = []; f.mats = mats;
    const std = o => { const m = new THREE.MeshStandardMaterial({ roughness: .82, metalness: 0, transparent: true, ...o }); mats.push(m); return m; };

    // three works tucked inside, as little polaroids
    f.works = p.works.slice(0, 3).map((src, k) => {
      const w = W * 0.4, h = w * 1.25;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map: tex(src), roughness: .55 }));
      const ph = new THREE.Mesh(new THREE.BoxGeometry(w * 1.09, h * 1.08 + 0.07, 0.006), std({ color: 0xfbfaf6 }));
      ph.position.set(0, -0.03, -0.004); m.add(ph);
      m.userData.home = { x: (k - 1) * W * 0.27, z: 0.022 + k * 0.016, r: (k - 1) * -0.1 };
      lean.add(m);
      return m;
    });

    const coverCanvas = document.createElement('canvas');
    f.coverCanvas = coverCanvas;
    f.coverTex = new THREE.CanvasTexture(coverCanvas);

    const blob = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.7, 1.1), blobMat);
    blob.rotation.x = -Math.PI / 2; blob.position.set(0, FLOOR + 0.002, 0.05);
    g.add(blob);

    const hit = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.1, W * 1.05), new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }));
    hit.position.set(0, W * 0.48, 0.12); hit.userData.folder = i;
    lean.add(hit); hitList.push(hit);

    Promise.all([img(`assets/img/board/${file}.webp`), img(p.photo)]).then(([fi, pi]) => {
      f.fi = fi; f.pi = pi;
      const H = fi ? W * fi.height / fi.width : W * 0.83;
      const tabH = H * 0.075, backH = H - tabH, frontH = H * (1 - front) - 0.02;
      f.H = H; f.frontH = frontH;
      const edge = fi ? sample(fi, 0.1, 0.05) : new THREE.Color(0x777777);
      const inner = edge.clone().multiplyScalar(0.92);
      const side = std({ color: edge.clone().multiplyScalar(0.8) });

      // back board with the tab
      const back = new THREE.Mesh(board(W, backH, tabH, H), [std({ color: inner }), side]);
      back.position.z = -T - 0.006;
      lean.add(back);

      // a couple of loose sheets of paper inside
      [[0.93, 0.9, -0.012, 0.004, 0xf3f0e8], [0.9, 0.86, 0.018, 0.012, 0xe9e4d8]].forEach(([sw, sh, rot, z, col]) => {
        const sheet = new THREE.Mesh(new THREE.BoxGeometry(W * sw, backH * sh, 0.004), std({ color: col, roughness: .95 }));
        sheet.position.set(0, backH * sh / 2 + 0.02, z); sheet.rotation.z = rot;
        lean.add(sheet);
      });

      // the works sit low in the folder, hidden by the cover until you point at it
      f.works.forEach((m, k) => { m.userData.home.y = frontH * 0.5 + (k === 1 ? 0.06 : 0); });

      // the cover, hinged on the spine at the bottom
      const hinge = new THREE.Group(); hinge.position.set(0, 0, GAP); lean.add(hinge);
      f.coverMat = std({ map: f.coverTex });
      const cover = new THREE.Mesh(board(W, frontH, 0, frontH), [f.coverMat, side]);
      hinge.add(cover);
      f.hinge = hinge;

      // the folded spine joining the two boards
      const rr = (GAP + T) / 2;
      const spine = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, W - 0.1, 20, 1, true, Math.PI, Math.PI), std({ color: edge.clone().multiplyScalar(0.85), side: THREE.DoubleSide }));
      spine.rotation.z = Math.PI / 2; spine.position.set(0, 0.02, (GAP - T) / 2 - 0.003);
      lean.add(spine);

      hit.geometry.dispose(); hit.geometry = new THREE.PlaneGeometry(W * 1.1, H * 1.2); hit.position.y = H * 0.55;
      drawCover(f);
    });
    folders.push(f);
  });

  function drawCover(f) {
    if (!f.fi || !f.coverMat) return;
    const fi = f.fi, cw = 640, full = Math.round(cw * fi.height / fi.width), top = Math.round(full * f.front), ch = full - top;
    const c = f.coverCanvas;
    if (c.width !== cw || c.height !== ch) {   // a canvas texture can't change size once uploaded: make a fresh one
      c.width = cw; c.height = ch;
      f.coverTex.dispose();
      f.coverTex = new THREE.CanvasTexture(c); f.coverTex.colorSpace = THREE.SRGBColorSpace; f.coverTex.anisotropy = 8;
      f.coverMat.map = f.coverTex; f.coverMat.needsUpdate = true;
    }
    const g = c.getContext('2d');
    // the flap of the folder picture, cropped a little so its soft cut-out edges don't show; the board's own edge does the shape
    const sx = fi.width * 0.03, sw = fi.width * 0.94, sy = (top / full) * fi.height + fi.height * 0.02, sh = fi.height - sy - fi.height * 0.03;
    g.fillStyle = '#' + sample(fi, 0.5, 0.6).getHexString(); g.fillRect(0, 0, cw, ch);
    g.drawImage(fi, sx, sy, sw, sh, 0, 0, cw, ch);
    // a soft shade along the top edge of the flap
    const shd = g.createLinearGradient(0, 0, 0, 24); shd.addColorStop(0, 'rgba(0,0,0,.16)'); shd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = shd; g.fillRect(0, 0, cw, 24);
    // clipped photo, bottom left
    if (f.pi) {
      const pw = cw * 0.33, pad = 6;
      g.save();
      g.translate(cw * 0.08 + pw / 2, ch - full * 0.13 - (pw + 20) / 2);
      g.rotate(-6 * Math.PI / 180);
      g.shadowColor = 'rgba(0,0,0,.28)'; g.shadowBlur = 10; g.shadowOffsetY = 3;
      g.fillStyle = '#fbfaf6'; g.fillRect(-pw / 2, -(pw + 20) / 2, pw, pw + 20);
      g.shadowColor = 'transparent';
      const iw = pw - pad * 2, s = Math.max(iw / f.pi.width, iw / f.pi.height);
      const sw = iw / s, sx = (f.pi.width - sw) / 2, sy = Math.max(0, (f.pi.height - sw) * 0.2);
      g.drawImage(f.pi, sx, sy, sw, sw, -pw / 2 + pad, -(pw + 20) / 2 + pad, iw, iw);
      // paperclip
      g.strokeStyle = '#8c949b'; g.lineWidth = 3;
      g.beginPath(); g.roundRect(-pw * 0.28, -(pw + 20) / 2 - 16, 14, 40, 7); g.stroke();
      g.beginPath(); g.roundRect(-pw * 0.28 + 3.5, -(pw + 20) / 2 - 9, 7, 28, 4); g.stroke();
      g.restore();
    }
    // name label, bottom right
    const name = L.t(f.nameKey), role = L.t(f.roleKey).toUpperCase();
    g.save();
    g.font = '600 50px "Cormorant Garamond", serif';
    const nw = g.measureText(name).width;
    g.font = '400 15px "Courier Prime", monospace';
    const rw = g.measureText(role).width;
    const lw = Math.max(nw, rw) + 36, lh = 92;
    g.translate(cw * 0.93 - lw / 2, ch - full * 0.14 - lh / 2);
    g.rotate(2 * Math.PI / 180);
    g.shadowColor = 'rgba(0,0,0,.22)'; g.shadowBlur = 8; g.shadowOffsetY = 2;
    g.fillStyle = '#fbfaf6'; g.fillRect(-lw / 2, -lh / 2, lw, lh);
    g.shadowColor = 'transparent';
    g.fillStyle = '#0d0d0d'; g.textBaseline = 'alphabetic';
    g.font = '600 50px "Cormorant Garamond", serif'; g.fillText(name, -lw / 2 + 18, -lh / 2 + 50);
    g.fillStyle = '#6b6862'; g.font = '400 15px "Courier Prime", monospace'; g.fillText(role, -lw / 2 + 18, -lh / 2 + 76);
    g.restore();
    f.coverTex.needsUpdate = true;
    kick();
  }
  document.fonts?.ready.then(() => folders.forEach(drawCover));
  L.onLang(() => { folders.forEach(drawCover); stage.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = L.t(el.dataset.i18n); }); showInfo(current, true); });

  // ---------- the dancing firefly ----------
  let bug = null, mixer = null, bones = {}, walkA = null, idleA = null;
  const bugRoot = new THREE.Group(); bugRoot.position.set(0, FLOOR, -0.6); scene.add(bugRoot);
  const bugBlob = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.5), blobMat);
  bugBlob.rotation.x = -Math.PI / 2; bugBlob.position.y = 0.003; bugRoot.add(bugBlob);
  let bugAsked = false;
  const loadBug = () => { if (bugAsked) return; bugAsked = true; new GLTFLoader().load('assets/models/lucent_firefly.glb', gltf => {
    bug = gltf.scene;
    const box = new THREE.Box3().setFromObject(bug), size = box.getSize(new THREE.Vector3());
    const k = 2.5 / Math.max(size.x, size.z);
    bug.scale.setScalar(k);
    bug.position.y = -box.min.y * k;
    bug.rotation.y = Math.PI;   // face the camera
    const dance = new THREE.Group(); dance.add(bug); bugRoot.add(dance); bugRoot.userData.dance = dance;
    mixer = new THREE.AnimationMixer(bug);
    walkA = mixer.clipAction(THREE.AnimationClip.findByName(gltf.animations, 'walk'));
    idleA = mixer.clipAction(THREE.AnimationClip.findByName(gltf.animations, 'idle'));
    walkA.play(); idleA.play(); walkA.weight = 0; idleA.weight = 1;
    bug.traverse(o => { if (o.isBone) bones[o.name] = bones[o.name] || o; });
    kick();
  }, undefined, () => {}); };

  // a random sequence of little moves
  const MOVES = ['bounce', 'spin', 'sway', 'wave', 'shimmy', 'moonwalk', 'hop', 'wave'];
  let move = 'bounce', moveT = 0, moveLen = 2.4, lastMove = '';
  function nextMove() {
    let m; do { m = MOVES[Math.floor(Math.random() * MOVES.length)]; } while (m === lastMove);
    const d = bugRoot.userData.dance; if (d) d.rotation.y = Math.atan2(Math.sin(d.rotation.y), Math.cos(d.rotation.y));
    lastMove = move = m; moveT = 0; moveLen = { spin: 1.6, hop: 1.8, wave: 2.6, moonwalk: 3.2 }[m] || 2.4;
  }
  function danceStep(dt, time) {
    const d = bugRoot.userData.dance; if (!d) return;
    moveT += dt; if (moveT > moveLen) nextMove();
    const u = moveT / moveLen, beat = time * Math.PI * 2 * 1.9;   // ~114 bpm
    let y = 0, ry = 0, rz = 0, rx = 0, x = 0, walk = 0, walkSpeed = 1;
    if (move === 'bounce') { y = Math.abs(Math.sin(beat / 2)) * 0.18; rz = Math.sin(beat / 2) * 0.12; walk = .6; walkSpeed = 2; }
    if (move === 'spin') { ry = ease(u) * Math.PI * 2; y = Math.sin(u * Math.PI) * 0.25; walk = 1; walkSpeed = 3; }
    if (move === 'sway') { rz = Math.sin(beat / 2) * 0.25; x = Math.sin(beat / 2) * 0.12; ry = Math.sin(beat / 4) * 0.4; }
    if (move === 'wave') { rx = -0.55 * Math.sin(Math.min(1, u * 4) * Math.PI / 2) * (u > .85 ? (1 - u) / .15 : 1); y = 0.05; }
    if (move === 'shimmy') { ry = Math.sin(beat * 2) * 0.35; y = Math.abs(Math.sin(beat)) * 0.06; walk = 1; walkSpeed = 4; }
    if (move === 'moonwalk') { x = Math.sin(u * Math.PI * 2) * 0.35; ry = Math.PI / 2; walk = 1; walkSpeed = -1.6; y = Math.abs(Math.sin(beat / 2)) * 0.04; }
    if (move === 'hop') { const h = (u * 3) % 1; y = Math.sin(h * Math.PI) * 0.35; rx = -Math.sin(h * Math.PI) * 0.2; ry = Math.floor(u * 3) * (Math.PI * 2 / 3); }
    const k = 1 - Math.exp(-dt * 10);
    d.position.y = lerp(d.position.y, y, k); d.position.x = lerp(d.position.x, x, k);
    d.rotation.x = lerp(d.rotation.x, rx, k); d.rotation.z = lerp(d.rotation.z, rz, k);
    if (move === 'spin' || move === 'hop') d.rotation.y = ry;
    else { let dy = ry - d.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); d.rotation.y += dy * k; }
    if (walkA) { walkA.weight = lerp(walkA.weight, walk, k); idleA.weight = 1 - walkA.weight; walkA.timeScale = walkSpeed; }
    mixer && mixer.update(dt);
    // extra flair on the bones after the clip: waving front legs and wiggling antennae
    const wave = move === 'wave' ? 1 : 0;
    for (const side of ['L1_fem', 'R1_fem']) {
      const b = bones[side]; if (b) { b.rotation.x += wave * (0.9 + Math.sin(beat * (side[0] === 'L' ? 1 : -1)) * 0.6); b.rotation.z += wave * (side[0] === 'L' ? -0.4 : 0.4); }
    }
    for (const n of ['ant1_0', 'ant-1_0']) { const b = bones[n]; if (b) b.rotation.z += Math.sin(beat + (n.length)) * 0.25; }
    bugBlob.scale.setScalar(1 - d.position.y * 0.9);
  }

  // ---------- layout ----------
  let vw = 1, vh = 1, mobile = false;
  function resize() {
    const r = stage.getBoundingClientRect(); vw = Math.max(1, r.width); vh = Math.max(1, r.height);
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh;
    mobile = vw < 700;
    camera.fov = mobile ? 38 : 30;
    if (!mobile) loadBug();   // on phones the folder gets the stage to itself
    camera.updateProjectionMatrix();
    kick();
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  // ---------- interaction ----------
  let snap = 0, hold = 0, released = false;
  let angle = 0, vel = 0, dragging = false, lastX = 0, downX = 0, downY = 0, moved = 0, idleT = 0;
  let hovered = -1, focusIdx = -1, opening = null;
  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  const pick = (cx, cy) => {
    const r = canvas.getBoundingClientRect();
    ptr.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const h = ray.intersectObjects(hitList, false)[0];
    return h ? h.object.userData.folder : -1;
  };

  canvas.addEventListener('pointerdown', e => {
    if (opening) return;
    dragging = true; lastX = downX = e.clientX; downY = e.clientY; moved = 0; vel = 0;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    const r = stage.getBoundingClientRect();
    look.tx = (e.clientX - r.left) / r.width * 2 - 1; look.ty = (e.clientY - r.top) / r.height * 2 - 1;
    if (dragging) {
      const dx = e.clientX - lastX; lastX = e.clientX;
      moved += Math.abs(dx);
      const d = dx / vw * 4.2;
      angle += d; vel = d * 60;
      idleT = 0;
      if (moved > 6) stage.classList.add('is-dragging');
    } else if (e.pointerType === 'mouse') {
      hovered = pick(e.clientX, e.clientY);
      canvas.style.cursor = hovered >= 0 ? 'pointer' : 'grab';
      if (hovered >= 0) showInfo(hovered);
    }
    kick();
  });
  const up = e => {
    if (!dragging) return;
    dragging = false; stage.classList.remove('is-dragging'); released = true;
    if (moved < 8 && Math.abs(e.clientY - downY) < 10) {
      const i = pick(e.clientX, e.clientY);
      if (i >= 0) openFolder(i);
    }
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', () => { dragging = false; stage.classList.remove('is-dragging'); });
  canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { hovered = -1; look.tx = look.ty = 0; } });

  // keyboard: the hidden HTML links still work; focusing one turns the ring to it
  folders.forEach(f => {
    f.link.addEventListener('focus', () => { focusIdx = f.i; showInfo(f.i); kick(); });
    f.link.addEventListener('blur', () => { if (focusIdx === f.i) focusIdx = -1; });
  });

  // the style filter dims folders that don't match and turns the ring to the first match
  const syncFilter = () => {
    let first = -1;
    folders.forEach(f => { f.out = f.card.classList.contains('is-out'); if (!f.out && first < 0 && f.card.classList.contains('is-pop')) first = f.i; });
    if (first >= 0) { focusIdx = first; showInfo(first); setTimeout(() => { if (focusIdx === first) focusIdx = -1; }, 1600); }
    kick();
  };
  new MutationObserver(syncFilter).observe(roster, { attributes: true, subtree: true, attributeFilter: ['class'] });

  // which folder is at the front right now
  const frontIndex = () => {
    let best = 0, bd = 9;
    folders.forEach(f => { const d = Math.abs(Math.atan2(Math.sin(f.angle + angle), Math.cos(f.angle + angle))); if (d < bd) { bd = d; best = f.i; } });
    return best;
  };
  let current = -1;
  function showInfo(i, force) {
    if (i < 0 || (i === current && !force)) return;
    current = i;
    const f = folders[i];
    info.querySelector('.ring3d__name').textContent = L.t(f.nameKey);
    info.querySelector('.ring3d__styles').innerHTML = f.card.querySelector('.fcard__styles').innerHTML;
    info.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = L.t(el.dataset.i18n); });
    const ig = f.card.querySelector('.fcard__ig');
    const a = info.querySelector('.ring3d__ig'); a.href = ig.href; a.innerHTML = ig.innerHTML;
    info.style.setProperty('--c', getComputedStyle(document.documentElement).getPropertyValue('--lime'));
  }
  info.addEventListener('pointerenter', () => { info.querySelector('.ring3d__ig').tabIndex = 0; });

  function openFolder(i) {
    if (opening) return;
    opening = true;
    window.location.href = folders[i].href;
  }
  window.addEventListener('pageshow', e => { if (e.persisted) { opening = null; kick(); } });

  // ---------- loop ----------
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) kick(); }).observe(stage);
  function kick() { if (!running && visible) { running = true; prev = performance.now(); raf = requestAnimationFrame(frame); } }

  const camBase = new THREE.Vector3();
  function frame(now) {
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now; clock += dt;
    idleT += dt;

    // ring motion: drag, inertia, gentle auto-turn, focus target
    if (!dragging) {
      // the ring always settles with one folder square at the front, then moves on to the next one
      const step = Math.PI * 2 / N;
      if (focusIdx >= 0) {
        let target = -folders[focusIdx].angle;
        while (target - angle > Math.PI) target -= Math.PI * 2;
        while (target - angle < -Math.PI) target += Math.PI * 2;
        snap = target; hold = 0;
      } else if (released) {
        snap = Math.round((angle + vel * 0.25) / step) * step; released = false; hold = 0;
      } else if (hovered < 0) {
        hold += dt;
        if (hold > 3.4) { snap += step; hold = 0; }
      }
      angle += (snap - angle) * (1 - Math.exp(-dt * 3.2));
    }
    ring.rotation.y = angle;
    if (hovered < 0 && focusIdx < 0) showInfo(frontIndex());

    // camera: slight parallax after the mouse
    look.x += (look.tx - look.x) * (1 - Math.exp(-dt * 3)); look.y += (look.ty - look.y) * (1 - Math.exp(-dt * 3));
    const dist = mobile ? 11 : 9.6;
    camBase.set(look.x * 0.9, (mobile ? 3 : 2.9) - look.y * 0.5, dist);
    camera.position.copy(camBase);
    camera.lookAt(0, mobile ? -1.5 : -1.5, 0);

    // folders
    const k = 1 - Math.exp(-dt * 7);
    folders.forEach(f => {
      const wa = Math.atan2(Math.sin(f.angle + angle), Math.cos(f.angle + angle));   // 0 = at the front
      // turn each folder mostly towards the camera so the ones at the sides and back show their covers, not their edges
      f.g.rotation.y = f.angle - wa * 0.8;
      const isHot = f.i === hovered || f.i === focusIdx;
      f.hover = lerp(f.hover, isHot ? 1 : 0, k);
      f.dim = lerp(f.dim, f.out ? 1 : 0, k);
      // the folder at the front steps closer (a lot on phones, so there's always one big folder to look at)
      const near = Math.pow(Math.max(0, Math.cos(wa)), 6);
      f.near = lerp(f.near, near, k);
      const pull = mobile ? 2.8 : 0.9;
      f.body.position.set(0, FLOOR + f.hover * 0.1, f.near * pull + f.hover * 0.35);
      f.body.scale.setScalar(1 + f.hover * 0.1 + f.near * (mobile ? 0.25 : 0.08));
      // parallax: every folder tilts after the pointer, the one under it more; the layers inside are apart in depth so they shift against each other
      const tilt = 0.6 + f.hover * 1.2;
      f.body.rotation.y = lerp(f.body.rotation.y, look.x * 0.22 * tilt, k);
      f.body.rotation.x = lerp(f.body.rotation.x, look.y * 0.1 * tilt, k);
      if (f.hinge) f.hinge.rotation.x = 0.05 + f.hover * 0.16;   // the cover falls open a touch
      f.works.forEach((m, j) => {
        const h = m.userData.home; if (h.y === undefined) return;
        m.position.set(h.x * (1 + f.hover * 0.55), h.y + f.hover * (0.62 + (j === 1 ? 0.12 : 0)), h.z + f.hover * j * 0.03);
        m.rotation.z = h.r * (1 + f.hover * 1.5);
      });
      const op = 1 - f.dim * 0.75;
      f.mats.forEach(m => { m.opacity = op; });
    });

    bugRoot.visible = !mobile;
    if (!mobile) danceStep(dt, clock);
    renderer.render(scene, camera);
    if (visible) raf = requestAnimationFrame(frame); else running = false;
  }
  kick();
}
