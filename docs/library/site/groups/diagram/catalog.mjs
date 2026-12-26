/* Steps and what joins them. */
export const groups = [{
  id: 'diagram', order: 184, icon: 'arrow', area: 'charts', from: '@lozema/react/diagram', ar: 'مخططات الخطوات', en: 'Diagrams', tests: ['diagram'], parts: [
    { name: 'FlowDiagram', later: true, ar: 'مخطط الخطوات', en: 'Flow diagram', use: { ar: 'خطوات وما يصل بينها: مسار موافقة أو عملية. يرتب نفسه، ويمكن تعديله.', en: 'Steps and what joins them: the way of an approval or a process. It arranges itself, and people can change it.' }, adds: ['LZ-ADD-23'], words: 'flowchart workflow process nodes edges graph مخطط انسيابي عملية سير عمل عقد', uses: ['Toolbar', 'TextInput'] },
  ],
}];
