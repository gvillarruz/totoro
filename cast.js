'use strict';
// Ring profiles allow separate control over jawlines, garment hems, hair and cuffs.
function profile(p, c, rows, n = 28, shape) {
  const xyz = [],
    uv = [],
    idx = [];
  rows.forEach(([y, rx, rz = rx, z = 0, x = 0], i) => {
    for (let j = 0; j <= n; j++) {
      const t = (j * tau) / n - PI;
      const v = shape?.(t, i, rx, rz, y) || [sin(t) * rx, y, cos(t) * rz];
      xyz.push(v[0] + x, v[1], v[2] + z);
      uv.push(j / n, (y - rows[0][0]) / (rows.at(-1)[0] - rows[0][0]));
      if (i && j) {
        const k = i * (n + 1) + j;
        idx.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1);
      }
    }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return mesh(p, geo, c, 0, 0, 0);
}
const honey = 0xffbc32,
  ochre = 0xd77622,
  coral = 0xe94236,
  ivory = 0xfff5da,
  skin = 0xffd5ae,
  ink = 0x342127;
const outlines = new Map();
function toon(root) {
  const parts = [];
  root.traverse((m) => {
    if (m.isMesh) parts.push(m);
  });
  for (const m of parts) {
    const base = m.material;
    if (!base.isMeshLambertMaterial) continue;
    if (!base.userData.cel) {
      const c = base.clone();
      c.userData.cel = true;
      c.onBeforeCompile = (s) => {
        s.fragmentShader = s.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
 float k=dot(normalize(normal),normalize(mat3(viewMatrix)*vec3(.56,.75,.34)));
 float band=smoothstep(.04,.12,k);
 vec3 cel=diffuseColor.rgb*mix(vec3(.68,.62,.69),vec3(1.09,1.025,.97),band);
 outgoingLight=mix(cel,outgoingLight,.18)+diffuseColor.rgb*.13*smoothstep(.82,.99,k);
 #include <opaque_fragment>
 `,
        );
      };
      m.material = c;
    }
    const size = m.userData.edge ?? 0.0026;
    if (!size) continue;
    if (!outlines.has(size)) {
      const outline = new T.MeshBasicMaterial({ color: 0x40262b, side: T.BackSide });
      outline.onBeforeCompile = (s) => {
        s.uniforms.strokeWidth = { value: size };
        s.vertexShader =
          'uniform float strokeWidth;\n' +
          s.vertexShader.replace(
            '#include <project_vertex>',
            `
 vec4 mvPosition=modelViewMatrix*vec4(transformed,1.);
 mvPosition.xyz+=normalize(normalMatrix*normal)*strokeWidth;
 gl_Position=projectionMatrix*mvPosition;`,
          );
      };
      outlines.set(size, outline);
    }
    const rim = new T.Mesh(m.geometry, outlines.get(size));
    m.add(rim);
  }
}
function faceTexture(older, blink) {
  const can = document.createElement('canvas');
  can.width = 2048;
  can.height = 768;
  const a = can.getContext('2d');
  a.fillStyle = '#ffdab6';
  a.fillRect(0, 0, 2048, 768);
  a.translate(1024, 406);
  function oval(x, y, w, h, c) {
    a.beginPath();
    a.ellipse(x, y, w, h, 0, 0, tau);
    a.fillStyle = c;
    a.fill();
  }
  function arch(x, y, x1, y1, x2, y2, w, c) {
    a.strokeStyle = c;
    a.lineWidth = w;
    a.lineCap = 'round';
    a.beginPath();
    a.moveTo(x, y);
    a.quadraticCurveTo(x1, y1, x2, y2);
    a.stroke();
  }
  for (const s of [-1, 1]) {
    a.save();
    a.scale(s, 1);
    a.translate(128, 10);
    const blush = a.createRadialGradient(49, 77, 10, 49, 77, 94);
    blush.addColorStop(0, '#ff8f787a');
    blush.addColorStop(1, '#ffad8900');
    oval(49, 77, 94, 70, blush);
    for (let i = 0; i < 3; i++) arch(17 + i * 18, 72, 12 + i * 18, 78, 10 + i * 18, 84, 3, '#ee9c83');
    arch(-61, -86, -8, -123, 61, -94, 10, '#603834');
    if (blink) arch(-56, 9, -3, 33, 56, 4, 9, '#402427');
    else {
      oval(0, 0, 62, older ? 46 : 54, '#fffaf0');
      oval(-4, -2, 42, older ? 48 : 55, '#432c2d');
      oval(-4, 6, 35, older ? 37 : 43, older ? '#91653c' : '#af6935');
      oval(-5, -11, 26, 35, '#281b26');
      oval(6, 26, 13, 7, '#e6a451');
      oval(-21, -25, 14, 15, '#ffffff');
      oval(18, 11, 7, 7, '#fffcef');
      arch(-57, -14, -5, -96, 64, -25, 12, '#392128');
      arch(40, -42, 60, -27, 77, -40, 7, '#392128');
      arch(-42, 42, -18, 58, 15, 50, 3, '#a06b52');
    }
    a.restore();
  }
  arch(-9, 84, -6, 91, 4, 90, 4, '#b55e44');
  arch(-41, 139, 1, 167, 40, 137, 6, '#823f37');
  return texture(can);
}
function headFor(body, older) {
  const head = group(body, 0, 0.596, 0),
    hair = older ? 0x392732 : 0x492c2c;
  const faces = [faceTexture(older, false), faceTexture(older, true)];
  const face = profile(
    head,
    new T.MeshLambertMaterial({ map: faces[0] }),
    [
      [-0.2, 0.006, 0.005, 0.052],
      [-0.193, 0.041, 0.053, 0.056],
      [-0.173, 0.09, 0.101, 0.043],
      [-0.136, 0.141, 0.144, 0.024],
      [-0.092, 0.18, 0.169, 0.014],
      [-0.041, 0.194, 0.185, 0.007],
      [0.035, 0.198, 0.189],
      [0.12, 0.179, 0.161],
      [0.176, 0.136, 0.12],
      [0.22, 0.021, 0.02],
      [0.221, 0.001],
    ],
    64,
  );
  face.userData.edge = 0.003;
  ball(head, skin, 0, -0.061, 0.186, 0.012, 0.012, 0.013).userData.edge = 0;
  for (const k of [-1, 1]) {
    ball(head, skin, k * 0.189, -0.065, 0.012, 0.037, 0.049, 0.027);
    ball(head, 0xedac8f, k * 0.202, -0.066, 0.034, 0.016, 0.025, 0.006).userData.edge = 0;
  }
  // Swept crown, hem and tapered bangs follow the curve of the skull.
  profile(
    head,
    hair,
    [
      [-0.217, 0.2],
      [-0.188, 0.224],
      [-0.105, 0.237],
      [0, 0.239],
      [0.082, 0.222],
      [0.157, 0.189],
      [0.211, 0.134],
      [0.24, 0.077],
      [0.247, 0.001],
    ],
    64,
    (t, i, r, d, y) => {
      const front = smooth((cos(t) - 0.46) / 0.28);
      const h = blend(y, 0.118 + i * 0.019, front * clamp((6 - i) / 2));
      const radius = blend(r, sqrt(max(0, 1 - (h / 0.25) ** 2)) * 0.235, front);
      return [
        sin(t) * radius,
        h + (0.008 * sin(t * 9) + 0.01 * cos(t * 13)) * (1 - i / 8),
        cos(t) * radius - 0.014,
      ];
    },
  );
  for (let i = -4; i <= 4; i++) {
    const b = group(head);
    b.rotation.y = i * 0.235;
    const tip = [-0.075, 0.028, 0.102, 0.071, 0.034, 0.087, 0.052, 0.031, -0.057][i + 4];
    const lock = profile(
      b,
      hair,
      [
        [tip, 0.001, 0.001, 0.205, 0.025],
        [tip + 0.032, 0.033, 0.021, 0.2, 0.013],
        [0.131, 0.064, 0.032, 0.171],
        [0.186, 0.064, 0.028, 0.127, -0.016],
        [0.228, 0.038, 0.023, 0.074, -0.02],
        [0.245, 0.002, 0.002, 0.014, 0],
      ],
      14,
    );
    lock.userData.edge = 0;
  }
  for (let k of [-1, 1]) {
    const b = group(head);
    b.rotation.y = k * 1.22;
    profile(
      b,
      hair,
      [
        [-0.168, 0.001, 0.002, 0.202, 0.004],
        [-0.095, 0.028, 0.022, 0.197],
        [0.02, 0.061, 0.04, 0.193],
        [0.135, 0.051, 0.034, 0.15],
        [0.176, 0.014, 0.01, 0.128],
      ],
      14,
    ).userData.edge = 0;
  }
  for (let i = 0; i < 11; i++) {
    const b = group(head);
    b.rotation.y = 1.52 + i * 0.321;
    profile(
      b,
      hair,
      [
        [-0.237 - 0.025 * sin(i * 7), 0.001, 0.001, 0.22, 0.028],
        [-0.164, 0.054, 0.029, 0.218],
        [-0.081, 0.058, 0.026, 0.212],
        [0.063, 0.026, 0.01, 0.2],
      ],
      12,
    ).userData.edge = 0;
  }

  for (let i = 0; i < 5; i++) {
    const tuft = group(head);
    tuft.rotation.y = 2.1 + i * 0.45;
    profile(
      tuft,
      hair,
      [
        [-0.246 - 0.012 * cos(i), 0.001, 0.001, 0.235, 0.042],
        [-0.158, 0.072, 0.026, 0.227],
        [-0.073, 0.086, 0.023, 0.219],
        [0.033, 0.067, 0.019, 0.219],
        [0.163, 0.017, 0.011, 0.127],
      ],
      16,
    ).userData.edge = 0;
  }
  const swoop = profile(head, hair, [
    [0.184, 0.022, 0.018, 0.085, -0.044],
    [0.229, 0.026, 0.016, 0.051, -0.05],
    [0.252, 0.017, 0.012, 0.021, -0.021],
    [0.254, 0.008, 0.006, 0, 0.016],
    [0.246, 0.001, 0.001, 0, 0.046],
  ]);
  swoop.userData.edge = 0;
  const tail = group(head, 0, 0.093, -0.2);
  if (older) {
    profile(
      tail,
      hair,
      [
        [-0.48, 0.001, 0.001, -0.19],
        [-0.37, 0.065, 0.055, -0.119],
        [-0.19, 0.106, 0.09, -0.08],
        [-0.055, 0.099, 0.084, -0.063],
        [0.045, 0.032, 0.032],
      ],
      20,
    );
    for (const k of [-1, 1])
      ball(tail, coral, k * 0.081, 0.015, -0.041, 0.092, 0.05, 0.043).rotation.z = k * 0.51;
    ball(tail, coral, 0, 0, -0.077, 0.046);
  } else {
    const clip = group(head);
    clip.rotation.y = 1.04;
    for (let k = 0; k < 2; k++)
      ball(clip, coral, 0, 0.077 + k * 0.032, 0.216 - k * 0.011, 0.065, 0.012, 0.012).rotation.z = 0.26;
  }
  return { head, face, faces, tail };
}
function umbrella(p) {
  const a = group(p, 0.24, 0.735, 0.174);
  pole(a, 0x6d4734, 0, 0.43, 0, 0.009, 0.99);
  line(
    a,
    0x982d2c,
    [
      [0, 0, 0],
      [0, -0.077, 0],
      [0.061, -0.102, 0],
      [0.09, -0.062, 0],
    ],
    0.013,
  );
  const canopy = profile(
    a,
    coral,
    [
      [0.59, 0.69],
      [0.721, 0.578],
      [0.806, 0.433],
      [0.866, 0.226],
      [0.89, 0.001],
    ],
    80,
    (t, i, r, d, y) => [r * sin(t), y + (i === 0 ? 0.018 * cos(10 * t) : 0), r * cos(t)],
  );
  canopy.material = mat(coral).clone();
  canopy.material.side = T.DoubleSide;
  for (let j = 0; j < 10; j++) {
    const b = group(a);
    b.rotation.y = (tau * (j + 0.5)) / 10;
    line(
      b,
      0x932934,
      [
        [0, 0.891, 0],
        [0, 0.851, 0.3],
        [0, 0.777, 0.5],
        [0, 0.567, 0.69],
      ],
      0.004,
    );
    ball(b, 0xfbc559, 0, 0.566, 0.69, 0.012);
  }
  return a;
}
function sisterModel(older) {
  const root = group(scene),
    body = group(root, 0, 0.452, 0);
  const info = headFor(body, older);
  const cloth = older ? ivory : honey,
    hem = older ? 0x26797a : 0xffb623;
  profile(body, cloth, [
    [-0.047, 0.162, 0.119],
    [0.07, 0.144, 0.107],
    [0.179, 0.151, 0.113],
    [0.27, 0.166, 0.119],
    [0.333, 0.151, 0.102],
    [0.36, 0.067, 0.072],
  ]);
  profile(body, skin, [
    [0.336, 0.061],
    [0.435, 0.064],
  ]);
  const skirt = profile(
    body,
    hem,
    [
      [older ? -0.224 : -0.042, older ? 0.243 : 0.199, older ? 0.205 : 0.155],
      [0.007, 0.188, 0.149],
      [0.098, 0.148, 0.121],
      [0.124, 0.145, 0.116],
    ],
    56,
    (t, i, r, d, y) => {
      const f = 1 + 0.032 * sin(t * 13) * (1 - i / 3);
      return [sin(t) * r * f, y + 0.005 * cos(t * 7), cos(t) * d * f];
    },
  );
  if (older)
    profile(body, 0x185461, [
      [0.093, 0.155, 0.126],
      [0.143, 0.151, 0.124],
    ]);
  else {
    ball(body, ochre, 0, 0.318, -0.092, 0.204, 0.085, 0.128);
    for (let j = 0; j < 4; j++)
      ball(body, 0x9c4d23, 0, 0.013 + j * 0.074, 0.151 - j * 0.011, 0.014, 0.014, 0.01);
    line(
      body,
      ochre,
      [
        [0, -0.023, 0.154],
        [0, 0.128, 0.116],
        [0, 0.328, 0.111],
      ],
      0.004,
    );
  }
  const limbs = [];
  for (const k of [-1, 1]) {
    const leg = group(root, k * 0.079, 0.45, 0),
      knee = group(leg, 0, -0.185, 0);
    profile(leg, skin, [
      [-0.209, 0.045],
      [-0.165, 0.049],
      [-0.043, 0.061],
      [0, 0.058],
    ]);
    profile(knee, skin, [
      [-0.16, 0.035],
      [-0.079, 0.047],
      [0, 0.047],
      [0.024, 0.04],
    ]);
    if (!older)
      profile(leg, 0x425570, [
        [-0.085, 0.074],
        [-0.069, 0.078],
        [0.003, 0.069],
      ]);
    const boot = older ? 0x69392d : coral;
    pole(knee, older ? ivory : boot, 0, -0.131, 0, 0.055, 0.133);
    pole(knee, older ? ivory : 0xdc302b, 0, -0.073, 0, 0.062, 0.029);
    ball(knee, boot, 0, -0.209, 0.028, 0.062, 0.054, 0.098);
    ball(knee, 0x492c32, 0, -0.248, 0.027, 0.065, 0.017, 0.107);
    const arm = group(body, k * 0.158, 0.301, 0),
      elbow = group(arm, 0, -0.163, 0);
    profile(arm, cloth, [
      [-0.183, 0.052],
      [-0.129, 0.063],
      [-0.044, 0.072],
      [0.008, 0.055],
      [0.035, 0.018],
      [0.036, 0.001],
    ]);
    profile(elbow, older ? skin : cloth, [
      [-0.151, 0.043],
      [-0.119, 0.049],
      [0, 0.054],
      [0.02, 0.043],
    ]);
    arm.rotation.z = k * 0.19;
    elbow.rotation.x = -0.2;
    if (older) pole(arm, 0xf9ead5, 0, -0.15, 0, 0.063, 0.028);
    if (!older) pole(elbow, ochre, 0, -0.135, 0, 0.052, 0.028);
    ball(elbow, skin, 0, -0.18, 0.005, 0.041, 0.058, 0.04);
    ball(elbow, skin, -k * 0.022, -0.164, 0.036, 0.018, 0.03, 0.016).userData.edge = 0;
    limbs.push({ k, arm, elbow, leg, knee });

    const collar = profile(body, older ? ivory : 0xffd35a, [
      [0.258, 0.001, 0.001, 0.124, k * 0.057],
      [0.286, 0.038, 0.017, 0.11, k * 0.062],
      [0.333, 0.065, 0.022, 0.075, k * 0.081],
      [0.358, 0.023, 0.019, 0.032, k * 0.065],
    ]);
    collar.userData.edge = 0.0015;
    for (let j = 0; j < 3; j++)
      ball(elbow, skin, k * (j - 1) * 0.016, -0.219, 0.016, 0.011, 0.017, 0.015).userData.edge = 0;
    if (!older) {
      pole(knee, 0xffb546, 0, -0.094, 0, 0.056, 0.008);
      box(body, ochre, k * 0.138, 0.032, 0.079, 0.059, 0.012, 0.041).rotation.z = k * 0.39;
    }
  }
  if (older) {
    const knot = group(body, 0, 0.326, 0.113);
    for (let k of [-1, 1])
      ball(knot, 0xd85644, k * 0.028, 0.002, 0, 0.035, 0.018, 0.016).rotation.z = k * 0.38;
    ball(knot, 0xa2402e, 0, 0, 0.015, 0.015);
  } else {
    for (let side of [-1, 1])
      line(
        body,
        0xd48926,
        [
          [side * 0.12, 0.036, 0.118],
          [side * 0.1, -0.004, 0.124],
          [side * 0.154, -0.01, 0.094],
          [side * 0.164, 0.019, 0.082],
        ],
        0.004,
      );
  }
  const bag = group(body, older ? -0.132 : 0, older ? 0.064 : 0.142, -0.154);
  if (older) {
    line(
      body,
      0x7b4f36,
      [
        [-0.16, 0.04, 0.026],
        [0.022, 0.237, 0.135],
        [0.133, 0.349, 0.086],
        [0.12, 0.336, -0.09],
        [-0.137, 0.044, -0.16],
      ],
      0.019,
    );
  } else
    for (const k of [-1, 1]) {
      line(
        body,
        0xb63526,
        [
          [k * 0.082, 0.05, -0.169],
          [k * 0.142, 0.115, 0.035],
          [k * 0.136, 0.26, 0.099],
          [k * 0.126, 0.34, 0],
          [k * 0.076, 0.23, -0.176],
        ],
        0.019,
      );
    }
  const leather = older ? 0xb47641 : 0xc4352b;
  profile(bag, leather, [
    [-0.141, 0.04, 0.036],
    [-0.122, 0.127, 0.065],
    [-0.077, 0.144, 0.077],
    [0.071, 0.139, 0.077],
    [0.128, 0.098, 0.065],
    [0.139, 0.001, 0.001],
  ]);
  ball(bag, older ? 0xd09250 : 0xf45239, 0, 0.032, -0.061, 0.133, 0.088, 0.041);
  box(bag, 0x983622, 0, -0.043, -0.094, 0.039, 0.073, 0.015);
  ball(bag, 0xffcd60, 0, -0.049, -0.108, 0.016, 0.015, 0.008);

  if (!older) {
    for (const k of [-1, 1]) box(bag, 0xffba43, k * 0.078, 0.119, -0.024, 0.033, 0.014, 0.046);
    line(
      bag,
      leather,
      [
        [-0.037, 0.086, 0],
        [-0.039, 0.151, 0],
        [0.034, 0.151, 0],
        [0.038, 0.088, 0],
      ],
      0.01,
    );
  }
  const parasol = older ? null : umbrella(root);
  if (parasol) parasol.visible = false;
  root.scale.setScalar(older ? 1.23 : 1);
  toon(root);
  batchRig(root);
  return { root, body, limbs, skirt, bag, parasol, older, ...info };
}
function moonSpirit() {
  const root = group(scene),
    body = group(root, 0, 0.34, 0),
    grey = 0x827e8b,
    dark = 0x575266,
    light = 0xfff8e9,
    leaf = 0x699843;
  const fur = profile(
    body,
    grey,
    [
      [-0.205, 0.01],
      [-0.18, 0.7, 0.54],
      [-0.04, 1.123, 0.81],
      [0.166, 1.36, 1],
      [0.54, 1.53, 1.18],
      [0.88, 1.5, 1.13],
      [1.28, 1.34, 1.03],
      [1.61, 1.05, 0.82],
      [1.86, 0.621, 0.58],
      [1.96, 0.01],
    ],
    64,
  );
  fur.userData.edge = 0.012;
  const tummy = ball(body, light, 0, 0.741, 0.509, 1.234, 0.845, 0.763);
  tummy.userData.edge = 0.005;
  // Subtle tufts along the continuous belly contour.
  tummy.geometry = new T.SphereGeometry(1, 84, 50);
  const pts = tummy.geometry.attributes.position;
  for (let n = 0; n < pts.count; n++) {
    const x = pts.getX(n),
      y = pts.getY(n),
      t = Math.atan2(x, y);
    const q =
      1 + (0.018 * cos(t * 23 + sin(t * 7)) + 0.012 * cos(t * 33)) * smooth((hypot(x, y) - 0.62) * 3);
    pts.setX(n, x * q);
    pts.setY(n, y * q);
  }
  tummy.geometry.computeVertexNormals();
  const head = group(body, 0, 1.842, 0.29);
  ball(head, grey, 0, 0.086, 0.02, 0.741, 0.567, 0.64).userData.edge = 0.007;
  const eyes = [],
    limbs = [];
  for (let side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const wisp = group(head, side * (0.57 - 0.06 * j), -0.04 - 0.072 * j, 0.183);
      wisp.rotation.z = side * (0.84 + 0.11 * j);
      profile(
        wisp,
        grey,
        [
          [-0.213, 0.001],
          [-0.044, 0.139, 0.213],
          [0.094, 0.131, 0.198],
          [0.18, 0.002],
        ],
        12,
      ).userData.edge = 0;
    }
  }
  for (let k of [-1, 1]) {
    const e = group(head, k * 0.524, 0.46, -0.015);
    e.rotation.z = -k * 0.41;
    ball(e, grey, 0, 0, 0, 0.234, 0.229, 0.14);
    ball(e, dark, 0, 0, 0.08, 0.148, 0.143, 0.079);
    const eye = group(head, k * 0.248, 0.11, 0.613);
    eye.rotation.y = k * 0.31;
    eyes.push(eye);
    ball(eye, ink, 0, 0, 0, 0.086, 0.101, 0.044);
    ball(eye, 0xe8a452, 0, -0.014, 0.015, 0.075, 0.08, 0.042);
    ball(eye, ink, 0, 0.009, 0.038, 0.046, 0.062, 0.021);
    ball(eye, ivory, -0.025, 0.046, 0.063, 0.018);
    ball(head, 0x635463, k * 0.275, 0.237, 0.578, 0.088, 0.029, 0.02).rotation.z = -k * 0.2;
    const arm = group(body, k * 1.13, 1.291, 0.293);
    ball(arm, grey, k * 0.11, -0.332, 0.224, 0.334, 0.567, 0.32).rotation.x = -0.57;
    for (let i = -1; i <= 1; i++)
      ball(arm, 0x89f9de, k * 0.1 + i * 0.113, -0.747, 0.683 - 0.05 * i * i, 0.046, 0.073, 0.058);
    const leg = group(root, k * 0.667, 0.35, 0);
    ball(leg, dark, 0, -0.111, 0.143, 0.342, 0.253, 0.461);
    for (let i = -1; i <= 1; i++)
      ball(leg, grey, i * 0.155, -0.179, 0.456 - i * i * 0.053, 0.112, 0.101, 0.129);
    limbs.push({ k, arm, leg });
  }
  ball(head, 0xb9a5a1, 0, -0.078, 0.612, 0.263, 0.172, 0.108);
  ball(head, ink, 0, -0.022, 0.737, 0.095, 0.06, 0.059);
  for (let k of [-1, 1])
    line(
      head,
      ink,
      [
        [0, -0.042, 0.74],
        [0, -0.115, 0.723],
        [k * 0.081, -0.143, 0.711],
        [k * 0.146, -0.101, 0.701],
      ],
      0.009,
    );
  const moon = mesh(
    head,
    new T.TorusGeometry(0.106, 0.033, 9, 28, 4.53),
    new T.MeshBasicMaterial({ color: 0x98ffe9 }),
    0,
    0.362,
    0.575,
  );
  moon.rotation.order = 'YXZ';
  moon.rotation.x = -0.53;
  moon.rotation.z = 0.89 * PI;
  for (let i = 0; i < 16; i++) {
    const petal = group(body);
    petal.rotation.y = (i * PI) / 8;
    const m = profile(petal, i % 2 ? leaf : 0x52783e, [
      [1.21, 0.003, 0.002, 1.2],
      [1.43, 0.262, 0.072, 1.084],
      [1.577, 0.31, 0.092, 0.953],
      [1.775, 0.178, 0.098, 0.671],
      [1.81, 0.014, 0.016, 0.474],
    ]);
    m.scale.y = 0.99 + 0.018 * cos(i * 7);
    m.userData.edge = 0.006;
  }
  ball(body, 0xffbf3c, 0, 1.36, 1.169, 0.171, 0.18, 0.146);
  pole(body, 0xb86e21, 0, 1.325, 1.17, 0.176, 0.035);
  ball(body, 0x60402e, 0, 1.279, 1.301, 0.026);
  toon(root);
  batchRig(root);
  root.scale.setScalar(1.16);
  return { root, body, head, eyes, limbs, giant: true };
}
function poseActor(a, t, walk, phase, jump = 0, open = false) {
  const f = sin(phase) * walk;
  const blink = sin(t * 1.69 + (a.older ? 1 : a.giant ? 3 : 0)) > 0.995;
  a.body.position.y =
    (a.giant ? 0.34 : 0.452) +
    abs(f) * (a.giant ? 0.064 : 0.025) +
    sin(t * 2.84) * (a.giant ? 0.018 : 0.004);
  a.body.rotation.y = f * 0.093;
  a.body.rotation.z = f * (a.giant ? 0.049 : 0.024);
  a.body.rotation.x = 0.09 * walk;
  a.head.rotation.y = sin(t * 1.9) * 0.106 - f * 0.067;
  a.head.rotation.x = 0.015 * cos(t * 2.7) - jump * 0.12;
  if (a.giant) {
    for (let eye of a.eyes) eye.scale.y = blink ? 0.11 : 1;
  } else {
    a.face.material.map = a.faces[+blink];
    a.tail.rotation.x = sin(t * 3.9) * 0.12 + 0.4 * walk;
    a.tail.rotation.z = 0.16 * f;
    a.parasol && (a.parasol.visible = open);
    a.skirt.rotation.z = 0.038 * f;
    a.skirt.rotation.x = -walk * 0.18;
    a.bag.rotation.x = -0.05 + sin(phase * 2) * walk * 0.077;
  }
  for (const { k, arm, elbow, leg, knee } of a.limbs) {
    leg.rotation.x = -k * f * (a.giant ? 0.4 : 0.69) - jump * (k > 0 ? 0.94 : -0.32);
    arm.rotation.x = k * f * 0.56 + jump * 0.35;
    arm.rotation.z = k * ((a.giant ? 0.1 : 0.18) + jump * (a.giant ? 1.7 : 1.02) + sin(t * 3) * 0.029);
    if (knee) {
      knee.rotation.x = max(0, cos(phase) * k) * walk * 0.81 + jump * 0.79;
      elbow.rotation.x = -0.19 - walk * 0.37;
      if (open && k === 1) {
        arm.rotation.z = 0.31;
        arm.rotation.x = -0.55;
        elbow.rotation.x = -1.93;
      }
    }
  }
}

// Combine rigid pieces attached to each bone. Retain independently moving joints,
// blinking face textures and the ink pass as separate draws.
function batchRig(root) {
  for (const bone of root.children.slice()) if (bone.isGroup) batchRig(bone);
  const parts = root.children.filter(
    (o) => o.isMesh && o.material.userData.cel && !o.material.map && o.material.side === T.FrontSide,
  );
  if (parts.length < 2) return;
  const pos = [],
    normal = [],
    color = [],
    idx = [],
    rimIdx = [];
  for (const m of parts) {
    m.updateMatrix();
    const geo = m.geometry.clone().applyMatrix4(m.matrix);
    const base = pos.length / 3;
    const coords = geo.attributes.position,
      ns = geo.attributes.normal;
    for (let i = 0; i < coords.count; i++) {
      pos.push(coords.getX(i), coords.getY(i), coords.getZ(i));
      normal.push(ns.getX(i), ns.getY(i), ns.getZ(i));
      const c = m.material.color;
      color.push(c.r, c.g, c.b);
    }
    const count = geo.index ? geo.index.count : coords.count;
    for (let i = 0; i < count; i++) {
      const v = base + (geo.index ? geo.index.getX(i) : i);
      idx.push(v);
      if (m.children.length) rimIdx.push(v);
    }
    geo.dispose();
    root.remove(m);
  }
  const geo = new T.BufferGeometry();
  for (const [key, data] of Object.entries({ position: pos, normal, color }))
    geo.setAttribute(key, new T.Float32BufferAttribute(data, 3));
  geo.setIndex(idx);
  const combined = parts[0].material.clone();
  combined.onBeforeCompile = parts[0].material.onBeforeCompile;
  combined.vertexColors = true;
  combined.color.set(0xffffff);
  const shape = mesh(root, geo, combined, 0, 0, 0);
  if (rimIdx.length) {
    const outline = new T.BufferGeometry();
    outline.setAttribute('position', geo.attributes.position);
    outline.setAttribute('normal', geo.attributes.normal);
    outline.setIndex(rimIdx);
    shape.add(new T.Mesh(outline, outlines.get(0.0026)));
  }
}
