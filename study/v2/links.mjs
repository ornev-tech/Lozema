/* Where the public pages of the reference systems are. Every address below stood on a page of the system itself, read on 2026-12-24.
   A name without a page of its own leads to the overview of its system, so no address is guessed. */
const kebab = name => name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();

const carbon = 'accordion ai-label breadcrumb button checkbox code-snippet contained-list content-switcher data-table date-picker dropdown file-uploader form inline-loading link list loading menu menu-buttons modal notification number-input pagination popover progress-bar progress-indicator radio-button search select slider structured-list tabs tag text-input tile toggle toggletip tooltip tree-view ui-shell-header ui-shell-left-panel ui-shell-right-panel'.split(' ');
const carbonOther = { AILabel: 'ai-label', AISkeleton: 'ai-label', ButtonSet: 'button', IconButton: 'button', CheckboxGroup: 'checkbox', ComboBox: 'dropdown', MultiSelect: 'dropdown', ComboButton: 'menu-buttons', MenuButton: 'menu-buttons', OverflowMenu: 'menu-buttons', ComposedModal: 'modal', FormGroup: 'form', FormItem: 'form', PaginationNav: 'pagination', PasswordInput: 'text-input', TextArea: 'text-input', RadioButtonGroup: 'radio-button', RadioTile: 'tile', TileGroup: 'tile', Tab: 'tabs', TimePicker: 'date-picker', UIShell: 'ui-shell-header', ContextMenu: 'menu' };

const fiori = 'Avatar AvatarGroup Bar Breadcrumbs BusyIndicator Button Calendar CalendarLegend Card Carousel CheckBox ColorPalette ColorPalettePopover ColorPicker ComboBox DatePicker DateRangePicker DateTimePicker Dialog DynamicDateRange ExpandableText FileUploader Form Icon Input Label Link List Menu MessageStrip MultiComboBox MultiInput NumericInput Panel Popover ProgressIndicator RadioButton RangeSlider RatingIndicator ResponsivePopover SegmentedButton Slider SplitButton StepInput Switch Table Tag Text TextArea TimePicker Title Toast ToggleButton Token Tokenizer Toolbar Tree'.split(' ');
const fioriOther = { Select: 'Option', TabContainer: 'Tab' };

const antOther = { BackTop: 'float-button', Col: 'grid', Row: 'grid', Qrcode: 'qr-code' };

const devextremeOther = { PivotGridFieldChooser: 'PivotGrid/StandaloneFieldChooser', FilterBuilder: 'FilterBuilder/WithDataGrid', Chart: 'Charts/Overview', Bullet: 'Charts/SimpleBullets', Funnel: 'Charts/FunnelChart', PieChart: 'Charts/Pie', PolarChart: 'Charts/ContinuousData', Sankey: 'Charts/SankeyChart', Sparkline: 'Charts/SimpleSparklines', TreeMap: 'Charts/HierarchicalDataStructure', BarGauge: 'Gauges/LabelsCustomization', CircularGauge: 'Gauges/PaletteForRanges', LinearGauge: 'Gauges/ScaleCustomTickInterval', RangeSelector: 'RangeSelector/NumericScaleLightweight', DropDownBox: 'DropDownBox/SingleSelection', Lookup: 'Lookup/Basics', Button: 'Button/PredefinedTypes', SpeedDialAction: 'FloatingActionButton/Overview', FileUploader: 'FileUploader/FileSelection', ActionSheet: 'ActionSheet/Basics', ContextMenu: 'ContextMenu/Basics', Drawer: 'Drawer/LeftOrRightPosition', List: 'Common/ListsOverview', TreeView: 'TreeView/HierarchicalDataStructure', TileView: 'TileView/Basics', Sortable: 'Sortable/Kanban', Map: 'Map/ProvidersAndTypes', VectorMap: 'VectorMap/ColorsCustomization', ValidationSummary: 'Validation/Overview', Draggable: 'Scheduler/DragAndDrop' };
const devextreme = 'DataGrid TreeList CardView PivotGrid Diagram Scheduler Gantt Chat HtmlEditor Form FieldSet Calendar CheckBox ColorBox DateBox DateRangeBox NumberBox RadioGroup RangeSlider Slider Switch TextArea TextBox Autocomplete SelectBox TagBox ButtonGroup DropDownButton SpeechToText FileManager Popover Popup Toast Tooltip Accordion Menu MultiView TabPanel Tabs Toolbar Stepper Pagination Splitter Gallery ScrollView Box ResponsiveBox Resizable LoadIndicator LoadPanel ProgressBar'.split(' ');

/** The address of one component, and whether that is a page of its own. */
export function link(system, name) {
  const own = {
    C: () => { const slug = carbonOther[name] ?? kebab(name); return carbon.includes(slug) && `https://www.carbondesignsystem.com/building-blocks/core/components/${slug}`; },
    F: () => (fioriOther[name] || fiori.includes(name)) && `https://ui5.github.io/webcomponents/components/${fioriOther[name] ?? name}/`,
    A: () => `https://ant.design/components/${antOther[name] ?? kebab(name)}`,
    D: () => (devextremeOther[name] || devextreme.includes(name)) && `https://js.devexpress.com/React/Demos/WidgetsGallery/Demo/${devextremeOther[name] ?? `${name}/Overview`}/`,
  }[system]?.();
  return own ? { href: own, own: true } : { href: overview[system], own: false };
}
export const overview = {
  C: 'https://www.carbondesignsystem.com/building-blocks/core/components/overview', F: 'https://ui5.github.io/webcomponents/components/', L: 'https://react.fluentui.dev/',
  A: 'https://ant.design/components/overview', D: 'https://js.devexpress.com/React/Demos/WidgetsGallery/', S: 'https://github.com/serenity-is/Serenity',
};
