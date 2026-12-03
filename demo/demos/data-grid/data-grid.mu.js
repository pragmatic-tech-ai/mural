import { DataGridVM } from "./data-grid-vm.mjs";
import { Border, DataTemplate, Dock, DockPanel, Orientation, StackPanel, TextBlock, TextWrapping } from "@pragmatic-tech-ai/mural/basic";
import { DataGrid } from "@pragmatic-tech-ai/mural/framework/data-grid/data-grid.js";
import { DynamicResource, NameScope, ResourceDictionary, Thickness } from "@pragmatic-tech-ai/mural/runtime";
import { FontWeight } from "@pragmatic-tech-ai/mural/visual-engine";


const _gate_DataGridDemo = Symbol("DataGridDemo.ctor");
export class DataGridDemo extends ResourceDictionary {
    constructor(_g) {
        super();
        if (_g !== _gate_DataGridDemo) {
            throw new Error("DataGridDemo is private — use DataGridDemo.Clone()");
        }
    }
    static Clone() {
        const t = new DataGridDemo(_gate_DataGridDemo);
        const _tmpl0 = new DataTemplate((_data) => {
            let _textBlock1, _dataGrid2;
            const _border3 = new Border();
            _border3.SetNameScope(new NameScope());
            _border3.set_property_value(Border.FillKey, DynamicResource(_border3, "Surface"));
            const _dockPanel4 = new DockPanel();
            _dockPanel4.set_property_value(DockPanel.LastChildFillKey, true);
            const _border5 = new Border();
            _border5.set_property_value(DockPanel.DockKey, Dock.Top);
            _border5.set_property_value(Border.FillKey, DynamicResource(_border5, "Primary"));
            _border5.set_property_value(Border.PaddingKey, new Thickness(16, 12, 16, 12));
            const _stackPanel6 = new StackPanel();
            _stackPanel6.set_property_value(StackPanel.OrientationKey, Orientation.Vertical);
            const _textBlock7 = new TextBlock();
            _textBlock7.set_property_value(TextBlock.TextKey, "DataGrid — resizable columns");
            _textBlock7.set_property_value(TextBlock.FontSizeKey, 15);
            _textBlock7.set_property_value(TextBlock.FontWeightKey, FontWeight.Bold);
            _textBlock7.set_property_value(TextBlock.ForegroundKey, DynamicResource(_textBlock7, "OnPrimary"));
            _stackPanel6.AddChild(_textBlock7);
            const _textBlock8 = new TextBlock();
            _textBlock8.set_property_value(TextBlock.TextKey, "Drag a column header's right edge to resize: the left column grows and its right neighbour shrinks, clamped by Min/Max.");
            _textBlock8.set_property_value(TextBlock.FontSizeKey, 11);
            _textBlock8.set_property_value(TextBlock.ForegroundKey, DynamicResource(_textBlock8, "OnPrimary"));
            _textBlock8.set_property_value(TextBlock.TextWrappingKey, TextWrapping.Wrap);
            _textBlock8.set_property_value(TextBlock.MarginKey, new Thickness(0, 2, 0, 0));
            _stackPanel6.AddChild(_textBlock8);
            _border5.SetChild(_stackPanel6);
            _dockPanel4.AddChild(_border5);
            const _border9 = new Border();
            _border9.set_property_value(DockPanel.DockKey, Dock.Top);
            _border9.set_property_value(Border.PaddingKey, new Thickness(16, 8, 16, 0));
            _textBlock1 = new TextBlock();
            _textBlock1.Name = "widths";
            _textBlock1.set_property_value(TextBlock.TextKey, "");
            _textBlock1.set_property_value(TextBlock.FontSizeKey, 11);
            _textBlock1.set_property_value(TextBlock.ForegroundKey, DynamicResource(_textBlock1, "Primary"));
            _border9.SetChild(_textBlock1);
            _dockPanel4.AddChild(_border9);
            const _border10 = new Border();
            _border10.set_property_value(Border.MarginKey, new Thickness(16, 8, 16, 16));
            _dataGrid2 = new DataGrid();
            _dataGrid2.Name = "grid";
            _border10.SetChild(_dataGrid2);
            _dockPanel4.AddChild(_border10);
            _border3.SetChild(_dockPanel4);
            return _border3;
        }, DataGridVM);
        t.Set(DataGridVM, _tmpl0);
        return t;
    }
}
