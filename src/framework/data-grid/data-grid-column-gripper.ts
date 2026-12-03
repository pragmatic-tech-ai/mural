import {
    DynamicResource,
    Element,
    MetaData,
    MuralBase,
    Visual,
    Key,
    Size,
    type KeyEventArgs,
    type PropertyDescriptor,
} from '../../runtime/index.js';
import { resolveKey } from '../../runtime/model-internals.js';
import { Grid, GridLength } from '../../basic/panels/grid.js';
import {
    Thumb,
    type DragStartedEventArgs,
    type DragDeltaEventArgs,
    type DragCompletedEventArgs,
} from '../../basic/scroll/thumb.js';
import { DataGridColumn } from './data-grid-column.js';
import { ColumnResizeMath } from './column-resize-math.js';

// A thin drag handle on the boundary between two DataGrid columns. Living in
// column `n` of the header Grid (HorizontalAlignment=Right), it resizes the
// pair (column n, column n+1): the left grows, the right shrinks, clamped by
// both columns' Min/Max, using the shared ColumnResizeMath (same rules as the
// layout-Grid GridSplitter). It writes both DataGridColumn.Width values; the
// owning DataGrid's width subscription repaints header and rows.
//
// Thumb paints its own inline border and ignores any ControlTemplate PART, so
// this follows the GridSplitter pattern: no applyDefaultStyle in the ctor; the
// registered Style[TargetType=DataGridColumnGripper] only carries chrome.
export class DataGridColumnGripper extends Thumb
{
    private static readonly ResizeCursor = 'ew-resize';
    // Intrinsic hit-strip width. Thumb measures its own inline border (not the
    // ControlTemplate), so a Thumb subclass's thickness has to be declared here
    // in code, not in markup.
    private static readonly GripWidth = 6;
    private static readonly KeyboardIncrementName = 'KeyboardIncrement';
    // Hover/drag accent token. Every scheme aliases @ControlActive; at rest the
    // strip falls back to the inherited Thumb rest token (@ControlTrack).
    private static readonly ActiveTokenName = 'ControlActive';

    public static readonly KeyboardIncrementKey = MuralBase.RegisterProperty<number>(
        DataGridColumnGripper, DataGridColumnGripper.KeyboardIncrementName, 10, MetaData.None);

    static
    {
        MuralBase.OverrideMetadata(DataGridColumnGripper, Element.DefaultStyleKeyKey, { default_value: DataGridColumnGripper });
    }

    // The two columns this gripper resizes; set by DataGrid via Bind.
    private _left:  DataGridColumn | undefined;
    private _right: DataGridColumn | undefined;

    // Drag snapshot (taken on DragStarted) so the drag stays consistent even
    // as live writes relayout the Grid underneath it.
    private _grid: Grid | undefined;
    private _startA = 0;
    private _startB = 0;
    private _startLenA: GridLength | undefined;
    private _startLenB: GridLength | undefined;
    private _accumDelta = 0;

    constructor()
    {
        super();
        this.Cursor = DataGridColumnGripper.ResizeCursor;
        this.AddDragStartedListener(args => this.onDragStarted(args));
        this.AddDragDeltaListener(args => this.onDragDelta(args));
        this.AddDragCompletedListener(args => this.onDragCompleted(args));
        this.refreshChrome();
    }

    protected override OnPropertyChanged(
        descriptor: PropertyDescriptor,
        oldValue:   unknown,
        newValue:   unknown,
    ): void
    {
        super.OnPropertyChanged(descriptor, oldValue, newValue);
        // Hover and drag retint the strip to the accent; both are DPs on this
        // instance, routed through the one hook (same idiom as Splitter —
        // Thumb paints an inline Border, so a markup trigger would never apply).
        if (descriptor.Name === 'IsMouseOver' || descriptor.Name === 'IsDragging')
        {
            this.refreshChrome();
        }
    }

    // Retint the inherited Thumb.Border: @ControlActive on hover/drag, else the
    // resting @ControlTrack. DynamicResource so a theme switch re-tints live.
    private refreshChrome(): void
    {
        const border = this.Border;
        const token = (this.IsMouseOver || this.IsDragging)
            ? DataGridColumnGripper.ActiveTokenName
            : DataGridColumnGripper.TrackTokenName;
        border.set_property_value(resolveKey(border, undefined, 'Fill'), DynamicResource(border, token));
    }

    public get KeyboardIncrement(): number { return this.get_property_value(DataGridColumnGripper.KeyboardIncrementKey); }
    public set KeyboardIncrement(v: number) { this.set_property_value(DataGridColumnGripper.KeyboardIncrementKey, v); }

    public Bind(left: DataGridColumn, right: DataGridColumn): void
    {
        this._left  = left;
        this._right = right;
    }

    // ── Drag lifecycle ────────────────────────────────────────────

    private onDragStarted(_args: DragStartedEventArgs): void
    {
        this._accumDelta = 0;
        this.takeSnapshot();
    }

    private onDragDelta(args: DragDeltaEventArgs): void
    {
        if (this._grid === undefined) return;
        this._accumDelta += args.HorizontalChange;
        this.applyResize(this._accumDelta);
    }

    private onDragCompleted(args: DragCompletedEventArgs): void
    {
        if (args.Canceled)
        {
            // Roll back to the pre-drag widths.
            if (this._left !== undefined && this._startLenA !== undefined) this._left.Width = this._startLenA;
            if (this._right !== undefined && this._startLenB !== undefined) this._right.Width = this._startLenB;
        }
        this._grid = undefined;
    }

    // ── Snapshot + resize ─────────────────────────────────────────

    // Snapshot the owning Grid, the two rendered start widths, and the two
    // start GridLengths. Start widths come from the rendered ColumnDefinition
    // (GetColumnWidth), never from Width.Value — a Star/Auto column has no
    // pixel value in the model.
    private takeSnapshot(): boolean
    {
        const grid = this.findOwningGrid();
        if (grid === undefined || this._left === undefined || this._right === undefined) return false;
        const leftIndex = Grid.GetColumn(this);
        const rightIndex = leftIndex + 1;
        if (leftIndex < 0 || rightIndex >= grid.ColumnDefinitions.Count) return false;
        this._grid       = grid;
        this._startA     = grid.GetColumnWidth(leftIndex);
        this._startB     = grid.GetColumnWidth(rightIndex);
        this._startLenA  = this._left.Width;
        this._startLenB  = this._right.Width;
        return true;
    }

    private applyResize(delta: number): void
    {
        const left = this._left;
        const right = this._right;
        if (left === undefined || right === undefined || this._startLenA === undefined || this._startLenB === undefined) return;
        const pair = ColumnResizeMath.Resolve({
            startA: this._startA,
            startB: this._startB,
            lenA:   this._startLenA,
            lenB:   this._startLenB,
            delta,
            minA:   left.MinWidth,
            maxA:   left.MaxWidth,
            minB:   right.MinWidth,
            maxB:   right.MaxWidth,
        });
        left.Width  = pair.lengthA;
        right.Width = pair.lengthB;
    }

    // A thin vertical hit strip: fixed width, natural height (VerticalAlignment
    // defaults to Stretch, so it fills the header row).
    protected override MeasureOverride(availableSize: Size): Size
    {
        const base = super.MeasureOverride(availableSize);
        return new Size(DataGridColumnGripper.GripWidth, base.Height);
    }

    private findOwningGrid(): Grid | undefined
    {
        let cur: Visual | undefined = this.GetVisualParent();
        while (cur !== undefined)
        {
            if (cur instanceof Grid) return cur;
            cur = cur.GetVisualParent();
        }
        return undefined;
    }

    // ── Keyboard nudges ───────────────────────────────────────────

    protected override OnKeyDown(args: KeyEventArgs): void
    {
        super.OnKeyDown(args);
        if (args.Handled || this.IsDragging) return;
        const inc = this.KeyboardIncrement;
        let delta: number;
        switch (args.Key)
        {
            case Key.Left:  delta = -inc; break;
            case Key.Right: delta =  inc; break;
            default: return;
        }
        if (!this.takeSnapshot()) return;
        this.applyResize(delta);
        this._grid = undefined;
        args.Handled = true;
    }
}
