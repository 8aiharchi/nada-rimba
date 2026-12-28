import * as T from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

export const BLUEPRINT_BG = '#22408f', BUILDING_FILL_OPACITY = .48, MACRO_FILL_OPACITY = .3, PROFILE_LINE_PX = 2.8;
const PLANT = /tree|leaf|leaves|foliage|shrub|bush|planter|bark|trunk|palm|fern|vegetation/, GROUND = /ground|terrain|grass|turf|soil|land|road|path|pav|plaza|deck|court|park/;

export function createBlueprint({ scene, camera, renderer, site, water, getRays, getHidden, getLevel }) {
  const flat = (color, opacity = 1) => new T.MeshBasicMaterial({ color, opacity, transparent: opacity < 1, depthWrite: opacity === 1, side: T.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const M = { ground: flat('#1f3a84'), road: flat('#2d4da0'), roof: flat('#7c94c8', BUILDING_FILL_OPACITY), wall: flat('#5270b0', BUILDING_FILL_OPACITY), glass: flat('#9bb0db', BUILDING_FILL_OPACITY), macro: flat('#3a5ba8', MACRO_FILL_OPACITY), river: flat('#172c69') };
  const W = { amber: flat('#ffb74d'), cyan: flat('#66f0ff'), white: flat('#ffffff') };
  Object.values(W).forEach(m => m.depthTest = false);
  const line = (opacity, top) => new T.LineBasicMaterial({ color: '#ffffff', opacity, transparent: opacity < 1, depthWrite: opacity === 1, depthTest: !top, fog: false });
  const thin = line(1), faint = line(.28), onTop = line(1, true), fat = new LineMaterial({ color: 0xffffff, linewidth: PROFILE_LINE_PX, worldUnits: false });
  const root = new T.Group(), cache = new T.Group(); root.name = 'blueprintOverlay'; root.visible = false; root.add(cache); scene.add(root);
  for (const [div, op] of [[120, .25], [30, .5]]) { const g = new T.GridHelper(600, div, '#6f8fd8', '#6f8fd8'); Object.assign(g.material, { transparent: true, opacity: op, depthWrite: false, fog: false }); root.add(g); }
  const grids = root.children.filter(o => o !== cache), noRay = o => { o.raycast = () => {}; o.matrixAutoUpdate = false; return o; };
  let key = '', parts = [], kinds = new WeakMap(), peek = false, was = false;
  const extra = new Map(), rivers = new Map(), small = new WeakMap();

  function build() {
    scene.updateMatrixWorld(true);
    const next = site.children.map(c => c.uuid) + '|' + site.matrixWorld.elements;
    if (next === key) return;
    key = next; cache.children.forEach(o => o.geometry.dispose()); cache.clear(); parts = []; kinds = new WeakMap();
    site.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh) return;
      const m = [o.userData.mat || o.userData.src || o.material].flat()[0], n = `${m?.name} ${o.name} ${o.parent?.name}`.toLowerCase();
      const box = new T.Box3().setFromObject(o);
      const kind = PLANT.test(n) ? 'plant' : /road|path|pav|plaza|deck|court/.test(n) ? 'road' : GROUND.test(n) ? 'ground' : /glass|glaz|window/.test(n) ? 'glass' : /roof|slab|membrane|canopy/.test(n) ? 'roof' : box.max.y - box.min.y < .4 ? 'road' : 'wall';
      kinds.set(o, kind); if (kind === 'plant') return;
      const inner = noRay(new T.LineSegments(new T.EdgesGeometry(o.geometry, 12), thin)), e = new T.EdgesGeometry(o.geometry, 32), list = [inner];
      if (e.attributes.position.count) list.push(noRay(new LineSegments2(new LineSegmentsGeometry().fromEdgesGeometry(e), fat)));
      e.dispose(); list.forEach(l => { l.matrix.copy(o.matrixWorld); l.renderOrder = 2; cache.add(l); }); parts.push([o, list]);
    });
  }
  // outlines for context, river and water meshes, made on first sight
  function edge(o, mat) {
    let l = extra.get(o);
    if (!l) { l = noRay(new T.LineSegments(new T.EdgesGeometry(o.geometry, 30), mat)); l.renderOrder = mat === onTop ? 20 : 1; extra.set(o, l); root.add(l); }
    l.matrix.copy(o.matrixWorld); l.visible = true;
  }

  function apply(undo) {
    const set = (o, k, v) => { undo.push([o, k, o[k]]); o[k] = v; };
    const hidden = new Set(getHidden()), custom = scene.getObjectByName('customWaterGroup'), def = scene.getObjectByName('defaultWater');
    for (const [o, l] of extra) { l.visible = false; if (!o.parent) { root.remove(l); l.geometry.dispose(); extra.delete(o); } }
    (function walk(o, zone) {
      if (o === root || !o.visible) return;
      if (hidden.has(o)) return set(o, 'visible', false);
      if (o === site) zone = 'site'; else if (o === custom || o === def) zone = 'water';
      const m = [o.material].flat()[0];
      if (zone === 'water') {
        if (o.isMesh && m?.color) { const c = m.color, k = c.r > .25 && c.g > .1 && c.g < c.r * .7 && c.b < c.g ? 'amber' : c.b >= c.r ? 'cyan' : 'white'; set(o, 'material', W[k]); edge(o, onTop); }
      } else if (o.isReflector) {
        let r = rivers.get(o);
        if (!r) { r = noRay(new T.Mesh(o.geometry, M.river)); r.matrix.copy(o.matrixWorld); rivers.set(o, r); root.add(r); }
        r.updateMatrixWorld(true); edge(r, thin); return set(o, 'visible', false);
      } else if (o.isLine || o.isPoints || o.isSprite) return set(o, 'visible', false);
      else if (o.isMesh) {
        if (zone === 'site') {
          const k = kinds.get(o);
          if (!k || k === 'plant') return set(o, 'visible', false);
          set(o, 'material', M[k]);
        } else {
          if (!small.has(o)) { const s = new T.Box3().setFromObject(o).getSize(new T.Vector3()); small.set(o, Math.max(s.x, s.y, s.z) < 3 || PLANT.test(`${m?.name} ${o.name}`.toLowerCase())); }
          const boxes = o.isInstancedMesh && /Box|Extrude/.test(o.geometry.type);
          if (!boxes && (small.get(o) || o.isInstancedMesh || o.isSkinnedMesh || m?.isShaderMaterial || m?.blending !== T.NormalBlending || /Sphere/.test(o.geometry.type) || m?.alphaTest > 0)) return set(o, 'visible', false);
          set(o, 'material', M.macro); if (!o.isInstancedMesh) edge(o, faint);
        }
      }
      for (const c of o.children) walk(c, zone);
    })(scene);
    const off = new Set(undo.filter(u => u[1] === 'visible').map(u => u[0]));
    for (const [o, list] of parts) { let v = true; for (let p = o; p && p !== site; p = p.parent) { if (!p.visible && !off.has(p)) v = false; } list.forEach(l => l.visible = v); }
  }

  const style = 'font:11px Inter;background:#172c69;color:#fff;border:1px solid #fff;border-radius:6px;padding:5px 8px;margin:2px;cursor:pointer;width:auto';
  const button = (label, fn) => { const b = document.createElement('button'); b.textContent = label; b.style.cssText = style; b.onclick = () => fn(b); water.dock.append(b); };
  button('Blueprint', b => { peek = !peek; b.textContent = peek ? 'Full render' : 'Blueprint'; });
  const label = document.createElement('label'), slider = document.createElement('input'); label.textContent = 'Building opacity ';
  Object.assign(slider, { type: 'range', min: .15, max: 1, step: .01, value: BUILDING_FILL_OPACITY }); slider.style.width = '80px';
  slider.oninput = () => [M.roof, M.wall, M.glass].forEach(m => m.opacity = +slider.value); label.append(slider); water.dock.append(label);
  button('✕ Done', () => water.exitBuildMode());

  return {
    build,
    render() {
      const on = water.isActive();
      if (!on || peek) { if (!on) was = false; return false; }
      build();
      const undo = [], sm = renderer.shadowMap, keep = [renderer.toneMapping, sm.enabled, scene.background, scene.fog], rays = getRays();
      try {
        apply(undo);
        grids.forEach(g => g.position.y = (getLevel() || 0) - .1);
        renderer.getSize(fat.resolution);
        root.visible = true; renderer.toneMapping = T.NoToneMapping; sm.enabled = false; scene.background = new T.Color(BLUEPRINT_BG); scene.fog = null;
        if (rays) rays.style.display = 'none';
        renderer.render(scene, camera);
        if (!was) console.log(`Blueprint Mode ON · drawCalls=${renderer.info.render.calls} · plants hidden · lines cached=${parts.length} meshes`);
        was = true;
      } finally {
        for (let i = undo.length; i--;) { const [o, k, v] = undo[i]; o[k] = v; }
        root.visible = false; [renderer.toneMapping, sm.enabled, scene.background, scene.fog] = keep;
      }
      return true;
    }
  };
}
