// DataGridVM — showcases the DataGrid's interactive column resizing. The
// grid, declared empty (x:name="grid") in data-grid.mu, is populated in
// OnViewMounted via FindName (same wiring seam the ListBox demo uses): four
// pixel-width text columns over a handful of rows. Name carries a MinWidth and
// Level a MaxWidth so the drag clamps are visible. A live readout (x:name=
// "widths") reflects each column's current width, refreshed from a subscription
// to the column models — so dragging a header gripper updates it immediately.
import { MuralBase } from '@pragmatic-tech-ai/mural/runtime';
import { TextBlock, GridLength, GridUnitType } from '@pragmatic-tech-ai/mural/basic';
import { DataGrid } from '@pragmatic-tech-ai/mural/framework/data-grid/data-grid.js';
import { DataGridColumn, DataGridTextColumn } from '@pragmatic-tech-ai/mural/framework/data-grid/data-grid-column.js';
export class DataGridVM extends MuralBase {
    static Members = [
        { Name: 'Alice Chen', Role: 'Engineer', Team: 'Platform', Level: 'Senior' },
        { Name: 'Bob Okafor', Role: 'Designer', Team: 'Design', Level: 'Staff' },
        { Name: 'Carla Mendez', Role: 'Engineer', Team: 'Platform', Level: 'Mid' },
        { Name: 'Daniel Petrov', Role: 'Manager', Team: 'Leadership', Level: 'Senior' },
        { Name: 'Ezra Kim', Role: 'Engineer', Team: 'Data', Level: 'Junior' },
        { Name: 'Faye Dubois', Role: 'Analyst', Team: 'Data', Level: 'Mid' },
        { Name: 'Gus Romano', Role: 'Designer', Team: 'Design', Level: 'Junior' },
        { Name: 'Harriet Vale', Role: 'Engineer', Team: 'Platform', Level: 'Staff' },
    ];
    // Column header ↔ bound field; declared once so the readout and the column
    // build agree on labels and order.
    static NameHeader = 'Name';
    static RoleHeader = 'Role';
    static TeamHeader = 'Team';
    static LevelHeader = 'Level';
    static WidthsMissingMessage = 'data-grid.mu missing x:name="widths" TextBlock';
    static GridMissingMessage = 'data-grid.mu missing x:name="grid" DataGrid';
    static WidthSeparator = '   ';
    _widthSubscriptions = [];
    OnViewMounted(view) {
        const grid = view.FindName('grid');
        const widths = view.FindName('widths');
        if (!(grid instanceof DataGrid))
            throw new Error(DataGridVM.GridMissingMessage);
        if (!(widths instanceof TextBlock))
            throw new Error(DataGridVM.WidthsMissingMessage);
        grid.Columns.Add(DataGridVM.Column(DataGridVM.NameHeader, 220, { min: 120 }));
        grid.Columns.Add(DataGridVM.Column(DataGridVM.RoleHeader, 140));
        grid.Columns.Add(DataGridVM.Column(DataGridVM.TeamHeader, 160));
        grid.Columns.Add(DataGridVM.Column(DataGridVM.LevelHeader, 120, { max: 180 }));
        grid.ItemsSource = DataGridVM.Members;
        for (const column of grid.Columns) {
            this._widthSubscriptions.push(column.PropertyChanged(DataGridColumn.WidthKey).subscribe(() => this.RefreshWidths(grid, widths)));
        }
        this.RefreshWidths(grid, widths);
    }
    static Column(header, width, bounds = {}) {
        const column = new DataGridTextColumn();
        column.Header = header;
        column.BindingPath = header;
        column.Width = new GridLength(width, GridUnitType.Pixel);
        if (bounds.min !== undefined)
            column.MinWidth = bounds.min;
        if (bounds.max !== undefined)
            column.MaxWidth = bounds.max;
        return column;
    }
    RefreshWidths(grid, widths) {
        const parts = [];
        for (const column of grid.Columns) {
            parts.push(`${String(column.Header)} ${Math.round(column.Width.Value)}px`);
        }
        widths.Text = parts.join(DataGridVM.WidthSeparator);
    }
}
