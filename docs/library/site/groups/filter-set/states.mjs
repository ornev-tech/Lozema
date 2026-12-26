const press = where => ['press', where];
export const states = {
  FilterSet: [
    ['choosing', 'dialog[open] .lz-choose-filters', { name: ['اختيار الفلاتر', 'Choosing the filters'], act: [press('.lz-filter-tools button')] }],
    ['hidden', '.lz-tag-list li:nth-child(2)', { name: ['فلتر مخفي وما زال مطبقًا', 'A hidden filter that is still on'], draw: 'FiltersHidden' }],
    ['empty', '.lz-filter-set:not(:has(.lz-tag-list))', { name: ['بلا فلاتر مطبقة', 'No active filters'], draw: 'FiltersNone' }],
  ],
  ConditionFilter: [
    ['open', '.lz-filter-panel', { act: [press('.lz-filter-button')] }],
    ['error', '.lz-filter-panel .lz-field-error', { name: ['قيمة ناقصة', 'A missing value'], draw: 'ConditionEmpty', act: [press('.lz-filter-button'), press('.lz-filter-panel > div:last-child button')] }],
    ['between', '.lz-filter-panel .lz-field:nth-child(3)', { name: ['بين رقمين', 'Between two numbers'], draw: 'ConditionBetween', act: [press('.lz-filter-button')] }],
    ['disabled', '.lz-filter-button:disabled', { draw: 'ConditionOff' }],
  ],
  FilterButton: [
    ['open', '.lz-pop', { act: [press('.lz-filter-button')] }],
    ['disabled', '.lz-filter-button:disabled', { draw: 'FilterButtonOff' }],
  ],
};
