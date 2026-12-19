const KEY_ACTIONS = {
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  KeyW: 'jump', ArrowUp: 'jump', Space: 'jump', KeyJ: 'attack', KeyZ: 'attack',
  KeyK: 'dodge', KeyX: 'dodge', ShiftLeft: 'dodge', ShiftRight: 'dodge',
};
export function createInput({ controls, canvas, onPause, onBlur, onMute, onGesture, onFirstTouch } = {}) {
  const held = new Set(), pressed = new Set();
  const keyHeld = new Set();
  let firstTouchSeen = false;
  function keydown(event) {
    const action = KEY_ACTIONS[event.code];
    if (action) { event.preventDefault(); if (!keyHeld.has(event.code)) pressed.add(action); keyHeld.add(event.code); held.add(action); onGesture?.(); }
    if (!event.repeat && (event.code === 'Escape' || event.code === 'KeyP')) { event.preventDefault(); onPause?.(); }
    if (!event.repeat && event.code === 'KeyM') { event.preventDefault(); onMute?.(); }
  }
  function keyup(event) {
    const action = KEY_ACTIONS[event.code];
    if (action) { keyHeld.delete(event.code); if (![...keyHeld].some((code) => KEY_ACTIONS[code] === action)) held.delete(action); }
  }
  window.addEventListener('keydown', keydown); window.addEventListener('keyup', keyup);
  const pointerButtons = [];
  const firstPointer = (event) => {
    if (!firstTouchSeen && event.pointerType === 'touch') { firstTouchSeen = true; onFirstTouch?.(); }
    if (event.target === canvas && event.pointerType === 'mouse') { pressed.add('attack'); onGesture?.(); }
    if (event.target === canvas) onGesture?.();
  };
  window.addEventListener('pointerdown', firstPointer, { passive: true });
  controls?.querySelectorAll('[data-action]').forEach((button) => {
    const action = button.dataset.action;
    const down = (event) => {
      event.preventDefault(); button.setPointerCapture?.(event.pointerId); held.add(action); pressed.add(action); onGesture?.();
      if (!firstTouchSeen && event.pointerType === 'touch') { firstTouchSeen = true; onFirstTouch?.(); }
    };
    const up = (event) => { event.preventDefault(); held.delete(action); };
    button.addEventListener('pointerdown', down); button.addEventListener('pointerup', up); button.addEventListener('pointercancel', up); button.addEventListener('lostpointercapture', up);
    pointerButtons.push(() => { button.removeEventListener('pointerdown', down); button.removeEventListener('pointerup', up); button.removeEventListener('pointercancel', up); button.removeEventListener('lostpointercapture', up); });
  });
  const pauseOnBlur = () => onBlur?.();
  const visibility = () => { if (document.hidden) onBlur?.(); };
  window.addEventListener('blur', pauseOnBlur); document.addEventListener('visibilitychange', visibility);
  const input = {
    sample() {
      const jumpPressed = pressed.delete('jump'), attackPressed = pressed.delete('attack'), dodgePressed = pressed.delete('dodge');
      const result = { left: held.has('left'), right: held.has('right'), jumpPressed, jumpHeld: held.has('jump'), attackPressed, dodgePressed };
      return result;
    },
    clear() { held.clear(); pressed.clear(); keyHeld.clear(); },
    dispose() { window.removeEventListener('keydown', keydown); window.removeEventListener('keyup', keyup); window.removeEventListener('blur', pauseOnBlur); window.removeEventListener('pointerdown', firstPointer); document.removeEventListener('visibilitychange', visibility); pointerButtons.forEach((remove) => remove()); },
  };
  return input;
}
