import type { BaziInput } from './bazi';

const fields = ['cal', 'leap', 'y', 'm', 'd', 'h', 'mi', 'g', 'ts', 'eot', 'lng', 'city', 'tz', 'sect'];

/** A link is an input, not application state. Consume it before navigating or editing. */
export function forgetChart(url: URL) {
  for (const key of fields) url.searchParams.delete(key);
  return url;
}

export function chartUrl(input: BaziInput, page: URL) {
  // Desktop links must never include a username, installation path or file: URL.
  const url = page.protocol === 'file:' ? new URL('https://qiuizi.github.io/fate/app/') : new URL(page.pathname, page.origin);
  const p = url.searchParams;
  p.set('y', String(input.year));
  p.set('m', String(input.month));
  p.set('d', String(input.day));
  p.set('h', String(input.hour));
  p.set('mi', String(input.minute));
  p.set('g', input.gender);
  if (input.calendar === 'lunar') {
    p.set('cal', 'lunar');
    if (input.isLeapMonth) p.set('leap', '1');
  }
  if (input.trueSolar) {
    p.set('ts', '1');
    p.set('lng', String(input.longitude));
    if (input.cityName) p.set('city', input.cityName);
    if (!input.useEot) p.set('eot', '0');
  }
  if (input.trueSolar || input.utcOffset !== 8) p.set('tz', String(input.utcOffset));
  if (input.zishiSect === 1) p.set('sect', '1');
  return url.href;
}
