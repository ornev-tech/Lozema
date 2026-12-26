/* Which filters stand above a list, and in what order. */
interface Known {
  id: string;
  required?: boolean | undefined;
}

/** All filters in the order of the person: the shown ones, then the rest as the page gives them. A name that is no longer there is passed over, and a required one that was not saved stands first. */
export const inOrder = <One extends Known>(filters: readonly One[], shown: readonly string[]): One[] => {
  const chosen = [...new Set(shown)].flatMap(id => filters.find(one => one.id === id) ?? []);
  const rest = filters.filter(one => !chosen.includes(one));
  return [...rest.filter(one => one.required), ...chosen, ...rest.filter(one => !one.required)];
};
export const isShown = (one: Known, shown: readonly string[]) => Boolean(one.required) || shown.includes(one.id);

export const moved = (ids: readonly string[], at: number, by: -1 | 1): string[] => {
  const next = [...ids];
  const [id] = next.splice(at, 1);
  if (id !== undefined) next.splice(at + by, 0, id);
  return next;
};
