export function chronoSize(viewW: number, viewH: number) {
  return viewW > 0 && viewH > viewW ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
}

export function playLayout(width: number, height: number, touch: boolean) {
  const portrait = height > width;
  const arenaScale = portrait ? 0.6 : 1;
  return {
    portrait,
    hudHeight: portrait ? 174 : touch ? 96 : 84,
    timerX: portrait ? 335 : touch ? 664 : width / 2,
    timerY: portrait || touch ? 48 : 42,
    pauseX: portrait ? width - 144 : touch ? 412 : 434,
    muteX: portrait ? width - 48 : touch ? 508 : 490,
    dashX: width - (touch ? 116 : 98),
    dashY: height - (touch ? 74 : 62),
    jumpX: width - (portrait ? 116 : 354),
    jumpY: height - (portrait ? 180 : 66),
    stallX: portrait ? width / 2 : width - 162,
    stallY: portrait ? height - 370 : height * 0.36,
    arenaScale,
    arenaY: portrait ? (height - 720 * arenaScale) / 2 - 6 : 0,
  };
}

export function resultsLayout(width: number, height: number) {
  const portrait = height > width;
  return {
    portrait,
    cx: width / 2,
    panelWidth: portrait ? 672 : 684,
    panelHeight: portrait ? 654 : 692,
    panelY: portrait ? 705 : 360,
    stage: portrait ? 80 : 56,
    title: portrait ? 151 : 111,
    medal: portrait ? 290 : 222,
    stats: portrait ? 418 : 315,
    total: portrait ? 462 : 351,
    route: portrait ? 551 : 413,
    news: portrait ? 649 : 493,
    toggle: portrait ? 752 : 620,
    action: portrait ? 850 : 606,
    secondary: portrait ? 965 : 678,
  };
}

export function compactCampLayout(width: number, height: number) {
  const portrait = height > width;
  return {
    pageSize: portrait ? 6 : 4,
    cardWidth: portrait ? 656 : 604,
    footerY: portrait ? 1080 : 624,
    card: (index: number) => ({
      x: portrait ? width / 2 : (index % 2 ? width * 0.75 : width * 0.25),
      y: portrait ? 325 + index * 124 : 213 + Math.floor(index / 2) * 146,
    }),
  };
}
