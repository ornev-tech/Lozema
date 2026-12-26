# What the reference components can do and ours cannot

<!-- Made by study/v2/make.mjs. Change the files that it reads, then run: pnpm design-system:docs -->

Read property by property and event by event from the public types of all five systems. Things that Lozema does under another name are not listed. The options of the DevExtreme grid are compared in grid.md.

| Verdict | Number |
| --- | --- |
| Added since the comparison | 40 |
| Will be added | 0 |
| Useful, not needed yet | 3 |
| Left out on purpose | 13 |

## Added since the comparison

| Entry | Capability | Why | Seen in |
| --- | --- | --- | --- |
| LZ-ACT-01 | **Button that is a link**<br>زر يعمل كرابط | Pages write the class of a button on an `a` by hand<br>تكتب الصفحات شكل الزر على الرابط يدويًا | Ant Design: `Button.href`<br>IBM Carbon: `Button.href,rel` |
| LZ-ACT-01 | **Icon at the end**<br>أيقونة في النهاية | An arrow after "Next" is the only case so far<br>السهم بعد «التالي» هو الحالة الوحيدة حتى الآن | Ant Design: `Button.iconPlacement`<br>SAP Fiori: `Button.endIcon`<br>Microsoft Fluent UI: `Button.iconPosition` |
| LZ-ACT-01 | **Full width**<br>زر بعرض كامل | Sign-in and phone pages need it and set the width by hand<br>تحتاجه صفحات الدخول والهاتف وتضبط العرض يدويًا | Ant Design: `Button.block` |
| LZ-ACT-01 | **Disabled, but still reached by the keyboard**<br>زر معطل يصل إليه مستخدم لوحة المفاتيح | A person with a keyboard or screen reader never learns that the action exists or why it is off<br>لا يعرف مستخدم لوحة المفاتيح أو قارئ الشاشة أن الإجراء موجود ولا سبب تعطيله | Microsoft Fluent UI: `Button.disabledFocusable` |
| LZ-INP-01 | **Button that empties the field**<br>زر يفرغ الحقل | Search and list filters have it, the text field does not<br>موجود في البحث والتصفية وغير موجود في حقل النص | SAP Fiori: `Input.showClearIcon` |
| LZ-INP-01 | **Suggestions while typing**<br>اقتراحات أثناء الكتابة | Combobox covers a known list. Free text with suggestions exists for tags only<br>تغطي القائمة القابلة للبحث القيم المعروفة. والنص الحر مع الاقتراحات موجود للوسوم فقط | SAP Fiori: `Input.showSuggestions` |
| LZ-INP-01 | **Counter of letters**<br>عداد الحروف | The text area has it; names and titles for search engines have limits too<br>موجود في مربع النص الطويل، وللأسماء وعناوين محركات البحث حدود أيضًا | IBM Carbon: `TextInput.enableCounter,maxCount` |
| LZ-INP-12 | **Download and preview of a file**<br>تنزيل الملف ومعاينته | Files that are saved already have no line of their own; the attachment manager needs it<br>لا يوجد سطر للملفات المحفوظة، ويحتاجه مدير المرفقات | Ant Design: `Upload.onPreview,onDownload` |
| LZ-INP-12 | **A limit for the number of files**<br>حد لعدد الملفات | The image manager has one, the file upload does not<br>موجود في مدير الصور وغير موجود في رفع الملفات | Ant Design: `Upload.maxCount` |
| LZ-INP-14 | **Naming people and fields in the text**<br>ذكر الأشخاص والحقول داخل النص | The comment thread names people; templates of messages will want fields<br>يُذكر الأشخاص في التعليقات، وستحتاج قوالب الرسائل إلى الحقول | DevExtreme: `HtmlEditor.mentions,variables` |
| LZ-INP-16 | **Marks on the line**<br>علامات على شريط التمرير | Useful for few fixed steps<br>مفيد مع خطوات قليلة ثابتة | Ant Design: `Slider.marks`<br>SAP Fiori: `Slider.showTickmarks` |
| LZ-SEL-07 | **Choose all in the list**<br>اختيار الكل في القائمة | Checkbox group has it; long lists rarely want all<br>موجود في مجموعة مربعات الاختيار، ونادرًا ما يُطلب في القوائم الطويلة | SAP Fiori: `MultiComboBox.showSelectAll`<br>DevExtreme: `TagBox.selectAllText` |
| LZ-DAT-01 | **Number of the week**<br>رقم الأسبوع | Plans by week use it; no page does yet<br>يُستخدم في التخطيط الأسبوعي، ولا تحتاجه صفحة حتى الآن | SAP Fiori: `DatePicker.hideWeekNumbers,calendarWeekNumbering`<br>DevExtreme: `Calendar.showWeekNumbers` |
| LZ-DAT-01 | **Button that empties the date**<br>زر يفرغ التاريخ | The text can be deleted today<br>يمكن حذف النص الآن | SAP Fiori: `DatePicker.showClearIcon` |
| LZ-DAT-01 | **Days that cannot be chosen**<br>أيام لا يمكن اختيارها | Only a first and a last day exist; holidays and days without delivery fall between them<br>يوجد حد أول وأخير فقط، والعطلات وأيام عدم التوصيل تقع بينهما | IBM Carbon: `DatePicker.disable`<br>DevExtreme: `Calendar.disabledDates` |
| LZ-DAT-02 | **Two months beside each other**<br>شهران متجاوران | Shorter way for ranges over the end of a month, on wide screens<br>أسهل للفترات التي تعبر نهاية الشهر على الشاشات العريضة | SAP Fiori: `DateRangePicker.showTwoMonths`<br>DevExtreme: `DateRangeBox.multiView` |
| LZ-DAT-08 | **Line for the present time**<br>خط الوقت الحالي | In the week and the day a person looks for "now" first<br>أول ما يبحث عنه المستخدم في عرض الأسبوع واليوم هو الوقت الحالي | DevExtreme: `Scheduler.showCurrentTimeIndicator` |
| LZ-DAT-08 | **Moving and stretching events**<br>نقل المواعيد وتغيير مدتها بالسحب | The scheduler, LZ-ADD-11, by mouse, keyboard and menu. The event calendar stays a reading view<br>جدول المواعيد LZ-ADD-11، بالفأرة ولوحة المفاتيح والقائمة، ويبقى تقويم المواعيد للعرض | DevExtreme: `Scheduler.appointmentDragging,editing` |
| LZ-DAT-08 | **Working hours and repeated events**<br>ساعات العمل والمواعيد المتكررة | Working hours in the scheduler, LZ-ADD-11, and repetitions with the recurrence editor, LZ-ADD-07<br>ساعات العمل في جدول المواعيد LZ-ADD-11، والتكرار بمحرر التكرار LZ-ADD-07 | DevExtreme: `Scheduler.startDayHour,endDayHour,recurrenceEditMode` |
| LZ-DAT-08 | **A column for each person or room**<br>عمود لكل شخص أو قاعة | The scheduler, LZ-ADD-11, has a row for each person or room<br>لكل شخص أو قاعة صف في جدول المواعيد LZ-ADD-11 | DevExtreme: `Scheduler.groups,resources` |
| LZ-FRM-01 | **A warning that does not stop saving**<br>تحذير لا يمنع الحفظ | A price below cost is allowed and worth a word; today only errors exist<br>السعر تحت التكلفة مسموح ويستحق تنبيهًا، والموجود الآن أخطاء فقط | Ant Design: `Form.warnings,validateStatus`<br>IBM Carbon: `TextInput.warnText,warn` |
| LZ-FRM-10 | **Steps below each other**<br>خطوات تحت بعضها | For more than five steps on a wide screen<br>لأكثر من خمس خطوات على الشاشات العريضة | IBM Carbon: `ProgressIndicator.vertical`<br>DevExtreme: `Stepper.orientation` |
| LZ-GRD-04 | **Search within a chosen area**<br>البحث داخل نطاق محدد | The search of a list has it from the framework: `GetQuickSearchFields` names the fields and the bridge gives their menu its look. The query bar also takes `name:value`<br>موجود في بحث القوائم من إطار العمل: تحدد `GetQuickSearchFields` الحقول، ويعطي الجسر قائمتها شكلها. ويقبل شريط الاستعلام أيضًا `name:value` | SAP Fiori: `Search.scopeValue` |
| LZ-GRD-19 | **Records behind a number**<br>السجلات وراء الرقم | A sum that looks wrong can only be checked by seeing its records<br>لا يمكن مراجعة مجموع يبدو خاطئًا إلا برؤية سجلاته | DevExtreme: `PivotGrid.onCellClick` |
| LZ-LST-01 | **Card while it loads**<br>بطاقة أثناء التحميل | Parts of the dashboard load one by one and each writes this by itself<br>تُحمّل أجزاء لوحة المعلومات واحدًا بعد آخر ويكتب كل منها ذلك بنفسه | Ant Design: `Card.loading`<br>SAP Fiori: `Card.loading` |
| LZ-LST-01 | **Picture at the top**<br>صورة أعلى البطاقة | Cards of products in the list and card switch need it<br>تحتاجه بطاقات المنتجات عند التبديل بين القائمة والبطاقات | Ant Design: `Card.cover` |
| LZ-LST-02 | **Load more, loading and empty**<br>تحميل المزيد والتحميل والخلو | The activity feed has all three, the item list none<br>موجودة كلها في سجل النشاط وغير موجودة في قائمة العناصر | Ant Design: `List.loadMore`<br>SAP Fiori: `List.growing,loading,noDataText`<br>DevExtreme: `List.pageLoadMode,indicateLoading,noDataText` |
| LZ-LST-02 | **Choosing items**<br>اختيار العناصر | Belongs to the data grid and the choice cards today<br>يؤديه جدول البيانات وبطاقات الاختيار الآن | SAP Fiori: `List.selectionMode`<br>DevExtreme: `List.selectionMode` |
| LZ-LST-07 | **Files in a comment**<br>ملفات داخل التعليق | The attachment manager comes first<br>يأتي مدير المرفقات أولًا | DevExtreme: `Chat.fileUploaderOptions` |
| LZ-LST-07 | **Deleting a comment**<br>حذف التعليق | A record of work should keep what was said: the text goes, the place, the author and the time stay, and the server decides what it keeps<br>يجب أن يحتفظ سجل العمل بما قيل: يختفي النص ويبقى المكان والاسم والوقت، ويقرر الخادم ما يحتفظ به | DevExtreme: `Chat.onMessageDeleted` |
| LZ-LST-11 | **Told when a part opens**<br>حدث عند فتح جزء | A page cannot load the content of a part when it is opened<br>لا تستطيع الصفحة تحميل المحتوى عند الفتح | Ant Design: `Collapse.onChange`<br>SAP Fiori: `Panel.on:toggle`<br>Microsoft Fluent UI: `Accordion.onToggle` |
| LZ-FBK-07 | **Waits a moment before it appears**<br>ينتظر لحظة قبل الظهور | Fast answers make it flash<br>يومض مع الردود السريعة | Ant Design: `Spin.delay`<br>SAP Fiori: `BusyIndicator.delay`<br>Microsoft Fluent UI: `Spinner.delay`<br>DevExtreme: `LoadPanel.delay` |
| LZ-OVL-01 | **Moved and stretched by the person**<br>نافذة يحركها المستخدم ويغير حجمها | A dialog of its own does it, LZ-ADD-31, with keys for both. Dialog keeps its three sizes<br>تؤديه نافذة مستقلة LZ-ADD-31 ومعها أسهم لوحة المفاتيح، وتبقى Dialog بأحجامها الثلاثة | SAP Fiori: `Dialog.draggable,resizable`<br>DevExtreme: `Popup.dragEnabled,resizeEnabled` |
| LZ-OVL-01 | **The first field that gets the focus**<br>الحقل الذي يبدأ عنده التركيز | Not always the first field is the one to fill in<br>ليس الحقل الأول دائمًا هو المطلوب ملؤه | SAP Fiori: `Dialog.initialFocus`<br>IBM Carbon: `Modal.selectorPrimaryFocus` |
| LZ-OVL-03 | **Width changed by the person**<br>عرض يغيره المستخدم | The splitter, LZ-ADD-02, brings the handle and its keys. A pinned panel then stands in it; a panel over the page keeps its width, since nothing behind it can be used<br>يوفر المقسّم LZ-ADD-02 المقبض ومفاتيحه، فتوضع اللوحة المثبتة داخله. أما اللوحة فوق الصفحة فيبقى عرضها ثابتًا لأن ما خلفها لا يُستخدم | Ant Design: `Drawer.resizable`<br>IBM Carbon: `SidePanel.resizable` |
| LZ-OVL-05 | **Menu by right click**<br>قائمة بالنقر الأيمن | The grid has it as a shortcut to the menu of the row, with the menu key and a long press as well: `RowMenu` and `hearRowMenu`<br>موجودة في الجدول كاختصار لقائمة الصف، ومعها مفتاح القائمة والضغط المطوّل: `RowMenu` و`hearRowMenu` | Microsoft Fluent UI: `Menu.openOnContext`<br>DevExtreme: `ContextMenu.showEvent` |
| LZ-CHT-01 | **Tile while it loads**<br>بطاقة رقم أثناء التحميل | As with cards<br>كما في البطاقات | Ant Design: `Statistic.loading` |
| LZ-CHT-02 | **Line for a target**<br>خط الهدف | Sales against a goal is the first question to such a chart<br>مقارنة المبيعات بالهدف هي أول سؤال على هذا الرسم | DevExtreme: `Chart.valueAxis` |
| LZ-CHT-02 | **Notes on a point**<br>ملاحظات على نقطة | To explain a jump, such as a campaign<br>لتفسير قفزة مثل حملة إعلانية | DevExtreme: `Chart.annotations` |
| LZ-CHT-03 | **A second axis**<br>محور ثانٍ | The combination chart has one, LZ-ADD-32: with a name and unit, and its zero at the height of the first. Its page says when two charts are better<br>يوجد في الرسم المركب LZ-ADD-32، باسمه ووحدته وصفره عند ارتفاع صفر الأول. وتقول صفحته متى يكون رسمان أفضل | DevExtreme: `Chart.synchronizeMultiAxes` |

## Will be added

| Entry | Capability | Why | Seen in |
| --- | --- | --- | --- |

## Useful, not needed yet

| Entry | Capability | Why | Seen in |
| --- | --- | --- | --- |
| LZ-INP-12 | **Large files in parts**<br>رفع الملفات الكبيرة على أجزاء | `upload` gets the whole file and its progress, so a page can cut it today. It only helps with a server that keeps and joins the parts, and Lozema's has no such address: a decision about storage, not about this component<br>تستلم الدالة `upload` الملف كاملًا مع التقدم، فتستطيع الصفحة تقسيمه الآن. ولا يفيد ذلك إلا مع خادم يحفظ الأجزاء ويجمعها، وليس في خادم لوزيما عنوان لهذا بعد. فهو قرار تخزين لا قرار مكوّن | DevExtreme: `FileUploader.chunkSize,uploadChunk` |
| LZ-LST-10 | **Moving by dragging**<br>نقل العناصر بالسحب | No tree of Lozema has levels that people arrange: the categories are flat. Dragging in a tree also needs a second way for the keyboard and for touch, with rules about which level may take what. The board and the free arrangement (LZ-ADD-18) have both ways for flat lists<br>لا توجد في لوزيما شجرة يرتب الناس مستوياتها، فالتصنيفات مستوى واحد. ويحتاج السحب داخل شجرة أيضًا بديلًا للوحة المفاتيح واللمس وقواعد لما يقبله كل مستوى. وللقوائم المسطحة توجد الطريقتان في اللوحة والترتيب الحر LZ-ADD-18 | Ant Design: `Tree.draggable`<br>SAP Fiori: `Tree.on:move` |
| LZ-CHT-03 | **Zoom and moving along the axis**<br>التكبير والتحرك على المحور | A chart shows at most some dozens of points, chosen by the period above it, so there is nothing to zoom into. Wheel and pinch would take the scrolling of the page, and what is seen would no longer match the sentence and the table that are read out<br>يعرض الرسم عشرات النقاط على الأكثر تحددها الفترة أعلاه، فلا يوجد ما يُكبَّر. وستتعارض العجلة والقرص مع تمرير الصفحة، ولن يطابق المعروض الجملة والجدول المقروءين | DevExtreme: `Chart.zoomAndPan` |

## Left out on purpose

| Entry | Capability | Why | Seen in |
| --- | --- | --- | --- |
| LZ-NAV-07 | **Menu in a step of the path**<br>قائمة داخل خطوة من المسار | The side menu shows the neighbours already<br>القائمة الجانبية تعرض الصفحات المجاورة | Ant Design: `Breadcrumb.menu` |
| LZ-NAV-08 | **Tabs that are added and closed**<br>تبويبات تُضاف وتُغلق | Records open as pages with an address of their own, not as tabs in the page<br>تُفتح السجلات كصفحات لها عنوان، لا كتبويبات داخل الصفحة | Ant Design: `Tabs.onEdit`<br>IBM Carbon: `Tabs.dismissable` |
| LZ-NAV-08 | **Order of tabs by dragging**<br>ترتيب التبويبات بالسحب | The order is part of the design of a record<br>الترتيب جزء من تصميم السجل | SAP Fiori: `TabContainer.on:move` |
| LZ-ACT-07 | **Several choices at once**<br>اختيار أكثر من جزء | Toggle buttons in a group do this and say it better to a screen reader<br>تؤديه أزرار التبديل داخل مجموعة، ويقرؤها قارئ الشاشة أوضح | SAP Fiori: `SegmentedButton.selectionMode`<br>IBM Carbon: `ContentSwitcher.selectionMode`<br>DevExtreme: `ButtonGroup.selectionMode` |
| LZ-INP-12 | **Whole folders**<br>رفع مجلد كامل | No page takes a folder<br>لا توجد صفحة تستقبل مجلدًا | Ant Design: `Upload.directory` |
| LZ-INP-15 | **Transparency and other notations**<br>الشفافية وصيغ أخرى للون | Colors of products and labels are solid; the theme editor has a field of its own<br>ألوان المنتجات والوسوم غير شفافة، ولمحرر المظهر حقل خاص | Ant Design: `ColorPicker.format,disabledAlpha`<br>DevExtreme: `ColorBox.editAlphaChannel` |
| LZ-SEL-12 | **One direction only**<br>اتجاه واحد فقط | Multi-select does this in less room<br>يؤديه الاختيار المتعدد في مساحة أقل | Ant Design: `Transfer.oneWay` |
| LZ-DAT-01 | **A second calendar beside the first**<br>تقويم ثانٍ بجانب الأول | Done in another way: the Hijri day stands in each day when the person wants it<br>منفذ بطريقة أخرى: يظهر اليوم الهجري داخل كل يوم عند الرغبة | SAP Fiori: `DatePicker.secondaryCalendarType` |
| LZ-FRM-01 | **More about the field on request**<br>شرح إضافي للحقل عند الطلب | The hint stands under the field where everybody can read it<br>الشرح مكتوب تحت الحقل ليقرأه الجميع | Ant Design: `Form.tooltip` |
| LZ-LST-01 | **Card that opens for more**<br>بطاقة تتوسع لعرض المزيد | Accordion and form section do this, with a heading<br>يؤديه الأكورديون وقسم النموذج مع عنوان | IBM Carbon: `Tile.expanded` |
| LZ-LST-02 | **Pull to load again and swipe to delete**<br>السحب للتحديث والتمرير للحذف | Gestures that nobody sees and a keyboard cannot do<br>إيماءات غير ظاهرة ولا تؤديها لوحة المفاتيح | DevExtreme: `List.pullRefreshEnabled,itemDeleteMode` |
| LZ-LST-10 | **Boxes to choose several**<br>مربعات لاختيار عدة عناصر | Tree multi-select does this as a field<br>يؤديه حقل الاختيار المتعدد من شجرة | Ant Design: `Tree.checkable`<br>IBM Carbon: `TreeView.multiselect`<br>DevExtreme: `TreeView.showCheckBoxesMode` |
| LZ-FBK-07 | **Cover over a part while it loads**<br>غطاء فوق جزء أثناء التحميل | Skeletons show the shape that comes and leave the rest usable<br>تعرض الهياكل المؤقتة شكل المحتوى وتترك الباقي قابلًا للاستخدام | IBM Carbon: `Loading.withOverlay`<br>DevExtreme: `LoadPanel.container` |

## The 22 that were put off, weighed again

On 2026-12-24, each by eight questions. `new` under the interface means that no component has a place for it yet.

| Entry | Capability | Use | Relevance for administration | Reuse | Effort | Risk for accessibility | Weight | Fits the interface | Upkeep | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| LZ-ACT-01 | Icon at the end | high | medium | high | low | none | none | yes | low | Added since the comparison |
| LZ-INP-01 | Suggestions while typing | high | high | high | low | low | low | yes | low | Added since the comparison |
| LZ-INP-12 | Large files in parts | low | medium | medium | high | none | none | yes | high | Useful, not needed yet |
| LZ-INP-14 | Naming people and fields in the text | high | high | medium | low | none | low | yes | low | Added since the comparison |
| LZ-INP-16 | Marks on the line | medium | medium | medium | low | none | none | yes | low | Added since the comparison |
| LZ-SEL-07 | Choose all in the list | high | high | high | low | low | low | yes | low | Added since the comparison |
| LZ-DAT-01 | Number of the week | medium | high | high | low | none | none | yes | low | Added since the comparison |
| LZ-DAT-01 | Button that empties the date | high | high | high | low | none | none | yes | low | Added since the comparison |
| LZ-DAT-02 | Two months beside each other | high | high | medium | medium | low | low | yes | low | Added since the comparison |
| LZ-DAT-08 | Moving and stretching events | high | high | medium | high | high | medium | new | high | Added since the comparison |
| LZ-DAT-08 | Working hours and repeated events | high | high | medium | high | low | medium | new | high | Added since the comparison |
| LZ-DAT-08 | A column for each person or room | medium | high | medium | high | medium | medium | new | high | Added since the comparison |
| LZ-FRM-10 | Steps below each other | medium | high | high | low | none | none | yes | low | Added since the comparison |
| LZ-GRD-04 | Search within a chosen area | medium | high | high | low | low | none | yes | low | Added since the comparison |
| LZ-LST-02 | Choosing items | medium | medium | high | low | low | none | yes | low | Added since the comparison |
| LZ-LST-07 | Files in a comment | high | high | medium | medium | low | low | yes | medium | Added since the comparison |
| LZ-LST-07 | Deleting a comment | high | high | medium | low | low | none | yes | low | Added since the comparison |
| LZ-LST-10 | Moving by dragging | low | medium | low | high | high | low | new | high | Useful, not needed yet |
| LZ-OVL-03 | Width changed by the person | medium | high | high | medium | medium | low | yes | medium | Added since the comparison |
| LZ-OVL-05 | Menu by right click | medium | high | medium | medium | medium | low | yes | medium | Added since the comparison |
| LZ-CHT-02 | Notes on a point | high | medium | high | low | low | low | yes | low | Added since the comparison |
| LZ-CHT-03 | Zoom and moving along the axis | low | medium | low | high | high | medium | new | high | Useful, not needed yet |
