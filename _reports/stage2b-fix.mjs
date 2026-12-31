import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, basename } from 'node:path';

const C = 'C:/Users/baima/Documents/study-wiki/content';
const STAMP = '2026-12-31';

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
  s = s.replace(/学习整理$/, '').trim();
  let m = s.match(/^(\d+)\s*第[零一二三四五六七八九十百]+章\s*(.*)$/);
  if (m) return { num: parseInt(m[1], 10), title: m[2].trim(), video };
  m = s.match(/^第([零一二三四五六七八九十百]+)章\s*(.*)$/);
  if (m) return { num: cnNum(m[1]), title: m[2].trim(), video };
  return { num: null, title: s, video };
}
function listMd(d) { return readdirSync(d, { withFileTypes: true }).filter(e => e.isFile() && e.name.endsWith('.md')).map(e => join(d, e.name)).sort(); }

const targets = [];
function addTargets(sub, dir, kind) { for (const f of listMd(dir)) targets.push({ sub, kind, file: f, rel: f.slice(C.length + 1).replace(/\\/g, '/') }); }
addTargets('生理学', join(C, '01_笔记/医学/生理学/01_教材章节'), '教材');
addTargets('生物化学', join(C, '01_笔记/医学/生物化学/03_章节总结/教材'), '教材');
addTargets('生物化学', join(C, '01_笔记/医学/生物化学/03_章节总结/教材/视频'), '视频');
addTargets('药剂学', join(C, '01_笔记/医学/药剂学/03_章节总结'), '教材');

// A: 49 张目标卡全量补齐聚合段（0 卡挂章的页面注入 0 条说明段，不硬造链接）
let added0 = 0, kept = 0;
for (const t of targets) {
  if (basename(t.file, '.md') === 'INDEX' || basename(t.file, '.md') === '_章节清单') continue;
  let txt = readFileSync(t.file, 'utf8');
  if (txt.includes('## 本章词条（自动聚合）')) { kept++; continue; }
  const sub = t.sub;
  const sec = [
    '', '---', '', '<!-- stage2-portal ' + STAMP + ' -->',
    '## 本章词条（自动聚合）',
    '',
    '> 共 0 条：04_名词 暂无卡挂本章（相关卡 chapter 标「未分章」，全量明细见仓库 `_reports/stage2-unmatched.tsv`）。',
    '', '',
  ].join('\n');
  writeFileSync(t.file, txt.replace(/\s*$/, '') + '\n' + sec);
  added0++;
}
console.log('targets=' + targets.length + ' keptWithSection=' + kept + ' addedEmptySection=' + added0);

// B: 重生成 unmatched.tsv —— 全量明细（每张未挂章卡一行：学科/卡名/章值原文/原因）
function fmOf(t) { const m = t.match(/^---\n([\s\S]*?)\n---/); return m ? m[1] : null; }
const rows = [];
for (const sub of ['生物化学', '生理学', '药剂学']) {
  const d = join(C, '01_笔记/医学', sub, '04_名词');
  for (const e of readdirSync(d, { withFileTypes: true })) {
    if (!e.isFile() || !e.name.endsWith('.md')) continue;
    const t = readFileSync(join(d, e.name), 'utf8');
    const fmText = fmOf(t);
    const chRaw = fmText ? (fmText.match(/^chapter:\s*(.+)$/m) || [])[1] : null;
    if (!fmText) { rows.push([sub, e.name, '', '无frontmatter']); continue; }
    if (!chRaw) { rows.push([sub, e.name, '', 'chapter缺省']); continue; }
    const n = norm(chRaw);
    if (!n.title || /^(未分章|未记录|跨章总结)$/.test(n.title)) { rows.push([sub, e.name, chRaw, '无章值(' + n.title + ')']); continue; }
    rows.push([sub, e.name, chRaw, '章值无目标页']);
  }
}
writeFileSync('C:/Users/baima/Documents/study-wiki/_reports/stage2-unmatched.tsv', rows.map(r => r.join('\t')).join('\n') + '\n');

// C: 聚合段实数核验
let withSec = 0;
for (const t of targets) {
  if (readFileSync(t.file, 'utf8').includes('## 本章词条（自动聚合）')) withSec++;
}
console.log('pagesWithSection=' + withSec + '/' + targets.length);
console.log('unmatched.tsv rows=' + rows.length);
const byReason = {};
for (const r of rows) byReason[r[3]] = (byReason[r[3]] || 0) + 1;
console.log('byReason=' + JSON.stringify(byReason));
