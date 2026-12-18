# Implementation: Chrono Blade 1.7.0 (design principles P1–P4). Lead: Claude t1v, 2026-12-18
Spec and acceptance: docs/specs/chrono-blade/design-principles.md (read it first). Live = 1.6.0 (commit b1b46b2).
Edit games/chrono-blade and e2e/chrono-blade.spec.ts / e2e/results.spec.ts only. Do NOT commit or push. Do not use hc send. No agents.
Keep everything that 1.6.0 added (boss time 45+left cap 90, prep 1/2/3). No meta-save format change (old saves load unchanged).
Put every rule in pure sim.ts / results-state.ts helpers with vitest cases; PlayScene only calls them.

## P1 Flow: spawn director tied to kill speed
- Track kill rate over a rolling window (e.g. kills in the last 8 s of active time).
- Early wave: trigger earlier than today's "<= 3 live" so the next wave ARRIVES before the field empties. For example, trigger when
  live <= max(3, ceil(0.4 * last wave size)), or shorten the early-wave telegraph to ~1.0 s. Keep the arrow.
- Wave size: base size + a bonus from the kill rate (e.g. +1 per 0.6 kills/s, max +4), never above MAX_LIVE_ENEMIES.
- Today's bot max gap is 1.9–2.1 s; the target is < 2.0 s for a fast AND a half-speed attacker. Choose numbers with headroom.

## P2 DDA (invisible), boss
- Mercy: track seconds since the last reflected fireball in this fight. After ~10 s without one, the armor damage multiplier
  (BOSS_ARMOR_DAMAGE_MULT 0.18) ramps up toward ~0.45 over the next ~15 s. Reset to 0.18 on a reflect. A player who never parries can
  still win inside the 45–90 s clock, but slowly.
- Pressure: while timeLeft is high, the boss attacks a bit more often (e.g. scale the boss AI cooldowns, PlayScene.ts ~1790–1850, by
  1 - min(0.25, max(0, timeLeft - 40) / 200)). Fireball damage unchanged. Nothing of this is shown in the UI.
- Expose the current multipliers on the scene for the verifier (e.g. this.ddaDebug = { armorMult, cooldownMult }).

## P3 Competence
- Run stats: parries (exists), armorBreaks (count newlyStaggered), longestNoHitSeconds (longest active-time stretch without damage,
  counting the current stretch at run end). Run-only, not saved.
- Results screen (results.ts): one compact skill line in both languages, e.g. "Parries 5 · Armor breaks 2 · No-hit 23s" /
  「彈反 5 · 破甲 2 · 最長無傷 23 秒」. It must fit next to the existing rows and the "Next unlock" line at 1280x720 and on 844x390.
- Balance: extend scripts/balance-table.ts with expected camp ranks per loop (derive from calculateRunShards on a typical win per loop
  and buying the cheapest upgrade first; document the assumption), hits-to-kill for slime/goblin/knight at those ranks for loops 1..10,
  and rank 0 vs rank 5 at the same loop. Check the P3 criteria (hits at loop N <= loop-1 value + 1 for slime and goblin; rank 5 >= 30 %
  faster than rank 0). If the slime/goblin criterion fails, soften the late enemy HP curve (ENEMY_CURVE lateHp) only as much as needed
  and report old vs new.

## P4 Near-miss
- RunSummary gains bossHpPct (remaining boss HP %, rounded) when the run ended in the boss phase, and killsToGate when it ended in the
  overworld.
- Results: boss loss shows "Boss HP left: 7%" / 「魔王剩餘血量 7%」. Below 10 %: a dedicated gold near-miss line, separate for defeat and
  timeUp, e.g. defeat "So close! One more push!" / 「差一點！再撐一下就贏了！」, timeUp "So close! A few seconds short!" /
  「差一點！只差幾秒就贏了！」. Overworld loss: "{n} kills to the Demon Gate" / 「距離魔王門還差 {n} 隻」.
- results-state.ts helper picks the line (pure, tested for 40 %, 10 %, 9.6 %, 7 %, 0 overworld cases).

## Version and checks
- game.json 1.7.0. Run vitest (chrono-blade + dictionaries/strings), typecheck, build. e2e only if you can start Chromium.
- Report docs/specs/chrono-blade/1.7.0/impl-report.md: files with file:line, constants, the balance table with P3 verdicts, test tails.
  Then stop.
