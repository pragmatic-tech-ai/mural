import DataGridVM from "./data-grid-vm.mjs"

// data-grid.mu — DataGrid demo. The grid is declared empty (x:name="grid")
// and populated by DataGridVM.OnViewMounted (columns + rows via FindName,
// mirroring the ListBox demo). A header strip explains the gesture and a
// readout (x:name="widths") echoes each column's live width as you drag a
// header gripper.
//
// Packaged as a DataTemplate keyed off DataGridVM.

resources DataGridDemo {
    DataTemplate [DataType = DataGridVM] {
        Border x:root [ Fill = @Surface ] {
            // x:root owns the NameScope so x:name attributes register here;
            // OnViewMounted resolves them via FindName.
            DockPanel [ LastChildFill = true ] {
                // Header strip: title + the resize instruction.
                Border [ DockPanel.Dock = Top, Fill = @Primary, Padding = (16,12,16,12) ] {
                    StackPanel [ Orientation = Vertical ] {
                        TextBlock
                            [ Text       = "DataGrid — resizable columns",
                              FontSize   = 15,
                              FontWeight = Bold,
                              Foreground = @OnPrimary ]
                        TextBlock
                            [ Text         = "Drag a column header's right edge to resize: the left column grows and its right neighbour shrinks, clamped by Min/Max.",
                              FontSize     = 11,
                              Foreground   = @OnPrimary,
                              TextWrapping = Wrap,
                              Margin       = (0,2,0,0) ]
                    }
                }

                // Live width readout, refreshed by the VM on every Width change.
                Border [ DockPanel.Dock = Top, Padding = (16,8,16,0) ] {
                    TextBlock x:name="widths"
                        [ Text       = "",
                          FontSize   = 11,
                          Foreground = @Primary ]
                }

                // The grid fills the remaining (bounded) height so its
                // ScrollViewer has a finite viewport.
                Border [ Margin = (16,8,16,16) ] {
                    DataGrid x:name="grid"
                }
            }
        }
    }
}
