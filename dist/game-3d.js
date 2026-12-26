/* Shared Three.js renderer for desktop + mobile clients.
 * The 2D grid/collision protocol is untouched: this file only turns state
 * snapshots into a 3D scene. Toggle with localStorage snakeRenderMode or
 * window.Game3D.setMode('2d' | '3d').
 */
(function () {
  'use strict';
  var STORAGE = 'snakeRenderMode';
  var DIRS = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
  var state = {
    mode: readMode(),
    supported: detectSupport(),
    canvas2d: null,
    canvas3d: null,
    renderer: null,
    scene: null,
    camera: null,
    arenaGroup: null,
    arenaKey: '',
    boardCols: 42,
    boardRows: 30,
    aspect: 0,
    sun: null,
    portal: null,
    foodPool: [],
    segPool: [],
    headMap: {},
    lastNow: 0,
    lowPower: false
  };
  if (!state.supported && state.mode === '3d') state.mode = '2d';

  function readMode() {
    try {
      var q = new URLSearchParams(location.search).get('render');
      if (q === '3d' || q === '2d') return q;
    } catch (e) {}
    try {
      var s = localStorage.getItem(STORAGE);
      if (s === '3d' || s === '2d') return s;
    } catch (e) {}
    return '2d';
  }

  function detectSupport() {
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (e) { return false; }
  }

  function is3D() { return state.mode === '3d' && state.supported; }

  function syncButtons() {
    var btns = document.querySelectorAll('[data-render]');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      var want = b.getAttribute('data-render');
      b.classList.toggle('active', want === state.mode);
      if (want === '3d') {
        b.disabled = !state.supported;
        if (!state.supported) b.title = 'WebGL not available';
      }
    }
  }

  function bindButtons() {
    var btns = document.querySelectorAll('[data-render]');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      if (b.__renderBound) continue;
      b.__renderBound = true;
      b.addEventListener('click', function () {
        var m = this.getAttribute('data-render');
        setMode(m);
      });
    }
    syncButtons();
  }

  function setMode(m) {
    if (m !== '3d' && m !== '2d') m = '2d';
    if (m === '3d' && !state.supported) m = '2d';
    state.mode = m;
    try { localStorage.setItem(STORAGE, m); } catch (e) {}
    try {
      var u = new URL(location.href);
      if (u.searchParams.has('render')) {
        u.searchParams.delete('render');
        history.replaceState(history.state, '', u.pathname + u.search + u.hash);
      }
    } catch (e) {}
    syncButtons();
    syncDisplay();
    try {
      window.dispatchEvent(new CustomEvent('render3dmodechange', { detail: { mode: m } }));
    } catch (e) {}
    return m;
  }

  function attach(canvas2d, canvas3d) {
    state.canvas2d = canvas2d || document.getElementById('game');
    state.canvas3d = canvas3d || document.getElementById('game3d');
    if (!state.canvas3d) {
      var c = document.createElement('canvas');
      c.id = 'game3d';
      c.setAttribute('aria-hidden', 'true');
      state.canvas3d = c;
      if (state.canvas2d && state.canvas2d.parentElement) state.canvas2d.parentElement.appendChild(c);
    }
    bindButtons();
    if (!window.__game3dResizeBound) {
      window.__game3dResizeBound = true;
      window.addEventListener('resize', function () {
        if (!is3D()) return;
        syncDisplay();
        resize();
      });
      window.addEventListener('orientationchange', function () {
        if (!is3D()) return;
        syncDisplay();
        resize();
      });
    }
    syncDisplay();
    return state;
  }

  function syncDisplay() {
    var c2 = state.canvas2d, c3 = state.canvas3d;
    if (!c2 || !c3) return;
    if (!is3D()) {
      c3.style.display = 'none';
      c2.style.visibility = '';
      return;
    }
    var parent = c2.parentElement;
    if (!parent) return;
    var pr = parent.getBoundingClientRect();
    var r = c2.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      c3.style.left = (r.left - pr.left) + 'px';
      c3.style.top = (r.top - pr.top) + 'px';
      c3.style.width = r.width + 'px';
      c3.style.height = r.height + 'px';
    }
    c3.style.display = 'block';
    c2.style.visibility = 'hidden';
  }

  function ensureRenderer() {
    if (state.renderer) return true;
    if (!state.supported || !window.THREE || !state.canvas3d) return false;
    try {
      var T = window.THREE;
      var renderer = new T.WebGLRenderer({
        canvas: state.canvas3d,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance'
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFSoftShadowMap;
      state.lowPower = (window.innerWidth < 760) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
      state.renderer = renderer;

      var scene = new T.Scene();
      scene.background = new T.Color(0x070b18);
      state.scene = scene;
      state.camera = new T.PerspectiveCamera(44, 1.4, 0.1, 300);
      state.camera.position.set(0, 26, 26);
      state.camera.lookAt(0, 0, 0);

      var hemi = new T.HemisphereLight(0xb8d4ff, 0x101830, 0.82);
      scene.add(hemi);
      var sun = new T.DirectionalLight(0xffffff, 0.85);
      sun.castShadow = true;
      sun.shadow.mapSize.width = state.lowPower ? 512 : 1024;
      sun.shadow.mapSize.height = state.lowPower ? 512 : 1024;
      sun.shadow.bias = -0.0005;
      scene.add(sun);
      scene.add(sun.target);
      state.sun = sun;
      var rim = new T.DirectionalLight(0x4f7dff, 0.38);
      rim.position.set(-12, 6, -14);
      scene.add(rim);

      state.unitSphere = new T.SphereGeometry(1, 16, 12);
      state.unitBox = new T.BoxGeometry(1, 1, 1);
      state.unitPlane = new T.PlaneGeometry(1, 1);
      state.materials = {};
      state.matGeo = {};

      state.portal = buildPortal();
      scene.add(state.portal);
      state.portal.visible = false;

      state.arenaGroup = new T.Group();
      scene.add(state.arenaGroup);
      return true;
    } catch (e) {
      console.warn('[Game3D] init failed', e);
      state.supported = false;
      state.renderer = null;
      if (state.mode === '3d') state.mode = '2d';
      syncButtons();
      syncDisplay();
      return false;
    }
  }

  function resize() {
    if (!is3D()) return;
    if (!ensureRenderer()) return;
    var c = state.canvas3d;
    if (!c) return;
    var w = Math.round(c.clientWidth || c.width || 1);
    var h = Math.round(c.clientHeight || c.height || 1);
    if (w <= 1 || h <= 1) return;
    var r = state.renderer;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.setSize(w, h, false);
    var aspect = w / h;
    if (Math.abs(aspect - state.aspect) > 0.002) {
      state.aspect = aspect;
      state.camera.aspect = aspect;
      state.camera.updateProjectionMatrix();
      updateCamera();
    }
  }

  function updateCamera() {
    if (!state.camera) return;
    var T = window.THREE;
    var cam = state.camera;
    var cols = state.boardCols, rows = state.boardRows;
    var fov = cam.fov * Math.PI / 180;
    var aspect = cam.aspect || 1.4;
    var elev = 48 * Math.PI / 180;
    var tanV = Math.tan(fov / 2);
    var tanH = tanV * aspect;
    var dW = (cols * 0.5 * 1.08) / tanH;
    var dD = (rows * 0.5 * 1.13 * Math.sin(elev)) / tanV;
    var dist = Math.max(dW, dD, 8);
    // Shift the look target slightly toward the near edge so the perspective
    // trapezoid sits centred in the canvas instead of hugging the bottom.
    var target = new T.Vector3(0, 0.15, rows * 0.055);
    var dy = Math.sin(elev), dz = Math.cos(elev);
    var corners = [];
    var hx = cols / 2 + 0.45, hz = rows / 2 + 0.45;
    for (var sx = -1; sx <= 1; sx += 2) {
      for (var sz = -1; sz <= 1; sz += 2) {
        for (var sy = 0; sy <= 1; sy++) corners.push(new T.Vector3(sx * hx, sy * 0.95, sz * hz));
      }
    }
    for (var it = 0; it < 6; it++) {
      cam.position.set(target.x, target.y + dy * dist, target.z + dz * dist);
      cam.lookAt(target);
      cam.updateMatrixWorld();
      cam.updateProjectionMatrix();
      var maxX = 0, maxY = 0;
      for (var i = 0; i < corners.length; i++) {
        var v = corners[i].clone().project(cam);
        maxX = Math.max(maxX, Math.abs(v.x));
        maxY = Math.max(maxY, Math.abs(v.y));
      }
      var need = Math.max(maxX / 0.93, maxY / 0.9);
      if (Math.abs(need - 1) < 0.008) break;
      dist *= need;
    }
  }

  function getMaterial(key, make) {
    var m = state.materials[key];
    if (m) return m;
    m = make();
    state.materials[key] = m;
    return m;
  }

  function colorOf(c) {
    try { return new window.THREE.Color(c); } catch (e) { return new window.THREE.Color(0x22c55e); }
  }

  function snakeMaterial(colorHex, dead, glow) {
    var key = dead ? 'dead' : ('snake:' + colorHex + ':' + (glow ? 'g' : 'n'));
    return getMaterial(key, function () {
      var T = window.THREE;
      if (dead) {
        return new T.MeshStandardMaterial({
          color: 0x6b7280, emissive: 0x1f2937, emissiveIntensity: 0.25,
          roughness: 0.55, metalness: 0.05, transparent: true, opacity: 0.34, depthWrite: false
        });
      }
      var col = colorOf(colorHex);
      return new T.MeshStandardMaterial({
        color: col,
        emissive: col.clone(),
        emissiveIntensity: glow ? 0.6 : 0.24,
        roughness: glow ? 0.24 : 0.34,
        metalness: glow ? 0.32 : 0.12
      });
    });
  }

  function foodMaterial(red) {
    return getMaterial(red ? 'food:apple' : 'food:gold', function () {
      var T = window.THREE;
      return new T.MeshStandardMaterial({
        color: red ? 0xff5d73 : 0xffd34d,
        emissive: red ? 0xff2149 : 0xff9d00,
        emissiveIntensity: 0.55,
        roughness: 0.26,
        metalness: 0.12
      });
    });
  }

  function hslHex(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s /= 100; l /= 100;
    var c = (1 - Math.abs(2 * l - 1)) * s;
    var x = c * (1 - Math.abs((h / 60) % 2 - 1));
    var m = l - c / 2;
    var r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    function hex(v) { var n = Math.round((v + m) * 255).toString(16); return n.length < 2 ? '0' + n : n; }
    return '#' + hex(r) + hex(g) + hex(b);
  }

  function buildPortal() {
    var T = window.THREE;
    var g = new T.Group();
    var mat = new T.MeshStandardMaterial({
      color: 0xb779ff, emissive: 0x8b3dff, emissiveIntensity: 0.85,
      roughness: 0.25, metalness: 0.2, transparent: true, opacity: 0.95
    });
    var ring = new T.Mesh(new T.TorusGeometry(0.42, 0.09, 10, 32), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.5;
    g.add(ring);
    var disc = new T.Mesh(new T.CircleGeometry(0.34, 24), new T.MeshBasicMaterial({
      color: 0xc9a0ff, transparent: true, opacity: 0.35, side: T.DoubleSide
    }));
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.46;
    g.add(disc);
    g.userData.ring = ring;
    return g;
  }

  function disposeArena() {
    if (!state.arenaGroup) return;
    var T = window.THREE;
    var g = state.arenaGroup;
    while (g.children.length) {
      var ch = g.children.pop();
      if (ch.geometry && ch.userData.ownGeometry) ch.geometry.dispose();
      if (ch.material && ch.userData.ownMaterial) ch.material.dispose();
    }
    state.arenaKey = '';
  }

  function buildArena(cols, rows) {
    var key = 'normal:' + cols + 'x' + rows;
    if (state.arenaKey === key) return;
    disposeArena();
    var T = window.THREE;
    var g = state.arenaGroup;
    state.boardCols = cols;
    state.boardRows = rows;
    state.arenaKey = key;

    var floorMat = new T.MeshStandardMaterial({ color: 0x0c1735, roughness: 0.96, metalness: 0.04 });
    var floor = new T.Mesh(state.unitPlane, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.scale.set(cols, rows, 1);
    floor.position.y = 0;
    floor.receiveShadow = true;
    floor.userData.ownMaterial = true;
    g.add(floor);

    var pos = [];
    for (var x = 0; x <= cols; x++) {
      var wx = x - cols / 2;
      pos.push(wx, 0.012, -rows / 2, wx, 0.012, rows / 2);
    }
    for (var y = 0; y <= rows; y++) {
      var wz = y - rows / 2;
      pos.push(-cols / 2, 0.012, wz, cols / 2, 0.012, wz);
    }
    var gridGeo = new T.BufferGeometry();
    gridGeo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    var gridMat = new T.LineBasicMaterial({ color: 0x284b8f, transparent: true, opacity: 0.34 });
    var grid = new T.LineSegments(gridGeo, gridMat);
    grid.userData.ownGeometry = true;
    grid.userData.ownMaterial = true;
    g.add(grid);

    var wallMat = new T.MeshStandardMaterial({
      color: 0x1b3a78, emissive: 0x1b4dff, emissiveIntensity: 0.38,
      roughness: 0.34, metalness: 0.28
    });
    function wall(w, h, d, px, py, pz) {
      var m = new T.Mesh(state.unitBox, wallMat);
      m.scale.set(w, h, d);
      m.position.set(px, py, pz);
      m.castShadow = false;
      m.receiveShadow = true;
      g.add(m);
    }
    var wallH = 0.62, wallT = 0.26;
    wall(cols + wallT * 2, wallH, wallT, 0, wallH / 2, -rows / 2 - wallT / 2);
    wall(cols + wallT * 2, wallH, wallT, 0, wallH / 2, rows / 2 + wallT / 2);
    wall(wallT, wallH, rows + wallT * 2, -cols / 2 - wallT / 2, wallH / 2, 0);
    wall(wallT, wallH, rows + wallT * 2, cols / 2 + wallT / 2, wallH / 2, 0);

    updateSun(cols, rows);
    updateCamera();
  }

  function buildCampaign(c) {
    var key = 'camp:' + (c.levelKey || '') + ':' + c.w + 'x' + c.h;
    if (state.arenaKey === key) return;
    disposeArena();
    var T = window.THREE;
    var g = state.arenaGroup;
    state.boardCols = c.w;
    state.boardRows = c.h;
    state.arenaKey = key;

    var floorMat = new T.MeshStandardMaterial({ color: 0x101532, roughness: 0.95, metalness: 0.04 });
    var floor = new T.Mesh(state.unitPlane, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.scale.set(c.w, c.h, 1);
    floor.receiveShadow = true;
    floor.userData.ownMaterial = true;
    g.add(floor);

    var wallMat = new T.MeshStandardMaterial({
      color: 0x3448b8, emissive: 0x4f46e5, emissiveIntensity: 0.32,
      roughness: 0.38, metalness: 0.2
    });
    var rowsArr = Array.isArray(c.rows) ? c.rows : [];
    for (var y = 0; y < rowsArr.length; y++) {
      var row = rowsArr[y] || '';
      for (var x = 0; x < row.length; x++) {
        if (row.charAt(x) !== '#') continue;
        var m = new T.Mesh(state.unitBox, wallMat);
        var h = (x === 0 || y === 0 || x === c.w - 1 || y === c.h - 1) ? 0.95 : 0.82;
        m.scale.set(0.94, h, 0.94);
        m.position.set(x - (c.w - 1) / 2, h / 2, y - (c.h - 1) / 2);
        m.castShadow = true;
        m.receiveShadow = true;
        g.add(m);
      }
    }

    updateSun(c.w, c.h);
    updateCamera();
  }

  function updateSun(cols, rows) {
    var sun = state.sun;
    if (!sun) return;
    var span = Math.max(cols, rows);
    sun.position.set(cols * 0.32, span * 0.95, rows * 0.42);
    sun.target.position.set(0, 0, 0);
    sun.target.updateMatrixWorld();
    var s = span * 0.64;
    var cam = sun.shadow.camera;
    cam.left = -s; cam.right = s; cam.top = s; cam.bottom = -s;
    cam.near = 1; cam.far = span * 3.5;
    cam.updateProjectionMatrix();
  }

  function gridWorld(x, y, cols, rows) {
    return { x: x - (cols - 1) / 2, z: y - (rows - 1) / 2 };
  }

  function getFoodMesh(i) {
    var T = window.THREE;
    var m = state.foodPool[i];
    if (m) return m;
    m = new T.Mesh(state.unitSphere, foodMaterial(false));
    m.castShadow = true;
    m.scale.set(0.36, 0.36, 0.36);
    state.scene.add(m);
    state.foodPool[i] = m;
    return m;
  }

  function updateFoods(list, cols, rows, now, isCampaign) {
    list = list || [];
    var used = 0;
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      if (!f) continue;
      var x = Array.isArray(f) ? f[0] : f.x;
      var y = Array.isArray(f) ? f[1] : f.y;
      if (x === undefined || y === undefined) continue;
      var p = gridWorld(x, y, cols, rows);
      var m = getFoodMesh(used++);
      m.visible = true;
      m.material = foodMaterial(!!isCampaign);
      m.position.set(p.x, 0.56 + Math.sin(now / 340 + i * 1.3) * 0.07, p.z);
      m.rotation.y = now * 0.0016 + i;
      var pulse = 1 + Math.sin(now / 260 + i) * 0.06;
      m.scale.set(0.36 * pulse, 0.36 * pulse, 0.36 * pulse);
    }
    for (var j = used; j < state.foodPool.length; j++) state.foodPool[j].visible = false;
  }

  function updatePortal(c, now) {
    var portal = state.portal;
    if (!portal) return;
    if (!c || !c.portal) { portal.visible = false; return; }
    portal.visible = true;
    var p = gridWorld(c.portal[0], c.portal[1], c.w, c.h);
    portal.position.set(p.x, 0, p.z);
    var ring = portal.userData.ring;
    if (ring) {
      ring.rotation.z = now * 0.0012;
      var s = 1 + Math.sin(now / 320) * 0.07;
      portal.scale.set(s, 1, s);
    }
  }

  function getSegMesh(i) {
    var T = window.THREE;
    var m = state.segPool[i];
    if (m) return m;
    m = new T.Mesh(state.unitSphere, snakeMaterial('#22c55e', false, false));
    m.castShadow = true;
    state.scene.add(m);
    state.segPool[i] = m;
    return m;
  }

  function getHeadGroup(id) {
    var T = window.THREE;
    var g = state.headMap[id];
    if (g) return g;
    g = new T.Group();
    function ball(mat, r) {
      var m = new T.Mesh(state.unitSphere, mat);
      m.scale.set(r, r, r);
      return m;
    }
    var white = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.0 });
    var black = new T.MeshStandardMaterial({ color: 0x05070f, roughness: 0.2, metalness: 0.0 });
    var eyeL = ball(white, 0.105), eyeR = ball(white, 0.105);
    var pupilL = ball(black, 0.052), pupilR = ball(black, 0.052);
    g.add(eyeL); g.add(eyeR); g.add(pupilL); g.add(pupilR);
    g.userData = { eyeL: eyeL, eyeR: eyeR, pupilL: pupilL, pupilR: pupilR };
    state.scene.add(g);
    state.headMap[id] = g;
    return g;
  }

  function updateSnakes(players, cols, rows, frac, now) {
    var used = 0;
    var seen = {};
    if (typeof frac !== 'number' || !isFinite(frac)) frac = 0;
    frac = Math.min(1.05, Math.max(0, frac));
    for (var pi = 0; pi < players.length; pi++) {
      var p = players[pi];
      if (!p) continue;
      var cells = p.body;
      if (!cells || !cells.length) continue;
      seen[p.id] = true;
      var dead = !p.alive;
      var skin = p.skin || 'classic';
      var glow = !dead && (skin === 'gold' || skin === 'rose' || skin === 'shadow');
      var d = DIRS[p.dir] || { x: 0, y: 0 };

      // tail -> head so the head sits on top
      for (var i = cells.length - 1; i >= 0; i--) {
        var gx, gy;
        if (i === 0) {
          gx = cells[0][0] + d.x * frac;
          gy = cells[0][1] + d.y * frac;
        } else {
          var prev = cells[i - 1];
          gx = cells[i][0] + (prev[0] - cells[i][0]) * frac;
          gy = cells[i][1] + (prev[1] - cells[i][1]) * frac;
        }
        var wp = gridWorld(gx, gy, cols, rows);
        var mesh = getSegMesh(used++);
        mesh.visible = true;
        var colorHex = dead ? '#6b7280' : (p.color || '#22c55e');
        if (!dead && skin === 'rainbow') {
          var hue = Math.floor(((i * 22 + Math.floor(now / 90)) % 360) / 15) * 15;
          colorHex = hslHex(hue, 92, 64);
        }
        mesh.material = snakeMaterial(colorHex, dead, glow);
        var isHead = (i === 0);
        var s = isHead ? 0.46 : 0.37;
        mesh.scale.set(s, s * 0.86, s);
        mesh.position.set(wp.x, 0.43 + (isHead ? 0.04 : 0) + Math.sin(now / 300 + i * 0.35) * 0.025, wp.z);
        mesh.rotation.y = now * 0.00035 + i * 0.15;
      }

      // eyes on the head
      var hg = getHeadGroup(p.id);
      if (dead) {
        hg.visible = false;
      } else {
        hg.visible = true;
        var headX = cells[0][0] + d.x * frac;
        var headY = cells[0][1] + d.y * frac;
        var hp = gridWorld(headX, headY, cols, rows);
        hg.position.set(hp.x, 0, hp.z);
        var fx = d.x, fz = d.y;
        var px = -d.y, pz = d.x;
        var ud = hg.userData;
        var ex = fx * 0.32, ez = fz * 0.32, sep = 0.175;
        ud.eyeL.position.set(ex + px * sep, 0.64, ez + pz * sep);
        ud.eyeR.position.set(ex - px * sep, 0.64, ez - pz * sep);
        ud.pupilL.position.set(ex + fx * 0.065 + px * sep, 0.69, ez + fz * 0.065 + pz * sep);
        ud.pupilR.position.set(ex + fx * 0.065 - px * sep, 0.69, ez + fz * 0.065 - pz * sep);
      }
    }
    for (var k = used; k < state.segPool.length; k++) state.segPool[k].visible = false;
    for (var id in state.headMap) {
      if (!seen[id]) state.headMap[id].visible = false;
    }
  }

  function render(view) {
    if (!is3D()) return false;
    if (!ensureRenderer()) return false;
    resize();
    if (!state.canvas3d || state.canvas3d.clientWidth <= 1) return false;
    var now = view && view.now ? view.now : performance.now();
    state.lastNow = now;
    var campaign = view && view.campaign ? view.campaign : null;
    if (campaign) {
      buildCampaign(campaign);
      updateFoods(campaign.apples || [], campaign.w, campaign.h, now, true);
      updatePortal(campaign, now);
      updateSnakes(view.players || [], campaign.w, campaign.h, view.frac || 0, now);
    } else {
      var cols = (view && view.cols) || 42;
      var rows = (view && view.rows) || 30;
      buildArena(cols, rows);
      updateFoods((view && view.foods) || [], cols, rows, now, false);
      updatePortal(null, now);
      updateSnakes((view && view.players) || [], cols, rows, (view && typeof view.frac === 'number') ? view.frac : 0, now);
    }
    state.renderer.render(state.scene, state.camera);
    return true;
  }

  window.Game3D = {
    attach: attach,
    render: render,
    resize: resize,
    setMode: setMode,
    syncDisplay: syncDisplay,
    is3D: is3D,
    supported: function () { return state.supported; },
    mode: function () { return state.mode; },
    _state: state
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { bindButtons(); });
  } else {
    bindButtons();
  }
})();