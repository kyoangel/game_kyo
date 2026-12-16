# FAIL

Harbor Handoff 0.5.5 still exposes an English accessible name on its Chinese game page. The Taiwan copy also obscures some gameplay cues. English gameplay and panel strings matched HEAD (0.5.4, `446dedb`) in the exercised cases, and all 208 simulation outcomes matched. Live layout verification remains incomplete.

## Confirmed findings

1. **The Chinese game page exposes an English back-link name.** `site/src/render.ts:373` uses `UI.back.en` for the back link’s `aria-label`, overriding the bilingual link text. Running the shipped game page’s language script with `navigator.language = 'zh-TW'` set the document to `zh-TW` and produced visible text 「← 回遊戲大廳」 with the accessible label “← All games”. This is inherited from HEAD. Let the active localized link text supply the name, or localize the attribute.
2. **Countdown units disappear in Chinese while a ferry still has seats.** `games/harbor-handoff/src/harborView.ts:382` switches to `ferry.clockInRing`, which displays `14` in Chinese versus `14s` in English. The countdown circle and adjacent boarding fraction help, but the time unit is lost and reappears once the ferry fills. This is visible in the side-by-side first-run screenshots. A legible 「秒」 inside or immediately beside the ring would preserve the meaning.
3. **The first-passenger cue drops the ticket stamp.** `games/harbor-handoff/src/strings.zh-TW.ts:43` changes “TICKET STAMPED” to 「首位乘客登船」. It correctly identifies the trigger, but loses what the visual feedback represents. `games/harbor-handoff/src/PlayScene.ts:212` marks the intro as seen on first boarding and does not add spendable stamps at that point. Use 「首張船票已蓋章」.
4. **The streak wording omits an exception that affects mission progress.** `games/harbor-handoff/src/strings.zh-TW.ts:92` says 「連續坐滿 {n} 艘渡輪」, but `games/harbor-handoff/src/shift.ts:399` ignores ferries that were unfillable on arrival. For example, full → unfillable miss → full can still show ×2. The same ambiguity is inherited in English. Keep the short mission label and add a rule note such as 「抵達時就無法坐滿的渡輪，不影響連續滿座紀錄。」.

## Taiwan copy changes

Line numbers in this table refer to `games/harbor-handoff/src/strings.zh-TW.ts`. Keep the established terms 「碼頭」「登船橋」「渡輪」「乘客」「登船」「離港」 and use 「坐滿」 for the action and 「滿座」 for the result.

| Line | Current | Suggested | Reason |
| --- | --- | --- | --- |
| 9 | 一座登船橋  /  限時離港 | 一座登船橋  /  渡輪準點離港 | The sailing times are fixed. The deadline is for boarding. |
| 12 | 尖峰倒數 {n} | 離港尖峰倒數 {n} 秒 | Names the event and gives the unit. |
| 20 | ◆ 已達白金牌 | ◆ 已獲白金牌 | 「達」 naturally takes a threshold or a goal. The player has earned a medal. |
| 23 | 點碼頭或拖動登船橋 | 點一下碼頭，或拖曳登船橋 | Uses familiar Taiwan UI wording. |
| 27 | 共用 ▲ | 共用 ▲ 候船隊伍 | Clarifies that passengers are shared between the linked docks. Recheck the narrow chip if the fuller text is used there. |
| 30 | 下一艘 {route} · {seats} 人座 · {seconds} 秒 | 下一班 {route} · {seats} 席 · {seconds} 秒 | Pairs a route with a sailing and keeps the forecast compact. |
| 35 | {n} | {n} 秒 | Preserves seconds. The ring or its label placement needs to accommodate it. |
| 39 | {count} 已登船 | 已登船 {count} | Puts the label before the ratio, with a natural reading order. |
| 41 | 錯過了 | 無人登船 | Names exactly what happened when the ferry left empty. |
| 43 | 首位乘客登船 | 首張船票已蓋章 | Restores the ticket-stamp cue. |
| 70 | 重新開始這一班 | 重新開始本班次 | More compact and consistent with 「班次」. |
| 73–74 | 今日港口 / 標準配備：所有升級都是 1 級 | 今日港務 / 標準配備：各項設備固定為 1 級 | An idiomatic board title and clearer fixed daily loadout. |
| 75, 83, 96 | 練習 / 每日練習 / 每日練習 · {date} | 練習模式 / 練習每日班次 / 每日班次練習 · {date} | Makes clear that practice replays the Daily Shift. |
| 76, 80 | 首次完成可得印章 / 每日任務 · 每項只發一次印章 | 本日首次完成可獲印章 / 每日任務 · 每項獎勵限領一次 | Clarifies the daily reward window and avoids the stiff 「發一次印章」. |
| 91 | 單班得到 {n} 分 | 單一班次達到 {n} 分 | States the one-shift score threshold clearly. |
| 98 | 印章 +{shift} · 任務 +{mission} · 可用 {balance} 枚 | 班次 +{shift} · 任務 +{mission} · 印章餘額 {balance} 枚 | Identifies both reward sources and the resulting balance. |
| 99–100 | {passengers} 位乘客 + {ferries} 艘滿座 × {bonus} = {score} 分 | {passengers} 位乘客 + {ferries} 艘滿座渡輪 × {bonus} = {score} 分 | Supplies the noun after 「艘」 and explains the full-ferry bonus. |
| 101 | 歷來最高 {n} 分 | 歷史最高分 {n} 分 | Familiar leaderboard wording. |
| 110 | 尖峰：最後 {seconds} 秒 · {ferries} 艘 | 離港尖峰：最後 {seconds} 秒 · {ferries} 艘渡輪 | The count is of ferries departing in the closing rush. |
| 114 | 等級 {n}，最高 3 | 目前 {n} 級，最高 3 級 | Reads clearly at level 0 and in the accessible name. |
| 122–124 | 雙線登船 / {lanes} 條走道，每人 {now} 秒 / {lanes} 條走道，每人 {now} 秒 → {next} 秒 | 雙通道登船 / {lanes} 條通道 · 每人 {now} 秒 / {lanes} 條通道 · 每人 {now} → {next} 秒 | 「通道」 reads as a boarding lane. Keep the level-0 「1 → 2」 preview. |
| 126–128 | 每碼頭 {now} 人 · 可坐滿 {now} 人座渡輪 / 每碼頭 {now} → {next} 人 · 可坐滿 {next} 人座渡輪 / 共用 ▲ 隊伍 · 4 人座快船 | 每座碼頭可容納 {now} 人 · 可坐滿有 {now} 個座位的渡輪 / 每座碼頭容量 {now} → {next} 人 · 可坐滿有 {next} 個座位的渡輪 / 共用 ▲ 候船隊伍 · 4 人座快線渡輪 | States the capacity, and keeps the express route and vessel terminology consistent. Read 「可坐滿」 as seat capacity, subject to available time and passengers. |

The Chinese Daily Shift card also prints the raw ISO date while its adjacent history uses localized short dates. The ISO date is readable and language-neutral. For a consistent Taiwan presentation, use a display date such as 「2026 年 12 月 16 日」 on the card while preserving the UTC ISO key and the original English display. The code is at `games/harbor-handoff/src/panels.ts:114` and `games/harbor-handoff/src/daily.ts:18`.

## Verified

- **English parity.** Compared 10,010 canvas text snapshots from HEAD and current views with a Phaser text double. These covered both wharves, planner and idle play, synthetic long ferry cues, rush, bronze through platinum goals, platinum reached, departure results including a ×2 streak, and boarding feedback. Compared 253 panel DOM snapshots against HEAD, including all medal tiers, daily completion and practice, all six mission types, 255 newly completed mission rows across fixtures, pause and regular results. The English breakdown retained the HEAD singular “1 full ferry” and plural “0 full ferries” and “2 full ferries” forms. Compared 112 shop cards across levels 0–3, both wharf ownership states and four balances, including both locked and affordable unbought Express Wharf cards. No parity differences. Sources include `games/harbor-handoff/src/harborView.ts:202`, `games/harbor-handoff/src/panels.ts:148` and `games/harbor-handoff/src/progress.ts:205`.
- **Game strings and locale.** All 112 English keys have Taiwan entries with identical interpolation slots. The Chinese canvas and panel probes found no English words beyond the allowed game title. Pause, both sound-button states, wharf labels, history, missions and upgrade level attributes were checked in the DOM. The built lobby script was exercised with 20 medal and locale fixtures and 40 language switches. It kept all four English storage labels and displayed the four matching Chinese medal names. Stored `en` won over a Chinese browser, stored `zh-TW` won over a French browser, and absent or invalid storage fell back to the browser. An explicit `?lang=` on the outer site writes `gk:lang` before resolution. See `packages/platform/src/locale.ts:15`, `packages/game-kit/src/i18n.ts:12` and `site/src/render.ts:117,159–166`.
- **Screenshots.** Reviewed 19 supplied PNGs across 1280×720, 390×844 and 844×390, including same-size English and Chinese comparisons. The portrait play capture includes the 14-seat ferry cue, the result captures include all four target labels, and the landscape shots show both sampled panels fitting in each language. No Chinese-only overlap or visibly cut glyphs in the reviewed frames. The snapshots also show the missing seconds unit described above. Forecast and seat chip width handling is at `games/harbor-handoff/src/harborView.ts:348–351,382–389,504–506`. Synthetic 100-second and 9,999-stamp cases and attained medals were exercised for text only.
- **Save compatibility.** Exercised the actual site storage adapter and `SaveData` against DOM localStorage through English → Chinese → English. A legacy unversioned save with 9,876 stamps, all three upgraded levels, an unlocked wharf, records, recent daily history and mission progress survived normalization and dual-key persistence. The English `Platinum` lobby label stayed intact. Separately matched 32 HEAD/current save fixtures and 96 shift settlements, including first daily completion and practice. Progress stores numeric values, identifiers and ISO date keys. `gk:lang` records the separate site preference and `best-medal.label` deliberately stores English display text. See `games/harbor-handoff/src/PlayScene.ts:98–104,282–295` and `packages/game-kit/src/save.ts:18–35`.
- **Simulation.** Equal generated timetable objects for 52 cases (26 seeds per wharf, level values 0–3, zero fallbacks, a 14-seat sailing in each). All four bots gave identical full result objects on every timetable, for 208 comparisons with scores from 90 to 197. The `shift.ts` diff removes names, preview strings and rule descriptions and leaves the simulation implementation intact. See `games/harbor-handoff/src/shift.ts:65–175,381–407`.
- **English-only submission.** Invoked the pre-transform in isolation. It stubs the Chinese module as `export const zhTW = {};`, strips the Chinese built-in strings and removes `zh-TW` manifest entries. Submission selects the standalone adapter, whose locale is always `en` even in a Chinese browser or with a Chinese site preference. Harbor’s English dictionary supplies `lang = en`, `date.locale = en-US` and short month names. The date probe returned “Dec 16”, the initial HTML declares `lang="en"`, and the scene sets that same language when it starts. See `scripts/build-submission.ts:31–39,55–56`, `packages/platform/src/adapters/standalone.ts:19`, `games/harbor-handoff/src/daily.ts:18–20`, `games/harbor-handoff/src/PlayScene.ts:49–50` and `games/harbor-handoff/index.html:2`.

## Not checked live

- Both preview ports were unreachable from the shell. Playwright Chromium exited with a macOS Mach-port permission denial and the browser access host was unavailable. The screenshot review uses the author’s captures. The DOM and Phaser text probes cannot measure panel overflow, canvas text bounds, font metrics or glyph clipping.
- No screenshots or panel-scroll measurements for 360×640 or 320×568. No rendered verification of the combined stress states with a 100-second cue, four-digit balance and medals, or of the daily/practice results and unbought wharf layouts. No live screen-reader announcement, embedded-game reload or browser save round-trip.
- No 0.5.5 portal artifact was built or launched. The available submission ZIP is 0.5.4. The portal conclusion is from the source path and isolated execution. No full test suite ran.

Probe logs: simulation and shop, panels, lobby, save and portal, canvas strings.
