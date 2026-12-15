# Harbor Handoff round 5 (0.5.0): Daily Shift, daily missions, Platinum, polish

Decisions are final. English UI. No new dependencies, no new art files, no music change.

## 1. Daily Shift
- The date is the UTC date `YYYY-MM-DD`, from an injectable clock (default `Date.now`). Pure logic lives in a new `src/daily.ts`; it must be testable without a browser.
- Seed = a fixed integer hash of `harbor-daily-v1:<date>`. Wharf alternates by UTC day number: even Market, odd Express, also for players who have not bought Express Wharf (it is a taster and unlocks nothing).
- **Standard crew.** `generateTimetable` depends on the loadout, so the daily ALWAYS generates and plays with every line at level 1, whatever the player owns. Same table and same difficulty for everyone. The UI says `Standard crew: all upgrades at level 1`. The player's own upgrades are untouched.
- Because the crew is lent, a daily score never changes `records`, `allTimeBest` or the lobby best (`gk:...:best`). It has its own best score and medal per date, judged by that wharf's normal targets.
- First completion of a date: stamps = score, as in a normal shift. Every later run of that date is `Practice`: it may raise the date's best score and medal, pays 0 stamps. `shifts` counts both.
- Quitting or restarting before the end is not a completion. A daily belongs to the date on which it STARTED, even if it ends after midnight UTC. Pressing the daily button always uses the date at that moment.
- A date is "already paid" when it is in the saved history, so moving the clock back to a saved date pays nothing. Keep the 14 most recent dates; show the last 7 days.

## 2. Daily missions
One easy (30), one medium (50), one hard (80), chosen by a date hash; the three must be of different kinds. Same for everybody on a date.

| Tier | Pool |
|---|---|
| easy | deliver 120 passengers; fill 10 ferries; complete the Daily Shift |
| medium | deliver 180 passengers; fill 16 ferries; earn a Silver medal or better |
| hard | score 115 in one shift; fill 3 ferries in a row in one shift; fill 18 ferries |

- Deliver and fill add up over the day. The others are met within one finished shift. Normal, daily and practice shifts all count; `complete the Daily Shift` needs the daily of the current mission date. Unfinished shifts count for nothing.
- A finished shift counts for the mission date at the moment it FINISHES. A new date resets progress and draws new missions.
- The reward is paid automatically in the same save write as the shift, exactly once. Reloading, replaying or a clock moved back to the last mission date must never pay twice. Keep completed mission state by date for the same 14 dates.
- "In a row" uses the existing streak rule: impossible ferries neither break nor extend it. Track the shift's best streak.
- Calibration test, base loadout, 300 dates, planner and soonest bots at 400 ms, each day = the daily first and then normal shifts: median shifts to finish all three. Planner median must be 2-3 and its 90th percentile at most 4. If a number misses, adjust the pool targets and say so. (Adjusted after verification from 130 / 4 / 22: a casual player, soonest ferry at 700 ms, got stuck on 30% of dates. The casual player must now have a median of at most 3 and a 90th percentile of at most 4.)

## 3. Platinum
- `platinum`: Market 161, Express 157. Lead's measurement over 1,000 seeds, planner: base 0% / 0%; all level 1 42% / 46%; level 2 99% / 99%; level 3 100%. Formal test: all-L1 reach 30-50% and base at most 1% on each wharf.
- Supported in medalFor, targets, HUD goal ladder, results pill, records, daily and history. Distinct from silver by more than color.
- Reading a save: a medal is the better of the stored one and the one its stored score deserves under current targets, so a 0.4.0 best of 170 becomes Platinum. Never lower a medal.
- Lobby: inspect what the lobby card can show (site/src, packages/game-kit/src). If it shows only a best score, add the smallest generic optional way to show a medal beside it for Harbor without changing any other game's card; the value must come from the same browser storage. Report what you did.

## 4. Where players see it
- Brand-new player (no finished shift): boot goes straight into the first shift exactly as now, 15 s opener, no panel.
- Returning player (`shifts >= 1`): boot opens a "Today at the harbor" panel over the idle harbor. It has the Daily card (date, wharf, standard crew, today's best or `First run pays stamps`, or `Practice` once paid), the 7-day strip, the three missions with progress and reward, and a `Regular shift` button. The primary focused button is the daily until it is paid, then the regular shift. The shift clock and gameplay session do not start until a button is pressed. Enter works.
- Results: title `Shift complete`, `Daily complete · Dec 16` or `Daily practice · Dec 16`. Stamps line shows shift stamps and mission rewards separately (`+108 stamps · +30 mission`). Show the three missions compactly, newly completed ones marked. A clear daily button until paid, a quieter `Daily practice` afterwards. `Next shift` still starts exactly the previewed regular shift.
- Make room by simplifying the next-shift card to targets, ferries and seats, and rush. Drop the rules bullets and the +5 chip. No results or board scrolling at 1280x720, 390x844, 844x390, in the normal font AND with Verdana forced. Text at least 12 px, buttons at least 44 px high on touch, except upgrade cards which keep their present size.
- During a daily the HUD names it (`DAILY · DEC 16`).

## 5. Polish
- Phone portrait: neighbouring `Next` chips and cue chips keep at least 6 CSS px between them for the widest real text; a two-digit waiting count never touches its route icons, including Express Dock 2 with three icons.
- First 30 s: a new player sees one instruction, the target dock and the moving gangway clearly, and can board without reading anything else. Do not add tutorial text unless something is actually unclear.

## 6. Must not regress
- All earlier saves: 0.4.0 and 0.3.x (both kinds) keep stamps, shifts, upgrades, Express, medals, records and all-time best. New fields are optional and corrupt values fall back safely. Same save key.
- Planner at least 15% more delivered than the blind bots. `generateTimetable` output for a given wharf, seed and loadout is unchanged.
- Mouse click and drag, touch, keys 1-3, pause, restart, mute. Bundle size about the same. `game.json` 0.5.0.

## 7. Tests (write failing tests first)
Daily: same date gives an identical table for every player loadout; 60 dates all differ, no fallback; first run pays, second does not; midnight during a shift; next day; clock moved back; history trimmed. Missions: same draw per date, different kinds, every pool entry appears within 60 dates, accumulation, single payment, reset, save round-trip. Platinum reach. Migration from 0.4.0 and 0.3.x. Browser: fake dates with Playwright `page.clock.setFixedTime`, board, daily, practice, missions, next day, layouts.
