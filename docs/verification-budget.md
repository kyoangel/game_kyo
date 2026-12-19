# Verification budget, incremental matrix, non-blocking lead

Source: Muse task 20261218-205600, decided by the user on 2026-12-18. On 2026-12-19 (task 20261219-181000) the user approved a **trial** of tighter values: a 20 min matrix cap, a 45 min cap on the lead's waiting, and Sonnet as the day-to-day lead. Review after two weeks (2027-01-02) or when the user asks. Until then the values below are the trial values.

These rules are permanent in structure. They apply to every bot or matrix verification in this repo, starting with the Chrono Blade round after 1.8.0.

## 1. Budget: 20 minutes of wall time per matrix round (trial; was 30)

- **Estimate the round before running it:** `cells × n runs × about 2.6 min per run ÷ lanes`, plus about 3 min for the build and server.
  - The 2.6 min per run comes from r4: 93 runs in 60 min on 4 lanes.
- **If the estimate is over 20 min, cut it in this order:**
  1. Run only the affected cells (rule 2).
  2. Lower n to 3.
  3. Add lanes, up to 6 parallel processes.
  4. Shorten each run, for example by stopping at boss entry when the boss is not affected.
- **Never** run a full matrix one run at a time.
- If the round still needs more than 20 min, **split it into incremental batches of at most 20 min each**, run the first batch, and list the unrun cells in the report. Never extend a single round past 20 min. If even the batches cannot cover the cells that matter, write the reason into the report and wait for the user's decision.

## 2. Incremental matrix

- A **cell** is one combination of tier × bot mode × loop.
- When a change only touches constants or parameters, rerun only the cells it affects.
- **Every report needs an impact table** with these columns:
  - the constant or parameter changed;
  - the code path it runs in (`file:line`);
  - the affected cells;
  - the unaffected cells, why they are unaffected, and which earlier round's data they reuse.
- **Canary cells:** every incremental round also reruns these 4 cells at n = 2, to catch interactions the impact table misses:
  - `hunt-normal`
  - `humanish-easy`
  - `noparry-hard`
  - `nopad-normal`

  If any canary moves outside its band, run the full matrix next.
- **Run the full matrix only when:**
  - a core mechanic changes (wave scheduler, damage formula, a new system); or
  - right before a formal submission.

  Even then, rule 1 applies: the full matrix runs as batches of at most 20 min each.

## 3. The lead never blocks the queue

- After handing work to a verify pane, the lead does one of two things:
  - starts the next independent task in the queue; or
  - ends its turn, so the bridge watcher can dispatch the next task.

  The verifier reports back with `hc send` and a file path. The lead finishes the first task when that report arrives.
- **Total wait cap (trial): 45 minutes.** The lead must not block the queue for more than 45 min in total on one hand-off. When the cap is reached, dispatch the next task or write `outbox/<id>.progress.md` and end the turn.
- **No `hc wait` loops:** at most one `hc wait --timeout 600` per hand-off. Also no several waits fired in parallel; the 12-18 transcript shows 7 identical waits issued at once.
- **Writers:** a repo still has only one writer at a time. Work in other repos, or independent work, can run in parallel.

## 4. What bot verification is for

- **Bots exist to catch big problems:**
  - a win-rate gradient that is wrong, or reversed between tiers;
  - stretches with nothing to do;
  - crashes;
  - obvious cliffs between tiers.

  They are not meant to prove every number.
- **Feel and fun are decided by the user's playtest.**
- **When the matrix is not all green but has no big problem:** send the failing items and their gaps to playtest. Do not rerun to chase all-green.
- **Two rounds in a row without converging:** stop, and report trade-off options.

## 5. Model policy

- **Daily work** (implementation, verification, waiting): Sonnet, or Codex and agy depending on quota.
- **Opus** only for architecture, arbitration between conflicting answers, and large refactors.
- **Every report** states the model each pane actually used.
- **If a pane is on Opus** for routine work, switch it before the next round, or write down why not.

## 6. Timeboxes and visible progress

- If a task is estimated at over 1 hour, write `outbox/<id>.progress.md` when it starts, containing:
  - `status: in-progress`
  - the estimated finish time
  - the current stage
- Update it at the end of every stage.

## 5. Models (trial)

- The lead runs on **Sonnet** day to day. Codex or agy implement and verify.
- **Opus** only for architecture decisions, arbitrating a debate, and big refactors.
- Every report keeps its usage overview and records the models that were actually used. Nothing is invented.

## 6. Trial reporting

- Every report during the trial ends with one line on budget compliance: matrix wall time, lead wait, models used.
- Review date: **2027-01-02**, or earlier if the user asks. The review decides whether to keep, loosen or tighten the values.
