import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { initTestApp } from '../../../basic/tests/test-app.js';
import { Visual } from '../../../runtime/index.js';
import { HeadlessTarget } from '../../../visual-engine/index.js';
import { StackPanel } from '../../../basic/panels/stack-panel.js';
import { Grid, GridLength } from '../../../basic/panels/grid.js';
import { TextBlock, TextTrimming } from '../../../basic/text-block.js';
import { DataGrid, DataGridCell, DataGridColumnHeader } from '../data-grid.js';
import { DataGridTextColumn } from '../data-grid-column.js';

// Chrome the portal migration needs: text cells ellipsize instead of bleeding
// into the next column, and header cells are a distinct, muted type.
describe('DataGrid cell + header chrome', () =>
{
    beforeEach(initTestApp);

    test('a DataGridTextColumn cell trims overflow with a single-line ellipsis', () =>
    {
        const col = new DataGridTextColumn();
        col.BindingPath = 'A';
        const cell = col.BuildCell({ A: 'a very long value that would otherwise overflow its column' });
        assert.ok(cell instanceof TextBlock, 'text column builds a TextBlock');
        assert.equal((cell as TextBlock).TextTrimming, TextTrimming.CharacterEllipsis);
    });

    test('header cells are DataGridColumnHeader (a distinct, themeable subtype of DataGridCell)', () =>
    {
        const grid = new DataGrid();
        const a = new DataGridTextColumn(); a.Header = 'A'; a.BindingPath = 'A';
        const b = new DataGridTextColumn(); b.Header = 'B'; b.BindingPath = 'B';
        grid.Columns.Add(a);
        grid.Columns.Add(b);
        grid.ItemsSource = [{ A: '1', B: '2' }];
        const root = new StackPanel();
        root.AddChild(grid);
        new HeadlessTarget(600, 400, root).Flush();

        const band = grid.visualChildren[0]!.FindName(DataGrid.HeaderBandPartName)!;
        const headerGrid = band.visualChildren[0] as Grid;
        const cells = [...headerGrid.visualChildren].filter((v: Visual) => v instanceof DataGridCell);
        assert.equal(cells.length, 2);
        assert.ok(cells.every(c => c instanceof DataGridColumnHeader), 'every header cell is a DataGridColumnHeader');
    });
});
