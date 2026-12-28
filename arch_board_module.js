import * as T from 'three';

export const DEFAULT_LAT = 3.45, DEFAULT_LON = 102.4, DEFAULT_UTC = 8; // Temerloh
export const BOARD_EXPORT_PX = { a3: [3508, 2480], a2: [4961, 3508], wide: [3840, 2160] };
const D = Math.PI / 180, sin = a => Math.sin(a * D), cos = a => Math.cos(a * D);

// NOAA solar position; mins = local clock minutes, azimuth clockwise from north
export function solar(date, mins, lat, lon, tz) {
  const t = (Date.parse(date + 'T00:00Z') / 864e5 + (mins / 60 - tz) / 24 + 2440587.5 - 2451545) / 36525;
  const L = (280.46646 + t * 36000.76983) % 360, M = 357.52911 + t * 35999.05029, e = .016708634 - .000042037 * t;
  const C = sin(M) * (1.914602 - .004817 * t) + sin(2 * M) * .019993 + sin(3 * M) * .000289, om = 125.04 - 1934.136 * t;
  const lam = L + C - .00569 - .00478 * sin(om), eps = 23.439291 - .013004 * t + .00256 * cos(om);
  const dec = Math.asin(sin(eps) * sin(lam)) / D, y = Math.tan(eps * D / 2) ** 2;
  const eq = 4 / D * (y * sin(2 * L) - 2 * e * sin(M) + 4 * e * y * sin(M) * cos(2 * L) - y * y / 2 * sin(4 * L) - 1.25 * e * e * sin(2 * M));
  const H = ((mins + eq + 4 * lon - 60 * tz + 1440) % 1440) / 4 - 180;
  const alt = Math.asin(sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(H)) / D;
  const az = (Math.atan2(sin(H), cos(H) * sin(lat) - Math.tan(dec * D) * cos(lat)) / D + 540) % 360;
  const H0 = Math.acos(T.MathUtils.clamp(cos(90.833) / (cos(lat) * cos(dec)) - Math.tan(lat * D) * Math.tan(dec * D), -1, 1)) / D;
  const noon = 720 - 4 * lon - eq + 60 * tz;
  return { alt, az, rise: noon - 4 * H0, set: noon + 4 * H0, peak: 90 - Math.abs(lat - dec) };
}
const hm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.round(m) % 60).padStart(2, '0')}`;
const esc = s => String(s).replace(/[<>&"]/g, c => `&#${c.charCodeAt(0)};`);

export function createArchBoard({ scene, camera, renderer, ui, getWind, getHidden, getTimeDial }) {
  const today = new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10);
  const S = { view: 'both', size: 'a3', theme: 'white', date: today, mins: 720, lat: DEFAULT_LAT, lon: DEFAULT_LON, tz: DEFAULT_UTC, sync: false, title: 'Site analysis', sub: 'Temerloh, Pahang', flow: true, zones: true, rose: true, boundary: true, river: true, sun: true };
  const shots = new Map();

  const open = document.createElement('button'); open.textContent = 'Board Drawing'; ui.prepend(open);
  const modal = document.createElement('div');
  modal.style.cssText = 'position:fixed;inset:0;z-index:50;display:none;gap:12px;padding:12px;background:rgba(0,0,0,.88);color:#fff;font:12px Inter,sans-serif;font-variant-numeric:tabular-nums';
  const side = document.createElement('div'), view = document.createElement('div');
  side.style.cssText = 'width:250px;flex:none;overflow:auto'; view.style.cssText = 'flex:1;min-width:0;display:flex;align-items:center';
  modal.append(side, view); document.body.append(modal);

  const field = (label, key, type, attrs = {}) => {
    const l = document.createElement('label'); l.style.cssText = 'display:block;margin:6px 0'; l.textContent = label + ' ';
    const i = document.createElement(type === 'select' ? 'select' : 'input');
    if (type === 'select') for (const [v, t] of attrs) i.add(new Option(t, v)); else Object.assign(i, { type }, attrs);
    i[type === 'checkbox' ? 'checked' : 'value'] = S[key]; l.append(i); side.append(l);
    i.oninput = () => { S[key] = type === 'checkbox' ? i.checked : ['range', 'number'].includes(type) ? +i.value : i.value; if (S.sync && ['mins', 'sync'].includes(key)) syncDial(); draw(); };
    return i;
  };
  const button = (label, fn) => { const b = document.createElement('button'); b.textContent = label; b.onclick = fn; side.append(b); };
  const syncDial = () => { const d = getTimeDial(); if (d) { d.value = S.mins; d.dispatchEvent(new Event('input')); shots.clear(); } };

  field('View', 'view', 'select', [['both', 'Combined board'], ['3d', '3D view only'], ['plan', 'Site plan only']]);
  field('Paper', 'size', 'select', [['a3', 'A3 landscape'], ['a2', 'A2 landscape'], ['wide', '16:9 slide']]);
  field('Theme', 'theme', 'select', [['white', 'White studio'], ['dark', 'Dark presentation']]);
  const date = field('Date', 'date', 'date');
  for (const [n, d] of [['Mar 21', '03-21'], ['Jun 21', '06-21'], ['Sep 23', '09-23'], ['Dec 21', '12-21']]) button(n, () => { date.value = S.date = S.date.slice(0, 5) + d; draw(); });
  field('Time', 'mins', 'range', { min: 300, max: 1200, step: 15 });
  field('Sync time to D5 dial', 'sync', 'checkbox');
  field('Latitude', 'lat', 'number', { step: .01 }); field('Longitude', 'lon', 'number', { step: .01 }); field('UTC +', 'tz', 'number', { step: .5 });
  field('Title', 'title', 'text'); field('Subtitle', 'sub', 'text');
  for (const [k, n] of [['flow', 'Wind flow'], ['zones', 'Pressure / eddy zones'], ['rose', 'Wind rose'], ['boundary', 'Site boundary'], ['river', 'River'], ['sun', 'Sun path']]) field(n, k, 'checkbox');

  // render the live scene at panel resolution (no screen-space post effects)
  function shot(plan, w, h, box) {
    const key = [plan, w, h].join();
    if (shots.has(key)) return shots.get(key);
    let cam, half;
    if (plan) {
      const c = box.getCenter(new T.Vector3()), s = box.getSize(new T.Vector3());
      half = Math.max(s.z, s.x * h / w) * .95;
      cam = new T.OrthographicCamera(-half * w / h, half * w / h, half, -half, 1, 2000);
      cam.position.set(c.x, 600, c.z); cam.up.set(0, 0, -1); cam.lookAt(c.x, 0, c.z); cam.layers.enable(1);
    } else {
      cam = camera.clone(); cam.aspect = w / h;
      if (w / h < camera.aspect) cam.fov = 2 * Math.atan(Math.tan(camera.fov * D / 2) * camera.aspect * h / w) / D;
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();
    const hide = getHidden(); if (plan) scene.traverse(o => { if (o.isReflector) hide.push(o); });
    const off = hide.filter(o => o?.visible), size = renderer.getSize(new T.Vector2()), pr = renderer.getPixelRatio(), fog = scene.fog;
    let url;
    try {
      off.forEach(o => o.visible = false); if (plan) scene.fog = null;
      renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.render(scene, cam); url = renderer.domElement.toDataURL('image/jpeg', .92);
    } finally {
      off.forEach(o => o.visible = true); scene.fog = fog; renderer.setPixelRatio(pr); renderer.setSize(size.x, size.y, false);
    }
    const out = { url, cam, ppm: plan ? h / (2 * half) : 0 }; shots.set(key, out); return out;
  }

  function panel(plan, x, y, w, h, wind, sun) {
    const { url, cam, ppm } = shot(plan, w, h, wind.box), v = new T.Vector3();
    const P = p => { v.copy(p).project(cam); return Math.abs(v.z) > 1 ? null : [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; };
    const path = pts => { let d = '', pen = 'M'; for (const p of pts) { const q = p && P(p); if (!q) { pen = 'M'; continue; } d += pen + q.map(n => n.toFixed(1)); pen = 'L'; } return d; };
    const line = (d, c, sw, extra = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${sw}" ${extra}/>`;
    const text = (p, s, c = '#111', size = 34) => `<text x="${p[0]}" y="${p[1]}" fill="${c}" font-size="${size}" text-anchor="middle" stroke="#fff" stroke-width="7" paint-order="stroke">${s}</text>`;
    const group = (id, on, s) => on ? `<g id="${id}-${plan ? 'plan' : '3d'}">${s}</g>` : '';
    const c = wind.box.getCenter(new T.Vector3()), size = wind.box.getSize(new T.Vector3()), W = new T.Vector3(-sin(wind.az), 0, cos(wind.az));

    const flow = wind.paths.map(pts => {
      let s = line(path(pts), '#1677d2', 5, 'opacity=".8"');
      for (const i of [30, 70]) { const a = pts[i] && P(pts[i]), b = pts[i + 2] && P(pts[i + 2]); if (a && b) s += `<path d="M14 0L-12 -11L-12 11Z" fill="#1677d2" transform="translate(${a}) rotate(${Math.atan2(b[1] - a[1], b[0] - a[0]) / D})"/>`; }
      return s;
    }).join('');

    const at = (p, k) => P(c.clone().addScaledVector(W, k * (Math.abs(W.x) * size.x + Math.abs(W.z) * size.z) / 2).setY(p));
    let zones = '';
    for (const [k, col, sign] of [[-1.1, '#e0522d', '+'], [1.35, '#5b4bc4', '−']]) { const q = at(wind.box.min.y, k); if (q) zones += `<circle cx="${q[0]}" cy="${q[1]}" r="${w * .07}" fill="${col}" opacity=".22"/>` + text(q, sign + (sign === '+' ? ' windward' : ' leeward wake'), col); }
    wind.paths.filter((_, i) => i % 4 === 0).forEach(pts => { const top = pts.reduce((a, b) => b.y > a.y ? b : a), q = P(top); if (q && top.y > 6) zones += text(q, '»', '#00796b', 48); });

    let marks = '';
    if (plan) {
      const b = wind.box, ring = m => [[b.min.x - m, b.min.z - m], [b.max.x + m, b.min.z - m], [b.max.x + m, b.max.z + m], [b.min.x - m, b.max.z + m], [b.min.x - m, b.min.z - m]].map(([X, Z]) => new T.Vector3(X, 0, Z));
      marks = line(path(ring(0)), '#111', 4) + line(path(ring(10)), '#c0392b', 5, 'stroke-dasharray="28 14"');
    }
    let river = '';
    scene.traverse(o => { if (!o.isReflector || !o.geometry.parameters?.width) return; const { width: a, height: b } = o.geometry.parameters; if (a > 20) return; river += line(path([[-a, -b], [a, -b], [a, b], [-a, b], [-a, -b]].map(([X, Y]) => new T.Vector3(X / 2, Y / 2, 0).applyMatrix4(o.matrixWorld))), '#0aa3a3', 5); });

    let sp = '';
    const R = Math.hypot(size.x, size.z) * .7, centre = P(new T.Vector3(c.x, wind.box.min.y, c.z)), Rp = Math.min(w, h) * .4;
    if (S.sun && centre) {
      const pos = s => plan
        ? [centre[0] + Rp * Math.tan((90 - s.alt) * D / 2) * sin(s.az), centre[1] - Rp * Math.tan((90 - s.alt) * D / 2) * cos(s.az)]
        : P(new T.Vector3(c.x + R * cos(s.alt) * sin(s.az), wind.box.min.y + R * sin(s.alt), c.z - R * cos(s.alt) * cos(s.az)));
      const calc = (d, m) => solar(d, m, S.lat, S.lon, S.tz), y = S.date.slice(0, 5);
      for (const [d, col, sw] of [[y + '03-21', '#777', 3], [y + '06-21', '#777', 3], [y + '12-21', '#777', 3], [S.date, '#f08c00', 8]]) {
        let dd = '', pen = 'M';
        for (let m = 0; m < 1440; m += 10) { const s = calc(d, m), q = s.alt > 0 && pos(s); if (!q) { pen = 'M'; continue; } dd += pen + q; pen = 'L'; }
        sp += line(dd, col, sw);
      }
      for (let m = 480; m <= 1080; m += 120) { const s = calc(S.date, m), q = s.alt > 0 && pos(s); if (q) sp += `<circle cx="${q[0]}" cy="${q[1]}" r="8" fill="#f08c00"/>` + text([q[0], q[1] - 18], hm(m), '#8a4b00', 28); }
      for (const [n, m] of [['rise', sun.rise], ['set', sun.set]]) { const q = pos({ ...calc(S.date, m), alt: 0 }); if (q) sp += line(`M${centre}L${q}`, '#f08c00', 3) + text(q, `Sun${n} ${hm(m)}`, '#8a4b00', 28); }
      if (plan) sp += `<circle cx="${centre[0]}" cy="${centre[1]}" r="${Rp}" fill="none" stroke="#555" stroke-width="3"/>` + text([centre[0], centre[1] - Rp - 16], 'N');
      const q = sun.alt > 0 && pos(sun);
      if (q) {
        sp += line(`M${q}L${centre}`, '#e8590c', 5, 'stroke-dasharray="18 10"') + `<circle cx="${q[0]}" cy="${q[1]}" r="26" fill="#ffd43b" stroke="#e8590c" stroke-width="5"/>`;
        if (plan) { const len = Math.min(Rp, size.y / Math.tan(Math.max(sun.alt, 5) * D) * ppm + 60), end = a => [centre[0] + len * sin(a), centre[1] - len * cos(a)]; sp = `<path d="M${centre}L${end(sun.az + 168)}L${end(sun.az + 192)}Z" fill="#222" opacity=".28"/>` + sp; }
      }
    }
    let extra = '';
    if (plan) {
      const len = [5, 10, 20, 50, 100, 200].find(m => m * ppm > w * .15) || 200;
      extra = line(`M50 ${h - 50}h${len * ppm}`, '#111', 10) + text([50 + len * ppm / 2, h - 75], len + ' m');
      if (S.rose) extra += `<g transform="translate(${w - 130} 140)"><circle r="85" fill="#fff" stroke="#111" stroke-width="3"/><path d="M0 -65L22 0H8V65H-8V0H-22Z" fill="#1677d2" transform="rotate(${wind.az + 180})"/></g>` + text([w - 130, 45], 'N', '#111', 30) + text([w - 130, 265], `Wind from ${wind.az}°`, '#1677d2', 28);
    }
    return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><image href="${url}" width="${w}" height="${h}"/>`
      + group('site-boundary', S.boundary, marks) + group('river', S.river, river) + group('pressure-zones', S.zones, zones)
      + group('wind-streamlines', S.flow, flow) + group('sun-path', S.sun, sp) + extra + text([w / 2, 50], plan ? 'Site plan' : '3D view') + '</svg>';
  }

  function sheet() {
    const wind = getWind(), [px, py] = BOARD_EXPORT_PX[S.size], Wd = 4200, Hd = Math.round(Wd * py / px), m = 70, foot = 370;
    const dark = S.theme === 'dark', bg = dark ? '#0c0e10' : '#fff', ink = dark ? '#eee' : '#1b1d1f';
    const sun = solar(S.date, S.mins, S.lat, S.lon, S.tz), w = Wd - 2 * m, h = Hd - 2 * m - foot;
    const panels = S.view === 'both' ? panel(false, m, m, Math.round(w * .57), h, wind, sun) + panel(true, m + Math.round(w * .57) + 30, m, w - Math.round(w * .57) - 30, h, wind, sun) : panel(S.view === 'plan', m, m, w, h, wind, sun);
    const t = (x, y, s, size = 36, weight = 400) => `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${ink}">${esc(s)}</text>`;
    const legend = [['Wind', '#1677d2'], ['Sun path (selected)', '#f08c00'], ['Site boundary', '#c0392b'], ['River', '#0aa3a3']].map(([n, c], i) => `<path d="M1500 ${Hd - 310 + i * 65}h90" stroke="${c}" stroke-width="10"/>` + t(1610, Hd - 298 + i * 65, n, 32)).join('');
    const facts = [`Date ${S.date}   Local time ${hm(S.mins)} (UTC+${S.tz})`, `Solar altitude ${sun.alt.toFixed(1)}°   azimuth ${sun.az.toFixed(1)}°`, `Sunrise ${hm(sun.rise)}   Sunset ${hm(sun.set)}   Noon altitude ${sun.peak.toFixed(1)}°`, `Prevailing wind from ${wind.az}°. Concept diagram, not CFD.`].map((s, i) => t(2350, Hd - 298 + i * 65, s, 34)).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Wd} ${Hd}" width="${px}" height="${py}" font-family="Inter,Arial,sans-serif"><rect width="${Wd}" height="${Hd}" fill="${bg}"/>${panels}<g id="annotations-titleblock">${t(m, Hd - 260, S.title, 96, 600)}${t(m, Hd - 180, S.sub, 44)}${t(m, Hd - 90, 'Generated ' + new Date().toLocaleString(), 28)}${legend}${facts}<path d="M${Wd - 130} ${Hd - 250}l40 130l-40 -30l-40 30Z" fill="${ink}"/>${t(Wd - 145, Hd - 275, 'N', 44, 600)}</g></svg>`;
  }

  let svg = '';
  function draw() {
    if (modal.style.display === 'none') return;
    const w = getWind();
    if (!w) { view.textContent = 'Load a site first: the board needs the wind paths.'; svg = ''; return; }
    try { svg = sheet(); view.innerHTML = svg.replace(/width="\d+" height="\d+" font-family/, 'style="width:100%;max-height:100%" font-family'); }
    catch (e) { console.error(e); svg = ''; view.textContent = 'Board failed: ' + e.message; }
  }
  const save = (blob, ext) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `board_${S.date}.${ext}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  button('Refresh capture', () => { shots.clear(); draw(); });
  button('Export high-res PNG', () => {
    if (!svg) return;
    const img = new Image(), u = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    img.onload = () => { const c = document.createElement('canvas'); [c.width, c.height] = BOARD_EXPORT_PX[S.size]; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(b => save(b, 'png')); };
    img.src = u;
  });
  button('Export layered SVG', () => svg && save(new Blob([svg], { type: 'image/svg+xml' }), 'svg'));
  button('Close', () => modal.style.display = 'none');
  open.onclick = () => { shots.clear(); modal.style.display = 'flex'; draw(); };
}
