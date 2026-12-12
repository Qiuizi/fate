/** Storage is optional: a failed write must not roll back a calculation. */
type Cache = Pick<Storage, 'getItem' | 'setItem'>;

export interface Snapshot<T> {
  items: T[];
  raw: string | null;
  blocked: boolean;
  warning: string;
}

export function readRecords<T>(key: string, decode: (data: unknown) => T[], cache = (): Cache => localStorage): Snapshot<T> {
  let raw: string | null = null;
  try {
    raw = cache().getItem(key);
    return { raw, items: raw === null ? [] : decode(JSON.parse(raw)), blocked: false, warning: '' };
  } catch {
    return {
      raw, items: [], blocked: true,
      warning: raw === null
        ? '无法访问本机存储。本次仍可计算，但不会保存记录。'
        : '本机记录格式异常，已保留原数据并暂停保存。仍可继续计算。',
    };
  }
}

/** Never silently replace an unreadable file or a newer snapshot from another window. */
export function writeRecords<T>(key: string, previous: Snapshot<T>, items: T[], cache = (): Cache => localStorage): Snapshot<T> {
  if (previous.blocked) return previous;
  try {
    const storage = cache();
    if (storage.getItem(key) !== previous.raw) {
      return { ...previous, blocked: true, warning: '另一窗口已更改记录。未覆盖新数据，请先保留当前结果，再刷新页面。' };
    }
    const raw = JSON.stringify(items);
    storage.setItem(key, raw);
    return { raw, items, blocked: false, warning: '' };
  } catch {
    return { ...previous, warning: '未能保存本次更改。请检查存储权限或剩余空间，原记录不变。' };
  }
}
