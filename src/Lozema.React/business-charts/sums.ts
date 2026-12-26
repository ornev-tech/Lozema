export interface WaterfallChange {
  id: string;
  name: string;
  /** What is added, or taken away when it is below zero. The first one is where the count starts. */
  value: number;
  total?: false | undefined;
}
export interface WaterfallTotal {
  id: string;
  name: string;
  /** Shows what everything before it comes to. The chart adds it up. */
  total: true;
}
export type WaterfallStep = WaterfallChange | WaterfallTotal;

/* 0.1 + 0.2 is not 0.3 for a computer, and a report has to be exact: the values are added as whole numbers. */
const placesOf = (value: number) => {
  const [digits, power = '0'] = String(value).split('e');
  return Math.max(0, (digits!.split('.')[1]?.length ?? 0) - Number(power));
};

/** Where each step starts and where it ends. A total starts at zero. */
export const levelsOf = (steps: readonly WaterfallStep[]): { from: number; to: number }[] => {
  const places = Math.max(0, ...steps.map(step => (step.total ? 0 : placesOf(step.value))));
  let sum = 0n;
  const level = () => Number(`${sum}e-${places}`);
  return steps.map(step => {
    const from = step.total ? 0 : level();
    if (!step.total) sum += BigInt(step.value.toFixed(places).replace('.', ''));
    return { from, to: level() };
  });
};

/** One value without another, exact for decimals too. */
export const lessOf = (value: number, other: number): number => levelsOf([{ id: '', name: '', value }, { id: '', name: '', value: -other }])[1]!.to;
