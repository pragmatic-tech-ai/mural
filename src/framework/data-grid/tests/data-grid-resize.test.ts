import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { initTestApp } from '../../../basic/tests/test-app.js';
import { Visual } from '../../../runtime/index.js';
import { HeadlessTarget } from '../../../visual-engine/index.js';
import { StackPanel } from '../../../basic/panels/stack-panel.js';
import { NoModifiers, PointerButton, type PointerEventInit } from '../../../runtime/index.js';
import { InputManager } from '../../index.js';
import { Grid, GridLength, GridUnitType } from '../../../basic/panels/grid.js';
import { DataGrid, DataGridRow } from '../data-grid.js';
import { DataGridTextColumn } from '../data-grid-column.js';
import { DataGridColumnGripper } from '../data-grid-column-gripper.js';

class Row
{
    constructor(public readonly A: string, public readonly B: string)
    {
    }
}

class ResizeHarness
{
    public static Column(path: string, width: GridLength): DataGridTextColumn
    {
        const col = new DataGridTextColumn();
        col.Header      = path;
        col.BindingPath = path;
        col.Width       = width;
        return col;
    }

    public static Mount(grid: DataGrid): HeadlessTarget
    {
        const root = new StackPanel();
        root.AddChild(grid);
        const target = new HeadlessTarget(600, 600, root);
        target.Flush();
        return target;
    }

    public static Walk(v: Visual, out: Visual[] = []): Visual[]
    {
        out.push(v);
        for (const c of v.visualChildren)
        {
            ResizeHarness.Walk(c, out);
        }
        return out;
    }

    public static HeaderGrid(grid: DataGrid): Grid
    {
        const band = grid.visualChildren[0]!.FindName(DataGrid.HeaderBandPartName)!;
        return band.visualChildren[0] as Grid;
    }

    public static RowGrids(grid: DataGrid): Grid[]
    {
        return ResizeHarness.Walk(grid)
            .filter(v => v instanceof DataGridRow)
            .map(r => (r as DataGridRow).Content as Grid);
    }

    public static Build(widths: GridLength[], items: Row[]): DataGrid
    {
        const grid = new DataGrid();
        const names = ['A', 'B'];
        widths.forEach((w, i) => grid.Columns.Add(ResizeHarness.Column(names[i]!, w)));
        grid.ItemsSource = items;
        return grid;
    }
}

const px = (n: number): GridLength => new GridLength(n, GridUnitType.Pixel);

function pointer(overrides: Partial<PointerEventInit> = {}): PointerEventInit
{
    return {
        HostX: 0, HostY: 0, Button: PointerButton.Primary, Buttons: 1,
        Modifiers: NoModifiers, PointerId: 0, Pressure: 0, PointerType: 'mouse',
        ...overrides,
    };
}

function grippers(grid: DataGrid): DataGridColumnGripper[]
{
    return [...ResizeHarness.HeaderGrid(grid).visualChildren].filter(v => v instanceof DataGridColumnGripper) as DataGridColumnGripper[];
}

describe('DataGrid column width propagation', () =>
{
    beforeEach(initTestApp);

    test('setting DataGridColumn.Width updates header and every row Grid', () =>
    {
        const grid = ResizeHarness.Build([px(100), px(100)], [new Row('a1', 'b1'), new Row('a2', 'b2'), new Row('a3', 'b3')]);
        const target = ResizeHarness.Mount(grid);

        grid.Columns.Get(0)!.Width = px(160);
        target.Flush();

        assert.equal(ResizeHarness.HeaderGrid(grid).GetColumnWidth(0), 160);
        const rowGrids = ResizeHarness.RowGrids(grid);
        assert.equal(rowGrids.length, 3);
        for (const g of rowGrids)
        {
            assert.equal(g.GetColumnWidth(0), 160);
        }
    });

    test('removing a column releases its width subscription (no stale updates)', () =>
    {
        const grid = ResizeHarness.Build([px(100), px(100)], [new Row('a1', 'b1')]);
        const target = ResizeHarness.Mount(grid);
        const removed = grid.Columns.Get(1)!;

        grid.Columns.Remove(removed);
        target.Flush();
        // Mutating the now-detached column must not throw and must not affect the surviving layout.
        removed.Width = px(500);
        target.Flush();

        assert.equal(ResizeHarness.HeaderGrid(grid).ColumnDefinitions.Count, 1);
        assert.equal(ResizeHarness.HeaderGrid(grid).GetColumnWidth(0), 100);
    });

    test('dispose releases width subscriptions', () =>
    {
        const grid = ResizeHarness.Build([px(100), px(100)], [new Row('a1', 'b1')]);
        const target = ResizeHarness.Mount(grid);

        grid.dispose();
        grid.Columns.Get(0)!.Width = px(300);
        target.Flush();

        // Subscription gone: the column def still holds the build-time width.
        assert.equal(ResizeHarness.HeaderGrid(grid).GetColumnWidth(0), 100);
    });
});

describe('DataGrid header grippers', () =>
{
    beforeEach(initTestApp);

    test('N columns yield N-1 grippers in the header', () =>
    {
        const grid = ResizeHarness.Build([px(100), px(100)], [new Row('a1', 'b1')]);
        // extend to a third column
        grid.Columns.Add(ResizeHarness.Column('C', px(100)));
        ResizeHarness.Mount(grid);
        assert.equal(grippers(grid).length, 2);
    });

    test('no gripper sits after the last column', () =>
    {
        const grid = ResizeHarness.Build([px(100), px(100)], [new Row('a1', 'b1')]);
        grid.Columns.Add(ResizeHarness.Column('C', px(100)));
        ResizeHarness.Mount(grid);
        const lastIndex = grid.Columns.Count - 1;
        for (const g of grippers(grid))
        {
            assert.notEqual(Grid.GetColumn(g), lastIndex);
        }
    });

    test('header gripper drag resizes columns across all rows', () =>
    {
        const grid = ResizeHarness.Build([px(100), px(100)], [new Row('a1', 'b1'), new Row('a2', 'b2')]);
        const target = ResizeHarness.Mount(grid);
        const gripper = grippers(grid)[0]!;

        const im = new InputManager();
        im.InjectPointerDown(gripper, pointer({ HostX: 100, HostY: 10 }));
        im.InjectPointerMove(gripper, pointer({ HostX: 130, HostY: 10 }));
        im.InjectPointerUp(gripper,   pointer({ HostX: 130, HostY: 10 }));
        target.Flush();

        assert.equal(ResizeHarness.HeaderGrid(grid).GetColumnWidth(0), 130);
        assert.equal(ResizeHarness.HeaderGrid(grid).GetColumnWidth(1), 70);
        for (const g of ResizeHarness.RowGrids(grid))
        {
            assert.equal(g.GetColumnWidth(0), 130);
            assert.equal(g.GetColumnWidth(1), 70);
        }
    });
});
