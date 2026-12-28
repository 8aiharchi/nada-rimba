// Shared caches so multiple trees reuse the same GPU textures and materials
let _leafTex = null;
let _barkTex = null;
let _leafCardGeo = null;
let _leafMat = null;
let _leafDepthMat = null;
let _barkMat = null;

function buildLeafClusterTexture() {
  if (_leafTex) return _leafTex;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  // Subtle internal twig skeleton
  ctx.strokeStyle = '#3f2f1e';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.90);
  ctx.quadraticCurveTo(size * 0.47, size * 0.54, size * 0.51, size * 0.24);
  ctx.stroke();

  const leafCount = 28;
  for (let i = 0; i < leafCount; i++) {
    const t = i / leafCount;
    const angle = (i * 2.39996) % (Math.PI * 2); // golden-angle rosette
    const radius = size * (0.07 + 0.30 * Math.sqrt(t));
    const cx = size * 0.5 + Math.cos(angle) * radius;
    const cy = size * 0.48 + Math.sin(angle) * radius * 0.85;
    const leafLen = size * (0.14 + (i % 4) * 0.025);
    const leafW = leafLen * 0.32;
    const rot = Math.atan2(cy - size * 0.55, cx - size * 0.5) + ((i % 3) - 1) * 0.22;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);

    // Warm bronze-orange young mango shoots near top edge, deep-to-bright greens elsewhere
    const isWarmTip = i >= leafCount - 2;
    const grad = ctx.createLinearGradient(-leafLen * 0.35, 0, leafLen * 0.65, 0);
    if (isWarmTip) {
      grad.addColorStop(0, '#5a3918');
      grad.addColorStop(0.5, '#9d5d22');
      grad.addColorStop(1, '#c7802d');
    } else {
      const shade = i % 3;
      grad.addColorStop(0, shade === 0 ? '#1d3913' : shade === 1 ? '#274b18' : '#224215');
      grad.addColorStop(0.55, shade === 0 ? '#3f6e20' : shade === 1 ? '#4d7e25' : '#38641d');
      grad.addColorStop(1, shade === 0 ? '#679934' : shade === 1 ? '#76a83c' : '#58892a');
    }

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-leafLen * 0.3, 0);
    ctx.quadraticCurveTo(leafLen * 0.16, -leafW, leafLen * 0.72, 0);
    ctx.quadraticCurveTo(leafLen * 0.16, leafW, -leafLen * 0.3, 0);
    ctx.closePath();
    ctx.fill();

    // Soft midrib vein
    ctx.strokeStyle = isWarmTip ? 'rgba(240, 196, 128, 0.45)' : 'rgba(165, 210, 100, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-leafLen * 0.25, 0);
    ctx.lineTo(leafLen * 0.62, 0);
    ctx.stroke();

    ctx.restore();
  }

  _leafTex = new THREE.CanvasTexture(canvas);
  _leafTex.colorSpace = THREE.SRGBColorSpace;
  _leafTex.anisotropy = 4;
  return _leafTex;
}

function buildBarkTexture() {
  if (_barkTex) return _barkTex;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#4e3c2d';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 120; i++) {
    const x = (i * 19.7) % size;
    const w = 2 + (i % 4) * 1.4;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(30, 22, 16, 0.48)' : 'rgba(110, 88, 66, 0.28)';
    ctx.fillRect(x, 0, w, size);
  }
  for (let i = 0; i < 320; i++) {
    const x = (i * 53.1) % size;
    const y = (i * 97.3) % size;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(22, 16, 12, 0.35)' : 'rgba(128, 106, 82, 0.16)';
    ctx.fillRect(x, y, 2, 10 + (i % 16));
  }

  _barkTex = new THREE.CanvasTexture(canvas);
  _barkTex.colorSpace = THREE.SRGBColorSpace;
  _barkTex.wrapS = THREE.RepeatWrapping;
  _barkTex.wrapT = THREE.RepeatWrapping;
  return _barkTex;
}

function getCrossedLeafCardGeo() {
  if (_leafCardGeo) return _leafCardGeo;
  const positions = [];
  const uvs = [];
  const normals = [];
  const indices = [];

  // Two gently arched leaf cards crossed at 90 deg so the crown reads full from any orbit angle
  const angles = [0, Math.PI * 0.5];
  let vertOffset = 0;
  for (const ang of angles) {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const pts = [
      [-0.5, -0.5, -0.14, 0, 0],
      [ 0.5, -0.5, -0.14, 1, 0],
      [-0.5,  0.5,  0.04, 0, 1],
      [ 0.5,  0.5,  0.04, 1, 1],
      [ 0.0,  0.0,  0.18, 0.5, 0.5], // subtle center dome
    ];
    for (const [px, py, pz, u, v] of pts) {
      positions.push(px * c - pz * s, py, px * s + pz * c);
      uvs.push(u, v);
      normals.push(px * 0.25, 0.85, 0.45);
    }
    const o = vertOffset;
    indices.push(o + 0, o + 1, o + 4, o + 1, o + 3, o + 4, o + 3, o + 2, o + 4, o + 2, o + 0, o + 4);
    vertOffset += 5;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  _leafCardGeo = geo;
  return _leafCardGeo;
}

function createTaperedTube(points, rStart, rEnd, tubularSegs = 10, radialSegs = 7, rootFlare = false) {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const p = curve.getPointAt(t);
    const flare = rootFlare ? Math.pow(Math.max(1.0 - t * 4.5, 0.0), 2.0) * rStart * 0.7 : 0;
    const r = THREE.MathUtils.lerp(rStart, rEnd, t) + flare;
    const N = frames.normals[i];
    const B = frames.binormals[i];

    for (let j = 0; j <= radialSegs; j++) {
      const theta = (j / radialSegs) * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      const flute = rootFlare && t < 0.25 ? 1.0 + 0.16 * Math.sin(theta * 5.0) * (1.0 - t * 4.0) : 1.0;

      positions.push(
        p.x + (N.x * cos + B.x * sin) * r * flute,
        p.y + (N.y * cos + B.y * sin) * r * flute,
        p.z + (N.z * cos + B.z * sin) * r * flute
      );
      uvs.push(j / radialSegs, t * 2.5);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, d, b, d, c, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createLeafTree(options = {}) {
  const height = options.height ?? 7.5;
  const seed = options.seed ?? 1.0;
  const cardCount = options.cardCount ?? 220;
  const rng = (n) => {
    const x = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };

  if (!_barkMat) {
    const bt = buildBarkTexture();
    _barkMat = new THREE.MeshStandardMaterial({
      map: bt,
      bumpMap: bt,
      bumpScale: 0.08,
      roughness: 0.94,
      metalness: 0.0,
    });
  }
  if (!_leafMat) {
    const lt = buildLeafClusterTexture();
    _leafMat = new THREE.MeshStandardMaterial({
      map: lt,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.72,
      metalness: 0.0,
    });
    _leafDepthMat = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: lt,
      alphaTest: 0.42,
    });
  }

  const group = new THREE.Group();

  // Slightly sinuous flared trunk
  const trunkTop = height * 0.42;
  const trunkMesh = new THREE.Mesh(
    createTaperedTube(
      [
        new THREE.Vector3(0, -0.15, 0),
        new THREE.Vector3((rng(1) - 0.5) * 0.45, height * 0.16, (rng(2) - 0.5) * 0.45),
        new THREE.Vector3((rng(3) - 0.5) * 0.6, trunkTop, (rng(4) - 0.5) * 0.6),
      ],
      height * 0.055,
      height * 0.032,
      10,
      8,
      true
    ),
    _barkMat
  );
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  group.add(trunkMesh);

  // Primary branches -> canopy lobe anchors
  const branchTips = [];
  const branchCount = 6;
  const forkPos = new THREE.Vector3((rng(3) - 0.5) * 0.5, trunkTop * 0.92, (rng(4) - 0.5) * 0.5);

  for (let b = 0; b < branchCount; b++) {
    const ang = (b / branchCount) * Math.PI * 2 + (rng(10 + b) - 0.5) * 0.45;
    const reach = height * (0.24 + rng(20 + b) * 0.14);
    const tipY = height * (0.62 + rng(30 + b) * 0.22);
    const mid = new THREE.Vector3(
      forkPos.x + Math.cos(ang) * reach * 0.52,
      THREE.MathUtils.lerp(forkPos.y, tipY, 0.45),
      forkPos.z + Math.sin(ang) * reach * 0.52
    );
    const tip = new THREE.Vector3(
      forkPos.x + Math.cos(ang) * reach,
      tipY,
      forkPos.z + Math.sin(ang) * reach
    );
    branchTips.push(tip);

    const bMesh = new THREE.Mesh(
      createTaperedTube([forkPos, mid, tip], height * 0.025, height * 0.008, 6, 6, false),
      _barkMat
    );
    bMesh.castShadow = true;
    bMesh.receiveShadow = true;
    group.add(bMesh);
  }
  branchTips.push(new THREE.Vector3(0, height * 0.80, 0)); // crown apex

  // Dense instanced alpha-cutout leaf cards clustered around branch tips
  const leaves = new THREE.InstancedMesh(getCrossedLeafCardGeo(), _leafMat, cardCount);
  leaves.castShadow = true;
  leaves.receiveShadow = true;
  leaves.customDepthMaterial = _leafDepthMat;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const crownCenter = new THREE.Vector3(0, height * 0.66, 0);

  for (let i = 0; i < cardCount; i++) {
    const anchor = branchTips[i % branchTips.length];
    const u = rng(100 + i);
    const v = rng(200 + i);
    const theta = u * Math.PI * 2;
    const phi = Math.acos(Math.max(-1, Math.min(1, 2 * v - 1)));
    const rad = height * (0.06 + Math.pow(rng(300 + i), 0.65) * 0.22);

    const px = anchor.x + Math.sin(phi) * Math.cos(theta) * rad * 1.15;
    const py = anchor.y + Math.cos(phi) * rad * 0.72;
    const pz = anchor.z + Math.sin(phi) * Math.sin(theta) * rad * 1.15;

    dummy.position.set(px, py, pz);
    dummy.rotation.set(
      (rng(400 + i) - 0.5) * Math.PI * 0.85,
      rng(500 + i) * Math.PI * 2,
      (rng(600 + i) - 0.5) * Math.PI * 0.85
    );
    const cardScale = height * (0.14 + rng(700 + i) * 0.09);
    dummy.scale.setScalar(cardScale);
    dummy.updateMatrix();
    leaves.setMatrixAt(i, dummy.matrix);

    // Core AO: darken deep inner canopy cards, brighten sunlit upper crown
    const distFromCenter = dummy.position.distanceTo(crownCenter);
    const ao = THREE.MathUtils.clamp(0.42 + (distFromCenter / (height * 0.34)) * 0.45, 0.38, 1.0);
    const topBoost = THREE.MathUtils.clamp((py - height * 0.48) / (height * 0.45), 0.0, 1.0);
    const brightness = THREE.MathUtils.clamp(ao * (0.78 + topBoost * 0.48), 0.36, 1.18);
    color.setRGB(brightness * 0.96, brightness * 1.04, brightness * 0.86);
    leaves.setColorAt(i, color);
  }
  leaves.instanceMatrix.needsUpdate = true;
  if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  group.add(leaves);

  return group;
}

export function createBladeGrass({ scene, sun, camera, gui, sample, isHidden }) {
  const S = 12, R = 140, N0 = S * S * 80, M = 1280;
  const col = h => { const c = new THREE.Color(h); return THREE.ColorManagement.enabled ? c : c.convertSRGBToLinear(); };

  // Grass map: r = ground height, g = density, softened at paths, water and buildings
  const map = new Float32Array(M * M * 2), a = new Float32Array(M * M), b = new Float32Array(M * M);
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const [h, m] = sample(i / 2 - 319.75, j / 2 - 319.75), k = i + j * M;
    map[k * 2] = h; a[k] = m;
  }
  const blur = (s, d, step) => { for (let k = 0; k < s.length; k++) { let t = 0; for (let o = -2; o <= 2; o++) t += s[k + o * step] || 0; d[k] = t / 5; } };
  blur(a, b, 1); blur(b, a, M);
  for (let k = 0; k < a.length; k++) map[k * 2 + 1] = THREE.MathUtils.smoothstep(a[k], 0.5, 1);
  const mapTex = new THREE.DataTexture(map, M, M, THREE.RGFormat, THREE.FloatType);
  mapTex.needsUpdate = true;

  // Tileable value noise. r,g = wind, b = dryness, a = shade
  const n = 128, px = new Uint8Array(n * n * 4);
  const hash = (x, y, c) => { const v = Math.sin(x * 127.1 + y * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let c = 0; c < 4; c++) {
    const u = x / 16, v = y / 16, i = Math.floor(u), j = Math.floor(v), s = t => t * t * (3 - 2 * t), f = s(u - i), g = s(v - j);
    const at = (p, q) => hash((i + p) % 8, (j + q) % 8, c);
    px[(x + y * n) * 4 + c] = 255 * THREE.MathUtils.lerp(THREE.MathUtils.lerp(at(0, 0), at(1, 0), f), THREE.MathUtils.lerp(at(0, 1), at(1, 1), f), g);
  }
  const noise = new THREE.DataTexture(px, n, n);
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  noise.magFilter = noise.minFilter = THREE.LinearFilter;
  noise.needsUpdate = true;

  const U = {
    uMap: { value: mapTex }, uNoise: { value: noise }, uTime: { value: 0 }, uFocus: { value: new THREE.Vector2() },
    uLen: { value: 0 }, uW: { value: 0 }, uDroop: { value: 0 }, uStr: { value: 0.35 }, uH: { value: 1 }, uDens: { value: 0.7 },
    uBase: { value: new THREE.Color() }, uTip: { value: new THREE.Color() }, uDry: { value: col('#b39a58') },
    uSunV: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color() },
    uPush: { value: new THREE.Vector4(0, -9999, 0, 0) }, // x, y, z, radius (0 = off)
  };
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = `attribute vec2 aOff; attribute vec4 aRnd;
uniform sampler2D uMap,uNoise; uniform float uTime,uLen,uW,uDroop,uStr,uH,uDens; uniform vec2 uFocus;
uniform vec3 uBase,uTip,uDry; uniform vec4 uPush; varying vec3 vC; varying float vT; vec3 gPos;
` + sh.vertexShader.replace('#include <beginnormal_vertex>', `
vec2 o=modelMatrix[3].xz, p=o+aOff;
vec3 r=fract(aRnd.xyz+fract(sin(dot(o,vec2(12.9898,78.233)))*43758.5453));
vec4 gm=texture2D(uMap,(p+320.)/640.), patchN=texture2D(uNoise,p/90.);
float t=position.y, d=distance(p,uFocus);
float f=d<12.?1.:d<28.?mix(1.,.4,(d-12.)/16.):d<55.?mix(.4,.15,(d-28.)/27.):mix(.15,.06,clamp((d-55.)/55.,0.,1.));
float keep=clamp((f*1.04-aRnd.w/uDens)/.04,0.,1.)*(1.-smoothstep(110.,${R}.,d))*step(.02,gm.g);
float L=uLen*uH*(.65+.7*r.y)*(.7+.6*texture2D(uNoise,p/23.).a)*gm.g*keep;
float w=uW*(.7+.6*r.z)*(1.+max(d-10.,0.)/16.)*keep;
float yaw=r.x*6.2832; vec2 face=vec2(cos(yaw),sin(yaw)), side=vec2(-face.y,face.x), wd=vec2(-.8,.6);
float gust=smoothstep(.3,.75,.7*texture2D(uNoise,(p-wd*uTime*5.)/40.).r+.3*texture2D(uNoise,(p-wd*uTime*7.)/11.).g);
vec2 bend=face*uDroop*(.4+r.z)+wd*uStr*(.1+1.5*gust);
if(uPush.w>0.&&abs(uPush.y-gm.r)<2.){vec2 q=p-uPush.xz;float l=length(q);bend+=q/max(l,.001)*max(0.,1.-l/uPush.w)*1.5;}
vec2 xz=p+side*position.x*w+bend*t*t*L;
gPos=vec3(xz.x,gm.r-.02+L*(t-.35*min(dot(bend,bend),1.)*t*t),xz.y)-modelMatrix[3].xyz;
vec3 tip=mix(uTip,uDry,smoothstep(.52,.75,patchN.b+(r.y-.5)*.3));
vC=mix(uBase,tip,smoothstep(0.,1.,t))*mix(.4,1.,smoothstep(0.,.65,t))*(1.-.3*smoothstep(.55,.8,patchN.a));
vT=t;
vec3 objectNormal=normalize(vec3(face.x*.2+position.x*side.x*.3,1.,face.y*.2+position.x*side.y*.3));`)
      .replace('#include <begin_vertex>', 'vec3 transformed=gPos;');
    sh.fragmentShader = 'uniform vec3 uSunV,uSunC; varying vec3 vC; varying float vT;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', 'diffuseColor.rgb=vC;')
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
normal=normalize(vNormal);
float ndl=dot(normal,uSunV);
float wrap=clamp((ndl+.5)/1.5,0.,1.)-max(ndl,0.);
float back=pow(max(dot(-normalize(vViewPosition),uSunV),0.),4.)*vT*vT;
totalEmissiveRadiance+=vC*uSunC*(wrap*.6+back*vec3(1.4,1.6,.6));`);
  };

  const off = new Float32Array(N0 * 2), rnd = new Float32Array(N0 * 4);
  for (let i = 0; i < N0; i++) {
    off.set([(Math.random() - 0.5) * S, (Math.random() - 0.5) * S], i * 2);
    rnd.set([Math.random(), Math.random(), Math.random(), i / N0], i * 4);
  }
  const aOff = new THREE.InstancedBufferAttribute(off, 2), aRnd = new THREE.InstancedBufferAttribute(rnd, 4);
  const blade = segs => {
    const p = [], idx = [];
    for (let i = 0; i < segs; i++) { const t = i / segs, w = 0.5 * (1 - t * t * 0.8); p.push(-w, t, 0, w, t, 0); }
    p.push(0, 1, 0);
    for (let i = 0; i < segs - 1; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    idx.push(segs * 2 - 2, segs * 2 - 1, segs * 2);
    return { position: new THREE.Float32BufferAttribute(p, 3), index: new THREE.Uint16BufferAttribute(idx, 1) };
  };
  const lods = [5, 3, 2, 1].map(blade);

  const group = new THREE.Group(), tiles = [];
  group.name = 'grassRing'; // the river reflector already hides this name
  scene.add(group);
  const reach = Math.ceil(R / S);
  for (let x = -reach; x <= reach; x++) for (let z = -reach; z <= reach; z++) {
    const near = Math.hypot(Math.max(Math.abs(x) * S - S, 0), Math.max(Math.abs(z) * S - S, 0));
    if (near > R) continue;
    const l = lods[near < 12 ? 0 : near < 28 ? 1 : near < 55 ? 2 : 3], geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', l.position); geo.setIndex(l.index);
    geo.setAttribute('aOff', aOff); geo.setAttribute('aRnd', aRnd);
    geo.boundingSphere = new THREE.Sphere();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.raycast = () => {};
    group.add(mesh);
    const frac = near < 12 ? 1 : near < 28 ? THREE.MathUtils.mapLinear(near, 12, 28, 1, 0.4) : near < 55 ? THREE.MathUtils.mapLinear(near, 28, 55, 0.4, 0.15) : 0.15;
    tiles.push({ x, z, mesh, frac, any: false });
  }

  let quality = 0.7, speed = 1, key = '', density = -1, last = performance.now();
  const species = {
    'Perennial Ryegrass': [0.36, 0.032, 0.25, '#23391a', '#86ab42'],
    'Sheep Fescue': [0.27, 0.02, 0.45, '#2f3d2c', '#9aad7a'],
    'Kentucky Bluegrass': [0.32, 0.038, 0.2, '#14332a', '#57955a'],
    'Bermuda Grass': [0.18, 0.032, 0.3, '#2c4a14', '#93b83e'],
    'Ghost of Tsushima': [0.85, 0.045, 0.5, '#3a4418', '#d6c668'],
  };
  const setSpecies = name => {
    const [len, w, droop, base, tip] = species[name];
    U.uLen.value = len; U.uW.value = w; U.uDroop.value = droop;
    U.uBase.value.copy(col(base)); U.uTip.value.copy(col(tip));
    key = '';
  };
  setSpecies('Perennial Ryegrass');

  const panel = document.createElement('details');
  panel.innerHTML = '<summary>Blade grass</summary>';
  const select = (label, names, value, fn) => {
    const l = document.createElement('label'), s = document.createElement('select');
    names.forEach(v => s.add(new Option(v)));
    s.value = value; s.onchange = () => fn(s.value);
    l.append(label + ' ', s); panel.append(l);
  };
  const slider = (label, lo, hi, v, fn) => {
    const l = document.createElement('label'), i = document.createElement('input');
    Object.assign(i, { type: 'range', min: lo, max: hi, step: 0.05 }); i.value = v;
    i.oninput = () => fn(+i.value);
    l.append(label, i); panel.append(l);
  };
  select('Quality', ['Performance', 'Balanced', 'High'], 'Balanced', v => quality = { Performance: 0.4, Balanced: 0.7, High: 1 }[v]);
  select('Species', Object.keys(species), 'Perennial Ryegrass', setSpecies);
  slider('Wind Strength', 0, 1.2, 0.35, v => U.uStr.value = v);
  slider('Grass Height', 0.4, 2.5, 1, v => { U.uH.value = v; key = ''; });
  slider('Simulation Speed', 0, 3, 1, v => speed = v);
  gui.append(panel);

  const update = focus => {
    const now = performance.now();
    U.uTime.value += Math.min(now - last, 50) / 1000 * speed; last = now;
    group.visible = !isHidden();
    U.uFocus.value.set(focus.x, focus.z);
    U.uSunV.value.copy(sun.position).sub(sun.target.position).normalize().transformDirection(camera.matrixWorldInverse);
    U.uSunC.value.copy(sun.color).multiplyScalar(sun.intensity / Math.PI);
    const dens = quality * (window.__gk ?? 1);
    if (dens !== density) { density = U.uDens.value = dens; for (const t of tiles) t.mesh.geometry.instanceCount = Math.ceil(N0 * t.frac * dens); }
    const ci = Math.round(focus.x / S), cj = Math.round(focus.z / S);
    if (key === ci + ',' + cj) return;
    key = ci + ',' + cj;
    for (const t of tiles) {
      const x = (ci + t.x) * S, z = (cj + t.z) * S;
      let lo = Infinity, hi = -Infinity;
      for (let u = 0; u <= 8; u++) for (let v = 0; v <= 8; v++) {
        const i = Math.floor((x - S / 2 + u * S / 8 + 320) * 2), j = Math.floor((z - S / 2 + v * S / 8 + 320) * 2);
        if (i < 0 || j < 0 || i >= M || j >= M) continue;
        const k = (i + j * M) * 2;
        if (map[k + 1] > 0.02) { lo = Math.min(lo, map[k]); hi = Math.max(hi, map[k]); }
      }
      t.any = hi >= lo;
      t.mesh.visible = t.any;
      t.mesh.position.set(x, 0, z);
      if (t.any) {
        const top = hi + U.uLen.value * U.uH.value * 2;
        t.mesh.geometry.boundingSphere.center.set(0, (lo + top) / 2, 0);
        t.mesh.geometry.boundingSphere.radius = Math.hypot(S, (top - lo) / 2 + 1);
      }
    }
  };
  update.uniforms = U;
  return update;
}
