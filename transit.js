'use strict';
const station = V(16, 0, -20),
  summit = V(islandX, skyY, islandZ - 8);
let bus,
  vehicleState = 'away',
  flightTime = 0,
  atSummit = false,
  callTime = 0;
function makeBus() {
  const root = group(scene),
    glass = new T.MeshBasicMaterial({ color: 0xffda80 }),
    brass = 0xdfa746;
  const teal = 0x176566;
  box(root, wood, 0, 0.124, 0, 7, 0.24, 3.6);
  box(root, teal, 0, 3.03, 0, 7.18, 0.22, 3.79);
  for (const s of [-1, 1]) {
    for (const z of [-1.74, 1.74]) {
      const flank = group(root, s * 2.21, 0, z);
      box(flank, teal, 0, 0.66, 0, 2.56, 1.09, 0.11);
      box(flank, glass, 0, 1.97, 0, 2.48, 1.55, 0.056);
      for (let j = -1; j <= 1; j++) box(flank, brass, j * 1.232, 1.59, 0, 0.087, 2.86, 0.151);
      for (const h of [0.23, 1.19, 2.74]) box(flank, brass, 0, h, 0, 2.5, 0.084, 0.13);
    }
    box(root, teal, s * 3.42, 1.55, 0, 0.16, 2.79, 3.4);
    const nose = group(root, s * 3.54, 1.48, 0);
    nose.rotation.y = s * PI * 0.5;
    for (let i = -1; i <= 1; i++) {
      box(nose, glass, i, 0.41, 0, 0.87, 1.35, 0.08);
      box(nose, brass, i, -0.31, 0.06, 0.94, 0.08, 0.08);
    }
    for (const i of [-1, 1]) {
      box(nose, brass, i * 1.61, 0.03, 0, 0.081, 2.73, 0.092);
      lamp(nose, i * 1.21, -0.72, 0.26, 0.87);
    }
    for (const h of [-1.11, 1.23]) box(nose, brass, 0, h, 0, 3.4, 0.09, 0.1);
    for (const z of [-1, 1])
      for (let i = -1; i <= 1; i++)
        ball(root, brass, s * 2.19 + i * 0.65, 0.61, z * 1.827, 0.056, 0.21, 0.043).rotation.z = 0.75;

    box(root, 0x4a8969, s * 2.86, 0.64, 0, 0.88, 0.77, 3.34);
    box(root, 0x326f61, s * 3.21, 1.43, 0, 0.22, 1.1, 3.34);
    for (let j = -1; j <= 1; j++) lamp(root, s * 1.63, 2.47, 1.34 * j, 0.69);
    for (const z of [-1.43, 1.43]) beam(root, brass, [s * 2.6, 3, z], [s * 1.78, 4.5, z * 0.42], 0.06);
  }
  // The silk moth carries a single cabin on four brass stays.
  ball(root, 0xffe3ad, 0, 4.72, 0, 3.68, 1.06, 1.22);
  ball(root, ivory, 2.933, 4.93, 0, 1.29, 1.34, 1.39);
  const wings = [];
  for (const s of [-1, 1]) {
    ball(root, ink, 3.72, 5.15, 0.94 * s, 0.39, 0.49, 0.34);
    ball(root, ivory, 3.97, 5.33, 1.126 * s, 0.12);
    line(
      root,
      brass,
      [
        [3.11, 5.75, 0.4 * s],
        [3.41, 6.7, 0.7 * s],
        [4.66, 7.23, 1.14 * s],
      ],
      0.059,
    );
    for (let i = 0; i < 10; i++)
      beam(
        root,
        brass,
        [3.41 + i * 0.123, 6.7 + i * 0.054, s * (0.7 + 0.044 * i)],
        [3.26 + i * 0.14, 7.15 + i * 0.044, s * (0.73 + 0.044 * i)],
        0.034,
      );
    const wing = group(root, 0, 5.31, s * 0.37);
    wings.push(wing);
    for (let j = 0; j < 2; j++) {
      const w = group(wing, j ? 1.28 : -1.26, 0, s * (j ? 3.7 : 2.65));
      w.rotation.y = s * (j ? 0.25 : -0.41);
      w.scale.set(j ? 1 : 0.83, 1, j ? 1 : 0.68);
      ball(w, brass, 0, 0, 0, 1.87, 0.137, 4.34);
      ball(w, 0x69d5c3, 0, 0, 0, 1.79, 0.164, 4.22);
      for (let k of [-1, 1]) {
        ball(w, brass, 0, 0.14 * k, 1.68 * s, 0.58, 0.037, 0.75);
        ball(w, 0x388e9c, 0, 0.17 * k, 1.68 * s, 0.439, 0.034, 0.593);
        ball(w, ivory, 0, 0.196 * k, 1.68 * s, 0.233, 0.03, 0.315);
      }
    }
  }
  root.position.copy(station);
  root.visible = false;
  return { root, wings };
}
function animateBus(d) {
  const near = hypot(player.x - 16, player.z + 15) < 7;
  if (vehicleState === 'away' && near) {
    callTime += d;
    if (callTime >= 3.8 || player.landed) {
      vehicleState = 'landing';
      flightTime = 0;
      bus.root.visible = true;
      fx('bell');
    }
  }
  for (let i = 0; i < 2; i++)
    bus.wings[i].rotation.x =
      (i ? -1 : 1) * (0.66 + 0.32 * sin(time * (vehicleState === 'docked' ? 1.8 : 4.1)));
  if (vehicleState === 'landing') {
    flightTime += d;
    const u = 1 - smooth(flightTime / 4.8);
    bus.root.position.copy(station).add(V(-31 * u, 18 * u, 0));
    if (!u) vehicleState = 'docked';
  }
  if (vehicleState === 'docked') {
    const dest = atSummit ? summit : station;
    if (abs(player.x - dest.x) < 0.83 && abs(player.z - dest.z) < 0.86) {
      vehicleState = 'flying';
      flightTime = 0;
      fx('bell');
    }
  }
  if (vehicleState === 'flying') {
    flightTime += d;
    const a = atSummit ? summit : station,
      b = atSummit ? station : summit,
      u = clamp(flightTime / 11);
    bus.root.position.copy(a).lerp(b, smooth(u));
    bus.root.position.y += sin(PI * u) * 24;
    const v = bus.root.position;
    player.x = v.x;
    player.z = v.z;
    player.y = v.y + 0.244;
    player.vy = 0;
    player.jump = 0;
    player.speed = 0;
    if (u === 1) {
      vehicleState = 'docked';
      atSummit = !atSummit;
      flightTime = 0;
      player.z += 2.68;
      player.y = b.y;
      player.yaw = 0;
      camYaw = PI;
      fx('bell');
      resetFriends();
    }
  }
}
