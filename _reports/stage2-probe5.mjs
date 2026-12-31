import { readFileSync, readdirSync } from 'node:fs';
import { join, basename } from 'node:path';
const C = 'C:/Users/baima/Documents/study-wiki/content';
const CN = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
function cnNum(s) {
  if (/^\d+$/.test(s)) return parseInt(s, 10);
  if (s === '十') return 10;
  let m = s.match(/^十([一二三四五六七八九])$/); if (m) return 10 + CN[m[1]];
  m = s.match(/^([一二三四五六七八九])十$/); if (m) return CN[m[1]] * 10;
  m = s.match(/^([一二三四五六七八九])十([一二三四五六七八九])$/); if (m) return CN[m[1]] * 10 + CN[m[2]];
  return null;
}
function norm(v) {
  let s = String(v).trim().replace(/^"|"$/g, '').trim();
  if (s.includes('/')) s = basename(s).replace(/\.md$/, '');
  const video = /刘不言视频/.test(s);
  s = s.replace(/^(\d+\s*)?第\d+章\s*/, '');
  s = s.replace(/（教材精读）|（复习速览）|（刘不言视频）|（学习整理）|（视频视觉拆解）|（跨章总结）$/g, '').trim();
  let m = s.match(/^(\d+)\s*第[零一二三四五六七八九十百]+章\s*(.*)$/);
  if (m) return { num: parseInt(m[1], 10), title: m[2].trim(), video };
  m = s.match(/^第([零一二三四五六七八九十百]+)章\s*(.*)$/);
  if (m) return { num: cnNum(m[1]), title: m[2].trim(), video };
  return { num: null, title: s, video };
}
const d = join(C, '01_笔记/医学/药剂学/03_章节总结');
console.log('== 目标 titles ==');
for (const e of readdirSync(d)) if (e.endsWith('.md')) console.log('  ' + JSON.stringify(norm(basename(e, '.md'))));
console.log('== 5 张卡章值 norm ==');
for (const n of ['二甲基亚砜', '药剂学', '药物制剂', '药物剂型', '药物递送系统']) {
  const t = readFileSync(join(C, '01_笔记/医学/药剂学/04_名词', n + '.md'), 'utf8');
  const fm = t.match(/^---\n([\s\S]*?)\n---/);
  const ch = (fm[1].match(/^chapter:\s*(.+)$/m) || [])[1];
  console.log('  ' + n + ' raw=' + JSON.stringify(ch) + ' norm=' + JSON.stringify(norm(ch)));
}
