import type { DemoDescriptor } from '../demo-descriptor.mjs';
import badgeDemo from '../../demos/badge/badge.descriptor.mjs';
import bannerDemo from '../../demos/banner/banner.descriptor.mjs';
import bottomAppBarDemo from '../../demos/bottom-app-bar/bottom-app-bar.descriptor.mjs';
import bottomSheetDemo from '../../demos/bottom-sheet/bottom-sheet.descriptor.mjs';
import buttonGroupDemo from '../../demos/button-group/button-group.descriptor.mjs';
import cardDemo from '../../demos/card/card.descriptor.mjs';
import carouselDemo from '../../demos/carousel/carousel.descriptor.mjs';
import contextMenuDemo from '../../demos/context-menu/context-menu.descriptor.mjs';
import dataGridDemo from '../../demos/data-grid/data-grid.descriptor.mjs';
import datePickerDemo from '../../demos/date-picker/date-picker.descriptor.mjs';
import dialogDemo from '../../demos/dialog/dialog.descriptor.mjs';
import drawerDemo from '../../demos/drawer/drawer.descriptor.mjs';
import fabDemo from '../../demos/fab/fab.descriptor.mjs';
import fabMenuDemo from '../../demos/fab-menu/fab-menu.descriptor.mjs';
import hierarchyTreeDemo from '../../demos/hierarchy-tree/hierarchy-tree.descriptor.mjs';
import iconButtonDemo from '../../demos/icon-button/icon-button.descriptor.mjs';
import listBoxDemo from '../../demos/list-box/list-box.descriptor.mjs';
import loadingIndicatorDemo from '../../demos/loading-indicator/loading-indicator.descriptor.mjs';
import menuDemo from '../../demos/menu/menu.descriptor.mjs';
import navigationRailDemo from '../../demos/navigation-rail/navigation-rail.descriptor.mjs';
import propertyGridDemo from '../../demos/property-grid/property-grid.descriptor.mjs';
import segmentedButtonDemo from '../../demos/segmented-button/segmented-button.descriptor.mjs';
import sideSheetDemo from '../../demos/side-sheet/side-sheet.descriptor.mjs';
import sliderDemo from '../../demos/slider/slider.descriptor.mjs';
import spinEditDemo from '../../demos/spin-edit/spin-edit.descriptor.mjs';
import splitButtonDemo from '../../demos/split-button/split-button.descriptor.mjs';
import splitterDemo from '../../demos/splitter/splitter.descriptor.mjs';
import statusBarDemo from '../../demos/status-bar/status-bar.descriptor.mjs';
import textBoxDemo from '../../demos/text-box/text-box.descriptor.mjs';
import timePickerDemo from '../../demos/time-picker/time-picker.descriptor.mjs';
import toggleButtonDemo from '../../demos/toggle-button/toggle-button.descriptor.mjs';
import toolBarDemo from '../../demos/tool-bar/tool-bar.descriptor.mjs';
import topAppBarDemo from '../../demos/top-app-bar/top-app-bar.descriptor.mjs';
import treeViewDemo from '../../demos/tree-view/tree-view.descriptor.mjs';

// Static composition — the demos this group's rail item exposes. Replaces the
// old registry snapshot (allDemos() filtered by group). Order is irrelevant;
// DemoGroupService sorts by title.
export const controlsDescriptors: readonly DemoDescriptor[] = [
    badgeDemo,
    bannerDemo,
    bottomAppBarDemo,
    bottomSheetDemo,
    buttonGroupDemo,
    cardDemo,
    carouselDemo,
    contextMenuDemo,
    dataGridDemo,
    datePickerDemo,
    dialogDemo,
    drawerDemo,
    fabDemo,
    fabMenuDemo,
    hierarchyTreeDemo,
    iconButtonDemo,
    listBoxDemo,
    loadingIndicatorDemo,
    menuDemo,
    navigationRailDemo,
    propertyGridDemo,
    segmentedButtonDemo,
    sideSheetDemo,
    sliderDemo,
    spinEditDemo,
    splitButtonDemo,
    splitterDemo,
    statusBarDemo,
    textBoxDemo,
    timePickerDemo,
    toggleButtonDemo,
    toolBarDemo,
    topAppBarDemo,
    treeViewDemo,
];
