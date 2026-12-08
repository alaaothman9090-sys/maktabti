// The shared 3D kit (ADR 0003). One WebGLRenderer and one canvas for the whole app; a place asks for a
// stage, builds its diorama with clay materials and rounded boxes, and the kit disposes everything when
// the place unmounts. Quality tiers: 'high' (soft shadows, DPR up to 2), 'low' (hard shadows, DPR 1.25),
// 'flat' (no WebGL: places must render a 2D version).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { store } from './store.js';

export { THREE };

// ---------- quality ----------
let quality = null;
export function getQuality() {
  if (quality) return quality;
  const forced = new URLSearchParams(location.search).get('q');
  if (['high', 'low', 'flat'].includes(forced)) return (quality = forced);
  const saved = store.get('quality');
  if (['high', 'low', 'flat'].includes(saved)) return (quality = saved);
  let gl = null;
  try { const c = document.createElement('canvas'); gl = c.getContext('webgl2') || c.getContext('webgl'); } catch {}
  if (!gl) return (quality = 'flat');
  const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4;
  return (quality = mem <= 2 || cores <= 4 ? 'low' : 'high');
}
export function setQuality(q) { store.set('quality', q); quality = q; }

// ---------- renderer ----------
let renderer = null, active = null, running = false;
const stageEl = () => document.getElementById('stage');

function ensureRenderer() {
  if (renderer) return renderer;
  const q = getQuality();
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  stageEl().append(canvas);
  renderer = new THREE.WebGLRenderer({ canvas, antialias: q === 'high', alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, q === 'high' ? 2 : 1.25));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = q === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); });
  canvas.addEventListener('webglcontextrestored', () => start());
  return renderer;
}

function resize() {
  if (!renderer || !active) return;
  const w = innerWidth, hgt = innerHeight;
  renderer.setSize(w, hgt, false);
  active.camera.aspect = w / hgt;
  active.camera.updateProjectionMatrix();
  active.onResize?.(w, hgt);
}

// Frame governor: if a 'high' phone cannot hold ~30fps for 4 seconds, drop to 'low' settings live.
let slow = 0;
function govern(dt) {
  if (quality !== 'high') return;
  slow = dt > 1 / 28 ? slow + dt : Math.max(0, slow - dt * 0.5);
  if (slow > 4) { slow = 0; quality = 'low'; renderer.setPixelRatio(1); renderer.shadowMap.type = THREE.PCFShadowMap; active?.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); resize(); }
}

function start() {
  if (!active || running || document.hidden) return;
  running = true;
  const clock = active.clock; clock.getDelta();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    govern(dt);
    active.frames.forEach(fn => fn(dt, t));
    renderer.render(active.scene, active.camera);
  });
}
function stop() { running = false; renderer?.setAnimationLoop(null); }

function disposeTree(root) {
  root.traverse(o => {
    o.geometry?.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    mats.forEach(m => { Object.values(m).forEach(v => v?.isTexture && v.dispose()); m.dispose(); });
  });
}

/** Free the current stage (called by the router when a place unmounts). */
export function release() {
  if (!active) return;
  stop();
  disposeTree(active.scene);
  active.textures.forEach(t => t.dispose());
  active = null;
  renderer.clear();
  stageEl().hidden = true;
  stageEl().style.background = '';
}

/**
 * Start a new 3D stage. Returns { scene, camera, canvas, onFrame, clay, box, mesh, glow, blob, label,
 * sky, pick, flyTo, render }. Only one stage lives at a time.
 */
export function stage({ fov = 30, near = 0.1, far = 160 } = {}) {
  release();
  const r = ensureRenderer();
  stageEl().hidden = false;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, innerWidth / innerHeight, near, far);
  const st = {
    scene, camera, renderer: r, canvas: r.domElement, quality: getQuality(),
    clock: new THREE.Clock(), frames: new Set(), textures: [], onResize: null,
    onFrame(fn) { st.frames.add(fn); return () => st.frames.delete(fn); },
  };
  const mats = new Map(), geos = new Map();

  /** Matte clay material, cached per colour. */
  st.clay = (color, { rough = 0.86, emissive = null, glowI = 1, flat = false, side } = {}) => {
    const k = `${color}|${rough}|${emissive}|${glowI}|${flat}|${side}`;
    if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({
      color, roughness: rough, metalness: 0, flatShading: flat,
      ...(emissive ? { emissive, emissiveIntensity: glowI } : {}), ...(side ? { side } : {}),
    }));
    return mats.get(k);
  };
  /** Rounded box geometry, cached by size. radius is clamped so tiny boxes stay valid. */
  st.box = (w, hgt, d, rad = 0.08) => {
    const rr = Math.min(rad, w / 2 - 0.001, hgt / 2 - 0.001, d / 2 - 0.001);
    const k = `${w}|${hgt}|${d}|${rr}`;
    // Triangle budget: a RoundedBox with s segments has 6*(2s+1)^2*2 triangles (s=1: 108, s=2: 300).
    // Small radii are invisible on a phone, so they get a plain 12-triangle box.
    const seg = rr >= 0.1 && st.quality === 'high' ? 2 : 1;
    if (!geos.has(k)) geos.set(k, rr >= 0.03 ? new RoundedBoxGeometry(w, hgt, d, seg, rr) : new THREE.BoxGeometry(w, hgt, d));
    return geos.get(k);
  };
  /** Add a mesh. opts: position [x,y,z], rotation [x,y,z], scale, cast, receive, parent, name, data. */
  st.mesh = (geo, mat, { at = [0, 0, 0], rot = [0, 0, 0], scale = 1, cast = true, receive = true, parent = scene, data } = {}) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...at); m.rotation.set(...rot);
    typeof scale === 'number' ? m.scale.setScalar(scale) : m.scale.set(...scale);
    m.castShadow = cast; m.receiveShadow = receive;
    if (data) m.userData = data;
    parent.add(m);
    return m;
  };

  const tex = (draw, w = 128, hgt = w) => {
    const c = document.createElement('canvas'); c.width = w; c.height = hgt;
    draw(c.getContext('2d'), w, hgt);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    st.textures.push(t);
    return t;
  };
  st.tex = tex;
  let glowTex, blobTex;
  /** Warm additive glow sprite (lamps, windows). Cheap fake bloom. */
  st.glow = (color = 0xffc070, size = 1, { at = [0, 0, 0], parent = scene, opacity = 0.9 } = {}) => {
    glowTex ||= tex((g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity }));
    s.position.set(...at); s.scale.setScalar(size); parent.add(s);
    return s;
  };
  /** Soft contact shadow under an object; makes clay pieces sit on the ground. */
  st.blob = (w = 1, d = w, { at = [0, 0.012, 0], parent = scene, opacity = 0.35 } = {}) => {
    blobTex ||= tex((g, w2) => { const gr = g.createRadialGradient(w2 / 2, w2 / 2, 0, w2 / 2, w2 / 2, w2 / 2); gr.addColorStop(0, 'rgba(40,22,10,1)'); gr.addColorStop(1, 'rgba(40,22,10,0)'); g.fillStyle = gr; g.fillRect(0, 0, w2, w2); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity }));
    m.rotation.x = -Math.PI / 2; m.position.set(...at); parent.add(m);
    return m;
  };
  /**
   * A painted sign: Arabic text drawn on a canvas in an old-poster style. Await document.fonts first
   * (the router does). Returns a mesh plane w x h.
   */
  st.label = (text, { w = 2, h: hh = 0.6, font = 'Rakkas', color = '#f3e7cd', bg = '#a94f36', border = '#f3e7cd', at = [0, 0, 0], rot = [0, 0, 0], parent = scene, px = 256, lit = false } = {}) => {
    const W = Math.round(px * w / hh), H = px;
    const t = tex((g) => {
      if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); }
      if (border) { g.strokeStyle = border; g.lineWidth = H * 0.05; g.strokeRect(H * 0.08, H * 0.08, W - H * 0.16, H - H * 0.16); }
      g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
      let fs = H * 0.56; g.font = `${fs}px ${font}`;
      while (g.measureText(text).width > W * 0.84 && fs > 10) { fs -= 4; g.font = `${fs}px ${font}`; }
      g.fillText(text, W / 2, H * 0.53);
    }, W, H);
    const mat = lit ? new THREE.MeshBasicMaterial({ map: t, transparent: !bg, toneMapped: false }) : new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, transparent: !bg });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), mat);
    m.position.set(...at); m.rotation.set(...rot); parent.add(m);
    return m;
  };

  /** Find the first hit object that (or whose parent) has userData[key]. x,y are client pixels. */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  st.pick = (x, y, key = 'place', root = scene) => {
    const rect = st.canvas.getBoundingClientRect();
    ndc.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    for (const hit of ray.intersectObject(root, true)) {
      for (let o = hit.object; o; o = o.parent) if (o.userData?.[key] != null) return { object: o, value: o.userData[key], point: hit.point };
    }
    return null;
  };

  /** Fly the camera to pos while looking at target. Uses GSAP when present. Resolves when done. */
  const look = new THREE.Vector3();
  st.target = look;
  st.flyTo = (pos, target, dur = 1.2, ease = 'power2.inOut') => new Promise(res => {
    const g = window.gsap;
    if (!g || dur === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      camera.position.set(...pos); look.set(...target); camera.lookAt(look); return res();
    }
    g.killTweensOf(camera.position); g.killTweensOf(look);
    g.to(look, { x: target[0], y: target[1], z: target[2], duration: dur, ease });
    g.to(camera.position, { x: pos[0], y: pos[1], z: pos[2], duration: dur, ease, onUpdate: () => camera.lookAt(look), onComplete: res });
  });

  /**
   * Static batching: add many pieces, then flush() merges them into one mesh per material (few draw calls,
   * which is what keeps a mid-range phone at 60fps). base: optional Matrix4 for a local frame (st.frame()).
   */
  st.batch = ({ cast = true, receive = true } = {}) => {
    const groups = new Map(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    return {
      add(geo, mat, { at = [0, 0, 0], rot = [0, 0, 0], scale = 1 } = {}, base = null) {
        const g = geo.index ? geo.toNonIndexed() : geo.clone();
        for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
        m4.compose(v.set(...at), q.setFromEuler(e.set(...rot)), typeof scale === 'number' ? sc.setScalar(scale) : sc.set(...scale));
        if (base) m4.premultiply(base);
        g.applyMatrix4(m4);
        if (!groups.has(mat)) groups.set(mat, []);
        groups.get(mat).push(g);
      },
      flush(parent = scene) {
        const out = [];
        for (const [mat, list] of groups) {
          const merged = mergeGeometries(list, false);
          list.forEach(g => g.dispose());
          if (!merged) continue;
          const m = new THREE.Mesh(merged, mat); m.castShadow = cast; m.receiveShadow = receive; m.matrixAutoUpdate = false;
          parent.add(m); out.push(m);
        }
        groups.clear();
        return out;
      },
    };
  };
  /** A local frame: position plus rotation around Y, for st.batch().add(..., base). */
  st.frame = (x, y, z, rotY = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0)), new THREE.Vector3(1, 1, 1));

  st.render = () => r.render(scene, camera);
  if (/[?&]debug\b/.test(location.search)) globalThis.__stage = st;
  active = st;
  resize();
  start();
  return st;
}

// ---------- light presets: the alley at three times of day ----------
export const SKIES = {
  day: { disc: ['30%', 'rgba(255,250,225,.95)', 'rgba(255,235,190,.35)', '6%', '28%'], sky: ['#a9c9cf', '#efd9b0', '#f6e3bd'], fog: 0xf0dcb4, fogNear: 34, fogFar: 90, hemi: [0xfff1d8, 0x8b6b55, 1.25], sun: [0xffe0ae, 2.6], sunAt: [-10, 16, 8], windows: 0.0, exposure: 1.0 },
  maghrib: { disc: ['46%', 'rgba(255,226,150,1)', 'rgba(255,170,90,.45)', '7%', '34%'], sky: ['#4e3d66', '#c0727a', '#f2b36b'], fog: 0xe7a46e, fogNear: 26, fogFar: 80, hemi: [0xffc9a0, 0x4a3550, 1.0], sun: [0xff9b58, 2.6], sunAt: [-14, 6, 2], windows: 0.7, exposure: 1.05 },
  night: { disc: ['24%', 'rgba(240,236,255,.95)', 'rgba(180,180,255,.18)', '2.2%', '14%'], sky: ['#141127', '#2a2340', '#4a3a5e'], fog: 0x2a2340, fogNear: 22, fogFar: 70, hemi: [0x6f76b8, 0x221a28, 0.32], sun: [0x9fb2ff, 0.4], sunAt: [8, 14, 6], windows: 1.0, exposure: 1.0 },
};

/**
 * Light a stage with a preset. The sky is a CSS gradient behind the transparent canvas (cheap and smooth).
 * size: half-width of the area that receives sharp shadows. Returns { hemi, sun, set(name) }.
 */
export function lights(st, name = 'maghrib', { size = 14, center = [0, 0, 0] } = {}) {
  const hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  const ms = st.quality === 'high' ? 2048 : 1024;
  sun.shadow.mapSize.set(ms, ms);
  Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 80 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  if (st.quality === 'high') sun.shadow.radius = 4;
  sun.target.position.set(...center);
  st.scene.add(hemi, sun, sun.target);
  const api = {
    hemi, sun, name,
    set(n) {
      const p = SKIES[n] || SKIES.maghrib; api.name = n;
      hemi.color.set(p.hemi[0]); hemi.groundColor.set(p.hemi[1]); hemi.intensity = p.hemi[2];
      sun.color.set(p.sun[0]); sun.intensity = p.sun[1];
      sun.position.set(center[0] + p.sunAt[0], p.sunAt[1], center[2] + p.sunAt[2]);
      st.scene.fog = new THREE.Fog(p.fog, p.fogNear, p.fogFar);
      st.renderer.toneMappingExposure = p.exposure;
      const disc = p.disc ? `radial-gradient(circle at 50% ${p.disc[0]}, ${p.disc[1]} 0, ${p.disc[2]} ${p.disc[3]}, transparent ${p.disc[4]}), ` : '';
      stageEl().style.background = `${disc}linear-gradient(180deg, ${p.sky[0]} 0%, ${p.sky[1]} 55%, ${p.sky[2]} 100%)`;
      return p;
    },
  };
  api.set(name);
  return api;
}
