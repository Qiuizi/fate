import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { computeBazi, defaultInputFromNow } from '../src/lib/bazi';
import { decodeHistory, mergeBackup, remember, type HistoryItem } from '../src/lib/chartHistory';
import { chartUrl, forgetChart } from '../src/lib/chartUrl';
import { buildChartHTML } from '../src/lib/exporters';
import { readRecords, writeRecords } from '../src/lib/recordStore';
import { decodeReadings, type SavedReading } from '../src/yijing/history';

const input = { ...defaultInputFromNow(new Date(2000, 1, 29, 12)), trueSolar: true, useEot: false };
const first: HistoryItem = { id: 'a', label: 'test', ts: 1, input, name: '原名', group: '本机' };
const other = { ...input, year: 2004 };
const second: HistoryItem = { ...first, id: 'b', input: other };
const pair: HistoryItem = { ...first, id: 'c', kind: 'compat', bInput: other, score: 60 };
const reading: SavedReading = {
  question: '示例', lines: [6, 7, 8, 9, 7, 6], clock: '2000-02-29T12:00',
  day: '甲子', month: '寅', at: '2000-02-29T04:00:00.000Z', coins: null,
};

test('legacy records, calendar validity, metadata validation and known fields only', () => {
  const data = decodeHistory([{ ...first, input: { ...input, unknown: 1 } }, pair]);
  assert.equal(data[0].kind, 'chart');
  assert.equal(data[1].bInput?.year, 2004);
  assert.ok(!('unknown' in data[0].input));
  for (const bad of [
    { ...first, group: 3 }, { ...first, name: {} }, { ...first, kind: 'compat' },
    { ...first, input: { ...input, year: 2001 } }, { ...first, input: { ...input, minute: 60 } },
    { ...first, input: { ...input, calendar: 'lunar', year: 2024, isLeapMonth: true } },
    { ...pair, bInput: { ...other, hour: -1 } },
  ]) assert.throws(() => decodeHistory([first, { ...bad, id: 'x' }]));
  assert.throws(() => decodeHistory([first, first]));
});

test('recalculation preserves annotations, comparison and identity', () => {
  const { minute, ...rest } = input;
  const next = remember([first, pair], { input: { minute, ...rest, isLeapMonth: false }, id: 'other', label: 'new', ts: 3 });
  assert.deepEqual(next.map(i => i.id), ['a', 'c']);
  assert.equal(next[0].name, '原名');
  assert.equal(next[0].group, '本机');
  assert.equal(next[0].ts, 3);
  assert.equal(remember(next, { ...pair, score: 70 }).length, 2);
});

test('merge additive only, local metadata wins, conflicting ids regenerated', () => {
  const result = mergeBackup([first], [{ ...first, id: 'new', name: '外部' }, { ...second, id: first.id }]);
  assert.equal(result.added, 1);
  assert.equal(result.skipped, 1);
  assert.equal(result.items[0].name, '原名');
  assert.notEqual(result.items[1].id, first.id);
  const full = Array.from({ length: 40 }, (_, minute) => ({ ...first, id: String(minute), input: { ...input, minute } }));
  assert.throws(() => mergeBackup(full, [second]));
  assert.equal(full.length, 40);
});

test('unavailable, full, changed, and unreadable storage never overwrite data', () => {
  let value = JSON.stringify([first]);
  const store = () => ({ getItem: () => value, setItem: (_key: string, v: string) => { value = v; } });
  const blocked = () => { throw Error('private'); };
  assert.ok(readRecords('key', decodeHistory, blocked).blocked);
  const snapshot = readRecords('key', decodeHistory, store);
  const failed = writeRecords('key', snapshot, [second], () => ({ ...store(), setItem: blocked }));
  assert.match(failed.warning, /未能保存/);
  assert.equal(failed.items[0].id, first.id);
  value = JSON.stringify([second]);
  assert.ok(writeRecords('key', snapshot, [], store).blocked);
  assert.equal(value, JSON.stringify([second]));
  value = '[bad';
  const broken = readRecords('key', decodeHistory, store);
  assert.ok(writeRecords('key', broken, [first], store).blocked);
  assert.equal(value, '[bad');
});

test('readings reject invalid day, lines or mismatched coin totals', () => {
  assert.equal(decodeReadings([reading])[0].day, '甲子');
  const coins = reading.lines.map(n => ({ value: n, coins: [2, 2, 2] }));
  for (const changes of [{ day: '甲丑' }, { lines: [6] }, { lines: [5, 7, 8, 9, 7, 6] }, { coins }]) {
    assert.throws(() => decodeReadings([{ ...reading, ...changes }]));
  }
});

test('share links retain time conventions without copying local paths or previous URL data', () => {
  const page = new URL('file:///path/app/index.html?city=Demo&y=2001&extra=ok#here');
  const shared = new URL(chartUrl({ ...input, utcOffset: 5.5, zishiSect: 1 }, page));
  assert.equal(shared.origin + shared.pathname, 'https://qiuizi.github.io/fate/app/');
  assert.equal(shared.searchParams.get('eot'), '0');
  assert.equal(shared.searchParams.get('tz'), '5.5');
  assert.equal(shared.searchParams.get('sect'), '1');
  assert.equal(shared.searchParams.has('extra'), false);
  assert.equal(forgetChart(page).search, '?extra=ok');
  assert.equal(page.hash, '#here');
});

test('HTML export renders a place label as text', () => {
  const html = buildChartHTML(computeBazi({ ...input, cityName: 'A & B <东>' }, 2026));
  assert.ok(html.includes('A &amp; B &lt;东&gt;'));
});

test('desktop packaged window uses its own file; development server must be loopback', () => {
  const { navigationPolicy, developmentURL } = createRequire(import.meta.url)('../electron/navigation.cjs');
  const index = resolve('dist/index.html');
  const local = 'http://127.0.0.1:5173/';
  assert.equal(developmentURL(local, true), null);
  assert.equal(developmentURL('https://example.org/', false), null);
  const route = navigationPolicy(index, null);
  assert.equal(route(pathToFileURL(index).href + '?mod=yijing'), 'app');
  assert.equal(route(pathToFileURL(resolve('other.html')).href), 'block');
  assert.equal(route('https://example.org/'), 'browser');
  assert.equal(navigationPolicy(index, developmentURL(local, false))(local + '?mod=bazi'), 'app');
});
