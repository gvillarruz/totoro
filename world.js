'use strict';
const T = THREE,
  { PI, sin, cos, hypot, abs, max, min, sqrt, pow } = Math,
  tau = 2 * PI;
const $ = (id) => document.getElementById(id),
  V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const clamp = (x, l = 0, h = 1) => max(l, min(x, h)),
  blend = (a, b, t) => a + (b - a) * t;
const smooth = (t) => ((t = clamp(t)), t * t * (3 - 2 * t));
let seed = 37461;
function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
  return (seed >>> 0) / 4294967296;
}
const range = (a, b) => blend(a, b, rand()),
  pick = (a) => a[Math.floor(rand() * a.length)];
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(57, 1, 0.045, 460);
const materials = new Map(),
  tex = {},
  solid = [],
  statics = new T.Group(),
  white = new T.MeshLambertMaterial();
const cube = new T.BoxGeometry(),
  globe = new T.SphereGeometry(1, 20, 14),
  cylinder = new T.CylinderGeometry(1, 1, 1, 12);
const disk = new T.PlaneGeometry(),
  coarse = new T.SphereGeometry(1, 8, 6);
function mat(c) {
  if (c.isMaterial) return c;
  if (!materials.has(c)) materials.set(c, new T.MeshLambertMaterial({ color: c }));
  return materials.get(c);
}
function add(p, o, x, y, z) {
  o.position.set(x, y, z);
  p.add(o);
  return o;
}
function group(p, x = 0, y = 0, z = 0) {
  return add(p, new T.Group(), x, y, z);
}
function mesh(p, geo, c, x, y, z, w = 1, h = 1, d = 1) {
  const m = add(p, new T.Mesh(geo, mat(c)), x, y, z);
  m.scale.set(w, h, d);
  m.castShadow = m.receiveShadow = true;
  return m;
}
const box = (p, c, x, y, z, w, h, d) => mesh(p, cube, c, x, y, z, w, h, d);
const ball = (p, c, x, y, z, w, h = w, d = w) => mesh(p, globe, c, x, y, z, w, h, d);
const rock = (p, c, x, y, z, w, h, d) => mesh(p, coarse, c, x, y, z, w, h, d);
const pole = (p, c, x, y, z, r, h) => mesh(p, cylinder, c, x, y, z, r, h, r);
function beam(p, c, a, b, r) {
  let A = V(...a),
    B = V(...b),
    center = A.clone().lerp(B, 0.5);
  const m = pole(p, c, ...center.toArray(), r, A.distanceTo(B));
  m.quaternion.setFromUnitVectors(V(0, 1, 0), B.sub(A).normalize());
  return m;
}
function line(p, c, a, r) {
  return mesh(
    p,
    new T.TubeGeometry(new T.CatmullRomCurve3(a.map((v) => V(...v))), a.length * 3, r, 6),
    c,
    0,
    0,
    0,
  );
}
function obstacle(x, z, w, d, base, high) {
  solid.push({ x, z, w: w / 2, d: d / 2, base, high });
}
// Put repeated geometry into spatial batches to cull distant vegetation.
function bake(root) {
  const buckets = new Map();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh) return;
    const single =
      !o.material.map && o.material.type === 'MeshLambertMaterial' && o.material.side === T.FrontSide;
    const m = single ? white : o.material;
    const [x, , z] = o.matrixWorld.elements.slice(12);
    const cell = o.geometry === disk ? [Math.floor((x + 16) / 40), Math.floor((z + 16) / 40)] : [];
    const id = [o.geometry.id, m.id, o.castShadow, ...cell].join('/');
    if (!buckets.has(id)) buckets.set(id, { m, parts: [], single });
    buckets.get(id).parts.push(o);
  });
  for (const { m, parts, single } of buckets.values()) {
    const o = parts[0],
      b = new T.InstancedMesh(o.geometry, m, parts.length);
    parts.forEach((p, i) => {
      b.setMatrixAt(i, p.matrixWorld);
      if (single) b.setColorAt(i, p.material.color);
    });
    b.castShadow = o.castShadow;
    b.receiveShadow = true;
    scene.add(b);
  }
  root.clear();
}
function texture(image, x = 0, y = 0, w = image.width, h = image.height) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d').drawImage(image, x, y, w, h, 0, 0, w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
async function loadArt() {
  await Promise.all(
    ['botanical', 'materials', 'sky', 'detail'].map(async (name) => {
      const img = new Image();
      img.src = window.pack?.[name] || 'art/' + name + '.webp';
      await img.decode();
      if (name === 'sky') {
        tex.sky = texture(img);
        tex.sky.wrapS = T.MirroredRepeatWrapping;
        return;
      }
      const ids =
        name === 'detail'
          ? ['bark', 'stone', 'glass', 'straw']
          : name === 'botanical'
            ? ['leaves', 'shade', 'flowers', 'bush']
            : ['grass', 'sand', 'timber', 'tiles'];
      ids.forEach((id, i) => {
        tex[id] = texture(img, 627 * (i % 2) + 4, 627 * (i >> 1) + 4, 619, 619);
      });
    }),
  );
}
const breeze = { value: 0 };
let bark, stone, glass, straw, sun, sky, water, wood, tiles, foliage, glow, skyLight;
const cedar = 0x634032,
  trim = 0x34635d,
  wall = 0xffe8bc,
  slate = 0x394c52,
  red = 0xb93c24;
function windMaterial(material) {
  material.onBeforeCompile = (s) => {
    s.uniforms.breeze = breeze;
    s.vertexShader =
      'uniform float breeze;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
 #include <begin_vertex>
 #ifdef USE_INSTANCING
 float wave=sin(1.6*breeze+instanceMatrix[3].x*.71+instanceMatrix[3].z*.48);
 transformed.x+=(position.y+.5)*(.045*wave+.022*sin(breeze*3.1+instanceMatrix[3].x));
 #else
 transformed.x+=.032*sin(breeze*2.+position.x*.62+position.z*.96);
 #endif
 `,
      );
  };
}
function light() {
  scene.background = new T.Color(0xa5e7ff);
  scene.fog = new T.Fog(0xb1e2f1, 20, 128);
  skyLight = new T.HemisphereLight(0xfffaff, 0xffe1bc, 1.62);
  scene.add(skyLight);
  sun = new T.DirectionalLight(0xfff2cf, 1.95);
  scene.add(sun, sun.target);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 1, far: 119 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.normalBias = 0.026;
  sun.shadow.bias = -0.00032;
  const geo = new T.SphereGeometry(350, 80, 26),
    uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, uv.getX(i) * 2 + 0.42, clamp((uv.getY(i) - 0.47) * 3.2, 0.003, 0.998));
  sky = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({ map: tex.sky, side: T.BackSide, fog: false, depthWrite: false }),
  );
  sky.material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <map_fragment>',
      '#include <map_fragment>\ndiffuseColor.rgb=mix(vec3(.44,.77,.88),diffuseColor.rgb,smoothstep(.009,.179,vMapUv.y));',
    );
  };
  sky.renderOrder = -20;
  scene.add(sky);
  glow = new T.MeshBasicMaterial({ color: 0xffe290 });
  tex.tiles.repeat.set(2, 1);
  tex.bark.repeat.set(1, 2);
  bark = new T.MeshLambertMaterial({ map: tex.bark });
  stone = new T.MeshLambertMaterial({ map: tex.stone });
  glass = new T.MeshLambertMaterial({ map: tex.glass });
  straw = new T.MeshLambertMaterial({ map: tex.straw });
  wood = new T.MeshLambertMaterial({ map: tex.timber, color: 0xdfc9b2 });
  tiles = new T.MeshLambertMaterial({ map: tex.tiles });
  foliage = ['leaves', 'shade', 'flowers', 'bush'].map(
    (n, i) =>
      new T.MeshBasicMaterial({
        map: tex[n],
        alphaTest: 0.42,
        side: T.DoubleSide,
        color: i === 2 ? 0xfaffeb : 0xffffff,
      }),
  );
}
const roads = [
  [
    [-5, 75],
    [5, 50],
    [-3, 24],
    [0, 10],
    [-1, 3],
    [5, -6],
    [7, -19],
    [1, -34],
    [0, -46],
    [0, -59],
    [-8, -77],
  ],
  [
    [-1, 3],
    [-7, 1],
    [-7, -5],
  ],
  [
    [-1, 3],
    [-17, 6],
    [-37, 13],
    [-53, 9],
    [-69, 17],
    [-84, 46],
  ],
  [
    [5, -6],
    [11, -10],
    [16, -14],
    [16, -20],
  ],
  [
    [7, -19],
    [-7, -24],
    [-21, -21],
    [-37, -16],
    [-45, -6],
    [-37, 13],
  ],
  [
    [0, -59],
    [24, -70],
    [47, -64],
    [70, -44],
    [76, -14],
    [68, 14],
    [42, 20],
    [16, 22],
    [-3, 24],
  ],
  [
    [0, -59],
    [-28, -55],
    [-50, -61],
    [-74, -53],
  ],
];
function pathDist(x, z) {
  let best = 1e8;
  for (const path of roads)
    for (let i = 1; i < path.length; i++) {
      const [a, b] = path[i - 1],
        dx = path[i][0] - a,
        dz = path[i][1] - b;
      const t = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz));
      best = min(best, (x - a - dx * t) ** 2 + (z - b - dz * t) ** 2);
    }
  return sqrt(best);
}
const river = (x) => -46 + 3 * sin(x * 0.075),
  lake = (x, z) => hypot(x - 43, (z + 20) * 0.89);
const wet = (x, z) => min(lake(x, z) - 21, abs(z - river(x)) - 3.4 + max(0, -58 - x));
function ground(x, z) {
  let d = hypot(x, z);
  let hills =
    (1.6 * sin(x / 13) * cos(z / 9) + 0.75 * sin((x + z) / 6) + 0.3 * cos(x / 3)) * smooth((d - 23) / 35);
  hills +=
    8 * smooth((d - 64) / 40) +
    13 * smooth((d - 99) / 36) * (1 + sin(x * 0.14) * 0.4 + cos(z * 0.12) * 0.3);
  hills *= smooth(max(abs(x + 36) - 20, abs(z - 3) - 14) / 6);
  hills *= smooth((hypot(x + 8, z + 77) - 8) / 8) * smooth((hypot(x - 16, z + 18) - 8) / 7);
  hills *= smooth((abs(x) - 2) / 5 + max(0, abs(z + 46) - 8) / 8);
  return blend(-1.43, hills, smooth((wet(x, z) + 2) / 4));
}
const skyY = 34;
function floorAt(x, z) {
  if (abs(x) <= 1.98 && abs(z + 46) <= 6) return 0.07 + 1.17 * cos(((z + 46) * PI) / 12);
  if (abs(x + 7) <= 5.68 && z <= -2 && z >= -10.9) return 0.24;
  return max(-0.54, ground(x, z));
}
function terrain() {
  const geom = new T.PlaneGeometry(300, 300, 310, 310);
  geom.rotateX(-PI / 2);
  const pts = geom.attributes.position,
    weights = [];
  for (let i = 0; i < pts.count; i++) {
    const x = pts.getX(i),
      z = pts.getZ(i),
      h = ground(x, z);
    pts.setY(i, h);
    const d = pathDist(x, z),
      shore = wet(x, z);
    weights.push(
      max(1 - smooth((d - 1.13 + range(-0.34, 0.34)) / 0.76), 1 - smooth((shore - 0.1) / 1.7)),
      0.9 + 0.08 * cos(x * 0.64 + sin(z)) + 0.08 * sin(z * 0.84 + x * 0.95) + range(-0.055, 0.055),
    );
  }
  geom.setAttribute('mixing', new T.Float32BufferAttribute(weights, 2));
  geom.computeVertexNormals();
  const m = new T.MeshLambertMaterial({ map: tex.grass });
  m.onBeforeCompile = (s) => {
    s.uniforms.dirt = { value: tex.sand };
    s.vertexShader =
      'attribute vec2 mixing; varying vec2 vBlend;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBlend=mixing;');
    s.fragmentShader =
      'uniform sampler2D dirt; varying vec2 vBlend;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
 vec2 uv=vMapUv*56.;vec4 green=texture2D(map,uv);vec4 path=texture2D(dirt,uv*.73);
 float dirtAmount=smoothstep(.20,.78,vBlend.x+.55*(green.r-.4));
 diffuseColor.rgb*=vBlend.y*mix(green.rgb*vec3(.86,.95,1.),path.rgb,dirtAmount);`,
      );
  };
  const land = new T.Mesh(geom, m);
  land.receiveShadow = true;
  scene.add(land);
  const surface = new T.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.91 });
  water = { value: 0 };
  surface.onBeforeCompile = (s) => {
    s.uniforms.phase = water;
    s.vertexShader =
      'varying vec2 coords;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncoords=position.xy;');
    s.fragmentShader =
      'uniform float phase; varying vec2 coords;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
 vec2 p=coords; float w=sin(p.x*3.+p.y*6.+phase*1.2)+sin(p.y*13.-phase*1.6+sin(p.x*5.));
 float shine=smoothstep(1.75,2.,w);
 diffuseColor.rgb=mix(vec3(.028,.35,.43),vec3(.39,.76,.84),clamp(.32+w*.12+.2*sin(p.x*.4+p.y*.25),0.,1.))+shine*.49;`,
      );
  };
  const lakeSurface = new T.Mesh(new T.PlaneGeometry(295, 295), surface);
  lakeSurface.rotation.x = -PI / 2;
  lakeSurface.position.y = -0.4;
  scene.add(lakeSurface);
}
function leaves(i, x, y, z, w, h, angle, tilt = 0) {
  const m = mesh(statics, disk, foliage[i], x, y, z, w, h, 1);
  m.rotation.order = 'YXZ';
  m.rotation.set(tilt, angle, 0);
  m.castShadow = i < 2;
  return m;
}
function patch(x, z, i = 2, s = 1, y = ground(x, z)) {
  const a = rand() * PI;
  const h = s * (i === 3 ? 1.04 : 0.68);
  for (let j = 0; j < 2; j++) leaves(i, x, y + h * 0.45, z, s, h, a + (j * PI) / 2, -0.09);
}
function tree(x, z, s = 1) {
  const y = ground(x, z),
    p = statics,
    h = s * 5.5,
    r = s * 0.32,
    c = bark;
  obstacle(x, z, r * 1.7, r * 1.7, y, y + h);
  pole(p, c, x, y + h * 0.42, z, r, h * 0.91);
  const nearby = hypot(x, z) < 45;
  for (let i = 0; i < (nearby ? 6 : 3); i++) {
    const a = i * 2.4,
      dx = sin(a) * s * range(1.2, 2.4),
      dz = cos(a) * s * range(1.2, 2.4),
      dy = y + h * range(0.76, 1.14);
    beam(p, c, [x, y + h * 0.46, z], [x + dx, dy, z + dz], r * 0.45);
    if (nearby) beam(p, c, [x, y + s * 0.87, z], [x + dx * 0.59, y - 0.1, z + dz * 0.59], r * 0.48);
    for (let j = 0; j < 2; j++)
      leaves(dy < y + h ? 1 : 0, x + dx, dy, z + dz, 5 * s, 4.5 * s, a + j * 1.57, -0.38);
  }
  for (let j = 0; j < 3; j++) leaves(0, x, y + 1.32 * h, z, s * 6.1, s * 4.7, j * 1.05, -0.27);
}
function roof(p, x, y, z, w, d, rise, matRoof = tiles) {
  const l = hypot(d / 2, rise),
    angle = Math.atan2(rise, d / 2);
  for (const sign of [-1, 1]) {
    const b = box(p, matRoof, x, y + rise / 2, z + (sign * d) / 4, w, 0.18, l);
    b.rotation.x = sign * angle;
    box(p, cedar, x, y - 0.11, z + sign * d * 0.5, w, 0.19, 0.17);
    for (let i = -w / 2; i < w / 2; i += 0.44)
      box(p, cedar, x + i, y - 0.16, z + sign * (d / 2 - 0.3), 0.082, 0.13, 0.62).rotation.x = sign * angle;
  }
  beam(p, cedar, [x - w * 0.5, y + rise, z], [x + w * 0.5, y + rise, z], 0.16);
  for (let j = 0; j < 12; j++)
    box(
      p,
      wall,
      x,
      y + (rise * (j + 0.5)) / 12,
      z,
      w - 1.28,
      rise / 12 + 0.01,
      d * (1 - (j + 1) / 12) * 0.84,
    );
}
function lamp(p, x, y, z, s = 1) {
  const a = group(p, x, y, z);
  a.scale.setScalar(s);
  pole(a, slate, 0, 0.38, 0, 0.023, 0.44);
  ball(a, glow, 0, 0, 0, 0.22, 0.32, 0.22);
  for (const b of [-1, 1]) pole(a, cedar, 0, b * 0.29, 0, 0.144, 0.065);
  for (let i = -3; i <= 3; i++) pole(a, 0xea9634, 0, i * 0.064, 0, 0.224 * sqrt(1 - (i * 0.2) ** 2), 0.009);
}
function windows(p, x, y, z, w, h) {
  box(p, trim, x, y, z, w + 0.13, h + 0.14, 0.12);
  box(p, glass, x, y, z + 0.06, w, h, 0.05);
  for (let i = -2; i <= 2; i++) box(p, cedar, x + (i * w) / 4, y, z + 0.107, 0.047, h, 0.07);
  for (let j = -1; j <= 1; j++) box(p, cedar, x, y + (j * h) / 4, z + 0.108, w, 0.048, 0.07);
  box(p, trim, x, y - h / 2 - 0.05, z, w + 0.24, 0.14, 0.29);
}
function cottage() {
  const p = group(statics, -7, 0, -7);
  function wallPart(x, z, w, d) {
    box(p, wall, x, 1.56, z, w, 2.8, d);
    box(p, wood, x, 0.6, z, w + 0.055, 0.86, d + 0.055);
    obstacle(x - 7, z - 7, w, d, 0, 3.22);
  }
  wallPart(0, -3.7, 11, 0.18);
  for (const k of [-1, 1]) {
    wallPart(k * 5.4, 0, 0.18, 7.4);
    wallPart(k * 3.28, 3.7, 4.44, 0.18);
    windows(p, k * 3.24, 1.78, 3.84, 3.64, 1.45);
    for (let j = -3; j <= 3; j += 2) {
      const side = group(p, k * 5.51, 1.74, j * 0.88);
      side.rotation.y = (k * PI) / 2;
      windows(side, 0, 0, 0, 1.43, 1.5);
    }
    for (let j = 0; j <= 4; j++) box(p, cedar, k * (1.08 + j * 1.086), 1.5, 3.83, 0.12, 2.95, 0.19);
  }
  box(p, wood, 0, 0.086, 0.43, 11.32, 0.3, 9.18);
  box(p, cedar, 0, 2.97, 0.3, 11.45, 0.19, 8.5);
  box(p, wall, -0.55, 4.08, -0.45, 9.62, 2.35, 6.52);
  roof(p, -0.55, 5.14, -0.45, 11.05, 8.4, 2.04);
  box(p, stone, 2.9, 6.42, -1.86, 0.8, 2.55, 0.8);
  box(p, 0x6d544d, 2.9, 7.68, -1.86, 0.93, 0.22, 0.93);
  for (let i = -4; i <= 4; i += 2) windows(p, i - 0.55, 4.15, 2.86, 1.72, 1.31);
  box(p, tiles, 0, 3.15, 4.08, 12, 0.14, 2.86).rotation.x = 0.28;
  box(p, trim, 0, 2.75, 5.43, 12, 0.19, 0.16);
  for (let i = -5; i <= 5; i += 2.5) if (i !== 0) box(p, cedar, i, 1.43, 4.85, 0.146, 2.69, 0.146);
  for (let k of [-1, 1]) lamp(p, k * 1.26, 2.16, 4.85, 0.89);
  // Tatami, low table, tea service, bookshelves and a hanging lamp.
  for (let i = -2; i <= 2; i++)
    for (let j = -1; j <= 1; j++) box(p, straw, j * 3.46, 0.245, i * 1.41, 3.42, 0.025, 1.37);
  box(p, wood, 0, 0.68, -0.55, 2.25, 0.13, 1.14);
  obstacle(-7, -7.55, 2.18, 1.12, 0, 0.75);
  for (let i of [-1, 1]) {
    for (let j of [-1, 1]) box(p, cedar, i * 0.88, 0.43, j * 0.4 - 0.55, 0.11, 0.42, 0.11);
    rock(p, 0x416172, i * 1.58, 0.31, -0.53, 0.45, 0.078, 0.39);
    pole(p, 0xfaf1d4, i * 0.5, 0.83, -0.44, 0.089, 0.18);
  }
  ball(p, trim, 0, 0.9, -0.64, 0.2, 0.17, 0.19);
  pole(p, 0xe3c27b, 0, 1.06, -0.64, 0.1, 0.04);
  lamp(p, 0, 2.28, 0, 1.47);
  for (let side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const b = group(p, side * 5.26, 1.57, i * 2.13 - 2.13);
      b.rotation.y = (-side * PI) / 2;
      windows(b, 0, 0, 0, 1.88, 1.57);
    }
    box(p, wood, side * 2.67, 2.72, 0, 0.26, 0.26, 7.52);
  }
  box(p, wood, 0, 2.71, -1.8, 10.88, 0.27, 0.25);
  box(p, cedar, 0, 1.69, -3.59, 1.62, 1.99, 0.06);
  box(p, glass, 0, 1.69, -3.55, 1.45, 1.79, 0.04);
  lamp(p, -1.18, 1.98, -3.32, 1.21);
  lamp(p, 1.18, 1.98, -3.32, 1.21);
  for (let side of [-1, 1]) {
    const a = group(p, 3.3 * side, 0, -3.22);
    box(a, cedar, 0, 1.34, 0, 3.2, 2.2, 0.34);
    obstacle(-7 + side * 3.3, -10.12, 3.3, 0.6, 0, 2.5);
    for (let j = 0; j < 4; j++) {
      box(a, wood, 0, 0.26 + j * 0.55, 0.13, 3.32, 0.08, 0.49);
      for (let i = 0; i < 17; i++)
        box(
          a,
          pick([slate, trim, red, 0xba9149, 0xf0d7ac]),
          -1.44 + i * 0.18,
          0.49 + j * 0.55,
          0.21,
          0.15,
          range(0.26, 0.46),
          0.23,
        );
    }
  }
  for (let k of [-1, 1])
    for (let i = 0; i < 12; i++) {
      const z = -0.5 + rand() * 0.18,
        x = k * (1.45 + i * 0.43);
      rock(p, pick([0x68766a, 0xa3a492, 0x919682]), x, 0.188, z, 0.35, 0.28, 0.36);
      patch(x - 7, -1.25 + range(-0.27, 0.27), 3, range(0.85, 1.3));
    }
  // Clothesline and the well.
  for (const x of [-9, -6.3]) pole(p, cedar, x, 1, -0.1, 0.045, 2.1);
  beam(p, slate, [-9, 2, -0.1], [-6.3, 2, -0.1], 0.018);
  for (let i = 0; i < 3; i++)
    box(p, [0xeaffff, 0xf3b197, 0xffffed][i], -8.53 + i * 0.8, 1.55, -0.1, 0.7, 0.92, 0.04);
  const well = group(p, 4.32, 0, 8.35);
  pole(well, stone, 0, 0.42, 0, 0.75, 0.84);
  pole(well, 0x294d54, 0, 0.846, 0, 0.59, 0.025);
  for (const k of [-1, 1]) pole(well, cedar, k * 0.59, 1.42, 0, 0.07, 1.48);
  roof(well, 0, 2.12, 0, 1.96, 1.52, 0.52);
  pole(well, cedar, 0, 1.71, 0, 0.023, 0.7);
  pole(well, wood, 0, 1.24, 0, 0.17, 0.25);
  obstacle(-2.68, 1.35, 1.35, 1.28, 0, 2.5);
}
function bridge() {
  for (let i = 0; i <= 30; i++) {
    const z = -52 + i * 0.4,
      y = floorAt(0, z);
    box(statics, wood, 0, y - 0.102, z, 3.9, 0.2, 0.425);
    for (let k of [-1, 1]) {
      if (i % 5 === 0) {
        box(statics, red, k * 1.84, y + 0.42, z, 0.16, 1.06, 0.16);
        ball(statics, 0xe8b352, k * 1.84, y + 1, z, 0.114);
        obstacle(k * 1.84, z, 0.16, 0.16, y, y + 1);
      }
      if (i < 30)
        for (let offset of [0.45, 0.83])
          beam(
            statics,
            red,
            [k * 1.84, y + offset, z],
            [k * 1.84, floorAt(0, z + 0.4) + offset, z + 0.4],
            0.068,
          );
    }
  }
  for (let k of [-1, 1]) obstacle(1.84 * k, -46, 0.1, 11.8, -1, 2);
}
function places() {
  cottage();
  bridge();
  const p = statics;
  const shrine = group(p, -8, 0, -77);
  box(shrine, wood, 0, 1.76, 0, 7, 3.94, 4);
  roof(shrine, 0, 3.68, 0, 9, 6.3, 1.96, slate);
  obstacle(-8, -77, 7, 4, -1, 5);
  for (let k of [-1, 1]) {
    windows(shrine, k * 2, 1.9, 2.08, 1.9, 1.45);
    lamp(shrine, k * 2.9, 2.5, 2.62, 1.21);
    pole(shrine, red, k * 2.34, 2.37, 6, 0.205, 5.2);
    obstacle(-8 + k * 2.34, -71, 0.42, 0.42, -1, 5);
  }
  box(shrine, red, 0, 3.82, 6, 6.62, 0.3, 0.29);
  box(shrine, red, 0, 4.91, 6, 7.06, 0.33, 0.54);
  box(shrine, slate, 0, 5.14, 6, 7.4, 0.18, 0.66);
  const stop = group(p, 12, 0, -15);
  roof(stop, 0, 3, 0, 4.32, 3.65, 1.06, slate);
  for (let k of [-1, 1])
    for (let j of [-1, 1]) {
      box(stop, cedar, k * 1.6, 1.41, j * 1.29, 0.14, 3.51, 0.14);
      obstacle(12 + k * 1.6, -15 + j * 1.29, 0.14, 0.14, -0.6, 3.2);
    }
  box(stop, wood, 0, 0.52, -0.67, 2.6, 0.15, 0.49);
  box(stop, wood, 0, 0.93, -0.9, 2.6, 0.59, 0.096);
  for (let k of [-1, 1]) box(stop, cedar, k, 0.25, -0.7, 0.13, 0.6, 0.32);
  obstacle(12, -15.7, 2.56, 0.54, -1, 1);
  lamp(stop, 1.54, 2.35, 1.28);
  lamp(stop, -1.54, 2.35, 1.28);
  pole(stop, slate, 2.47, 1.38, 1.79, 0.046, 2.91);
  for (let [r, c, z] of [
    [0.495, 0xd59944, 1.8],
    [0.438, slate, 1.85],
  ])
    pole(stop, c, 2.47, 2.54, z, r, 0.062).rotation.x = PI / 2;
  for (let k of [-1, 1])
    ball(stop, glow, 2.47 + k * 0.141, 2.54, 1.905, 0.094, 0.19, 0.03).rotation.z = k * -0.81;
  for (let j = 0; j < 10; j++) patch(10 + rand() * 4, -17, 3, 1.1);
  for (let i = 0; i < 9; i++) {
    const x = -21 - 3.8 * i;
    for (let j = 0; j < 5; j++) {
      const z = -10.4 + j * 4.86;
      box(p, 0x749e73, x, 0.031, z, 3.65, 0.08, 4.72);
      for (let k = -1; k <= 1; k++)
        box(p, pick([0xa8bf3b, 0x93b943, 0xd4ce56]), x + k * 1.13, 0.136, z, 0.94, 0.24, 4.58);
    }
  }
  for (let i = 0; i < 8; i++) {
    const x = -14 - i * 10,
      z = 12 + sin(i) * 1.35,
      y = ground(x, z);
    pole(p, cedar, x, y + 3.41, z, 0.13, 7.18);
    box(p, cedar, x, y + 6.58, z, 0.21, 0.16, 2.39);
    obstacle(x, z, 0.24, 0.24, y, y + 7);
    if (i === 0) continue;
    const z0 = 12 + sin(i - 1) * 1.35,
      h = ground(x + 10, z0);
    for (const s of [-1, 1])
      line(
        p,
        slate,
        [
          [x, y + 6.67, z + s],
          [x + 5, (y + h) / 2 + 5.92, (z + z0) / 2 + s],
          [x + 10, h + 6.67, z0 + s],
        ],
        0.026,
      );
  }
  for (const [x, z] of [
    [-39, 21],
    [-58, 1],
    [-64, 7],
    [36, 26],
    [46, 22],
    [30, 33],
    [74, -6],
    [76, 12],
    [-28, 47],
    [-53, 21],
  ]) {
    const y = ground(x, z),
      a = group(p, x, y, z);
    box(a, wall, 0, 1, 0, 6, 4.2, 4.4);
    roof(a, 0, 3.08, 0, 7.7, 6.2, 1.7, rand() < 0.6 ? slate : tiles);
    for (let k of [-1, 1]) windows(a, k * 1.75, 1.63, 2.24, 1.94, 1.36);
    box(a, wood, 0, 1, 2.27, 1.11, 2.33, 0.18);
    obstacle(x, z, 6, 4.4, y - 1, y + 4);
  }
}
const islandX = 62,
  islandZ = 33;
function garden() {
  const p = group(statics, islandX, skyY, islandZ);
  const moss = new T.MeshLambertMaterial({ map: tex.grass });
  tex.grass.repeat.set(1, 1);
  const lawn = new T.CylinderGeometry(17, 15, 1.6, 64);
  const t = tex.grass.clone();
  t.repeat.set(8, 8);
  t.needsUpdate = true;
  moss.map = t;
  mesh(p, lawn, moss, 0, -0.8, 0);
  mesh(p, new T.CylinderGeometry(15, 3, 10, 19), slate, 0, -6.6, 0);
  for (let i = 0; i < 45; i++) {
    const a = i * 2.4;
    rock(p, 0x71847b, 14 * sin(a), -range(2, 5), 14 * cos(a), 2, range(1, 4), 2);
    patch(islandX + 15.9 * sin(a), islandZ + 15.9 * cos(a), 2, 1.7, skyY);
  }
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4;
    const x = sin(a) * 11,
      z = cos(a) * 11;
    if (abs(x) < 4) continue;
    pole(p, cedar, x, 1.83, z, 0.22, 3.66);
    for (let j = 0; j < 3; j++) leaves(0, islandX + x, skyY + 4.7, islandZ + z, 6.5, 5, j * 1.05, -0.25);
  }
  pole(p, wall, 0, 2.18, 8, 4.05, 4.36);
  obstacle(islandX, islandZ + 8, 7.6, 7.6, skyY, skyY + 8);
  ball(p, trim, 0, 4.42, 8, 4.31, 3.52, 4.31);
  pole(p, 0xaf8f52, 0, 4.47, 8, 4.38, 0.22);
  beam(p, slate, [0, 5.16, 6], [0, 8.87, 2.68], 0.44);
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6;
    const frame = group(p, 4.01 * sin(a), 2.18, 8 + 4.01 * cos(a));
    frame.rotation.y = a;
    windows(frame, 0, 0, 0, 1.13, 2.2);
  }
}
function landscape() {
  windMaterial(foliage[2]);
  windMaterial(foliage[3]);
  terrain();
  places();
  garden();
  falls();
  for (const [x, z, s] of [
    [-13, -1, 1.8],
    [-14, -9, 1.45],
    [6, 5, 1.34],
    [9, -1, 1.15],
    [-6, 9, 1.35],
    [-5, 17, 1.6],
    [6, 17, 1.5],
    [10, -11, 1.1],
    [-1, -14, 1.5],
    [-8, -19, 1.3],
    [18, 6, 1.6],
    [25, 8, 1.4],
    [-18, 17, 1.4],
    [8, -30, 1.22],
  ])
    tree(x, z, s);
  for (let i = 0; i < 430; i++) {
    const x = range(-108, 108),
      z = range(-107, 108);
    if (
      hypot(x, z) < 24 ||
      wet(x, z) < 2 ||
      pathDist(x, z) < 3 ||
      (x < 0 && x > -60 && z > -15 && z < 18) ||
      solid.some((b) => abs(b.x - x) < b.w + 2 && abs(b.z - z) < b.d + 2)
    )
      continue;
    tree(x, z, range(0.72, 1.72));
  }
  for (let i = 0; i < 90; i++) {
    const x = range(-47, 25),
      z = range(-86, -50);
    if (pathDist(x, z) > 4 && wet(x, z) > 3 && hypot(x + 8, z + 77) > 9) tree(x, z, range(0.91, 1.65));
  }
  for (let i = 0; i < 1100; i++) {
    const x = range(-73, 78),
      z = range(-85, 72);
    if (
      wet(x, z) < 1.4 ||
      pathDist(x, z) < 1.86 ||
      (x < -18 && x > -55 && abs(z) < 13) ||
      (x < 0 && x > -13 && z < -1 && z > -11)
    )
      continue;
    patch(x, z, rand() < 0.2 ? 3 : 2, range(0.54, 1.22));
  }
  for (let i = 0; i < 260; i++) {
    const z = range(-36, 31),
      x = range(-15, 15);
    if (pathDist(x, z) < 1.65 || (x < 0 && x > -13 && z < -1 && z > -12)) continue;
    patch(x, z, 2, range(0.46, 1.18));
  }
  for (let i = 0; i < 160; i++) {
    const z = range(3, 20),
      x = (i % 2 ? 1 : -1) * range(1.95, 4) - (z > 10 ? (z - 10) * 0.21 : (10 - z) * 0.14);
    patch(x, z, 2, range(0.45, 1.07));
  }
  for (let i = 0; i < 160; i++) {
    const x = range(-54, 25),
      z = river(x) + (i % 2 ? -1 : 1) * range(2.8, 4.8);
    if (abs(x) < 3) continue;
    rock(
      statics,
      pick([0x85908c, 0x658372, 0x807770]),
      x,
      -0.49,
      z,
      range(0.25, 1.18),
      range(0.45, 1.24),
      range(0.24, 0.92),
    );
  }
  // Small windborne clumps and blades across nearby pastures.
  const points = [],
    colors = [];
  for (let i = 0; i < 47000; i++) {
    const x = range(-44, 48),
      z = range(-48, 40);
    if (
      wet(x, z) < 0.9 ||
      pathDist(x, z) < 1.52 ||
      (x < -18 && abs(z) < 13) ||
      (x < 0 && x > -13 && z < -1 && z > -12)
    )
      continue;
    const y = ground(x, z) - 0.042,
      h = range(0.082, 0.29),
      c = pick([0xbad545, 0x78ad35, 0xa5c63a, 0x619941]);
    const col = new T.Color(c);
    for (let k of [-1, 1]) {
      points.push(x - 0.026, y, z, x + 0.032, y, z + 0.01, x + k * h * 0.55, y + h, z + 0.04);
      for (let f of [0.52, 0.68, 1.25]) colors.push(col.r * f, col.g * f, col.b * f);
    }
  }
  const blades = new T.BufferGeometry();
  blades.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  blades.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const grass = new T.Mesh(blades, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
  windMaterial(grass.material);
  scene.add(grass);
  bake(statics);
}

function falls() {
  const x = -57,
    z = river(x);
  for (let j = 0; j < 23; j++) {
    const h = range(2, 8),
      a = range(-7, 7);
    const b = rock(
      statics,
      pick([0x66706e, 0x687a75, 0x567467]),
      x - 2 - rand() * 3,
      h * 0.36 - 1,
      z + a,
      range(1.6, 3.2),
      h * 0.62,
      range(1.2, 2.5),
    );
    b.rotation.x = range(-0.3, 0.3);
  }
  const foam = new T.MeshBasicMaterial({ color: 0xd4faf5, transparent: true, opacity: 0.83 });
  const sheet = new T.MeshBasicMaterial({ color: 0x88d6db, transparent: true, opacity: 0.92 });
  sheet.onBeforeCompile = (s) => {
    s.uniforms.breeze = breeze;
    s.vertexShader =
      'varying vec3 worldPos;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nworldPos=position;');
    s.fragmentShader =
      'uniform float breeze;varying vec3 worldPos;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        'outgoingLight+=vec3(.35)*smoothstep(.25,.97,sin(worldPos.y*14.+breeze*11.+worldPos.x*13.));\n#include <opaque_fragment>',
      );
  };
  for (let i = -9; i <= 9; i++) {
    let h = 6 + 0.27 * sin(i);
    const m = box(
      statics,
      sheet,
      x + 1.72 + 0.21 * sin(i * 7),
      h * 0.5 - 0.31,
      z + i * 0.23,
      0.44,
      h,
      0.34,
    );
    m.rotation.z = 0.168;
    m.castShadow = false;
    rock(
      statics,
      foam,
      x + 2.56 + rand() * 0.31,
      -0.3,
      z + i * 0.23,
      range(0.41, 1.22),
      0.45,
      0.51,
    ).castShadow = false;
  }
  obstacle(x - 2.5, z, 8.41, 9, -1.5, 7);
}
