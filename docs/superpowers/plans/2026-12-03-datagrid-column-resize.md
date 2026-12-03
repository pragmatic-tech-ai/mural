# DataGrid Column Resize Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a user drag the boundary between two DataGrid columns to resize both, live across header and all rows.

**Architecture:** A `DataGridColumnGripper` Thumb sits on the right edge of each header cell (N columns → N-1 grippers) and resizes the two adjacent `DataGridColumn`s using the layout-Grid `GridSplitter`'s own track-pair math (clamp both neighbours, preserve Star-sum). The gripper writes both columns' `Width`; the DataGrid observes each column's width DPs and pushes the change into the header Grid and every realized row Grid, invalidating their measure. `DataGridColumn.Width` is the single source of truth.

**Tech Stack:** TypeScript, Mural framework (DependencyProperty model, `Thumb`, `Grid`/`ColumnDefinition`, `MuralBase.PropertyChanged` signals), vitest.

**Spec:** `docs/superpowers/specs/2026-12-03-datagrid-column-resize-design.md`

## Global Constraints

- **OOP, no free functions/module state.** Every function is a method (instance or `static`) on a class; shared math is a `static` method on a class, never a module-level `function`. (Exception the codebase already contains: `grid-splitter.ts`'s module-private `computeNewLength` — do **not** copy that shape; new code uses a class.)
- **Allman braces** on every class/method/control-flow block; `else`/`catch` on their own line. Object literals and one-line blocks (`if (x) return;`) stay inline.
- **No inline string literals.** Part names, group prefixes, cursor strings, DP names → `private static readonly` PascalCase constants on the owning class.
- **Enums over string-literal unions.** Any fixed value set is a TS `enum`, PascalCase members, explicit string values.
- **PascalCase** for public methods and interfaces.
- **Every control MUST have a default Style/Template** declared in a `*.template.mu` resources block; the ctor calls `applyDefaultStyle()` then reads DPs. No `resolveXxx`/string-key resolves in a ctor.
- **View-model rule is N/A here** — these are framework controls, not VMs; they extend `Thumb`/`MuralBase` as required.
- **Tests live in a `tests/` subfolder** next to the code: `src/framework/data-grid/tests/`.

## Review Focus

- **Esc mid-drag cancels without committing.** `Thumb` fires `DragCompleted` with `Canceled=true` on Esc; the gripper must restore both columns to their snapshot widths, not keep the last preview. — pinned in Task 4.
- **Clamp honours BOTH neighbours.** A delta that would push the right column below its `MinWidth` (or the left past its `MaxWidth`) must stop both columns at the binding limit, re-deriving the effective delta from the harder-clamping side. — pinned in Task 3.
- **Two Star columns stay Star.** After a resize of a Star/Star pair, both `Width`s are still `Star` (sum preserved), so the grid keeps filling the viewport and still reflows on a later layout change. — pinned in Task 3.
- **Auto/Star start width comes from the rendered Grid.** A column whose `Width` is `Star`/`Auto` has no pixel value in the model; the gripper must seed its start width from `grid.GetColumnWidth(index)`, or the first drag jumps. — pinned in Task 4.
- **Columns added/removed after build.** Rebuilding the header must produce exactly N-1 grippers and release the previous per-column width subscriptions (no stale updates, no leak after `dispose()`). — pinned in Task 2 and Task 5.

---

### Task 1: `MaxWidth` on `DataGridColumn`

**Files:**
- Modify: `src/framework/data-grid/data-grid-column.ts`
- Modify: `src/framework/data-grid/data-grid.ts` (`BuildColumnDefinitions`)
- Test: `src/framework/data-grid/tests/data-grid-column.test.ts` (add), `src/framework/data-grid/tests/data-grid-layout.test.ts` (add)

**Interfaces:**
- Consumes: nothing new.
- Produces: `DataGridColumn.MaxWidthKey` DP; `get/set MaxWidth(): number` (default `Number.POSITIVE_INFINITY`). `BuildColumnDefinitions` sets `def.MaxWidth = column.MaxWidth`.

- [ ] **Step 1: Write the failing tests**

```ts
// data-grid-column.test.ts
test('DataGridColumn MaxWidth defaults to positive infinity', () =>
{
    expect(new DataGridTextColumn().MaxWidth).toBe(Number.POSITIVE_INFINITY);
});
test('DataGridColumn MaxWidth round-trips', () =>
{
    const c = new DataGridTextColumn();
    c.MaxWidth = 250;
    expect(c.MaxWidth).toBe(250);
});
```

```ts
// data-grid-layout.test.ts  (mirror the existing arrange/measure harness in this file)
test('column MaxWidth caps rendered width', () =>
{
    // one column, Width = 400px pixel, MaxWidth = 200; arrange the grid wide.
    // assert the rendered header column width === 200 via the built Grid's GetColumnWidth(0).
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/framework/data-grid/tests/data-grid-column.test.ts src/framework/data-grid/tests/data-grid-layout.test.ts`
Expected: FAIL (`MaxWidth` undefined; cap test wrong width).

- [ ] **Step 3: Implement**

In `data-grid-column.ts`: add `private static readonly MaxWidthName = 'MaxWidth';`, `public static readonly MaxWidthKey = MuralBase.RegisterProperty<number>(DataGridColumn, DataGridColumn.MaxWidthName, Number.POSITIVE_INFINITY, MetaData.None);`, and the `get/set MaxWidth(): number` pair (mirror `MinWidth`). In `data-grid.ts` `BuildColumnDefinitions`, after `def.MinWidth = column.MinWidth;` add `def.MaxWidth = column.MaxWidth;`.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/framework/data-grid/tests/data-grid-column.test.ts src/framework/data-grid/tests/data-grid-layout.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/framework/data-grid/data-grid-column.ts src/framework/data-grid/data-grid.ts src/framework/data-grid/tests/
git commit -m "feat(data-grid): add MaxWidth to DataGridColumn"
```

---

### Task 2: Reactive column width — propagate to header + all rows

**Files:**
- Modify: `src/framework/data-grid/data-grid.ts`
- Test: `src/framework/data-grid/tests/data-grid-resize.test.ts` (create)

**Interfaces:**
- Consumes: Task 1 `MaxWidth`; `MuralBase.PropertyChanged(key)` → `Signal`, `.subscribe(cb)` → `IDisposable`; `Grid.GetColumnWidth(i)`, `grid.ColumnDefinitions.Get(i)`, `ColumnDefinition.{Width,MinWidth,MaxWidth,SharedSizeGroup}`.
- Produces: a private `ApplyColumnWidth(columnIndex: number): void` on `DataGrid` that writes the column's current `Width`/`MinWidth`/`MaxWidth` (and `SharedSizeGroup` = group name only when `Width.IsAuto`, else `undefined`) into the matching `ColumnDefinition` of the header Grid and every row Grid, then calls `InvalidateMeasure()` on each. Kept-alive references: the header `Grid`, and per-column width subscriptions released on column change and in `dispose()`.

- [ ] **Step 1: Write the failing tests**

```ts
// data-grid-resize.test.ts
test('setting DataGridColumn.Width updates header and every row Grid', () =>
{
    // DataGrid with 2 pixel columns (100,100) and 3 items; arrange.
    // set columns[0].Width = new GridLength(160, GridUnitType.Pixel).
    // assert header Grid col0 rendered width === 160 AND each row Grid col0 === 160.
});
test('removing a column releases its width subscription (no stale updates)', () =>
{
    // remove columns[1]; mutate the removed column's Width; assert no throw and
    // remaining header/rows reflect only the 1 surviving column.
});
test('dispose releases width subscriptions', () =>
{
    // dispose(); mutate a column's Width; assert header/rows unchanged (no update fired).
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run src/framework/data-grid/tests/data-grid-resize.test.ts`
Expected: FAIL (width change not observed; `data-grid.ts` currently rebinds only on collection change).

- [ ] **Step 3: Implement**

Keep the header `Grid` created in `RebuildHeader()` in a field (e.g. `_headerGrid`) instead of a local. Add a `Map<DataGridColumn, IDisposable>` (or an `IDisposable[]` keyed by column) of width subscriptions. In `OnColumnsChanged()` / `RebuildHeader()`, rebuild subscriptions: dispose the old set, then for each column subscribe to `column.PropertyChanged(DataGridColumn.WidthKey)`, `MinWidthKey`, `MaxWidthKey` with a callback that calls `this.ApplyColumnWidth(index)`. Implement `ApplyColumnWidth` per the Interfaces block (reach row Grids via `this.Rows` → `row.Content as Grid`; guard rows whose `Content` is not a `Grid`). Dispose the subscription set in `dispose()` alongside `_columnsSubscription`. Hoist any new string (none expected beyond existing) to constants.

- [ ] **Step 4: Run to verify they pass**

Run: `npx vitest run src/framework/data-grid/tests/data-grid-resize.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/framework/data-grid/data-grid.ts src/framework/data-grid/tests/data-grid-resize.test.ts
git commit -m "feat(data-grid): observe column width and propagate to header and rows"
```

---

### Task 3: `ColumnResizeMath` — pairwise track math

**Files:**
- Create: `src/framework/data-grid/column-resize-math.ts`
- Test: `src/framework/data-grid/tests/column-resize-math.test.ts` (create)

**Interfaces:**
- Consumes: `GridLength`, `GridUnitType` from `../../basic/panels/grid.js`.
- Produces: `class ColumnResizeMath` with one `static Resolve(input: ColumnResizeInput): ColumnResizePair`, where
  `interface ColumnResizeInput { startA: number; startB: number; lenA: GridLength; lenB: GridLength; delta: number; minA: number; maxA: number; minB: number; maxB: number; }`
  and `interface ColumnResizePair { lengthA: GridLength; lengthB: GridLength; }`.
  Semantics (identical to `GridSplitter.applyResize` + `computeNewLength`): clamp `startA+delta`/`startB-delta` to each column's min/max, re-derive the effective delta from whichever side clamps harder, then produce lengths — both `Star` → preserve `lenA.Value+lenB.Value` split by new on-screen ratio; both `Pixel` → pixel values; Auto/mixed → pixel values.

- [ ] **Step 1: Write the failing tests**

```ts
test('pixel pair: delta moves both, sum preserved', () =>
{
    const r = ColumnResizeMath.Resolve({ startA: 100, startB: 100, lenA: px(100), lenB: px(100), delta: 30, minA: 0, maxA: Infinity, minB: 0, maxB: Infinity });
    expect(r.lengthA.UnitType).toBe(GridUnitType.Pixel);
    expect(r.lengthA.Value).toBe(130);
    expect(r.lengthB.Value).toBe(70);
});
test('right MinWidth clamps the whole drag', () =>
{
    const r = ColumnResizeMath.Resolve({ startA: 100, startB: 100, lenA: px(100), lenB: px(100), delta: 90, minA: 0, maxA: Infinity, minB: 40, maxB: Infinity });
    expect(r.lengthA.Value).toBe(160); // right stopped at 40, so left gains only 60
    expect(r.lengthB.Value).toBe(40);
});
test('left MaxWidth clamps the whole drag', () =>
{
    const r = ColumnResizeMath.Resolve({ startA: 100, startB: 100, lenA: px(100), lenB: px(100), delta: 90, minA: 0, maxA: 150, minB: 0, maxB: Infinity });
    expect(r.lengthA.Value).toBe(150);
    expect(r.lengthB.Value).toBe(50);
});
test('star pair stays star with sum preserved', () =>
{
    const r = ColumnResizeMath.Resolve({ startA: 100, startB: 100, lenA: star(1), lenB: star(1), delta: 50, minA: 0, maxA: Infinity, minB: 0, maxB: Infinity });
    expect(r.lengthA.UnitType).toBe(GridUnitType.Star);
    expect(r.lengthB.UnitType).toBe(GridUnitType.Star);
    expect(r.lengthA.Value + r.lengthB.Value).toBeCloseTo(2);
    expect(r.lengthA.Value).toBeCloseTo(1.5); // 150/200 * 2
});
test('mixed pixel+star commits both to pixel', () =>
{
    const r = ColumnResizeMath.Resolve({ startA: 100, startB: 100, lenA: px(100), lenB: star(1), delta: 20, minA: 0, maxA: Infinity, minB: 0, maxB: Infinity });
    expect(r.lengthA.UnitType).toBe(GridUnitType.Pixel);
    expect(r.lengthB.UnitType).toBe(GridUnitType.Pixel);
});
// px(n) = new GridLength(n, GridUnitType.Pixel); star(n) = new GridLength(n, GridUnitType.Star)
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run src/framework/data-grid/tests/column-resize-math.test.ts`
Expected: FAIL (module/class not defined).

- [ ] **Step 3: Implement `ColumnResizeMath.Resolve`**

Port the clamp/effective-delta logic from `grid-splitter.ts` `applyResize` and the unit policy from its `computeNewLength`, expressed as static methods on the class (no module-level functions). Pure: no DP reads, no Visual access.

- [ ] **Step 4: Run to verify they pass**

Run: `npx vitest run src/framework/data-grid/tests/column-resize-math.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/framework/data-grid/column-resize-math.ts src/framework/data-grid/tests/column-resize-math.test.ts
git commit -m "feat(data-grid): pairwise column resize math"
```

---

### Task 4: `DataGridColumnGripper` Thumb

**Files:**
- Create: `src/framework/data-grid/data-grid-column-gripper.ts`
- Test: `src/framework/data-grid/tests/data-grid-column-gripper.test.ts` (create)

**Interfaces:**
- Consumes: `Thumb` (`AddDragStartedListener`/`AddDragDeltaListener`/`AddDragCompletedListener`, `DragDeltaEventArgs.HorizontalChange`, `DragCompletedEventArgs.Canceled`, `IsDragging`, `OnKeyDown`, `Cursor`); `ColumnResizeMath.Resolve` (Task 3); `Grid` (`GetColumnWidth`, `GetColumn`), `GridLength`, `DataGridColumn` (`Width`, `MinWidth`, `MaxWidth`); `Key`.
- Produces: `class DataGridColumnGripper extends Thumb` with `public Bind(left: DataGridColumn, right: DataGridColumn): void`. It resolves its owning header `Grid` via a visual-parent walk (mirror `GridSplitter.findOwningGrid`) and its left track index via `Grid.GetColumn(this)` (right = left+1). `KeyboardIncrement` DP (default 10). Default style key set via `OverrideMetadata(..., DefaultStyleKeyKey)`.

- [ ] **Step 1: Write the failing tests**

```ts
test('drag writes both bound columns', () =>
{
    // header Grid with 2 pixel columns (120,120); gripper in col0 bound to (c0,c1); arrange.
    // simulate DragStarted then DragDelta HorizontalChange=+30.
    // assert c0.Width === pixel 150 and c1.Width === pixel 90.
});
test('start width for a Star column comes from the rendered Grid', () =>
{
    // 2 star columns rendered at 120 each; DragDelta +20.
    // assert the move is relative to 120 (c0 ≈ 140-worth ratio), not to Star Value 1.
});
test('Esc cancels: columns restored to snapshot', () =>
{
    // DragStarted, DragDelta +40, then DragCompleted with Canceled=true.
    // assert both columns equal their pre-drag Width.
});
test('Right arrow nudges by KeyboardIncrement', () =>
{
    // focus gripper, OnKeyDown Key.Right; assert c0 grew by 10, c1 shrank by 10.
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run src/framework/data-grid/tests/data-grid-column-gripper.test.ts`
Expected: FAIL (class not defined).

- [ ] **Step 3: Implement**

On `DragStarted`: resolve owning Grid + left index; snapshot `startA=grid.GetColumnWidth(left)`, `startB=grid.GetColumnWidth(left+1)`, both columns' current `Width` (lenA/lenB), and `minA/maxA/minB/maxB` from the column models; reset accumulated delta. On `DragDelta`: accumulate `HorizontalChange`, call `ColumnResizeMath.Resolve`, write `left.Width = pair.lengthA` and `right.Width = pair.lengthB` (Task 2's subscription repaints). On `DragCompleted` with `Canceled`: restore `left.Width`/`right.Width` to the snapshot `lenA`/`lenB`. `OnKeyDown`: Left/Right build a synthetic delta of ∓`KeyboardIncrement`, snapshot-then-Resolve-then-write, set `args.Handled`. Set `this.Cursor` to a `private static readonly ResizeCursor = 'ew-resize'` constant in the ctor. Call `applyDefaultStyle()` in the ctor.

- [ ] **Step 4: Run to verify they pass**

Run: `npx vitest run src/framework/data-grid/tests/data-grid-column-gripper.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/framework/data-grid/data-grid-column-gripper.ts src/framework/data-grid/tests/data-grid-column-gripper.test.ts
git commit -m "feat(data-grid): DataGridColumnGripper drag/keyboard resize thumb"
```

---

### Task 5: Place grippers in the header

**Files:**
- Modify: `src/framework/data-grid/data-grid.ts` (`RebuildHeader`)
- Test: `src/framework/data-grid/tests/data-grid-resize.test.ts` (extend)

**Interfaces:**
- Consumes: `DataGridColumnGripper.Bind` (Task 4).
- Produces: after building header cell `i` for `i` in `0 … N-2`, a `DataGridColumnGripper` added into header-Grid column `i` with `HorizontalAlignment = Right`, bound to columns `i` and `i+1`.

- [ ] **Step 1: Write the failing tests**

```ts
test('N columns yield N-1 grippers in the header', () =>
{
    // 3 columns → assert the header Grid contains exactly 2 DataGridColumnGripper children.
});
test('no gripper after the last column', () =>
{
    // assert no gripper has Grid.GetColumn === lastIndex.
});
test('header gripper drag resizes columns across all rows', () =>
{
    // end-to-end: drag the col0 gripper; assert header + every row Grid col0/col1 widths changed in tandem.
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run src/framework/data-grid/tests/data-grid-resize.test.ts`
Expected: FAIL (no grippers yet).

- [ ] **Step 3: Implement**

In `RebuildHeader()`, inside the column loop (or a second pass), for each `i < count-1` create a `DataGridColumnGripper`, `Grid.SetColumn(gripper, i)`, `gripper.HorizontalAlignment = HorizontalAlignment.Right`, `gripper.Bind(columns[i], columns[i+1])`, `grid.AddChild(gripper)`. Grippers are rebuilt with the header (already covered by `OnColumnsChanged`), so add/remove recomputes N-1 for free.

- [ ] **Step 4: Run to verify they pass**

Run: `npx vitest run src/framework/data-grid/tests/data-grid-resize.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/framework/data-grid/data-grid.ts src/framework/data-grid/tests/data-grid-resize.test.ts
git commit -m "feat(data-grid): add resize grippers between header columns"
```

---

### Task 6: Default style/template for the gripper

**Files:**
- Modify: `src/framework/data-grid/data-grid.template.mu`
- Test: `src/framework/data-grid/tests/data-grid-render.test.ts` (extend)

**Interfaces:**
- Consumes: `DataGridColumnGripper` (Task 4).
- Produces: a `Style [TargetType = DataGridColumnGripper]` + `Template` in the `DataGrids` resources block — a thin vertical strip (narrow fixed width, transparent idle fill, subtle hover/drag fill from a theme token already used by splitter/scrollbar chrome), right-aligned, with the `ew-resize` affordance. No new string-key resolves in code.

- [ ] **Step 1: Write the failing test**

```ts
test('DataGridColumnGripper resolves its default template', () =>
{
    // construct a DataGridColumnGripper under the registered DataGrids surface;
    // assert its PART (e.g. PART_GripperBar Border) is present via GetTemplateChild.
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run src/framework/data-grid/tests/data-grid-render.test.ts`
Expected: FAIL (no template child).

- [ ] **Step 3: Implement**

Add the `Template x:key="DefaultDataGridColumnGripper" [TargetType = DataGridColumnGripper]` (a `Border x:name="PART_GripperBar"` thin strip with hover/drag triggers, mirroring the existing splitter/scrollbar token usage) and a `Style [TargetType = DataGridColumnGripper] { Template = @DefaultDataGridColumnGripper; }` inside the `DataGrids` block. Pick a narrow width token (e.g. `@Space1`-scale) and the resting/hover/drag fill tokens used by `splitter.template.mu` / `scroll-bar.template.mu`.

- [ ] **Step 4: Run to verify it passes**

Run: `npx vitest run src/framework/data-grid/tests/data-grid-render.test.ts`
Expected: PASS.

- [ ] **Step 5: Run the full data-grid suite + typecheck**

Run: `npx vitest run src/framework/data-grid && npm run typecheck`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/framework/data-grid/data-grid.template.mu src/framework/data-grid/tests/data-grid-render.test.ts
git commit -m "feat(data-grid): default style for column resize gripper"
```

---

## Notes for the executor

- `data-grid-column-gripper.ts` imports `Thumb` from `../../basic/scroll/thumb.js` and must not create an import cycle with `data-grid.ts`; `data-grid.ts` imports the gripper, not the reverse.
- The `GridSplitter` already proves the "poke `InvalidateMeasure()` after mutating a `ColumnDefinition`" requirement — reuse that knowledge in Task 2, don't rediscover it.
- Register `DataGridColumnGripper` wherever the other data-grid controls are exported from the framework barrel so the template surface and consumers can see it (match how `DataGrid`/`DataGridRow` are exported).
