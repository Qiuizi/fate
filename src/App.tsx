import { lazy, Suspense, useState } from 'react';
import { BaziInput, BaziResult, computeBazi, defaultInputFromNow, sanitizeInput } from './lib/bazi';
import { decodeHistory, type HistoryItem, newId, remember } from './lib/chartHistory';
import { forgetChart } from './lib/chartUrl';
import { useLocalRecords } from './hooks/useLocalRecords';
import ChartForm from './components/ChartForm';
import ChartSheet from './components/ChartSheet';
import HistoryModal from './components/HistoryModal';

const CompatPage = lazy(() => import('./components/CompatPage'));

function readUrlInput() {
  const q = new URLSearchParams(window.location.search);
  const defaults = defaultInputFromNow();
  const num = (k: string, fallback: number) => q.has(k) ? Number(q.get(k)) : fallback;
  const input = sanitizeInput({
    calendar: q.get('cal') === 'lunar' ? 'lunar' : 'solar',
    isLeapMonth: q.get('leap') === '1',
    year: num('y', defaults.year),
    month: num('m', defaults.month),
    day: num('d', defaults.day),
    hour: num('h', defaults.hour),
    minute: num('mi', defaults.minute),
    gender: q.get('g') === 'female' ? 'female' : 'male',
    trueSolar: q.get('ts') === '1',
    useEot: q.get('eot') !== '0',
    longitude: num('lng', defaults.longitude),
    cityName: q.get('city') || defaults.cityName,
    utcOffset: num('tz', defaults.utcOffset),
    zishiSect: Number(q.get('sect')) === 1 ? 1 : 2,
  }, defaults);
  return { input, auto: q.has('y') };
}

function tryCompute(input: BaziInput): BaziResult | null {
  try {
    return computeBazi(input, new Date().getFullYear());
  } catch {
    return null;
  }
}

const INVALID = '无法排盘，请检查日期和农历闰月设置。';
const sample: BaziInput = {
  ...defaultInputFromNow(new Date(2000, 0, 1, 12)), trueSolar: true, cityName: '成都', longitude: 104.066,
};
interface AppProps {
  historyOpen: boolean;
  onHistoryClose: () => void;
}

export default function App({ historyOpen, onHistoryClose }: AppProps) {
  const [initial] = useState(readUrlInput);
  const [input, setInput] = useState(initial.input);
  const [result, setResult] = useState(() => initial.auto ? tryCompute(initial.input) : null);
  const [error, setError] = useState(initial.auto && !result ? INVALID : '');
  const [example, setExample] = useState(false);
  // undefined: single chart; null: enter a partner; BaziInput: restore saved comparison.
  const [partner, setPartner] = useState<BaziInput | null>();
  const [chartSeq, setChartSeq] = useState(0);
  const history = useLocalRecords('bazi-history', decodeHistory);

  function resetPosition() {
    const url = forgetChart(new URL(window.location.href));
    url.searchParams.set('mod', 'bazi');
    window.history.replaceState({}, '', url.href);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function openChart(source: BaziInput, origin: 'form' | 'sample' | 'history', other?: BaziInput) {
    const next = tryCompute(source);
    if (!next) {
      setError(INVALID);
      return;
    }
    if (origin === 'form') {
      history.commit(remember(history.items, {
        id: newId(), kind: 'chart', ts: Date.now(), input: next.input,
        label: [next.solarText, next.pillars.map(p => p.ganZhi).join(' '), source.gender === 'male' ? '男' : '女'].join(' · '),
      }));
    }
    if (origin === 'history') setInput(source);
    onHistoryClose();
    setError('');
    setExample(origin === 'sample');
    setPartner(other);
    setResult(next);
    setChartSeq(n => n + 1);
    resetPosition();
  }

  function addCompatHistory(bInput: BaziInput, bLabel: string, score: number) {
    if (!result || example) return;
    history.commit(remember(history.items, {
      id: newId(), kind: 'compat', ts: Date.now(), input: result.input, bInput, score,
      label: '合盘 ' + result.solarText.slice(0, 10) + ' × ' + bLabel,
    }));
  }

  function pickHistory(item: HistoryItem) {
    openChart(item.input, 'history', item.bInput);
  }

  return (
    <div className="app">
      <div className="container">
        {history.warning && <p className="record-warning" role="status">{history.warning}</p>}
        {error && !historyOpen && <p className="record-warning" role="alert">{error}</p>}
        {example && result && <p className="sample-note">示例盘 · 成都，2000 年 1 月 1 日 12:00。示例及合盘不写入历史。</p>}
        {result && partner !== undefined ? (
          <Suspense fallback={<div className="page-loading">加载合盘…</div>}>
            <CompatPage key={chartSeq} a={result} initialB={partner} onSaveCompat={addCompatHistory}
              onBack={() => { setPartner(undefined); resetPosition(); }} />
          </Suspense>
        ) : result ? (
          <ChartSheet key={chartSeq} result={result}
            onEdit={() => { setResult(null); setExample(false); resetPosition(); }}
            onOpenCompat={() => { setPartner(null); resetPosition(); }} />
        ) : (
          <div className="form-wrap container-narrow">
            <div className="workspace-title">
              <h1>八字排盘</h1>
              <button className="btn-ghost sample-open" onClick={() => openChart(sample, 'sample')}>查看示例</button>
            </div>
            <ChartForm input={input} setInput={patch => { setError(''); setInput(prev => ({ ...prev, ...patch })); }}
              onSubmit={() => openChart(input, 'form')} />
          </div>
        )}
      </div>
      {historyOpen && (
        <HistoryModal items={history.items} onPick={pickHistory} onCommit={history.commit}
          warning={error || history.warning} blocked={history.blocked}
          onClose={() => { setError(''); onHistoryClose(); }} />
      )}
    </div>
  );
}
