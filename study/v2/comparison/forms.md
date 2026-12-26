# Forms: Lozema and the reference systems

<!-- Made by study/v2/make.mjs. Change the files that it reads, then run: pnpm design-system:docs -->

10 entries. What each one must do stands in [the specification](../../../study/v1/results/component-specs/forms.md). Names lead to the public page of the component, or to the overview of the system where it has none of its own.

| Entry | State | Code | IBM Carbon | SAP Fiori | Microsoft Fluent UI | Ant Design | DevExtreme | Serenity (free) | Pages of the StartSharp demo |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **LZ-FRM-01** Form field<br>الحقل | Built | [Field.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/fields/Field.tsx) | [FormItem](https://www.carbondesignsystem.com/building-blocks/core/components/form) | [FormItem](https://ui5.github.io/webcomponents/components/)<br>[Label](https://ui5.github.io/webcomponents/components/Label/) | [Field](https://react.fluentui.dev/) | [Form](https://ant.design/components/form) | [Form](https://js.devexpress.com/React/Demos/WidgetsGallery/Demo/Form/Overview/) | – | – |
| **LZ-FRM-02** Form section<br>قسم النموذج | Built | [FormSection.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/forms/FormSection.tsx) | [FormGroup](https://www.carbondesignsystem.com/building-blocks/core/components/form) | [FormGroup](https://ui5.github.io/webcomponents/components/) | – | – | [Form](https://js.devexpress.com/React/Demos/WidgetsGallery/Demo/Form/Overview/) | – | – |
| **LZ-FRM-03** Property form<br>نموذج الخصائص من C# | Built | [forms](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/forms) | – | – | – | – | [Form](https://js.devexpress.com/React/Demos/WidgetsGallery/Demo/Form/Overview/) | [PropertyGrid](https://github.com/serenity-is/Serenity)<br>[PropertyDialog](https://github.com/serenity-is/Serenity) | – |
| **LZ-FRM-04** Error summary<br>ملخص الأخطاء | Built | [ErrorSummary.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/forms/ErrorSummary.tsx) | – | – | – | – | [ValidationSummary](https://js.devexpress.com/React/Demos/WidgetsGallery/Demo/Validation/Overview/) | – | – |
| **LZ-FRM-05** Save bar<br>شريط الحفظ | Built | [SaveBar.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/forms/SaveBar.tsx) | – | [Bar](https://ui5.github.io/webcomponents/components/Bar/) | – | – | – | – | – |
| **LZ-FRM-06** Setting row<br>سطر الإعداد | Built | [SettingRow.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/forms/SettingRow.tsx) | – | [UserSettingsView](https://ui5.github.io/webcomponents/components/) | – | – | – | – | – |
| **LZ-FRM-07** Inline edit field<br>تعديل في المكان | Built | [InlineEdit.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/advanced-forms/InlineEdit.tsx) | – | – | – | [Typography](https://ant.design/components/typography) | – | – | – |
| **LZ-FRM-08** Translation fields<br>حقول الترجمة | Built | [TranslationFields.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/forms/TranslationFields.tsx) | – | – | – | – | – | [EntityLocalizer](https://github.com/serenity-is/Serenity) | – |
| **LZ-FRM-09** Filter builder<br>منشئ التصفية | Built | [FilterBuilder.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/advanced-choices/FilterBuilder.tsx) | – | – | – | – | [FilterBuilder](https://js.devexpress.com/React/Demos/WidgetsGallery/Demo/FilterBuilder/WithDataGrid/) | [FilterPanel](https://github.com/serenity-is/Serenity) | – |
| **LZ-FRM-10** Step wizard<br>الخطوات المتتابعة | Built | [Wizard.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/forms/Wizard.tsx) | [ProgressIndicator](https://www.carbondesignsystem.com/building-blocks/core/components/progress-indicator) | [Wizard](https://ui5.github.io/webcomponents/components/) | – | [Steps](https://ant.design/components/steps) | [Stepper](https://js.devexpress.com/React/Demos/WidgetsGallery/Demo/Stepper/Overview/) | – | [Order Wizard](https://demo.serenity.is/AdvancedSamples/OrderWizard) |

## What is missing or different

Nothing in the code. What the library shows of it is measured at each build.
