// data-grid demo — DataGridVM holds the demo state; its OnViewMounted
// resolves the x:named DataGrid + width readout inside the freshly-applied
// template, populates columns/rows, and wires the live width readout. The
// factory hands the platform a VM instance; the demo's view dictionary is
// merged app-global via controls.module.mu.
import { DataGridVM } from './data-grid-vm.mjs';

let vmInstance;

export default {
    id:       'data-grid',
    title:    'DataGrid',
    subtitle: 'Tabular control · drag a column header edge to resize (pairwise, Min/Max clamped).',
    factory: () => {
        if (vmInstance === undefined) vmInstance = new DataGridVM();
        return vmInstance;
    },
};
