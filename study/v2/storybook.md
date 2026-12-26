# Lozema beside Storybook

<!-- Made by study/v2/make.mjs. Change the files that it reads, then run: pnpm design-system:docs -->

Version 11.1.0. The public documentation, and a workshop with one component built and measured here. It is a tool for any library and Lozema's site shows one library, so only the work with components is compared.

Each line is something that can be looked at. The points were chosen for this study, so their number says what was looked at. It is no measure of the whole.

| Area | Points | Both have it | Met in another way | Only Lozema | Lozema does less | Not in Lozema |
| --- | --- | --- | --- | --- | --- | --- |
| Interactive controls<br>عناصر التحكم | 7 | 3 | 0 | 2 | 0 | 2 |
| Stories<br>القصص | 5 | 3 | 0 | 0 | 0 | 2 |
| Component variants<br>أشكال المكوّن | 3 | 2 | 0 | 1 | 0 | 0 |
| Documentation structure<br>بنية التوثيق | 6 | 3 | 0 | 2 | 1 | 0 |
| Property tables<br>جداول الخصائص | 4 | 2 | 0 | 2 | 0 | 0 |
| Event logs<br>سجل الأحداث | 2 | 1 | 0 | 1 | 0 | 0 |
| Viewport controls<br>عرض الشاشة | 3 | 1 | 0 | 0 | 1 | 1 |
| Theme switching<br>تبديل المظهر | 3 | 1 | 0 | 2 | 0 | 0 |
| Accessibility tools<br>أدوات سهولة الوصول | 5 | 1 | 0 | 2 | 1 | 1 |
| Testing integration<br>ربط الاختبارات | 4 | 2 | 0 | 0 | 0 | 2 |
| Source examples<br>أمثلة الشيفرة | 3 | 2 | 0 | 1 | 0 | 0 |
| Shareable configurations<br>إعدادات تُشارك | 3 | 2 | 0 | 1 | 0 | 0 |
| Developer experience<br>تجربة المطور | 5 | 1 | 0 | 0 | 1 | 3 |
| **Together** | 53 | 24 | 0 | 14 | 4 | 11 |

## The page of one component, measured

The workshop with a single button loads 722 KB of JavaScript after compression, the page of Button in the library of Lozema 925 KB before the work of DS-25. axe-core finds no fault in either. The interface of the workshop is in English and runs from left to right, ours is in both languages.

## Interactive controls

| Point | State | Seen there | Ours | To know |
| --- | --- | --- | --- | --- |
| Made from the types of the component<br>تُصنع من أنواع المكوّن | Both have it | Controls | [Control.tsx](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/Control.tsx) | – |
| Yes and no, choice, number, text, color, date, lists<br>نعم ولا واختيار ورقم ونص ولون وتاريخ وقوائم | Both have it | Controls | [Control.tsx](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/Control.tsx) | – |
| Data of an example edited as JSON<br>بيانات المثال تُعدّل كنص JSON | Both have it | Controls | [Control.tsx](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/Control.tsx) | – |
| Undo and redo<br>التراجع والإعادة | Only Lozema | – | [history.ts](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/history.ts) | – |
| Digits, direction and kind of content<br>الأرقام والاتجاه ونوع المحتوى | Only Lozema | – | [trial.ts](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/trial.ts) | – |
| A file chosen as a value<br>ملف كقيمة | Not in Lozema | Controls | – | No property of a component takes a file. FileUpload is tried in its own example |
| Changes written back into the source<br>حفظ التغييرات في الشيفرة | Not in Lozema | Controls | – | The site is static and has no access to the source, by design. The code of a trial can be copied |

## Stories

| Point | State | Seen there | Ours | To know |
| --- | --- | --- | --- | --- |
| Named examples of one component<br>أمثلة لكل مكوّن لها أسماء | Both have it | Browse stories | [scenes.tsx](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/scenes.tsx) | – |
| An address for each<br>عنوان لكل مثال | Both have it | Browse stories | [Stage.tsx](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/Stage.tsx) | – |
| What a person does first, before the state is seen<br>خطوات تسبق ظهور الحالة | Both have it | Interaction tests | [act.ts](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/act.ts) | – |
| Steps of a play shown one by one<br>عرض خطوات التشغيل واحدة واحدة | Not in Lozema | Interaction tests | – | The steps run at once. They are proven in tests/browser and debugged with Playwright |
| Stories of other projects in one place<br>قصص مشاريع أخرى في مكان واحد | Not in Lozema | Composition | – | Lozema is one library |

## Component variants

| Point | State | Seen there | Ours | To know |
| --- | --- | --- | --- | --- |
| All values of a property beside each other<br>كل قيم الخاصية متجاورة | Both have it | Stories | [Looks.tsx](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/Looks.tsx) | – |
| Coverage of variants measured at each build<br>قياس تغطية الأشكال عند كل بناء | Only Lozema | – | [completeness](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/completeness) | – |
| Hover, focus and pressed without a pointer<br>المرور والتركيز والضغط دون مؤشر | Both have it | By an addon of the community | [forced.ts](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/forced.ts) | – |

## Documentation structure

| Point | State | Seen there | Ours | To know |
| --- | --- | --- | --- | --- |
| A page for each component by itself<br>صفحة تلقائية لكل مكوّن | Both have it | Autodocs | [PartPage.tsx](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/PartPage.tsx) | – |
| When to use it and when not, keys, screen reader, Arabic<br>متى يُستخدم ومتى لا، والمفاتيح وقارئ الشاشة والعربية | Both have it | Written by hand in MDX | [usage.mjs](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/usage.mjs) | – |
| A missing part fails the build<br>الجزء الناقص يوقف البناء | Only Lozema | – | [check.mjs](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/completeness/check.mjs) | – |
| Every page in Arabic and English<br>كل صفحة بالعربية والإنجليزية | Only Lozema | – | [texts.mjs](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/texts.mjs) | – |
| Search<br>البحث | Both have it | Browse stories | [find.ts](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/find.ts) | – |
| Pages written freely with components in them<br>صفحات حرة فيها مكونات | Lozema does less | MDX | [guides.mjs](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/guides/guides.mjs) | Guides are written as data and Markdown. A guide cannot hold a live component yet |

## Property tables

| Point | State | Seen there | Ours | To know |
| --- | --- | --- | --- | --- |
| Name, type, start value and description<br>الاسم والنوع والقيمة الأولى والوصف | Both have it | Autodocs | [Properties.tsx](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/Properties.tsx) | – |
| Events apart from properties<br>الأحداث منفصلة عن الخصائص | Both have it | Autodocs | [Properties.tsx](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/Properties.tsx) | – |
| Description in two languages<br>وصف بلغتين | Only Lozema | – | [props.mjs](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/props.mjs) | – |
| Tokens that the component uses<br>المتغيرات التي يستخدمها المكوّن | Only Lozema | – | [Tokens.tsx](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/Tokens.tsx) | – |

## Event logs

| Point | State | Seen there | Ours | To know |
| --- | --- | --- | --- | --- |
| Each event with what it carries<br>كل حدث وما يحمله | Both have it | Actions | [Playground.tsx](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/Playground.tsx) | – |
| Events sent to the component<br>أحداث تُرسل إلى المكوّن | Only Lozema | – | [Playground.tsx](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/Playground.tsx) | – |

## Viewport controls

| Point | State | Seen there | Ours | To know |
| --- | --- | --- | --- | --- |
| Ready widths and one of its own<br>مقاسات جاهزة ومقاس خاص | Both have it | Viewport | [trial.ts](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/trial.ts) | – |
| Turning the device<br>تدوير الجهاز | Lozema does less | Viewport | – | Any width can be set. The height follows the content, so there is no turning |
| Zoom, grid, measuring and outlines<br>التكبير والشبكة والقياس والحدود | Not in Lozema | Measure, Outline, Backgrounds | – | The tools of the browser do this in the frame. Density and themes are in the playground |

## Theme switching

| Point | State | Seen there | Ours | To know |
| --- | --- | --- | --- | --- |
| Six themes and high contrast<br>ستة مظاهر وتباين عالٍ | Both have it | By globals and an addon | [themes.mjs](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/themes.mjs) | – |
| All themes beside each other<br>كل المظاهر متجاورة | Only Lozema | – | [Looks.tsx](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/Looks.tsx) | – |
| Own theme from the editor<br>مظهر خاص من المحرر | Only Lozema | – | [theme-editor](https://github.com/Lozema/Lozema/tree/develop/docs/theme-editor) | – |

## Accessibility tools

| Point | State | Seen there | Ours | To know |
| --- | --- | --- | --- | --- |
| axe-core over every example, a fault fails the build<br>فحص axe-core لكل مثال، والخطأ يوقف البناء | Both have it | Accessibility tests | [library.test.ts](https://github.com/Lozema/Lozema/tree/develop/tests/browser/library.test.ts) | – |
| In every theme and both languages<br>في كل مظهر وباللغتين | Only Lozema | – | [library.test.ts](https://github.com/Lozema/Lozema/tree/develop/tests/browser/library.test.ts) | – |
| Result shown beside the example<br>النتيجة بجانب المثال | Lozema does less | Accessibility tests | [PartPage.tsx](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/PartPage.tsx) | The page says what is checked and by which tests. It does not run the check in front of the reader |
| Pretending weak sight and color blindness<br>محاكاة ضعف النظر وعمى الألوان | Not in Lozema | Accessibility tests | – | The tools of Chromium do this. Contrast is checked for every theme |
| High contrast of Windows as a test<br>التباين العالي في Windows كاختبار | Only Lozema | – | [library-keys.test.ts](https://github.com/Lozema/Lozema/tree/develop/tests/browser/library-keys.test.ts) | – |

## Testing integration

| Point | State | Seen there | Ours | To know |
| --- | --- | --- | --- | --- |
| Examples are what the tests open<br>الاختبارات تفتح الأمثلة نفسها | Both have it | Interaction tests | [stage.ts](https://github.com/Lozema/Lozema/tree/develop/tests/lib/stage.ts) | – |
| Comparison of pictures<br>مقارنة الصور | Both have it | Visual tests, by a paid service | [visual.mjs](https://github.com/Lozema/Lozema/tree/develop/tests/visual/visual.mjs) | – |
| Tests started from the page<br>تشغيل الاختبارات من الصفحة | Not in Lozema | Testing widget | – | They run on GitHub and in the terminal |
| Which lines the examples reach<br>الأسطر التي تصل إليها الأمثلة | Not in Lozema | Test coverage | – | The site measures eighteen things for each component, lines of code are not among them |

## Source examples

| Point | State | Seen there | Ours | To know |
| --- | --- | --- | --- | --- |
| The code of the example, to copy<br>شيفرة المثال للنسخ | Both have it | Docs | [Code.tsx](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/Code.tsx) | – |
| The code follows the controls<br>الشيفرة تتبع عناصر التحكم | Both have it | Docs | [Playground.tsx](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/Playground.tsx) | – |
| React, HTML, C# and the admin framework<br>React وHTML وC# وإطار الإدارة | Only Lozema | – | [framework](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/framework) | – |

## Shareable configurations

| Point | State | Seen there | Ours | To know |
| --- | --- | --- | --- | --- |
| A trial stands in the address<br>التجربة محفوظة في العنوان | Both have it | Controls | [trial.ts](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/trial.ts) | – |
| Only data is read from an address, never code<br>لا يُقرأ من العنوان إلا بيانات | Both have it | Controls | [trial.ts](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/trial.ts) | – |
| Settings saved as a file<br>الإعدادات كنص منظم | Only Lozema | – | [Playground.tsx](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/Playground.tsx) | – |

## Developer experience

| Point | State | Seen there | Ours | To know |
| --- | --- | --- | --- | --- |
| A changed file is seen at once<br>ظهور التعديل فورًا | Lozema does less | Vite | [build.mjs](https://github.com/Lozema/Lozema/tree/develop/build/build.mjs) | The site is built again as a whole, about five seconds, and the page is loaded again by hand |
| Works for any library and framework<br>يعمل مع أي مكتبة | Not in Lozema | Frameworks | – | Lozema documents Lozema |
| Addons<br>إضافات | Not in Lozema | Addons | – | A new group of pages is a folder. There is no market of addons, and none is planned |
| Instructions for coding agents<br>تعليمات لوكلاء البرمجة | Not in Lozema | Skills, MCP | – | Not asked for. The data of all pages stands in pages.json |
| No service or account needed<br>لا يحتاج خدمة أو حسابًا | Both have it | Free, pictures by a paid service | [package.json](https://github.com/Lozema/Lozema/tree/develop/package.json) | – |
