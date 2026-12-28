import * as T from 'three';
export const MAX_BOATS = 8, LANE_OFFSETS = [0,0,1.5,-1.5,-1,1,.8,-.8], OPERATOR_SCALE = 1, IK_LOD_DISTANCE = 65;
const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z), UP = V(0,1,0);
const TONES = ['#ffffff','#e8dfc9','#8fa0b4','#a9b89c','#d8c6a8','#b9c2c6','#cbb99a','#9dab9a'];
const SHIRTS = ['#a89b7d','#68798a','#737357','#b5b5ae'], PANTS = ['#57533c','#45474a','#8a7c5e','#4c545c'], SKIN = ['#9a6a4a','#b07d58','#825439','#a5714f'];

function operator(i) {
  const bones = [], rest = [];
  const bone = (p, parent) => { const b = new T.Bone(); rest.push(p); b.position.copy(p); if (parent >= 0) { b.position.sub(rest[parent]); bones[parent].add(b); } bones.push(b); return bones.length-1; };
  const pos=[], col=[], si=[], sw=[], idx=[];
  // welded loft: chain of [point, radius, bone]; rings between joints blend both bones
  const loft = (chain, color) => {
    const c = new T.Color(color), N = 10, pts = [];
    chain.forEach(([p,r,b], k) => { if (!k) return pts.push([p,r,b,b,0]); const [q,s,a] = chain[k-1];
      for (let j=1;j<=4;j++) { const t=j/4; pts.push([q.clone().lerp(p,t), s+(r-s)*t, a, b, t]); } });
    const start = pos.length/3, m = pts.length;
    pts.forEach(([p,r,a,b,t], k) => {
      const d = pts[Math.min(k+1,m-1)][0].clone().sub(pts[Math.max(k-1,0)][0]).normalize();
      const u = V().crossVectors(d, Math.abs(d.z) < .9 ? V(0,0,1) : V(1,0,0)).normalize(), v = V().crossVectors(d,u);
      for (let n=0;n<N;n++) { const g=n/N*Math.PI*2, x=p.clone().addScaledVector(u,Math.cos(g)*r).addScaledVector(v,Math.sin(g)*r);
        pos.push(...x.toArray()); col.push(c.r,c.g,c.b); si.push(a,b,0,0); sw.push(1-t,t,0,0); }
    });
    for (let k=0;k<m-1;k++) for (let n=0;n<N;n++) { const a=start+k*N+n, b=start+k*N+(n+1)%N; idx.push(a,b,a+N, b,b+N,a+N); }
    for (const [k,f] of [[0,1],[m-1,0]]) { const o=pos.length/3, [p,,a] = [pts[k][0],0,pts[k][3]]; pos.push(...p.toArray()); col.push(c.r,c.g,c.b); si.push(a,0,0,0); sw.push(1,0,0,0);
      for (let n=0;n<N;n++) { const x=start+k*N+n, y=start+k*N+(n+1)%N; idx.push(...(f?[o,y,x]:[o,x,y])); } }
  };
  const P = { hip:V(0,.1,0), chest:V(0,.36,0), neck:V(.01,.57,0), head:V(.02,.68,0) };
  const pelvis = bone(P.hip,-1), chest = bone(P.chest,pelvis), neck = bone(P.neck,chest), head = bone(P.head,neck);
  const shirt = SHIRTS[i%4], pants = PANTS[i%4], skin = SKIN[i%4];
  loft([[P.hip,.14,pelvis],[P.chest,.15,chest],[V(0,.5,0),.16,chest],[P.neck,.06,neck]], shirt);
  loft([[P.neck,.05,neck],[P.head,.055,head]], skin);
  loft([[V(.02,.62,0),.04,head],[V(.025,.68,0),.105,head],[V(.02,.75,0),.095,head],[V(.01,.79,0),.04,head]], skin);
  const arms = [1,-1].map(s => {
    const S = V(0,.5,.19*s), E = s>0 ? V(0,.27,.34) : V(.13,.28,-.23), H = s>0 ? V(-.04,.36,.49) : V(.3,.21,-.13);
    const u = bone(S,chest), f = bone(E,u), h = bone(H,f);
    loft([[V(0,.47,.08*s),.08,chest],[S,.075,u],[E,.052,f]], shirt);
    loft([[E,.047,f],[H,.03,h],[H.clone().add(H.clone().sub(E).setLength(.08)),.028,h]], skin);
    return { u:bones[u], f:bones[f], a:E.clone().sub(S), b:H.clone().sub(E) };
  });
  for (const s of [1,-1]) {
    const H=V(0,.1,.1*s), K=V(.4,.19,.15*s), A=V(.45,-.16,.15*s);
    const t=bone(H,pelvis), n=bone(K,t), f=bone(A,n);
    loft([[H,.095,t],[K,.068,n],[A,.048,f]], pants);
    loft([[A,.052,f],[A.clone().add(V(.15,-.015,0)),.038,f]], '#3b332b');
  }
  if (i%4 !== 3) loft([[V(.02,.755,0),i%4===2?.11:.21,head],[V(.02,.765,0),.11,head],[V(.02,.85,0),.085,head]], i%4===2?'#6b6f66':'#c2a86e');
  if (i%4 < 2) loft([[V(.02,.772,0),.114,head],[V(.02,.792,0),.108,head]], '#2e2a26');
  for (const s of [1,-1]) loft([[V(.115,.69,.035*s),.012,head],[V(.135,.69,.035*s),.008,head]], '#14100d');
  let g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos,3)); g.setAttribute('color', new T.Float32BufferAttribute(col,3));
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(si,4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(sw,4));
  g.setIndex(idx); g.computeVertexNormals();
  const mesh = new T.SkinnedMesh(g, new T.MeshPhysicalMaterial({ vertexColors:true, roughness:.85, sheen:.35, side:T.DoubleSide }));
  mesh.add(bones[0]); mesh.bind(new T.Skeleton(bones)); mesh.frustumCulled = false; mesh.castShadow = true;
  return { mesh, chest:bones[chest], neck:bones[neck], arm:arms[0] };
}

export function createRiverFleet({ scene, camera, controls, getRiverPath, getWaterHeight, getWakeShaderUniforms, getRainLevel, getTimeOfDayHours, getUiContainer, hull, wake, water, getGulls, isEditing }) {
  hull.frustumCulled = wake.frustumCulled = false;
  const group = new T.Group(); group.name = 'fleetGroup'; group.matrixAutoUpdate = false; scene.add(group);
  let count = 6, speed = 1, show = true, birds = true, follow = false, last = 0, frame = 0;
  const M = new T.Matrix4(), W = new T.Matrix4(), one = V(1,1,1), q = new T.Quaternion(), dark = new T.MeshStandardMaterial({ color:'#1c1e20', roughness:.7 });
  const boats = Array.from({length:MAX_BOATS}, (_, i) => {
    const g = new T.Group(), op = operator(i), tiller = new T.Group(), anchor = new T.Object3D();
    g.matrixAutoUpdate = false; op.mesh.position.set(-1.45,.535,-.38); op.mesh.rotation.y = -.87; op.mesh.scale.setScalar(OPERATOR_SCALE);
    tiller.position.set(-2.65,.86,0);
    const bar = new T.Mesh(new T.TubeGeometry(new T.LineCurve3(V(), V(.8,.04,-.1)), 1, .028, 8), dark); anchor.position.set(.8,.04,-.1); tiller.add(bar, anchor);
    const hose = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([V(-1.9,.68,.45),V(-2.15,.45,.4),V(-2.45,.45,.15),V(-2.65,.65,.05)]), 16, .022, 6), dark);
    const light = new T.Mesh(new T.SphereGeometry(.05,8,6), new T.MeshBasicMaterial({ color:'#e8d9a8' })); light.position.set(2.45,1.05,0);
    g.add(op.mesh, tiller, hose, light); group.add(g);
    for (let r=-1.6; r<1; r+=.65) for (const z of [-.82,.82]) { const rib = new T.Mesh(new T.BoxGeometry(.06,.3,.05), new T.MeshStandardMaterial({ color:'#6f5a40' })); rib.position.set(r,.47,z); g.add(rib); }
    const dir = i%2 ? -1 : 1;
    return { g, op, tiller, anchor, light, dir, s:(Math.floor(i/2)*.25 + (i%2)*.125)%1, scale:[1,.95,.9,.97,.88,.93,.96,.91][i], steer:0, pos:V() };
  });
  // two-bone IK in the chest's space, so the hand stays on the grip while the torso moves
  function reach(b) {
    const { u, f, a, b:fb } = b.op.arm, t = b.op.chest.worldToLocal(b.anchor.getWorldPosition(V())).sub(u.position);
    const l1 = a.length(), l2 = fb.length(), d = T.MathUtils.clamp(t.length(), Math.abs(l1-l2)+.001, l1+l2-.001), n = t.normalize();
    const x = (l1*l1 - l2*l2 + d*d)/(2*d), pole = V(-.2,-1,.6); pole.addScaledVector(n, -pole.dot(n)).normalize();
    const elbow = n.clone().multiplyScalar(x).addScaledVector(pole, Math.sqrt(Math.max(l1*l1-x*x,0)));
    u.quaternion.setFromUnitVectors(a.clone().normalize(), elbow.clone().normalize());
    f.quaternion.setFromUnitVectors(fb.clone().normalize(), n.multiplyScalar(d).sub(elbow).applyQuaternion(q.copy(u.quaternion).invert()).normalize());
  }
  function update(elapsed) {
    const dt = Math.min(Math.max(elapsed-last,0),.05); last = elapsed; frame++;
    const paths = getRiverPath(), rain = getRainLevel(), hour = getTimeOfDayHours(), night = hour<6.5 || hour>18.5, edit = isEditing();
    group.matrix.copy(hull.parent.matrixWorld); group.matrixWorldNeedsUpdate = true; group.visible = show;
    const drive = speed*(rain>.35?.85:1)*(night?.8:1);
    boats.forEach((b, i) => {
      const on = i<count; b.g.visible = on; if (!on) return;
      const path = paths[i%2], len = path.getLength(); b.s = (b.s + b.dir*3.2*drive*dt/len + 1)%1;
      const p = path.getPointAt(b.s), tan = path.getTangentAt(b.s).multiplyScalar(b.dir), next = path.getTangentAt((b.s + b.dir*8/len + 1)%1).multiplyScalar(b.dir);
      const turn = Math.atan2(tan.z*next.x - tan.x*next.z, tan.dot(next));
      b.steer += (turn - b.steer)*Math.min(dt*3,1);
      p.x -= tan.z*LANE_OFFSETS[i]; p.z += tan.x*LANE_OFFSETS[i];
      const h = k => getWaterHeight(p.x+tan.x*k, p.z+tan.z*k, elapsed), pitch = (h(2)-h(-2))*.09;
      p.y = getWaterHeight.level + h(0)*.25 - .14;
      q.setFromEuler(new T.Euler(Math.sin(elapsed*1.3+i)*.02, Math.atan2(-tan.z, tan.x), pitch, 'YZX'));
      M.compose(p, q, one.setScalar(b.scale)); b.pos.copy(p).applyMatrix4(group.matrix);
      hull.setMatrixAt(i, M); hull.setColorAt(i, new T.Color(TONES[i]));
      wake.setMatrixAt(i, W.makeTranslation(-2.5,.2,0).scale(V(16,1,9)).premultiply(M));
      if (i===0) getWakeShaderUniforms().boatInv.value.multiplyMatrices(group.matrix, M).invert();
      b.g.matrix.copy(M); b.g.updateMatrixWorld(true);
      b.light.visible = night; b.op.mesh.visible = !edit;
      // tiller swings opposite to the turn
      b.tiller.rotation.y = -T.MathUtils.clamp(b.steer*1.5,-.35,.35);
      if (edit || (b.pos.distanceTo(camera.position)>IK_LOD_DISTANCE && frame%3)) return;
      b.op.chest.rotation.set(Math.sin(elapsed*1.3+i)*-.03, 0, -pitch*.8 + (rain>.35?-.16:0) + Math.sin(elapsed*1.7+i)*.012);
      b.op.neck.rotation.set(0, -.7 + Math.sin(elapsed*.23+i*2)*.35, rain>.35?-.15:0);
      b.tiller.updateMatrixWorld(true); b.op.mesh.updateMatrixWorld(true); reach(b);
    });
    hull.count = wake.count = show ? count : 0;
    hull.instanceMatrix.needsUpdate = wake.instanceMatrix.needsUpdate = true; if (hull.instanceColor) hull.instanceColor.needsUpdate = true;
    getGulls()?.forEach((x, i) => { if (x.boat>=0) x.boat = i%count; if (!birds || !show || edit) x.g.visible = false; });
    if (follow) { const b = boats[0], goal = V(2.5,2.6,4.5).applyMatrix4(b.g.matrixWorld); camera.position.lerp(goal,.06); controls.target.lerp(V(-1.6,1,0).applyMatrix4(b.g.matrixWorld),.1); controls.update(); }
  }
  const stop = () => follow = false; controls.addEventListener('start', stop);
  const mirror = water.onBeforeRender;
  water.onBeforeRender = (...a) => { const v = boats.map(b => b.op.mesh.visible); boats.forEach(b => b.op.mesh.visible = false); mirror.apply(water,a); boats.forEach((b,i) => b.op.mesh.visible = v[i]); };
  const ui = document.createElement('details'); ui.innerHTML = '<summary>Boats and river</summary>'; ui.style.fontVariantNumeric = 'tabular-nums';
  const input = (text, attrs, fn) => { const l = document.createElement('label'), i = document.createElement('input'), o = document.createElement('span'); l.style.display = 'block'; Object.assign(i, attrs); const say = () => o.textContent = i.type==='range' ? ' '+i.value : ''; i.oninput = () => { say(); fn(i); }; say(); l.append(text+' ', i, o); ui.append(l); };
  const setCount = n => { count = T.MathUtils.clamp(n|0,1,MAX_BOATS); };
  const toggleBirds = on => { birds = on; if (on) getGulls()?.forEach(x => x.g.visible = true); };
  input('Show boats', { type:'checkbox', checked:true }, i => show = i.checked);
  input('Boat count', { type:'range', min:1, max:MAX_BOATS, value:6 }, i => setCount(+i.value));
  input('Boat speed %', { type:'range', min:0, max:200, value:100 }, i => speed = i.value/100);
  input('Show seagulls', { type:'checkbox', checked:true }, i => toggleBirds(i.checked));
  const f = document.createElement('button'); f.type = 'button'; f.textContent = 'Follow boat'; f.onclick = () => follow = true; ui.append(f); getUiContainer().append(ui);
  return { update, setCount, setBlueprintMode: on => group.visible = !on && show, getBoatTargets: () => boats.slice(0,count).map(b => b.pos.clone()),
    dispose() { controls.removeEventListener('start', stop); water.onBeforeRender = mirror; scene.remove(group); group.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); ui.remove(); } };
}
