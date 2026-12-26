/* Work over time: who does what at which hour, and which task takes which days. */
const uses = (...names) => ({ uses: names });
export const groups = [{
  id: 'planning', order: 182, icon: 'calendar', area: 'content', from: '@lozema/react/planning', ar: 'الجدولة والتخطيط', en: 'Scheduling and planning', tests: ['planning'], parts: [
    { name: 'Scheduler', later: true, ar: 'جدول المواعيد والموارد', en: 'Scheduler', use: { ar: 'صف لكل شخص أو قاعة، ومواعيد تُنقل وتُمَد.', en: 'A row for each person or room, with events that are moved and stretched.' }, adds: ['LZ-ADD-11'], words: 'resource scheduler shifts booking rooms timeline جدولة ورديات حجز قاعات موارد', ...uses('PopoverButton', 'SegmentedControl', 'Select', 'EmptyState', 'Skeleton') },
    { name: 'GanttChart', later: true, ar: 'مخطط جانت', en: 'Gantt chart', use: { ar: 'مهام على خط الزمن، مع المستويات والاعتماد ونسبة الإنجاز.', en: 'Tasks over time, with levels, what waits for what, and progress.' }, adds: ['LZ-ADD-12'], words: 'gantt project plan dependencies milestones tasks timeline جانت خطة مشروع مهام اعتماد مراحل', ...uses('MenuButton', 'SegmentedControl', 'EmptyState', 'Skeleton') },
  ],
}];
