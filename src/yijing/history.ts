import { EARTHLY_BRANCHES, SEXAGENARY, type CastLine, validateLines } from './engine';

export interface SavedReading {
  question: string;
  lines: number[];
  coins: CastLine[] | null;
  clock: string;
  day: string;
  month: string;
  at: string;
  manualCalendar?: boolean;
}

function validCoins(line: CastLine, value: number) {
  return line && line.value === value && Array.isArray(line.coins) && line.coins.length === 3
    && line.coins.every(c => c === 2 || c === 3) && line.coins.reduce((sum, c) => sum + c, 0) === value;
}

export function decodeReadings(payload: unknown): SavedReading[] {
  if (!Array.isArray(payload) || payload.length > 20) throw new Error('记录格式错误');
  return payload.map((item: SavedReading) => {
    const { lines, question, coins, day, month, at, clock, manualCalendar } = item;
    if (!Array.isArray(lines) || typeof question !== 'string' || question.length > 500
      || typeof at !== 'string' || !Number.isFinite(Date.parse(at))
      || typeof clock !== 'string' || (clock && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(clock))
      || !SEXAGENARY.includes(day) || !EARTHLY_BRANCHES.some(b => b === month)
      || (manualCalendar !== undefined && typeof manualCalendar !== 'boolean')
      || (coins !== null && (!Array.isArray(coins) || coins.length !== 6 || !coins.every((line, i) => validCoins(line, lines[i]))))) {
      throw new Error('记录内容错误');
    }
    return { lines: validateLines(lines), question, coins, day, month, at, clock, manualCalendar };
  });
}
