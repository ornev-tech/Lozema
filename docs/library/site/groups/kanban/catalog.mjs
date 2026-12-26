/* The generic board, LZ-LST-13. The board of the tasks is made of it. */
export const groups = [
  { id: 'kanban', area: 'content', order: 248, icon: 'cards', from: '@lozema/react/kanban', ar: 'لوحة كانبان', en: 'Kanban board', tests: ['kanban', 'grid-themes'], parts: [
    { name: 'Kanban', ar: 'لوحة كانبان', en: 'Kanban board', use: { ar: 'سجلات من أي نوع كبطاقات في أعمدة، تُنقل بالسحب أو بلوحة المفاتيح أو من القائمة.', en: 'Records of any kind as cards in columns, moved by dragging, with the keyboard or from the menu.' },
      ids: 'LZ-LST-13', covers: ['LZ-LST-13'], words: 'board swimlanes wip drag cards trello لوحة سحب مسارات', frame: true, tall: true, uses: ['Badge', 'Button', 'EmptyState', 'MenuButton', 'TextInput'],
      controls: [
        { name: 'state', kind: 'choice', values: ['ready', 'loading', 'empty', 'error'], start: 'ready', words: ['حالة اللوحة', 'State of the board'] },
        { name: 'cards', kind: 'choice', values: ['8', '60', '600'], start: '8', words: ['عدد البطاقات المخترعة', 'How many invented cards'] },
        { name: 'lanes', kind: 'boolean', start: false, words: ['صفوف لكل مسؤول.', 'A row for each person.'] },
        { name: 'locked', kind: 'boolean', start: false, words: ['للقراءة فقط: لا قوائم ولا سحب.', 'Only to read: no menus and nothing to drag.'] },
        { name: 'refuses', kind: 'boolean', start: false, words: ['يرفض الخادم كل نقل، فتعود البطاقة إلى مكانها.', 'The server refuses every move, and the card goes back.'] },
      ],
      shows: ['ready', 'loading', 'empty', 'error', 'overLimit', 'atLimit', 'folded', 'dragging', 'locked'],
      permissions: ['من يقرأ فقط يرى اللوحة بلا قوائم ولا سحب. ويفحص الخادم كل نقل: هل يحق للشخص، وهل تسمح المرحلة.', 'Who may only read sees the board without menus or dragging. The server checks every move: whether the person may, and whether the stage allows it.'] },
  ] },
];
