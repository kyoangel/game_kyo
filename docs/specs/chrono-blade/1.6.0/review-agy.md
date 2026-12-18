no blockers

Verified against `TASK-impl.md` and `impl.diff`: boss clock math/cap (`45`/`90`), early-wave scheduling (`WAVE_EARLY_THRESHOLD = 3`, `nextWaveDueAt`), full-map enemy chase with village boundary, `bossPrep` input/pause guards (`choosingDraft`), `timeShield` recharge/absorption, restart resets (`waveDueAt`, `timeShieldRing`, `timeShieldCooldown`, `run.bossPrep`), and bilingual strings all match spec with no soft-locks or cross-run leaks.

Two minor non-blocking notes:
- `games/chrono-blade/src/PlayScene.ts:905` — `thunder-dash` `delayedCall` checks `this.runEnded || this.pausedByUser` without `|| this.choosingDraft` (unlike `twin-echo` at `:989`). Dashing into the open gate lets queued bolts flash/play SFX during `bossPrep`. Fix: guard with `if (this.runEnded || this.pausedByUser || this.choosingDraft) return;`.
- `games/chrono-blade/src/PlayScene.ts:823-825,1758` — If an XP orb triggers `pendingBlessingPicks > 0` on the same frame the hero enters the open gate, `openBossPrep` runs first, then `enterBossArena` starts the 2.8 s `entryNotice` fade tween right before line 825 opens the blessing draft over it, so `entryNotice` fades unseen behind the draft. Fix: open pending blessing picks before `openBossPrep` (or defer `entryNotice` until `pendingBlessingPicks === 0`).
