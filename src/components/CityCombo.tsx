import { useEffect, useId, useMemo, useState } from 'react';
import type { Region } from '../lib/regions';

type RegionMod = typeof import('../lib/regions');

interface Props {
  name: string;
  onChange: (name: string, lng: number) => void;
  onPending: (pending: boolean) => void;
}

export default function CityCombo({ name, onChange, onPending }: Props) {
  const [mod, setMod] = useState<RegionMod | null>(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();
  const activeId = active >= 0 && open ? listId + '-' + active : undefined;

  useEffect(() => {
    if (!open || mod) return;
    let cancelled = false;
    setFailed(false);
    void import('../lib/regions').then(m => {
      if (!cancelled) setMod(m);
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [open, mod]);

  const list = useMemo(() => mod?.searchRegions(draft || '', 80) || [], [mod, draft]);
  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, [activeId]);

  function finish(region?: Region) {
    if (region) onChange(region.display, region.lng);
    setDraft(null);
    onPending(false);
    setOpen(false);
    setActive(-1);
  }

  return (
    <>
      <div className="combo">
        <input
          className="ti" type="text" autoComplete="off" maxLength={128}
          value={draft ?? name} placeholder="搜索省 / 市 / 区县"
          aria-label="出生地点" role="combobox" aria-expanded={open} aria-controls={open ? listId : undefined}
          aria-autocomplete="list" aria-activedescendant={activeId}
          onFocus={e => { setOpen(true); e.currentTarget.select(); }}
          onClick={() => setOpen(true)}
          onChange={e => {
            const value = e.target.value;
            setDraft(value === name ? null : value);
            onPending(value !== name);
            setActive(-1);
            setOpen(true);
          }}
          onBlur={() => {
            const hit = draft && mod?.regionByName(draft.trim());
            if (hit) finish(hit);
            else { setOpen(false); setActive(-1); }
          }}
          onKeyDown={e => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              setOpen(true);
              if (list.length) setActive(i => e.key === 'ArrowDown'
                ? (i + 1) % list.length : i <= 0 ? list.length - 1 : i - 1);
            } else if (e.key === 'Enter') {
              e.preventDefault();
              const selected = list[active] || (draft?.trim() ? mod?.regionByName(draft.trim()) || list[0] : undefined);
              if (selected) finish(selected);
            } else if (e.key === 'Escape') {
              e.preventDefault();
              finish();
            }
          }}
        />
        <span className="unit">地</span>
        {open && (
          <div className="combo-regions">
            <div className="cr-head">{draft ? '选择区县以确认经度' : '常用地区'} · ↑ ↓ 选择，回车确认</div>
            <ul className="combo-list" id={listId} role="listbox" aria-label="地点候选">
              {!mod ? (
                <li className="empty" role="status">{failed ? '地址库载入失败，请重新聚焦重试。' : '加载地址库…'}</li>
              ) : list.length ? list.map((r, i) => (
                <li key={r.full} id={listId + '-' + i} role="option" aria-selected={r.display === name}
                  className={(active === i || (active === -1 && r.display === name)) ? 'on' : ''}
                  onMouseDown={e => e.preventDefault()} onClick={() => finish(r)}>
                  <span className="rn">{r.county}</span>
                  <span className="rs">{r.sub}</span>
                </li>
              )) : <li className="empty" role="status">无匹配，试试区县名。</li>}
            </ul>
          </div>
        )}
      </div>
      {draft !== null && (
        <span className="city-pending" role="status">
          请从列表确认地点，或 <button type="button" className="ref-link" onClick={() => finish()}>恢复{name}</button>
        </span>
      )}
    </>
  );
}
