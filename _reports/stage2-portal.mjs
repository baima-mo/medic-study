import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';

const C = 'C:/Users/baima/Documents/study-wiki/content';
const STAMP = '2026-12-31';
const REP = [];

// —— 归一化 ——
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
  s = s.replace(/^(\d+\s*)?第\d+章\s*/, ''); // 剥 "4 第4章 " 双前缀
  s = s.replace(/（教材精读）|（复习速览）|（刘不言视频）|（学习整理）|（视频视觉拆解）|（跨章总结）$/g, '').trim();
  s = s.replace(/学习整理$/, '').trim(); // 药剂学目标卡尾缀无括号（如「绪论（第一章）学习整理」）
  let m = s.match(/^(\d+)\s*第[零一二三四五六七八九十百]+章\s*(.*)$/);
  if (m) return { num: parseInt(m[1], 10), title: m[2].trim(), video };
  m = s.match(/^第([零一二三四五六七八九十百]+)章\s*(.*)$/);
  if (m) return { num: cnNum(m[1]), title: m[2].trim(), video };
  return { num: null, title: s, video };
}

// —— 章节页目标（教材精读卡 / 学习整理卡）——
function listMd(d) { return readdirSync(d, { withFileTypes: true }).filter(e => e.isFile() && e.name.endsWith('.md')).map(e => join(d, e.name)).sort(); }
const targets = {};
function addTargets(sub, dir, video) {
  targets[sub] = targets[sub] || [];
  for (const f of listMd(dir)) {
    const { num, title } = norm(basename(f, '.md'));
    targets[sub].push({ num, title, video, file: f, rel: f.slice(C.length + 1).replace(/\\/g, '/') });
  }
}
addTargets('生理学', join(C, '01_笔记/医学/生理学/01_教材章节'), false);
addTargets('生物化学', join(C, '01_笔记/医学/生物化学/03_章节总结/教材'), false);
addTargets('生物化学', join(C, '01_笔记/医学/生物化学/03_章节总结/教材/视频'), true);
addTargets('药剂学', join(C, '01_笔记/医学/药剂学/03_章节总结'), false);

function matchTarget(sub, ch) {
  if (!ch || !ch.title || /^(未分章|未记录|跨章总结)$/.test(ch.title)) return null;
  const list = (targets[sub] || []).filter(t => t.video === ch.video); // 视频章值只挂视频卡，教材章值只挂教材卡
  const byTitle = list.filter(t => t.title && t.title === ch.title);
  if (byTitle.length === 1) return byTitle[0];
  if (ch.num != null) {
    const byNum = list.filter(t => t.num === ch.num);
    if (byNum.length === 1) return byNum[0];
    if (byNum.length > 1) {
      const base = ch.title.split('（')[0];
      const t2 = byNum.filter(t => t.title.startsWith(base) || base.startsWith(t.title.split('（')[0]));
      if (t2.length === 1) return t2[0];
      REP.push('AMBIG ' + sub + ' num=' + ch.num + ' title=' + ch.title + ' cands=' + byNum.map(t => basename(t.file)).join(' / '));
      return null;
    }
  }
  return null;
}

// —— 扫 04_名词，按 chapter 聚合到章节卡 ——
const agg = new Map(); // target.rel -> Set(词条 rel)
const stat = { cards: 0, matched: 0, skippedMeta: 0, unmatched: 0 };
for (const sub of ['生物化学', '生理学', '药剂学']) {
  const d = join(C, '01_笔记/医学', sub, '04_名词');
  for (const e of readdirSync(d, { withFileTypes: true })) {
    if (!e.isFile() || !e.name.endsWith('.md')) continue;
    stat.cards++;
    const t = readFileSync(join(d, e.name), 'utf8');
    const fm = t.match(/^---\n([\s\S]*?)\n---/);
    if (!fm) { stat.skippedMeta++; continue; }
    const chRaw = (fm[1].match(/^chapter:\s*(.+)$/m) || [])[1];
    if (!chRaw) { stat.skippedMeta++; continue; }
    const tgt = matchTarget(sub, norm(chRaw));
    const rel = ('01_笔记/医学/' + sub + '/04_名词/' + e.name).replace(/\\/g, '/');
    if (tgt) {
      if (!agg.has(tgt.rel)) agg.set(tgt.rel, new Set());
      agg.get(tgt.rel).add(rel);
      stat.matched++;
    } else { stat.unmatched++; }
  }
}

// —— 章节卡正文末尾追加「本章词条」聚合段（幂等：已有标记则跳过）——
const MARK = '<!-- stage2-portal ' + STAMP + ' -->';
let patched = 0, rePatched = 0;
for (const [rel, terms] of agg) {
  const f = join(C, rel);
  let t = readFileSync(f, 'utf8');
  // 剥掉本脚本此前注入的聚合段（幂等重跑：先清旧段再重注，保证词条集最新）
  const stripRe = /\n*---\n\n<!-- stage2-portal \d{4}-\d{2}-\d{2} -->\n## 本章词条[\s\S]*$/;
  const had = stripRe.test(t);
  if (had) t = t.replace(stripRe, '');
  const items = [...terms].sort().map(r => '- [[' + r + '|' + basename(r, '.md') + ']]');
  const sub = rel.includes('/生物化学/') ? '生物化学' : rel.includes('/生理学/') ? '生理学' : '药剂学';
  const sec = [
    '', '---', '', MARK,
    '## 本章词条（自动聚合）',
    '',
    '> 共 ' + items.length + ' 条，扫 04_名词 frontmatter `chapter` 字段聚合（' + STAMP + '）。源数据未归章的词条见 [[' + '06_学习树/医学/MOC-' + sub + '|学科 MOC]]。',
    '',
    ...items, '',
  ].join('\n');
  writeFileSync(f, t.replace(/\s*$/, '') + '\n' + sec);
  patched++;
  if (had) rePatched++;
}

// —— 全量明细落盘（每卡一行：学科/卡名/章值原文/归类）——
const detail = [];
for (const sub of ['生物化学', '生理学', '药剂学']) {
  const d = join(C, '01_笔记/医学', sub, '04_名词');
  for (const e of readdirSync(d, { withFileTypes: true })) {
    if (!e.isFile() || !e.name.endsWith('.md')) continue;
    const t = readFileSync(join(d, e.name), 'utf8');
    const fm = t.match(/^---\n([\s\S]*?)\n---/);
    const chRaw = fm ? (fm[1].match(/^chapter:\s*(.+)$/m) || [])[1] : null;
    if (!fm) { detail.push([sub, e.name, '', '无frontmatter']); continue; }
    if (!chRaw) { detail.push([sub, e.name, '', 'chapter缺省']); continue; }
    const n = norm(chRaw);
    if (!n.title || /^(未分章|未记录|跨章总结)$/.test(n.title)) { detail.push([sub, e.name, chRaw, '无章值(' + (n.title || '空') + ')']); continue; }
    if (matchTarget(sub, n)) detail.push([sub, e.name, chRaw, '已挂章']); 
    else detail.push([sub, e.name, chRaw, '章值无目标页']);
  }
}
writeFileSync('C:/Users/baima/Documents/study-wiki/_reports/stage2-unmatched.tsv', detail.map(r => r.join('\t')).join('\n') + '\n');
const byR = {};
for (const r of detail) byR[r[3]] = (byR[r[3]] || 0) + 1;
console.log('tsv_rows=' + detail.length + ' byReason=' + JSON.stringify(byR));
writeFileSync('C:/Users/baima/Documents/study-wiki/_reports/stage2-portal-log.txt',
  'stat=' + JSON.stringify(stat) + '\npatched=' + patched + ' rePatched=' + rePatched +
  '\naggTargets=' + agg.size + '\ntsv_rows=' + detail.length + ' byReason=' + JSON.stringify(byR) +
  '\nAMBIG/notes:\n' + REP.join('\n') + '\n');

console.log('stat=' + JSON.stringify(stat));
console.log('patched=' + patched + ' rePatched=' + rePatched + ' aggTargets=' + agg.size);
