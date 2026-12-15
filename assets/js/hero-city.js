import * as THREE from "./vendor/three-0.174.0/three.module.min.js";
import * as town from "./vendor/astra-town/town.js";

const canvas = document.querySelector(".acdc-hero-city");
const hero = canvas.closest(".acdc-hero");
const toggle = hero.querySelector(".acdc-motion-toggle");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function start(gl) {
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .98;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-10, 10, 5, -5, .1, 100);
  const sun = new THREE.DirectionalLight(0xfff0d5, 2.6);
  sun.position.set(10, 18, 13);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(canvas.clientWidth < 700 ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left:-15, right:15, top:15, bottom:-15, near:1, far:48 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -.00022;
  sun.shadow.normalBias = .035;
  scene.add(sun, new THREE.HemisphereLight(0xf4fbff, 0xa4c6ea, 1.38));
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.ShadowMaterial({ color: 0x2d5985, opacity: .23 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.24;
  ground.receiveShadow = true;
  scene.add(ground);

  // Sakura Morning (greenwoodpro, MIT): keep the static and animated batches separate.
  const kit = new town.ModelKit();
  const blocks = new THREE.Group();
  const movingTown = new THREE.Group();
  const updates = [];
  scene.add(blocks, movingTown);
  town.makeTerrain(kit, blocks);
  town.makeBridgeAndTrack(kit, blocks);
  town.makeBuildings(kit, blocks, movingTown, updates);
  town.makePlatform(kit, blocks, updates);
  town.makeStreetDetails(kit, blocks, updates);
  town.makeCherryTrees(kit, blocks);
  town.makeGroundPlants(kit, blocks);
  town.makeWillow(kit, blocks, movingTown, updates);
  town.makeUtilities(kit, blocks, updates);
  kit.batch(blocks);
  town.makeWater(kit, movingTown, updates);
  town.makeTram(kit, movingTown, updates);
  town.makePetals(kit, movingTown, updates);
  town.makeDappledLight(kit, movingTown, updates);
  town.makeBirds(kit, movingTown, updates);

  let elapsed = 0, lastShadow = -1;
  let aspect = 1;
  let overview = false;
  let blend = 0, zoom = 0;
  let zoomed = false;
  scene.fog = new THREE.Fog(0xd4edff, 30, 47);
  let frame = 0, lastTime = 0;
  let visible = false, paused = reducedMotion.matches;
  let dragging = null, pan = 0;
  const target = new THREE.Vector2();
  const view = new THREE.Vector2();

  function draw(dt = 0) {
    elapsed += dt;
    const mix = (a, b) => THREE.MathUtils.lerp(a, b, blend);
    const angle = mix(.24 + view.x * .08, .89 + view.x);
    const elevation = mix(.39, .67) + view.y * .32;
    const panorama = Math.max(7.1, 17.6 / aspect);
    const model = Math.max(26.5, 27 / aspect);
    const span = mix(panorama, model / (1 + 1.12 * zoom));
    const y = mix(panorama * .36, 2.05 - zoom * .85);
    Object.assign(camera, {
      left: -span * aspect / 2, right: span * aspect / 2,
      top: span / 2, bottom: -span / 2
    });
    camera.updateProjectionMatrix();
    camera.position.set(32*Math.cos(angle), y + 32*Math.tan(elevation), 32*Math.sin(angle));
    camera.lookAt(0, y, 0);
    scene.fog.near = mix(31, 58);
    scene.fog.far = scene.fog.near + 16;
    updates.forEach(update => update(elapsed, dt));
    if (elapsed - lastShadow >= .12) {
      renderer.shadowMap.needsUpdate = true;
      lastShadow = elapsed;
    }
    renderer.render(scene, camera);
  }

  function animate(now) {
    frame = requestAnimationFrame(animate);
    const moving = view.distanceToSquared(target) > .000001 ||
      blend !== Number(overview) || zoom !== Number(zoomed);
    // Limit background work while keeping pointer response at display rate.
    if (!moving && now - lastTime < 32) return;
    const dt = lastTime ? Math.min((now-lastTime)/1000, .1) : 0;
    lastTime = now;
    if (moving) view.lerp(target, 1-Math.exp(-dt*6));
    blend = THREE.MathUtils.damp(blend, Number(overview), 6, dt);
    if (Math.abs(blend-Number(overview)) < .001) blend = Number(overview);
    zoom = THREE.MathUtils.damp(zoom, Number(zoomed), 7, dt);
    if (Math.abs(zoom-Number(zoomed)) < .001) zoom = Number(zoomed);
    draw(dt);
  }

  function syncAnimation() {
    if (gl.isContextLost()) return;
    toggle.hidden = false;
    toggle.classList.toggle("is-paused",paused);
    toggle.title = paused ? toggle.dataset.resume : toggle.dataset.pause;
    toggle.setAttribute("aria-label",toggle.title);
    if (paused || !visible || document.hidden) {
      cancelAnimationFrame(frame);
      frame = lastTime = 0;
    } else if (!frame) {
      frame = requestAnimationFrame(animate);
    }
  }

  function resize() {
    const {width, height} = canvas.getBoundingClientRect();
    if (!width || !height) return;
    aspect = width / height;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(3e6/(width*height))));
    renderer.setSize(width, height, false);
    draw();
  }

  const switchView = hero.querySelector(".acdc-view-toggle");
  const copy = hero.querySelector(".acdc-hero-simple-inner");
  const zoomButton = hero.querySelector(".acdc-zoom-toggle");

  function setZoom(active) {
    zoomed = active;
    zoomButton.title = active ? zoomButton.dataset.reset : zoomButton.dataset.zoom;
    zoomButton.setAttribute("aria-label", zoomButton.title);
    zoomButton.setAttribute("aria-pressed", String(active));
    if (paused || reducedMotion.matches) {
      zoom = Number(active);
      draw();
    }
  }
  zoomButton.addEventListener("click", () => setZoom(!zoomed));

  function setView(expanded) {
    overview = expanded;
    hero.classList.toggle("is-overview", expanded);
    switchView.setAttribute("aria-expanded", String(expanded));
    switchView.title = expanded ? switchView.dataset.back : switchView.dataset.explore;
    switchView.setAttribute("aria-label", switchView.title);
    copy.inert = expanded;
    pan = 0;
    target.set(0, 0);
    if (paused || reducedMotion.matches) {
      view.copy(target);
      blend = Number(expanded);
    }
    zoomButton.hidden = !expanded;
    setZoom(false);
  }
  switchView.hidden = false;
  switchView.addEventListener("click", () => setView(!overview));
  hero.addEventListener("keydown", event => {
    if (!overview) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      pan += event.key === "ArrowLeft" ? -.22 : .22;
      target.set(pan, 0);
      if (paused) {
        view.copy(target);
        draw();
      }
    }
    if (event.key === "Escape") {
      setView(false);
      switchView.focus();
    }
  });
  hero.addEventListener("pointerdown", event => {
    if (event.button !== 0 || !event.isPrimary || event.target.closest("a,button")) return;
    dragging = { start: event.clientX, pan };
    hero.setPointerCapture(event.pointerId);
  });
  hero.addEventListener("pointermove", event => {
    if (!event.isPrimary) return;
    const rect = hero.getBoundingClientRect();
    if (dragging) {
      const offset = (dragging.start-event.clientX) / rect.width;
      pan = overview ? dragging.pan + offset * 5 : THREE.MathUtils.clamp(dragging.pan + 12*offset, -3, 3);
      target.set(pan,0);
      if (paused) {
        view.copy(target);
        draw();
      }
    } else if (!paused && event.pointerType === "mouse") {
      target.set(pan + ((event.clientX-rect.left)/rect.width-.5)*(overview ? .32 : 2.2),
        (.5-(event.clientY-rect.top)/rect.height)*.38);
    }
  });
  hero.addEventListener("lostpointercapture", () => { dragging = null; });
  hero.addEventListener("pointerleave", () => { target.set(pan,0); });
  toggle.addEventListener("click", () => {
    paused = !paused;
    if (paused) {
      blend = Number(overview);
      zoom = Number(zoomed);
      draw();
    }
    syncAnimation();
  });
  reducedMotion.addEventListener("change", () => {
    paused = reducedMotion.matches;
    if (paused) {
      blend = Number(overview);
      zoom = Number(zoomed);
      draw();
    }
    syncAnimation();
  });
  document.addEventListener("visibilitychange",syncAnimation);
  new ResizeObserver(resize).observe(hero);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncAnimation();
  }).observe(hero);
  canvas.addEventListener("webglcontextlost", () => {
    canvas.classList.remove("is-ready");
    switchView.hidden = zoomButton.hidden = true;
    hero.classList.remove("is-overview");
    copy.inert = false;
    toggle.hidden = true;
    cancelAnimationFrame(frame);
    frame = lastTime = 0;
  });
  canvas.addEventListener("webglcontextrestored", () => {
    switchView.hidden = false;
    setView(false);
    resize();
    canvas.classList.add("is-ready");
    syncAnimation();
  });
  setView(false);
  resize();
  canvas.classList.add("is-ready");
  syncAnimation();
}

const gl = canvas.getContext("webgl2", { antialias: true, alpha: true });
if (gl) start(gl);
