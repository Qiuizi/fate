import { useEffect, useRef, useState } from 'react';
import { BACKUP_BYTES, type HistoryItem, mergeBackup } from '../lib/chartHistory';
import { downloadFile } from '../lib/exporters';

interface Props {
  items: HistoryItem[];
  onPick: (it: HistoryItem) => void;
  onCommit: (items: HistoryItem[]) => boolean;
  onClose: () => void;
  warning: string;
  blocked: boolean;
}
interface Pending { message: string; action: string; next: HistoryItem[] }

const groupOf = (item: HistoryItem) => item.group?.trim() || '未分组';

export default function HistoryModal({ items, onPick, onCommit, onClose, warning, blocked }: Props) {
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [message, setMessage] = useState('');
  const [reading, setReading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const groups = [...new Set(items.map(groupOf))];
  const active = groups.includes(filter) ? filter : '';
  const query = search.trim().toLowerCase();
  const shown = items.filter(i => (!active || groupOf(i) === active)
    && [i.label, i.name, groupOf(i)].some(value => value?.toLowerCase().includes(query)));

  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  useEffect(() => { if (pending) cancel.current?.focus(); }, [pending]);

  async function importJSON(file: File) {
    setMessage('');
    if (file.size > BACKUP_BYTES) {
      setMessage('请选择 1 MB 以内的 JSON 备份。');
      return;
    }
    setReading(true);
    try {
      const result = mergeBackup(items, JSON.parse(await file.text()));
      if (!result.added) {
        setMessage('没有可新增的记录。本机记录未改变。');
        return;
      }
      setPending({
        message: '新增 ' + result.added + ' 条，跳过 ' + result.skipped + ' 条重复记录。本机命名和分组不变。',
        action: '确认合并', next: result.items,
      });
    } catch (err) {
      setMessage(err instanceof Error && err.message.startsWith('合并后') ? err.message : '备份格式或日期有误，未更改本机记录。');
    } finally {
      setReading(false);
    }
  }

  function confirm() {
    if (!pending) return;
    if (onCommit(pending.next)) {
      setFilter('');
      setSearch('');
      setEditing(null);
      setMessage('历史记录已更新。');
    } else setMessage('');
    setPending(null);
  }

  return (
    <dialog className="hm-overlay" ref={dialog} aria-label="历史记录"
      onCancel={e => { e.preventDefault(); if (pending) setPending(null); else onClose(); }}>
      <div className="hm-panel">
        <div className="hm-top">
          <h3>本机历史 · {items.length}</h3>
          <button className="hm-close" aria-label="关闭历史" onClick={onClose}>✕</button>
        </div>
        {warning && <p className="record-warning" role="alert">{warning}</p>}
        {message && <p className="hm-info" role="status">{message}</p>}
        {pending && (
          <div className="hm-confirm">
            <p role="alert">{pending.message}</p>
            <button ref={cancel} onClick={() => setPending(null)}>取消</button>
            <button className="hm-confirm-action" onClick={confirm}>{pending.action}</button>
          </div>
        )}
        <div inert={!!pending || reading}>
          <div className="hm-tools">
            <button className="hm-tool" disabled={!items.length}
              onClick={() => downloadFile('bazi-history-' + Date.now() + '.json', JSON.stringify(items, null, 2), 'application/json')}>
              导出备份
            </button>
            <button className="hm-tool" disabled={blocked} onClick={() => fileRef.current?.click()}>导入备份</button>
            <button className="hm-tool" disabled={blocked || !items.length}
              onClick={() => setPending({ message: '将清空全部 ' + items.length + ' 条本机八字和合盘记录，无法撤销。', next: [], action: '确认清空' })}>
              清空
            </button>
            <input ref={fileRef} hidden type="file" accept=".json,application/json" onChange={e => {
              const file = e.target.files?.[0];
              if (file) void importJSON(file);
              e.target.value = '';
            }} />
          </div>
          {items.length > 0 && <input className="hm-search" type="search" aria-label="搜索历史"
            placeholder="搜索名称、分组或排盘日期" value={search} onChange={e => setSearch(e.target.value)} />}
          {groups.length > 1 && (
            <div className="hm-groups">
              {['', ...groups].map(g => <button key={g} className={'hm-gchip' + (active === g ? ' on' : '')}
                aria-pressed={active === g} onClick={() => setFilter(g)}>{g || '全部'}</button>)}
            </div>
          )}
          {shown.length === 0 ? (
            <p className="hm-empty">{items.length ? '没有匹配记录，试试其他关键词。' : blocked ? '历史暂不可用。' : '排盘后会在本机保留最近 40 条记录。'}</p>
          ) : (
            <ul className="hm-list">
              {shown.map(it => (
                <li key={it.id} className="hm-item">
                  <button className="hm-main" onClick={() => onPick(it)}>
                    <span className="hm-label">{it.kind === 'compat' && it.name ? '合盘 · ' : ''}{it.name || it.label}
                      {it.score != null && '（' + it.score + '分）'}</span>
                    <span className="hm-sub">{groupOf(it)} · {new Date(it.ts).toLocaleString()}</span>
                  </button>
                  <button className="hm-edit" disabled={blocked} onClick={() => setEditing(editing === it.id ? null : it.id)} title="命名/分组">✎</button>
                  <button className="hm-del" disabled={blocked} title="删除" onClick={() => setPending({
                    message: '删除「' + (it.name || it.label) + '」？', next: items.filter(x => x.id !== it.id), action: '确认删除',
                  })}>✕</button>
                  {editing === it.id && (
                    <form className="hm-editrow" onSubmit={e => {
                      e.preventDefault();
                      const data = new FormData(e.currentTarget);
                      const patch = { name: String(data.get('name')).trim(), group: String(data.get('group')).trim() };
                      setMessage('');
                      if (onCommit(items.map(x => x === it ? { ...it, ...patch } : x))) setEditing(null);
                    }}>
                      <input className="hm-in" name="name" maxLength={256} aria-label="命名" placeholder="命名" defaultValue={it.name} />
                      <input className="hm-in" name="group" maxLength={256} aria-label="分组" placeholder="分组" defaultValue={it.group} />
                      <button type="submit">保存</button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </dialog>
  );
}
