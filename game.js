'use strict';
const $ = (id) => document.getElementById(id);
const canvas = document.querySelector('canvas');
const g = canvas.getContext('2d', { alpha: false });
const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
const smooth = (n) => ((n = clamp(n, 0, 1)), n * n * (3 - 2 * n));
const approach = (a, b, d) => a + clamp(b - a, -d, d);
const { sin, cos, PI, abs } = Math;
const art = {};
const touch = matchMedia('(pointer:coarse),(max-width:760px)').matches;
const rooms = [
  // name, atlas, vertical slice, floor, character scale, moth heights
  ['The Tatami Room', 'rooms', 0, 708, 1.52, [95, 255, 375]],
  ['Sunflower Cottage', 'home', null, 712, 1, [175, 300, 450]],
  ['The Rice Fields', 'path', 0, 746, 1.04, [140, 335, 448]],
  ['Cedar Falls', 'path', 1, 726, 1.08, [227, 397, 160]],
  ['Lantern Lake', 'stop', null, 706, 1, [170, 360, 448]],
  ['The Night Bus', 'rooms', 1, 737, 1.65, [158, 335, 448]],
  ['The Sky Garden', 'cloud', null, 710, 1, [210, 370, 454]],
].map(([name, image, slice, floor, size, heights], id) => ({
  id,
  name,
  image,
  slice,
  floor,
  size,
  width: slice === null ? 1876 : 2400,
  lights: heights.map((z, i) => ({ x: [0.25, 0.52, 0.8][i] + (id === 1 ? 0.09 : 0), z, taken: false })),
}));
let room = rooms[1],
  mode = 'title',
  time = 0,
  age = 0,
  cam = 0,
  viewW,
  viewH,
  topY,
  scale;
let transition = null,
  arrival = -1,
  flight = -1,
  waiting = 0,
  returning = false,
  ready = false;
const actor = () => ({ x: 0, v: 0, z: 0, vz: 0, dir: 1, cycle: 0, land: 0 });
const player = actor(),
  sister = actor(),
  spirit = actor();
const keys = new Set(),
  pointers = new Map(),
  sparks = [];
let jumpBuffer = 0,
  hold = 0,
  combo = 0,
  spiritDelay = 0;
const down = (key) =>
  keys.has(key) || (pointers.size > 0 && Array.from(pointers.values()).includes(key));
const collected = () => rooms.reduce((n, r) => n + r.lights.filter((l) => l.taken).length, 0);

function resize() {
  const dpr = Math.min(devicePixelRatio, 2, 2500 / canvas.clientWidth);
  canvas.width = Math.round(canvas.clientWidth * dpr);
  canvas.height = Math.round(canvas.clientHeight * dpr);
  layout(true);
}
function layout(snap = false) {
  const aspect = canvas.width / canvas.height;
  const aim = mode === 'title' ? 800 : room.id === 4 ? 765 : room.size > 1.3 ? 775 : 685;
  viewH = Math.min(800, aim + Math.max(0, aspect - 1.8) * 180);
  viewW = viewH * aspect;
  topY = 800 - viewH;
  scale = canvas.height / viewH;
  let focus = player.x + (viewW < 720 ? viewW * 0.17 : 100) * (returning ? -1 : 1);
  if (mode === 'title') focus = aspect > 1.25 ? room.width * 0.48 : player.x + viewW * 0.24;
  if (room.id === 4 && arrival >= 0 && viewW > 965 && !returning)
    focus = Math.max(focus, room.width * 0.58);
  const target = clamp(focus - viewW * 0.5, 0, room.width - viewW);
  cam = snap ? target : cam + (target - cam) * (1 - Math.exp(-dt * 6));
}
function hud() {
  $('location').textContent = room.name;
  $('lights').innerHTML = room.lights
    .map((l) => '<svg class="' + (l.taken ? 'lit' : '') + '"><use href="#moth"/></svg>')
    .join('');
  $('lights').setAttribute('aria-label', collected() + ' of 21 moths');
}
function enter(id, dir = 1) {
  room = rooms[id];
  age = waiting = 0;
  arrival = flight = -1;
  returning = dir < 0;
  sparks.length = combo = hold = jumpBuffer = spiritDelay = 0;
  let x = dir === 1 ? 78 : room.width - 78;
  if (id === 1 && dir === 1) x = room.width * 0.292;
  if (id === 4 && dir === -1) {
    arrival = 6;
    x = room.width * 0.79;
  }
  const gap = clamp(viewW * 0.145, 76, 148);
  for (const [a, i] of [
    [player, 0],
    [sister, 1],
    [spirit, 2],
  ]) {
    Object.assign(a, actor(), {
      x: x + dir * (i === 2 ? gap + Math.min(245, viewW * 0.24) : gap * i),
      dir,
    });
  }
  hud();
  layout(true);
  setRain();
}
function travel(id, dir) {
  if (!transition) transition = { id, dir, t: 0 };
}
function hint() {
  if (mode !== 'play' || transition || flight >= 0) return '';
  const x = player.x / room.width;
  if (room.id === 4) {
    if (arrival < 0)
      return x < 0.27
        ? 'Follow the lanterns to the bus stop'
        : 'Bounce under the rain to call the night bus';
    if (arrival < 3.6) return 'Here comes the night bus…';
    return 'Walk right to board the night bus  →';
  }
  if (room.id === 1 && age < 6 && x < 0.53 && x >= 0.28)
    return touch
      ? '←   Cottage     ·     Follow your sister   →'
      : '←  Cottage      ·      Walk  A / D      ·      Jump  Space      ·      Follow your sister  →';
  if (room.id === 0 && x < 0.25) return 'The garden is to the right  →';
  if (room.id === 6 && x > 0.75) return 'Walk to the observatory  →';
  if (room.id === 5 && age < 6) return 'Next stop, the Sky Garden  →';
  if (room.id === 1 && x < 0.28) return 'Walk left to explore the cottage  ←';
  if ((room.id === 2 && age < 5) || (room.id === 1 && age < 11))
    return touch
      ? 'Hold the umbrella to bounce higher'
      : 'Hold Space to bounce higher and catch golden moths';
  return '';
}

// Web Audio carries the weather and small physical sounds. The score is local.
const music = $('score');
let ac,
  master,
  noise,
  rain,
  muted = false;
function audioStart() {
  if (muted || mode !== 'play') return;
  music.volume = 0.84;
  music.play().catch(() => {});
  if (!window.AudioContext) return;
  if (!ac) {
    ac = new AudioContext();
    master = ac.createGain();
    master.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = ac.createBufferSource(),
      filter = ac.createBiquadFilter();
    source.buffer = noise;
    source.loop = true;
    filter.frequency.value = 3300;
    filter.type = 'lowpass';
    rain = ac.createGain();
    rain.gain.value = 0;
    source.connect(filter).connect(rain).connect(master);
    source.start();
  }
  ac.resume();
  setRain();
}
function setRain() {
  if (rain)
    rain.gain.setTargetAtTime(room.id === 4 ? 0.042 : room.id === 3 ? 0.009 : 0, ac.currentTime, 0.4);
}
function fx(type) {
  if (!ac || muted) return;
  const t = ac.currentTime,
    chime = type === 'bell',
    step = type === 'step';
  const src = chime ? ac.createOscillator() : ac.createBufferSource();
  const filter = ac.createBiquadFilter(),
    gain = ac.createGain();
  if (chime) {
    src.frequency.value = 1174.66;
    filter.frequency.value = 2600;
  } else {
    src.buffer = noise;
    filter.type = 'bandpass';
    filter.frequency.value = room.id === 4 ? 1800 : step ? 270 : 590;
  }
  const len = chime ? 1.4 : step ? 0.11 : 0.32;
  gain.gain.value = chime ? 0.038 : step ? 0.054 : 0.102;
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(filter).connect(gain).connect(master);
  src.start(t);
  src.stop(t + len);
}
function clearInput() {
  keys.clear();
  pointers.clear();
  jumpBuffer = hold = 0;
}
function play() {
  if (!ready) return;
  if (mode === 'end') enter(1);
  mode = 'play';
  $('title').hidden = $('menu').hidden = true;
  $('hud').hidden = $('touch').hidden = false;
  document.activeElement.blur();
  audioStart();
  layout(true);
}
function pause(end = false) {
  if (mode !== 'play') return;
  mode = end ? 'end' : 'pause';
  clearInput();
  music.pause();
  ac?.suspend();
  $('hud').hidden = $('touch').hidden = true;
  $('menu').hidden = false;
  $('heading').textContent = end ? 'Above the clouds' : 'Taking a break';
  $('summary').textContent = collected() + ' of 21 golden moths found';
  $('resume').textContent = end ? 'Walk home' : 'Resume';
  $('reset').textContent = end ? 'Explore the garden' : 'Back to the cottage';
  $('help').textContent = end
    ? 'You made it to the Sky Garden together.'
    : touch
      ? 'Use the arrows to walk. Tap the umbrella to jump or hold it to bounce.'
      : 'Walk with ← → or A D. Tap Space to jump or hold it to bounce higher.';
}
$('resume').onclick = play;
$('start').onclick = play;
$('reset').onclick = () => {
  if (mode === 'end') {
    mode = 'pause';
    enter(6, -1);
    player.x = room.width - 220;
  } else {
    transition = null;
    enter(1);
  }
  play();
};
$('pause').onclick = () => pause();
$('sound').onclick = () => {
  muted = !muted;
  $('waves').setAttribute('d', muted ? 'M16 9l6 6m0-6-6 6' : 'M16 9q3 3 0 6M19 6q6 6 0 12');
  $('sound').setAttribute('aria-pressed', !muted);
  $('sound').setAttribute('aria-label', muted ? 'Enable sound' : 'Mute sound');
  if (muted) {
    music.pause();
    ac?.suspend();
  } else audioStart();
  $('sound').blur();
};
const bindings = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'jump',
  ArrowUp: 'jump',
  KeyW: 'jump',
};
onkeydown = (e) => {
  if (
    e.metaKey ||
    e.ctrlKey ||
    e.altKey ||
    (e.target.tagName === 'BUTTON' && ['Enter', 'Space'].includes(e.code))
  )
    return;
  if (e.code === 'Escape' && !e.repeat) {
    if (mode === 'play') pause();
    else if (mode === 'pause') play();
    return;
  }
  const action = bindings[e.code];
  if (!action && e.code !== 'Enter') return;
  e.preventDefault();
  if (e.repeat) return;
  if (mode === 'title' || mode === 'pause') {
    play();
    if (action === 'jump') return;
  }
  if (mode !== 'play' || !action) return;
  if (action === 'jump' && !down('jump')) jumpBuffer = 0.14;
  keys.add(action);
};
onkeyup = (e) => keys.delete(bindings[e.code]);
onblur = () => pause();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
for (const el of document.querySelectorAll('[data-action]')) {
  el.onpointerdown = (e) => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    if (el.dataset.action === 'jump') jumpBuffer = 0.14;
    pointers.set(e.pointerId, el.dataset.action);
  };
  el.onlostpointercapture = el.onpointerup = el.onpointercancel = (e) => pointers.delete(e.pointerId);
}

function scatter(x, y, count, color, speed = 220) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * PI,
      v = (0.25 + Math.random()) * speed;
    sparks.push({
      x,
      y,
      vx: cos(a) * v,
      vy: -sin(a) * v,
      t: 0,
      life: 0.3 + Math.random() * 0.38,
      color,
    });
  }
}
function step(a, v, d) {
  const old = Math.floor(a.cycle / 2);
  a.v = v;
  a.x += v * d;
  if (abs(v) > 4) {
    a.dir = Math.sign(v);
    a.cycle += (abs(v) * d) / (a === spirit ? 55 : 32);
  }
  if (a === player && a.z === 0 && old !== Math.floor(a.cycle / 2)) {
    fx('step');
    if (room.id === 4) scatter(a.x, room.floor, 5, '#a4eaff', 112);
  }
  a.land = Math.max(0, a.land - d);
}
function gravity(a, d, force) {
  if (!a.z && !a.vz) return false;
  a.vz -= force * d;
  a.z += a.vz * d;
  if (a.z > 0) return false;
  a.z = a.vz = 0;
  a.land = 0.16;
  return true;
}
function moveFriends(d) {
  const dir = returning ? -1 : 1;
  const gap = clamp(viewW * 0.145, 85, 175) * Math.min(room.size, 1.2);
  const padding = Math.min(220 * room.size, 265);
  for (const a of [sister, spirit]) {
    const large = a === spirit;
    let target = player.x + dir * (gap + (large ? padding + 42 : 0));
    if (room.id === 4 && arrival < 3.6 && !returning) target = Math.min(target, large ? 965 : 695);
    if (viewW < 720) target = player.x + dir * (large ? viewW * 0.45 : gap);
    if (large) target = clamp(target, padding, room.width - padding);
    else target = clamp(target, 56, room.width - 56);
    const dist = target - a.x,
      limit = abs(dist) > 350 ? 355 : 245;
    const speed = clamp(dist * 4, -limit, limit);
    step(a, approach(a.v, speed, 1200 * d), d);
    if (abs(a.v) < 5) a.dir = abs(player.x - a.x) > gap * 0.8 ? Math.sign(player.x - a.x) : dir;
  }
  if (spiritDelay > 0) {
    spiritDelay -= d;
    if (spiritDelay <= 0 && spirit.z === 0) spirit.vz = 480;
  }
  if (gravity(spirit, d, 1730)) {
    scatter(spirit.x, room.floor - 18, 18, room.id === 4 ? '#b9efff' : '#c5efd3', 140);
    fx('land');
  }
}
function tick(d) {
  time += d;
  age += d;
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.x += s.vx * d;
    s.y += s.vy * d;
    s.vy += 590 * d;
    s.t += d;
    if (s.t > s.life) sparks.splice(i, 1);
  }
  if (transition) {
    const tr = transition;
    tr.t += d;
    if (!tr.entered && tr.t >= 0.32) {
      enter(tr.id, tr.dir);
      tr.entered = true;
    }
    if (tr.t >= 0.64) transition = null;
    return;
  }
  if (flight >= 0) {
    flight += d;
    if (flight > 2.7) travel(5, 1);
    return;
  }
  const p = player;
  const input = Number(down('right')) - Number(down('left'));
  if (input) returning = input < 0;
  step(p, approach(p.v, input * 211, d * (p.z ? 1050 : 1560)), d);
  p.x = clamp(p.x, 36, room.width - 36);
  hold = down('jump') ? hold + d : 0;
  if (!p.z && (jumpBuffer > 0 || hold > 0.16)) {
    combo = hold > 0.16 ? Math.min(combo + 1, 2) : 0;
    p.vz = [624, 783, 921][combo];
    jumpBuffer = 0;
    spiritDelay = 0.16;
    fx('lift');
    if (combo) scatter(p.x, room.floor - 2, 20, '#fff4ac');
  }
  jumpBuffer = Math.max(0, jumpBuffer - d);
  const landed = gravity(p, d, p.vz < 0 && hold ? 885 : 1390);
  if (landed) {
    fx('land');
    scatter(p.x, room.floor, room.id === 4 ? 30 : 9, room.id === 4 ? '#cffaff' : '#ffe5a8');
    if (!hold) combo = 0;
  }
  moveFriends(d);
  for (const l of room.lights) {
    const height = 108 * room.size * (p.z ? 1.44 : 1);
    if (
      !l.taken &&
      abs(p.x - l.x * room.width) < (p.z ? 72 : 44) &&
      l.z > p.z - 20 &&
      l.z < p.z + height + 24
    ) {
      l.taken = true;
      hud();
      fx('bell');
      scatter(l.x * room.width, room.floor - l.z, 33, '#ffe78c');
    }
  }
  if (room.id === 4) {
    if (arrival < 0) {
      if (p.x > 490) waiting += d;
      if (waiting > 4 || (p.x > 490 && landed)) {
        arrival = 0;
        fx('bell');
      }
    } else arrival += d;
    if (arrival < 3.6) p.x = Math.min(540, p.x);
    else if (p.x >= room.width * 0.806 && input > 0 && !p.z) {
      flight = 0;
      fx('bell');
      return;
    } else p.x = Math.min(p.x, room.width * 0.854);
  }
  if (input < 0 && p.x <= 37 && room.id > 0) travel(room.id - 1, -1);
  if (input > 0 && p.x >= room.width - 37) {
    if (room.id === 6) pause(true);
    else travel(room.id + 1, 1);
  }
}

// Atlas coordinates end at the feet, with a separate pivot for each stride.
const kid = [
  [100, 50, 120, 319, 63],
  [417, 62, 245, 304, 120],
  [807, 60, 160, 307, 75],
  [1121, 0, 274, 309, 122],
];
const big = [
  [88, 381, 143, 397, 76],
  [392, 390, 293, 385, 142],
  [788, 390, 182, 385, 92],
  [1107, 390, 295, 385, 150],
];
const guardian = [
  [25, 10, 687, 481, 377],
  [763, 9, 728, 482, 404],
  [8, 510, 705, 500, 400],
  [766, 506, 676, 455, 387],
];
function ellipse(x, y, w, h, color) {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, w, h, 0, 0, PI * 2);
  g.fill();
}
function glow(x, y, r, color) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'transparent');
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function drawActor(a) {
  const child = a === player,
    giant = a === spirit;
  const moving = abs(a.v) > 9,
    air = a.z > 0;
  const table = child ? kid : giant ? guardian : big;
  const frame = air ? 3 : moving ? [1, 2, child || giant ? 1 : 3, 2][Math.floor(a.cycle) % 4] : 0;
  const h =
    (child ? (air ? 151 : 108) : giant ? 278 : 151) * (giant ? Math.min(room.size, 1.29) : room.size);
  const [sx, sy, sw, sh, pivot] = table[frame],
    unit = h / sh;
  const img = giant ? art.spirit : art.sisters;
  const y = room.floor - (giant ? 19 : child ? 0 : 10);
  const bounce = air ? 0 : moving ? abs(sin(a.cycle * PI * 0.5)) * (giant ? 8 : 5) : 0;
  const breathe = air || moving ? 0 : sin(time * 2.6 + (giant ? 0 : child ? 2 : 4)) * (giant ? 3 : 1.3);
  const weight = sin((a.land / 0.16) * PI) * (giant ? 13 : 5);
  const width = h * (giant ? 0.52 : 0.23) * (1 - a.z / 700);
  ellipse(a.x, y, width, width * 0.125, 'rgba(18,29,32,.24)');
  ellipse(a.x, y, width * 0.71, width * 0.082, 'rgba(18,26,29,.22)');
  g.save();
  g.translate(a.x, y - a.z - bounce);
  g.scale(a.dir, 1);
  const draw = () =>
    g.drawImage(
      img,
      sx,
      sy,
      sw,
      sh,
      -pivot * unit,
      -h - breathe + weight,
      sw * unit,
      h + breathe - weight,
    );
  if (room.id === 4) {
    g.save();
    g.globalAlpha = 0.21;
    g.translate(0, 2 * (a.z + bounce));
    g.scale(1, -0.65);
    draw();
    g.restore();
  }
  if (giant) glow(10, -h * 0.56, h * 0.85, '#97fff21a');
  draw();
  if (room.id === 4 && !giant) {
    if (!air) umbrella(child, h);
    else canopyDrops(14, -h + 22);
  }
  g.restore();
}
// The two paper parasols sway as the party waits by the pier.
function umbrella(child, h) {
  const r = child ? 66 : 83;
  g.save();
  g.translate(child ? 18 : 24, -h * 0.44);
  g.rotate(0.1 + 0.045 * sin(time * 3));
  const y = -h * 0.7 - 10 + sin(time * 4) * 3;
  g.lineWidth = 3;
  g.strokeStyle = '#563522';
  g.beginPath();
  g.moveTo(0, y - 35);
  g.lineTo(0, 0);
  g.bezierCurveTo(0, 10, -12, 8, -10, 1);
  g.stroke();
  const colors = child
    ? ['#fb6856', '#da3535', '#c52d2a', '#e64b37']
    : ['#79bbb4', '#32867e', '#327874', '#529d97'];
  ellipse(0, y + 2, r, 9, child ? '#892027' : '#134e57');
  for (let i = 0; i < 4; i++) {
    const l = (i - 2) * r * 0.5,
      u = l + r * 0.5;
    g.beginPath();
    g.moveTo(0, y - r * 0.52);
    g.quadraticCurveTo(l * 0.83, y - r * 0.46, l, y + 4);
    g.quadraticCurveTo((l + u) / 2, y - 4, u, y + 4);
    g.quadraticCurveTo(u * 0.83, y - r * 0.46, 0, y - r * 0.52);
    g.fillStyle = colors[i];
    g.strokeStyle = '#48222b';
    g.lineWidth = 1.15;
    g.fill();
    g.stroke();
  }
  ellipse(0, y - r * 0.52, 2.4, 4, '#edb966');
  canopyDrops(0, y - 14);
  g.restore();
}
function canopyDrops(x, y) {
  for (let i = 0; i < 15; i++) {
    const phase = (time * 3.2 + i * 0.475) % 1,
      dir = i % 2 ? 1 : -1;
    const dx = ((i * 41) % 55) + 14 * phase;
    const dy = dx * dx * 0.006 + 24 * phase * phase - 21 * phase - 12;
    ellipse(x + dir * dx, y + dy, 1.2, 1.8, '#c8faffbf');
  }
}
function goldMoth(l, i) {
  if (l.taken) return;
  const x = l.x * room.width + sin(time * 1.7 + i * 5) * 11,
    y = room.floor - l.z + cos(time * 2.5 + i) * 10;
  glow(x, y, 51, '#ffbc0ad9');
  glow(x, y, 26, '#fff2a8');
  g.save();
  g.translate(x, y);
  g.rotate(sin(time * 2 + i) * 0.32);
  g.scale(0.32 + 0.68 * abs(cos(time * 8 + i)), 1);
  g.fillStyle = '#fffad2';
  g.strokeStyle = '#e98e1a';
  g.lineWidth = 1.8;
  for (let j = 0; j < 2; j++) {
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(6, -13, 23, -18, 20, -9);
    g.quadraticCurveTo(18, 1, 9, 2);
    g.bezierCurveTo(19, 11, 2, 16, 0, 3);
    g.fill();
    g.stroke();
    g.scale(-1, 1);
  }
  g.restore();
}
function drawBus() {
  if (arrival < 0) return;
  const land = smooth(arrival / 3.6),
    fly = smooth((flight - 0.42) / 2.35);
  const x = room.width * 0.665 - 1840 * (1 - land) + 1100 * fly;
  const y = room.floor - 9 - 350 * (1 - land) - 740 * fly + sin(time * 2.3) * 5;
  glow(x, y - 136, 500, '#ffb24d55');
  ellipse(x, room.floor - 8, 322, 21, '#07233f55');
  g.drawImage(art.moth, x - 480, y - 640, 960, 640);
  glow(x + 342, y - 166, 75, '#ffcd6680');
  glow(x - 60, y - 123, 217, '#ffb82342');
}

function rainScene() {
  g.strokeStyle = '#bcdeff61';
  g.lineWidth = 1.2;
  g.beginPath();
  for (let i = 0; i < 620; i++) {
    const y = (i * 257 + time * (560 + (i % 7) * 63)) % 815;
    const x = (i * 719.41 - y * 0.13 + 1900) % 1900;
    if (x < 653 && y > 275 && y < 585) continue;
    if (
      player.z > 0 &&
      abs(x - player.x) < 53 &&
      y > room.floor - player.z - 121 &&
      y < room.floor - player.z
    )
      continue;
    g.moveTo(x, y);
    g.lineTo(x - 2, y + 8 + (i % 14));
  }
  g.stroke();
  for (let i = 0; i < 100; i++) {
    const t = (time * 1.8 + i * 1.274) % 1;
    g.globalAlpha = (1 - t) * 0.88;
    g.beginPath();
    g.ellipse((i * 87) % 1876, 635 + ((i * 43) % 160), t * 16, t * 4, 0, 0, PI * 2);
    g.stroke();
  }
  g.globalAlpha = 1;
  for (const x of [252, 601]) glow(x, 338, 116 + sin(time * 4) * 4, '#ffa12e55');
}
function weather() {
  const id = room.id;
  if (id === 4) return rainScene();
  if (id === 5) {
    // A stream of passing lights behind the seats and below the handles.
    g.save();
    g.beginPath();
    for (const [x, w] of [
      [236, 298],
      [606, 330],
      [1008, 409],
      [1498, 334],
      [1910, 295],
    ])
      g.rect(x, 287, w, 130);
    g.clip();
    for (let i = 0; i < 105; i++) {
      const x = 2400 - ((i * 294.7 + time * (114 + (i % 7) * 26)) % 2400);
      const y = 292 + ((i * 51) % 121);
      ellipse(x, y, 2 + (i % 5), 1.3, '#ffedbc99');
    }
    g.restore();
  }
  if (id === 3 || id === 2) {
    for (let i = 0; i < 60; i++) {
      const x = (id === 3 ? 1920 : 1430) + ((i * 119) % (id === 3 ? 314 : 715));
      const y = (id === 3 ? 567 : 503) + ((i * 51) % 81);
      ellipse(x + sin(time + i) * 8, y, 4 + 3 * sin(i + time * 4), 1, '#effffe88');
    }
  }
  for (let i = 0; i < 84; i++) {
    const t = time + i * 73.3,
      near = i % 4 === 0 && id !== 0 && id !== 5;
    const x =
      ((i * 217.17 + t * (near ? 70 : 23)) % (room.width + 360)) -
      80 -
      sin(t * 0.71) * 22 -
      (near ? cam * 0.22 : 0);
    const y = (i * 71.3 + t * (near ? 37 : 10) + sin(t * 1.3) * 10 + 40) % 799;
    if (near) {
      g.save();
      g.translate(x, y);
      g.rotate(t * 2);
      ellipse(
        0,
        0,
        6 + (i % 5),
        1 + 2 * abs(sin(t * 4)),
        id === 6 ? '#ffd2daec' : i % 3 ? '#adc54edb' : '#f7d87ebf',
      );
      g.restore();
    } else {
      g.globalAlpha = 0.6 + 0.36 * sin(t * 2);
      if (id === 3) glow(x, y, 11, '#ffff6599');
      ellipse(x, y, 1.7, 1.7, '#ffffdb');
      g.globalAlpha = 1;
    }
  }
}
function paint() {
  layout();
  g.setTransform(scale, 0, 0, scale, -cam * scale, -topY * scale);
  const bg = art[room.image];
  const half = room.slice === null ? bg.height : bg.height / 2;
  g.drawImage(bg, 0, half * (room.slice || 0), bg.width, half - 1, 0, 0, room.width, 800);
  if (room.id === 4) drawBus();
  g.save();
  if (flight >= 0) g.globalAlpha = 1 - smooth(flight / 0.42);
  drawActor(spirit);
  drawActor(sister);
  drawActor(player);
  g.restore();
  weather();
  if (mode !== 'title' && flight < 0) room.lights.forEach(goldMoth);
  for (const s of sparks) {
    g.globalAlpha = 1 - s.t / s.life;
    ellipse(s.x, s.y, 2, 3, s.color);
  }
  g.globalAlpha = 1;
  if (transition) {
    g.fillStyle = 'rgba(5,25,32,' + sin((PI * transition.t) / 0.64) + ')';
    g.fillRect(cam, topY, viewW, viewH);
  }
  const label = hint();
  if ($('hint').textContent !== label) $('hint').textContent = label;
}
let last = 0,
  dt = 0;
function frame(now) {
  dt = Math.min(0.085, (now - last) / 1000);
  last = now;
  if (mode === 'play') {
    for (let left = dt; left > 0 && mode === 'play'; left -= 1 / 120) tick(Math.min(1 / 120, left));
  } else if (mode === 'title') time += dt;
  if (mode === 'play' || mode === 'title') paint();
  requestAnimationFrame(frame);
}
async function load() {
  await Promise.all(
    ['home', 'sisters', 'spirit', 'stop', 'moth', 'path', 'rooms', 'cloud'].map(async (name) => {
      const img = (art[name] = new Image());
      img.src = 'art/' + name + '.webp';
      await img.decode();
    }),
  );
  resize();
  enter(1);
  addEventListener('resize', () => {
    resize();
    paint();
  });
  ready = true;
  $('start').disabled = false;
  $('start').firstElementChild.textContent = 'Begin walk';
  requestAnimationFrame(frame);
}
load().catch((e) => {
  console.error(e);
  $('start').textContent = 'Unable to load artwork. Refresh to retry.';
});
