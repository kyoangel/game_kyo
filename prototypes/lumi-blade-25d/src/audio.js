export function createAudio() {
  let context = null, master = null, muted = false, unlocked = false, pad = null, heartbeatAt = 0;
  try { muted = localStorage.getItem('gk:muted') === '1'; } catch (_error) { muted = false; }
  function unlock() {
    if (unlocked) { context?.resume?.(); return; }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      context = new AudioContextClass(); master = context.createGain(); master.gain.value = muted ? 0 : 0.42; master.connect(context.destination);
      context.resume(); unlocked = true;
    } catch (_error) { context = null; }
  }
  function tone(frequency, duration, type = 'sine', gain = 0.15, delay = 0, endFrequency = frequency) {
    if (!context || !master) return;
    const now = context.currentTime + delay, osc = context.createOscillator(), amp = context.createGain();
    osc.type = type; osc.frequency.setValueAtTime(frequency, now); osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), now + duration);
    amp.gain.setValueAtTime(0.0001, now); amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), now + 0.012); amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(amp); amp.connect(master); osc.start(now); osc.stop(now + duration + 0.02);
  }
  function noise(duration = 0.16, gain = 0.12, cutoff = 1800) {
    if (!context || !master) return;
    const length = Math.floor(context.sampleRate * duration), buffer = context.createBuffer(1, length, context.sampleRate), data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource(), filter = context.createBiquadFilter(), amp = context.createGain();
    source.buffer = buffer; filter.type = 'lowpass'; filter.frequency.value = cutoff;
    amp.gain.value = gain; source.connect(filter); filter.connect(amp); amp.connect(master); source.start();
  }
  function play(name, variant = 0) {
    if (!unlocked || muted) return;
    switch (name) {
      case 'whoosh': noise(variant === 3 ? 0.24 : 0.14, variant === 3 ? 0.18 : 0.11, variant === 3 ? 1000 : 2400); break;
      case 'hit': tone(105, 0.12, 'triangle', 0.2, 0, 55); tone(980, 0.035, 'square', 0.045); break;
      case 'perfect': tone(720, 0.25, 'sine', 0.12, 0, 1150); tone(1080, 0.3, 'sine', 0.1, 0.12, 1540); break;
      case 'hurt': tone(170, 0.28, 'sawtooth', 0.14, 0, 65); break;
      case 'tick': tone(1250, 0.055, 'square', 0.055, 0, 820); break;
      case 'heal': tone(520, 0.4, 'sine', 0.1, 0, 980); tone(780, 0.45, 'sine', 0.08, 0.1, 1160); break;
      case 'pick': tone(440, 0.16, 'triangle', 0.09, 0, 660); tone(660, 0.18, 'triangle', 0.09, 0.1, 880); break;
      case 'heartbeat': tone(58, 0.16, 'sine', 0.13); tone(46, 0.13, 'sine', 0.08, 0.19); break;
      default: break;
    }
  }
  function setMuted(value) {
    muted = Boolean(value);
    try { localStorage.setItem('gk:muted', muted ? '1' : '0'); } catch (_error) { /* storage may be unavailable */ }
    if (master && context) master.gain.setTargetAtTime(muted ? 0 : 0.42, context.currentTime, 0.03);
    return muted;
  }
  function update(sim) {
    if (!unlocked || muted || !context) return;
    if (sim.currentSegment === 'C') {
      if (!pad) {
        const oscA = context.createOscillator(), oscB = context.createOscillator(), amp = context.createGain();
        oscA.type = 'sine'; oscB.type = 'triangle'; oscA.frequency.value = 110; oscB.frequency.value = 164.81; amp.gain.value = 0.018;
        oscA.connect(amp); oscB.connect(amp); amp.connect(master); oscA.start(); oscB.start(); pad = { oscA, oscB, amp };
      }
    } else if (pad) { pad.oscA.stop(); pad.oscB.stop(); pad = null; }
    if (sim.player.hp / sim.player.maxHp < 0.3 && sim.time - heartbeatAt > 1.05) { play('heartbeat'); heartbeatAt = sim.time; }
  }
  function dispose() { if (pad) { try { pad.oscA.stop(); pad.oscB.stop(); } catch (_error) { /* already stopped */ } pad = null; } context?.close?.(); }
  return { unlock, play, setMuted, get muted() { return muted; }, update, dispose };
}
