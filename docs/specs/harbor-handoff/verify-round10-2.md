# FAIL

Harbor Handoff 0.5.5 localizes the back link’s accessible name in both languages. The mobile CSS adds a second arrow to that name. The Taiwan copy, English-only submission, ZIP comparison, and sampled layouts passed.

## Mobile back link

At 390 × 844, Chromium reports **“← ← 回遊戲大廳”** in Taiwan Chinese and **“← ← All games”** in English. At 1280 × 844 it reports one arrow in each language. The mobile target measures 44 × 44 CSS pixels and still points to `../`.

The link markup supplies an arrow in the localized text. The mobile CSS sets that text to zero font size and draws another arrow with `::before`. Chromium includes both in the accessible name. An isolated Chromium check with `content: '←' / '';` for the pseudo-element kept the visible arrow and removed the duplicate from the name.

## Taiwan copy

Reviewed the final Taiwan dictionary against the English dictionary and the relevant gameplay and panel call sites. No remaining meaning errors, mainland usage, typos, or inconsistent terms found. All 112 keys and their interpolation placeholders match. The deliberately shortened labels and numeric-only timer ring are consistent with the brief.

## Submission

The submission build identifies itself as 0.5.5. Its three files contain no Han characters or Han Unicode escapes, and the bundled English dictionary matches all 112 source keys and values exactly. In Chromium, a `zh-TW` browser with `gk:lang=zh-TW` opened the English board with document language `en`. All three files match the corresponding entries in the 0.5.5 ZIP byte for byte, with no extra or missing entries.

## Layout

- The 390 × 844 daily results and 844 × 390 regular results show the older 「練習每日班次」 wrapping onto two lines. In a Chromium replay using the current dictionary and the same viewport sizes, 「每日練習」 fit on one line in both dialogs. Neither the button nor either dialog had scroll overflow. The replay enabled the existing time-advance hook in memory to reach results.
- The 1280 × 720 new-save board and portrait gameplay frame showed no clipped text or overlapping labels. The three dock forecasts, shared marker, timer ring, and 14-seat ferry cue were legible. These two findings are based on the supplied captures.
