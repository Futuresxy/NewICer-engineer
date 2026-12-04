import {createPublication, deleteRecord, httpUrl, importRecords, newId, readRecords, saveRecord} from './records.js';
import {markdown} from './markdown.js';

const $ = selector => document.querySelector(selector);
const main = $('#main');
const search = $('#search');
const editor = $('#editor');
const recordForm = $('#record-form');
const publish = $('#publish');
const publishForm = $('#publish-form');
const remove = $('#remove');
const repository = 'https://github.com/Futuresxy/NewICer-engineer';
const dateFormat = new Intl.DateTimeFormat('zh-CN', {timeZone: 'Asia/Shanghai', dateStyle: 'medium'});
const reviewFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
});
let editingId;
let publishingRecord;
let ready = false;
let activeView = 'home';
let activeTopic = '';
let catalog;
let domains;
let topics;
let entries;
let noticeTimer;

function element(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

function link(href, label, className = '') {
  const node = element('a', className, label);
  node.href = href;
  return node;
}

function button(label, onClick, className = 'button') {
  const node = element('button', className, label);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

function showNotice(message) {
  const notice = $('#notice');
  notice.textContent = message;
  notice.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notice.hidden = true; }, 5000);
}

function records() {
  try {
    return readRecords().sort((a, b) => b.updated.localeCompare(a.updated));
  } catch {
    showNotice('暂时无法读取浏览器记录。');
    return [];
  }
}

function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], {type}));
  const node = link(url, '');
  node.download = filename;
  node.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function tile(href, title, description, count = '', context = '') {
  const card = link(href, '', 'tile');
  if (context) card.append(element('div', 'context', context));
  card.append(element('h3', '', title), element('p', 'muted', description));
  if (count) card.append(element('p', 'metric', count));
  return card;
}

function heading(title, description = '', actions) {
  const text = element('div', '', element('h1', '', title));
  if (description) text.append(element('p', 'muted', description));
  return actions ? element('div', 'page-head', text, actions) : element('div', 'page-head', text);
}

function section(title, count, body) {
  return element('section', '', element('div', 'section-heading',
    element('h2', '', title), element('span', 'metric', count)), body);
}

function empty(message) {
  return element('p', 'empty', message);
}

function breadcrumb(...items) {
  const nav = element('div', 'breadcrumb', link('#home', '专题地图'));
  for (const item of items) nav.append(' / ', item);
  return nav;
}

function home() {
  const grid = element('div', 'grid');
  for (const domain of catalog.domains) {
    grid.append(tile(`#domain/${domain.id}`, domain.name, domain.description,
      `${domain.topics.length} 个专题`));
  }
  main.append(element('section', 'hero', element('h1', '', 'IC 工程知识库'),
    element('p', '', '面向 IC 设计工程师与芯片架构师。从感兴趣的专题开始，记录学习过程，沉淀核实过的知识。')),
    section('专题地图', `${domains.size} 个领域 · ${topics.size} 个专题`, grid));
}

function domainPage(domain) {
  const groups = new Map();
  for (const topic of domain.topics) {
    const group = topic.group ?? '专题';
    if (!groups.has(group)) groups.set(group, []);
    const id = `${domain.id}/${topic.id}`;
    const total = catalog.entries.filter(entry => entry.topic === id).length;
    groups.get(group).push(tile(`#topic/${id}`, topic.name, topic.scope, `${total} 条已核实知识点`));
  }
  main.append(breadcrumb(domain.name), heading(domain.name, domain.description));
  for (const [group, cards] of groups) {
    main.append(section(group, `${cards.length} 个专题`, element('div', 'grid', ...cards)));
  }
}

function localCard(record, showTopic = false) {
  const details = element('details', 'record', element('summary', '', record.title));
  const date = dateFormat.format(new Date(record.updated));
  const kind = record.kind === 'note' ? '学习笔记' : '知识点草稿';
  const metadata = element('p', 'metric', kind, ' · ', date);
  if (showTopic) {
    const topic = topics.get(record.topic);
    metadata.append(' · ', topic ? link(`#topic/${record.topic}`, topic.name) : record.topic);
  }
  const actions = element('div', 'toolbar',
    button('编辑', () => openEditor(record.topic, record)),
    button('删除', () => openRemove(record), 'button danger'));
  if (record.kind === 'draft') actions.prepend(button('准备提交', () => openPublish(record)));
  const article = element('div', 'article', markdown(record.body));
  if (record.scope) article.prepend(element('p', 'muted', `适用范围 · ${record.scope}`));
  details.append(metadata, article, actions);
  return details;
}

function recordList(items, message, showTopic = false) {
  return items.length ? element('div', 'record-list', ...items.map(item => localCard(item, showTopic))) : empty(message);
}

function entryList(items, message) {
  if (!items.length) return empty(message);
  const list = element('div', 'record-list');
  for (const entry of items) {
    list.append(element('article', 'record', element('h3', '', link(`#entry/${entry.id}`, entry.title)),
      element('p', 'muted', entry.scope)));
  }
  return list;
}

function topicPage(id, topic) {
  const domain = topic.domain;
  const verified = catalog.entries.filter(entry => entry.topic === id);
  const personal = records().filter(record => record.topic === id);
  main.append(breadcrumb(link(`#domain/${domain.id}`, domain.name), topic.name),
    heading(topic.name, topic.scope, button('＋ 新增记录', () => openEditor(id), 'button primary')),
    section('已核实知识点', `${verified.length} 条`, entryList(verified, '这个专题还没有已核实的知识点。')),
    section('我的记录', `${personal.length} 条 · 当前浏览器`,
      recordList(personal, '可以添加学习笔记或待核实的知识点草稿。')));
  if (topic.related?.length) {
    const related = topic.related.map(key => link(`#topic/${key}`, topics.get(key).name));
    main.append(section('相关专题', '', element('div', 'related', ...related)));
  }
}

function entryPage(entry) {
  const topic = topics.get(entry.topic);
  const domain = topic.domain;
  const sourceList = element('ul', 'sources');
  for (const source of entry.sources) {
    const url = httpUrl(source.url);
    if (url) sourceList.append(element('li', '', link(url, source.locator)));
  }
  const actions = element('div', 'toolbar',
    link(`${repository}/edit/main/${entry.path}`, '在 GitHub 编辑', 'button'),
    link(`${repository}/blob/main/${entry.path}`, '查看源文件', 'button'));
  main.append(breadcrumb(link(`#domain/${domain.id}`, domain.name),
    link(`#topic/${entry.topic}`, topic.name), entry.title),
    heading(entry.title, entry.scope, actions),
    element('p', 'metric', `已核实 · ${entry.reviewed}`),
    element('article', 'article', markdown(entry.body),
      element('div', 'section-heading', element('h2', '', '核实来源')), sourceList));
}

function recordsPage() {
  const items = records();
  const actions = element('div', 'toolbar',
    button('导入', () => $('#import-file').click()),
    button('导出', () => download('newicer-records.json',
      JSON.stringify({version: 1, records: records()}, null, 2), 'application/json')),
    button('＋ 新增记录', () => openEditor(), 'button primary'));
  main.append(heading('我的记录', '学习笔记和知识点草稿保存在当前浏览器。导出备份可用于迁移。', actions),
    section('全部记录', `${items.length} 条`, recordList(items, '从某个专题开始，或在这里添加第一条记录。', true)));
}

function searchPage(query) {
  const keywords = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (...fields) => keywords.every(word => fields.join(' ').toLowerCase().includes(word));
  const foundTopics = [...topics].filter(([, topic]) => matches(topic.name, topic.scope, topic.domain.name, topic.id));
  const verified = catalog.entries.filter(entry => matches(entry.title, entry.scope, entry.body));
  const personal = records().filter(record => matches(record.title, record.body, record.scope, topics.get(record.topic)?.name));
  main.append(heading('搜索结果', query),
    section('专题', `${foundTopics.length} 个`, foundTopics.length
      ? element('div', 'grid', ...foundTopics.map(([id, topic]) =>
        tile(`#topic/${id}`, topic.name, topic.scope, '', topic.domain.name)))
      : empty('没有找到匹配的专题。')),
    section('已核实知识点', `${verified.length} 条`, entryList(verified, '没有找到匹配的知识点。')),
    section('我的记录', `${personal.length} 条`, recordList(personal, '没有找到匹配的记录。', true)));
}

function view() {
  let location;
  try {
    location = decodeURIComponent(window.location.hash.slice(1));
  } catch {
    location = 'missing';
  }
  if (location === 'main' || !location) location = 'home';
  const slash = location.indexOf('/');
  activeView = slash < 0 ? location : location.slice(0, slash);
  const id = slash < 0 ? '' : location.slice(slash + 1);
  activeTopic = '';
  let domain = '';

  main.replaceChildren();
  search.value = activeView === 'search' ? id : '';
  if (activeView === 'home') home();
  else if (activeView === 'domain' && domains.has(id)) {
    domain = id;
    domainPage(domains.get(id));
  } else if (activeView === 'topic' && topics.has(id)) {
    activeTopic = id;
    domain = topics.get(id).domain.id;
    topicPage(id, topics.get(id));
  } else if (activeView === 'entry' && entries.has(id)) {
    const entry = entries.get(id);
    activeTopic = entry.topic;
    domain = topics.get(entry.topic).domain.id;
    entryPage(entry);
  } else if (activeView === 'records') recordsPage();
  else if (activeView === 'search' && id.trim()) searchPage(id.trim());
  else main.append(heading('页面不存在'), link('#home', '返回专题地图'));

  for (const item of document.querySelectorAll('.side-link, .nav-link')) {
    const current = item.getAttribute('href');
    if (current === `#domain/${domain}` || current === `#${activeView}`) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  }
  document.title = `${main.querySelector('h1')?.textContent ?? '知识库'} · NewICer`;
}

function topicOptions(record) {
  const select = recordForm.elements.topic;
  const placeholder = new Option('选择专题', '');
  placeholder.disabled = true;
  select.replaceChildren(placeholder);
  for (const domain of catalog.domains) {
    const group = document.createElement('optgroup');
    group.label = domain.name;
    for (const topic of domain.topics) group.append(new Option(topic.name, `${domain.id}/${topic.id}`));
    select.append(group);
  }
  if (record && !topics.has(record.topic)) select.append(new Option(`历史专题 · ${record.topic}`, record.topic));
}

function openEditor(topic = '', record) {
  recordForm.reset();
  topicOptions(record);
  editingId = record?.id;
  $('#editor-title').textContent = record ? '编辑记录' : '新增记录';
  $('#editor-error').textContent = '';
  recordForm.elements.topic.value = topic;
  for (const field of ['kind', 'title', 'body', 'scope', 'sources']) {
    if (record) recordForm.elements[field].value = record[field];
  }
  $('#draft-fields').hidden = recordForm.elements.kind.value !== 'draft';
  editor.showModal();
}

function openPublish(record) {
  if (!topics.has(record.topic)) {
    showNotice('请为这条记录选择一个当前专题，再准备提交。');
    return;
  }
  publishingRecord = record;
  publishForm.reset();
  $('#publish-error').textContent = '';
  $('#publish-output').hidden = true;
  publish.showModal();
}

function openRemove(record) {
  $('#remove-name').textContent = `「${record.title}」将从此浏览器中移除。`;
  remove.returnValue = '';
  remove.showModal();
  remove.addEventListener('close', () => {
    if (remove.returnValue !== 'delete') return;
    try {
      deleteRecord(record.id);
      view();
      showNotice('记录已删除。');
    } catch {
      showNotice('删除失败。请检查浏览器存储设置。');
    }
  }, {once: true});
}

$('#search-form').addEventListener('submit', event => {
  event.preventDefault();
  const query = search.value.trim();
  window.location.hash = query ? `search/${encodeURIComponent(query)}` : 'home';
});

$('.skip').addEventListener('click', event => {
  event.preventDefault();
  main.focus();
});

$('[data-new]').addEventListener('click', () => {
  if (ready) openEditor(activeTopic);
});

for (const close of document.querySelectorAll('[data-close]')) {
  close.addEventListener('click', () => document.getElementById(close.dataset.close).close());
}

recordForm.elements.kind.addEventListener('change', () => {
  $('#draft-fields').hidden = recordForm.elements.kind.value !== 'draft';
});

recordForm.addEventListener('submit', event => {
  event.preventDefault();
  const fields = Object.fromEntries(new FormData(recordForm));
  for (const name of ['title', 'body', 'scope', 'sources']) fields[name] = fields[name].trim();
  if (!fields.title || !fields.body) {
    $('#editor-error').textContent = '请填写标题和正文。';
    return;
  }
  try {
    saveRecord({...fields, id: editingId ?? newId(), updated: new Date().toISOString()});
    editor.close();
    if (['topic', 'records', 'search'].includes(activeView)) view();
    else window.location.hash = 'records';
    showNotice('已保存到当前浏览器。');
  } catch {
    $('#editor-error').textContent = '保存失败。请检查浏览器存储空间与权限。';
  }
});

publishForm.addEventListener('input', () => {
  $('#publish-output').hidden = true;
  $('#publish-error').textContent = '';
});

publishForm.addEventListener('submit', event => {
  event.preventDefault();
  try {
    const fields = Object.fromEntries(new FormData(publishForm));
    const parts = Object.fromEntries(reviewFormat.formatToParts(new Date()).map(part => [part.type, part.value]));
    const publication = createPublication(publishingRecord, fields.slug, `${parts.year}-${parts.month}-${parts.day}`);
    if (catalog.entries.some(entry => entry.path === publication.path)) throw new Error('这个路径已有知识点，请更换文件名或在 GitHub 编辑已有条目。');
    for (const control of publish.querySelectorAll('[data-copy]')) control.textContent = '复制';
    $('#publish-path').value = publication.path;
    $('#publish-text').value = publication.content;
    $('#github-new').href = `${repository}/new/main`;
    $('#download-entry').onclick = () => download(publication.filename, publication.content, 'text/markdown');
    $('#publish-output').hidden = false;
  } catch (error) {
    $('#publish-error').textContent = error.message;
  }
});

for (const control of document.querySelectorAll('[data-copy]')) {
  control.addEventListener('click', async () => {
    const field = document.getElementById(control.dataset.copy);
    try {
      await navigator.clipboard.writeText(field.value);
      control.textContent = '已复制';
    } catch {
      field.select();
      control.textContent = '请手动复制';
    }
  });
}

$('#import-file').addEventListener('change', async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    if (file.size > 10_000_000) throw new Error('备份超过 10 MB。');
    let backup;
    try {
      backup = JSON.parse(await file.text());
    } catch {
      throw new Error('备份文件不是有效的 JSON。');
    }
    const count = importRecords(backup);
    view();
    showNotice(`已导入 ${count} 条新记录，同 ID 的已有记录已保留。`);
  } catch (error) {
    showNotice(`导入失败。 ${error.message}`);
  } finally {
    event.target.value = '';
  }
});

window.addEventListener('hashchange', () => {
  if (!ready) return;
  view();
  window.scrollTo(0, 0);
  main.focus();
});

window.addEventListener('storage', event => {
  if (event.storageArea === localStorage && ready && ['topic', 'records', 'search'].includes(activeView)) view();
});

try {
  const response = await fetch('catalog.json');
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  catalog = await response.json();
  domains = new Map(catalog.domains.map(domain => [domain.id, domain]));
  topics = new Map(catalog.domains.flatMap(domain =>
    domain.topics.map(topic => [`${domain.id}/${topic.id}`, {...topic, domain}])));
  entries = new Map(catalog.entries.map(entry => [entry.id, entry]));
  $('#domain-nav').append(...catalog.domains.map(domain => link(`#domain/${domain.id}`, domain.name, 'side-link')));
  ready = true;
  view();
} catch (error) {
  console.error(error);
  main.replaceChildren(heading('无法加载知识库'), empty('请刷新页面。若在本地运行，请先执行 python3 tools/build.py。'));
}
