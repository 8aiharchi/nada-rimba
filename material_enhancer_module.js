import * as T from 'three';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const TEX_SCALE_METERS = 3;   // one texture tile
const AO_RAY_BUDGET_MS = 150;
const GLASS_OPACITY = .2, GLASS_TINT = '#dfe6ea', GLASS_ENV_INTENSITY = 1.25;
const FRAME = /mullion|transom|sash|spider|gasket/, FRAME_NEAR_GLASS = /frame|(^|[^a-z])fins?([^a-z]|$)|channel|seal|bead/, GLAZED = /glass|glaz|window|skylight|curtain|door/;
const SOLID = /wall|door|trim|sill|lintel|brick|concrete|timber|wood|metal|steel|alumin|acrylic|polycarb|etfe|translu|frosted|water|roof|slab|floor/;
// true when every edge is shared by two triangles (a solid pane, not a single sheet)
function isClosed(g) {
  const P = g.attributes.position, I = g.index, n = I ? I.count : P.count, edges = new Map();
  if (n > 30000) return false;
  const key = i => { const k = I ? I.getX(i) : i; return `${P.getX(k).toFixed(3)},${P.getY(k).toFixed(3)},${P.getZ(k).toFixed(3)}`; };
  for (let i = 0; i < n; i += 3) for (let j = 0; j < 3; j++) { const e = [key(i + j), key(i + (j + 1) % 3)].sort().join('|'); edges.set(e, (edges.get(e) || 0) + 1); }
  return n > 0 && [...edges.values()].every(c => c > 1);
}
// name pattern, roughness, metalness, envMapIntensity, tint, texture style, wet response
const TYPES = {
  glazing: [/(?!)/, .05, 0, GLASS_ENV_INTENSITY, GLASS_TINT, '', 0],
  frame: [/(?!)/, .38, .82, 1, '#a9adb0', 'brushed', .5],
  acrylic_translucent: [/acrylic|etfe|polycarb|translu|diffuser|frosted/, .5, 0, .6, '#dfe5e6', '', .3],
  court_floor: [/court|futsal/, .8, 0, .35, '#66767a', 'grain', .5],
  turf_ground: [/turf|grass|lawn|terrain|ground/, 1, 0, .1, '#4a4d30', '', 0],
  terracotta_screen: [/terracotta|brick|breeze|perforat|mashrabiya|expanded|grill|screen/, .85, 0, .3, '#a58475', 'grain', .6],
  timber: [/timber|wood|teak|deck|batten|pergola|rafter|louv|trellis/, .7, 0, .35, '#8d7c68', 'wood', .8],
  metal: [/metal|steel|alumin|zinc|fascia|mullion|flashing|rail|truss|seam/, .4, .8, .95, '#9ca1a4', 'brushed', .5],
  roof_membrane: [/roof|membrane|canopy|shingle/, .65, 0, .5, '#b4b7b6', 'seam', 1],
  stone_paving: [/road|asphalt|path|walk|granite|tile|paving|plaza|kerb|parking|apron|stone/, .85, 0, .35, '#8b8b87', 'joint', 1],
  plaster: [/plaster|stucco|render|clad|facade|soffit|ceiling|white/, .9, 0, .42, '#dcdbd6', 'grain', .5],
  concrete: [/concrete|wall|plinth|column|core|slab|stair/, .82, 0, .42, '#b1b0ab', 'concrete', .8],
};
const SKIP = /cats|futsal|defaultWater|customWater/i;
const PRESETS = {
  'Neutral Matte': { detail: 1, weather: .5, reflect: 1, ao: .75, exposure: 1, saturation: .86, contrast: 1.03, maq: 0, wet: 0 },
  'Diffused Daylight': { detail: .8, weather: .3, reflect: 1.1, ao: .6, exposure: 1.1, saturation: .9, contrast: 1, maq: 0, wet: 0 },
  Maquette: { detail: .25, weather: 0, reflect: .4, ao: 1.1, exposure: 1.05, saturation: .5, contrast: 1.04, maq: 1, wet: 0 },
  'Rain-Wet': { detail: 1, weather: .9, reflect: 1.2, ao: .8, exposure: .95, saturation: .84, contrast: 1.05, maq: 0, wet: 1 },
};

function texture(style) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512);
  const dot = (x, y, w, h, v, a) => { g.fillStyle = `rgba(${v},${v},${v},${a})`; g.fillRect(x, y, w, h); };
  const R = Math.random;
  for (let i = 0; i < 9000; i++) dot(R() * 512, R() * 512, 1 + R() * 2, 1 + R() * 2, R() > .5 ? 255 : 0, .12);
  if (style === 'wood') { for (let i = 0; i < 700; i++) dot(R() * 512, R() * 512, 40 + R() * 160, 1, 0, .18); for (let y = 0; y < 512; y += 64) dot(0, y, 512, 2, 0, .5); }
  if (style === 'brushed') for (let i = 0; i < 1500; i++) dot(R() * 512, R() * 512, 30 + R() * 90, 1, 255, .09);
  if (style === 'seam') for (let x = 0; x < 512; x += 85.33) dot(x, 0, 3, 512, 0, .35);
  if (style === 'joint') for (let v = 0; v < 512; v += 128) { dot(v, 0, 2, 512, 0, .3); dot(0, v, 512, 2, 0, .3); }
  if (style === 'concrete') { dot(0, 0, 512, 2, 0, .25); dot(0, 0, 2, 512, 0, .2); for (const x of [128, 384]) for (const y of [128, 384]) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fillStyle = '#0006'; g.fill(); } }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t;
}

const NOISE = `float mh(vec3 p){return fract(sin(dot(p,vec3(17.1,31.7,47.3)))*43758.5453);}
float mnz(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(mh(i),mh(i+vec3(1,0,0)),f.x),mix(mh(i+vec3(0,1,0)),mh(i+vec3(1,1,0)),f.x),f.y),mix(mix(mh(i+vec3(0,0,1)),mh(i+vec3(1,0,1)),f.x),mix(mh(i+vec3(0,1,1)),mh(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
// world-space cut-outs, so no UVs are needed: 1 round holes, 2 slots, 3 square grid
const CUT = `vec2 cq=abs(dFdx(mw.y))+abs(dFdy(mw.y))<1e-5?mw.xz:vec2(mw.x+mw.z,mw.y);
#if PAT==1
vec2 cc=cq/.18;cc.x+=.5*mod(floor(cc.y),2.);if(length(fract(cc)-.5)<.32)discard;
#elif PAT==2
if(fract(cq.y/.2)<.4)discard;
#elif PAT==3
if(all(lessThan(abs(fract(cq/.3)-.5),vec2(.33))))discard;
#endif`;

export function createMaterialEnhancer({ scene, camera, renderer, composer, bloomPass, siteGroup, getRainLevel, getTimeOfDayHours, getSunLight, getSkyObject, getUiContainer, onSwap }) {
  const U = { uN: { value: .5 }, uWet: { value: 0 }, uAO: { value: .75 }, uDet: { value: 1 }, uMaq: { value: 0 }, uGy: { value: 0 } };
  const P = { ...PRESETS['Neutral Matte'], glass: GLASS_OPACITY, refract: false, highlights: 0, shadows: 0, temp: 0, tint: 0, tone: 'AgX', auto: true };
  const textures = {}, cache = new Map(), pmrem = new T.PMREMGenerator(renderer);
  let env = null, envHour = null, envDue = 0, last = performance.now();

  function classify(o, m) {
    let names = m.name || ''; for (let p = o; p && p !== siteGroup; p = p.parent) names += ' ' + p.name;
    names = names.toLowerCase();
    const mat = (m.name || '').toLowerCase(), own = mat + ' ' + o.name.toLowerCase();
    const isFrame = t => FRAME.test(t) || FRAME_NEAR_GLASS.test(t) && GLAZED.test(names);
    if (isFrame(mat) || !/glass|glaz/.test(mat) && isFrame(o.name.toLowerCase())) return ['frame', names];
    if (/glass|glaz/.test(own) || !SOLID.test(own) && (/pane|window|skylight|curtain/.test(own) || m.transparent && m.opacity < .9)) return ['glazing', names];
    for (const [k, v] of Object.entries(TYPES)) if (v[0].test(names)) return [k, names];
    const c = m.color || new T.Color(1, 1, 1), hsl = c.getHSL({});
    const b = new T.Box3().setFromObject(o), s = b.getSize(new T.Vector3());
    const k = m.metalness > .5 ? 'metal' : hsl.s > .45 ? 'accent_painted' : s.y < 1 && b.max.y < U.uGy.value + 1 ? 'stone_paving' : hsl.l > .65 ? 'plaster' : 'concrete';
    return [k, names];
  }

  function inject(mat, pat) {
    mat.defines = { ...mat.defines, PAT: pat };
    mat.onBeforeCompile = h => {
      Object.assign(h.uniforms, U, { uTex: { value: mat.userData.tex }, uW: { value: mat.userData.wet } });
      h.vertexShader = 'attribute float aCreviceAO;varying float mo;varying vec3 mw,mn;\n' + h.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nmw=(modelMatrix*vec4(transformed,1.)).xyz;mn=normalize(mat3(modelMatrix)*objectNormal);mo=aCreviceAO;');
      h.fragmentShader = `uniform sampler2D uTex;uniform float uN,uWet,uAO,uDet,uMaq,uGy,uW;varying float mo;varying vec3 mw,mn;\n${NOISE}\n` + h.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
${CUT}
vec3 an=abs(normalize(mn));an/=an.x+an.y+an.z;vec3 tp=mw/${TEX_SCALE_METERS.toFixed(2)};
float td=texture2D(uTex,tp.zy).r*an.x+texture2D(uTex,tp.xz).r*an.y+texture2D(uTex,tp.xy).r*an.z-.5;
float micro=mnz(mw*6.)-.5,macro=mnz(mw*.3)-.5,side=1.-smoothstep(.2,.5,abs(mn.y));
float wet=uWet*uW*smoothstep(-.1,.35,mn.y);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.64,.59),uMaq);
diffuseColor.rgb*=1.+uDet*(td*.6+micro*.05)+macro*.16*uN;
diffuseColor.rgb*=1.-uN*side*(.18*(1.-smoothstep(0.,.6,mw.y-uGy))+.1*smoothstep(.55,.9,mnz(vec3(mw.x*2.5,mw.y*.15,mw.z*2.5))));
diffuseColor.rgb*=1.-.26*wet;`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(clamp(roughnessFactor+macro*.16*uN+micro*.08*uDet,.05,1.),.22,wet);')
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nfloat oc=clamp(1.-mo*uAO,0.,1.);reflectedLight.indirectDiffuse*=oc;reflectedLight.directDiffuse*=mix(1.,oc,.35);');
    };
    mat.customProgramCacheKey = () => 'lookdev' + pat;
  }

  function depthFor(pat) {
    const m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide });
    m.defines = { PAT: pat };
    m.onBeforeCompile = h => {
      h.vertexShader = 'varying vec3 mw;\n' + h.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nmw=(modelMatrix*vec4(transformed,1.)).xyz;');
      h.fragmentShader = 'varying vec3 mw;\n' + h.fragmentShader.replace('void main() {', 'void main() {\n' + CUT);
    };
    m.customProgramCacheKey = () => 'lookdevDepth' + pat; return m;
  }

  function make(type, src, names) {
    const [, rough, metal, envI, tint, style, wet] = TYPES[type] || [0, .75, 0, .35, '#ffffff', 'grain', .6];
    if (type === 'glazing') {
      const g = new T.MeshPhysicalMaterial({ color: tint, roughness: rough, metalness: 0, ior: 1.5, reflectivity: .9, clearcoat: 1, clearcoatRoughness: .04, transparent: true, opacity: P.glass, depthWrite: false });
      const base = new T.Color(tint), h = src.color?.getHSL({});
      if (h && h.s > .25 && h.l > .35) base.lerp(src.color, .35);
      g.userData = { glass: true, envI, base }; return g;
    }
    const phys = ['metal', 'frame', 'acrylic_translucent', 'roof_membrane', 'stone_paving', 'timber', 'concrete'].includes(type);
    const m = new (phys ? T.MeshPhysicalMaterial : T.MeshStandardMaterial)({ roughness: rough, metalness: metal, side: src.side });
    for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'aoMap', 'emissiveMap']) if (src[k]) m[k] = src[k];
    if (src.emissive) m.emissive.copy(src.emissive);
    m.vertexColors = src.vertexColors;
    const c = src.color ? src.color.clone() : new T.Color(tint), h = c.getHSL({});
    c.setHSL(h.h, h.s * .7, h.l);
    if (!src.map && !src.vertexColors && type !== 'accent_painted') c.lerp(new T.Color(tint), .5);
    m.color.copy(c);
    if (type === 'frame') { m.color.lerp(new T.Color(tint), .7); m.vertexColors = false; }
    if (phys) { m.clearcoat = .001; m.clearcoatRoughness = .25; }
    if (type === 'acrylic_translucent') Object.assign(m, { transparent: true, opacity: .6, clearcoat: .4, depthWrite: false });
    else if (src.transparent && type !== 'frame') Object.assign(m, { transparent: true, opacity: src.opacity, depthWrite: src.depthWrite });
    if (m.alphaMap || src.alphaTest) Object.assign(m, { alphaTest: .45, transparent: false, depthWrite: true, side: T.DoubleSide });
    m.userData = { tex: textures[style || 'grain'] ||= texture(style || 'grain'), wet, envI, baseRough: rough };
    const pat = m.alphaMap || src.alphaTest || (src.map && src.transparent) ? 0 : /louv|trellis/.test(names) ? 2 : /breeze|grill|grate/.test(names) ? 3 : /perforat|mesh_screen|screen|canopy_perf/.test(names) ? 1 : 0;
    if (pat) m.side = T.DoubleSide;
    inject(m, pat); m.userData.pat = pat; return m;
  }

  function bakeAO(list) {
    const ray = new T.Raycaster(), up = new T.Vector3(0, 1, 0), p = new T.Vector3(), n = new T.Vector3(), cells = new Map(), t0 = performance.now();
    ray.far = 8;
    for (const o of list) {
      const g = o.geometry; if (!g.attributes.normal) g.computeVertexNormals();
      const pos = g.attributes.position, nor = g.attributes.normal, ao = new Float32Array(pos.count), nm = new T.Matrix3().getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < pos.count; i++) {
        p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
        let v = .25 * Math.max(0, -n.y) + (Math.abs(n.y) < .5 ? .25 * Math.max(0, 1 - Math.abs(p.y - U.uGy.value) / 1.2) : 0);
        const key = `${p.x / 2 | 0},${p.y / 2 | 0},${p.z / 2 | 0}`;
        if (!cells.has(key) && performance.now() - t0 < AO_RAY_BUDGET_MS) { ray.set(p.clone().addScaledVector(n, .1).addScaledVector(up, .1), up); cells.set(key, ray.intersectObjects(list, false).length ? .3 : 0); }
        ao[i] = v + (cells.get(key) || 0);
      }
      g.setAttribute('aCreviceAO', new T.BufferAttribute(ao, 1));
    }
  }

  function enhanceSite(target = siteGroup, groundY) {
    if (groundY != null) U.uGy.value = groundY;
    target.updateMatrixWorld(true);
    const list = [], panes = [], frames = [], count = {}, old = [...cache.values()]; let kept = 0; cache.clear();
    target.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || !o.geometry.attributes.position) return;
      for (let p = o; p && p !== target; p = p.parent) if (SKIP.test(p.name)) return;
      if (o.userData.cls === 'turf') { count.turf_ground = (count.turf_ground || 0) + 1; return; }
      list.push(o);
      const convert = src => {
        if (src.isShaderMaterial) return src;
        const [type, names] = classify(o, src), side = type === 'glazing' && isClosed(o.geometry) ? T.FrontSide : T.DoubleSide;
        const key = [type, src.uuid, o.userData.cls, names, type === 'glazing' ? side : ''].join('|');
        if (type === 'glazing') panes.push(o); if (type === 'frame') frames.push(o);
        count[type] = (count[type] || 0) + 1; if (src.map) kept++;
        if (!cache.has(key)) { const made = make(type, src, names); if (type === 'glazing') made.side = side; cache.set(key, made); }
        return cache.get(key);
      };
      const src = o.userData.mat || (o.userData.src ||= o.material);
      o.material = Array.isArray(src) ? src.map(convert) : convert(src);
      const pat = [o.material].flat().find(m => m.userData.pat)?.userData.pat;
      o.customDepthMaterial = pat ? depthFor(pat) : undefined;
      o.userData.glass = [o.material].flat().every(m => m.userData.glass);
      o.castShadow = o.receiveShadow = !o.userData.glass;
      o.renderOrder = o.userData.glass ? 2 : 0;
    });
    bakeAO(list); apply(); renderer.shadowMap.needsUpdate = true;
    const sample = a => `${a.length} [${[...new Set(a.map(o => o.name))].slice(0, 4).join(', ')}]`;
    console.log(`glazing panes: ${sample(panes)} castShadow:false | mullions/frames: ${sample(frames)} castShadow:true | fake mullion texture disabled: true`);
    old.forEach(m => m.dispose());
    console.log('materials', Object.entries(count).map(([k, v]) => `${k}:${v}`).join(' '), '| textured slots kept', kept);
  }

  function apply() {
    U.uN.value = P.weather; U.uAO.value = P.ao; U.uDet.value = P.detail; U.uMaq.value = P.maq;
    for (const m of cache.values()) {
      m.envMap = env?.texture || null; m.envMapIntensity = m.userData.envI * P.reflect; m.needsUpdate = true;
      if (!m.userData.glass) continue;
      delete m.userData.o; // so See Inside re-caches this state
      m.color.copy(P.maq ? new T.Color('#eef0ee') : m.userData.base);
      Object.assign(m, { roughness: P.maq ? .35 : .05, depthWrite: false }, P.refract && !P.maq ? { transmission: .9, thickness: .08, opacity: 1, transparent: false } : { transmission: 0, thickness: 0, opacity: P.maq ? Math.max(.35, P.glass) : P.glass, transparent: true });
    }
    onSwap?.();
  }
  function refreshEnvironment() {
    const sky = getSkyObject?.(), s = new T.Scene();
    const next = sky ? (s.add(new T.Mesh(sky.geometry, sky.material)), pmrem.fromScene(s, .02, .1, 5000)) : pmrem.fromScene(new RoomEnvironment(renderer), .04);
    env?.dispose(); env = next; apply();
  }

  // post: RenderPass > GTAO > (existing) > Bloom > Grade > OutputPass
  const gtao = new GTAOPass(scene, camera, innerWidth, innerHeight); gtao.enabled = false; composer.insertPass(gtao, 1);
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, e: { value: 1 }, c: { value: 1.03 }, s: { value: .86 }, hi: { value: 0 }, lo: { value: 0 }, tm: { value: 0 }, ti: { value: 0 } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform sampler2D tDiffuse;uniform float e,c,s,hi,lo,tm,ti;varying vec2 v;void main(){vec4 t=texture2D(tDiffuse,v);vec3 x=max(t.rgb*e,0.);x=pow(x/.18,vec3(c))*.18;float l=dot(x,vec3(.2126,.7152,.0722));x=mix(vec3(l),x,s);x*=1.+hi*smoothstep(.3,1.,l)+lo*(1.-smoothstep(0.,.3,l));x*=vec3(1.+tm*.15,1.-ti*.15,1.-tm*.15);gl_FragColor=vec4(x,t.a);}',
  });
  composer.insertPass(grade, composer.passes.findIndex(p => p.constructor.name === 'OutputPass'));

  function update(dt, elapsed, rain = getRainLevel(), hours = getTimeOfDayHours()) {
    const target = Math.max(P.wet, P.auto ? rain / 100 : 0);
    U.uWet.value += (target - U.uWet.value) * Math.min(1, dt * 4);
    for (const m of cache.values()) if (m.userData.glass) m.clearcoatRoughness = .04 - .02 * U.uWet.value;
    for (const m of cache.values()) if (m.isMeshPhysicalMaterial && m.userData.tex) m.clearcoat = Math.max(.001, m.userData.envI > .8 ? .15 : 0, U.uWet.value * m.userData.wet * .4) ;
    if (hours !== envHour) { envHour = hours; envDue = performance.now() + 250; }
    if (envDue && performance.now() > envDue) { envDue = 0; refreshEnvironment(); }
    const u = grade.uniforms; u.e.value = P.exposure; u.c.value = P.contrast; u.s.value = P.saturation; u.hi.value = P.highlights; u.lo.value = P.shadows; u.tm.value = P.temp; u.ti.value = P.tint;
  }
  // applied just before each render, after the scene's own mode code
  const render = composer.render;
  composer.render = function (...args) {
    const now = performance.now(); update(Math.min((now - last) / 1000, .05), now / 1000); last = now;
    renderer.toneMapping = P.tone === 'AgX' ? T.AgXToneMapping : T.ACESFilmicToneMapping;
    bloomPass.threshold = Math.max(bloomPass.threshold, 1); bloomPass.strength = Math.min(bloomPass.strength, .18);
    return render.apply(this, args);
  };

  const ui = document.createElement('details'); ui.innerHTML = '<summary>Materials &amp; Render</summary>'; getUiContainer().append(ui);
  const row = (html, fn) => { const l = document.createElement('label'); l.style.display = 'block'; l.style.fontVariantNumeric = 'tabular-nums'; l.innerHTML = html; const i = l.querySelector('input,select,button'); if (fn) i[i.type === 'button' ? 'onclick' : 'oninput'] = () => fn(i, l); ui.append(l); return i; };
  const select = (label, options, fn) => row(`${label} <select>${options.map(o => `<option>${o}</option>`).join('')}</select>`, i => fn(i.value));
  select('Preset', Object.keys(PRESETS), v => setPreset(v));
  const sliders = [['detail', 'Texture Detail', 0, 2], ['weather', 'Weathering Noise', 0, 1.5], ['reflect', 'Reflections', 0, 2], ['ao', 'AO Strength', 0, 1.5], ['exposure', 'Exposure', .5, 1.8], ['saturation', 'Saturation', 0, 1.4], ['contrast', 'Contrast', .85, 1.25], ['highlights', 'Highlights', -.2, .2], ['shadows', 'Shadows', -.2, .2], ['temp', 'Temp', -1, 1], ['tint', 'Tint', -1, 1]]
    .map(([k, name, lo, hi]) => [k, row(`${name} <b style="float:right">${P[k]}</b><input type="range" min="${lo}" max="${hi}" step="0.01" value="${P[k]}">`, (i, l) => { P[k] = +i.value; l.querySelector('b').textContent = i.value; if (['detail', 'weather', 'reflect', 'ao'].includes(k)) apply(); })]);
  select('Tone Mapper', ['AgX', 'ACES Filmic'], v => P.tone = v);
  row('<input type="checkbox"> Screen AO (GTAO)', i => gtao.enabled = i.checked);
  row('AO Radius <input type="range" min="0.1" max="3" step="0.1" value="0.5">', i => gtao.updateGtaoMaterial({ radius: +i.value }));
  row('AO Blend <input type="range" min="0" max="1" step="0.05" value="1">', i => gtao.blendIntensity = +i.value);
  row(`Glass Opacity <input type="range" min="0.18" max="0.26" step="0.01" value="${GLASS_OPACITY}">`, i => { P.glass = +i.value; apply(); });
  row('<input type="checkbox"> Refractive Glass (Transmission)', i => { P.refract = i.checked; apply(); }).parentElement.title = 'Adds an extra GPU render pass every frame';
  row('<input type="checkbox" checked> Auto Wetness (#r)', i => P.auto = i.checked);
  row('<button type="button">Re-analyze Model</button>', () => enhanceSite());

  function setPreset(name) {
    Object.assign(P, PRESETS[name]);
    for (const [k, i] of sliders) { i.value = P[k]; i.parentElement.querySelector('b').textContent = P[k]; }
    apply();
  }
  const getSeeInsideSnapshots = () => [...cache.values()].map(m => ({ material: m, transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite, side: m.side }));
  function dispose() {
    composer.render = render; composer.removePass(gtao); composer.removePass(grade); gtao.dispose(); ui.remove();
    siteGroup.traverse(o => { if (o.isMesh && (o.userData.mat || o.userData.src)) { o.material = o.userData.mat || o.userData.src; o.customDepthMaterial = undefined; } });
    cache.forEach(m => m.dispose()); Object.values(textures).forEach(t => t.dispose()); env?.dispose(); pmrem.dispose(); onSwap?.();
  }
  return { enhanceSite, update, refreshEnvironment, setPreset, getSeeInsideSnapshots, dispose };
}
