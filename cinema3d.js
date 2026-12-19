/* ==========================================================================
   diwakarkaruppiah.com — 3D (classic script, no modules)

   One WebGL renderer draws every 3D "stage" on the page. The canvas is fixed
   behind the content; each frame, every stage element that is on screen gets
   its own viewport + scissor rectangle and its own scene/camera. Off-screen
   stages are not updated or rendered. The mascot dialog has its own small
   renderer (dialogs live in the browser's top layer, above the main canvas).

   three.js r147 (classic build + examples/js GLTFLoader / RoomEnvironment) is
   loaded on demand from jsDelivr — r148+ no longer ships examples/js. If
   three, WebGL or a model fails, the page falls back to the poster/video that
   already sits in the same slot (see .stage-fallback in index.html).

   On file:// the browser blocks fetch(), so models are read from the base64
   wrappers in assets/glb-local/ (built by tools/embed_glb.py) instead.
   ========================================================================== */
(function () {
  'use strict';
  var DK = window.DK;
  var root = document.documentElement;
  if (!DK || root.classList.contains('no-3d')) return;

  var CDN = 'https://cdn.jsdelivr.net/npm/three@0.147.0/';
  var LITE = DK.tier === 'lite';
  var IS_FILE = location.protocol === 'file:';
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var smooth = function (a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };

  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.async = false;
      if (/^https?:/.test(src)) s.crossOrigin = 'anonymous';
      s.onload = res; s.onerror = function () { rej(new Error('load ' + src)); };
      document.head.appendChild(s);
    });
  }
  function fail(err) {
    if (err && window.console) console.warn('[3D] falling back to video/posters:', err.message || err);
    DK.fallbackTo2D();
    DK.buildFlatMap();
    DK.cell = null;
    DK.globe = null;
  }

  function boot() {
    var three = window.THREE ? Promise.resolve() : loadScript(CDN + 'build/three.min.js');
    three.then(function () {
      return Promise.all([loadScript(CDN + 'examples/js/loaders/GLTFLoader.js'), loadScript(CDN + 'examples/js/environments/RoomEnvironment.js')]);
    }).then(init).catch(fail);
  }
  /* start after the page (poster, fonts) has loaded, so 3D never competes with LCP */
  if (document.readyState === 'complete') setTimeout(boot, 50);
  else window.addEventListener('load', function () { setTimeout(boot, 50); });

  /* ======================================================================= */
  function init() {
    var THREE = window.THREE;
    if (!THREE || !THREE.GLTFLoader) throw new Error('three.js unavailable');

    var canvas = $('#gl');
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: !LITE, alpha: true, powerPreference: 'high-performance' });
    } catch (e) { throw new Error('WebGL context failed'); }
    var DPR = Math.min(window.devicePixelRatio || 1, LITE ? 1.5 : 2);
    renderer.setPixelRatio(DPR);
    renderer.setClearColor(0x000000, 0);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.autoClear = false;
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); fail(new Error('context lost')); running = false; });

    var pmrem = new THREE.PMREMGenerator(renderer);
    var ENV = pmrem.fromScene(new THREE.RoomEnvironment(), 0.04).texture;
    var loader = new THREE.GLTFLoader();

    var css = function (name) { return getComputedStyle(root).getPropertyValue(name).trim(); };
    var COL = {};
    function readColors() {
      COL.accent = new THREE.Color(css('--accent') || '#34c08c');
      COL.teal = new THREE.Color(css('--teal') || '#4cb8d6');
      COL.orange = new THREE.Color(css('--orange') || '#FF7D45');
      COL.ink = new THREE.Color(css('--ink') || '#f6f5f1');
      COL.bg = new THREE.Color(css('--bg') || '#0b0f0d');
      COL.dark = root.getAttribute('data-theme') !== 'light';
    }
    readColors();

    /* ----------------------------------------------------- model loading */
    var glbCache = {};
    function b64ToBuffer(b64) {
      var bin = atob(b64), n = bin.length, u8 = new Uint8Array(n);
      for (var i = 0; i < n; i++) u8[i] = bin.charCodeAt(i);
      return u8.buffer;
    }
    function loadGLB(path) {
      if (glbCache[path]) return glbCache[path];
      glbCache[path] = new Promise(function (res, rej) {
        if (IS_FILE) {
          var name = path.split('/').pop().replace(/\.glb$/, '');
          var go = function () {
            var b64 = window.DK_GLB && window.DK_GLB[path];
            if (!b64) return rej(new Error('no local copy of ' + path));
            loader.parse(b64ToBuffer(b64), '', res, rej);
            delete window.DK_GLB[path];
          };
          if (window.DK_GLB && window.DK_GLB[path]) go();
          else loadScript('assets/glb-local/' + name + '.js').then(go, rej);
        } else loader.load(path, res, undefined, rej);
      });
      return glbCache[path];
    }
    /* Prepare a loaded scene for scissor rendering: no transmission (which
       needs its own render pass), shared environment, and a normalised size. */
    function prepare(gltf, radius) {
      var obj = gltf.scene;
      obj.traverse(function (o) {
        if (!o.isMesh) return;
        var m = o.material;
        if (m && m.transmission > 0) {
          m.transmission = 0; m.transparent = true; m.opacity = 0.38; m.depthWrite = false;
          m.roughness = Math.min(m.roughness, 0.2);
        }
        if (m) { m.envMapIntensity = 1.0; }
      });
      var box = new THREE.Box3().setFromObject(obj);
      var sphere = box.getBoundingSphere(new THREE.Sphere());
      var s = radius / (sphere.radius || 1);
      obj.scale.multiplyScalar(s);
      obj.position.sub(sphere.center.multiplyScalar(s));
      var pivot = new THREE.Group();
      pivot.add(obj);
      return pivot;
    }
    function nodesOf(pivot) {
      var list = [];
      pivot.children[0].traverse(function (o) { if (o.isMesh && o.parent) list.push(o); });
      return list;
    }
    function cloneMats(meshes) {
      meshes.forEach(function (m) { m.material = m.material.clone(); m.material.transparent = true; m.userData.baseOpacity = m.material.opacity; });
    }

    /* ---------------------------------------------------- light rigs */
    function rig(scene) {
      scene.environment = ENV;
      var key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(3, 4, 5);
      var rimA = new THREE.DirectionalLight(COL.accent, 2.2); rimA.position.set(-5, 2, -4);
      var rimB = new THREE.DirectionalLight(COL.teal, 2.0); rimB.position.set(5, -1, -4);
      var amb = new THREE.HemisphereLight(0xffffff, 0x223322, 0.35);
      scene.add(key, rimA, rimB, amb);
      return { key: key, rimA: rimA, rimB: rimB, amb: amb };
    }
    var rigs = [];
    function themeRigs() {
      rigs.forEach(function (r) {
        r.rimA.color.copy(COL.accent); r.rimB.color.copy(COL.teal);
        r.key.intensity = COL.dark ? 1.3 : 1.7;
        r.rimA.intensity = COL.dark ? 2.4 : 1.2; r.rimB.intensity = COL.dark ? 2.0 : 1.0;
        r.amb.intensity = COL.dark ? 0.3 : 0.6;
      });
    }

    /* ---------------------------------------------------- drag + inertia */
    function attachDrag(el, st, opts) {
      opts = opts || {};
      el.setAttribute('data-drag', '');
      var down = null;
      el.addEventListener('pointerdown', function (e) {
        if (e.target.closest('button, a')) return;
        down = { x: e.clientX, y: e.clientY, id: e.pointerId, lock: e.pointerType === 'mouse' ? 'x' : null };
        st.dragging = true;
        if (e.pointerType === 'mouse') el.setPointerCapture(e.pointerId);
      });
      el.addEventListener('pointermove', function (e) {
        if (!down || e.pointerId !== down.id) return;
        var dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (!down.lock) { if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return; down.lock = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; if (down.lock === 'x') el.setPointerCapture(e.pointerId); }
        if (down.lock === 'y' && e.pointerType !== 'mouse') { down = null; st.dragging = false; return; }
        st.vy = dx * 0.006; st.vx = opts.pitch ? dy * 0.004 : 0;
        st.ry += st.vy; st.rx = clamp(st.rx + st.vx, -0.9, 0.9);
        down.x = e.clientX; down.y = e.clientY;
      });
      var up = function () { down = null; st.dragging = false; };
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    }
    function stepInertia(st) {
      if (!st.dragging) { st.ry += st.vy; st.rx = clamp(st.rx + st.vx, -0.9, 0.9); st.vy *= 0.94; st.vx *= 0.9; }
    }

    /* ---------------------------------------------------- stage registry */
    var stages = [];
    function addStage(el, scene, camera, update, opts) {
      var s = { el: el, scene: scene, camera: camera, update: update, fit: opts && opts.fit, last: 0, visible: false };
      stages.push(s);
      return s;
    }
    function stageFail(el, err) {
      if (window.console) console.warn('[3D] stage fallback:', err && err.message);
      el.classList.add('is-fail');
      $$('.stage-fallback video', el).forEach(DK.watchVideo);
    }

    var mouse = { x: 0, y: 0, cx: -9999, cy: -9999 };
    window.addEventListener('pointermove', function (e) {
      mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
      mouse.cx = e.clientX; mouse.cy = e.clientY;
    }, { passive: true });

    /* ===================================================== 01 HERO ===== */
    (function hero() {
      var el = $('#stage-hero');
      var scene = new THREE.Scene();
      var cam = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
      cam.position.set(0, 0, 9);
      rigs.push(rig(scene));
      var world = new THREE.Group(); scene.add(world);
      var st = { rx: 0, ry: 0, vx: 0, vy: 0.004, dragging: false };
      attachDrag(el, st);

      var ringPivot = null, ringNodes = [], crystal = null, crystalNodes = [];
      var tilt = new THREE.Group(); tilt.rotation.z = 23.4 * Math.PI / 180; world.add(tilt);

      loadGLB('assets/blender-assets/gltf/s8-ring.glb').then(function (g) {
        ringPivot = prepare(g, 1.55);
        ringNodes = nodesOf(ringPivot);
        cloneMats(ringNodes);
        /* match the Blender poster: olive-yellow sulfur, bronze bonds */
        ringNodes.forEach(function (m) {
          var bond = /bond/i.test(m.name) || /bond/i.test(m.material.name);
          m.material.color.set(bond ? '#7a5a1e' : '#b9a83a').convertSRGBToLinear();
          if (m.material.clearcoat !== undefined) m.material.clearcoat = 0.35;
          m.material.roughness = bond ? 0.3 : 0.22;
          m.material.metalness = bond ? 0.8 : 0.05;
          m.material.envMapIntensity = bond ? 1.0 : 0.75;
        });
        ringNodes.forEach(function (m) {
          m.userData.p0 = m.position.clone();
          m.userData.q0 = m.quaternion.clone(); /* bonds carry their exported orientation: keep it */
          m.userData.dir = new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize().multiplyScalar(2 + Math.random() * 3);
          m.userData.spin = new THREE.Vector3(Math.random(), Math.random(), Math.random()).multiplyScalar(4);
        });
        ringPivot.rotation.x = 1.05;
        world.add(ringPivot);
        el.classList.add('is-ready');
        /* the crystal is needed only once the visitor scrolls: fetch it next */
        return loadGLB('assets/blender-assets/gltf/li2s-crystal.glb');
      }).then(function (g) {
        crystal = prepare(g, 1.7);
        crystalNodes = nodesOf(crystal);
        cloneMats(crystalNodes);
        crystalNodes.forEach(function (m, i) {
          m.userData.p0 = m.position.clone();
          m.userData.s0 = m.scale.clone();
          m.userData.from = m.position.clone().add(new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize().multiplyScalar(6 + Math.random() * 4));
          m.userData.delay = (i / crystalNodes.length) * 0.18;
        });
        crystal.visible = false;
        tilt.add(crystal);
      }).catch(function (e) { stageFail(el, e); });

      /* Li-ion particles drifting toward the ring; the cursor pushes them */
      var N = LITE ? 140 : 320;
      var pGeo = new THREE.SphereGeometry(0.016, 8, 6);
      var pMat = new THREE.MeshBasicMaterial({ color: COL.teal, transparent: true, opacity: 0.7 });
      var parts = new THREE.InstancedMesh(pGeo, pMat, N);
      parts.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      var P = [], dummy = new THREE.Object3D();
      function spawn(p, far) {
        var r = far ? 4 + Math.random() * 3 : 1.8 + Math.random() * 5;
        var th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
        p.pos.set(r * Math.sin(ph) * Math.cos(th), r * Math.sin(ph) * Math.sin(th) * 0.7, r * Math.cos(ph) * 0.6);
        p.vel.set(0, 0, 0);
        p.sp = 0.15 + Math.random() * 0.35;
        p.s = 0.6 + Math.random() * 0.9;
      }
      for (var i = 0; i < N; i++) { var p = { pos: new THREE.Vector3(), vel: new THREE.Vector3() }; spawn(p, false); P.push(p); }
      scene.add(parts);
      var tmp = new THREE.Vector3(), mWorld = new THREE.Vector3(), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), ndc = new THREE.Vector2();
      var caption = $('.hero-caption');

      addStage(el, scene, cam, function (dt, t, rect) {
        var p = DK.progress.hero || 0;
        stepInertia(st);
        if (!st.dragging) st.vy = lerp(st.vy, 0.004, 0.02);
        /* camera: cursor tilt (desktop) or idle drift (touch) */
        var tx = DK.fine ? mouse.x * 0.6 : Math.sin(t * 0.25) * 0.4;
        var ty = DK.fine ? -mouse.y * 0.35 : Math.cos(t * 0.2) * 0.2;
        cam.position.x = lerp(cam.position.x, tx, 0.04);
        cam.position.y = lerp(cam.position.y, ty, 0.04);
        cam.lookAt(0, 0, 0);
        /* on wide screens keep the model clear of the headline */
        var aspect = rect.width / rect.height, wide = aspect > 1.2;
        var halfW = Math.tan(cam.fov * Math.PI / 360) * cam.position.z * aspect;
        var centre = smooth(0.45, 0.85, p);
        world.position.x = lerp(world.position.x, wide ? lerp(halfW * 0.5, halfW * 0.22, centre) : 0, 0.08);
        world.position.y = lerp(world.position.y, wide ? 0.25 : lerp(0.9, 0.4, centre), 0.08);

        var tBreak = smooth(0.22, 0.6, p);
        if (ringPivot) {
          ringPivot.rotation.z += st.vy;
          ringPivot.rotation.x = 1.05 + Math.sin(t * 0.4) * 0.06 + st.rx;
          ringPivot.visible = tBreak < 0.999;
          for (var k = 0; k < ringNodes.length; k++) {
            var m = ringNodes[k], u = m.userData;
            m.position.copy(u.p0).addScaledVector(u.dir, tBreak);
            m.quaternion.copy(u.q0);
            if (tBreak > 0) { m.rotateX(u.spin.x * tBreak); m.rotateY(u.spin.y * tBreak); m.rotateZ(u.spin.z * tBreak); }
            m.material.opacity = u.baseOpacity * (1 - smooth(0.25, 0.9, tBreak));
          }
        }
        if (crystal) {
          var any = p > 0.3;
          crystal.visible = any;
          if (any) {
            crystal.rotation.y += 0.003 + st.vy * 0.5;
            for (var c = 0; c < crystalNodes.length; c++) {
              var n = crystalNodes[c], d = n.userData;
              var k2 = smooth(0.32 + d.delay, 0.62 + d.delay, p);
              n.position.lerpVectors(d.from, d.p0, k2);
              n.scale.copy(d.s0).multiplyScalar(Math.max(0.001, k2));
              n.material.opacity = d.baseOpacity * k2;
            }
          }
        }
        /* particles */
        var pushOn = DK.fine && mouse.cx > rect.left && mouse.cx < rect.right && mouse.cy > rect.top && mouse.cy < rect.bottom;
        if (pushOn) {
          ndc.set(((mouse.cx - rect.left) / rect.width) * 2 - 1, -((mouse.cy - rect.top) / rect.height) * 2 + 1);
          ray.setFromCamera(ndc, cam);
          ray.ray.intersectPlane(plane, mWorld);
          if (mWorld) mWorld.sub(world.position);
        }
        var fade = 1 - smooth(0.55, 0.95, p);
        pMat.opacity = 0.7 * fade;
        parts.visible = fade > 0.01;
        parts.position.copy(world.position);
        for (var q = 0; q < N; q++) {
          var pp = P[q];
          tmp.copy(pp.pos).multiplyScalar(-1).normalize().multiplyScalar(pp.sp * dt);
          pp.pos.add(tmp);
          if (pushOn && mWorld) {
            var dx = pp.pos.x - mWorld.x, dy = pp.pos.y - mWorld.y, dd = dx * dx + dy * dy;
            if (dd < 0.9) { var f = (0.9 - dd) * 0.18; pp.vel.x += dx * f; pp.vel.y += dy * f; }
          }
          pp.pos.add(pp.vel); pp.vel.multiplyScalar(0.9);
          if (pp.pos.lengthSq() < 1.1) spawn(pp, true);
          dummy.position.copy(pp.pos);
          dummy.scale.setScalar(pp.s);
          dummy.updateMatrix();
          parts.setMatrixAt(q, dummy.matrix);
        }
        parts.instanceMatrix.needsUpdate = true;
        if (caption) caption.style.opacity = String(1 - smooth(0.8, 1, p));
      });
      document.addEventListener('dk-theme', function () { pMat.color.copy(COL.teal); });
    })();

    /* =============================================== 02 FAILURE (x2) == */
    function fitCam(cam, size, aspect, pad) {
      var vf = cam.fov * Math.PI / 180;
      var distH = (size.y / 2) / Math.tan(vf / 2);
      var distW = (size.x / 2) / (Math.tan(vf / 2) * aspect);
      return Math.max(distH, distW) * (pad || 1.15) + size.z / 2;
    }
    var failPin = $('.failure-pin');
    function failPinned() { return getComputedStyle(failPin).position === 'sticky'; }
    function failureStage(id, path, radius) {
      var el = $('#' + id);
      var scene = new THREE.Scene();
      var cam = new THREE.PerspectiveCamera(30, 1.6, 0.1, 100);
      rigs.push(rig(scene));
      var st = { rx: 0.18, ry: 0, vx: 0, vy: 0, dragging: false };
      attachDrag(el, st, { pitch: true });
      var pivot = null, nodes = [], size = new THREE.Vector3(), center = new THREE.Vector3();
      var hotspots = $$('.hotspot', el).map(function (b) { return { el: b, name: b.getAttribute('data-node'), obj: null }; });
      var v = new THREE.Vector3();
      loadGLB(path).then(function (g) {
        pivot = prepare(g, radius);
        nodes = nodesOf(pivot);
        cloneMats(nodes);
        new THREE.Box3().setFromObject(pivot).getSize(size);
        nodes.forEach(function (m, i) {
          m.userData.p0 = m.position.clone();
          var c = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3());
          m.userData.out = c.clone().setZ(c.z + 0.6).normalize().multiplyScalar(0.9 + Math.random() * 0.8);
          m.userData.delay = (i / nodes.length) * 0.22;
        });
        hotspots.forEach(function (h) { h.obj = pivot.getObjectByName(h.name) || null; });
        scene.add(pivot);
        el.classList.add('is-ready');
      }).catch(function (e) { stageFail(el, e); });

      addStage(el, scene, cam, function (dt, t, rect) {
        if (!pivot) return;
        var p = DK.progress.failure || 0;
        stepInertia(st);
        pivot.rotation.y = st.ry + Math.sin(t * 0.3) * 0.12;
        pivot.rotation.x = st.rx;
        var aspect = rect.width / rect.height;
        cam.position.set(0, 0, fitCam(cam, size, aspect, 1.08));
        cam.lookAt(0, 0, 0);
        /* scroll: pieces assemble (reveal), hold, then separate (explode) */
        /* pinned (desktop): the reveal follows the pin; stacked (tablet): it follows the stage entering view */
        var pinned = rect.height < window.innerHeight * 0.9 && failPinned();
        var enter = clamp((window.innerHeight - rect.top) / (window.innerHeight * 0.9), 0, 1);
        for (var i = 0; i < nodes.length; i++) {
          var m = nodes[i], u = m.userData;
          var rev = DK.reduced ? 1 : (pinned ? smooth(0.02 + u.delay, 0.3 + u.delay, p) : smooth(0.15 + u.delay, 0.6 + u.delay, enter));
          var ex = DK.reduced ? 0 : smooth(0.66, 0.98, p) * 0.55;
          m.position.copy(u.p0).addScaledVector(u.out, (1 - rev) * 1.4 + ex);
          m.material.opacity = u.baseOpacity * rev;
        }
        /* keep hotspot buttons on their parts */
        for (var k = 0; k < hotspots.length; k++) {
          var h = hotspots[k]; if (!h.obj) continue;
          new THREE.Box3().setFromObject(h.obj).getCenter(v);
          v.project(cam);
          h.el.style.setProperty('--x', ((v.x + 1) / 2 * 100).toFixed(2) + '%');
          h.el.style.setProperty('--xf', clamp((v.x + 1) / 2, 0.08, 0.92).toFixed(3));
          h.el.style.setProperty('--y', ((1 - v.y) / 2 * 100).toFixed(2) + '%');
        }
      });
    }
    failureStage('stage-passivation', 'assets/blender-assets/gltf/li2s-passivation.glb', 2);
    failureStage('stage-decomp', 'assets/blender-assets/gltf/se-decomposition.glb', 2.4);

    /* ===================================================== 06 CELL ===== */
    (function cell() {
      var el = $('#stage-cell');
      var scene = new THREE.Scene();
      var cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
      cam.position.set(0, 0.6, 11);
      var cellRig = rig(scene); rigs.push(cellRig);
      scene.environment = null; /* flat discs mirror the room light: light them directly instead */
      var fill = new THREE.DirectionalLight(0xffffff, 0.8); fill.position.set(-4, 1, 6); scene.add(fill);
      var tilt = new THREE.Group(); tilt.rotation.x = 0.55; scene.add(tilt);
      var spin = new THREE.Group(); tilt.add(spin);
      var st = { rx: 0, ry: -0.5, vx: 0, vy: 0, dragging: false };
      attachDrag(el, st, { pitch: true });
      var R = 1.7, SEG = LITE ? 48 : 96;
      function disc(h, mat) { var m = new THREE.Mesh(new THREE.CylinderGeometry(R, R, h, SEG, 1), mat); spin.add(m); return m; }
      var mAl = new THREE.MeshStandardMaterial({ color: 0xa9afb5, metalness: 0.5, roughness: 0.45 });
      var mCath = new THREE.MeshStandardMaterial({ color: 0x2a2d33, metalness: 0.05, roughness: 0.92 });
      var mSE = new THREE.MeshPhysicalMaterial({ color: 0xbfdbe8, metalness: 0, roughness: 0.25, clearcoat: 1, transparent: true, opacity: 0.82 });
      var mLi = new THREE.MeshStandardMaterial({ color: 0xa7afb7, metalness: 0.5, roughness: 0.35 });
      var mCu = new THREE.MeshStandardMaterial({ color: 0xc0652f, metalness: 0.55, roughness: 0.35 });
      var L = {
        al: { mesh: disc(0.06, mAl), h: 0.06 },
        cath: { mesh: disc(0.34, mCath), h: 0.34 },
        se: { mesh: disc(0.22, mSE), h: 0.22 },
        li: { mesh: disc(0.16, mLi), h: 0.16 },
        cu: { mesh: disc(0.05, mCu), h: 0.05 }
      };
      var ORDER = ['al', 'cath', 'se', 'li', 'cu'];
      /* cathode particles (NMC + LLZO in solid-state, sulfur in Li–S) */
      var NP = LITE ? 110 : 220;
      var partMat = new THREE.MeshStandardMaterial({ color: 0x6f8696, metalness: 0.2, roughness: 0.5 });
      var cParts = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.07, 1), partMat, NP);
      var dmy = new THREE.Object3D(), cp = [];
      for (var i = 0; i < NP; i++) {
        var a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * (R - 0.12);
        cp.push([Math.cos(a) * r, Math.random(), Math.sin(a) * r, 0.6 + Math.random() * 0.8]);
      }
      spin.add(cParts);
      /* Li-ion flow */
      var NI = LITE ? 70 : 140;
      var ionMat = new THREE.MeshBasicMaterial({ color: COL.teal });
      var ions = new THREE.InstancedMesh(new THREE.SphereGeometry(0.04, 10, 8), ionMat, NI);
      ions.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      var IP = [];
      for (var j = 0; j < NI; j++) IP.push({ a: Math.random() * Math.PI * 2, r: Math.sqrt(Math.random()) * (R - 0.25), t: Math.random(), sp: 0.12 + Math.random() * 0.18 });
      spin.add(ions);

      var state = { mode: 'solid', morph: 0, explodeOn: false, ex: 0, charge: false };
      var cSolid = new THREE.Color(0x5c7080), cSulf = new THREE.Color(0xf2c33a);
      var seSolid = new THREE.Color(0xbfdbe8), seLiq = new THREE.Color(0x3f8fd0);
      var cathSolid = new THREE.Color(0x23262b), cathLis = new THREE.Color(0x141517);
      DK.cell = {
        setMode: function (m) { state.mode = m; },
        setExplode: function (on) { state.explodeOn = on; },
        setFlow: function (charge) { state.charge = charge; },
        reset: function () { st.ry = -0.5; st.rx = 0; st.vx = st.vy = 0; }
      };
      DK.syncCell && DK.syncCell();
      el.classList.add('is-ready');

      var labels = $$('#cell-labels li'), svg = $('#cell-leaders');
      var lines = labels.map(function () {
        var g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        g.innerHTML = '<line/><circle r="2.5"/>';
        svg.appendChild(g); return g;
      });
      var yOf = {}, v = new THREE.Vector3();

      addStage(el, scene, cam, function (dt, t, rect) {
        stepInertia(st);
        spin.rotation.y = st.ry + (st.dragging ? 0 : t * 0.0);
        if (!st.dragging) st.ry += 0.0015;
        tilt.rotation.x = 0.55 + st.rx;
        var p = DK.progress.cell || 0;
        var exT = state.explodeOn ? 1 : (DK.reduced ? 0.6 : smooth(0.08, 0.55, p));
        state.ex = lerp(state.ex, exT, 0.06);
        state.morph = lerp(state.morph, state.mode === 'lis' ? 1 : 0, 0.05);
        var mo = state.morph;
        /* SE morphs: thick ceramic -> thin separator soaked in liquid */
        L.se.h = lerp(0.22, 0.12, mo);
        L.se.mesh.scale.y = L.se.h / 0.22;
        mSE.color.copy(seSolid).lerp(seLiq, mo);
        mSE.opacity = lerp(0.8, 0.45, mo);
        mCath.color.copy(cathSolid).lerp(cathLis, mo);
        partMat.color.copy(cSolid).lerp(cSulf, mo);
        /* stack layers top->bottom with an explode gap */
        var gap = state.ex * 0.62, total = 0;
        ORDER.forEach(function (k) { total += L[k].h; });
        total += gap * (ORDER.length - 1);
        var y = total / 2;
        ORDER.forEach(function (k) {
          var h = L[k].h;
          L[k].mesh.position.y = y - h / 2;
          yOf[k] = y - h / 2;
          y -= h + gap;
        });
        var cY = yOf.cath, cH = L.cath.h;
        for (var i = 0; i < NP; i++) {
          var q = cp[i];
          dmy.position.set(q[0], cY - cH / 2 + q[1] * cH, q[2]);
          dmy.scale.setScalar(q[3] * lerp(1, 1.15, mo));
          dmy.updateMatrix();
          cParts.setMatrixAt(i, dmy.matrix);
        }
        cParts.instanceMatrix.needsUpdate = true;
        /* ions travel between anode top and cathode bottom; direction from Charge/Discharge */
        var yA = yOf.li + L.li.h / 2, yC = yOf.cath - cH / 2 + 0.05;
        for (var n = 0; n < NI; n++) {
          var ip = IP[n];
          ip.t += ip.sp * dt * (DK.reduced ? 0 : 1);
          if (ip.t > 1) { ip.t -= 1; ip.a = Math.random() * Math.PI * 2; ip.r = Math.sqrt(Math.random()) * (R - 0.25); }
          var k2 = state.charge ? 1 - ip.t : ip.t;
          var ang = ip.a + k2 * 1.2;
          dmy.position.set(Math.cos(ang) * ip.r, lerp(yA, yC, k2), Math.sin(ang) * ip.r);
          dmy.scale.setScalar(Math.sin(ip.t * Math.PI) * 1.1 + 0.05);
          dmy.updateMatrix();
          ions.setMatrixAt(n, dmy.matrix);
        }
        ions.instanceMatrix.needsUpdate = true;
        /* labels + leader lines (the disc is round, so its right edge does not depend on spin) */
        var showL = state.ex > 0.25 ? 1 : 0;
        var colX = rect.width * (rect.width > 640 ? 0.7 : 0.62);
        tilt.updateMatrixWorld();
        labels.forEach(function (li, i) {
          var k = li.getAttribute('data-layer');
          v.set(R, yOf[k], 0);
          v.applyMatrix4(tilt.matrixWorld).project(cam);
          var ax = (v.x + 1) / 2 * rect.width, ay = (1 - v.y) / 2 * rect.height;
          li.style.setProperty('--lx', (colX + 14) + 'px');
          li.style.setProperty('--ly', (ay - 12) + 'px');
          li.style.setProperty('--lo', showL);
          var ln = lines[i].firstChild, dot = lines[i].lastChild;
          ln.setAttribute('x1', ax + 6); ln.setAttribute('y1', ay); ln.setAttribute('x2', colX + 10); ln.setAttribute('y2', ay);
          dot.setAttribute('cx', ax + 4); dot.setAttribute('cy', ay);
          lines[i].style.opacity = showL;
        });
        cam.position.z = rect.width / rect.height < 1 ? 13.5 : 11;
        cam.lookAt(rect.width > 640 ? 1.0 : 0.5, 0, 0);
      });
      document.addEventListener('dk-theme', function () { ionMat.color.copy(COL.teal); });
    })();

    /* ==================================================== 07 GLOBE ===== */
    (function globe() {
      var el = $('#stage-globe');
      var scene = new THREE.Scene();
      var cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
      cam.position.set(0, 0, 4.4);
      var G = new THREE.Group(); scene.add(G);
      G.rotation.order = 'XYZ';
      var st = { rx: 0, ry: 0, vx: 0, vy: 0, dragging: false };
      attachDrag(el, st, { pitch: true });
      var sphereMat = new THREE.MeshBasicMaterial({ color: COL.bg, transparent: true, opacity: 0.92 });
      var sphere = new THREE.Mesh(new THREE.SphereGeometry(0.995, 64, 48), sphereMat);
      G.add(sphere);
      var haloMat = new THREE.MeshBasicMaterial({ color: COL.accent, transparent: true, opacity: 0.035, side: THREE.BackSide });
      scene.add(new THREE.Mesh(new THREE.SphereGeometry(1.08, 48, 32), haloMat));
      function toVec(lon, lat, r) {
        var la = lat * Math.PI / 180, lo = lon * Math.PI / 180;
        return new THREE.Vector3(Math.cos(la) * Math.sin(lo) * r, Math.sin(la) * r, Math.cos(la) * Math.cos(lo) * r);
      }
      var dotMat = new THREE.PointsMaterial({ color: COL.accent, size: LITE ? 0.022 : 0.016, sizeAttenuation: true, transparent: true, opacity: 0.95 });
      var stopsG = new THREE.Group(); G.add(stopsG);
      var arcs = [], pins = [], active = -1, targetLon = 0, targetLat = 20, curLon = 0, curLat = 20, built = false;
      var pinMat = new THREE.MeshBasicMaterial({ color: COL.ink });
      var pinOn = new THREE.MeshBasicMaterial({ color: COL.orange });
      var arcMat = new THREE.LineBasicMaterial({ color: COL.accent, transparent: true, opacity: 0.95 });

      function build(W) {
        /* rasterise the world outline once, then sample land on a Fibonacci sphere */
        var cw = 1000, ch = Math.round(W.H), c = document.createElement('canvas');
        c.width = cw; c.height = ch;
        var x = c.getContext('2d');
        x.fillStyle = '#000'; x.fill(new Path2D(W.d));
        var px = x.getImageData(0, 0, cw, ch).data;
        var N = LITE ? 9000 : 16000, pos = [];
        var golden = Math.PI * (3 - Math.sqrt(5));
        for (var i = 0; i < N; i++) {
          var yy = 1 - (i / (N - 1)) * 2, rr = Math.sqrt(1 - yy * yy), th = golden * i;
          var lat = Math.asin(yy) * 180 / Math.PI;
          var lon = Math.atan2(Math.cos(th) * rr, Math.sin(th) * rr) * 180 / Math.PI;
          if (lat > 83 || lat < -58) continue;
          var p = DK.proj(lon, lat, cw);
          var ix = p[0] | 0, iy = p[1] | 0;
          if (ix < 0 || iy < 0 || ix >= cw || iy >= ch) continue;
          if (px[(iy * cw + ix) * 4 + 3] > 100) { var v = toVec(lon, lat, 1); pos.push(v.x, v.y, v.z); }
        }
        var geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        G.add(new THREE.Points(geo, dotMat));
        /* stops + great-circle arcs */
        var S = DK.stops;
        S.forEach(function (ll, i) {
          var m = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), pinMat);
          m.position.copy(toVec(ll[0], ll[1], 1.01));
          stopsG.add(m); pins.push(m);
          if (i === 0) return;
          var a = toVec(S[i - 1][0], S[i - 1][1], 1), b = toVec(ll[0], ll[1], 1);
          var ang = a.angleTo(b), pts = [], n = 64;
          for (var k = 0; k <= n; k++) {
            var t = k / n;
            var v2 = new THREE.Vector3().copy(a).multiplyScalar(Math.sin((1 - t) * ang)).addScaledVector(b, Math.sin(t * ang)).divideScalar(Math.sin(ang) || 1);
            v2.normalize().multiplyScalar(1.005 + Math.sin(t * Math.PI) * Math.min(0.16, ang * 0.14));
            pts.push(v2);
          }
          var g = new THREE.BufferGeometry().setFromPoints(pts);
          g.setDrawRange(0, 0);
          var line = new THREE.Line(g, arcMat);
          G.add(line);
          arcs.push({ line: line, n: pts.length, k: 0 });
        });
        built = true;
        el.classList.add('is-ready');
        setActive(active < 0 ? 0 : active);
      }
      function setActive(i) {
        active = i;
        if (!built) return;
        var ll = DK.stops[i];
        targetLon = ll[0]; targetLat = ll[1];
        pins.forEach(function (p, k) { p.material = k === i ? pinOn : pinMat; p.scale.setScalar(k === i ? 1.8 : 1); });
        st.ry = 0; st.rx = 0;
      }
      DK.globe = { setActive: setActive };
      /* world.js is 356 KB: fetch it only when the journey comes near */
      var gIO = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        gIO.disconnect();
        DK.loadWorld().then(build).catch(function (e) { stageFail(el, e); DK.buildFlatMap(); el.classList.add('no-globe'); $('#flatmap').style.display = 'block'; });
      }, { rootMargin: '1200px 0px' });
      gIO.observe(el);

      addStage(el, scene, cam, function (dt) {
        if (!built) return;
        stepInertia(st);
        if (!st.dragging) { st.ry *= 0.97; st.rx *= 0.97; }
        var dLon = ((targetLon - curLon + 540) % 360) - 180;
        curLon += dLon * 0.045; curLat += (targetLat - curLat) * 0.045;
        G.rotation.y = -curLon * Math.PI / 180 + st.ry;
        G.rotation.x = curLat * Math.PI / 180 * 0.85 + st.rx;
        arcs.forEach(function (a, k) {
          var goal = k < active ? a.n : 0;
          a.k += (goal - a.k) * (goal > a.k ? 0.06 : 0.2);
          a.line.geometry.setDrawRange(0, Math.round(a.k));
        });
      });
      document.addEventListener('dk-theme', function () {
        sphereMat.color.copy(COL.bg); dotMat.color.copy(COL.accent); haloMat.color.copy(COL.accent);
        arcMat.color.copy(COL.accent); pinMat.color.copy(COL.ink); pinOn.color.copy(COL.orange);
      });
    })();

    /* ============================================== FOOTER LOGO ======= */
    (function logo() {
      var el = $('#stage-logo');
      var scene = new THREE.Scene();
      var cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
      cam.position.set(0, 0, 5.2);
      rigs.push(rig(scene));
      var pivot = null, loaded = false;
      var io = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting || loaded) return;
        loaded = true; io.disconnect();
        loadGLB('assets/blender-assets/gltf/logo-3d.glb').then(function (g) {
          pivot = prepare(g, 1.1); scene.add(pivot); el.classList.add('is-ready');
        }).catch(function (e) { stageFail(el, e); });
      }, { rootMargin: '400px' });
      io.observe(el);
      addStage(el, scene, cam, function (dt, t) { if (pivot) pivot.rotation.y = t * 0.6; });
    })();

    /* ================================================= RENDER LOOP ==== */
    themeRigs();
    document.addEventListener('dk-theme', function () { readColors(); themeRigs(); });
    var running = true, paused = false, lastT = 0, cw = 0, chh = 0, clock = 0;
    var EXPO = { hero: 1.0, failure: 1.08, seeing: 1, work: 1, bench: 1, cell: 1.05, journey: 1 };
    DK.onFrame(function (now) {
      if (!running || paused) return;
      var dt = lastT ? Math.min((now - lastT) / 1000, 0.05) : 0.016;
      lastT = now; clock += dt;
      var W = window.innerWidth, H = window.innerHeight;
      if (W !== cw || H !== chh) { cw = W; chh = H; renderer.setSize(W, H, false); }
      renderer.toneMappingExposure = lerp(renderer.toneMappingExposure, EXPO[DK.section] || 1, 0.03);
      renderer.setScissorTest(false);
      renderer.clear();
      renderer.setScissorTest(true);
      for (var i = 0; i < stages.length; i++) {
        var s = stages[i];
        var r = s.el.getBoundingClientRect();
        if (r.bottom <= 0 || r.top >= H || r.right <= 0 || r.left >= W || r.width < 4 || r.height < 4 || s.el.classList.contains('is-fail')) { s.visible = false; continue; }
        s.visible = true;
        s.camera.aspect = r.width / r.height;
        s.camera.updateProjectionMatrix();
        s.update(dt, clock, r);
        var x = r.left, y = H - r.bottom;
        renderer.setViewport(x, y, r.width, r.height);
        renderer.setScissor(x, y, r.width, r.height);
        renderer.render(s.scene, s.camera);
      }
    });
    document.addEventListener('visibilitychange', function () { lastT = 0; });

    /* ============================================ MASCOT DIALOG ======= */
    var md = null;
    DK.mascot3d = {
      open: function () {
        paused = true;
        var stage = $('#md-stage'), cv = $('#md-canvas');
        if (!md) {
          var r2;
          try { r2 = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (e) { stage.classList.add('is-fallback'); DK.tryPlay($('#md-fallback')); return; }
          r2.setPixelRatio(DPR); r2.outputEncoding = THREE.sRGBEncoding; r2.toneMapping = THREE.ACESFilmicToneMapping; r2.setClearColor(0, 0);
          var sc = new THREE.Scene(); rigs.push(rig(sc)); themeRigs();
          /* textures belong to one WebGL context: the dialog needs its own environment map */
          sc.environment = new THREE.PMREMGenerator(r2).fromScene(new THREE.RoomEnvironment(), 0.04).texture;
          var cm = new THREE.PerspectiveCamera(30, 4 / 3, 0.1, 50); cm.position.set(0, 0.2, 6);
          var st2 = { rx: 0, ry: 0.5, vx: 0, vy: 0, dragging: false };
          attachDrag(stage, st2, { pitch: true });
          md = { r: r2, scene: sc, cam: cm, st: st2, pivot: null, raf: 0 };
          loadGLB('assets/mascot/gltf/d-mascot.glb').then(function (g) { md.pivot = prepare(g, 1.7); sc.add(md.pivot); })
            .catch(function () { stage.classList.add('is-fallback'); DK.tryPlay($('#md-fallback')); });
        }
        var t0 = performance.now();
        (function loop(now) {
          var w = cv.clientWidth, h = cv.clientHeight;
          if (w && (cv.width !== Math.round(w * DPR) || cv.height !== Math.round(h * DPR))) { md.r.setSize(w, h, false); md.cam.aspect = w / h; md.cam.updateProjectionMatrix(); }
          stepInertia(md.st);
          if (!md.st.dragging) md.st.vy = lerp(md.st.vy, 0.006, 0.02);
          if (md.pivot) {
            md.pivot.rotation.y = md.st.ry;
            md.pivot.rotation.x = md.st.rx * 0.5;
            md.pivot.position.y = DK.reduced ? 0 : Math.sin((now - t0) / 500) * 0.06;
          }
          md.r.render(md.scene, md.cam);
          md.raf = requestAnimationFrame(loop);
        })(t0);
      },
      close: function () { paused = false; lastT = 0; if (md) cancelAnimationFrame(md.raf); }
    };
  }
})();
