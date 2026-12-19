import { SEGMENTS } from './level.js';
import { TUNING } from './sim.js';
const THREE = window.THREE;

const PALETTES = {
  A: { sky: 0x85b6bd, far: 0x456e74, near: 0x294b50, ground: 0x53634a, light: 0xffefcf },
  B: { sky: 0x526b7a, far: 0x314b5b, near: 0x263949, ground: 0x454d49, light: 0xffb184 },
  T: { sky: 0x425e79, far: 0x345571, near: 0x264460, ground: 0x344553, light: 0x9cd9ed },
  C: { sky: 0xa3c5b1, far: 0x789c83, near: 0x567e6b, ground: 0x738967, light: 0xfff0bb },
  D: { sky: 0x414e68, far: 0x303f58, near: 0x252f48, ground: 0x454b54, light: 0xff9b7c },
  E: { sky: 0x594662, far: 0x67485d, near: 0x48394f, ground: 0x65565a, light: 0xffd1a0 },
};

function material(color, roughness = 0.75, emissive = 0x000000) {
  return new THREE.MeshStandardMaterial({ color, roughness, emissive, emissiveIntensity: emissive ? 0.45 : 0 });
}
function mesh(geometry, mat, parent, position, scale) {
  const item = new THREE.Mesh(geometry, mat);
  item.position.set(...position);
  if (scale) item.scale.set(...scale);
  item.castShadow = true;
  item.receiveShadow = true;
  parent.add(item);
  return item;
}
function group(parent, name, position = [0, 0, 0]) {
  const item = new THREE.Group(); item.name = name; item.position.set(...position); parent.add(item); return item;
}
function sphere(parent, mat, position, scale, geometry = new THREE.SphereGeometry(1, 20, 14)) {
  return mesh(geometry, mat, parent, position, scale);
}
function box(parent, mat, position, scale) {
  return mesh(new THREE.BoxGeometry(...scale), mat, parent, position);
}

function makeLumi(scene) {
  const rig = group(scene, 'Lumi');
  const cream = material(0xffe7bf, 0.36), orange = material(0xff774b, 0.5), dark = material(0x25332e, 0.5);
  const visor = material(0x152830, 0.2), glow = material(0x9dffd2, 0.27, 0x4cc994), sole = material(0x35483e, 0.8);
  const head = group(rig, 'head', [0, 2.65, 0]);
  sphere(head, cream, [0, 0, 0], [1.02, 0.85, 0.71]);
  sphere(head, dark, [0, -0.02, 0.56], [0.9, 0.68, 0.22]);
  sphere(head, visor, [0, -0.005, 0.63], [0.855, 0.635, 0.2]);
  for (const x of [-0.29, 0.29]) sphere(head, glow, [x, -0.04, 0.811], [0.095, 0.19, 0.032]);
  for (const x of [-1, 1]) {
    sphere(head, cream, [x, -0.04, 0], [0.17, 0.3, 0.34]);
    sphere(head, dark, [x * 1.11, -0.04, 0.02], [0.045, 0.19, 0.21]);
  }
  sphere(head, cream, [0, 0.82, 0], [0.2, 0.1, 0.19]);
  mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.42, 16), dark, head, [0, 1.02, 0]);
  sphere(head, glow, [0, 1.28, 0], [0.17, 0.17, 0.17]);
  sphere(rig, dark, [0, 1.88, 0], [0.39, 0.14, 0.37]);
  sphere(rig, orange, [0, 1.19, 0], [0.61, 0.66, 0.42]);
  const collar = mesh(new THREE.TorusGeometry(0.43, 0.14, 12, 40), orange, rig, [0, 1.81, 0]); collar.rotation.x = Math.PI / 2;
  sphere(rig, dark, [0.25, 1.44, 0.4], [0.11, 0.11, 0.035]); sphere(rig, glow, [0.25, 1.44, 0.43], [0.078, 0.078, 0.024]);
  sphere(rig, dark, [0, 1.28, -0.47], [0.44, 0.48, 0.2]);
  for (const x of [-0.25, 0.25]) sphere(rig, cream, [x, 1.25, -0.63], [0.12, 0.34, 0.13]);
  const arms = {}, legs = {};
  for (const [side, x] of [['L', -0.64], ['R', 0.64]]) {
    arms[side] = group(rig, `shoulder-${side}`, [x, 1.58, 0]);
    sphere(arms[side], dark, [0, -0.04, 0], [0.18, 0.2, 0.18]);
    sphere(arms[side], orange, [0, -0.28, 0], [0.17, 0.27, 0.17]);
    sphere(arms[side], cream, [0, -0.5, 0.01], [0.17, 0.1, 0.17]);
    sphere(arms[side], cream, [0, -0.65, 0.02], [0.2, 0.22, 0.17]);
    sphere(arms[side], cream, [side === 'R' ? -0.12 : 0.12, -0.6, 0.12], [0.085, 0.12, 0.075]);
    legs[side] = group(rig, `hip-${side}`, [x * 0.49, 0.59, 0]);
    sphere(legs[side], dark, [0, -0.045, 0], [0.19, 0.15, 0.19]);
    sphere(legs[side], orange, [0, -0.2, 0.005], [0.19, 0.22, 0.2]);
    sphere(legs[side], cream, [0, -0.35, 0.085], [0.25, 0.22, 0.32]);
    sphere(legs[side], sole, [0, -0.49, 0.085], [0.25, 0.055, 0.32]);
  }
  const slash = mesh(new THREE.TorusGeometry(1.6, 0.045, 7, 48, Math.PI * 0.78), material(0xc2fff0, 0.25, 0x7dffe5), rig, [0.75, 1.25, 0.35]);
  slash.rotation.set(0.4, 0, -0.8); slash.visible = false;
  return { root: rig, head, arms, legs, slash };
}

function makeGloom(scene) {
  const root = group(scene, 'Gloom');
  const dark = material(0x211d36, 0.6), purple = material(0x514462, 0.55), eye = material(0xffc781, 0.2, 0xff804a);
  const body = sphere(root, purple, [0, 0.83, 0], [0.62, 0.84, 0.48]);
  for (const x of [-0.42, 0.42]) sphere(root, dark, [x, 1.53, 0], [0.18, 0.4, 0.17], new THREE.ConeGeometry(0.22, 0.6, 7));
  for (const x of [-0.23, 0.23]) sphere(root, eye, [x, 1.07, 0.42], [0.09, 0.12, 0.04]);
  const arm = group(root, 'club-arm', [0.45, 1.1, 0]);
  sphere(arm, dark, [0.18, -0.12, 0], [0.16, 0.36, 0.16]);
  sphere(arm, purple, [0.3, -0.42, 0], [0.2, 0.24, 0.2]);
  sphere(arm, dark, [0.38, -0.65, 0], [0.19, 0.38, 0.19], new THREE.CylinderGeometry(0.12, 0.21, 0.7, 8));
  return { root, body, arm, materials: [dark, purple, eye] };
}

function makeBrute(scene) {
  const root = group(scene, 'Brute');
  const dark = material(0x171a29, 0.62), hide = material(0x482b39, 0.46), plate = material(0x82424a, 0.42), bone = material(0xe2d1a8, 0.48), eye = material(0xff715e, 0.2, 0xff4135);
  const torso = box(root, dark, [0, 1.65, 0], [1.25, 1.45, 0.8]);
  box(root, hide, [0, 1.73, 0.43], [0.78, 0.72, 0.18]);
  box(root, dark, [0, 0.72, 0], [0.92, 0.78, 0.65]);
  sphere(root, hide, [0, 2.7, 0], [0.85, 0.74, 0.7]);
  for (const x of [-0.78, 0.78]) sphere(root, plate, [x, 2.02, 0], [0.34, 0.42, 0.48]);
  const chestGem = mesh(new THREE.OctahedronGeometry(0.31, 1), material(0xff633f, 0.2, 0xff351d), root, [0, 1.83, 0.58], [0.9, 1.15, 0.72]);
  chestGem.rotation.z = Math.PI / 4;
  sphere(root, material(0xffd1a1, 0.18, 0xff7c3a), [0, 1.85, 0.78], [0.07, 0.13, 0.035]);
  for (const x of [-0.58, 0.58]) mesh(new THREE.ConeGeometry(0.24, 0.9, 8), bone, root, [x, 3.2, 0]);
  for (const x of [-0.25, 0.25]) sphere(root, eye, [x, 2.78, 0.62], [0.11, 0.11, 0.05]);
  const arm = group(root, 'heavy-arm', [0.82, 1.95, 0]);
  box(arm, plate, [0.25, -0.32, 0], [0.55, 0.75, 0.58]);
  box(arm, dark, [0.32, -0.9, 0], [0.62, 0.65, 0.66]);
  for (const x of [-0.28, 0.28]) mesh(new THREE.ConeGeometry(0.12, 0.55, 6), bone, arm, [0.45, -1.3, x]);
  for (const x of [-0.48, 0.48]) box(root, dark, [x, 0.22, 0.08], [0.42, 0.48, 0.5]);
  return { root, torso, arm, materials: [dark, hide, plate, bone, eye, chestGem.material] };
}

export function createRenderer(canvas, labelsEl) {
  if (!THREE || !canvas) return { available: false, resize() {}, render() {}, dispose() {} };
  try {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    const scene = new THREE.Scene(); scene.background = new THREE.Color(PALETTES.A.sky); scene.fog = new THREE.Fog(PALETTES.A.sky, 32, 110);
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 180);
    const cameraTarget = new THREE.Vector3(0, 1.3, 0);
    const ambient = new THREE.HemisphereLight(0xf4fff3, 0x42505b, 1.0); scene.add(ambient);
    const key = new THREE.DirectionalLight(0xfff0d9, 1.55); key.position.set(-3, 12, 8); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); key.shadow.camera.left = -18; key.shadow.camera.right = 18; key.shadow.camera.top = 14; key.shadow.camera.bottom = -8; key.shadow.bias = -0.001; scene.add(key);
    const fill = new THREE.DirectionalLight(0xa3e8d2, 0.65); fill.position.set(4, 5, -3); scene.add(fill);
    const groundMat = material(0x53634a, 0.92);
    for (const [start, end] of [[-18, 21], [24, 114]]) box(scene, groundMat, [(start + end) / 2, -0.28, 0], [end - start, 0.56, 12]);
    const shadowFloor = mesh(new THREE.PlaneGeometry(140, 35), new THREE.ShadowMaterial({ opacity: 0.16 }), scene, [48, -0.565, -1]); shadowFloor.rotation.x = -Math.PI / 2; shadowFloor.receiveShadow = true;
    const pitMat = material(0x151c2a, 0.95); box(scene, pitMat, [22.5, -0.78, 0.5], [3.1, 0.42, 10]);
    const platformMat = material(0x83928a, 0.78);
    for (const segment of SEGMENTS) for (const p of segment.platforms) box(scene, platformMat, [(p.start + p.end) / 2, p.y - 0.16, 0], [p.end - p.start, 0.32, 3.5]);
    const backdrop = [];
    const hillMat = material(0x36565b, 1), hillMat2 = material(0x46676a, 1), treeMat = material(0x25464b, 1), moteMat = material(0xafe8ef, 0.35, 0x5299bd);
    for (let i = 0; i < 28; i += 1) {
      const x = i * 5.5 - 5;
      const hill = sphere(scene, i % 2 ? hillMat : hillMat2, [x, -1.4 + (i % 4) * 0.16, -12 - (i % 3) * 2], [3.6 + (i % 3), 2.5 + (i % 4) * 0.25, 0.55]); backdrop.push({ obj: hill, factor: 0.16 });
      if (i % 2 === 0) {
        const tree = group(scene, 'distant-tree', [x + 1.2, 0, -8]);
        mesh(new THREE.ConeGeometry(0.85, 3.2, 7), treeMat, tree, [0, 2, 0]); mesh(new THREE.CylinderGeometry(0.16, 0.21, 1.2, 7), material(0x56473b), tree, [0, 0.65, 0]); backdrop.push({ obj: tree, factor: 0.28 });
      }
    }
    const motes = [];
    for (let i = 0; i < 24; i += 1) { const m = sphere(scene, moteMat, [Math.random() * 96, 0.5 + Math.random() * 4.5, -2 + Math.random() * 3], [0.05, 0.05, 0.05]); motes.push(m); }
    const lumi = makeLumi(scene);
    const traveler = lumi.root;
    scene.userData.lumiRoot = traveler;
    const enemyViews = new Map();
    const decals = new Map();
    const labelSprites = new Map();
    const arenaWall = box(scene, material(0x1c2337, 0.9), [66.15, 6, -5], [0.35, 12, 10]); arenaWall.visible = false;
    const arenaWall2 = box(scene, material(0x1c2337, 0.9), [95.9, 6, -5], [0.35, 12, 10]); arenaWall2.visible = false;
    const arenaDecor = group(scene, 'arena-decor');
    const pillarDark = material(0x252437, 0.86), pillarEdge = material(0x74505a, 0.62), pillarGlow = material(0xff925e, 0.35, 0xb83220);
    for (const x of [69, 76, 86, 93]) {
      mesh(new THREE.CylinderGeometry(0.72, 0.9, 6.8, 8), pillarDark, arenaDecor, [x, 3.25, -4.5]);
      mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.38, 8), pillarEdge, arenaDecor, [x, 6.75, -4.5]);
      mesh(new THREE.CylinderGeometry(1.12, 1.12, 0.3, 8), pillarDark, arenaDecor, [x, -0.05, -4.5]);
      const rune = mesh(new THREE.BoxGeometry(0.08, 1.6, 0.06), pillarGlow, arenaDecor, [x, 3.3, -3.72]);
      rune.material = pillarGlow;
    }
    const arenaRingMat = new THREE.MeshBasicMaterial({ color: 0xffad78, transparent: true, opacity: 0.52, depthWrite: false });
    const arenaRing = mesh(new THREE.TorusGeometry(1, 0.055, 8, 96), arenaRingMat, arenaDecor, [81, 0.04, -0.2], [11, 8, 1]);
    arenaRing.rotation.x = Math.PI / 2; arenaRing.renderOrder = 4;
    const arenaInner = mesh(new THREE.TorusGeometry(1, 0.025, 6, 96), new THREE.MeshBasicMaterial({ color: 0x9e8db8, transparent: true, opacity: 0.5, depthWrite: false }), arenaDecor, [81, 0.035, -0.18], [7.2, 5.5, 1]);
    arenaInner.rotation.x = Math.PI / 2; arenaInner.renderOrder = 4;
    const horizon = mesh(new THREE.CircleGeometry(12, 64), new THREE.MeshBasicMaterial({ color: 0xffbb90, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide }), arenaDecor, [81, 5.5, -13]); horizon.renderOrder = 0;
    const rest = SEGMENTS.find((segment) => segment.id === 'C');
    const sanctuary = group(scene, 'sanctuary');
    const pool = mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshBasicMaterial({ color: 0x9ce7c4, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }), sanctuary, [42, 0.015, 0], [3.8, 3.8, 1]);
    pool.rotation.x = -Math.PI / 2; pool.renderOrder = 2;
    const poolRing = mesh(new THREE.TorusGeometry(1, 0.035, 8, 80), new THREE.MeshBasicMaterial({ color: 0xbaffdd, transparent: true, opacity: 0.58, depthWrite: false }), sanctuary, [42, 0.035, 0], [3.25, 3.25, 1]);
    poolRing.rotation.x = Math.PI / 2; poolRing.renderOrder = 3;
    const crystalRoot = group(sanctuary, 'heal-crystal', [rest?.heal?.x ?? 39, 0, 0.45]);
    const crystalMat = material(0x86f2d0, 0.22, 0x3bdfa8);
    const crystal = mesh(new THREE.IcosahedronGeometry(0.48, 1), crystalMat, crystalRoot, [0, 1.22, 0], [0.72, 1.3, 0.72]);
    const crystalCore = mesh(new THREE.OctahedronGeometry(0.31, 0), material(0xe2fff0, 0.2, 0x8dffd8), crystalRoot, [0, 1.22, 0.02]);
    const crystalLight = new THREE.PointLight(0x80ffd0, 2.3, 8); crystalLight.position.set(0, 1.5, 0.2); crystalRoot.add(crystalLight);
    const pedestalRoot = group(sanctuary, 'upgrade-pedestal', [rest?.pick?.x ?? 42, 0, 0.4]);
    const pedestalMat = material(0x9b8060, 0.58), pedestalAccent = material(0xe4c58a, 0.3, 0x9d6e30);
    mesh(new THREE.CylinderGeometry(0.85, 1.0, 0.36, 12), pedestalMat, pedestalRoot, [0, 0.18, 0]);
    mesh(new THREE.CylinderGeometry(0.58, 0.72, 0.45, 10), pedestalAccent, pedestalRoot, [0, 0.55, 0]);
    mesh(new THREE.TorusGeometry(0.68, 0.045, 8, 32), pedestalAccent, pedestalRoot, [0, 0.82, 0]);
    for (const x of [-0.32, 0, 0.32]) mesh(new THREE.BoxGeometry(0.16, 0.42, 0.08), material(x === 0 ? 0xff976f : 0x94e5cb, 0.32, x === 0 ? 0xff4d2f : 0x429c83), pedestalRoot, [x, 1.12 + (x === 0 ? 0.1 : 0), 0]);
    let width = 1, height = 1, actorCache = null, currentSegment = 'A', cameraVelocityX = 0;
    const flashUntil = new Map();
    function resize() {
      const rect = canvas.getBoundingClientRect(); width = Math.max(1, rect.width); height = Math.max(1, rect.height);
      renderer.setSize(width, height, false); camera.aspect = width / height;
      const fovHalf = THREE.MathUtils.degToRad(camera.fov / 2);
      const desiredWidth = Math.max(11, width / height > 1 ? 18 : 11);
      const distance = Math.max(14, desiredWidth / (2 * Math.tan(fovHalf) * camera.aspect));
      camera.position.set(cameraTarget.x, cameraTarget.y + 1.5, distance); camera.lookAt(cameraTarget); camera.updateProjectionMatrix();
    }
    function makeEnemyView(enemy) {
      const model = enemy.kind === 'Brute' ? makeBrute(scene) : makeGloom(scene);
      const fillMat = new THREE.MeshBasicMaterial({ color: 0xff382d, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthTest: false, depthWrite: false });
      const outlineMat = new THREE.LineBasicMaterial({ color: 0xffd7a1, transparent: true, opacity: 0.98, depthTest: false, depthWrite: false });
      const edgeMarkMat = new THREE.MeshBasicMaterial({ color: 0xffd7a1, transparent: true, opacity: 0.98, side: THREE.DoubleSide, depthTest: false, depthWrite: false });
      const addPlane = (geometry, material, order = 101) => {
        const object = new THREE.Mesh(geometry, material); object.visible = false; object.renderOrder = order; scene.add(object); return object;
      };
      const addOutline = (geometry, order = 102) => {
        const object = new THREE.LineSegments(new THREE.EdgesGeometry(geometry), outlineMat);
        object.visible = false; object.renderOrder = order; scene.add(object); return object;
      };
      const swingGeometry = new THREE.PlaneGeometry(1, 2);
      const swingFill = addPlane(swingGeometry, fillMat);
      const swingOutline = addOutline(swingGeometry);
      const slamGeometry = new THREE.PlaneGeometry(1, 0.5);
      const slamLeft = addPlane(slamGeometry, fillMat);
      const slamRight = addPlane(slamGeometry, fillMat);
      const slamOutline = addOutline(new THREE.PlaneGeometry(TUNING.bruteSlamRadius * 2, 0.5));
      const slamEdgeLeft = addPlane(new THREE.PlaneGeometry(0.08, 0.8), edgeMarkMat, 103);
      const slamEdgeRight = addPlane(new THREE.PlaneGeometry(0.08, 0.8), edgeMarkMat, 103);
      const lungeGeometry = new THREE.PlaneGeometry(1, 1.2);
      const lungeFill = addPlane(lungeGeometry, fillMat);
      const lungeOutline = addOutline(new THREE.PlaneGeometry(TUNING.bruteLungeDistance, 1.2));
      const warning = { fillMat, outlineMat, swingFill, swingOutline, slamLeft, slamRight, slamOutline, slamEdgeLeft, slamEdgeRight, lungeFill, lungeOutline };
      const alert = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeAlertTexture(), transparent: true, depthTest: false, depthWrite: false }));
      alert.scale.set(1.02, 1.02, 1); alert.renderOrder = 104; scene.add(alert); alert.visible = false;
      return { ...model, warning, alert, kind: enemy.kind, original: model.materials.map((mat) => ({ mat, color: mat.color.clone(), emissive: mat.emissive.clone() })) };
    }
    function makeAlertTexture() {
      const c = document.createElement('canvas'); c.width = 128; c.height = 128; const ctx = c.getContext('2d');
      ctx.shadowColor = '#190f1b'; ctx.shadowBlur = 12; ctx.fillStyle = '#f53634'; ctx.beginPath(); ctx.arc(64, 64, 56, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0; ctx.lineWidth = 9; ctx.strokeStyle = '#fff2bb'; ctx.stroke();
      ctx.font = '900 96px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = 15; ctx.strokeStyle = '#451722'; ctx.strokeText('!', 64, 66);
      ctx.fillStyle = '#fff8cf'; ctx.fillText('!', 64, 66);
      const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; return tex;
    }
    function ensureEnemy(enemy) { if (!enemyViews.has(enemy.id)) enemyViews.set(enemy.id, makeEnemyView(enemy)); return enemyViews.get(enemy.id); }
    function poseLumi(player, time) {
      traveler.position.set(player.x, player.y, 0); traveler.rotation.y = player.facing < 0 ? Math.PI : 0;
      const attack = player.attack; const phase = attack?.phase ?? (player.hurtUntil > time ? 'hurt' : player.dodgeFrames > 0 ? 'dodge' : !player.grounded ? 'jump' : Math.abs(player.vx) > 0.25 ? 'run' : 'idle');
      const tables = {
        idle: { arm: -0.12, leg: 0.02, body: 1 }, run: { arm: -0.42, leg: 0.54, body: 1 }, jump: { arm: -0.72, leg: -0.18, body: 1.04 },
        dodge: { arm: 0.8, leg: -0.15, body: 0.82 }, hurt: { arm: 1.05, leg: 0.2, body: 0.94 }, windup: { arm: -1.1, leg: -0.16, body: 1.08 },
        active: { arm: 0.58, leg: 0.22, body: 0.94 }, recover: { arm: -0.25, leg: -0.05, body: 1 },
      };
      const pose = tables[phase] ?? tables.idle; const runPhase = time * 12;
      traveler.scale.set(phase === 'hurt' ? 0.94 : 1, pose.body, 1);
      traveler.position.y += phase === 'run' ? Math.abs(Math.sin(runPhase)) * 0.06 : 0;
      traveler.rotation.z = phase === 'dodge' ? -0.48 : phase === 'hurt' ? 0.12 : 0;
      traveler.userData.rigArms = traveler.userData.rigArms || null;
      // Pivots are attached to rig groups and stored on the visible model.
      traveler.children[0].children.forEach((child) => {
        if (child.name.startsWith('shoulder-')) { child.rotation.z = (child.name.endsWith('L') ? -1 : 1) * pose.arm; }
        if (child.name.startsWith('hip-')) { child.rotation.z = phase === 'run' ? Math.sin(runPhase + (child.name.endsWith('L') ? 0 : Math.PI)) * 0.42 : pose.leg; }
      });
      traveler.userData.slash = phase === 'active';
      return phase;
    }
    function render(sim, dt = 1 / 60, trauma = 0, timeBreak = false) {
      const segment = sim.currentSegment || 'A';
      const frozen = sim.hitstop > 0 && actorCache;
      const actorState = frozen ? actorCache : { player: structuredClone(sim.player), enemies: structuredClone(sim.enemies) };
      if (!frozen) actorCache = actorState;
      const player = actorState.player;
      if (segment !== currentSegment) {
        currentSegment = segment; const palette = PALETTES[segment] ?? PALETTES.A;
        scene.background.setHex(palette.sky); scene.fog.color.setHex(palette.sky); groundMat.color.setHex(palette.ground);
        key.color.setHex(palette.light); ambient.color.setHex(segment === 'C' ? 0xfff4cf : 0xf4fff3);
      }
      const arenaBoss = actorState.enemies.find((enemy) => enemy.kind === 'Brute');
      const isArena = segment === 'E';
      const baseViewWidth = Math.max(width / height > 1 ? 18 : 11, 11);
      const desiredWidth = isArena && arenaBoss ? Math.max(baseViewWidth, Math.abs(arenaBoss.x - player.x) + 4) : baseViewWidth;
      const arenaMidpoint = arenaBoss ? (player.x + arenaBoss.x) / 2 : 81;
      const desiredX = isArena ? THREE.MathUtils.clamp(arenaMidpoint, 66.65, 95.4) : player.x + player.facing * 2.5;
      const smoothTime = 0.25, omega = 2 / smoothTime, exp = Math.exp(-omega * Math.max(0, dt));
      const change = cameraTarget.x - desiredX; const temp = (cameraVelocityX + omega * change) * dt;
      cameraVelocityX = (cameraVelocityX - omega * temp) * exp;
      cameraTarget.x = desiredX + (change + temp) * exp;
      const verticalOffset = player.y + 1.2 - cameraTarget.y;
      if (Math.abs(verticalOffset) > 0.75) cameraTarget.y += verticalOffset - Math.sign(verticalOffset) * 0.75;
      const fovHalf = THREE.MathUtils.degToRad(camera.fov / 2); const dist = Math.max(14, desiredWidth / (2 * Math.tan(fovHalf) * camera.aspect));
      const shake = trauma * trauma; const angle = Math.min(1.2, shake * 1.2) * Math.PI / 180;
      camera.position.set(cameraTarget.x + (Math.random() - 0.5) * shake * 0.06, cameraTarget.y + 1.5 + (Math.random() - 0.5) * shake * 0.08, dist);
      camera.lookAt(cameraTarget); camera.rotateZ((Math.random() - 0.5) * angle);
      if (segment === 'E') { arenaWall.visible = true; arenaWall2.visible = true; } else { arenaWall.visible = false; arenaWall2.visible = false; }
      arenaDecor.visible = isArena;
      const phase = poseLumi(player, sim.time);
      traveler.visible = true;
      traveler.children[0].children.forEach((child) => {
        if (child.name === 'head') child.rotation.z = phase === 'windup' ? -0.1 : phase === 'hurt' ? 0.15 : 0;
      });
      lumi.slash.visible = phase === 'active';
      const wallSeconds = performance.now() / 1000;
      for (const enemy of actorState.enemies) {
        const view = ensureEnemy(enemy); view.root.visible = enemy.alive;
        view.root.position.set(enemy.x, enemy.y, enemy.kind === 'Brute' ? -0.35 : 0.35); view.root.rotation.y = enemy.facing < 0 ? Math.PI : 0;
        const telegraphFrames = Math.max(1, (enemy.attackAt - enemy.attackStartedAt) * 60);
        const attackProgress = enemy.state === 'telegraph' && enemy.stateTimer > 0 ? 1 - enemy.stateTimer / telegraphFrames : 0;
        if (view.arm) view.arm.rotation.z = enemy.state === 'telegraph' ? -1.2 * Math.max(0.15, attackProgress) : enemy.state === 'active' ? 0.6 : 0;
        if (enemy.kind === 'Brute' && view.arm) view.arm.rotation.z += enemy.state === 'telegraph' ? -0.75 : 0;
        const activeFlash = enemy.hitFlash > 0 || (flashUntil.get(enemy.id) ?? -1) > wallSeconds;
        if (!activeFlash && flashUntil.has(enemy.id)) flashUntil.delete(enemy.id);
        for (const item of view.original) {
          if (activeFlash) { item.mat.emissive.setHex(0xffffff); item.mat.emissiveIntensity = 1.4; }
          else if (enemy.state === 'telegraph') { item.mat.emissive.setHex(0xff573d); item.mat.emissiveIntensity = 0.55 + Math.sin(sim.time * 20) * 0.2; }
          else { item.mat.color.copy(item.color); item.mat.emissive.copy(item.emissive); item.mat.emissiveIntensity = item.emissive.getHex() ? 0.45 : 0; }
        }
        const threatening = enemy.state === 'telegraph';
        const move = enemy.attackKind === 'slam' ? 'slam' : enemy.attackKind === 'lunge' ? 'lunge' : 'swing';
        const warning = view.warning;
        warning.swingFill.visible = false; warning.swingOutline.visible = false;
        warning.slamLeft.visible = false; warning.slamRight.visible = false; warning.slamOutline.visible = false;
        warning.slamEdgeLeft.visible = false; warning.slamEdgeRight.visible = false;
        warning.lungeFill.visible = false; warning.lungeOutline.visible = false;
        view.alert.visible = threatening;
        if (threatening) {
          const durationFrames = Math.max(1, (enemy.attackAt - enemy.attackStartedAt) * 60);
          const fillAmount = Math.max(0, Math.min(1, 1 - enemy.stateTimer / durationFrames));
          const face = enemy.facing || -1;
          const front = enemy.kind === 'Brute' ? 0.95 : 0.62;
          const originX = enemy.x + face * front;
          const last80ms = enemy.stateTimer / 60 <= 0.08;
          const flashOn = last80ms && Math.floor(sim.time * 30) % 2 === 0;
          warning.fillMat.color.setHex(flashOn ? 0xffffff : 0xff382d);
          warning.fillMat.opacity = flashOn ? 0.68 : 0.42;
          warning.outlineMat.color.setHex(last80ms ? 0xffffff : 0xffd7a1);
          if (move === 'lunge') {
            const length = TUNING.bruteLungeDistance * fillAmount;
            const center = originX + face * length / 2;
            warning.lungeFill.position.set(center, 1.5, 0.72); warning.lungeFill.scale.set(length, 1, 1); warning.lungeFill.visible = length > 0;
            warning.lungeOutline.position.set(originX + face * TUNING.bruteLungeDistance / 2, 1.5, 0.71);
            warning.lungeOutline.scale.set(TUNING.bruteLungeDistance, 1, 1); warning.lungeOutline.visible = true;
          } else {
            if (move === 'slam') {
              const radius = TUNING.bruteSlamRadius; const halfFill = radius * fillAmount;
              warning.slamLeft.position.set(enemy.x - halfFill / 2, 0.25, 0.72); warning.slamLeft.scale.set(halfFill, 1, 1); warning.slamLeft.visible = fillAmount > 0;
              warning.slamRight.position.set(enemy.x + halfFill / 2, 0.25, 0.72); warning.slamRight.scale.set(halfFill, 1, 1); warning.slamRight.visible = fillAmount > 0;
              warning.slamOutline.position.set(enemy.x, 0.25, 0.71); warning.slamOutline.scale.set(radius * 2, 1, 1); warning.slamOutline.visible = true;
              warning.slamEdgeLeft.position.set(enemy.x - radius, 0.4, 0.73); warning.slamEdgeLeft.visible = true;
              warning.slamEdgeRight.position.set(enemy.x + radius, 0.4, 0.73); warning.slamEdgeRight.visible = true;
            } else {
              const range = enemy.attackKind === 'backhand' ? 1.8 : TUNING.gloomAttackDistance;
              const width = range * fillAmount;
              warning.swingFill.position.set(originX + face * width / 2, 1, 0.72); warning.swingFill.scale.set(width, 1, 1); warning.swingFill.visible = width > 0;
              warning.swingOutline.position.set(originX + face * range / 2, 1, 0.71); warning.swingOutline.scale.set(range, 1, 1); warning.swingOutline.visible = true;
            }
          }
          const pulse = 1 + Math.sin(sim.time * 15) * 0.1;
          view.alert.scale.set(1.02 * pulse, 1.02 * pulse, 1);
          view.alert.position.set(enemy.x, enemy.kind === 'Brute' ? 4.2 : 2.22, 0.9);
        }
      }
      sanctuary.visible = segment === 'C';
      crystalRoot.visible = segment === 'C' && !sim.healTaken;
      pedestalRoot.visible = segment === 'C' && !sim.picked;
      crystal.position.y = 1.22 + Math.sin(sim.time * 2.1) * 0.1;
      crystal.rotation.y = sim.time * 0.72;
      crystalCore.rotation.y = -sim.time * 1.15;
      crystalLight.intensity = 2.1 + Math.sin(sim.time * 2.8) * 0.45;
      pool.material.opacity = 0.15 + Math.sin(sim.time * 1.2) * 0.035;
      poolRing.rotation.y = sim.time * 0.12;
      poolRing.material.opacity = 0.5 + Math.sin(sim.time * 1.6) * 0.08;
      const tSegment = segment === 'T'; motes.forEach((m, index) => { m.visible = tSegment; m.position.y += Math.sin(sim.time * 1.4 + index) * 0.001; m.position.x += Math.sin(sim.time * 0.45 + index * 2) * 0.004; });
      backdrop.forEach(({ obj, factor }) => { obj.position.x = player.x * factor + Math.round((player.x * factor - obj.position.x) / 160) * 160; });
      renderer.render(scene, camera);
      return { phase, project: (x, y) => { const point = new THREE.Vector3(x, y, 0.8).project(camera); return { x: (point.x + 1) * width / 2, y: (-point.y + 1) * height / 2 }; } };
    }
    resize(); window.addEventListener('resize', resize, { passive: true });
    return { available: true, renderer, scene, camera, traveler, render, resize, flashEnemy(id, duration = 0.08) { flashUntil.set(id, performance.now() / 1000 + duration); }, dispose() { window.removeEventListener('resize', resize); renderer.dispose(); } };
  } catch (_error) {
    return { available: false, resize() {}, render() {}, dispose() {} };
  }
}
