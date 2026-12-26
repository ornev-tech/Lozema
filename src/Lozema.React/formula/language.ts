/* The small language of the formulas. The server has the same in `Lozema.AspNetCore/formulas`, and both read the cases in tests/formula/cases.json.
   Nothing in it can reach the page, the server or a loop: a formula is read into a tree, checked, and only then worked out. */

export type FormulaType = 'number' | 'text' | 'yesno' | 'date';
export interface FormulaField {
  /** What is stored in the formula, such as `price`. Letters, digits, `_`, `.` and `-`. */
  id: string;
  /** What people see. */
  name: string;
  type: FormulaType;
  /** Shows a result while somebody writes. A day as `2026-12-22`. */
  example?: FormulaValue | undefined;
}
export type FormulaValue = number | string | boolean | null;
export type ProblemCode = 'empty' | 'long' | 'deep' | 'character' | 'quote' | 'bracket' | 'field' | 'function' | 'missing' | 'close' | 'extra' | 'arguments' | 'type';
export interface FormulaProblem {
  code: ProblemCode;
  /** The place in the stored formula. */
  from: number;
  to: number;
  /** The name of the function or field, or the kind of value that was expected. */
  detail?: string | undefined;
}
/** Why a formula that is written correctly has no result for some values. */
export type FailureCode = 'zero' | 'large' | 'date';

export const MOST_LETTERS = 2000;
const DEEPEST = 50;
/** As large as the numbers of the server can be. */
const LARGEST = 7.9e28;
const LONGEST_TEXT = 10_000;

export class Failure extends Error {
  readonly code: FailureCode;
  constructor(code: FailureCode) {
    super(code);
    this.code = code;
  }
}

/* ---------- functions ---------- */
type Values = readonly FormulaValue[];
export interface FormulaFunction {
  name: string;
  /** What it takes. The last one repeats when `many` is set. `same` is any kind, the same in all such places. */
  takes: readonly (FormulaType | 'same' | 'any')[];
  /** How many of them must be given. */
  least: number;
  many?: boolean;
  gives: FormulaType | 'same';
  run: (values: Values, today: string) => FormulaValue;
}
const number = (value: number) => {
  if (!Number.isFinite(value) || Math.abs(value) > LARGEST) throw new Failure('large');
  return value;
};
const whole = (value: FormulaValue) => Math.trunc(value as number);
/** Half goes away from zero, also for 1.005, which a computer keeps as a little less. */
const round = (value: number, digits: number) => {
  const places = Math.max(0, Math.min(10, digits));
  const [head, power = '0'] = `${Math.abs(value)}`.split('e');
  const moved = Math.round(Number(`${head}e${Number(power) + places}`));
  const [again, by = '0'] = `${moved}`.split('e');
  return Math.sign(value) * Number(`${again}e${Number(by) - places}`);
};
const DAY = 86_400_000;
const timeOf = (day: string) => Date.parse(`${day}T00:00:00Z`);
const dayOf = (time: number) => {
  const at = new Date(time);
  const year = at.getUTCFullYear();
  if (Number.isNaN(time) || !(year >= 1 && year <= 9999)) throw new Failure('date');
  return `${`${year}`.padStart(4, '0')}-${at.toISOString().slice(-19, -14)}`;
};
const dateFrom = (year: number, month: number, day: number) => {
  const at = new Date(0);
  at.setUTCFullYear(year, month - 1, day);
  if (at.getUTCFullYear() !== year || at.getUTCMonth() !== month - 1 || at.getUTCDate() !== day) throw new Failure('date');
  return dayOf(at.getTime());
};
/** As text in `&`: at most ten digits after the point, and always the same in every language. */
export const textOf = (value: FormulaValue): string => (value === null ? '' : typeof value === 'number' ? value.toLocaleString('en', { useGrouping: false, maximumFractionDigits: 10 }).replace(/^-0$/, '0') : typeof value === 'boolean' ? (value ? 'TRUE' : 'FALSE') : value);
const known = (values: Values) => values.filter(value => value !== null);
/** Nothing comes out when something needed is empty. */
const needs = (run: (values: Values, today: string) => FormulaValue) => (values: Values, today: string) => (values.includes(null) ? null : run(values, today));
const least = (values: Values, sign: 1 | -1) => known(values).reduce<FormulaValue>((best, value) => (best === null || (value! < best ? sign : -sign) > 0 ? value : best), null);
const letters = (value: FormulaValue, count: FormulaValue) => Math.max(0, Math.min((value as string).length, whole(count)));

export const functions: readonly FormulaFunction[] = [
  { name: 'IF', takes: ['yesno', 'same', 'same'], least: 2, gives: 'same', run: ([test, yes, no = null]) => (test ? yes! : no) },
  { name: 'AND', takes: ['yesno'], least: 1, many: true, gives: 'yesno', run: values => values.every(Boolean) },
  { name: 'OR', takes: ['yesno'], least: 1, many: true, gives: 'yesno', run: values => values.some(Boolean) },
  { name: 'NOT', takes: ['yesno'], least: 1, gives: 'yesno', run: ([value]) => !value },
  { name: 'ISEMPTY', takes: ['any'], least: 1, gives: 'yesno', run: ([value]) => value === null || value === '' },
  { name: 'IFEMPTY', takes: ['same', 'same'], least: 2, gives: 'same', run: ([value, other]) => (value === null || value === '' ? other! : value!) },
  { name: 'SUM', takes: ['number'], least: 1, many: true, gives: 'number', run: values => number(known(values).reduce<number>((sum, value) => sum + (value as number), 0)) },
  { name: 'MIN', takes: ['number'], least: 1, many: true, gives: 'number', run: values => least(values, 1) },
  { name: 'MAX', takes: ['number'], least: 1, many: true, gives: 'number', run: values => least(values, -1) },
  { name: 'ROUND', takes: ['number', 'number'], least: 1, gives: 'number', run: needs(([value, digits = 0]) => round(value as number, whole(digits))) },
  { name: 'FLOOR', takes: ['number'], least: 1, gives: 'number', run: needs(([value]) => Math.floor(value as number)) },
  { name: 'CEILING', takes: ['number'], least: 1, gives: 'number', run: needs(([value]) => Math.ceil(value as number)) },
  { name: 'ABS', takes: ['number'], least: 1, gives: 'number', run: needs(([value]) => Math.abs(value as number)) },
  { name: 'LENGTH', takes: ['text'], least: 1, gives: 'number', run: ([value]) => (value as string | null)?.length ?? 0 },
  { name: 'LEFT', takes: ['text', 'number'], least: 2, gives: 'text', run: needs(([value, count]) => (value as string).slice(0, letters(value!, count!))) },
  { name: 'RIGHT', takes: ['text', 'number'], least: 2, gives: 'text', run: needs(([value, count]) => (value as string).slice((value as string).length - letters(value!, count!))) },
  { name: 'TRIM', takes: ['text'], least: 1, gives: 'text', run: needs(([value]) => (value as string).trim()) },
  { name: 'UPPER', takes: ['text'], least: 1, gives: 'text', run: needs(([value]) => (value as string).toUpperCase()) },
  { name: 'LOWER', takes: ['text'], least: 1, gives: 'text', run: needs(([value]) => (value as string).toLowerCase()) },
  { name: 'CONTAINS', takes: ['text', 'text'], least: 2, gives: 'yesno', run: needs(([value, part]) => (value as string).includes(part as string)) },
  { name: 'TODAY', takes: [], least: 0, gives: 'date', run: (_, today) => today },
  { name: 'DATE', takes: ['number', 'number', 'number'], least: 3, gives: 'date', run: needs(([year, month, day]) => dateFrom(whole(year!), whole(month!), whole(day!))) },
  { name: 'YEAR', takes: ['date'], least: 1, gives: 'number', run: needs(([day]) => Number((day as string).slice(0, 4))) },
  { name: 'MONTH', takes: ['date'], least: 1, gives: 'number', run: needs(([day]) => Number((day as string).slice(5, 7))) },
  { name: 'DAY', takes: ['date'], least: 1, gives: 'number', run: needs(([day]) => Number((day as string).slice(8, 10))) },
  { name: 'DAYS', takes: ['date', 'date'], least: 2, gives: 'number', run: needs(([from, to]) => Math.round((timeOf(to as string) - timeOf(from as string)) / DAY)) },
  { name: 'ADDDAYS', takes: ['date', 'number'], least: 2, gives: 'date', run: needs(([day, count]) => dayOf(timeOf(day as string) + whole(count!) * DAY)) },
];
const functionOf = new Map(functions.map(one => [one.name, one]));

/* ---------- words ---------- */
export type TokenKind = 'number' | 'text' | 'field' | 'name' | 'sign' | 'space' | 'wrong';
export interface Token {
  kind: TokenKind;
  text: string;
  from: number;
  to: number;
}
const TOKENS = /(?<space>\s+)|(?<number>\d+(?:\.\d+)?)|(?<text>"(?:[^"]|"")*(?:"|$))|(?<field>\[[^\][]*\]?)|(?<name>[A-Za-z][A-Za-z0-9]*)|(?<sign><=|>=|<>|[-+*/&=<>(),;])|(?<wrong>[\s\S])/gu;
export const tokensOf = (formula: string): Token[] =>
  [...formula.matchAll(TOKENS)].map(match => {
    const [kind] = Object.entries(match.groups!).find(([, text]) => text !== undefined)!;
    return { kind: kind as TokenKind, text: match[0], from: match.index, to: match.index + match[0].length };
  });
/* Quotes come in pairs, also those that stand for one inside. */
const isClosed = (text: string) => text.split('"').length % 2 === 1;

/* ---------- the tree ---------- */
type Run = (values: Readonly<Record<string, FormulaValue>>, today: string) => FormulaValue;
interface Node {
  type: FormulaType;
  from: number;
  to: number;
  run: Run;
}
export interface Formula {
  type: FormulaType;
  /** The ids of the fields in it. */
  fields: readonly string[];
  /** Works it out. Throws `Failure` where these values have no result. */
  run: (values: Readonly<Record<string, FormulaValue>>, today?: string) => FormulaValue;
}
class Stop extends Error {
  readonly problem: FormulaProblem;
  constructor(code: ProblemCode, { from, to }: { from: number; to: number }, detail?: string) {
    super(code);
    this.problem = { code, from, to, detail };
  }
}
const COMPARE = new Set(['=', '<>', '<', '<=', '>', '>=']);
const hasOrder = (type: FormulaType) => type === 'number' || type === 'date';
const compare = (sign: string, a: FormulaValue, b: FormulaValue): boolean | null => {
  if (sign === '=') return a === b;
  if (sign === '<>') return a !== b;
  if (a === null || b === null) return null;
  return sign === '<' ? a < b : sign === '<=' ? a <= b : sign === '>' ? a > b : a >= b;
};
const calculate = (sign: string, a: number, b: number) => {
  if (sign === '/' && b === 0) throw new Failure('zero');
  return number(sign === '+' ? a + b : sign === '-' ? a - b : sign === '*' ? a * b : a / b);
};
export const todayText = (): string => {
  const now = new Date();
  return dateFrom(now.getFullYear(), now.getMonth() + 1, now.getDate());
};

const read = (formula: string, fields: readonly Pick<FormulaField, 'id' | 'type'>[]): Formula => {
  const end = { from: formula.length, to: formula.length };
  if (formula.length > MOST_LETTERS) throw new Stop('long', { from: MOST_LETTERS, to: formula.length });
  const tokens = tokensOf(formula).filter(({ kind }) => kind !== 'space');
  if (!tokens.length) throw new Stop('empty', end);
  for (const token of tokens) {
    if (token.kind === 'wrong') throw new Stop('character', token, token.text);
    if (token.kind === 'text' && !isClosed(token.text)) throw new Stop('quote', token);
    if (token.kind === 'field' && !token.text.endsWith(']')) throw new Stop('bracket', token);
  }
  const typeOf = new Map(fields.map(field => [field.id, field.type]));
  const used = new Set<string>();
  let at = 0;
  let depth = 0;
  const isSign = (...signs: string[]) => tokens[at]?.kind === 'sign' && signs.includes(tokens[at]!.text);
  const want = (node: Node, type: FormulaType) => {
    if (node.type !== type) throw new Stop('type', node, type);
  };

  const call = (name: Token): Node => {
    const found = functionOf.get(name.text.toUpperCase());
    if (!found) throw new Stop('function', name, name.text);
    if (!isSign('(')) throw new Stop('missing', name, '(');
    at += 1;
    const given: Node[] = [];
    if (!isSign(')')) {
      given.push(comparison());
      while (isSign(',', ';')) {
        at += 1;
        given.push(comparison());
      }
    }
    if (!isSign(')')) throw at < tokens.length ? new Stop('extra', tokens[at]!) : new Stop('close', name);
    const here = { from: name.from, to: tokens[at]!.to };
    at += 1;
    if (given.length < found.least || (!found.many && given.length > found.takes.length)) throw new Stop('arguments', here, found.name);
    let same: FormulaType | null = null;
    for (const [index, node] of given.entries()) {
      const kind = found.takes[Math.min(index, found.takes.length - 1)]!;
      if (kind === 'same') want(node, (same ??= node.type));
      else if (kind !== 'any') want(node, kind);
    }
    /* Only the branch that counts is worked out, so IF can keep a formula from dividing by zero. */
    const isLazy = found.name === 'IF';
    return {
      ...here,
      type: found.gives === 'same' ? same! : found.gives,
      run: isLazy
        ? (values, today) => (given[0]!.run(values, today) ? given[1]!.run(values, today) : (given[2]?.run(values, today) ?? null))
        : (values, today) => found.run(given.map(node => node.run(values, today)), today),
    };
  };
  const single = (): Node => {
    const token = tokens[at];
    if (!token) throw new Stop('missing', end);
    at += 1;
    if (token.kind === 'number') {
      const value = Number(token.text);
      if (value > LARGEST) throw new Stop('long', token);
      return { ...token, type: 'number', run: () => value };
    }
    if (token.kind === 'text') {
      const value = token.text.slice(1, -1).replaceAll('""', '"');
      return { ...token, type: 'text', run: () => value };
    }
    if (token.kind === 'field') {
      const id = token.text.slice(1, -1);
      const type = typeOf.get(id);
      if (!type) throw new Stop('field', token, id);
      used.add(id);
      return { ...token, type, run: values => values[id] ?? null };
    }
    if (token.kind === 'name') {
      const word = token.text.toUpperCase();
      if ((word === 'TRUE' || word === 'FALSE') && !isSign('(')) return { ...token, type: 'yesno', run: () => word === 'TRUE' };
      return call(token);
    }
    if (token.text === '(') {
      const inside = comparison();
      if (!isSign(')')) throw at < tokens.length ? new Stop('extra', tokens[at]!) : new Stop('close', token);
      const { to } = tokens[at]!;
      at += 1;
      return { ...inside, from: token.from, to };
    }
    throw new Stop('missing', token);
  };
  const signed = (): Node => {
    if (!isSign('-', '+')) return single();
    const sign = tokens[at]!;
    at += 1;
    depth += 1;
    if (depth > DEEPEST) throw new Stop('deep', sign);
    const node = signed();
    depth -= 1;
    want(node, 'number');
    return { type: 'number', from: sign.from, to: node.to, run: (values, today) => {
      const value = node.run(values, today) as number | null;
      return value === null || sign.text === '+' ? value : 0 - value;
    } };
  };
  const chain = (next: () => Node, signs: readonly string[]) => (): Node => {
    let left = next();
    while (isSign(...signs)) {
      const sign = tokens[at]!.text;
      at += 1;
      const [a, b] = [left, next()];
      want(a, 'number');
      want(b, 'number');
      left = { type: 'number', from: a.from, to: b.to, run: (values, today) => {
        const [first, second] = [a.run(values, today), b.run(values, today)] as (number | null)[];
        return first === null || second === null ? null : calculate(sign, first!, second!);
      } };
    }
    return left;
  };
  const sums = chain(chain(signed, ['*', '/']), ['+', '-']);
  const joined = (): Node => {
    const parts = [sums()];
    while (isSign('&')) {
      at += 1;
      parts.push(sums());
    }
    return parts.length === 1 ? parts[0]! : { type: 'text', from: parts[0]!.from, to: parts.at(-1)!.to, run: (values, today) => {
      const text = parts.map(part => textOf(part.run(values, today))).join('');
      if (text.length > LONGEST_TEXT) throw new Failure('large');
      return text;
    } };
  };
  const comparison = (): Node => {
    depth += 1;
    if (depth > DEEPEST) throw new Stop('deep', tokens[at] ?? end);
    const a = joined();
    let result = a;
    if (tokens[at]?.kind === 'sign' && COMPARE.has(tokens[at]!.text)) {
      const sign = tokens[at]!;
      at += 1;
      const b = joined();
      want(b, a.type);
      if (sign.text !== '=' && sign.text !== '<>' && !hasOrder(a.type)) throw new Stop('type', a, 'order');
      result = { type: 'yesno', from: a.from, to: b.to, run: (values, today) => compare(sign.text, a.run(values, today), b.run(values, today)) };
    }
    depth -= 1;
    return result;
  };

  const tree = comparison();
  if (at < tokens.length) throw new Stop('extra', tokens[at]!);
  return { type: tree.type, fields: [...used], run: (values, today = todayText()) => tree.run(values, today) };
};

/** Reads and checks a formula. It never runs anything. */
export const readFormula = (formula: string, fields: readonly Pick<FormulaField, 'id' | 'type'>[]): { formula: Formula; problem?: undefined } | { formula?: undefined; problem: FormulaProblem } => {
  try {
    return { formula: read(formula, fields) };
  } catch (error) {
    if (error instanceof Stop) return { problem: error.problem };
    throw error;
  }
};
