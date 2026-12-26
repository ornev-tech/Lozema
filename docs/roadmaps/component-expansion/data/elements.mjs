/* Every element of the comparison of 2026-12-26, classified again. One line each:
   address | name | class | what Lozema has | what was read | what is missing, or why | tasks, or the element that it repeats

   Class: V complete and verified, P partial, M missing, C by composition, D duplicate, B belongs to a module, O outside of the core, W waits for its documentation.
   Read: `136` and the like is the design page of that version, `136/name` the page of its family, `x:` a page of the older guideline site, `a:` the class in the open packages of version 1.154,
   `r:` the published API reference, `-` nothing beyond the name and the short description.
   V needs both: documentation that was read, and a component that the tests of the library cover. */
const lines = `
3d-viewport | 3D Viewport | O | | - | Three-dimensional models. No administration of the owner needs them | X-05
action-list-item | Action List Item | D | ItemList | a:ActionListItem | A kind of list item | list-overview
ai-acknowledgment | AI Acknowledgment | M | | 136 | Notice, consent and "do not show again" for generated content | CX-60
ai-button | AI Button | M | | 136 | Button, menu and split button with a running and a stopped state | CX-61
ai-writing-assistant | AI Writing Assistant | M | | 136 | Prompts in a field, streamed text, stop, versions | CX-63
analytical-card | Analytical Card | C | Card KpiTile LineChart | - | A card with a figure and a chart, composed of three parts | CX-55
analytical-table-alv | Analytical Table (ALV) | V | DataGrid GroupingBar GridTotals PivotTable | a:AnalyticalTable | |
area-micro-chart | Area Micro Chart | P | Sparkline | r:microchart | Target line, thresholds and labels in the small chart | CX-19
avatar | Avatar | V | Avatar | a:Avatar | |
avatar-group | Avatar Group | V | AvatarGroup | a:AvatarGroup | |
bar | Bar | C | PageHeader Toolbar | a:Bar | A strip with a start, a middle and an end |
barcode-scanning-mobile-integration | Barcode Scanning | V | BarcodeInput | 136 | |
breadcrumb | Breadcrumbs | V | Breadcrumb | a:Breadcrumbs | |
breadcrumbs-web-component | Breadcrumbs (Web Component) | D | Breadcrumb | a:Breadcrumbs | Same element | breadcrumb
bullet-chart | Bullet Chart | P | Meter | 136 | A target and a second value for each row, negative values, both directions | CX-16
bullet-micro-chart | Bullet Micro Chart | P | Meter | r:microchart | Target, forecast and thresholds, small enough for a table cell | CX-19
busydialog | Busy Dialog | P | Button Spinner ProgressBar | a:BusyDialog | A dialog that holds the page during a long step and can be cancelled | CX-26
busy-indicator | Busy Indicator | V | Spinner | a:BusyIndicator | |
busy-indicator-web-component | Busy Indicator (Web Component) | D | Spinner | a:BusyIndicator | Same element | busy-indicator
busy-state | Busy State | C | Skeleton Spinner | a:BusyIndicator | A state that every list, card and button has as a property |
button | Button | V | Button | a:Button | |
calculation-builder | Calculation Builder | V | FormulaEditor | r:CalculationBuilder | |
calendar | Calendar | P | Calendar MultiDatePicker | a:Calendar | Choosing a whole week, special days with a legend, Hijri as the main calendar | CX-24
calendar-card | Calendar Card | P | EventCalendar | 108 | A small month with the events of the chosen day | CX-46
calendar-date-interval | Calendar Date Interval | M | | 108 | Days in one row, for one day, several or a period | CX-44
cards | Card | P | Card | 96 | A card described by data, of the kinds list, table, figure, timeline and calendar | CX-55
card-web-component | Card (Web Component) | D | Card | a:Card | Same element | cards
carousel | Carousel | P | ImageCarousel | 136 | Any content, and several items at a time | CX-26
carousel-web-component | Carousel (Web Component) | D | ImageCarousel | a:Carousel | Same element | carousel
chart | Chart (VizFrame) | P | LineChart ColumnChart BarChart DonutChart | 136 | Columns with a line, two axes, scatter, bubble | CX-15 CX-17
chart-toolbar | Chart Toolbar | P | ChartTable ChartLegend | 71 | Kind of chart, chart or table, full screen, drill-down | CX-18
checkbox | Checkbox | V | Checkbox CheckboxGroup | a:CheckBox | |
checkbox-web-component | Checkbox (Web Component) | D | Checkbox | a:CheckBox | Same element | checkbox
cloud-file-browser | Cloud File Browser | B | FileManager | 136 | Browsing and saving to a cloud drive. The file manager takes any storage that a module brings | X-02
color-palette | Color Palette | V | ColorInput | a:ColorPalette | |
color-palette-popover | Color Palette Popover | D | ColorInput | a:ColorPalettePopover | The palette in a popover. Its recent colors are in the task of the picker | color-palette
color-picker | Color Picker | P | ColorInput | 136 | Spectrum, RGB and HSL, opacity | CX-22
color-picker-popover | Color Picker Popover | D | ColorInput | a:ColorPicker | The picker in a popover | color-picker
column-chart | Column Chart | W | ColumnChart | - | Its own page could not be opened. The general page of charts was read | CX-15
column-micro-chart | Column Micro Chart | P | Sparkline | 136/micro-chart | A state color and labels for a column | CX-19
combo-box | Combo Box | P | Combobox | a:ComboBox | Groups in the list. Found in this check | CX-23
combo-box-web-component | Combobox | D | Combobox | a:ComboBox | Same element | combo-box
comparison-micro-chart | Comparison Micro Chart | V | RankedList | 136/micro-chart | |
comparison-pattern | Comparison Pattern | W | ComparisonViewer | - | Its page could not be opened |
waterfall-chart | Cumulation (Waterfall Chart) | M | | 136 | From a start over gains and losses to a total, with subtotals | CX-16
currency | Currency | P | MoneyInput | 136 | Decimal points under each other when currencies differ | CX-25
date-picker | Date Picker | V | DatePicker | a:DatePicker | |
date-range-picker-web-component | Date Range Picker | D | DateRangePicker | a:DateRangePicker | Same element | date-range-selection
date-range-selection | Date Range Selection | V | DateRangePicker | a:DateRangePicker | |
datetime-picker | Date/Time Picker | V | DateTimePicker | a:DateTimePicker | |
delta-micro-chart | Delta Micro Chart | P | KpiTile | 136/micro-chart | Two small bars and their difference | CX-19
dialog | Dialog | P | Dialog | 136 | Moving, resizing, full screen button. Full screen on phones, focus and the question about unsaved work exist | CX-12
dialog-web-component | Dialog (Web Component) | D | Dialog | a:Dialog | Same element | dialog
display-list-item | Display List Item | D | ItemList KeyValueList | a:DisplayListItem | A kind of list item | list-overview
dynamic-date-range-2 | Dynamic Date Range | P | DateRangePicker | 136 | Periods that are kept as a rule: last or next X, quarters, years, since, until | CX-03
dynamic-side-content | Dynamic Side Content | V | SidePanel Splitter | a:DynamicSideContent | |
dynamic-side-content-web-component | Dynamic Side Content (Web Component) | D | SidePanel | a:DynamicSideContent | Same element | dynamic-side-content
expandable-text | Expandable Text | V | ShortText | a:ExpandableText | |
export-to-spreadsheet | Export to Spreadsheet | V | ExportDialog | 120 | Not taken over: the filters as a second sheet |
feedinput | Feed and Notes | V | CommentThread | a:FeedInput | |
file-uploader | File Uploader | V | FileUpload | a:FileUploader | |
filter-bar | Filter Bar | P | FilterBar | 71 | Choosing which filters show, active filters in words, removing one | CX-04
flag-and-favorite | Flag and Favorite | M | | 136 | Marking a record for follow-up or as a favorite | CX-10
footer-toolbar | Footer Toolbar | V | SaveBar | a:Bar | |
form-web-component | Form | D | FormSection Field | a:Form | Same element | form
form | Form / Simple Form | V | FormSection Field | a:Form | |
form-field-validation | Form Field Validation | C | Field ErrorSummary | a:Input | A pattern and not a part: every field has its error, warning and help |
formatted-text | Formatted Text | V | RichTextEditor | a:FormattedText | |
gantt-chart | Gantt Chart | P | GanttChart | x:v1-50/gantt-chart | Kinds of links, load of resources, times without work for each row, several views | CX-40 CX-41 CX-45
generic-tag | Generic Tag | P | Badge PopoverButton | 136 | A badge with a figure that opens its details | CX-26
grid-list | Grid List | V | GridCards ViewSwitch | a:List | |
grid-table | Grid Table | V | DataGrid LongGrid | a:Table | |
group-feed-component | Group Feed Component | O | | - | Belongs to one product of the vendor | X-06
guided-prompts | Guided Prompts | M | | 136 | Choices that make up a prompt | CX-62
harvey-ball-micro-chart | Harvey Ball Micro Chart | P | ShareBar DonutChart | 136/micro-chart | A part of a whole as a small circle in a row | CX-19
header-toolbar | Header Toolbar | V | PageHeader | a:DynamicPageTitle | |
html | HTML | O | | - | A way to insert markup. React does it by itself | X-06
icon-web-component | Icon | P | Icon | a:Icon | 57 icons, and none of a module's own | CX-01
icontabbar | Icon Tab Bar | V | Tabs | a:IconTabBar | |
illustrated-message | Illustrated Message | P | EmptyState ErrorPage | a:IllustratedMessage | Drawings beside the words | X-07
illustrated-message-web-component | Illustrated Message (Web Component) | D | EmptyState | a:IllustratedMessage | Same element | illustrated-message
image | Image | C | Card ImageViewer | a:LightBox | The image element of the browser, in the frame of a card |
infobar | Infobar | P | FilterBar ChosenBar | 71 | The active filters by name. Today their number shows on phones only | CX-04
input-field | Input | V | TextInput | a:Input | |
input-list-item | Input List Item | C | SettingRow | a:InputListItem | A row with a field |
interactive-bar-chart | Interactive Bar Chart | D | BarChart | 136/interactive-chart | One kind of the interactive chart | interactive-chart
interactive-chart | Interactive Chart | P | LineChart ColumnChart BarChart | 136 | Several chosen values that filter a list. Today one press is reported | CX-30
interactive-donut-chart | Interactive Donut Chart | D | DonutChart | 136/interactive-chart | One kind of the interactive chart. The donut cannot be pressed today | interactive-chart
interactive-line-chart | Interactive Line Chart | D | LineChart | 136/interactive-chart | One kind of the interactive chart | interactive-chart
invisible-message | Invisible Message | C | announce | a:InvisibleMessage | The function announce of the React package |
invisible-text | Invisible Text | C | .lz-sr | a:InvisibleMessage | The class lz-sr of the core |
label | Label | V | Field | a:Label | |
label-web-component | Label (Web Component) | D | Field | a:Label | Same element | label
lightbox | Lightbox | V | ImageViewer | a:LightBox | |
line-chart | Line Chart | W | LineChart | - | Its own page could not be opened. The general page of charts was read | CX-15
line-micro-chart | Line Micro Chart | V | Sparkline | 136/micro-chart | |
link | Link | V | Link | a:Link | |
list-overview | List | P | ItemList Arrange | a:List | Groups with a heading. Found in this check | CX-23
list-web-component | List (Web Component) | D | ItemList | a:List | Same element | list-overview
maps | Map | B | MapView | 38 | Regions and places exist. Routes and joined points serve single modules | X-04
generic-mask-input | Mask Input | V | MaskedInput | a:MaskInput | |
menu | Menu | V | MenuButton RowMenu | a:Menu | |
menu-button | Menu Button | V | MenuButton SplitButton | a:SplitButton | |
message-box | Message Box | V | ConfirmDialog | a:Dialog | |
message-popover | Message Popover | P | ErrorSummary | 136 | All kinds of messages behind one button with their number, filter, groups, way to the field | CX-09
message-strip | Message Strip | V | Callout | a:MessageStrip | |
message-toast | Message Toast | V | Toasts | a:Toast | |
message-view | Message View | D | ErrorSummary | 136 | The same list, placed in a dialog | message-popover
micro-chart | Micro Chart | D | Sparkline | 136 | The heading over the single small charts, which are counted one by one | area-micro-chart
micro-process-flow | Micro Process Flow | P | StatusTracker | 136 | A form small enough for a table cell. Found in this check | CX-19
multi-combo-box-web-component | Multi Combobox | D | MultiSelect | a:MultiComboBox | Same element | multi-combobox
multi-input-web-component | Multi Input | D | TagInput | a:MultiInput | Same element | multiinput
multi-combobox | Multi-Combo Box | P | MultiSelect | a:MultiComboBox | Groups in the list. Found in this check | CX-23
multiinput | Multi-Input Field | V | TagInput MultiSelect | a:MultiInput | |
network-graph | Network Graph | B | FlowDiagram | 108 | A large net with search, zoom and groups | X-01
notification-center | Notifications | P | NotificationCenter | 136 | Groups, importance, actions. Read and unread exist | CX-11
numeric-input | Numeric Input | V | NumberInput | a:NumericInput | |
object-display-elements | Object Display Components | P | Badge Person | a:ObjectMarker | Ready marks: draft, locked and by whom, unsaved and by whom | CX-10
object-list-item | Object List Item | D | ItemList | a:ObjectListItem | A kind of list item. Its marks are in the task of record marks | list-overview
p13n-dialog-popup | P13n Dialog | C | ColumnChooser GroupingBar ColumnFilter | a:ViewSettingsDialog | Spread over the tools of the list |
panel | Panel | V | FormSection Accordion | a:Panel | |
panel-web-component | Panel (Web Component) | D | Accordion | a:Panel | Same element | panel
pdf-viewer | PDF Viewer | V | DocumentViewer | a:PDFViewer | |
placeholder-loading | Placeholder Loading | C | Skeleton | - | The skeleton, placed by the page |
planning-calendar | Planning Calendar | P | Scheduler | 84 | Month view, hours of each row, copying an event, a legend | CX-42
popover | Popover | V | PopoverButton | a:Popover | |
process-flow | Process Flow | W | FlowDiagram | - | Its page could not be opened |
progress-indicator | Progress Indicator | V | ProgressBar | a:ProgressIndicator | |
progress-indicator-web-component | Progress Indicator (Web Component) | D | ProgressBar | a:ProgressIndicator | Same element | progress-indicator
quick-prompts | Quick Prompts | M | | 136 | Ready prompts in a menu | CX-62
quickview | Quick View | P | HoverCard | 136 | Opening by press and touch, links and actions inside, related records | CX-21
radial-micro-chart | Radial Micro Chart | V | GaugeChart | 136/micro-chart | |
radio-button | Radio Button | V | RadioGroup | a:RadioButton | |
radio-button-web-component | Radio Button (Web Component) | D | RadioGroup | a:RadioButton | Same element | radio-button
range-slider | Range Slider | V | RangeSlider | a:RangeSlider | |
rating-indicator | Rating Indicator | V | Rating | a:RatingIndicator | |
rating-indicator-web-component | Rating Indicator (Web Component) | D | Rating | a:RatingIndicator | Same element | rating-indicator
regenerate | Regenerate | M | | 136 | Make again, move between versions, stop | CX-64
responsive-table | Responsive Table | V | SimpleTable DataGrid | a:Table | |
rich-text-editor | Rich Text Editor | P | RichTextEditor | 136 | Images, alignment, a toolbar that the page chooses | CX-13 CX-14
scroll-container | Scroll Container | O | | a:ScrollContainer | One line of CSS | X-06
search | Search | V | QuickSearch FilterBar QueryBar | a:Search | |
segmented-button | Segmented Button | V | SegmentedControl | a:SegmentedButton | |
select | Select | V | Select | a:Select | |
select-web-component | Select (Web Component) | D | Select | a:Select | Same element | select
select-dialog | Select Dialog | V | RecordPicker | a:SelectDialog | |
settings | Settings | C | SettingsPattern AccountPattern | a:UserSettingsDialog | A page pattern |
shell-bar | Shell Bar | V | HeaderBar AppShell | 136 | Moving between several products is left out on purpose |
shell-search | Shell Search | D | QuickSearch | a:ShellBarSearch | The search in its place in the header | search
side-navigation | Side Navigation | V | Sidebar IconRail | a:SideNavigation | |
side-panel | Side Panel | V | SidePanel | a:DynamicSideContent | |
single-planning-calendar | Single Planning Calendar | P | EventCalendar Scheduler | 136 | One person's week where events are pulled, stretched and made | CX-43
slider | Slider | V | Slider | a:Slider | |
smart-chart | Smart Chart | P | ColumnChart LineChart | 71 | A chart from a description of the data, whose kind and dimensions the person can change | CX-54
smart-field | Smart Field | P | PropertyForm | 120 | Exists for forms of the admin framework, not as a React component | CX-51
smart-form | Smart Form | P | PropertyForm | 136 | As the smart field | CX-51
smart-link | Smart Link | D | HoverCard | 71 | A quick view with links to related pages. The vendor stopped its guideline at version 1.54 | quickview
smart-list | Smart List | P | ItemList TreeView | - | A list from a description of the data | CX-53
smart-table | Smart Table | P | DataGrid | 71 | Exists for lists of the admin framework, not as a React component | CX-52
stacked-bar-micro-chart | Stacked Bar Micro Chart | V | ShareBar | 136/micro-chart | |
standard-list-item | Standard List Item | D | ItemList | a:ListItemStandard | A kind of list item | list-overview
status-indicator | Status Indicator | O | | x:status-indicator | A drawing that fills up, such as a tank. The gauge and the meter say the same | X-05
step-input | Step Input | V | NumberInput | a:StepInput | |
step-input-web-component | Step Input (Web Component) | D | NumberInput | a:StepInput | Same element | step-input
switch | Switch | V | Switch | a:Switch | |
t-account | T Account | B | | 136 | Debit and credit side by side. Belongs to an accounting module | X-03
tab-bar-web-component | Tab Bar | D | Tabs | a:TabContainer | Same element | icontabbar
table-web-component | Table | D | SimpleTable | a:Table | Same element | responsive-table
table-personalization-dialog | Table Personalization Dialog | D | ColumnChooser | a:ViewSettingsDialog | The part of the P13n dialog for columns | p13n-dialog-popup
table-select-dialog | Table Select Dialog | D | RecordPicker | a:TableSelectDialog | The select dialog with columns | select-dialog
table-bar | Table Toolbar | V | Toolbar FilterBar | a:OverflowToolbar | |
tag-web-component | Tag | V | Badge Tags | a:Tag | |
text | Text | V | Typography ShortText | a:Text | |
text-web-component | Text (Web Component) | D | Typography | a:Text | Same element | text
text-area | Text Area | V | TextArea | a:TextArea | |
text-area-web-component | Text Area (Web Component) | D | TextArea | a:TextArea | Same element | text-area
tile | Tile | V | KpiTile Card | a:GenericTile | |
time-picker | Time Picker | P | TimePicker | 136 | Seconds, and a button for the present time | CX-24
timeline | Timeline | P | ActivityFeed | 120 | Search, filter, horizontal layout, groups other than days. Loading more and days exist | CX-20
title | Title | V | Typography | a:Title | |
title-web-component | Title (Web Component) | D | Typography | a:Title | Same element | title
toast-web-component | Toast | D | Toasts | a:Toast | Same element | message-toast
toggle-button | Toggle Button | V | ToggleButton | a:ToggleButton | |
token | Token | V | Tags | a:Token | |
toolbar-web-component | Toolbar | V | Toolbar | a:Toolbar | |
toolbar-overview | Toolbar Overview | D | Toolbar | a:Toolbar | A page about toolbars | toolbar-web-component
tree | Tree | P | TreeView | 108 | Moving to another parent, choosing several, open and close all. Loading a branch when it opens exists | CX-07
tree-web-component | Tree (Web Component) | D | TreeView | a:Tree | Same element | tree
tree-table | Tree Table | P | TreeGrid | a:TreeTable | Loading a branch when it opens, moving rows, choosing with children | CX-08
tree-toolbar | Tree Toolbar | C | Toolbar TreeGrid | a:Toolbar | A toolbar above a tree. Open and close all comes with the tree | CX-07
treemap-chart | Treemap Chart | P | TreeMap | 136 | Going into a rectangle. Found in this check | CX-18
upload-set-with-table-plugin | Upload Set with Table Plugin | P | AttachmentManager FileManager | 136 | A whole folder at once, renaming in the attachments | X-08
user-menu | User Menu | V | UserMenu | a:UserMenu | |
value-help-dialog | Value Help Dialog | P | RecordPicker FilterBuilder | 136 | Pasting many codes, conditions with include and exclude, filters by field | CX-02 CX-06
view-settings-dialog | View Settings Dialog | C | ColumnChooser ColumnFilter GroupingBar | a:ViewSettingsDialog | Spread over the tools of the list |
variant-management | Views (Variant Management) | P | SavedViews | x:?p=16175 | Favorites, who made it, open at once or wait. Shared views, the first view and rights exist | CX-05
visual-filter-bar | Visual Filter Bar | M | | x:v1-48/visual-filter-bar | Filters as small charts above a list | CX-31
wizard | Wizard Floorplan | V | Wizard | a:Wizard | |`;

export const elements = lines.trim().split('\n').map(line => {
  const [slug, name, kind, has, read, note, refs = ''] = line.split('|').map(part => part.trim());
  const more = refs.split(' ').filter(Boolean);
  return { slug, name, kind, has: has.split(' ').filter(Boolean), read, note, ...(kind === 'D' ? { of: more[0], tasks: [] } : { tasks: more }) };
});
