export const usage = {
  FlowDiagram: {
    when: ['لعملية فيها تفرع: موافقة، إرجاع، خطوات أتمتة. وللناس الذين يرسمونها بأنفسهم.', 'For a process that branches: an approval, a return, steps that run by themselves. And for people who draw it themselves.'],
    not: ['لخطوات متتالية بلا تفرع استخدم `Wizard`، ولمهام على زمن `GanttChart`.', 'For steps in a row without branches use `Wizard`, for tasks over time `GanttChart`.'],
    keys: [
      ['Tab', 'إلى الأدوات، ثم إلى المخطط.', 'To the tools, then to the diagram.'], ['ArrowLeft ArrowRight ArrowUp ArrowDown', 'إلى أقرب خطوة في اتجاه السهم.', 'To the nearest step in the direction of the arrow.'],
      ['Enter', 'يختار الخطوة، وتظهر أدواتها في الأعلى.', 'Chooses the step, and its tools appear above.'], ['Alt+Arrow', 'ينقل الخطوة.', 'Moves the step.'], ['Delete', 'يحذفها ووصلاتها.', 'Deletes it and its links.'], ['Escape', 'يلغي سحبًا بدأ.', 'Gives up a pull that has begun.'],
    ],
    reader: ['قائمة بالخطوات، وتُقرأ كل خطوة مع ما تؤدي إليه ومتى. وكل تغيير يُعلَن.', 'A list of the steps, each read with where it leads and when. Every change is announced.'],
    arabic: ['تبدأ العملية من اليمين وتمضي إلى اليسار، والأسهم والسحب معها. المكان المحفوظ واحد في اللغتين.', 'The process starts on the right in Arabic and goes to the left, with the arrows and the pulling. A stored place is the same in both languages.'],
    anatomy: [['step', 'اسم وسطر قصير. القرار بطرفين مدببين، والبداية والنهاية مستديرتان.', 'A name and a short line. A decision has two points, the start and the end are round.'], ['link', 'خط بسهم، ومعه كلمة حين يتفرع.', 'A line with an arrow, and a word where it branches.'], ['tools', 'إضافة ووصل وحذف وحجم.', 'Adding, connecting, deleting and the size.']],
    responsive: ['يُمرَّر داخل مكانه. اختر `down` للهاتف، أو «ملء المكان» لرؤية الكل. وبالإصبع يُسحب بعد لمسة ثابتة.', 'It scrolls within its place. Choose `down` for a phone, or “Fit the place” to see all of it. A finger rests first, then pulls.'],
    performance: ['يُحسب الترتيب في الصفحة مع كل تغيير. مناسب حتى نحو مئة خطوة.', 'The order is worked out in the page with every change. Made for up to about a hundred steps.'],
    right: [['سمِّ كل وصلة تخرج من قرار.', 'Name every link that leaves a decision.'], ['احتفظ بنسخة سابقة ليستطيع الناس التراجع بعد الحذف.', 'Keep an earlier copy, so that people can undo a deletion.']],
    wrong: [['لا تجعل اللون وحده يقول المعنى. اكتبه في السطر الثاني.', 'Do not let the color alone carry the meaning. Write it in the second line.']],
    limits: [['وصلة واحدة بين كل خطوتين في الاتجاه نفسه، ولا وصلة من خطوة إلى نفسها.', 'One link between two steps in the same direction, and none from a step to itself.'], ['المخطط رسم وبيانات فقط. تنفيذ خطواته عمل التطبيق.', 'The diagram is a picture and data only. Running its steps is up to the application.']],
    near: 'Wizard GanttChart SankeyChart',
  },
};
