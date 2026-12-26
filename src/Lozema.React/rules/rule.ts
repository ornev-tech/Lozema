import { isFilterComplete, type FilterCondition, type FilterField, type FilterGroup } from '../advanced-choices/advanced-choices';

export type RuleValue = string | number | null;
/** One thing that an action has to know, such as whom to tell. */
export interface RuleInput {
  name: string;
  label: string;
  type: 'text' | 'longText' | 'number' | 'choice';
  /** For `choice`. */
  items?: readonly { value: string; text: string }[] | undefined;
  /** `false` when it may stay empty. */
  required?: boolean | undefined;
}
export interface RuleEvent {
  id: string;
  /** What happened, as it follows "When": "an order is paid". */
  text: string;
  /** What the conditions may ask about. Without any the rule has no conditions. */
  fields?: readonly FilterField[] | undefined;
}
export interface RuleAction {
  id: string;
  /** What is done, as it follows "Then": "send an email". */
  text: string;
  inputs?: readonly RuleInput[] | undefined;
}
export interface RuleStep {
  action: string | null;
  values: Readonly<Record<string, RuleValue>>;
}
/** Plain data for the server, which runs it. */
export interface Rule {
  event: string | null;
  conditions: FilterGroup;
  /** Done one after the other. */
  steps: readonly RuleStep[];
}

export const emptyRule: Rule = { event: null, conditions: { match: 'all', rules: [] }, steps: [] };

export const isFilled = (input: RuleInput, value: RuleValue | undefined) => input.required === false || (typeof value === 'string' ? value.trim() !== '' : value !== null && value !== undefined);
/** Whether the rule can be saved: an event, whole conditions and at least one whole action. */
export const isRuleComplete = ({ event, conditions, steps }: Rule, actions: readonly RuleAction[]): boolean =>
  event !== null && isFilterComplete(conditions) && steps.length > 0 && steps.every(step => {
    const action = actions.find(one => one.id === step.action);
    return action !== undefined && (action.inputs ?? []).every(input => isFilled(input, step.values[input.name]));
  });

/** The conditions that still make sense after another event was chosen. */
export const conditionsFor = (conditions: FilterGroup, fields: readonly FilterField[]): FilterGroup => ({
  ...conditions,
  rules: conditions.rules.flatMap((rule): readonly (FilterCondition | FilterGroup)[] => {
    if (!('rules' in rule)) return fields.some(field => field.name === rule.field) ? [rule] : [];
    const inner = conditionsFor(rule, fields);
    return inner.rules.length ? [inner] : [];
  }),
});
