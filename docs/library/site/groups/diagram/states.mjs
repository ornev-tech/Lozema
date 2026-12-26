export const states = {
  FlowDiagram: [
    ['selected', '.lz-diagram-node[aria-pressed=true]', { name: ['خطوة مختارة وأدواتها', 'A chosen step with its tools'], act: [['press', '.lz-diagram-node']] }],
    ['dragging', '.lz-diagram-new', { name: ['سحب وصلة', 'Pulling a link'], act: [['pull', '.lz-diagram-page > ul > li:nth-child(4) > .lz-diagram-grip', 60]] }],
    ['direction=across', '.lz-diagram-line', { name: ['مع اتجاه القراءة', 'In the direction of reading'], draw: 'FlowDiagram' }],
    ['direction=down', '.lz-diagram-line', { name: ['من أعلى إلى أسفل، للقراءة فقط', 'From the top down, to read only'], draw: 'FlowDown' }],
    ['empty', '.lz-diagram-box > p', { draw: 'FlowEmpty' }],
  ],
};
