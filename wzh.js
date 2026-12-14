/* WZH: real human model + walk animation + gun models/skins + two-hand grip.
   Every hook in index.html is guarded (window.WZH && ...). If a file or loader fails,
   the game keeps its old box characters and box guns, so nothing breaks. */
(function () {
'use strict';
var T = window.THREE; if (!T) return;
var Q = new URLSearchParams(location.search);
var CAP = +Q.get('humans') || 12;                 // max real-human bodies at once (phone speed)
var FLIP = Q.get('flip') === '1' ? Math.PI : 0;  // turn human 180 deg if it faces backwards
var GFLIP = Q.get('gunflip') === '1';            // turn guns 180 deg if muzzle points backwards
var W = window.WZH = { ready: false }, base = 'assets/';
var recs = [], pending = [], src = null, clip = null, tex = null, fitS = 1, fitY = 0, nHum = 0;
var V = function () { return new T.Vector3(); }, tmp = V(), qa = new T.Quaternion(), qb = new T.Quaternion();
function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} }

/* ---------- human ---------- */
function loadHuman() {
  if (!T.FBXLoader || !T.SkeletonUtils || !window.fflate) return;
  new T.TextureLoader().load(base + 'man.jpg', function (t) { tex = t; tex.encoding = T.sRGBEncoding; fbx(); }, undefined, fbx);
}
function fbx() {
  new T.FBXLoader().load(base + 'man.fbx', function (o) {
    try {
      var big = null, bn = 0;
      o.traverse(function (m) {
        if (m.isMesh) { m.frustumCulled = false; var n = m.geometry.attributes.position.count; if (n > bn) { bn = n; big = m; } }
      });
      if (big && tex) { var ms = Array.isArray(big.material) ? big.material : [big.material]; ms.forEach(function (m) { m.map = tex; if (m.color) m.color.set(0xffffff); if (m.shininess !== undefined) m.shininess = 5; m.needsUpdate = true; }); }
      clip = o.animations[0] || null;
      o.updateMatrixWorld(true);
      var b = new T.Box3().setFromObject(o), h = b.max.y - b.min.y || 1;
      fitS = 1.85 / h; fitY = -b.min.y * fitS; src = o; W.ready = true;
      pending.splice(0).forEach(attach);
    } catch (e) { console.warn('WZH human failed', e); }
  }, undefined, function () { console.warn('WZH: man.fbx not loaded, using box heroes'); });
}
function bone(h, re) { var r = null; h.traverse(function (o) { if (!r && o.isBone && re.test(o.name) && !/twist/.test(o.name)) r = o; }); return r; }
W.dress = function (root, kind, body, limbs) {
  var rec = { root: root, kind: kind, body: body, procs: (kind === 'player' ? body.children.concat(limbs || []) : root.children).slice(), last: null, sp: 0 };
  recs.push(rec); if (W.ready) attach(rec); else pending.push(rec);
};
function attach(rec) {
  if (rec.node || nHum >= CAP || !src || !rec.root.parent && rec.kind !== 'player') return;
  try {
    var h = T.SkeletonUtils.clone(src), g = new T.Group();
    h.scale.setScalar(1); g.add(h); g.scale.setScalar(fitS); g.position.y = fitY * 0 + 0; g.rotation.y = FLIP;
    h.position.y = 0; g.position.y = fitY;
    rec.procs.forEach(function (c) { c.visible = false; });
    rec.root.add(g); rec.node = g; nHum++;
    if (clip) { rec.mixer = new T.AnimationMixer(h); rec.act = rec.mixer.clipAction(clip); rec.act.play(); rec.act.timeScale = 0; }
    rec.B = { ul: bone(h, /upperarm_l$/), ll: bone(h, /lowerarm_l$/), hl: bone(h, /hand_l$/), ur: bone(h, /upperarm_r$/), lr: bone(h, /lowerarm_r$/), hr: bone(h, /hand_r$/) };
  } catch (e) { console.warn('WZH attach failed', e); }
}
function inScene(o) { while (o) { if (o.isScene) return true; o = o.parent; } return false; }

/* ---------- two-hand grip (2-bone IK) ---------- */
function aim(b, c, t) {
  b.updateWorldMatrix(true, false); c.updateWorldMatrix(true, false);
  var pa = V().setFromMatrixPosition(b.matrixWorld), pc = V().setFromMatrixPosition(c.matrixWorld);
  var f = pc.sub(pa).normalize(), to = t.clone().sub(pa).normalize();
  qa.setFromUnitVectors(f, to); b.getWorldQuaternion(qb); qb.premultiply(qa);
  var pq = new T.Quaternion(); b.parent.getWorldQuaternion(pq); pq.invert();
  b.quaternion.copy(pq.multiply(qb)); b.updateMatrixWorld(true);
}
function ik(up, lo, hd, target, pole) {
  up.updateWorldMatrix(true, true);
  var pa = V().setFromMatrixPosition(up.matrixWorld), pb = V().setFromMatrixPosition(lo.matrixWorld), pc = V().setFromMatrixPosition(hd.matrixWorld);
  var l1 = pa.distanceTo(pb), l2 = pb.distanceTo(pc), d = Math.max(l1 * .15, Math.min(pa.distanceTo(target), (l1 + l2) * .999));
  var dir = target.clone().sub(pa).normalize(), x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(l1 * l1 - x * x, 0));
  var pv = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
  aim(up, lo, pa.clone().add(dir.multiplyScalar(x)).add(pv.multiplyScalar(hh)));
  aim(lo, hd, target);
}
var heldGun = null;
function grip(rec) {
  var g = heldGun, B = rec.B; if (!g || !B || !B.ul || !B.hl || !B.ur || !B.hr || g.parent !== rec.body || !g.visible) return;
  var len = g.userData.len || .5; g.updateWorldMatrix(true, false);
  var tr = g.localToWorld(new T.Vector3(0, -.03, -len * .18)), tl = g.localToWorld(new T.Vector3(0, -.02, len * .3));
  var sr = V().setFromMatrixPosition(B.ur.matrixWorld), sl = V().setFromMatrixPosition(B.ul.matrixWorld);
  var out = sl.clone().sub(sr).normalize(), dn = new T.Vector3(0, -1, 0);
  ik(B.ur, B.lr, B.hr, tr, dn.clone().add(out.clone().multiplyScalar(-.7)));
  ik(B.ul, B.ll, B.hl, tl, dn.clone().add(out.multiplyScalar(.7)));
}

/* ---------- frame loop ---------- */
var last = performance.now();
(function loop(now) {
  requestAnimationFrame(loop);
  var dt = Math.min(.05, (now - last) / 1000); last = now; if (dt <= 0) return;
  for (var i = recs.length - 1; i >= 0; i--) {
    var r = recs[i];
    if (!inScene(r.root)) { if (r.kind !== 'player' || !r.root.parent) { if (r.node) nHum--; recs.splice(i, 1); continue; } }
    if (!r.node) { if (W.ready) attach(r); continue; }
    r.root.getWorldPosition(tmp);
    if (r.last) { var d = Math.hypot(tmp.x - r.last.x, tmp.z - r.last.z) / dt; r.sp += (Math.min(d, 12) - r.sp) * Math.min(1, dt * 8); } else r.last = V();
    r.last.copy(tmp);
    if (r.act) { r.act.timeScale = r.sp < .3 ? 0 : Math.max(.7, Math.min(2.2, r.sp / 1.5)); r.mixer.update(dt); }
    if (r.kind === 'player') { try { grip(r); } catch (e) {} }
  }
})(performance.now());

/* ---------- guns + skins ---------- */
var GM = { 1: { f: 'ak74.glb', ld: 'gltf' }, 2: { f: 'ump.obj', ld: 'obj' } };           // weapon index -> model
var SK = {
  1: [{ n: 'Default' }, { n: 'Gold', c: 0xffc43d }, { n: 'Tiranga', c: 0xff9933 }, { n: 'Forest', c: 0x6fbf5a }],
  2: [{ n: 'Cardboard', m: 'ump_skin1.png' }, { n: 'Crocodile', m: 'ump_skin2.png' }]
};
var skinI = {}, insts = { 1: [], 2: [] }, skinTex = {}, waiting = [];
[1, 2].forEach(function (k) { skinI[k] = (+store('wzi.skin' + k) || 0) % SK[k].length; });
function skinTexture(k, cb) {
  var s = SK[k][skinI[k]]; if (!s.m) return cb(null);
  if (skinTex[s.m]) return cb(skinTex[s.m]);
  new T.TextureLoader().load(base + s.m, function (t) { t.encoding = T.sRGBEncoding; skinTex[s.m] = t; cb(t); }, undefined, function () { cb(null); });
}
function applySkin(k) {
  skinTexture(k, function (t) {
    var s = SK[k][skinI[k]];
    insts[k].forEach(function (m) { m.map = t || m.userData.map0 || null; m.color.set(s.c || 0xffffff); m.needsUpdate = true; });
  });
}
W.setSkin = function (k, n) { skinI[k] = n % SK[k].length; store('wzi.skin' + k, skinI[k]); applySkin(k); return SK[k][skinI[k]].n; };
function loadGun(k, cb) {
  var m = GM[k]; if (!m) return; if (m.root) return cb(m.root); if (m.q) return m.q.push(cb); m.q = [cb];
  function done(o) {
    var b = new T.Box3().setFromObject(o), s = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3()), w = new T.Group();
    o.position.sub(c); w.add(o);
    var L = Math.max(s.x, s.y, s.z); if (s.x === L) w.rotation.y = Math.PI / 2; else if (s.y === L) w.rotation.x = Math.PI / 2;
    if (GFLIP) w.rotation.y += Math.PI;
    var p = new T.Group(); p.add(w); p.userData.L = L; m.root = p; m.q.splice(0).forEach(function (f) { f(p); });
  }
  var ok = function (e) { console.warn('WZH gun failed', m.f); };
  if (m.ld === 'gltf' && T.GLTFLoader) new T.GLTFLoader().load(base + m.f, function (g) { done(g.scene); }, undefined, ok);
  else if (m.ld === 'obj' && T.OBJLoader) new T.OBJLoader().load(base + m.f, done, undefined, ok);
}
function mountGun(host, k, len, mult) {
  loadGun(k, function (root) {
    var inst = root.clone(true); inst.scale.setScalar(len * mult / root.userData.L);
    inst.traverse(function (o) {
      if (!o.isMesh) return; o.castShadow = true;
      var m = (Array.isArray(o.material) ? o.material[0] : o.material).clone(); m.userData.map0 = m.map; o.material = m; insts[k].push(m);
    });
    host.add(inst); applySkin(k);
  });
}
W.holdGun = function (box, idx, len) {          // held gun (box stays as invisible anchor)
  box.userData.len = len; heldGun = box;
  if (!GM[idx]) return; box.material = new T.MeshBasicMaterial({ visible: false }); mountGun(box, idx, len, 1);
};
W.lootGun = function (box, idx) {               // gun lying on the ground
  if (!GM[idx]) return; box.material.visible = false; mountGun(box, idx, 1.1, 1);
};

/* ---------- settings: Back button + skin buttons ---------- */
function ui() {
  var st = document.getElementById('settings'); if (!st) return;
  var p = st.querySelector('.panel'), back = document.createElement('button');
  back.type = 'button'; back.className = 'b2'; back.id = 'sBack'; back.textContent = '\u2190 Back'; back.style.cssText = 'width:100%;margin-bottom:8px';
  back.addEventListener('click', function () { document.getElementById('resume').click(); });
  p.insertBefore(back, p.firstChild);
  var h = document.createElement('h2'); h.textContent = 'Weapon skins'; var row = document.createElement('div'); row.className = 'row';
  [[1, 'Vajra AR'], [2, 'Chakra SMG']].forEach(function (a) {
    var b = document.createElement('button'); b.type = 'button';
    function lab() { b.textContent = a[1] + ': ' + SK[a[0]][skinI[a[0]]].n; } lab();
    b.addEventListener('click', function () { W.setSkin(a[0], skinI[a[0]] + 1); lab(); }); row.appendChild(b);
  });
  var anchor = document.getElementById('toMenu'); p.insertBefore(h, anchor); p.insertBefore(row, anchor);
}
ui(); loadHuman();
})();
