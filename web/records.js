const storageKey = 'newicer.records.v1';
const idPattern = /^[a-f0-9-]{32,36}$/;

export function readRecords() {
  const raw = localStorage.getItem(storageKey);
  if (raw === null) return [];
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error('浏览器记录格式有误。');
  return parsed;
}

export function saveRecord(record) {
  const records = readRecords().filter(item => item.id !== record.id);
  records.push(record);
  localStorage.setItem(storageKey, JSON.stringify(records));
}

export function deleteRecord(id) {
  const records = readRecords().filter(item => item.id !== id);
  localStorage.setItem(storageKey, JSON.stringify(records));
}

export function newId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte =>
    byte.toString(16).padStart(2, '0')).join('');
}

export function importRecords(backup) {
  if (backup?.version !== 1 || !Array.isArray(backup.records)) {
    throw new Error('请选择从本知识库导出的 JSON 备份。');
  }
  const imported = backup.records.map(record => {
    if (!record || typeof record.id !== 'string' || !idPattern.test(record.id) ||
        !['note', 'draft'].includes(record.kind) ||
        !['id', 'topic', 'title', 'body', 'scope', 'sources', 'updated'].every(
          key => typeof record[key] === 'string'
        ) ||
        !/^[a-z0-9-]+\/[a-z0-9-]+$/.test(record.topic) ||
        !record.title.trim() || record.title.length > 120 ||
        !record.body.trim() || record.body.length > 100000 ||
        record.scope.length > 500 || record.sources.length > 8000 ||
        !Number.isFinite(Date.parse(record.updated))) {
      throw new Error('备份包含无效记录，导入已取消。');
    }
    const {id, kind, topic, title, body, scope, sources, updated} = record;
    return {id, kind, topic, title, body, scope, sources, updated};
  });
  const records = new Map(readRecords().map(record => [record.id, record]));
  const previousCount = records.size;
  for (const record of imported) {
    if (!records.has(record.id)) records.set(record.id, record);
  }
  localStorage.setItem(storageKey, JSON.stringify([...records.values()]));
  return records.size - previousCount;
}

export function httpUrl(raw) {
  try {
    const url = new URL(raw);
    if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) {
      return url.href;
    }
  } catch {
    return null;
  }
  return null;
}

export function createPublication(record, slug, reviewed) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error('请使用小写字母、数字和短横线作为文件名。');
  if (!record.scope) throw new Error('请返回记录编辑器填写适用范围。');
  const parsed = record.sources.split('\n').filter(line => line.trim()).map(line => {
    const match = line.trim().match(/^(\S+)\s+(.+)$/);
    const url = match && httpUrl(match[1]);
    if (!url) throw new Error('每个来源需要一个 HTTP(S) 链接及具体定位。');
    return {url, locator: match[2]};
  });
  if (!parsed.length) throw new Error('请返回记录编辑器填写至少一个来源。');
  const header = {
    status: 'verified', title: record.title, scope: record.scope,
    reviewed, sources: parsed,
  };
  return {
    path: `knowledge/entries/${record.topic}/${slug}.md`,
    filename: `${slug}.md`,
    content: `---\n${JSON.stringify(header, null, 2)}\n---\n\n${record.body.trim()}\n`,
  };
}
