// Piercing head: a plaster bust wearing every piercing from Viga's price list.
// Drag to turn it; point at (or tap) a piece of jewellery to see its name, price and notes.
// The price list next to it drives the same card and turns the head to the spot.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const root = document.querySelector('[data-head3d]');
if (root) init();

// world points on the normalised head (height 2, centred, face looking +z): [x, y, z, nx, ny, nz]
const P = {
  lobe1: [0.4162, 0.1328, -0.0119, 0.785, -0.202, 0.586], lobe2: [0.4361, 0.1375, -0.0412, 0.906, -0.217, 0.363],
  helix: [0.5055, 0.37, -0.098, 0.9333, 0.3529, -0.0671], flat: [0.4795, 0.3311, -0.0868, 0.956, 0.287, 0.055],
  conch: [0.3933, 0.2408, -0.0361, 0.744, -0.521, 0.419], fhelix: [0.4358, 0.3625, 0, 0.623, -0.026, 0.782],
  tragus: [0.4048, 0.2462, 0.006, 0.972, -0.065, 0.226],
  ind1: [-0.4754, 0.395, -0.035, -0.8495, 0.3115, 0.4257], ind2: [-0.4724, 0.3003, -0.0993, -0.918, -0.019, -0.395],
  rook: [-0.4447, 0.35, -0.045, -0.5352, -0.1153, 0.8368], daith: [-0.3971, 0.29, -0.035, -0.7579, -0.3416, 0.5557],
  lobe3: [-0.4139, 0.1229, -0.0156, -0.799, -0.375, 0.471],
  nostril: [0.0786, 0.1028, 0.6106, 0.622, -0.581, 0.525], septum: [0, 0.0724, 0.6304, -0.048, -0.96, 0.274],
  labret: [0, -0.1266, 0.5398, -0.083, -0.275, 0.958], vlab1: [0.0299, -0.0432, 0.5704, 0.006, 0.737, 0.676],
  vlab2: [0.0298, -0.091, 0.5849, 0.139, -0.224, 0.965], medusa: [0, 0.0304, 0.6008, 0.065, 0.092, 0.994],
  brow1: [-0.1542, 0.4159, 0.575, -0.207, -0.702, 0.682], brow2: [-0.1445, 0.3862, 0.538, -0.021, -0.772, 0.635],
  bridge1: [-0.0204, 0.318, 0.6001, 0.035, 0.329, 0.944], bridge2: [0.0204, 0.3181, 0.5988, 0.577, 0.336, 0.745],
  micro: [-0.2009, 0.232, 0.4935, -0.368, 0.272, 0.889],
  surf1: [0.2083, 0.2003, 0.4987, 0.431, 0.171, 0.886], surf2: [0.2195, 0.143, 0.5017, 0.499, 0.069, 0.864],
};

// price, studio note key, and what to draw
const ITEMS = {
  industrial: { price: '35€', note: 'pc.h6', draw: [['bar', 'ind1', 'ind2']] },
  lobe: { price: '25€', note: 'pc.h3a', draw: [['ball', 'lobe1'], ['ball', 'lobe2'], ['ball', 'lobe3']] },
  helix: { price: '30€', note: 'pc.h3', draw: [['ring', 'helix', { r: 0.016, d0: [0, 0.2, -1], tilt: 0.6, depth: 0.003, c: 0.8 }]] },
  flat: { price: '30€', note: 'pc.h3', draw: [['ball', 'flat']] },
  conch: { price: '30€', note: 'pc.h3', draw: [['ball', 'conch']] },
  rook: { price: '30€', note: 'pc.h45', draw: [['ring', 'rook', { r: 0.013, d0: [0, 0, 1], thru: [0, 1, 0], depth: 0.002 }]] },
  tragus: { price: '30€', note: 'pc.h45', draw: [['ball', 'tragus', 0.006]] },
  fhelix: { price: '30€', note: 'pc.h45', draw: [['ball', 'fhelix', 0.006]] },
  daith: { price: '30€', note: 'pc.ring', draw: [['ring', 'daith', { r: 0.014, d0: [0, -1, 0.15], thru: [0, 0, 1], depth: 0.003 }]] },
  nostril: { price: '30€', note: 'pc.ring', draw: [['ring', 'nostril', { r: 0.014, d0: [0, -1, 0] }]] },
  septum: { price: '30€', note: 'pc.h3a', draw: [['ring', 'septum', { r: 0.015, d0: [0, -1, 0], thru: [1, 0, 0], depth: 0.013, shoe: true }]] },
  labret: { price: '30€', note: 'pc.h3', draw: [['ball', 'labret']] },
  vlabret: { price: '30€', note: 'pc.h3', draw: [['ball', 'vlab1', 0.0065], ['ball', 'vlab2', 0.0065]] },
  medusa: { price: '30€', note: 'pc.h3', draw: [['ball', 'medusa']] },
  eyebrow: { price: '30€', note: 'pc.ring', draw: [['ball', 'brow1', 0.0065], ['ball', 'brow2', 0.0065]] },
  bridge: { price: '30€', note: 'pc.ring', draw: [['spikes', 'bridge1', 'bridge2']] },
  micro: { price: '60€', note: 'pc.h3a', draw: [['bolt', 'micro']] },
  surface: { price: '60€', note: 'pc.h3', draw: [['ball', 'surf1'], ['ball', 'surf2']] },
};

function init() {
  const stage = root.querySelector('.head3d__stage');
  const canvas = root.querySelector('canvas');
  const card = root.querySelector('.head3d__card');
  const list = document.querySelector('[data-plist]');
  const L = window.Lucent || { t: k => k, onLang() {}, reduced: false };
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let started = false;

  const io = new IntersectionObserver(es => {
    if (es.some(e => e.isIntersecting) && !started) { started = true; start(); }
  }, { rootMargin: '400px 0px' });
  io.observe(root);

  function start() {
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    } catch (e) { root.classList.add('is-flat'); return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 50);
    const key = new THREE.DirectionalLight(0xfff3e2, 2.4); key.position.set(2, 2.5, 3);
    const rim = new THREE.DirectionalLight(0xdcff1a, 2.2); rim.position.set(-3, 1.2, -2.5);
    const fill = new THREE.DirectionalLight(0xc8d0ff, 0.5); fill.position.set(-2, -1, 2);
    scene.add(key, rim, fill, new THREE.AmbientLight(0xffffff, 0.15));

    const turn = new THREE.Group();   // yaw + pitch from dragging
    scene.add(turn);

    const plaster = new THREE.MeshStandardMaterial({ color: 0xecebe6, roughness: 0.78, metalness: 0, envMapIntensity: 0.55 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xe2bd62, metalness: 1, roughness: 0.22, envMapIntensity: 1.6 });
    const goldOn = gold.clone(); goldOn.emissive = new THREE.Color(0xdcff1a); goldOn.emissiveIntensity = 0.55;

    // ---------- jewellery ----------
    const V = (a, i = 0) => new THREE.Vector3(a[i], a[i + 1], a[i + 2]);
    const pos = id => V(P[id]);
    const nrm = id => V(P[id], 3).normalize();
    const ballG = new THREE.SphereGeometry(1, 20, 14);
    const hitG = new THREE.SphereGeometry(1, 10, 8);
    const hitM = new THREE.MeshBasicMaterial({ visible: false });
    const pieces = {};   // id -> { meshes:[], hits:[], anchor:Vector3, normal:Vector3 }
    const hits = [];

    const BALL = 1.3, HOOP = 1.3;   // size of studs and hoops relative to the base numbers below
    const ball = (g, p, n, r = 0.0075, k = BALL) => {
      r *= k; const m = new THREE.Mesh(ballG, gold); m.scale.setScalar(r); m.position.copy(p).addScaledVector(n, r * 0.3); g.push(m); return m;
    };
    const rod = (g, a, b, r = 0.003) => {
      const len = a.distanceTo(b);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 12), gold);
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      g.push(m); return m;
    };
    // a hoop that really goes through the skin: it passes through the point p (sunk a little under the surface),
    // runs along `thru` there, and hangs towards d0
    const ring = (g, p, n, o) => {
      const r = o.r * HOOP;
      const thru = o.thru ? new THREE.Vector3(...o.thru).normalize() : n.clone();
      const d = new THREE.Vector3(...o.d0).normalize();
      d.addScaledVector(thru, -d.dot(thru)).normalize();
      if (o.tilt) {   // lean the hoop so it reads as a ring from the side, not as a line
        const side = new THREE.Vector3().crossVectors(thru, d);
        thru.multiplyScalar(Math.cos(o.tilt)).addScaledVector(side, Math.sin(o.tilt)).normalize();
      }
      const ax = new THREE.Vector3().crossVectors(thru, d).normalize();
      const m = new THREE.Mesh(new THREE.TorusGeometry(r, Math.max(0.0018, r * 0.12), 12, 48), gold);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), ax);
      m.position.copy(p).addScaledVector(n, -(o.depth ?? 0.004)).addScaledVector(d, r * (o.c ?? 1));
      g.push(m);
      if (o.shoe) {   // horseshoe balls for the septum
        for (const s of [-1, 1]) {
          const b = new THREE.Mesh(ballG, gold); b.scale.setScalar(r * 0.3);
          b.position.copy(m.position).addScaledVector(d, r * 0.72).addScaledVector(thru, s * r * 0.7); g.push(b);
        }
      }
      return m;
    };
    const spikes = (g, a, b) => {
      const n = nrm('bridge1').add(nrm('bridge2')).normalize();
      const A = a.clone().addScaledVector(n, 0.006), B = b.clone().addScaledVector(n, 0.006);
      const dir = B.clone().sub(A).normalize();
      rod(g, A, B, 0.0025);
      for (const [p, d] of [[A, dir.clone().negate()], [B, dir]]) {
        const c = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.02, 16), gold);
        c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
        c.position.copy(p).addScaledVector(d, 0.006); g.push(c);
      }
    };
    const bolt = (g, p, n) => {
      const s = new THREE.Shape();
      [[0.2, 1], [-0.35, 0.05], [0.05, 0.05], [-0.25, -1], [0.4, 0.15], [0, 0.15], [0.35, 1]].forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y));
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2 });
      geo.center();
      const m = new THREE.Mesh(geo, gold); m.scale.setScalar(0.022);
      const up = new THREE.Vector3(0, 1, 0);
      const x = up.clone().cross(n).normalize(), y = n.clone().cross(x).normalize();
      m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, n));
      m.rotateZ(-0.25);
      m.position.copy(p).addScaledVector(n, 0.004); g.push(m);
    };

    for (const [id, it] of Object.entries(ITEMS)) {
      const meshes = []; const anchors = [];
      for (const d of it.draw) {
        const [kind, a, b] = d;
        if (kind === 'ball') { ball(meshes, pos(a), nrm(a), b); anchors.push(pos(a)); }
        if (kind === 'ring') { const rm = ring(meshes, pos(a), nrm(a), b); anchors.push(rm.position.clone()); }
        if (kind === 'bar') {
          const A = pos(a).addScaledVector(nrm(a), 0.004), B = pos(b).addScaledVector(nrm(b), 0.004);
          rod(meshes, A, B); ball(meshes, A, nrm(a), 0.0075, 1); ball(meshes, B, nrm(b), 0.0075, 1);
          anchors.push(A, B, A.clone().lerp(B, 0.5));
        }
        if (kind === 'spikes') { spikes(meshes, pos(a), pos(b)); anchors.push(pos(a).lerp(pos(b), 0.5)); }
        if (kind === 'bolt') { bolt(meshes, pos(a), nrm(a)); anchors.push(pos(a)); }
      }
      const hs = anchors.map(p => {
        const h = new THREE.Mesh(hitG, hitM); h.scale.setScalar(0.034); h.position.copy(p); h.userData.id = id; return h;
      });
      meshes.forEach(m => turn.add(m)); hs.forEach(h => { turn.add(h); hits.push(h); });
      const anchor = anchors.reduce((s, v) => s.add(v), new THREE.Vector3()).multiplyScalar(1 / anchors.length);
      const first = it.draw[0][1];
      pieces[id] = { meshes, anchor, normal: nrm(first) };
    }

    // ---------- head ----------
    let head = null;
    new GLTFLoader().load(new URL('../assets/models/head.glb', import.meta.url).href, g => {
      const m = g.scene;
      const box = new THREE.Box3().setFromObject(m), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
      const k = 2 / sz.y; m.position.copy(c).multiplyScalar(-k); m.scale.setScalar(k);
      m.traverse(o => { if (o.isMesh) { o.material = plaster; } });
      head = m; turn.add(m);
      root.classList.add('is-ready');
      resize(); kick();
    }, undefined, () => root.classList.add('is-flat'));

    // ---------- view ----------
    const REST = { yaw: -0.62, pitch: 0.06 };
    const view = { yaw: REST.yaw, pitch: REST.pitch };
    const goal = { yaw: REST.yaw, pitch: REST.pitch };
    let w = 1, h = 1;
    function resize() {
      const r = stage.getBoundingClientRect(); w = Math.max(1, r.width); h = Math.max(1, r.height);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // keep the head (about 1.25 units wide, 1.55 tall from chin to crown) in frame on any aspect
      const fit = Math.max(1.5 / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))), 1.25 / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect));
      camera.position.set(0, 0.32, fit * 1.12 + 0.6);
      camera.lookAt(0, 0.24, 0);
      camera.updateProjectionMatrix();
      kick();
    }
    new ResizeObserver(resize).observe(stage);

    // leader line from the card to the piercing
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'head3d__lead'); svg.setAttribute('aria-hidden', 'true');
    const line = document.createElementNS(NS, 'line'); const dot = document.createElementNS(NS, 'circle'); dot.setAttribute('r', '9');
    svg.append(line, dot); stage.insertBefore(svg, card);

    // ---------- interaction ----------
    const ray = new THREE.Raycaster();
    const ptr = new THREE.Vector2();
    let active = null, pinned = false, dragging = false, moved = 0, last = null, idleT = 0;
    const touchLike = window.matchMedia('(hover: none)').matches;

    const pickAt = (cx, cy) => {
      const r = canvas.getBoundingClientRect();
      ptr.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ptr, camera);
      const targets = head ? [head, ...hits] : hits;
      const hit = ray.intersectObjects(targets, true)[0];
      return hit && hit.object.userData.id ? hit.object.userData.id : null;
    };

    function setActive(id, fromList) {
      if (active === id) { if (fromList) faceTo(id); return; }
      if (active) pieces[active].meshes.forEach(m => (m.material = gold));
      active = id;
      list && list.querySelectorAll('[data-p]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p === id)));
      svg.classList.toggle('is-on', !!id);
      if (!id) { card.hidden = true; kick(); return; }
      pieces[id].meshes.forEach(m => (m.material = goldOn));
      fillCard(id);
      card.hidden = false;
      if (fromList) faceTo(id);
      kick();
    }
    function fillCard(id) {
      card.querySelector('[data-hc-name]').textContent = L.t('pc.' + id);
      card.querySelector('[data-hc-price]').textContent = ITEMS[id].price;
      card.querySelector('[data-hc-where]').textContent = L.t('pc.' + id + '.w');
      card.querySelector('[data-hc-text]').textContent = L.t(ITEMS[id].note);
    }
    L.onLang(() => { if (active) fillCard(active); });

    function faceTo(id) {
      const p = pieces[id].anchor;
      let yaw = -Math.atan2(p.x, p.z);
      if (Math.abs(p.x) > 0.3) yaw *= 0.86;   // ears: a three-quarter view reads better than a flat profile
      // shortest way round
      while (yaw - view.yaw > Math.PI) yaw -= Math.PI * 2;
      while (yaw - view.yaw < -Math.PI) yaw += Math.PI * 2;
      goal.yaw = yaw; goal.pitch = THREE.MathUtils.clamp((p.y - 0.24) * 0.35, -0.12, 0.18);
      idleT = 0;
    }

    canvas.addEventListener('pointerdown', e => {
      dragging = true; moved = 0; last = { x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      if (dragging && last) {
        const dx = e.clientX - last.x, dy = e.clientY - last.y;
        moved += Math.abs(dx) + Math.abs(dy);
        goal.yaw += dx * 0.009; goal.pitch = THREE.MathUtils.clamp(goal.pitch + dy * 0.005, -0.35, 0.4);
        view.yaw = goal.yaw; view.pitch = goal.pitch;
        last = { x: e.clientX, y: e.clientY }; idleT = 0; kick();
        if (moved > 6) root.classList.add('is-dragging');
      }
      if (e.pointerType === 'mouse' && !dragging && !pinned) {
        const id = pickAt(e.clientX, e.clientY);
        canvas.style.cursor = id ? 'pointer' : 'grab';
        if (id !== active) setActive(id);
      }
    });
    const end = e => {
      if (!dragging) return;
      dragging = false; root.classList.remove('is-dragging');
      if (moved < 6) {   // a tap or click
        const id = pickAt(e.clientX, e.clientY);
        pinned = !!id && e.pointerType !== 'mouse';
        setActive(id);
      }
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', () => { dragging = false; root.classList.remove('is-dragging'); });
    canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !dragging && !listHold) setActive(null); });

    let listHold = false;
    if (list) {
      list.querySelectorAll('[data-p]').forEach(b => {
        const go = () => { listHold = true; pinned = true; setActive(b.dataset.p, true); };
        b.addEventListener('mouseenter', go);
        b.addEventListener('focus', go);
        b.addEventListener('click', go);
      });
      list.addEventListener('mouseleave', () => { listHold = false; pinned = false; });
    }
    document.addEventListener('pointerdown', e => {
      if (!root.contains(e.target) && !(list && list.contains(e.target)) && active) { pinned = false; listHold = false; setActive(null); }
    });

    // ---------- loop ----------
    const tmp = new THREE.Vector3();
    let running = false, visible = true, raf = 0, t0 = performance.now();
    new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) kick(); }, { threshold: 0 }).observe(root);
    function kick() { if (!running && visible) { running = true; t0 = performance.now(); raf = requestAnimationFrame(frame); } }

    function frame(now) {
      const dt = Math.min(0.05, (now - t0) / 1000); t0 = now;
      idleT += dt;
      // a slow look around when nobody is touching it
      let gy = goal.yaw, gp = goal.pitch;
      if (!reduced && !dragging && !active && idleT > 2.5) {
        const s = (idleT - 2.5);
        gy = goal.yaw + Math.sin(s * 0.35) * 0.35; gp = goal.pitch + Math.sin(s * 0.5) * 0.03;
      }
      const ease = reduced ? 1 : 1 - Math.exp(-dt * 6);
      view.yaw += (gy - view.yaw) * ease; view.pitch += (gp - view.pitch) * ease;
      turn.rotation.set(view.pitch, view.yaw, 0, 'YXZ');
      turn.updateMatrixWorld(true);
      renderer.render(scene, camera);

      if (active) {   // the card sits in a lower corner, a thin line points at the piercing
        tmp.copy(pieces[active].anchor).applyMatrix4(turn.matrixWorld).project(camera);
        const x = (tmp.x * 0.5 + 0.5) * w, y = (-tmp.y * 0.5 + 0.5) * h;
        tmp.set(0, 0.24, 0).applyMatrix4(turn.matrixWorld).project(camera);
        const cx = (tmp.x * 0.5 + 0.5) * w;
        const left = x < cx;
        const cw = card.offsetWidth, ch = card.offsetHeight;
        const lx = left ? 0 : w - cw, ty = h - ch - 4;
        card.style.transform = `translate(${lx}px, ${ty}px)`;
        const ex = left ? lx + cw * 0.72 : lx + cw * 0.28, ey = ty;
        line.setAttribute('x1', ex); line.setAttribute('y1', ey); line.setAttribute('x2', x); line.setAttribute('y2', y);
        dot.setAttribute('cx', x); dot.setAttribute('cy', y);
      }
      const settling = Math.abs(gy - view.yaw) > 0.0005 || Math.abs(gp - view.pitch) > 0.0005;
      const idleSway = !reduced && !active && !dragging;
      if (visible && (settling || idleSway || dragging || active)) raf = requestAnimationFrame(frame);
      else running = false;
    }
    kick();
  }
}
