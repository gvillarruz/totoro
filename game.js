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
  if (rain) rain.gain.setTargetAtTime(storm * 0.039, ac.currentTime, 0.4);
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
    filter.frequency.value = storm > 0.25 ? 1800 : step ? 270 : 590;
  }
  const len = chime ? 1.4 : step ? 0.11 : 0.32;
  gain.gain.value = chime ? 0.038 : step ? 0.054 : 0.102;
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(filter).connect(gain).connect(master);
  src.start(t);
  src.stop(t + len);
}
const canvas = document.querySelector('canvas');
const mobile = matchMedia('(pointer:coarse),(max-width:760px)').matches;
let renderer,
  mode = 'title',
  time = 0,
  elapsed = 0,
  storm = 0,
  camYaw = 0,
  pitch = 0.2,
  dist = 4.1,
  currentDist = 4.1,
  quality = 1;
let rainFX,
  petals,
  spray,
  landingTime = -2,
  held = false,
  press = 0,
  combo = 0,
  drag = null,
  stickId = null,
  stickX = 0,
  stickY = 0;
const keys = new Set(),
  moths = [],
  people = [];
let player, friend, bear;
const turn = (a, b) => Math.atan2(sin(b - a), cos(b - a));
function character(model, x, z, yaw) {
  const actor = {
    ...model,
    x,
    z,
    y: floorAt(x, z),
    yaw,
    speed: 0,
    phase: 0,
    jump: 0,
    vy: 0,
    landed: false,
  };
  const geo = new T.PlaneGeometry(1, 1, 6, 6);
  geo.rotateX(-PI / 2);
  const sh = new T.MeshBasicMaterial({
    map: contactMap(),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  actor.contact = new T.Mesh(geo, sh);
  actor.contact.frustumCulled = false;
  scene.add(actor.contact);
  people.push(actor);
  return actor;
}
let shadowTexture;
function contactMap() {
  if (shadowTexture) return shadowTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const ctx = c.getContext('2d'),
    g = ctx.createRadialGradient(48, 48, 3, 48, 48, 48);
  g.addColorStop(0, '#190f24d9');
  g.addColorStop(0.6, '#261b3399');
  g.addColorStop(1, '#2c253500');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 96, 96);
  return (shadowTexture = texture(c));
}
function feet(a) {
  const m = a.contact;
  m.visible = a.root.visible;
  m.material.opacity = 0.73 / (1 + a.jump * 0.73);
  const pts = m.geometry.attributes.position,
    size = a.giant ? 3.68 : a.older ? 1.04 : 0.88;
  for (let j = 0; j < pts.count; j++) {
    const x = a.x + ((j % 7) / 6 - 0.5) * size,
      z = a.z + (Math.floor(j / 7) / 6 - 0.5) * size * 0.78;
    pts.setXYZ(j, x, height(x, z) + 0.034, z);
  }
  pts.needsUpdate = true;
}
function resetFriends() {
  for (const a of [friend, bear]) {
    a.x = player.x + (a === bear ? 2.4 : -1.6);
    a.z = player.z + (atSummit ? 2 : -2);
    a.speed = a.jump = a.vy = 0;
    a.y = height(a.x, a.z);
  }
}
function height(x, z) {
  return atSummit ? skyY : floorAt(x, z);
}
function home() {
  Object.assign(player, { x: 0, z: 10, y: 0, yaw: PI, jump: 0, vy: 0, speed: 0 });
  camYaw = 0;
  pitch = 0.2;
  currentDist = dist = 4.1;
  elapsed = 0;
  vehicleState = 'away';
  atSummit = false;
  bus.root.visible = false;
  callTime = flightTime = 0;
  resetFriends();
}
function blocked(x, z, y, r) {
  if (atSummit && hypot(x - islandX, z - islandZ) > 16.2) return true;
  if (!atSummit && hypot(x, z) > 109) return true;
  if (vehicleState === 'docked') {
    const v = bus.root.position;
    if (abs(x - v.x) < 3.55 && abs(z - v.z) < 1.94 && abs(x - v.x) > 0.76) return true;
  }
  for (const b of solid) {
    if (y >= b.high || y + 1.2 < b.base) continue;
    if (abs(x - b.x) < b.w + r && abs(z - b.z) < b.d + r) return true;
  }
  return false;
}
function move(a, dx, dz, r) {
  if (!blocked(a.x + dx, a.z, a.y, r)) a.x += dx;
  if (!blocked(a.x, a.z + dz, a.y, r)) a.z += dz;
}
function tick(d) {
  elapsed += d;
  const p = player;
  if (vehicleState === 'flying') {
    animateBus(d);
    return;
  }
  const axisX =
    Number(keys.has('KeyD') || keys.has('ArrowRight')) -
    Number(keys.has('KeyA') || keys.has('ArrowLeft')) +
    stickX;
  const axisZ =
    Number(keys.has('KeyS') || keys.has('ArrowDown')) -
    Number(keys.has('KeyW') || keys.has('ArrowUp')) +
    stickY;
  const amount = hypot(axisX, axisZ);
  const dx = axisX * cos(camYaw) + axisZ * sin(camYaw),
    dz = axisZ * cos(camYaw) - axisX * sin(camYaw);
  const velocity = 3.84 * min(1, amount) * (p.y < -0.11 ? 0.72 : 1);
  p.speed = blend(p.speed, velocity, 1 - Math.exp(-18 * d));
  if (amount > 0.08) p.yaw += turn(p.yaw, Math.atan2(dx, dz)) * min(1, d * 19);
  const phase = p.phase;
  p.phase += p.speed * d * 3.27;
  move(
    p,
    (amount > 0.08 ? dx / amount : sin(p.yaw)) * p.speed * d,
    (amount > 0.08 ? dz / amount : cos(p.yaw)) * p.speed * d,
    0.217,
  );
  if (!p.jump && Math.floor(phase / PI) !== Math.floor(p.phase / PI)) fx('step');
  p.landed = false;
  const inside = !atSummit && abs(p.x + 7) < 5.6 && abs(p.z + 7) < 4.05;
  if ((press > 0 || held) && !p.jump) {
    combo = press > 0 ? 0 : min(2, combo + 1);
    press = 0;
    p.vy = [5.3, 6.95, 8.6][combo];
    fx('lift');
    if (!bear.jump) bear.vy = 3.42;
  }
  press = max(0, press - d);
  p.vy -= (held && p.vy < 0 ? 8.92 : 14.8) * d;
  p.jump += p.vy * d;
  if (inside && p.jump > 0.96) {
    p.jump = 0.96;
    p.vy = 0;
  }
  if (p.jump <= 0) {
    p.landed = p.vy < -1;
    if (p.landed) {
      fx('splash');
      splashAt(p);
    }
    p.vy = p.jump = 0;
  }
  p.y = height(p.x, p.z) + p.jump;
  if (
    vehicleState === 'docked' &&
    abs(p.x - bus.root.position.x) < 0.9 &&
    abs(p.z - bus.root.position.z) < 1.77
  )
    p.y += 0.247;
  walkFriends(d);
  animateBus(d);
  for (const m of moths)
    if (!m.taken && hypot(m.x - p.x, m.z - p.z) < 1.04 && abs(m.y - p.y - 0.83) < (p.jump ? 0.99 : 0.68)) {
      m.taken = true;
      m.root.visible = false;
      fx('bell');
      count();
    }
}
function walkFriends(d) {
  for (const a of [friend, bear]) {
    const giant = a === bear,
      p = player;
    const guide = !atSummit && p.z > -16 && p.z <= 13 && p.x > -2.1 && p.x < 17;
    let x, z;
    if (guide) {
      const tx = p.z > 3 ? 0 : p.z > -6 ? 5 : 14;
      x = blend(p.x, tx, 0.39) + (giant ? 2.15 : -1.18);
      z = p.z - (giant ? 3.82 : 2.16);
      if (p.z < -10) {
        x = giant ? 8 : 12;
        z = -12.5;
      }
    } else {
      const range = giant ? 4.65 : 2.81;
      x = p.x + sin(p.yaw + (giant ? 1.35 : -1.03)) * range;
      z = p.z + cos(p.yaw + (giant ? 1.15 : -1.03)) * range;
    }
    const dist = hypot(x - a.x, z - a.z);
    const v = min(4.89, max(0, dist - 0.25) * 2.97);
    a.speed = blend(a.speed, v, 1 - Math.exp(-7 * d));
    let dir = dist > 0.34 ? Math.atan2(x - a.x, z - a.z) : Math.atan2(p.x - a.x, p.z - a.z);
    a.yaw += turn(a.yaw, dir) * min(1, d * 6);
    const r = giant ? 0.74 : 0.22,
      step = a.speed * d;
    if (dist > 0.25) {
      for (let k of [0, 1, -1, 1.6, -1.6]) {
        if (!blocked(a.x + sin(dir + k) * step, a.z + cos(dir + k) * step, a.y, r)) {
          move(a, sin(dir + k) * step, cos(dir + k) * step, r);
          break;
        }
      }
    }
    if (hypot(p.x - a.x, p.z - a.z) > 14 && !blocked(x, z, height(x, z), r)) {
      a.x = x;
      a.z = z;
    }
    a.phase += step * (giant ? 1.65 : 2.87);
    a.vy -= 14.6 * d;
    a.jump = max(0, a.jump + a.vy * d);
    if (!a.jump) a.vy = 0;
    a.y = height(a.x, a.z) + a.jump;
  }
}
function count() {
  const n = moths.filter((m) => m.taken).length;
  $('lights').innerHTML = '<svg><use href="#moth"/></svg>' + n + ' / ' + moths.length;
  $('summary').textContent = n + ' of ' + moths.length + ' golden moths found';
}
function populate() {
  const coords = [
    [-7, -5],
    [-10, -9],
    [0.1, 1.7, 2.75],
    [4, -6],
    [15, -14, 3.3],
    [7, -25],
    [0, -46, 3.3],
    [-8, -70],
    [-10, -59],
    [-47, -48],
    [-34, -14],
    [-29, 12, 2.6],
    [-51, 15],
    [-1, 29],
    [17, 22],
    [41, 26],
    [70, -10],
    [38, -55],
    [55, 32],
    [65, 30, 3.4],
    [72, 38],
  ];
  for (let [x, z, alt = 1.12] of coords) {
    const y = (hypot(x - islandX, z - islandZ) < 14 ? skyY : floorAt(x, z)) + alt;
    const root = group(scene, x, y, z),
      wings = [];
    for (let k of [-1, 1]) {
      const w = group(root);
      wings.push(w);
      ball(w, glow, k * 0.13, 0.086, 0, 0.102, 0.196, 0.031).rotation.z = k * -0.7;
      ball(w, glow, k * 0.086, -0.056, 0, 0.086, 0.076, 0.027);
    }
    moths.push({ root, wings, x, z, y, taken: false });
  }
  count();
  const drops = [],
    dust = [];
  const burstGeo = new T.BufferGeometry();
  burstGeo.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(3 * 40), 3));
  spray = new T.Points(burstGeo, new T.PointsMaterial({ size: 0.057, transparent: true }));
  spray.frustumCulled = false;
  scene.add(spray);
  for (let i = 0; i < 900; i++) {
    const x = range(-10, 10),
      y = range(0, 12),
      z = range(-10, 10);
    drops.push(x, y, z, x + 0.046, y - 0.31, z);
    dust.push(range(-20, 20), range(-3, 12), range(-20, 20));
  }
  const rainGeo = new T.BufferGeometry();
  rainGeo.setAttribute('position', new T.Float32BufferAttribute(drops, 3));
  rainFX = new T.LineSegments(
    rainGeo,
    new T.LineBasicMaterial({ transparent: true, opacity: 0.45, color: 0xb6eaff }),
  );
  scene.add(rainFX);
  const dustGeo = new T.BufferGeometry();
  dustGeo.setAttribute('position', new T.Float32BufferAttribute(dust, 3));
  petals = new T.Points(
    dustGeo,
    new T.PointsMaterial({ size: 0.044, color: 0xfffeba, transparent: true, opacity: 0.86 }),
  );
  scene.add(petals);
}
function splashAt(p) {
  landingTime = time;
  spray.position.set(p.x, height(p.x, p.z) + 0.02, p.z);
  spray.material.color.set(storm > 0.25 || p.y < -0.03 ? 0xb5f4ff : 0xffedaf);
}
function climate() {
  const age = time - landingTime;
  spray.visible = age < 0.49;
  if (spray.visible) {
    const v = spray.geometry.attributes.position;
    for (let i = 0; i < v.count; i++) {
      const r = age * (1.26 + (i % 7) * 0.28);
      v.setXYZ(i, cos(i * 2.4) * r, age * (1.53 + (i % 5) * 0.41) - 6.48 * age * age, sin(i * 2.4) * r);
    }
    spray.material.opacity = 1 - age * 2;
    v.needsUpdate = true;
  }

  const p = player;
  storm = atSummit ? 0 : (1 - smooth((hypot(p.x - 20, p.z + 17) - 6) / 14)) * (1 - smooth((p.y - 3) / 13));
  rainFX.visible = storm > 0.01;
  rainFX.material.opacity = storm * 0.56;
  rainFX.position.set(p.x, p.y - ((time * 12) % 4), p.z);
  petals.position.set(p.x + sin(time) * 2, p.y + cos(time * 0.7), p.z);
  sky.material.color.setRGB(1 - storm * 0.84, 1 - storm * 0.69, 1 - storm * 0.43);
  scene.fog.color.setRGB(0.44 - storm * 0.29, 0.77 - storm * 0.49, 0.88 - storm * 0.48);
  sun.intensity = 1.86 - storm * 1.31;
  skyLight.intensity = 1.65 - storm * 0.79;
  sun.target.position.set(p.x, p.y, p.z);
  sun.position.copy(sun.target.position).add(V(24, 43, 22));
  if (rain && abs(rain.gain.value - storm * 0.039) > 0.001) setRain();
}
function cameraFollow(d) {
  const p = player;
  if (mode === 'title') {
    const portrait = camera.aspect < 1;
    camera.position.set(portrait ? -1 : -0.84, portrait ? 1.98 : 1.69, portrait ? 16.6 : 14.2);
    camera.lookAt(portrait ? 0.38 : 0.63, portrait ? 1.61 : 1.24, 9.25);
  } else if (vehicleState === 'flying') {
    const pos = bus.root.position,
      a = camYaw + flightTime * 0.28;
    camera.position.set(pos.x + sin(a) * 14, pos.y + 8.22 + sin(pitch) * 5, pos.z + cos(a) * 14);
    camera.lookAt(pos.x, pos.y + 4.93, pos.z);
  } else {
    const anchor = V(p.x, p.y + 1.04, p.z);
    const delta = V(sin(camYaw) * cos(pitch), sin(pitch), cos(camYaw) * cos(pitch));
    let limit = dist;
    for (let s = 0.24; s <= dist; s += 0.103) {
      const x = p.x + delta.x * s,
        y = anchor.y + delta.y * s,
        z = p.z + delta.z * s;
      if (
        (vehicleState === 'docked' &&
          abs(x - bus.root.position.x) < 3.7 &&
          abs(z - bus.root.position.z) < 1.87 &&
          abs(p.z - bus.root.position.z) > 2) ||
        y < height(x, z) + 0.16 ||
        blocked(x, z, y, 0.129) ||
        (!atSummit && abs(x + 7) < 5.75 && abs(z + 7) < 4.5 && y > 2.78 && y < 6.8)
      ) {
        limit = max(0.39, s - 0.16);
        break;
      }
    }
    currentDist = min(limit, blend(currentDist, limit, 1 - Math.exp(-d * 7)));
    camera.position.copy(anchor).addScaledVector(delta, currentDist);
    camera.lookAt(anchor);
  }
  sky.position.copy(camera.position);
}
function labels() {
  const { x, z } = player;
  let location = 'Windflower Valley',
    hint = '';
  const near = hypot(x - 16, z + 15) < 7;
  if (atSummit) location = 'Sky Garden';
  else if (near || lake(x, z) < 26) location = 'Lantern Lake';
  else if (hypot(x + 54, z - river(-57)) < 11) location = 'Cedar Falls';
  else if (z < -53) location = 'Cedar Shrine';
  else if (abs(z - river(x)) < 8) location = 'Vermilion Bridge';
  else if (x < -18 && abs(z) < 20) location = 'The Rice Fields';
  else if (abs(x + 7) < 5.45 && abs(z + 7) < 3.76) location = 'The Tatami Room';
  else if (hypot(x + 6, z) < 16) location = 'Sunflower Cottage';
  if (vehicleState === 'flying') {
    location = 'The Night Bus';
    hint = atSummit ? 'Returning to Lantern Lake' : 'Flying to the Sky Garden';
  } else if (atSummit) hint = 'Walk into the moth bus to fly back';
  else if (near)
    hint =
      vehicleState === 'away'
        ? 'Jump in the rain to call the moth bus'
        : vehicleState === 'landing'
          ? 'The moth bus is landing…'
          : 'Walk through the middle doorway to fly';
  else if (elapsed < 7)
    hint = mobile
      ? 'Move with the stick  ·  Drag to look  ·  Hold to bounce'
      : 'WASD   Walk     ·     Drag   Look around     ·     Space   Jump or hold to bounce';
  else if (elapsed < 15) hint = 'Follow your sister past the cottage to Lantern Lake';
  if ($('location').textContent !== location) $('location').textContent = location;
  if (mode !== 'play') hint = '';
  if ($('hint').textContent !== hint) $('hint').textContent = hint;
}
function paint(d) {
  cameraFollow(d);
  climate();
  labels();
  water.value = time;
  breeze.value = time;
  const flying = vehicleState === 'flying';
  for (const a of people) {
    const p = a.root.position.set(a.x, a.y, a.z);
    a.root.rotation.y = a.yaw;
    const dir = camera.position.clone().sub(V(player.x, player.y + 0.86, player.z));
    const along =
      p
        .clone()
        .sub(V(player.x, player.y, player.z))
        .dot(dir) / dir.lengthSq();
    const occludes =
      along > 0 &&
      along < 1.32 &&
      p.distanceTo(V(player.x, player.y, player.z).addScaledVector(dir, along)) < (a.giant ? 1.79 : 0.48);
    a.root.visible =
      !flying &&
      (a === player
        ? currentDist > 0.47
        : !occludes && !(a.giant && !atSummit && abs(a.x + 7) < 5.8 && abs(a.z + 7) < 4.5));
    feet(a);
    poseActor(
      a,
      time,
      clamp(a.speed / 3.32),
      a.phase,
      smooth(a.jump * 3),
      a === player && (a.jump > 0.01 || storm > 0.48),
    );
  }
  for (const m of moths) {
    m.root.visible = !m.taken && hypot(player.x - m.x, player.z - m.z) < 34;
    if (!m.root.visible) continue;
    m.root.position.y = m.y + 0.14 * sin(time * 2.1 + m.x);
    m.root.rotation.y = camYaw + sin(time + m.z) * 0.45;
    m.wings[0].rotation.y = 0.95 * sin(time * 10);
    m.wings[1].rotation.y = -m.wings[0].rotation.y;
  }
  renderer.render(scene, camera);
}
function resize() {
  const w = innerWidth,
    h = innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(min(devicePixelRatio, 1.65, 2000 / w) * quality);
  renderer.setSize(w, h, false);
}
function clearInput() {
  keys.clear();
  held = false;
  press = 0;
  drag = stickId = null;
  stickX = stickY = 0;
  $('stick').firstElementChild.style.transform = '';
}
function play() {
  if (!window.done) return;
  mode = 'play';
  $('title').hidden = $('menu').hidden = true;
  $('hud').hidden = $('touch').hidden = false;
  document.activeElement.blur();
  audioStart();
}
function pause() {
  if (mode !== 'play') return;
  clearInput();
  mode = 'paused';
  music.pause();
  ac?.suspend();
  $('menu').hidden = false;
  $('hud').hidden = $('touch').hidden = true;
  $('hint').textContent = '';
}
$('start').onclick = play;
$('resume').onclick = play;
$('reset').onclick = () => {
  home();
  play();
};
$('pause').onclick = pause;
$('sound').onclick = () => {
  muted = !muted;
  $('sound').blur();
  $('waves').setAttribute('d', muted ? 'M16 9l6 6m0-6-6 6' : 'M16 9q3 3 0 6M19 6q6 6 0 12');
  $('sound').setAttribute('aria-pressed', !muted);
  $('sound').setAttribute('aria-label', muted ? 'Enable sound' : 'Mute sound');
  if (muted) {
    music.pause();
    ac?.suspend();
  } else audioStart();
};
onkeydown = (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  if (e.code === 'Escape') {
    if (mode === 'play') pause();
    else if (mode === 'paused') play();
    return;
  }
  if (e.target.tagName === 'BUTTON' && ['Space', 'Enter'].includes(e.code)) return;
  if (!/^(Key[WASD]|Arrow(Up|Down|Right|Left)|Enter|Space)$/.test(e.code)) return;
  e.preventDefault();
  if (mode !== 'play') {
    play();
    return;
  }
  keys.add(e.code);
  if (e.code === 'Space') {
    held = true;
    press = 0.18;
  }
};
onkeyup = (e) => {
  keys.delete(e.code);
  if (e.code === 'Space') held = false;
};
onblur = pause;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
canvas.onpointerdown = (e) => {
  if (mode === 'play') {
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }
};
canvas.onpointermove = (e) => {
  if (e.pointerId !== drag?.id) return;
  camYaw -= (e.clientX - drag.x) * 0.0066;
  pitch = clamp(pitch + (e.clientY - drag.y) * 0.004, -0.21, 1.12);
  drag.x = e.clientX;
  drag.y = e.clientY;
};
canvas.onlostpointercapture = () => (drag = null);
canvas.onwheel = (e) => {
  dist = clamp(dist + e.deltaY * 0.003, 1.72, 7.3);
};
canvas.oncontextmenu = (e) => e.preventDefault();
const stick = $('stick'),
  jumpButton = document.querySelector('[data-action="jump"]');
stick.onpointerdown = (e) => {
  stickId = e.pointerId;
  stick.setPointerCapture(stickId);
  stick.onpointermove(e);
};
stick.onpointermove = (e) => {
  if (stickId !== e.pointerId) return;
  const r = stick.getBoundingClientRect(),
    x = e.clientX - r.x - r.width / 2,
    z = e.clientY - r.y - r.height / 2,
    len = max(31, hypot(x, z));
  stickX = x / len;
  stickY = z / len;
  stick.firstElementChild.style.transform = 'translate(' + stickX * 31 + 'px,' + stickY * 31 + 'px)';
};
stick.onlostpointercapture = () => {
  stickId = null;
  stickX = stickY = 0;
  stick.firstElementChild.style.transform = '';
};
jumpButton.onpointerdown = (e) => {
  jumpButton.setPointerCapture(e.pointerId);
  held = true;
  press = 0.2;
};
jumpButton.onlostpointercapture = () => (held = false);
let last = 0,
  slow = 0;
function frame(now) {
  const d = min(0.12, max(0, (now - last) * 0.001));
  last = now;
  if (mode !== 'paused') {
    time += d;
    if (mode === 'play') {
      if (d > 0.038) slow++;
      else slow = max(0, slow - 1);
      if (slow > 35 && quality > 0.7) {
        quality *= 0.83;
        slow = 0;
        resize();
      }
      for (let t = d; t > 0; t -= 1 / 90) tick(min(t, 1 / 90));
    }
    paint(d);
  }
  requestAnimationFrame(frame);
}
async function init() {
  renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  await loadArt();
  light();
  landscape();
  bus = makeBus();
  player = character(sisterModel(false), 0, 10, PI);
  friend = character(sisterModel(true), -1.54, 8.22, 0.32);
  bear = character(moonSpirit(), 2.45, 5.55, -0.45);
  populate();
  resize();
  paint(0.016);
  addEventListener('resize', () => {
    resize();
    paint(0.016);
  });
  $('start').disabled = false;
  $('start').firstElementChild.textContent = 'Begin walk';
  window.done = true;
  requestAnimationFrame(frame);
}
init().catch((e) => {
  console.error(e);
  $('start').textContent = 'Use a browser with WebGL 2 enabled';
});
