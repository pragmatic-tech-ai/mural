import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { initTestApp } from '../../../basic/tests/test-app.js';
import {
    HorizontalAlignment, Key, NoModifiers, PointerButton, Rect, Size,
    type PointerEventInit,
} from '../../../runtime/index.js';
import { InputManager } from '../../index.js';
import { ColumnDefinition, Grid, GridLength, GridUnitType } from '../../../basic/panels/grid.js';
import { DataGridColumnGripper } from '../data-grid-column-gripper.js';
import { DataGridTextColumn } from '../data-grid-column.js';

const px   = (n: number): GridLength => new GridLength(n, GridUnitType.Pixel);
const star = (n: number): GridLength => new GridLength(n, GridUnitType.Star);

function pointer(overrides: Partial<PointerEventInit> = {}): PointerEventInit
{
    return {
        HostX: 0, HostY: 0, Button: PointerButton.Primary, Buttons: 1,
        Modifiers: NoModifiers, PointerId: 0, Pressure: 0, PointerType: 'mouse',
        ...overrides,
    };
}

function column(width: GridLength): DataGridTextColumn
{
    const c = new DataGridTextColumn();
    c.Width = width;
    return c;
}

// A 2-column Grid holding the two column models' widths, with a gripper on
// the right edge of column 0 bound to (c0, c1). Arranged at c0+c1 wide.
function build(c0: DataGridTextColumn, c1: DataGridTextColumn, w0: number, w1: number): { grid: Grid; gripper: DataGridColumnGripper }
{
    const grid = new Grid();
    const d0 = new ColumnDefinition(); d0.Width = c0.Width;
    const d1 = new ColumnDefinition(); d1.Width = c1.Width;
    grid.ColumnDefinitions.Add(d0);
    grid.ColumnDefinitions.Add(d1);
    const gripper = new DataGridColumnGripper();
    gripper.Bind(c0, c1);
    gripper.HorizontalAlignment = HorizontalAlignment.Right;
    Grid.SetColumn(gripper, 0);
    grid.AddChild(gripper);
    grid.Measure(new Size(w0 + w1, 100));
    grid.Arrange(new Rect(0, 0, w0 + w1, 100));
    return { grid, gripper };
}

describe('DataGridColumnGripper', () =>
{
    beforeEach(initTestApp);

    test('drag writes both bound columns', () =>
    {
        const c0 = column(px(120));
        const c1 = column(px(120));
        const { gripper } = build(c0, c1, 120, 120);

        const im = new InputManager();
        im.InjectPointerDown(gripper, pointer({ HostX: 120, HostY: 50 }));
        im.InjectPointerMove(gripper, pointer({ HostX: 150, HostY: 50 }));
        im.InjectPointerUp(gripper,   pointer({ HostX: 150, HostY: 50 }));

        assert.equal(c0.Width.UnitType, GridUnitType.Pixel);
        assert.equal(c0.Width.Value, 150);
        assert.equal(c1.Width.UnitType, GridUnitType.Pixel);
        assert.equal(c1.Width.Value, 90);
    });

    test('start width for a Star column comes from the rendered Grid', () =>
    {
        const c0 = column(star(1));
        const c1 = column(star(1));
        const { gripper } = build(c0, c1, 120, 120); // star columns render 120 each at width 240

        const im = new InputManager();
        im.InjectPointerDown(gripper, pointer({ HostX: 120, HostY: 50 }));
        im.InjectPointerMove(gripper, pointer({ HostX: 140, HostY: 50 }));
        im.InjectPointerUp(gripper,   pointer({ HostX: 140, HostY: 50 }));

        // Seeded from 120 (not Star Value 1): 140/240 * 2 ≈ 1.1667.
        assert.equal(c0.Width.UnitType, GridUnitType.Star);
        assert.ok(Math.abs(c0.Width.Value - 1.16667) < 0.01, `got ${c0.Width.Value}`);
        assert.ok(Math.abs(c1.Width.Value - 0.83333) < 0.01, `got ${c1.Width.Value}`);
    });

    test('Esc cancels: columns restored to snapshot', () =>
    {
        const c0 = column(px(120));
        const c1 = column(px(120));
        const { gripper } = build(c0, c1, 120, 120);

        const im = new InputManager();
        im.InjectPointerDown(gripper, pointer({ HostX: 120, HostY: 50 }));
        im.InjectPointerMove(gripper, pointer({ HostX: 160, HostY: 50 }));
        im.SetFocus(gripper);
        im.InjectKeyDown({ Key: Key.Escape, KeyText: 'Escape', Code: 'Escape', Modifiers: NoModifiers, IsRepeat: false });

        assert.equal(c0.Width.UnitType, GridUnitType.Pixel);
        assert.equal(c0.Width.Value, 120);
        assert.equal(c1.Width.Value, 120);
    });

    test('Right arrow nudges by KeyboardIncrement', () =>
    {
        const c0 = column(px(120));
        const c1 = column(px(120));
        const { gripper } = build(c0, c1, 120, 120);

        const im = new InputManager();
        im.SetFocus(gripper);
        im.InjectKeyDown({ Key: Key.Right, KeyText: 'ArrowRight', Code: 'ArrowRight', Modifiers: NoModifiers, IsRepeat: false });

        assert.equal(c0.Width.Value, 130);
        assert.equal(c1.Width.Value, 110);
    });

    test('gripper measures to a thin fixed width', () =>
    {
        const g = new DataGridColumnGripper();
        g.Measure(new Size(1000, 30));
        // A thin hit strip, independent of available width.
        assert.equal(g.DesiredSize.Width, 6);
    });

    test('gripper tints to the accent token while dragging', () =>
    {
        const c0 = column(px(120));
        const c1 = column(px(120));
        const { gripper } = build(c0, c1, 120, 120);
        const restFill = gripper.Border.Fill;

        const im = new InputManager();
        im.InjectPointerDown(gripper, pointer({ HostX: 120, HostY: 50 }));
        assert.notEqual(gripper.Border.Fill, restFill, 'drag retints to the accent');
    });
});
