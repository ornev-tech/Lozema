/* What happens by itself: rules, and what comes again. */
const uses = (...names) => ({ uses: names });
export const groups = [{
  id: 'automation', order: 106, icon: 'refresh', area: 'forms', from: '@lozema/react/rules', ar: 'القواعد والتكرار', en: 'Rules and repetition', tests: ['rules'], parts: [
    { name: 'RuleBuilder', ar: 'منشئ القواعد', en: 'Rule builder', use: { ar: 'عندما يحدث شيء، وإذا تحققت شروط، نفّذ إجراءات بالترتيب.', en: 'When something happens, if conditions hold, do things in order.' }, adds: ['LZ-ADD-05'], words: 'automation workflow trigger condition action when if then أتمتة قاعدة شرط إجراء عندما إذا نفذ', ...uses('FilterBuilder', 'Field', 'Select', 'IconButton') },
    { name: 'RecurrenceEditor', ar: 'محرر التكرار', en: 'Recurrence editor', use: { ar: 'متى يتكرر شيء، بالكلام وبالمواعيد القادمة.', en: 'When something comes again, in words and with its next dates.' }, adds: ['LZ-ADD-07'], words: 'repeat recurring schedule every week month rrule يتكرر تكرار كل أسبوع شهر موعد دوري', ...uses('Field', 'NumberInput', 'Select', 'CheckboxGroup', 'RadioGroup', 'DatePicker') },
  ],
}];
