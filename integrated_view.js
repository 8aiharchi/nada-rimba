import * as T from 'three';
export const DEFAULT_PROJECTION_DEPTH = 80, SEGMENT_SNAP_TOLERANCE = .04, SECTION_HATCH_COLOR = '#22262a';
const CODE = { F: 'F', C: 'C', Q: 'Q', D: 'D', T: 'T', P: 'P', V: 'V' };

export function createIntegrated({ sc, S, view }) {
  const edges = new WeakMap(), ground = () => window.__gy || 0;
  const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  const meshes = root => { const a = []; root?.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.material?.isShaderMaterial && shown(o)) a.push(o); }); return a; };

  // live model: every placed component, read from the scene each time
  function model() {
    sc.updateMatrixWorld(true);
    const site = window.__site, box = new T.Box3().setFromObject(site), n = {};
    const items = (sc.getObjectByName('customWaterGroup')?.children || []).filter(g => g.userData.item).map(g => {
      const t = g.userData.item.t; n[t] = (n[t] || 0) + 1;
      return { g, t, id: CODE[t] + n[t], d: g.userData.item.d, list: meshes(g), box: new T.Box3().setFromObject(g) };
    });
    const def = sc.getObjectByName('defaultWater');
    if (def?.visible) { const list = meshes(def); if (list.length) items.push({ g: def, t: 'def', id: 'Default system', list, box: new T.Box3().setFromObject(def) }); }
    const all = box.clone(); items.forEach(i => all.union(i.box));
    const near = all.clone().expandByScalar(8), water = new Set(items.flatMap(i => i.list));
    const ctx = meshes(sc).filter(o => { let p = o; for (; p; p = p.parent) if (p === site || p === window.__windGroup || /WaterGroup|defaultWater|blueprint/.test(p.name)) return false;
      if (water.has(o) || o.isSkinnedMesh || o.isReflector || /Sphere/.test(o.geometry.type)) return false; const b = new T.Box3().setFromObject(o); return b.intersectsBox(near) && b.getSize(new T.Vector3()).y < 30; });
    return { items, all, build: meshes(site), ctx, centre: box.getCenter(new T.Vector3()) };
  }
  // one cut plane shared by 3D and 2D; positive distance is kept and viewed
  function plane(m) {
    if (S.plan) return new T.Plane(new T.Vector3(0, -1, 0), ground() + 1.2 + S.off);
    const a = (S.turn ?? 0) * Math.PI / 180, n = new T.Vector3(Math.sin(a), 0, -Math.cos(a)).multiplyScalar(S.flip);
    return new T.Plane(n, -(n.dot(m.centre) + S.off));
  }
  function slice(o, pl, out = []) {
    const P = o.geometry.attributes.position, I = o.geometry.index, len = I ? I.count : P.count, p = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
    const snap = v => v.set(...v.toArray().map(x => Math.round(x / SEGMENT_SNAP_TOLERANCE) * SEGMENT_SNAP_TOLERANCE));
    for (let i = 0; i < len; i += 3) {
      const d = p.map((v, k) => pl.distanceToPoint(v.fromBufferAttribute(P, I ? I.getX(i + k) : i + k).applyMatrix4(o.matrixWorld))), hit = [];
      for (let k = 0; k < 3; k++) { const j = (k + 1) % 3; if (d[k] < 0 !== d[j] < 0) hit.push(snap(p[k].clone().lerp(p[j], d[k] / (d[k] - d[j])))); }
      if (hit.length === 2 && !hit[0].equals(hit[1])) out.push(hit);
    }
    return out;
  }
  function behind(o, pl, out = []) {
    let e = edges.get(o.geometry); if (!e) edges.set(o.geometry, e = new T.EdgesGeometry(o.geometry, 30));
    const P = e.attributes.position;
    for (let i = 0; i < P.count; i += 2) {
      const a = new T.Vector3().fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld), b = new T.Vector3().fromBufferAttribute(P, i + 1).applyMatrix4(o.matrixWorld);
      const da = pl.distanceToPoint(a), db = pl.distanceToPoint(b);
      if (da >= 0 && db >= 0 && da <= S.depth && db <= S.depth) out.push([a, b]);
    }
    return out;
  }
  function classify(m, pl) {
    const out = { sliced: [], projected: [], hidden: [] };
    for (const it of m.items) {
      const b = it.box, ds = [0, 1, 2, 3, 4, 5, 6, 7].map(i => pl.distanceToPoint(new T.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z)));
      const lo = Math.min(...ds), hi = Math.max(...ds);
      if (hi < 0 || lo > S.depth) continue;
      out[b.max.y < ground() + .05 ? 'hidden' : lo < 0 ? 'sliced' : 'projected'].push(it);
    }
    return out;
  }
  function log(mode, m, c, segs) {
    const k = t => m.items.filter(i => t.includes(i.t)).length;
    console.log(`Integrated [${mode}]: total=${m.items.length} (funnels=${k('F')}, paths=${k('CQD')}, tanks=${k('T')}, pumps=${k('P')}, valves=${k('V')}) | sliced=${c.sliced.length}, projected=${c.projected.length}, hidden=${c.hidden.length} | archSegs=${segs} | cutOffset=${S.off}m`);
  }

  function svg() {
    const m = model(), pl = plane(m), c = classify(m, pl), right = pl.normal.clone().cross(new T.Vector3(0, 1, 0));
    const q = p => S.plan ? [p.x, p.z] : [p.dot(right), -p.y];
    const bounds = new T.Box2();
    for (let i = 0; i < 8; i++) bounds.expandByPoint(new T.Vector2(...q(new T.Vector3(i & 1 ? m.all.max.x : m.all.min.x, i & 2 ? m.all.max.y : m.all.min.y, i & 4 ? m.all.max.z : m.all.min.z))));
    const size = bounds.getSize(new T.Vector2()), f = Math.max(size.x, size.y) / 70, pad = f * 8;
    const d = segs => segs.map(([a, b]) => 'M' + q(a).map(n => n.toFixed(2)) + 'L' + q(b).map(n => n.toFixed(2))).join('');
    const path = (segs, col, w, extra = '') => `<path d="${d(segs)}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" vector-effect="non-scaling-stroke" ${extra}/>`;
    const cut = [...m.build, ...m.ctx].flatMap(o => slice(o, pl));
    const elevation = S.behind ? m.build.flatMap(o => behind(o, pl)) : [];
    const vis = [...c.sliced, ...c.projected, ...(S.hidden ? c.hidden : [])];
    let wc = '', wp = '', wh = '', flow = '', call = '';
    for (const it of c.sliced) wc += path(it.list.flatMap(o => slice(o, pl)), '#0a63c9', 2.4);
    if (S.behind) for (const it of [...c.sliced, ...c.projected]) wp += path(it.list.flatMap(o => behind(o, pl)), '#3d7fb8', .9);
    if (S.hidden) for (const it of c.hidden) wh += path(it.list.flatMap(o => behind(o, pl).concat(slice(o, pl))), '#3d7fb8', 1, 'stroke-dasharray="4 3"');
    for (const it of vis) for (const o of it.list) {
      const curve = o.geometry.parameters?.path; if (!curve?.getPoints) continue;
      const pts = curve.getPoints(40).map(p => q(p.applyMatrix4(o.matrixWorld)));
      flow += `<polyline class="fl" points="${pts.join(' ')}" fill="none" stroke="#12a4ff" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
    }
    const top = bounds.min.y - f * 2;
    vis.map(it => ({ it, p: q(it.box.getCenter(new T.Vector3()).setY(it.box.max.y)) })).sort((a, b) => a.p[0] - b.p[0]).forEach(({ it, p }, i) => {
      const y = top - (i % 4) * f * 1.4;
      call += `<path d="M${p}L${p[0]},${y}" stroke="#667" stroke-width=".7" vector-effect="non-scaling-stroke"/><text x="${p[0]}" y="${y}" text-anchor="middle">${it.id}${it.d ? ` · ${it.d}m` : ''} · EL ${(it.box.max.y - ground()).toFixed(2)}</text>`;
    });
    const x0 = bounds.min.x, y1 = bounds.max.y + f * 3, bar = size.x > 60 ? 20 : 10;
    let dims = `<path d="M${x0} ${y1}h${bar}" stroke="#000" stroke-width="3" vector-effect="non-scaling-stroke"/><text x="${x0}" y="${y1 + f * 1.3}">${bar} m · ${S.plan ? 'plan' : 'section'} at offset ${S.off} m</text>`;
    if (!S.plan) for (const [name, y] of [['Ground', ground()], ['Roof apex', m.all.max.y]]) dims += `<path d="M${x0 - f * 3} ${-y}h${f * 4}" stroke="#444" vector-effect="non-scaling-stroke"/><text x="${x0 - f * 3}" y="${-y - f * .3}">${name} EL ${(y - ground()).toFixed(2)}</text>`;
    const note = m.items.length ? '' : `<text x="${x0}" y="${top}">No water components placed yet</text>`;
    log('2D ' + (S.plan ? 'plan' : 'section'), m, c, cut.length);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="${x0 - pad} ${bounds.min.y - pad} ${size.x + pad * 2} ${size.y + pad * 2}" font-family="Inter,sans-serif" font-size="${f}" fill="#111"><defs></defs><g id="arch-elevation">${path(elevation, '#9aa3aa', .6)}</g><g id="arch-cut">${path(cut, SECTION_HATCH_COLOR, 2)}</g><g id="water-hidden">${wh}</g><g id="water-projected">${wp}</g><g id="water-cut">${wc}</g><g id="flow-animation">${flow}</g><g id="dimensions">${dims}${note}</g><g id="callouts">${call}<text data-typical="1" x="${x0}" y="${y1 + f * 2.8}" fill="#0a63c9" style="cursor:pointer">View Typical Detail →</text></g></svg>`;
  }

  // 3D: clones share real geometry and follow the originals, so animation carries over
  function show3D({ gl, dc, dk }) {
    const scene = new T.Scene(), sun = new T.DirectionalLight('#fff', 2); sun.position.set(30, 60, 20);
    scene.background = new T.Color(S.dark ? '#0b1118' : '#eef3f4'); scene.add(new T.HemisphereLight('#fff', '#667', 1.6), sun);
    const holder = new T.Group(); scene.add(holder);
    let sig = '', links = [], checked = 0, first = true;
    const signature = () => (sc.getObjectByName('customWaterGroup')?.children.map(o => o.uuid) || []).join() + sc.getObjectByName('defaultWater')?.visible;
    function fill() {
      holder.traverse(o => { if (o !== holder) { o.material?.dispose(); if (o.isLineSegments) o.geometry.dispose(); } }); holder.clear(); links = []; sig = signature();
      const m = model(), pl = plane(m), clip = S.uncut ? [] : [pl], cutting = !S.uncut;
      const add = (o, mat) => { const x = new T.Mesh(o.geometry, mat); x.matrixAutoUpdate = false; x.matrix.copy(o.matrixWorld); holder.add(x); links.push([x, o]); };
      const ghost = (col, op) => new T.MeshStandardMaterial({ color: col, side: T.DoubleSide, transparent: true, opacity: op, depthWrite: false, clippingPlanes: clip });
      const bm = ghost('#c4c6c8', S.alpha), cm = ghost('#8d9488', .25);
      m.build.forEach(o => add(o, bm)); m.ctx.forEach(o => add(o, cm));
      m.items.forEach(it => it.list.forEach(o => { const mat = [o.material].flat()[0].clone(); mat.clippingPlanes = clip; mat.side = T.DoubleSide; add(o, mat); }));
      let segs = 0;
      if (cutting) for (const [list, col] of [[m.build, SECTION_HATCH_COLOR], [m.items.flatMap(i => i.list), '#0a63c9']]) {
        const s = list.flatMap(o => slice(o, pl)); segs += s.length;
        holder.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(s.flat()), new T.LineBasicMaterial({ color: col, depthTest: false })));
      }
      if (first) {
        first = false; const r = m.all.getSize(new T.Vector3()).length();
        dc.fov = S.uncut ? 32 : 8; dc.near = 1; dc.far = 6000; dc.updateProjectionMatrix(); dk.target.copy(m.centre);
        const dir = S.uncut ? new T.Vector3(1, .7, 1).normalize() : S.plan ? new T.Vector3(0, 1, .001) : pl.normal.clone().negate();
        dc.position.copy(m.centre).addScaledVector(dir, r * (S.uncut ? 1.8 : 7.5));
      }
      log('3D ' + (S.uncut ? 'uncut' : S.plan ? 'plan' : 'section'), m, classify(m, pl), segs);
    }
    const key = [S.uncut, S.plan, S.turn, S.flip].join();
    gl.localClippingEnabled = true; fill();
    if (S.cam?.[0] === key) { dc.position.copy(S.cam[1]); dk.target.copy(S.cam[2]); }
    gl.setAnimationLoop(now => {
      if (now - checked > 500) { checked = now; if (signature() !== sig) fill(); }
      if (S.play) for (const [x, o] of links) { x.matrix.copy(o.matrixWorld); x.matrixWorldNeedsUpdate = true; x.visible = shown(o); }
      S.cam = [key, dc.position.clone(), dk.target.clone()];
      gl.setSize(view.clientWidth, view.clientHeight); dc.aspect = view.clientWidth / view.clientHeight; dc.updateProjectionMatrix(); dk.update(); gl.render(scene, dc);
    });
  }
  // one chip per placed component, moving the cut through its real centre
  function focus(bar, apply) {
    bar.textContent = ''; const m = model(), a = (S.turn ?? 0) * Math.PI / 180, n = new T.Vector3(Math.sin(a), 0, -Math.cos(a)).multiplyScalar(S.flip);
    const chip = (t, fn) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { fn(); apply(); }; bar.append(b); };
    chip('Full Site', () => { S.uncut = true; S.off = 0; });
    for (const it of m.items) chip('Cut: ' + it.id, () => { const c = it.box.getCenter(new T.Vector3()); S.uncut = false; S.off = +(S.plan ? c.y - ground() - 1.2 : n.dot(c.sub(m.centre))).toFixed(2); });
  }
  return { svg, show3D, focus };
}
