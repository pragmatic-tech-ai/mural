import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { compile } from '../compile.js';

// A `DataGrid { Columns { … } }` block is a property-collection block (like
// `Grid { ColumnDefinitions { … } }`): the `Columns` wrapper isn't an element to
// instantiate — each inner DataGridColumn is appended to the DataGrid's
// `Columns` ObservableCollection via `.Add`. This lets the markup-first portal
// declare DataGrid columns declaratively instead of building them in a VM.
describe('compile — DataGrid Columns markup authoring', () =>
{
    test('Columns { DataGridTextColumn[…] } lowers to Columns.Add(new DataGridTextColumn())', () =>
    {
        const js = compile(`
            Application{ resources: {
                DataGrid x:root [ ItemsSource = $Rows ] {
                    Columns {
                        DataGridTextColumn[Header="Name", BindingPath="Name"]
                        DataGridTextColumn[Header="Role", BindingPath="Role"]
                    }
                }
            } }
        `).js;
        assert.match(js, /new DataGridTextColumn\(\)/);
        // Appended to the DataGrid's Columns ObservableCollection, not pushed.
        assert.match(js, /\.Columns\.Add\(/);
        // Both columns land.
        assert.equal((js.match(/\.Columns\.Add\(/g) ?? []).length, 2);
        // The column type is imported from the data-grid-column module.
        assert.match(js, /import \{[^}]*DataGridTextColumn[^}]*\} from "@pragmatic-tech-ai\/mural\/framework\/data-grid\/data-grid-column\.js"/);
    });

    test('a DataGridTemplateColumn lands in Columns.Add and imports from the column module', () =>
    {
        const js = compile(`
            Application{ resources: {
                DataGrid x:root [ ItemsSource = $Rows ] {
                    Columns {
                        DataGridTemplateColumn[Header="Detail"]
                    }
                }
            } }
        `).js;
        assert.match(js, /new DataGridTemplateColumn\(\)/);
        assert.match(js, /\.Columns\.Add\(/);
        assert.match(js, /import \{[^}]*DataGridTemplateColumn[^}]*\} from "@pragmatic-tech-ai\/mural\/framework\/data-grid\/data-grid-column\.js"/);
    });

    test('Columns { … } block rejects attributes', () =>
    {
        assert.throws(() => compile(`
            Application{ resources: {
                DataGrid x:root {
                    Columns [ Bogus = 1 ] {
                        DataGridTextColumn[Header="Name", BindingPath="Name"]
                    }
                }
            } }
        `), /Columns/);
    });
});
