import * as T from 'three';
import { createIntegrated, DEFAULT_PROJECTION_DEPTH } from './integrated_view.js';

const FLOW_SPEED = 1;            // 1 = 100%
export function upgradeDetails({ ov, view, bar2, sc, world, get, wrap, reopen }) {
  const S = { integrated: false, plan: false, off: 0, turn: null, flip: 1, play: true, speed: FLOW_SPEED, sync: false, arrows: true, drops: true, pins: true, dark: false, anim: true };
  let flow = 0, last = 0, timer;
  ov.id = 'wd';
  document.head.insertAdjacentHTML('beforeend', `<style>
#wd{background:rgba(0,0,0,.72)!important;font:12px Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-variant-numeric:tabular-nums;color:#fff}
#wd button{font:11px Inter,sans-serif;background:transparent;color:#fff9;border:1px solid #ffffff1a;border-radius:6px;padding:5px 10px;margin:2px;cursor:pointer;width:auto}
#wd button[aria-pressed=true]{background:#ffffff24;color:#fff}
#wd .di{background:#0009!important;color:#fff!important;border:1px solid #ffffff1a;border-radius:8px;scrollbar-width:thin;scrollbar-color:#fff3 transparent}
#wd input[type=range]{-webkit-appearance:none;background:#ffffff40;height:2px;width:110px;vertical-align:middle}
#wd input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:10px;height:10px;border-radius:50%;background:#fff}
#wd label{display:inline-block;margin:0 8px}</style>`);
  const bar = document.createElement('div'); bar2.after(bar);
  const toggles = [];
  const button = (label, fn, on) => { const b = document.createElement('button'); b.textContent = label; bar.append(b); toggles.push([b, on]); b.onclick = () => { fn(); reopen(); }; };
  const range = (label, min, max, step, value, fn) => { const l = document.createElement('label'); l.textContent = label + ' '; const i = document.createElement('input'); Object.assign(i, { type: 'range', min, max, step, value }); const out = document.createElement('span'); out.textContent = ' ' + value; l.append(i, out); bar.append(l); i.oninput = () => { out.textContent = ' ' + i.value; fn(+i.value); clearTimeout(timer); timer = setTimeout(reopen, 80); }; };
  button('Isolated', () => S.integrated = false, () => !S.integrated);
  button('Integrated', () => S.integrated = true, () => S.integrated);
  button('Section cut', () => { S.plan = false; S.uncut = false; }, () => !S.plan);
  button('Plan view', () => { S.plan = true; S.uncut = false; }, () => S.plan);
  range('Offset m', -60, 60, .25, 0, v => { S.off = v; S.uncut = false; });
  button('Flip side', () => S.flip *= -1);
  button('Rotate 90°', () => S.turn = (angle() + 90) % 360);
  button('Play / Pause', () => S.play = !S.play, () => S.play);
  range('Speed %', 0, 200, 5, FLOW_SPEED * 100, v => { S.speed = v / 100; S.sync = false; });
  button('Sync to rainfall', () => S.sync = !S.sync, () => S.sync);
  button('Flow arrows', () => S.arrows = !S.arrows, () => S.arrows);
  button('Droplets', () => S.drops = !S.drops, () => S.drops);
  button('3D callouts', () => S.pins = !S.pins, () => S.pins);
  button('Dark CAD', () => S.dark = !S.dark, () => S.dark);
  button('Animated SVG export', () => S.anim = !S.anim, () => S.anim);

  const speed = () => S.sync ? +document.getElementById('r').value / 50 : S.speed;
  const angle = () => S.turn ?? 0;
  Object.assign(S, { uncut: true, depth: DEFAULT_PROJECTION_DEPTH, alpha: .38, behind: true, hidden: true });
  const integ = createIntegrated({ sc, S, view });
  button('Uncut 3D', () => S.uncut = !S.uncut, () => S.uncut);
  range('Cut angle', 0, 355, 5, 0, v => S.turn = v);
  range('Depth m', 1, 80, 1, S.depth, v => S.depth = v);
  range('Building opacity', .1, 1, .02, S.alpha, v => S.alpha = v);
  button('Show Uncut Behind', () => S.behind = !S.behind, () => S.behind);
  button('Show Hidden', () => S.hidden = !S.hidden, () => S.hidden);
  const chips = document.createElement('div'); bar.after(chips);
  view.addEventListener('click', e => { if (e.target.dataset?.typical) { S.integrated = false; reopen(); } });
  function frame() {
    const { gl, dsc, dc, dk, dots } = get(), now = performance.now(), dt = Math.min((now - last) / 1000, .05); last = now;
    if (S.play) flow += dt * speed();
    const w = view.clientWidth, h = view.clientHeight; gl.setSize(w, h); dc.aspect = w / h; dc.updateProjectionMatrix(); dk.update();
    for (const { c, a, len } of dots) a.forEach((s, j) => { s.visible = S.drops; s.position.copy(c.getPointAt((j / a.length + flow * 1.2 / len) % 1)); });
    gl.render(dsc, dc);
    for (const e of view.children) if (e !== gl.domElement) e.style.visibility = S.pins ? '' : 'hidden';
  }
  wrap(open => i => {
    const g = get(); g.gl?.setAnimationLoop(null);
    open(i);
    toggles.forEach(([b, on]) => on && b.setAttribute('aria-pressed', on()));
    const { gl, dsc, dc, mode } = get();
    ov.querySelectorAll('.di').forEach(e => e.style.display = S.integrated ? 'none' : '');
    chips.style.display = S.integrated ? '' : 'none'; if (S.integrated) integ.focus(chips, reopen);
    gl && (gl.localClippingEnabled = false);
    const svg = view.querySelector('svg');
    if (svg) {
      svg.style.filter = S.dark ? 'invert(1) hue-rotate(180deg)' : '';
      svg.style.background = '#fff';
      if (!S.play) svg.pauseAnimations();
      svg.querySelectorAll('*').forEach(e => e.style.animationPlayState = S.play ? 'running' : 'paused');
    }
    if (mode !== '3D model') return;
    dc.fov = 32; dc.near = .1; dsc.background = new T.Color(S.dark ? '#0b1118' : '#eef3f4');
    if (S.integrated) { for (const e of view.children) if (e !== gl.domElement) e.style.visibility = 'hidden'; integ.show3D(get()); return; }
    last = performance.now(); gl.setAnimationLoop(frame);
  }, draw => d => {
    const v = speed();
    const css = `<style>${S.anim && v > 0 ? `.fl{stroke-dasharray:8 5;animation:wf ${(1.2 / v).toFixed(2)}s linear infinite}@keyframes wf{to{stroke-dashoffset:-13}}` : ''}${S.arrows ? '' : '.fl,.fl+polygon{display:none}'}</style>`;
    return (S.integrated ? integ.svg() : draw(d)).replace('</defs>', '</defs>' + css);
  });
}
