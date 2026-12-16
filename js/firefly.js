// The Lucent firefly: a little 3D bug that wanders over every page.
// Bring the cursor close (or tap near it on a phone) and it runs the other way.
// The screen wraps around: off the right edge, back in on the left; off the top, back in at the bottom.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const MODEL = new URL('../assets/models/lucent_firefly.glb', import.meta.url).href;
const BUG_SIZE = window.innerWidth < 700 ? 0.085 : 0.11;   // bug length as a share of the screen height
const WALK_SPEED = 0.9;       // calm wandering speed (bug lengths per second)
const FLEE_SPEED = 3.5;       // top speed when the cursor pushes it (bug lengths per second)
const KEEP = 2.5;             // distance it keeps from the cursor (bug lengths)

function start() {
  const canvas = document.createElement('canvas');
  canvas.className = 'firefly';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch (e) { canvas.remove(); return; }   // no WebGL: the site works without the bug
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.autoClear = false;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2000);   // the screen is an exact rectangle of ground
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8070, 1.6));
  const key = new THREE.DirectionalLight(0xfff4e6, 2.6); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; scene.add(key, key.target);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.ShadowMaterial({ opacity: .22 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  // world: the page is the ground plane (x right, z down the screen); the camera looks down with a slight tilt
  const L = 8;
  const TILT = 0.18;
  let half = { x: 10, z: 10 };
  function resize() {
    const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false);
    const viewH = L / BUG_SIZE, viewW = viewH * w / h;
    const c = Math.cos(Math.atan(TILT));
    camera.left = -viewW / 2; camera.right = viewW / 2; camera.top = viewH * c / 2; camera.bottom = -viewH * c / 2;
    camera.position.set(0, 500, 500 * TILT); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
    half = { x: viewW / 2, z: viewH / 2 };
  }
  addEventListener('resize', resize); resize();

  const pointer = new THREE.Vector3(1e9, 0, 1e9), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const setPointer = e => {
    ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1), camera);
    ray.ray.intersectPlane(plane, pointer);
  };
  addEventListener('pointermove', setPointer, { passive: true });
  addEventListener('pointerdown', setPointer, { passive: true });
  document.addEventListener('pointerleave', () => pointer.set(1e9, 0, 1e9));
  addEventListener('blur', () => pointer.set(1e9, 0, 1e9));
  // on touch screens the finger lifts away: forget it after a moment so the bug can calm down
  addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') setTimeout(() => pointer.set(1e9, 0, 1e9), 700); });

  const wrap = (v, h) => ((v + h) % (2 * h) + 2 * h) % (2 * h) - h;
  const shortest = (d, h) => d - 2 * h * Math.round(d / (2 * h));

  new GLTFLoader().load(MODEL, gltf => {
    const bug = gltf.scene; scene.add(bug);
    let lantern = null;
    bug.traverse(o => {
      if (!o.isMesh) return; o.castShadow = true;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach(m => { if (m.name === 'lantern') { lantern = m; m.color.set(0x8fd400); m.emissive.set(0xb8f000); } });
    });
    const glow = new THREE.PointLight(0xc8ff30, 6, 9, 2); glow.position.set(0, .4, 2.2); bug.add(glow);

    const mixer = new THREE.AnimationMixer(bug);
    const walk = mixer.clipAction(THREE.AnimationClip.findByName(gltf.animations, 'walk'));
    const idle = mixer.clipAction(THREE.AnimationClip.findByName(gltf.animations, 'idle'));
    walk.play(); idle.play(); idle.weight = 0;
    const STRIDE_SPEED = 1.1 / (12 / 25);

    const pos = new THREE.Vector3(half.x * .55, 0, half.z * .45), target = new THREE.Vector3();
    let heading = Math.PI, speed = 0, pause = 0;
    const pickTarget = () => target.set((Math.random() * 2 - 1) * half.x * .8, 0, (Math.random() * 2 - 1) * half.z * .8);
    pickTarget();

    canvas.classList.add('is-ready');
    const clock = new THREE.Clock();
    renderer.setAnimationLoop(() => {
      if (document.hidden) { clock.getDelta(); return; }
      const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
      const ax = shortest(pos.x - pointer.x, half.x), az = shortest(pos.z - pointer.z, half.z);
      const dist = pointer.x > 1e8 ? Infinity : Math.hypot(ax, az);
      let desired, want, turn;
      if (dist < KEEP * L) {                       // too close: walk straight away from the cursor
        desired = Math.atan2(-ax, -az);
        want = Math.min(FLEE_SPEED * L, (KEEP * L - dist) * 3 + L);
        turn = 9; pause = .6;
      } else {                                     // otherwise wander to random spots, rest now and then
        const tx = shortest(target.x - pos.x, half.x), tz = shortest(target.z - pos.z, half.z);
        if (Math.hypot(tx, tz) < L * .3 && pause <= 0) pause = 1.5 + Math.random() * 3;
        desired = Math.atan2(-tx, -tz); want = WALK_SPEED * L; turn = 3.5;
        if (pause > 0) { pause -= dt; want = 0; desired = heading; if (pause <= 0) pickTarget(); }
      }
      const dh = ((desired - heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      heading += dh * Math.min(1, dt * turn);
      want *= Math.max(0, Math.cos(dh));           // turn first, then walk
      speed += (want - speed) * Math.min(1, dt * 6);
      pos.x = wrap(pos.x - Math.sin(heading) * speed * dt, half.x);
      pos.z = wrap(pos.z - Math.cos(heading) * speed * dt, half.z);
      bug.rotation.y = heading;
      const moving = THREE.MathUtils.clamp(speed / (WALK_SPEED * L * .5), 0, 1);
      walk.timeScale = Math.max(.2, speed / STRIDE_SPEED); walk.weight = moving; idle.weight = 1 - moving;
      mixer.update(dt);
      const pulse = 1 + .15 * Math.sin(t * 2 * Math.PI / 2.8);   // the lantern breathes slowly
      if (lantern) lantern.emissiveIntensity = .75 * pulse;
      glow.intensity = 6 * pulse;
      // draw the bug, plus its copies on the opposite edges while it crosses one
      const R = L * .75, xs = [0], zs = [0];
      if (pos.x > half.x - R) xs.push(-2 * half.x); if (pos.x < -half.x + R) xs.push(2 * half.x);
      if (pos.z > half.z - R) zs.push(-2 * half.z); if (pos.z < -half.z + R) zs.push(2 * half.z);
      renderer.clear();
      for (const ox of xs) for (const oz of zs) {
        bug.position.set(pos.x + ox, 0, pos.z + oz);
        key.position.set(bug.position.x - 30, 60, bug.position.z - 25); key.target.position.copy(bug.position);
        const s = key.shadow.camera; s.left = -L; s.right = L; s.top = L; s.bottom = -L; s.far = 200; s.updateProjectionMatrix();
        renderer.clearDepth(); renderer.render(scene, camera);
      }
    });
  }, undefined, e => { console.warn('firefly model did not load', e); canvas.remove(); });
}

// load after the page itself, so the bug never slows the first screen down
const later = () => ('requestIdleCallback' in window ? requestIdleCallback(start, { timeout: 2500 }) : setTimeout(start, 800));
if (document.readyState === 'complete') later(); else addEventListener('load', later);
