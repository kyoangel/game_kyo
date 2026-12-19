export const HANDLED_EVENTS = Object.freeze([
  'attackActive', 'attackStart', 'checkpoint', 'death', 'dodge', 'dodgeStart', 'dodgeWhiff',
  'heal', 'hit', 'hurt', 'jump', 'kill', 'land', 'perfect', 'pick', 'pit', 'respawn',
  'segmentClear', 'stagger', 'telegraph', 'telegraphEnd', 'telegraphStart', 'timeBreak',
  'tooEarly', 'tooLate', 'upgrade', 'win',
]);

export function createFx({ scene, canvas, labels, audio }) {
  const THREE = window.THREE;
  const pool = [];
  for (let i = 0; i < 100; i += 1) {
    const geometry = i % 3 === 0 ? new THREE.TetrahedronGeometry(0.1) : new THREE.IcosahedronGeometry(0.08, 0);
    const object = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 }));
    object.visible = false; scene?.add(object);
    pool.push({ object, velocity: new THREE.Vector3(), life: 0, maxLife: 1 });
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.045, 8, 48), new THREE.MeshBasicMaterial({ color: 0xbaffeb, transparent: true, opacity: 0.9 }));
  ring.rotation.x = Math.PI / 2; ring.visible = false; scene?.add(ring);
  const ghosts = [];
  let trauma = 0, timeBreakUntil = 0, ringLife = 0;
  const labelKeys = { perfect: 'dodgePerfect', dodge: 'dodge', tooEarly: 'dodgeTooEarly', tooLate: 'dodgeTooLate' };

  function particle(x, y, z, color, index, spread = 1) {
    const item = pool[index % pool.length];
    item.object.position.set(x, y, z); item.object.material.color.setHex(color); item.object.material.opacity = 1; item.object.visible = true;
    item.velocity.set((Math.random() - 0.5) * 4 * spread, Math.random() * 4 * spread, (Math.random() - 0.5) * 2);
    item.life = 0.45 + Math.random() * 0.5; item.maxLife = item.life;
  }
  function burst(x, y, color, count = 10, spread = 1) {
    const start = Math.floor(Math.random() * pool.length);
    for (let i = 0; i < count; i += 1) particle(x, y, 0.6, color, start + i, spread);
  }
  function showLabel(type, event, project) {
    if (!labels || !labelKeys[type]) return;
    const point = project?.(event.x ?? 0, (event.y ?? 0) + 1.2) ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const el = document.createElement('div');
    el.className = 'float-label ' + (type === 'perfect' ? 'perfect' : type === 'dodge' ? '' : 'bad');
    el.textContent = window.lumiT(labelKeys[type]); el.style.left = point.x + 'px'; el.style.top = point.y + 'px';
    labels.append(el);
    window.setTimeout(() => { el.style.transition = 'opacity .35s'; el.style.opacity = '0'; window.setTimeout(() => el.remove(), 380); }, 520);
  }
  function spawnGhost(player) {
    const original = scene?.userData?.lumiRoot;
    if (!original) return;
    for (let i = 1; i <= 3; i += 1) {
      const root = original.clone(true); root.position.set(player.x - player.facing * i * 0.45, player.y, -0.1 * i);
      root.traverse((child) => {
        if (!child.isMesh) return;
        child.material = child.material.clone(); child.material.transparent = true; child.material.opacity = 0.22 - i * 0.035;
      });
      scene.add(root); ghosts.push({ root, life: 0.22 });
    }
  }
  function handle(event, sim, project) {
    switch (event.type) {
      case 'attackStart': audio?.play('whoosh', event.step); trauma = Math.max(trauma, event.step === 3 ? 0.45 : 0.18); break;
      case 'attackActive': break;
      case 'hit': burst(event.x, event.y + 1, 0xffedc5, event.attackIndex === 3 ? 14 : 9, 1); trauma = Math.max(trauma, event.attackIndex === 3 ? 0.45 : 0.18); audio?.play('hit', event.attackIndex); break;
      case 'kill': burst(event.x, event.y + 0.8, 0xffa26d, 12, 1.35); break;
      case 'perfect': burst(event.x, event.y + 1, 0xaaffea, 20, 1.5); ring.position.set(event.x, event.y + 0.04, 0.45); ring.scale.setScalar(0.35); ring.material.opacity = 0.9; ring.visible = true; ringLife = 0.48; trauma = Math.max(trauma, 0.35); audio?.play('perfect'); showLabel('perfect', event, project); break;
      case 'dodge': showLabel('dodge', event, project); break;
      case 'tooEarly': showLabel('tooEarly', event, project); break;
      case 'tooLate': showLabel('tooLate', event, project); break;
      case 'dodgeStart': spawnGhost(sim.player); break;
      case 'dodgeWhiff': break;
      case 'hurt': burst(event.x, event.y + 1, 0xff6255, 10, 1.4); trauma = Math.max(trauma, 0.55); audio?.play('hurt'); break;
      case 'telegraphStart': audio?.play('tick'); break;
      case 'telegraph': break;
      case 'telegraphEnd': break;
      case 'stagger': burst(event.x, event.y + 1, 0xffe5b6, 8); break;
      case 'jump': case 'land': break;
      case 'pit': burst(event.x, 0.4, 0xd9c49e, 9); break;
      case 'death': burst(event.x, event.y + 1, 0x8f7da1, 18, 1.7); break;
      case 'respawn': break;
      case 'heal': audio?.play('heal'); burst(event.x, event.y + 1, 0xb8ffbd, 14); break;
      case 'checkpoint': break;
      case 'pick': audio?.play('pick'); break;
      case 'upgrade': audio?.play('pick'); break;
      case 'segmentClear': break;
      case 'timeBreak': timeBreakUntil = sim.time + event.duration; trauma = Math.max(trauma, 0.5); break;
      case 'win': burst(event.x, event.y + 1, 0xffe4a5, 30, 2); break;
      default: break;
    }
  }
  function update(dt, simTime) {
    const safeDt = Math.min(0.05, Math.max(0, dt)); trauma = Math.max(0, trauma - 2.2 * safeDt);
    if (ringLife > 0) { ringLife -= safeDt; ring.scale.setScalar(0.35 + (0.48 - ringLife) * 2.6); ring.material.opacity = Math.max(0, ringLife / 0.48); if (ringLife <= 0) ring.visible = false; }
    for (const item of pool) {
      if (!item.object.visible) continue;
      item.life -= safeDt;
      if (item.life <= 0) { item.object.visible = false; continue; }
      item.velocity.y -= 7 * safeDt; item.object.position.addScaledVector(item.velocity, safeDt);
      item.object.material.opacity = Math.min(1, item.life / item.maxLife);
      item.object.rotation.x += safeDt * 4; item.object.rotation.y += safeDt * 3;
    }
    for (let i = ghosts.length - 1; i >= 0; i -= 1) {
      ghosts[i].life -= safeDt;
      if (ghosts[i].life <= 0) { scene.remove(ghosts[i].root); ghosts.splice(i, 1); }
    }
    if (canvas) canvas.style.filter = simTime < timeBreakUntil ? 'grayscale(.72) saturate(.55)' : '';
  }
  return { handle, update, get trauma() { return trauma; }, dispose() { pool.forEach(({ object }) => { scene?.remove(object); object.geometry.dispose(); object.material.dispose(); }); scene?.remove(ring); ring.geometry.dispose(); ring.material.dispose(); ghosts.forEach(({ root }) => scene?.remove(root)); } };
}
