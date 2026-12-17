import type Phaser from 'phaser';

/** Game event fired when the rotate prompt appears, so a running scene can pause. */
export const PORTRAIT_EVENT = 'cb:portrait';
export const ROTATE_OVERLAY_ID = 'cb-rotate';

/** Touch-first devices only: desktops (fine pointer or hover) never see the prompt. */
export function isTouchDevice(win: Pick<Window, 'matchMedia' | 'navigator'> = window): boolean {
  const coarse = win.matchMedia?.('(pointer: coarse)').matches ?? false;
  const noHover = win.matchMedia?.('(hover: none)').matches ?? false;
  return coarse && (noHover || win.navigator.maxTouchPoints > 0);
}

export function isPortraitTouch(win: Window = window): boolean {
  return isTouchDevice(win) && win.innerHeight > win.innerWidth;
}

/**
 * Full-screen "rotate your phone" prompt for touch devices held upright.
 * It covers the canvas, so taps never reach the game while it is shown.
 */
export function installRotatePrompt(game: Phaser.Game, label: string): void {
  if (typeof document === 'undefined' || document.getElementById(ROTATE_OVERLAY_ID)) return;
  const overlay = document.createElement('div');
  overlay.id = ROTATE_OVERLAY_ID;
  overlay.setAttribute('role', 'alert');
  overlay.style.cssText = [
    'position:fixed', 'inset:0', 'z-index:2147483000', 'display:none',
    'flex-direction:column', 'align-items:center', 'justify-content:center', 'gap:24px',
    'background:#120926', 'color:#ffd95a', 'text-align:center', 'padding:32px',
    'font:bold 26px/1.35 system-ui,-apple-system,"PingFang TC","Noto Sans TC",sans-serif',
    'touch-action:none', 'user-select:none',
  ].join(';');
  const phone = document.createElement('div');
  phone.setAttribute('aria-hidden', 'true');
  phone.style.cssText = 'width:64px;height:108px;border:6px solid #42f5ff;border-radius:14px;transform:rotate(90deg)';
  const text = document.createElement('div');
  text.textContent = label;
  overlay.append(phone, text);
  document.body.appendChild(overlay);

  let shown = false;
  const update = (): void => {
    const portrait = isPortraitTouch();
    if (portrait === shown) return;
    shown = portrait;
    overlay.style.display = portrait ? 'flex' : 'none';
    if (portrait) game.events.emit(PORTRAIT_EVENT);
  };
  window.addEventListener('resize', update);
  window.addEventListener('orientationchange', update);
  update();
}
