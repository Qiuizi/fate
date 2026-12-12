import { type BaziInput, defaultInputFromNow, lunarLeapMonthOf, sanitizeInput } from './bazi';
import { lunarMonthDays } from './extras';

export const HISTORY_LIMIT = 40;
export function newId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16).padStart(8, '0')).join('');
}
export const BACKUP_BYTES = 1024 * 1024;
export interface HistoryItem {
  id: string;
  label: string;
  ts: number;
  input: BaziInput;
  kind?: 'chart' | 'compat';
  bInput?: BaziInput;
  score?: number;
  name?: string;
  group?: string;
}

function object(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}
function text(value: unknown, limit: number) {
  return typeof value === 'string' && value.length <= limit;
}
function invalid(): never { throw new Error('记录格式或日期有误，未更改本机记录。'); }

/** Validate before normalizing: never silently clamp a birthday from a backup. */
function decodeInput(x: unknown): BaziInput {
  if (!object(x) || (x.calendar !== 'solar' && x.calendar !== 'lunar') ||
    (x.gender !== 'male' && x.gender !== 'female')) invalid();
  const fields = ['year', 'month', 'day', 'hour', 'minute'] as const;
  if (fields.some(key => !Number.isInteger(x[key]))) invalid();
  for (const k of ['trueSolar', 'isLeapMonth', 'useEot']) {
    if (x[k] !== undefined && typeof x[k] !== 'boolean') invalid();
  }
  if ((x.zishiSect !== undefined && x.zishiSect !== 1 && x.zishiSect !== 2)
    || (x.name !== undefined && !text(x.name, 256)) || (x.cityName !== undefined && !text(x.cityName, 256))
    || (x.trueSolar && !Number.isFinite(x.longitude))) invalid();
  const input = sanitizeInput(x, defaultInputFromNow());
  for (const k of [...fields, 'longitude', 'utcOffset'] as const) {
    if (x[k] !== undefined && input[k] !== x[k]) invalid();
  }
  if (input.calendar === 'lunar') {
    if (input.isLeapMonth && lunarLeapMonthOf(input.year) !== input.month) invalid();
    if (input.day > lunarMonthDays(input.year, input.month, !!input.isLeapMonth)) invalid();
  }
  return input;
}

export function decodeHistory(payload: unknown): HistoryItem[] {
  if (!Array.isArray(payload) || payload.length > HISTORY_LIMIT) invalid();
  const ids = new Set<string>();
  return payload.map((item) => {
    if (!object(item)) invalid();
    const { id, label, ts, input, kind, bInput, score, name, group } = item;
    if (typeof id !== 'string' || !id.trim() || id.length > 128 || ids.has(id)
      || typeof label !== 'string' || !label.trim() || label.length > 512
      || typeof ts !== 'number' || !Number.isFinite(new Date(ts).getTime())
      || (kind !== undefined && kind !== 'chart' && kind !== 'compat')
      || (kind !== 'compat' && bInput !== undefined)
      || (score !== undefined && (typeof score !== 'number' || !Number.isFinite(score)))
      || (name !== undefined && !text(name, 256)) || (group !== undefined && !text(group, 256))) invalid();
    ids.add(id);
    return {
      id, label, ts, kind: kind ?? 'chart', input: decodeInput(input),
      bInput: kind === 'compat' ? decodeInput(bInput) : undefined,
      score, name, group,
    } as HistoryItem;
  });
}

/** Canonical field order; legacy absence of a leap flag is equivalent to false. */
function keyOf(item: HistoryItem) {
  const normalize = (input: BaziInput) => sanitizeInput(input, defaultInputFromNow());
  return JSON.stringify([normalize(item.input), item.bInput && normalize(item.bInput)]);
}

export function remember(history: HistoryItem[], item: HistoryItem): HistoryItem[] {
  const key = keyOf(item);
  const match = history.find(existing => keyOf(existing) === key);
  const latest = match ? { ...item, id: match.id, name: match.name, group: match.group } : item;
  return [latest, ...history.filter(x => x !== match)].slice(0, HISTORY_LIMIT);
}

/** Import is additive. Local annotations always win; never truncate to make a backup fit. */
export function mergeBackup(history: HistoryItem[], payload: unknown) {
  const incoming = decodeHistory(payload);
  const keys = new Set(history.map(keyOf));
  const ids = new Set(history.map(x => x.id));
  const additions: HistoryItem[] = [];
  for (const item of incoming) {
    const key = keyOf(item);
    if (keys.has(key)) continue;
    keys.add(key);
    if (ids.has(item.id)) item.id = newId();
    ids.add(item.id);
    additions.push(item);
  }
  if (history.length + additions.length > HISTORY_LIMIT) throw new Error('合并后将超过 40 条。请先导出备份并整理记录。');
  return { items: [...history, ...additions], added: additions.length, skipped: incoming.length - additions.length };
}
