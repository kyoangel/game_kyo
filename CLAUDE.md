# CLAUDE.md — Game Factory Project Conventions

## Folder Structure

### Plans (`docs/plans/`)
All implementation plans — from any skill including `/plan`, `/spec-driven-development`, or superpowers — go to:
```
docs/plans/YYYY-MM-DD-{summary}.md
```
Do NOT create `docs/superpowers/plans/` or any other variant.

### Feature Specs (`docs/specs/`)
All feature specification files are organised by workspace:
```
docs/specs/{workspace}/{feature-slug}.md
docs/specs/{workspace}/backlog.md
```
Examples:
- `docs/specs/pixel-squad/skill-tree.md`
- `docs/specs/pixel-squad/backlog.md`
- `docs/specs/math-merge-10/game-design.md`

Do NOT use the root-level `specs/` directory (it has been migrated to `docs/specs/`).
Do NOT prefix filenames with the workspace name — the workspace is the directory.

### Other directories
- `workspace-{name}/` — game source code (TypeScript / Phaser 3)
- `prompts/` — agent system prompts (`.txt`)
- `agents/` — Python agent modules
- `harness/` — build/test runner utilities
- `traces/` — autonomous loop execution traces

## Autonomous Loop
The autonomous loop (`autonomous_loop.py`) reads/writes:
- Backlog: `docs/specs/{workspace}/backlog.md`
- Feature specs: `docs/specs/{workspace}/{slug}.md`
- Resume state: `docs/specs/{workspace}/.resume.json`

## Verification budget (project rule, 2026-12-18; trial values adopted 2026-12-19, review 2027-01-02; full text: `docs/verification-budget.md`)
- **Budget:** a bot or matrix round has at most **20 min** of wall time (trial value, tightened from 30). Estimate it first (cells × n × ~2.6 min ÷ lanes, plus ~3 min for the build and server). If the estimate is over, cut cells, cut n, or add lanes. If it is still over, split it into incremental batches of ≤20 min each and list the unrun cells in the report; never extend a single round. Never run a matrix one run at a time.
- **Incremental matrix:** a constant change reruns only the affected cells, plus 4 canary cells. The report includes an impact table. Run the full matrix only for a core-mechanic change or before submission, as batches of ≤20 min.
- **Do not block the queue:** after a hand-off, do the next independent task or end the turn. Use at most one `hc wait` (≤10 min) per hand-off, and the lead never blocks the queue for more than **45 min** in total: on timeout, dispatch the next task or write a progress report. A repo still has one writer at a time.
- **What bots are for:** catching big problems only; feel is decided by the user's playtest. If two rounds do not converge, stop and report trade-off options.
- **Models:** the lead runs on Sonnet day to day; Codex or agy implement; Opus only for architecture, debate arbitration and big refactors. Every report states each pane's model, as it really was.
- **Trial reporting:** during the trial, every report ends with one line on budget compliance (matrix wall time, lead wait, models used).
- **Long tasks:** a task estimated at over 1 h writes `outbox/<id>.progress.md` (`status: in-progress`, ETA, current stage) and updates it at each stage.

## Orchestration Rules (index only — do not inline content here)
Dispatch rules: `~/.claude-personal/rules/AGENTS.md` (always loaded).
On-demand playbooks: `~/.claude-personal/playbooks/` — model-dispatch,
judgment-rubrics, task-prompt-templates, maintenance (read per AGENTS.md index).
