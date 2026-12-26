const chart = name => ({
  [`${name}.title`]: ['ما الذي يعرضه الرسم.', 'What the chart shows.'],
  [`${name}.summary`]: 'جملة واحدة تقول ما يُستنتج من الرسم. تُقرأ لمن لا يراه.',
  [`${name}.format`]: 'يكتب القيمة كاملة، مثل المبلغ بعملته.',
  [`${name}.height`]: ['الارتفاع بالبكسل. العرض يتبع المكان.', 'The height in pixels. The width follows the place.'],
});
export const propWords = {
  ...chart('SankeyChart'), ...chart('TreeMap'), ...chart('PolarChart'),
  'SankeyChart.nodes': ['المحطات: `id` و`name`. مكان كل منها يُحسب من التدفقات.', 'The places: `id` and `name`. Where each one stands follows from the flows.'],
  'SankeyChart.links': 'التدفقات: `from` و`to` و`value`، كلها في اتجاه واحد. يُرفض ما يعود إلى حيث بدأ.',
  'TreeMap.items': ['الأجزاء: `id` و`name` و`value`، ومعها `strength` لدرجة اللون، و`items` لما في المجموعة.', 'The parts: `id`, `name` and `value`, with `strength` for the tone and `items` for what is in a group.'],
  'TreeMap.strength': 'معنى درجة اللون: `name` و`format`. بدونها كل المساحات بدرجة واحدة.',
  'PolarChart.axis': ['ما هي الفئات، مثل «المعيار». رأس العمود الأول في الجدول.', 'What the categories are, such as “Criterion”. The head of the first column of the table.'],
  'PolarChart.categories': ['الأسماء حول الدائرة، من الأعلى ومع عقارب الساعة.', 'The names around the circle, from the top and with the clock.'],
  'PolarChart.series': ['السلاسل، خمس على الأكثر: `id` و`name` و`values` من صفر فأكثر.', 'The series, at most five: `id`, `name` and `values` from zero up.'],
  'PolarChart.type': '`lines` يصل قيم كل سلسلة لمقارنة الأشكال. `bars` يعطي كل فئة قطعة من الدائرة، لما يتكرر مثل الساعات والأشهر.',
  'RangeSelector.label': 'ما الذي يُختار، مثل «فترة المبيعات».',
  'RangeSelector.categories': 'اللحظات أو الأسماء بترتيبها. الأيام مثل `2026-12-22`.',
  'RangeSelector.values': 'مسار رقم خلف الاختيار، قيمة لكل فئة. `null` حيث لا يُعرف شيء.',
  'RangeSelector.value': 'موضعا أول فئة مختارة وآخرها، من 0، وكلاهما ضمن الاختيار.',
  'RangeSelector.onChange': 'يعمل أثناء التحريك. قبل طلب من الخادم انتظر حتى يستقر.',
  'RangeSelector.disabled': ['يُرى ولا يُغيَّر.', 'It can be seen and not changed.'],
};
