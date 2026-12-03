# DataGrid interactive column resize — design

Date: 2026-12-03
Repo: Mural (`@pragmatic-tech-ai/mural`)
Status: draft for approval

## Intent / why

`DataGrid` renders columns whose widths are fixed by `DataGridColumn.Width` at
build time. There is no way for a user to resize a column at runtime. This adds
drag-to-resize: the user grabs the right edge of a column header and drags to
widen or narrow that column, the way every desktop data grid works. The intent
is a familiar, direct-manipulation column resize that matches WPF's
`DataGridColumnHeader` gripper behavior.

## Width model — pairwise (decided)

A gripper sits on the boundary **between two adjacent columns** and resizes
**both**: the left column grows by the drag delta, the right column shrinks by
the same amount (and vice versa). The grid's total width stays pinned to the
viewport — no horizontal scrollbar, and `HorizontalScrollEnabled = false` in the
template is left as-is. This is the same track-pair model the layout-Grid
`GridSplitter` uses (`CurrentAndNext`: tracks `[n, n+1]`), applied to the
`DataGridColumn` model instead of a single Grid's `ColumnDefinition`s.

Consequences this settles (the reviewer's width/scroll questions):

- **N columns → N-1 grippers.** A gripper lives on the right edge of columns
  `0 … N-2`. The rightmost column has no right-edge gripper (nothing to trade
  with).
- **Clamp against BOTH columns.** Delta is clamped by the left column's
  `Min/Max` *and* the right column's `Min/Max`; the effective delta is
  re-derived from whichever side clamps harder — exactly
  `GridSplitter.applyResize`. A drag can never push either neighbor past its
  bound or clip content.
- **Commit policy = `GridSplitter.computeNewLength`.** Both tracks Star →
  preserve the Star-sum and redistribute by the new on-screen ratio (grid stays
  fluid on window resize); both Pixel → write pixels; Auto/mixed → commit both
  to Pixel. A column that commits to Pixel drops its `SharedSizeGroup`.

## Goals

- Drag the boundary between two columns to resize both, as above.
- The resize updates the header and every data row in lockstep, live during the
  drag.
- Respect each column's `MinWidth` (already on the model) and a new `MaxWidth`.
- Keyboard parity: a focused gripper nudges with Left/Right arrows (reuses the
  Thumb/keyboard idiom the existing `GridSplitter` established).
- Cursor feedback: `ew-resize` over the gripper.

## Non-goals

- Double-click-to-autofit (size column to its widest cell). Deliberately out of
  v1; can be added later as a gripper double-click handler.
- Column reordering, drag-to-move, or hiding columns.
- Resizing rows / row height.
- Persisting column widths across sessions (caller's concern — widths live on
  the column model, which the caller already owns).
- Touch-specific resize affordances beyond what the existing Thumb/pointer
  pipeline gives.

## Anti-goals (would make this a failure even if it "works")

- Header and rows drifting out of alignment during or after a resize.
- Resize that mutates one Grid's `ColumnDefinition` without the change reaching
  the other Grids (the trap the current architecture sets — see below).
- A second source of truth for column width. `DataGridColumn.Width` stays the
  single source; the gripper writes it, everything else reads it.

## Constraints / the architecture trap

Today (`data-grid.ts`):

- `RebuildHeader()` builds one `Grid` with its own `ColumnDefinition`s.
- `BuildRowContent(item)` builds a **fresh** `Grid` per row, each with its **own**
  `ColumnDefinition`s. A `ColumnDefinition` belongs to exactly one Grid, so this
  duplication is required.
- These Grids stay in sync only because each reads `column.Width` once at build
  time. `DataGridTextColumn` even documents "changing a column's own properties
  after build is not observed in v1."
- Auto-width columns are aligned across Grids via a per-column `SharedSizeGroup`.
- `GridSplitter.applyResize` had to call `grid.InvalidateMeasure()` explicitly
  because a Grid subscribes to its *definitions collection* but not to
  per-`ColumnDefinition` property changes.

So the width change must flow: **gripper → `DataGridColumn.Width` → DataGrid
re-applies to header Grid + every row Grid → each Grid `InvalidateMeasure()`**.

Also relevant: the default template sets `HorizontalScrollEnabled = false` and
the items panel is a non-virtualizing `StackPanel`, so **all rows are realized**
(no virtualization to chase) and the columns share the available width.

## Approaches considered

- **A — Header grippers + reactive column width (chosen).** A thin gripper Thumb
  on the boundary between two header cells resizes the two adjacent
  `DataGridColumn`s (pairwise model above); the DataGrid observes each column's
  `Width` and pushes it into every Grid's matching `ColumnDefinition`. Localized
  to the header plus one subscription, reuses the existing column model, and
  retires the "changes after build aren't observed" limitation. Reuses the
  `GridSplitter` track-pair resize math (clamp-both, Star-sum preservation).
  Chosen.
- **B — Reuse the existing `GridSplitter` in the header Grid.** Rejected:
  `GridSplitter` resizes only its *own* Grid's tracks, so rows wouldn't follow
  without hooking it anyway; it also wants its own separator track, reshaping
  the header. Built for the layout panel, not N parallel Grids.
- **C — Unify all cells under one shared column-width source** (shared-size for
  all columns, or a width service cells bind to). Rejected as over-scoped: it
  reworks the core rendering model for a feature that A delivers without it.

## The how — decided

### 1. Column model (`data-grid-column.ts`)

- Add `MaxWidthKey` / `MaxWidth` DP on `DataGridColumn`, default
  `Number.POSITIVE_INFINITY`, mirroring `MinWidth`. Name hoisted to a
  `private static readonly MaxWidthName = 'MaxWidth'` constant per the
  no-inline-literals rule.
- `Width` stays the single source of truth. After a drag it holds whatever the
  commit policy produced (both-Star stays Star with a redistributed value;
  Pixel/Auto/mixed → Pixel) — see the width-model section.

### 2. Reactive width on the DataGrid (`data-grid.ts`)

- Subscribe to each column's `Width` (and `MinWidth`/`MaxWidth`) DP changes.
  Subscriptions are created when columns are added and released on column
  removal and in `dispose()`, alongside the existing `_columnsSubscription`.
  Use `Disposable`/`IDisposable` as the rest of the class does — not lambdas
  held loose (per the disposable-not-lambdas convention).
- On a column `Width` change, re-apply that column's width to the matching
  `ColumnDefinition` in the header Grid and in every realized row Grid, then
  `InvalidateMeasure()` each (the `GridSplitter` poke). To do this the DataGrid
  keeps references to the header Grid and can reach each row's Grid via
  `row.Content` (the Grid built by `BuildRowContent`).
- When a column's width becomes an explicit pixel value, drop its
  `SharedSizeGroup` (it was only there to align Auto columns).

### 3. The gripper (new small control/part)

- A thin drag handle, `ew-resize` cursor, on the boundary between two header
  cells. Implemented as a `Thumb` subclass (e.g. `DataGridColumnGripper`) so it
  inherits the drag lifecycle (`AddDragStartedListener` /
  `AddDragDeltaListener` / `AddDragCompletedListener`) and keyboard handling the
  way `GridSplitter` does — this is the proven idiom in the codebase.
- The gripper resizes the pair `(left column, right column)`. On `DragStarted`
  it snapshots **both** start pixel widths. A column's `Width` may be Star or
  Auto, which carries no pixel value in the model — so the start widths are read
  from the **rendered header Grid** `ColumnDefinition`s via
  `grid.GetColumnWidth(index)`, exactly as `GridSplitter.takeSnapshot` does. The
  gripper reaches its owning header Grid with the `findOwningGrid` visual-tree
  walk and uses `Grid.GetColumn(this)` for its index. (Resolves reviewer
  question #3.)
- On drag delta it applies the delta with `GridSplitter`'s clamp-both /
  effective-delta math and `computeNewLength` policy, then writes the resulting
  `GridLength`s to **both** `DataGridColumn.Width` values. Reactive path (2)
  does the rest.
- Keyboard: Left/Right nudge by a `KeyboardIncrement` (reuse the 10px default
  idiom), applying the same pairwise math.
- Placed in `RebuildHeader()`: after header cell `i` (for `i` in `0 … N-2`), add
  a gripper into column `i` with `HorizontalAlignment = Right`, bound to columns
  `i` and `i+1`. No gripper after the last column.

### 4. Template (`data-grid.template.mu`)

- Give `DataGridColumnGripper` a default `Style` + `Template`: a thin
  (≈`@Space1`-ish) transparent-to-subtle vertical strip, hover/drag fill from a
  theme token, inside the `DataGrids` resources block. Follows the
  "every control MUST have a default Style" rule; no string-key resolves in the
  ctor — `applyDefaultStyle()` then read DPs.

### 5. Enums / literals

- Any new fixed value set uses a TypeScript `enum` with PascalCase members and
  explicit string values (per repo rule). No new string-literal unions. No
  inline literals — hoist to `private static readonly` constants.

## What's left to the builder

- Exact gripper width, hit-strip padding, and theme tokens for its idle/hover/
  drag fills (match existing splitter/scrollbar tokens).
- Whether to share `snapToIncrement` / keyboard helpers with `GridSplitter` via
  a small shared base or duplicate them — builder's call, guided by the
  cross-class-internals rule (prefer real shared API over reaching in).
- Precise mechanism for enumerating realized row Grids (via `this.Rows` +
  `row.Content`), and guarding against rows whose content isn't yet built.
- Whether the pairwise resize math (clamp-both, effective-delta, Star-sum
  `computeNewLength`) is shared with `GridSplitter` via a small extracted helper
  or re-implemented locally — builder's call under the cross-class-internals
  rule (prefer a real shared primitive over reaching in; the current math is
  module-private to `grid-splitter.ts`).
- Test layout under `src/framework/data-grid/tests/` (a new
  `data-grid-resize.test.ts`): a drag updates both adjacent columns across the
  header + all rows; clamp honors both neighbors' Min/Max; both-Star stays Star
  (sum preserved) while mixed/Auto commits to Pixel; `SharedSizeGroup` dropped on
  pixel commit; keyboard nudge; N columns yield N-1 grippers; subscriptions
  released on column removal and dispose.

## Work tracking

Per Mural `CLAUDE.md`, the approved spec is filed as a GitHub Project item
(Architecture Agentic Suite, org `pragmatic-tech-ai`, project 1) with
**Kind = Spec**, created via GraphQL with the body read from this file. The
implementation plan (superpowers `writing-plans`) is filed as a **Kind = Plan**
item.
