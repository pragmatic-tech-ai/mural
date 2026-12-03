# SDD ledger — plan: D:/architecture-agent/Mural/docs/superpowers/plans/2026-12-03-datagrid-column-resize.md

Setup: in-place feature branch `feat/datagrid-column-resize` (not a git worktree).
Ruling: use an in-place branch rather than a worktree — documented Windows node_modules junction/symlink hazard in this workspace makes worktree teardown risky — cost if wrong: less isolation from other Mural work in the same checkout, mitigated by a dedicated branch.
Spec: docs/superpowers/specs/2026-12-03-datagrid-column-resize-design.md (read).

Pre-flight interface scan:
- T2 consumes T1 (DataGridColumn.MaxWidth): T1 adds MaxWidth DP + getter; T2's ApplyColumnWidth writes def.MaxWidth = column.MaxWidth. Consistent.
- T4 consumes T3 (ColumnResizeMath.Resolve(ColumnResizeInput)->ColumnResizePair): signature fixed in T3 brief, used verbatim in T4. Consistent.
- T4 consumes Thumb drag API + Grid.GetColumnWidth/GetColumn (verified present in source during planning). Consistent.
- T4 writes DataGridColumn.Width → relies on T2's PropertyChanged subscription to repaint. Ordering: T2 before T4. Consistent.
- T5 consumes T4 (DataGridColumnGripper.Bind(left,right)): signature fixed in T4 brief. Consistent.
- T6 consumes T4 (DataGridColumnGripper type + default style key). Consistent.
No unresolved conflicts.

Global Ruling: plan's test commands say `npx vitest run`, but the repo uses node:test via tsx. Use `npm run test:file -- <path>` for a single file (no template build) and `npm test` for the template-dependent suite (pretest builds templates). Typecheck: `npm run typecheck`. — the repo has no vitest — cost if wrong: commands fail to run, caught immediately.
Global Ruling: tests are authored in node:test (`import { test, describe, beforeEach } from 'node:test'`, `node:assert/strict`), using `initTestApp` + `HeadlessTarget(w,h,root).Flush()` to arrange; the plan's vitest-style `expect(...)` snippets are rewritten to `assert`. — matches every existing data-grid test — cost if wrong: style mismatch, caught at compile/run.
Task 1: complete (commits 3dd7f6a..02b0868, tests: npm run test:file -- src/framework/data-grid/tests/data-grid-column.test.ts src/framework/data-grid/tests/data-grid-layout.test.ts → ℹ duration_ms 1382.0996)
Task 2: complete (commits 02b0868..5adc16c, tests: npm run test:file -- src/framework/data-grid/tests/data-grid-resize.test.ts → ℹ duration_ms 1602.8521)
Task 3: complete (commits 5adc16c..f6b7636, tests: npm run test:file -- src/framework/data-grid/tests/column-resize-math.test.ts → ℹ duration_ms 368.3264)
Task 4: complete (commits f6b7636..fe431a8, tests: npm run test:file -- src/framework/data-grid/tests/data-grid-column-gripper.test.ts → ℹ duration_ms 1218.4576)
Task 5: Ruling: placing grippers as children of the header Grid made data-grid-layout.test.ts's HeaderCells (which returned ALL header-grid children and asserted length===N) fail at 5!==3. Updated HeaderCells to filter DataGridCell. Row Grids get no grippers (header-only), so RowCells is unaffected. — the raw-children count was over-tight once the header legitimately holds grippers — cost if wrong: helper no longer catches a stray non-cell/non-gripper child, negligible.
Task 5: complete (commits fe431a8..2eb7755, tests: npm run test:file -- src/framework/data-grid/tests/data-grid-resize.test.ts → ℹ duration_ms 1256.92)
Task 6: Ruling: the plan's Task 6 test asserted GetTemplateChild(PART_GripperBar), but a Thumb subclass paints its inline border and ignores the ControlTemplate PART, so that assertion doesn't fit. Replaced it with an intrinsic-width test (MeasureOverride → DesiredSize.Width===6). Width lives in code (MeasureOverride), not markup, because Thumb measures its inline border not the template — this is also why the no-explicit-width-in-markup convention doesn't apply. — cost if wrong: the .mu Style's visual effect isn't unit-asserted (only that templates compile + suite is green), low.
Task 6: Ruling: registered 'DataGridColumnGripper' in compiler symbol-table.ts (unknown-symbol error at template build) pointing at framework/data-grid/data-grid-column-gripper.js, mirroring DataGridCell. — required for the .mu TargetType to resolve — cost if wrong: template build fails, caught immediately.
Task 6: complete (commits 2eb7755..3d3f54a, tests: npm run test:file -- src/framework/data-grid/tests/data-grid-column-gripper.test.ts → ℹ duration_ms 1166.8848)

Final review: fresh reviewer (opus) on review-79769517..3d3f54a4.diff. No Critical, no Important. Minors 1-4.
Final: fixed Minor 1 (inline DP-name literal 'KeyboardIncrement') — hoisted to KeyboardIncrementName constant; pure refactor, no behavior change, data-grid suite 46/46 green.
Final: fixed Minor 2 (missing hover/drag fill; near-inert template) — added refreshChrome() retint @ControlTrack→@ControlActive on IsMouseOver/IsDragging, mirroring Splitter; test 'gripper tints to the accent token while dragging' RED→GREEN, suite 46/46; template comment updated to state chrome is code-driven.
Final: minor (deferred): Minor 3 — ColumnResizeMath duplicates grid-splitter.ts clamp/computeNewLength. Sharing would require relocating the math to the `basic` layer and refactoring the shipped GridSplitter (basic cannot import framework — layering rule). Spec explicitly permitted duplication. Deferred as a separate cross-layer cleanup. Cost if wrong: the two copies of the math may drift.
Final: minor (deferred): Minor 4 — gripper drag tests inject at the control object, not a host X coordinate, so they don't prove the 6px right strip is reachable by hit-test. The end-to-end test (data-grid-resize) injects at the real arranged gripper in a mounted DataGrid. Deferred. Cost if wrong: a geometry/hit-test regression at the strip could slip.
Final: pre-existing failure (NOT this branch): `npm test` → src/resources/pragmatic/tests/pragmatic-delivery.test.ts "the built dist artifact registers Pragmatic via its own runtime" fails (5920 pass / 1 fail). dist/ is gitignored; its Pragmatic artifact was built 2026-11-20 (stale, predates this branch); branch diff under dist/ runtime/ src/resources/ is empty. Reproduces at base; needs a full dist rebuild, out of scope.
