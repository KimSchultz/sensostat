/* Sensostat: scroll styrer en 3D-model bygget af de rigtige STL-filer, og skærmen tegnes med samme
   opstilling som firmwaren (firmware/esphome/gv-termostat-v2.4.yaml, afsnittet "display"). */
{
'use strict';

/* Skriv en mailadresse her, når der er en. Så bliver knapperne til "Send din opsætning" i stedet for at kopiere. */
const KONTAKT = '';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
const part = (p, a, b) => ease(clamp((p - a) / (b - a)));
const da = (v, n = 1) => v.toFixed(n).replace('.', ',');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- skærmen, 128 x 64 punkter ---------- */
const px = document.createElement('canvas'); px.width = 128; px.height = 64;
const g = px.getContext('2d', { willReadFrequently: true });
const FIRE = new Path2D('M17.66 11.2C17.43 10.9 17.15 10.64 16.89 10.38C16.22 9.78 15.46 9.35 14.82 8.72C13.33 7.26 13 4.85 13.95 3C13 3.23 12.17 3.75 11.46 4.32C8.87 6.4 7.85 10.07 9.07 13.22C9.11 13.32 9.15 13.42 9.15 13.55C9.15 13.77 9 13.97 8.8 14.05C8.57 14.15 8.33 14.09 8.14 13.93C8.08 13.88 8.04 13.83 8 13.76C6.87 12.33 6.69 10.28 7.45 8.64C5.78 10 4.87 12.3 5 14.47C5.06 14.97 5.12 15.47 5.29 15.97C5.43 16.57 5.7 17.17 6 17.7C7.08 19.43 8.95 20.67 10.96 20.92C13.1 21.19 15.39 20.8 17.03 19.32C18.86 17.66 19.5 15 18.56 12.72L18.43 12.46C18.22 12 17.66 11.2 17.66 11.2M14.5 17.5C14.22 17.74 13.76 18 13.4 18.1C12.28 18.5 11.16 17.94 10.5 17.28C11.69 17 12.4 16.12 12.61 15.23C12.78 14.43 12.46 13.77 12.33 13C12.21 12.26 12.23 11.63 12.5 10.94C12.69 11.32 12.89 11.7 13.13 12C13.9 13 15.11 13.44 15.37 14.8C15.41 14.94 15.43 15.08 15.43 15.23C15.46 16.05 15.1 16.95 14.5 17.5Z');
const PLANE = ['....##.......', '....###......', '.....###.....', '##....###....', '.##...####...', '.############', '.##...####...', '##....###....', '.....###.....', '....###......', '....##.......'];
const BIG = 26, SMALL = 12;
/* y som i ESPHome: 'top' er skriftens overkant, 'mid' dens midte */
const text = (x, y, size, s, h = 'center', v = 'top') => {
  g.font = size + 'px OledRoboto, Roboto, sans-serif'; g.textAlign = h; g.textBaseline = 'alphabetic';
  g.fillText(s, x, Math.round((v === 'mid' ? y - size * .586 : y) + size * .928));
};
const VALUES = ['Luftfugtighed', 'Tilstedeværelse', 'Ventil', 'WiFi', 'IP-adresse'];
const ACTIONS = ['Lys', 'Film', 'Alt slukket'];
const FLIGHT = { name: 'SK1285', from: 'AAL', to: 'CPH', type: 'A20N', ft: 12000, kt: 310 };

const drawScreen = s => {
  g.clearRect(0, 0, 128, 64);
  if (!s.on) return;
  g.fillStyle = '#fff';
  if (s.page === 'fly') {
    text(64, -5, BIG, FLIGHT.name);
    text(0, 29, SMALL, FLIGHT.from, 'left', 'mid'); text(127, 29, SMALL, FLIGHT.to, 'right', 'mid');
    text(64, 43, SMALL, `${FLIGHT.type}  ${FLIGHT.ft} ft`, 'center', 'mid');
    text(64, 57, SMALL, `${FLIGHT.kt} kt  ${s.km} km NØ`, 'center', 'mid');
    const x = Math.round(lerp(34, 81, s.f));
    PLANE.forEach((r, j) => [...r].forEach((c, i) => c === '#' && g.fillRect(x + i, 24 + j, 1, 1)));
    for (let d = 34; d < x; d += 4) g.fillRect(d, 29, 1, 1);
  } else if (s.page === 1) {
    text(64, 0, SMALL, `Værdier ${s.value + 1}/5`); text(64, 18, SMALL, VALUES[s.value]);
    if (s.value === 4) text(64, 40, SMALL, '192.168.1.57');
    else text(64, 34, BIG, ['45 %', '80 cm', s.valve ? 'Åben' : 'Lukket', '-54 dBm'][s.value]);
  } else if (s.page === 2) {
    text(64, 0, SMALL, `Home Assistant ${s.action + 1}/3`); text(64, 22, SMALL, ACTIONS[s.action]);
    text(64, 44, SMALL, s.sent ? 'Sendt' : 'Tryk for at sende');
  } else {
    text(64, 0, BIG, s.temp.toFixed(2) + '°');
    if (s.valve) { g.save(); g.translate(104, 1); g.fill(FIRE); g.restore(); }
    text(64, 50, SMALL, s.heat ? `Mål ${s.target.toFixed(1)}°` : 'Slukket', 'center', 'mid');
  }
};
/* hvert punkt er tændt eller slukket, som på en rigtig OLED */
const dots = (ctx, w, off) => {
  const d = g.getImageData(0, 0, 128, 64).data, c = w / 128, r = c * .84, m = (c - r) / 2;
  ctx.fillStyle = '#040407'; ctx.fillRect(0, 0, w, w / 2);
  if (off) { ctx.fillStyle = off; for (let i = 0; i < 8192; i++) if (d[i * 4 + 3] <= 105) ctx.fillRect(i % 128 * c + m, (i >> 7) * c + m, r, r); }
  ctx.fillStyle = '#e9f1ff';
  for (let i = 0; i < 8192; i++) if (d[i * 4 + 3] > 105) ctx.fillRect(i % 128 * c + m, (i >> 7) * c + m, r, r);
};

/* ---------- termostatens tilstand, når man selv prøver ---------- */
const sim = { on: true, page: 0, value: 0, action: 0, sent: false, temp: 21.34, target: 21, heat: true, valve: false, clicks: 0 };
const say = t => { $('#say').textContent = t; };
const regulate = () => {
  if (!sim.heat) sim.valve = false;
  else if (sim.temp < sim.target - .3) sim.valve = true;
  else if (sim.temp >= sim.target) sim.valve = false;
};
/* rummet i demoen: varmer hurtigt op, stopper ved målet og køler langsomt af. Den rigtige lukker 0,2 grader over målet (heat_overrun). */
const live = () => {
  const was = sim.valve;
  sim.temp = sim.valve ? Math.min(sim.target, sim.temp + Math.max(.02, (sim.target - sim.temp) / 12)) : Math.max(17, sim.temp - .002);
  regulate();
  if (was !== sim.valve && sim.page === 0) say(sim.valve ? 'Rummet er blevet køligt, så der er åbnet for varmen igen.' : `Rummet har nået ${da(sim.target)} grader, så ventilen er lukket.`);
};
const heatSay = () => sim.valve ? 'Der er åbnet for varmen.' : 'Rummet er varmt nok, så ventilen er lukket.';
const turn = n => {
  sim.clicks += n; sim.sent = false;
  if (sim.page === 0) {
    if (sim.heat) { sim.target = clamp(sim.target + n * .5, 5, 30); regulate(); say(`Målet er ${da(sim.target)} grader. ${heatSay()}`); }
    else say('Varmen er slukket. Hold hjulet inde for at tænde.');
  } else if (sim.page === 1) { sim.value = (sim.value + n + 50) % 5; say(`Du bladrer i målingerne: ${VALUES[sim.value]}.`); }
  else { sim.action = (sim.action + n + 30) % 3; say(`Tryk for at sende »${ACTIONS[sim.action]}« til Home Assistant.`); }
  wake();
};
let sentTimer = 0, pushed = 0;
const press = () => {
  pushed = performance.now();
  if (sim.page === 2) {
    sim.sent = true; say(`»${ACTIONS[sim.action]}« er sendt. Hold hjulet inde for at komme hjem.`);
    clearTimeout(sentTimer); sentTimer = setTimeout(() => { sim.sent = false; wake(); }, 2000);
  } else { sim.page++; say(sim.page === 1 ? 'Målinger. Drej for at bladre, tryk for at komme videre.' : 'Handlinger i Home Assistant. Drej for at vælge, tryk for at sende.'); }
  wake();
};
const hold = () => {
  pushed = performance.now();
  if (sim.page) { sim.page = 0; say('Tilbage på forsiden. Drej for at vælge temperatur.'); }
  else { sim.heat = !sim.heat; regulate(); say(sim.heat ? `Varmen er tændt. ${heatSay()}` : 'Varmen er slukket. Hold inde igen for at tænde.'); }
  wake();
};
$('#kUp').onclick = () => turn(1); $('#kDown').onclick = () => turn(-1);
$('#kPress').onclick = press; $('#kHold').onclick = hold;

/* ---------- form og farve ---------- */
const SHAPES = {
  facet: { n: 'Facet', cover: 'facet', plate: 'plateWide', wheel: 'wheel', mm: '80 × 100 × 34,5 mm' },
  corner: { n: 'Hjørne', cover: 'corner', plate: 'plateWide', wheel: 'wheel', mm: '80 × 100 × 34,5 mm' },
  soft: { n: 'Blød', cover: 'soft', plate: 'plateWide', wheel: 'wheel', mm: '80 × 100 × 34,5 mm' },
  fluted: { n: 'Riflet', cover: 'fluted', plate: 'plateFluted', wheel: 'wheelFluted', note: ' Hjulet drejes forfra.', mm: '80 × 100 × 40,5 mm' },
  first: { n: 'Enkel', cover: 'first', plate: 'plateFirst', wheel: 'wheel', mm: '76 × 96 × 34,5 mm' }
};
const COLOURS = { kridt: ['Kridt', '#ece6da'], grafit: ['Grafit', '#34363b'], petrol: ['Petrol', '#14616c'], gloed: ['Glød', '#e4431d'], blomme: ['Blomme', '#5a2a5e'], messing: ['Messing', '#c9962f'] };
const pick = { shape: 'facet', cover: 'kridt', dial: 'gloed' };
const summary = () => `${SHAPES[pick.shape].n} i ${COLOURS[pick.cover][0].toLowerCase()} med hjul i ${COLOURS[pick.dial][0].toLowerCase()}`;
const mailto = KONTAKT && (() => `mailto:${KONTAKT}?subject=${encodeURIComponent('Sensostat')}&body=${encodeURIComponent('Jeg er interesseret i en Sensostat: ' + summary() + '.')}`);
let applyPick = () => {};
const showPick = () => {
  $('#shapes').innerHTML = Object.entries(SHAPES).map(([k, s]) => `<button type="button" data-k="${k}" aria-pressed="${k === pick.shape}">${s.n}</button>`).join('');
  for (const [id, key] of [['#covers', 'cover'], ['#dials', 'dial']])
    $(id).innerHTML = Object.entries(COLOURS).map(([k, [n, c]]) => `<button type="button" data-k="${k}" aria-pressed="${k === pick[key]}" aria-label="${n}" title="${n}" style="--c:${c}"></button>`).join('');
  $('#sum').textContent = `${summary()}. ${SHAPES[pick.shape].mm}.${SHAPES[pick.shape].note || ''}`;
  $('#sum2').textContent = `Din opsætning lige nu: ${summary()}.`;
};
for (const [id, key] of [['#shapes', 'shape'], ['#covers', 'cover'], ['#dials', 'dial']])
  $(id).onclick = e => { const b = e.target.closest('button'); if (!b) return; pick[key] = b.dataset.k; showPick(); $(`${id} [data-k="${pick[key]}"]`).focus({ preventScroll: true }); applyPick(key === 'shape'); };
showPick();
const orderLabel = KONTAKT ? 'Send din opsætning' : 'Kopiér din opsætning';
$('#order').textContent = $('.order').textContent = orderLabel;
const order = async () => {
  if (KONTAKT) { location.href = mailto(); $('#orderNote').textContent = `Åbner der ingen mail, så skriv til ${KONTAKT}.`; return; }
  const t = `Sensostat: ${summary()}, ${SHAPES[pick.shape].mm}.`;
  try { await navigator.clipboard.writeText(t); $('#orderNote').textContent = `Kopieret: »${t}«`; }
  catch { $('#orderNote').textContent = `Kopiér selv teksten: ${t}`; }
};
$('#order').onclick = order;
$('.order').addEventListener('click', order);

$('#spec').innerHTML = [
  ['Forsyning', '24 V vekselstrøm gennem kablet'], ['Udgang', 'Lydløst relæ, beregnet til 2 A'], ['Føler', 'Temperatur og luftfugtighed'], ['Trin', '0,5 °C pr. klik'],
  ['Skærm', '1,3″ OLED, 128 × 64 punkter'], ['Tilstedeværelse', '24 GHz radar'], ['Trådløst', 'Wifi 2,4 GHz og Bluetooth-proxy'], ['Software', 'ESPHome, åben kildekode']
].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');

/* ---------- gulvslangen ---------- */
{
  /* de lange stræk løber væk fra beskueren, så de samles i dybden */
  const r = 50, top = 70, end = 1040; let d = `M50 -60 V${end - r}`;
  for (let x = 50, k = 0; k < 15; k++, x += 2 * r) d += k % 2 ? ` A${r} ${r} 0 0 1 ${x + 2 * r} ${top + r} V${end - r}` : ` A${r} ${r} 0 0 0 ${x + 2 * r} ${end - r} V${top + r}`;
  for (const p of $$('.plane path')) { p.setAttribute('d', d); if (p.matches('.warm,.glint')) { p.setAttribute('pathLength', 1); p.style.strokeDasharray = '0 2'; } }
}

/* ---------- 3D ---------- */
let gl = null, dirty = true;
const wake = () => { dirty = true; };
const build3D = () => {
  const T = window.THREE, canvas = $('#scene');
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.setClearColor(0, 0);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 10, 4000);

  /* lyset: et stort vindue til venstre, et mindre til højre */
  const room = new T.Scene(), lamp = (x, y, z, w, h, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(k, k, k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  room.add(new T.Mesh(new T.SphereGeometry(40), new T.MeshBasicMaterial({ color: new T.Color(.34, .34, .36), side: T.BackSide })));
  lamp(-12, 9, 8, 12, 10, 5); lamp(14, 2, 6, 4, 12, 2.4); lamp(0, 16, 2, 14, 5, 3);
  scene.environment = new T.PMREMGenerator(r).fromScene(room, .03).texture;
  const sun = new T.DirectionalLight(0xffffff, 2.1); sun.position.set(-130, 190, 230); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 40, far: 620 });
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .35; sun.shadow.radius = 5; scene.add(sun);

  const wallMat = new T.ShadowMaterial({ opacity: .34 });
  const wall = new T.Mesh(new T.PlaneGeometry(1600, 1600), wallMat); wall.receiveShadow = true; scene.add(wall);

  const bytes = b => Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer, cache = {};
  const geo = k => {
    if (cache[k]) return cache[k];
    const m = window.GV_MODELS[k]; if (!m) return null;
    const q = new T.BufferGeometry(), i16 = new Int16Array(bytes(m.p)), p = new Float32Array(i16.length);
    for (let i = 0; i < p.length; i++) p[i] = i16[i] / 200;
    q.setAttribute('position', new T.BufferAttribute(p, 3)); q.setAttribute('normal', new T.BufferAttribute(new Int8Array(bytes(m.n)), 3, true));
    q.setIndex(new T.BufferAttribute(new Uint16Array(bytes(m.i)), 1));
    return cache[k] = q;
  };
  const dev = new T.Group(); dev.position.set(-35, -45, 0); scene.add(dev);   /* modellens mål: x 0-70, y 0-90, z fra væggen */
  const layer = () => { const q = new T.Group(); dev.add(q); return q; };
  const L = { plate: layer(), board: layer(), oled: layer(), dial: layer(), cover: layer() };
  const std = (c, rough = .6, metal = 0) => new T.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, envMapIntensity: .75 });
  const put = (q, m, to) => { const o = new T.Mesh(q, m); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  const coverMat = std('#fff', .55), dialMat = std('#fff', .48);
  const cover = put(geo('facet'), coverMat, L.cover), plate = put(geo('plateWide'), coverMat, L.plate);
  const dial = put(geo('wheel'), dialMat, L.dial); dial.position.set(10.5, 35.5, 20.6);

  /* printet, tegnet ud fra de samme data som 3d/gv-termostat-v2.4-3d.html */
  const B = window.GV_BOARD, shape = new T.Shape([[0, 0], [49, 0], [49, 6.2], [70, 6.2], [70, 76], [12, 76], [12, 78], [70, 78], [70, 90], [0, 90]].map(([x, y]) => new T.Vector2(x, 90 - y)));
  shape.holes.push(new T.Path([[14, 21], [24, 21], [24, 31], [14, 31]].map(([x, y]) => new T.Vector2(x, 90 - y))));
  for (const [x, y] of B.holes) shape.holes.push(new T.Path().absarc(x, 90 - y, 1.6, 0, 7, true));
  put(new T.ExtrudeGeometry(shape, { depth: 1.6, bevelEnabled: false }), std('#175a34'), L.board).position.z = 6.5;
  const tex = new T.TextureLoader().load(B.tex, wake); tex.colorSpace = T.SRGBColorSpace; tex.repeat.set(1 / 70, 1 / 90); tex.anisotropy = 8;
  const face = new T.Mesh(new T.ShapeGeometry(shape), new T.MeshStandardMaterial({ map: tex, roughness: .45, envMapIntensity: .7 })); face.position.z = 8.12; face.receiveShadow = true; L.board.add(face);
  const shiny = ['#c4c8cc', '#b9bdc1', '#d4af37', '#8e9398'];
  for (const [ref, kind, x, y, w, d, h, z, c] of B.prims) {
    if (ref === 'J3 plug') continue;
    const q = kind === 'cyl' ? new T.CylinderGeometry(w / 2, w / 2, h, 36).rotateX(Math.PI / 2) : new T.BoxGeometry(w, d, h);
    put(q, shiny.includes(c) ? std(c, .32, .7) : std(ref === 'Radar' ? '#1b4d8c' : c, .55), L.board).position.set(x, 90 - y, 8.1 + z + h / 2);
  }
  for (const x of [4.5, 9.58, 14.66]) put(new T.CylinderGeometry(1.9, 1.9, .3, 24).rotateX(Math.PI / 2), std('#d5d9dc', .3, .8), L.board).position.set(x, 83.3, 22.8);

  /* skærmmodulet, som sidder i forpladen */
  const slab = (x0, x1, y0, y1, z0, z1, m) => put(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m, L.oled).position.set((x0 + x1) / 2, 90 - (y0 + y1) / 2, (z0 + z1) / 2);
  slab(27.72, 63.28, 12, 45.54, 29.6, 31.2, std('#1a4a9a')); slab(28.3, 62.73, 18.34, 41.44, 31.2, 33.25, std('#050507', .12));
  const oc = document.createElement('canvas'); oc.width = 1024; oc.height = 512; const ox = oc.getContext('2d');
  const ot = new T.CanvasTexture(oc); ot.colorSpace = T.SRGBColorSpace; ot.anisotropy = 8;
  const glass = new T.Mesh(new T.PlaneGeometry(29.42, 14.7), new T.MeshBasicMaterial({ map: ot })); glass.position.set(45.55, 62.21, 33.3); L.oled.add(glass);

  /* radarens bølger */
  const waves = [...Array(5)].map(() => { const m = new T.Mesh(new T.RingGeometry(.985, 1, 96), new T.MeshBasicMaterial({ color: '#ffd98a', transparent: true, side: T.DoubleSide, depthWrite: false })); m.position.set(23.5, -17, 40); scene.add(m); return m; });

  applyPick = whole => {
    const s = SHAPES[pick.shape];
    if (whole) { const a = geo(s.cover), b = geo(s.plate), c = geo(s.wheel); if (a && b && c) { cover.geometry = a; plate.geometry = b; dial.geometry = c; } }
    coverMat.color.set(COLOURS[pick.cover][1]); dialMat.color.set(COLOURS[pick.dial][1]); gl.spin = 1; wake();
  };
  let last = '';
  const box = new T.Box3(), v = new T.Vector3(), ray = new T.Raycaster();
  gl = {
    spin: 0,
    size() { const w = canvas.clientWidth, h = canvas.clientHeight; r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.setSize(w, h, false); cam.aspect = w / h; wake(); },
    /* o: t mål, az/el vinkel, s højde i forhold til vinduet, x/y forskydning, ex skilt ad 0-1 */
    render(o, screen, clicks, wave) {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      const key = JSON.stringify(screen);
      if (key !== last) { last = key; drawScreen(screen); dots(ox, 1024); ot.needsUpdate = true; }
      L.board.position.z = 34 * o.ex; L.dial.position.z = 72 * o.ex; L.oled.position.z = 100 * o.ex; L.cover.position.z = 165 * o.ex;
      dial.rotation.z = -clicks * Math.PI / 18;
      dial.position.z = 20.6 - .5 * clamp(1 - (performance.now() - pushed) / 160);
      const dist = 100 / (o.s * (narrow ? 1 : Math.min(1, w / h / 1.6))) / (2 * Math.tan(cam.fov * Math.PI / 360)), a = o.az * Math.PI / 180, e = o.el * Math.PI / 180;
      /* væggen forsvinder, når man drejer om bagved */
      wallMat.opacity = .34 * (1 - .75 * o.ex) * clamp(Math.cos(a) * Math.cos(e) * 3 - .6); wall.visible = wallMat.opacity > .01;
      cam.position.set(o.t[0] + dist * Math.sin(a) * Math.cos(e), o.t[1] + dist * Math.sin(e), o.t[2] + dist * Math.cos(a) * Math.cos(e));
      cam.lookAt(...o.t); cam.setViewOffset(w, h, -o.x * w, -o.y * h, w, h);
      waves.forEach((m, i) => { const u = (performance.now() / 3600 + i / 5) % 1; m.visible = wave > .01; m.scale.setScalar(8 + u * 210); m.position.z = 40 + u * 120; m.material.opacity = wave * (1 - u) * .5; });
      r.render(scene, cam);
    },
    at(x, y, z, l) { v.set(x - 35, 45 - y, z + (l ? L[l].position.z : 0)).project(cam); return [(v.x + 1) / 2 * canvas.clientWidth, (1 - v.y) / 2 * canvas.clientHeight]; },
    onModel(cx, cy) { ray.setFromCamera({ x: cx / canvas.clientWidth * 2 - 1, y: 1 - cy / canvas.clientHeight * 2 }, cam); return ray.ray.intersectsBox(box.setFromObject(dev)); },
    onDial(cx, cy) { ray.setFromCamera({ x: cx / canvas.clientWidth * 2 - 1, y: 1 - cy / canvas.clientHeight * 2 }, cam); return ray.intersectObjects([dial, cover])[0]?.object === dial; }
  };
  coverMat.color.set(COLOURS[pick.cover][1]); dialMat.color.set(COLOURS[pick.dial][1]);
  gl.size();
};

/* ---------- scenerne: hvor kameraet står, og hvad skærmen viser ---------- */
let narrow = false;
const still = { on: true, page: 0, temp: 17.42, target: 17, heat: true, valve: false };
const C = { cold: [10, 70, 80], plum: [61, 26, 74], wine: [132, 24, 62], red: [196, 47, 26], sun: [255, 203, 82] };
const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const reach = p => lerp(3.2, .55, part(p, .02, .92));          /* afstand til væggen i meter */
const STAGES = {
  hero: p => ({ t: [0, 0, 16], az: -34 + p * 10, el: 13, s: narrow ? .4 : .7, x: narrow ? .02 : .21, y: narrow ? -.18 : .02, ex: 0, bg: C.cold, screen: still, clicks: 0 }),
  dial: p => {
    const n = Math.round(part(p, .12, .8) * 10), target = 17 + n * .5;
    return { t: [-6, 3, 30], az: lerp(-46, -14, ease(p)), el: lerp(20, 6, p), s: narrow ? .5 : 1.05, x: narrow ? .03 : .22, y: narrow ? -.19 : .02, ex: 0, bg: mix(C.cold, C.plum, part(p, .1, .9)), screen: { ...still, target, valve: 17.42 < target - .3 }, clicks: n };
  },
  floor: p => ({ t: [0, 0, 10], az: 16, el: 4, s: narrow ? .19 : .27, x: narrow ? 0 : .2, y: narrow ? .03 : -.17, ex: 0, bg: mix(C.plum, C.wine, p), screen: { ...still, temp: +(17.42 + 4.3 * ease(p)).toFixed(2), target: 22, valve: true }, clicks: 10 }),
  radar: p => {
    const m = reach(p);
    return { t: [0, 0, 16], az: lerp(10, -6, p), el: 3, s: (narrow ? .27 : .42) / m, x: narrow ? 0 : .2, y: narrow ? -.18 : .02, ex: 0, bg: mix(C.wine, [150, 30, 46], p), screen: { ...still, temp: 21.72, target: 22, valve: true, on: m <= 1.2 }, clicks: 10, wave: 1, big: `${Math.round(m * 100)}` };
  },
  explode: p => {   /* hjulet flyttes længere ud end radaren, så begge kan ses */
    const ex = part(p, .05, .5);
    return { t: [0, 0, lerp(16, 98, ex)], az: narrow ? lerp(-6, -9, ex) : lerp(-20, -56, ex), el: narrow ? lerp(8, 56, ex) : lerp(8, 17, ex), s: narrow ? lerp(.42, .27, ex) : lerp(.62, .4, ex), x: narrow ? lerp(0, -.17, ex) : lerp(.2, .17, ex), y: narrow ? .06 : .08, ex, bg: mix([150, 30, 46], C.red, ex), screen: { ...still, temp: 21.98, target: 22, valve: true }, clicks: 10, tags: part(p, .48, .62) };
  },
  fly: () => ({ ...STAGES.try(0), bg: C.sun }),
  try: () => ({ t: [-4, 2, 26], az: -16, el: 7, s: narrow ? .4 : .82, x: narrow ? .02 : .2, y: narrow ? -.215 : .02, ex: 0, bg: C.sun, screen: sim, clicks: sim.clicks }),
  build: () => ({ t: [0, 0, 16], az: 26, el: 12, s: narrow ? .3 : .68, x: narrow ? 0 : .2, y: narrow ? -.255 : .02, ex: 0, bg: C.sun, screen: sim, clicks: sim.clicks, turn: 1 })
};
const blend = (a, b, u) => {
  const o = { ...(u < .5 ? a : b) };
  for (const k of ['az', 'el', 'x', 'y', 'ex', 'clicks']) o[k] = lerp(a[k], b[k], u);
  o.s = Math.exp(lerp(Math.log(a.s), Math.log(b.s), u)); o.t = mix(a.t, b.t, u); o.bg = mix(a.bg, b.bg, u);
  o.wave = lerp(a.wave || 0, b.wave || 0, u); o.tags = lerp(a.tags || 0, b.tags || 0, u); o.turn = lerp(a.turn || 0, b.turn || 0, u);
  o.bigA = u < .5 ? 1 - 2 * u : 2 * u - 1;
  return o;
};

/* ---------- mærkater, når den er skilt ad: x, y, z på delen og lagets navn ---------- */
const TAGS = [
  ['Bagplade', 'to skruer i væggen', 60, 2, 2, 'plate', .17], ['Print', 'wifi og styring', 30, 0, 8, 'board', .26], ['Radar', 'mærker, om du er der', 66, 54, 21, 'board', .17],
  ['Hjul', 'drej, tryk eller hold', 16, 38, 30, 'dial', .35], ['Skærm', '1,3 tommer', 45, 12, 31, 'oled', .27], ['Forplade', 'klikkes på', 35, -4, 30, 'cover', .17], ['Føler', 'på sin egen tunge', 20, 84, 9, 'board', 0]
];
$('.tags').innerHTML = TAGS.map(t => `<div class="tag">${t[0]}<span>${t[1]}</span></div>`).join('');
const tagEls = $$('.tag');
const placeTags = a => {
  const w = innerWidth, h = innerHeight;
  let prev = -99;
  const spots = TAGS.map((t, i) => ({ i, t, p: gl.at(t[2], t[3], t[4], t[5]) }));
  if (narrow) spots.sort((m, n) => m.p[1] - n.p[1]);
  for (const { i, t, p } of spots) {
    const el = tagEls[i], low = t[0] === 'Føler';
    el.className = 'tag ' + (narrow ? 'side' : 'up');
    if (narrow) { const x = w - 96, y = Math.max(p[1] - 10, prev + 30); prev = y; el.style.transform = `translate(${x}px,${y}px)`; el.style.setProperty('--l', Math.max(8, x - p[0]) + 'px');  }
    else if (low) { el.className = 'tag down'; el.style.transform = `translate(${p[0]}px,${h * .87}px)`; el.style.setProperty('--l', Math.max(0, h * .87 - p[1]) + 'px'); }
    else { const y = h * (t[6] - .02); el.style.transform = `translate(${p[0]}px,${y}px)`; el.style.setProperty('--l', Math.max(0, p[1] - y - el.offsetHeight) + 'px'); }
    el.style.opacity = a;
  }
};

/* ---------- scroll ---------- */
let spots = [], shown = -1, target = 0;
const measure = () => {
  narrow = innerWidth < 820 || innerWidth / innerHeight < .9;
  const y = scrollY, vh = innerHeight;
  spots = $$('[data-stage]').map(e => { const b = e.getBoundingClientRect(), a = b.top + y; return { k: e.dataset.stage, a, b: a + Math.max(1, b.height - vh) }; });
  gl?.size(); wake();
};
const poseAt = y => {
  let i = spots.findIndex(s => y < s.a); if (i < 0) i = spots.length;
  const c = spots[Math.max(0, i - 1)], n = spots[i], loc = s => calm ? .72 : clamp((y - s.a) / (s.b - s.a));
  if (!n || y <= c.b) return { ...STAGES[c.k](loc(c)), bigA: 1, k: c.k };
  const u = clamp((y - c.b) / (n.a - c.b));
  return { ...blend(STAGES[c.k](calm ? .72 : 1), STAGES[n.k](calm ? .72 : 0), calm ? Math.round(u) : ease(u)), k: u < .5 ? c.k : n.k };
};
const head = $('#top'), big = $('#big'), root = document.documentElement, warm = $('.warm'), glint = $('.glint');
const solid = $('.local'), rises = $$('.solid h2,.cols>div,.spec div,.fit li,details'), wires = $$('.wire:not(.stripe)'), stripe = $('.stripe'), fig = $('#wires');
rises.forEach(e => e.classList.add('rise'));
const board = $('#billboard'), bctx = board.getContext('2d');
const sizeBoard = () => { board.width = Math.min(2560, Math.round(board.clientWidth * Math.min(devicePixelRatio || 1, 2) / 128) * 128); board.height = board.width / 2; };

/* drejningen fra musen eller fingeren. Den glider ud, når man slipper, og nulstilles, når man scroller videre */
const orbit = { az: 0, el: 0, v: 0, held: false, t: 0, idle: 1, y: scrollY };
let tick = 0;
const spinModel = () => {
  const dy = Math.abs(scrollY - orbit.y); orbit.y = scrollY;
  if (!orbit.held) {
    if (Math.abs(orbit.v) > .05) { orbit.az += orbit.v; orbit.v *= .93; dirty = true; } else orbit.v = 0;
    if (dy) { orbit.az = ((orbit.az + 180) % 360 + 360) % 360 - 180; const k = Math.exp(-dy / (innerHeight * .22)); orbit.az *= k; orbit.el *= k; orbit.v = 0; }
  }
  const free = !orbit.held && Math.abs(orbit.az) + Math.abs(orbit.el) < 1 ? 1 : 0;
  if (orbit.idle !== free) { orbit.idle = free ? Math.min(1, orbit.idle + .03) : Math.max(0, orbit.idle - .12); dirty = true; }
};
const frame = now => {
  requestAnimationFrame(frame);
  target = scrollY;
  const d = target - shown;
  if (shown < 0 || calm || Math.abs(d) < .4 || Math.abs(d) > innerHeight * 4) shown = target; else { shown += d * .14; dirty = true; }
  if (d) dirty = true;
  const vh = innerHeight, solidTop = solid.getBoundingClientRect().top;
  const nightBox = $('.night').getBoundingClientRect(), covered = solidTop <= 0 || (nightBox.top <= 0 && nightBox.bottom >= vh);
  const o = poseAt(shown);
  /* det, der bevæger sig af sig selv */
  if (!calm && !covered && (o.wave > .01 || o.k === 'hero' || o.turn > .01 || (gl && gl.spin > 0) || now - pushed < 260)) dirty = true;
  if ((o.k === 'try' || o.k === 'build') && !covered && now - tick > 250) { tick = now; live(); dirty = true; }
  spinModel();
  if (!dirty) return;
  dirty = false;

  root.style.setProperty('--ground', `rgb(${o.bg.map(Math.round)})`);
  /* menuen læser feltet, den ligger over */
  const under = [...document.querySelectorAll('.solid,footer,.night,.stage')].find(e => { const b = e.getBoundingClientRect(); return b.top <= 36 && b.bottom > 36; });
  const isSolid = under && under.matches('.solid,.night');
  head.classList.toggle('dark', !!under && under.matches('.sun,.local,.fit'));
  head.style.setProperty('--bar', isSolid ? getComputedStyle(under).backgroundColor : 'var(--ground)');
  big.textContent = o.big || ''; big.style.opacity = o.big && !covered ? .16 * (o.bigA ?? 1) : 0;

  if (!covered && gl) {
    if (!calm && o.k === 'hero') { o.az += Math.sin(now / 2600) * 3 * orbit.idle; o.el += Math.sin(now / 3700) * 1.5 * orbit.idle; }
    if (!calm && o.turn) o.az += Math.sin(now / 3200) * 16 * o.turn * orbit.idle;
    o.az += orbit.az; o.el = clamp(o.el + orbit.el, -75, 80);
    if (gl.spin > 0) { gl.spin = Math.max(0, gl.spin - .025); if (!calm) o.s *= 1 - .07 * Math.sin(gl.spin * Math.PI); }
    gl.render(o, o.screen, o.clicks, calm ? 0 : o.wave || 0);
    if (o.tags > .01) placeTags(o.tags); else if (tagEls[0].style.opacity !== '0') tagEls.forEach(t => t.style.opacity = 0);
  }
  const at = k => spots.find(s => s.k === k), prog = k => calm ? 1 : clamp((shown - at(k).a) / (at(k).b - at(k).a));
  const f = part(prog('floor'), 0, 1) * .98 + .02; warm.style.strokeDasharray = `${f} 2`; glint.style.strokeDasharray = `${f} 2`;
  if (nightBox.top < vh && nightBox.bottom > 0) {
    const s = at('fly'), q = calm ? .6 : clamp((shown - s.a + vh * .5) / (s.b - s.a + vh));
    drawScreen({ on: true, page: 'fly', f: q, km: Math.round(Math.abs(q - .5) * 14) + 1 }); dots(bctx, board.width, '#151223');
  }
  if (!calm) for (const e of rises) { const t = e.getBoundingClientRect().top; if (t < vh * 1.2 && t > -200) e.style.setProperty('--r', part((vh * 1.02 - t) / (vh * .3), 0, 1).toFixed(3)); }
  const wt = calm ? 1 : clamp((vh - fig.getBoundingClientRect().top) / (vh * .75));
  wires.forEach((w, i) => w.style.setProperty('--d', part(wt, i * .12, .7 + i * .12).toFixed(3))); stripe.style.opacity = part(wt, .9, 1);
};

/* ---------- tag fat i modellen: hjulet drejes i "Prøv hjulet", ellers drejes hele termostaten ---------- */
for (const pin of $$('.stage .pin')) {
  const live = !!pin.closest('#prov'); let mode = '', long = false, moved = false, a0 = 0, c, x = 0, y = 0, timer = 0;
  const ang = e => Math.atan2(e.clientY - c[1], e.clientX - c[0]);
  const hit = e => !gl || e.target.closest('.copy') ? '' : live && gl.onDial(e.clientX, e.clientY) ? 'dial' : gl.onModel(e.clientX, e.clientY) ? 'model' : '';
  pin.addEventListener('pointerdown', e => {
    if (e.button || mode || !(mode = hit(e))) return;
    pin.setPointerCapture(e.pointerId); pin.style.cursor = 'grabbing'; moved = long = false;
    if (mode === 'dial') { c = gl.at(10.5, 54.5, 34); a0 = ang(e); timer = setTimeout(() => { if (!moved) { long = true; hold(); } }, 700); }
    else { x = e.clientX; y = e.clientY; orbit.held = true; orbit.v = 0; }
  });
  pin.addEventListener('pointermove', e => {
    if (!mode) { pin.style.cursor = hit(e) ? 'grab' : ''; return; }
    if (mode === 'model') {
      orbit.v = -(e.clientX - x) * .45; orbit.az += orbit.v; orbit.el = clamp(orbit.el + (e.clientY - y) * .35, -70, 70); orbit.t = performance.now();
      x = e.clientX; y = e.clientY; wake(); return;
    }
    let d = ang(e) - a0; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
    const n = Math.trunc(d / (Math.PI / 18)); if (n) { moved = true; clearTimeout(timer); a0 += n * Math.PI / 18; turn(n); }
  });
  const up = e => {
    if (!mode) return;
    clearTimeout(timer); if (mode === 'dial' && !moved && !long && e.type === 'pointerup') press();
    if (mode === 'model') { orbit.held = false; if (calm || performance.now() - orbit.t > 80) orbit.v = 0; wake(); }
    mode = ''; pin.style.cursor = '';
  };
  pin.addEventListener('pointerup', up); pin.addEventListener('pointercancel', up);
  /* på en telefon skal et træk i hjulet ikke rulle siden; resten af modellen drejes vandret, og lodret træk ruller som altid */
  if (live) pin.addEventListener('touchstart', e => { const t = e.touches[0]; if (hit({ target: e.target, clientX: t.clientX, clientY: t.clientY }) === 'dial') e.preventDefault(); }, { passive: false });
}

/* ---------- start ---------- */
try { build3D(); } catch (e) { console.warn('Ingen WebGL', e); root.classList.add('nogl'); gl = null; }
sizeBoard(); measure();
addEventListener('resize', () => { sizeBoard(); measure(); });
new ResizeObserver(measure).observe($('main'));
document.fonts.load('26px OledRoboto', '21°').then(() => { still.font = 1; sim.font = 1; wake(); }).catch(() => {});
requestAnimationFrame(frame);
/* de andre former hentes, når forsiden er på plads */
addEventListener('load', () => { const s = document.createElement('script'); s.src = 'models/others.js'; s.onload = () => applyPick(true); document.body.append(s); });
}
