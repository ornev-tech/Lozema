export const usage = {
  ComboChart: {
    when: ['لكمية وما يتبعها في وحدة أخرى، مثل المبيعات وهامشها، أو للفعلي بجانب المخطط شهرًا بشهر.', 'For an amount and what follows from it in another unit, such as sales and their margin, or for actual beside planned month by month.'],
    not: ['إن لم يكن بين المقياسين علاقة فرسمان فوق بعضهما أصدق من محورين. ولمقياس واحد يكفي `ColumnChart` أو `LineChart`.', 'When the two measures have nothing to do with each other, two charts below each other are more honest than two axes. One measure only needs `ColumnChart` or `LineChart`.'],
    keys: [['Tab', 'إلى الأسماء ثم الرسم.', 'To the names, then the chart.'], ['ArrowLeft ArrowRight', 'إلى الفئة التالية في اتجاه السهم.', 'To the next category in the direction of the arrow.'], ['Home End', 'إلى أول فئة وآخرها.', 'To the first and the last category.'], ['Escape', 'يغلق القراءة.', 'Ends the reading.']],
    reader: ['يُقرأ العنوان والخلاصة واسما المحورين، ثم كل فئة بقيمها ووحداتها وأهدافها. والأرقام كلها في جدول تحت الرسم.', 'The title, the summary and the names of both axes are read, then each category with its values, units and goals. All numbers stand in a table below the chart.'],
    arabic: ['المحور الأول على اليمين والثاني على اليسار. ويتبعان اتجاه الزمن إن اختار الشخص رسومًا من اليسار إلى اليمين.', 'In Arabic the first axis stands at the right and the second at the left. They change sides for people who want charts over time from left to right.'],
    anatomy: [['axes', 'اسم كل محور ووحدته فوق طرفه.', 'The name of each axis with its unit above its end.'], ['columns', 'كميات تبدأ من الصفر.', 'Amounts that start at zero.'], ['line', 'خط بنقشه، حوله حافة بلون الصفحة ليظهر فوق الأعمدة.', 'A line with its pattern and a rim in the color of the page, clear of the columns.'], ['goal', 'خط قصير عند هدف كل فئة.', 'A short line at the goal of each category.'], ['legend', 'يسمي السلاسل ومحور كل منها، ويخفيها أو يعيدها.', 'Names the series and the axis of each, and hides or brings one back.']],
    responsive: ['على الهاتف تظهر أسماء بعض الفئات فقط، وتبقى كلها في القراءة والجدول.', 'On a phone only some of the categories are named below the chart. The reading and the table have all of them.'],
    performance: ['رسم متجه صغير. مناسب حتى ستين فئة.', 'A small drawing. Made for up to sixty categories.'],
    right: [['اكتب الوحدة في `title` و`format`.', 'Write the unit in `title` and in `format`.'], ['اجعل الكمية أعمدة والنسبة خطًا.', 'Show the amount as columns and the share as a line.']],
    wrong: [['لا تستنتج شيئًا من نقطة تقاطع الخط بالأعمدة. مكانها يتبع المقياسين فقط.', 'Do not read anything into the place where the line crosses the columns. It depends on the two scales alone.']],
    limits: [['خمس سلاسل على الأكثر، ومحوران.', 'At most five series and two axes.'], ['لا يقبل أعمدة على محور لا يبدأ من الصفر.', 'It refuses columns on an axis that does not start at zero.']],
    near: 'ColumnChart LineChart Sparkline',
  },
};
