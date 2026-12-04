import { httpUrl } from './records.js';

function inline(parent, text) {
  const pattern = /`([^`]+)`|\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*/g;
  let offset = 0;
  for (const match of text.matchAll(pattern)) {
    parent.append(text.slice(offset, match.index));
    let item;
    if (match[1]) {
      item = document.createElement('code');
      item.textContent = match[1];
    } else if (match[2] && httpUrl(match[3])) {
      item = document.createElement('a');
      item.href = httpUrl(match[3]);
      item.textContent = match[2];
    } else if (match[4]) {
      item = document.createElement('strong');
      item.textContent = match[4];
    }
    parent.append(item ?? match[0]);
    offset = match.index + match[0].length;
  }
  parent.append(text.slice(offset));
}

export function markdown(body) {
  const root = document.createElement('div');
  root.className = 'markdown';
  let code = null;
  let list = null;
  let paragraph = null;

  for (const line of body.replace(/\r\n/g, '\n').split('\n')) {
    if (code) {
      if (/^`{3}\s*$/.test(line)) code = null;
      else code.append(line + '\n');
      continue;
    }
    const bullet = line.match(/^\s*([-*+]\s+|\d+\.\s+)(.*)$/);
    if (bullet) {
      paragraph = null;
      const tag = /^\d/.test(bullet[1]) ? 'ol' : 'ul';
      if (list?.localName !== tag) {
        list = document.createElement(tag);
        root.append(list);
      }
      const item = document.createElement('li');
      inline(item, bullet[2]);
      list.append(item);
      continue;
    }
    list = null;
    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (/^`{3}/.test(line)) {
      paragraph = null;
      const pre = document.createElement('pre');
      code = document.createElement('code');
      pre.append(code);
      root.append(pre);
    } else if (heading) {
      paragraph = null;
      const target = document.createElement(`h${Math.min(heading[1].length + 2, 6)}`);
      inline(target, heading[2]);
      root.append(target);
    } else if (!line.trim()) {
      paragraph = null;
    } else {
      if (!paragraph) {
        paragraph = document.createElement('p');
        root.append(paragraph);
      } else {
        paragraph.append(' ');
      }
      inline(paragraph, line);
    }
  }
  return root;
}
