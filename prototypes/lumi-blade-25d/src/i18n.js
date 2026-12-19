export const DICTIONARY = Object.freeze({
  en: Object.freeze({
    title: 'Lumi Blade', subtitle: 'Flash Step', start: 'Start', resume: 'Resume', restart: 'Restart',
    pause: 'Paused', pauseHint: 'Press Esc or P to continue', win: 'Victory', gameOver: 'Run complete',
    hp: 'HP', flash: 'FLASH', chain: 'CHAIN', timer: 'TIME', segmentA: 'First Light', segmentB: 'Broken Causeway',
    segmentT: 'The Crossing', segmentC: 'Quiet Pool', segmentD: 'Fading Steps', segmentE: 'The Arena',
    hintMove: 'Move with A/D or the arrow keys', hintJump: 'Space to jump', hintAttack: 'J to attack',
    hintDodge: 'K to Flash Step as the warning lands', hintPick: 'Choose one blessing', hintCheckpoint: 'Checkpoint reached',
    hintRotate: 'Rotate for the best view', attack: 'Attack', jump: 'Jump', dodge: 'Dodge', left: 'Move left',
    right: 'Move right', mute: 'Mute sound', unmute: 'Turn sound on', rotate: 'Rotate your device for the best view',
    dodgePerfect: 'PERFECT!', dodge: 'DODGE', dodgeTooEarly: 'TOO EARLY', dodgeTooLate: 'TOO LATE',
    enemyGloom: 'Gloom', enemyBrute: 'Brute', telegraph: 'Incoming!', slam: 'Slam', lunge: 'Lunge',
    doubleSwing: 'Double swing', backhand: 'Backhand', heal: 'Restored {n} HP', checkpoint: 'Checkpoint saved',
    cardBlade: 'Blade', cardBladeEffect: '+25% damage', cardFlash: 'Flash Window', cardFlashEffect: '+30 ms perfect window',
    cardVital: 'Vital', cardVitalEffect: '+25 maximum HP', cardPick: 'Choose one upgrade',
    resultTime: 'Run time: {time}', resultHitRate: 'Hit rate: {rate}%', resultNoDamage: 'Time without damage: {rate}%',
    resultPerfect: 'Perfect dodges: {count} ({rate}%)', resultChain: 'Best chain: {count}', resultDeaths: 'Deaths: {count}',
    resultPrevious: 'Previous best: {time}', resultNewBest: 'New personal best!', resultNoBest: 'No previous record',
    nearBrute: 'Brute {n}% left', nearGloom: 'Gloom ×{n} left', nearNone: 'No enemies remain',
    nearMiss: 'Closest enemy: {name} {n}% HP remaining', enemiesLeft: 'Enemies remaining: {n}',
    eventHeal: 'Heal crystal', eventTimeBreak: 'TIME BREAK', eventWin: 'Victory!', eventDeath: 'Fallen',
    continue: 'Continue', close: 'Close', seconds: '{n}s', percent: '{n}%',
    debugFps: 'FPS {n}', debugState: '{segment} · x {x} · HP {hp} · foes {enemies} · {time}',
    touchControls: 'Touch controls',
  }),
  'zh-TW': Object.freeze({
    title: '露米之刃', subtitle: '閃光步', start: '開始', resume: '繼續', restart: '重新開始',
    pause: '已暫停', pauseHint: '按 Esc 或 P 繼續', win: '勝利', gameOver: '本次旅程結束',
    hp: '生命', flash: '閃光', chain: '連鎖', timer: '時間', segmentA: '初光平原', segmentB: '破碎棧道',
    segmentT: '浮光渡口', segmentC: '靜謐水潭', segmentD: '暮色階梯', segmentE: '競技場',
    hintMove: '使用 A/D 或方向鍵移動', hintJump: '按空白鍵跳躍', hintAttack: '按 J 攻擊',
    hintDodge: '在警示即將命中時按 K 閃光步', hintPick: '選擇一項祝福', hintCheckpoint: '已抵達檢查點',
    hintRotate: '旋轉畫面可獲得最佳視野', attack: '攻擊', jump: '跳躍', dodge: '閃避', left: '向左移動',
    right: '向右移動', mute: '靜音', unmute: '開啟聲音', rotate: '旋轉裝置以獲得最佳視野',
    dodgePerfect: '完美閃避！', dodge: '閃避', dodgeTooEarly: '太早', dodgeTooLate: '太晚',
    enemyGloom: '黯影', enemyBrute: '蠻王', telegraph: '攻擊來襲！', slam: '重擊', lunge: '突進',
    doubleSwing: '二連揮擊', backhand: '反手擊', heal: '恢復 {n} 點生命', checkpoint: '檢查點已記錄',
    cardBlade: '利刃', cardBladeEffect: '傷害 +25%', cardFlash: '閃光窗口', cardFlashEffect: '完美窗口 +30 毫秒',
    cardVital: '強韌', cardVitalEffect: '生命上限 +25', cardPick: '選擇一項強化',
    resultTime: '通關時間：{time}', resultHitRate: '命中率：{rate}%', resultNoDamage: '無傷時間：{rate}%',
    resultPerfect: '完美閃避：{count} 次（{rate}%）', resultChain: '最佳連鎖：{count}', resultDeaths: '倒下次數：{count}',
    resultPrevious: '上次最佳：{time}', resultNewBest: '創下個人新紀錄！', resultNoBest: '尚無紀錄',
    nearBrute: '蠻王還剩 {n}%', nearGloom: '還有 {n} 隻黯影', nearNone: '敵人已全數擊敗',
    nearMiss: '最近的敵人：{name} 還剩 {n}% 生命', enemiesLeft: '剩餘敵人：{n}',
    eventHeal: '治癒水晶', eventTimeBreak: '時間裂隙', eventWin: '勝利！', eventDeath: '倒下',
    continue: '繼續', close: '關閉', seconds: '{n} 秒', percent: '{n}%',
    debugFps: '影格率 {n}', debugState: '{segment} · x {x} · 生命 {hp} · 敵人 {enemies} · {time}',
    touchControls: '觸控操作',
  }),
});

let activeLang = 'en';

export function resolveLang({ stored, languages = [], query } = {}) {
  const requested = query instanceof URLSearchParams
    ? query.get('lang')
    : typeof query === 'string'
      ? new URLSearchParams(query.startsWith('?') ? query.slice(1) : query).get('lang')
      : query?.lang;
  if (requested === 'en' || requested === 'zh-TW') return requested;
  if (stored === 'en' || stored === 'zh-TW') return stored;
  if (languages.some((language) => /^zh(?:-|$)/i.test(language))) return 'zh-TW';
  return 'en';
}

export function setLang(language) {
  activeLang = language === 'zh-TW' ? 'zh-TW' : 'en';
}

export function t(key, params = {}, language = activeLang) {
  const template = DICTIONARY[language]?.[key] ?? DICTIONARY.en[key] ?? key;
  return template.replace(/\{(\w+)\}/g, (_match, name) => String(params[name] ?? `{${name}}`));
}
