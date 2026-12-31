import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';

const C = 'C:/Users/baima/Documents/study-wiki/content';
const files = [];
(function walk(d) { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.md')) files.push(p); } })(C);

const counts = { rel: 0, mat: 0, jie: 0, alias: 0, idx: 0, moc: 0 };
const touched = new Set();

// E: 空别名 [[x|]] 补词表（aliases 优先，aliases 空或与 title 相同用 en；分子伴娘为错体用 en）
const aliasMap = {
  '兴奋性突触后电位': 'EPSP', '抑制性突触后电位': 'IPSP', '长时程增强': '长时程增强效应',
  '甲状旁腺激素': '甲状旁腺素', '小终板电位': '微终板电位', '自动节律性': '自律性',
  '胃饥饿素': '生长激素释放肽', '肾小球滤过率': 'GFR', '抗利尿激素': '血管升压素',
  '横管': 'T管', '分子伴侣': 'Molecular Chaperone',
};

for (const f of files) {
  let t = readFileSync(f, 'utf8');
  const orig = t;

  // 甲状旁腺视频笔记里的裸 [[sheet-06.png]] 先定向归位
  t = t.replace('![[sheet-06.png]]', '`04_素材/2026-11-21-内分泌第四节-甲状旁腺/sheet-06.png（素材原件已归档删除）`');

  // A: ../../../ 相对链 → 全库绝对（01_笔记/医学/…），剥 .md 后缀，保留别名
  t = t.replace(/\[\[\.\.\/\.\.\/\.\.\/([^\]|#]+?)(?:\.md)?(\|([^\]]*))?\]\]/g, (m, p1, _p2, p3) => {
    counts.rel++;
    return '[[01_笔记/医学/' + p1 + (p3 ? '|' + p3 : '') + ']]';
  });

  // B: 04_素材 链接/嵌入 → 文本标注（素材原件已归档删除，不硬造目标）
  t = t.replace(/(!?)\[\[((?:学习区\/)?04_素材\/[^\]|#]+?)((?:\|[^\]]*)?)\]\]/g, (m, _bang, p2) => {
    counts.mat++;
    const p = p2.replace(/^学习区\//, '');
    return '`' + p + '（素材原件已归档删除 2026-12-20）`';
  });

  // C: 03_交接/README（content 内无此路径）→ 名词库约定页
  t = t.split('[[学习区/03_交接/README]]').join('[[06_学习树/医学/README|名词库约定]]');
  t = t.split('[[学习区/03_交接/README|').join('[[06_学习树/医学/README|');
  if (t !== orig) counts.jie++;

  // E: 空别名补词
  for (const [name, label] of Object.entries(aliasMap)) {
    const re = new RegExp('\\[\\[' + name + '\\|\\]\\]', 'g');
    t = t.replace(re, () => { counts.alias++; return '[[' + name + '|' + label + ']]'; });
  }

  if (t !== orig) { writeFileSync(f, t); touched.add(f.slice(C.length + 1)); }
}

// D: index.md 定点修链
const idxPath = join(C, 'index.md');
let idx = readFileSync(idxPath, 'utf8');
const idxJobs = [
  ['[[06_学习树]] —— 按树形路线推进复习', '[[06_学习树/医学/MOC|06_学习树 · 医学]] —— 按树形路线推进复习'],
  ['[[01_笔记]] —— 教材精读、视频笔记、章节总结、错题与题目解析', '[[06_学习树/医学/MOC-生理学|生理学]] · [[06_学习树/医学/MOC-生物化学|生物化学]] · [[06_学习树/医学/MOC-药剂学|药剂学]] —— 教材精读、视频笔记、章节总结、错题与题目解析'],
  ['[[06_学习树]] —— 学习路线与知识树', '[[06_学习树/医学/MOC|06_学习树 · 医学]] —— 学习路线与知识树'],
  ['[[01_笔记/医学/生理学/03_章节总结/复习/反馈系统总览（跨章总结）|反馈系统]]', '[[01_笔记/医学/生理学/03_章节总结/复习/反馈总览（跨章总结）|反馈系统]]'],
  ['- 02_模板 为写作模板，不对外展示', '- 写作模板与工具类笔记已移出发布区（仓库 `_excluded/`，2026-12-31）'],
];
for (const [a, b] of idxJobs) if (idx.includes(a)) { idx = idx.split(a).join(b); counts.idx++; }
writeFileSync(idxPath, idx);

// G: 08_索引/索引.md 其它库措辞
const syp = join(C, '06_学习树/医学/08_索引/索引.md');
let sypT = readFileSync(syp, 'utf8');
sypT = sypT.split('- `01_笔记/书籍/`（电子书笔记）· `01_笔记/工具/`（工具类）').join('- 书籍/工具类笔记已移出发布区（仓库 `_excluded/`，2026-12-31）');
writeFileSync(syp, sypT);

// F: MOC 三页增补聚合段 + FM 落位修正
function listMd(dir) { if (!existsSync(dir)) return []; return readdirSync(dir, { withFileTypes: true }).filter(e => e.isFile() && e.name.endsWith('.md')).map(e => join(dir, e.name)).sort(); }
function shortLabel(p) { return basename(p, '.md').replace(/（教材精读）$/, '').replace(/（复习速览）$/, '').replace(/（视频视觉拆解）$/, '（视觉拆解）').replace(/-医考帮抽卷$/, ' · 抽卷'); }
function linkOf(p) { return '[[' + p.slice(C.length + 1).replace(/\\/g, '/') + '|' + shortLabel(p) + ']]'; }

function patchMoc(name, subject, sections) {
  const p = join(C, '06_学习树/医学', name);
  let t = readFileSync(p, 'utf8');
  t = t.replace(/subject_path: [^\n]+/, 'subject_path: 06_学习树/医学');
  t = t.replace(/updated: [^\n]+/, 'updated: 2026-12-31');
  t += '\n' + sections.join('\n') + '\n';
  writeFileSync(p, t);
  counts.moc++;
}

const subj = s => join(C, '01_笔记/医学', s);

// 生物化学
{
  const jd = join(subj('生物化学'), '03_章节总结/教材');
  const sec = [
    '',
    '---',
    '',
    '## 章节导航（教材精读，居 03_章节总结/教材/）',
    '',
    '- [[' + '01_笔记/医学/生物化学/03_章节总结/INDEX' + '|章节总结 INDEX]] · [[' + '01_笔记/医学/生物化学/03_章节总结/代谢考点串联（关键酶与调节）' + '|代谢考点串联]]',
    ...listMd(jd).map(p => '- ' + linkOf(p)),
    '',
    '> 另有 `03_章节总结/教材/视频/` 刘不言视频章节卡 10 份（旧章节卡，未迁移）。',
    '',
    '## 复习速览（03_章节总结/复习/）',
    '',
    ...listMd(join(subj('生物化学'), '03_章节总结/复习')).map(p => '- ' + linkOf(p)),
    '',
    '## 视频笔记与题目',
    '',
    ...listMd(join(subj('生物化学'), '02_视频笔记')).map(p => '- ' + linkOf(p)),
    ...listMd(join(subj('生物化学'), '05_题目')).map(p => '- ' + linkOf(p)),
    '',
    '## 学科件',
    '',
    '- [[' + '01_笔记/医学/生物化学/_学科索引' + '|生物化学 · 学科索引]] · [[' + '06_学习树/医学/02_视频索引' + '|视频笔记索引]] · [[' + '06_学习树/医学/MOC-跨学科线索' + '|跨学科线索]]',
  ];
  patchMoc('MOC-生物化学.md', '生物化学', sec);
}
// 生理学（教材精读导航已有，只补总结/视频/题目/学科件）
{
  const sec = [
    '',
    '---',
    '',
    '## 章节总结与跨章总览',
    '',
    '- [[' + '01_笔记/医学/生理学/03_章节总结/INDEX' + '|生理学章节总结 INDEX]]',
    ...listMd(join(subj('生理学'), '03_章节总结/复习')).map(p => '- ' + linkOf(p)),
    '',
    '## 视频笔记与题目',
    '',
    ...listMd(join(subj('生理学'), '02_视频笔记')).map(p => '- ' + linkOf(p)),
    ...listMd(join(subj('生理学'), '05_题目')).map(p => '- ' + linkOf(p)),
    '',
    '## 学科件',
    '',
    '- [[' + '01_笔记/医学/生理学/_学科索引' + '|生理学 · 学科索引]] · [[' + '06_学习树/医学/02_视频索引' + '|视频笔记索引]] · [[' + '06_学习树/医学/MOC-跨学科线索' + '|跨学科线索]]',
  ];
  patchMoc('MOC-生理学.md', '生理学', sec);
}
// 药剂学
{
  const idxFiles = listMd(join(subj('药剂学'), '03_章节总结')).filter(p => !/INDEX|_章节清单/.test(basename(p)));
  const sec = [
    '',
    '---',
    '',
    '## 章节学习整理（03_章节总结/）',
    '',
    '- [[' + '01_笔记/医学/药剂学/03_章节总结/INDEX' + '|章节总结 INDEX]] · [[' + '01_笔记/医学/药剂学/03_章节总结/_章节清单' + '|章节清单]]',
    ...idxFiles.map(p => '- ' + linkOf(p)),
    '',
    '## 学科件',
    '',
    '- [[' + '01_笔记/医学/药剂学/_学科索引' + '|药剂学 · 学科索引]] · [[' + '06_学习树/医学/02_视频索引' + '|视频笔记索引]] · [[' + '06_学习树/医学/MOC-跨学科线索' + '|跨学科线索]]',
  ];
  patchMoc('MOC-药剂学.md', '药剂学', sec);
}

console.log('counts=' + JSON.stringify(counts));
console.log('touched_files=' + touched.size);
for (const f of [...touched].sort()) console.log('  ' + f);

// 残留自检
const resid = [];
for (const f of files) {
  const t = readFileSync(f, 'utf8');
  for (const m of t.matchAll(/\[\[([^\]]+)\]\]/g)) {
    const raw = m[1];
    if (raw.includes('../') || raw.includes('04_素材') || raw.endsWith('|') || raw.includes('03_交接') || raw === '06_学习树' || raw === '01_笔记' || raw.startsWith('01_笔记/医学/生理学/03_章节总结/复习/反馈系统总览')) resid.push(f.slice(C.length + 1) + ' → [[' + raw + ']]');
  }
}
console.log('residual=' + resid.length);
for (const r of resid) console.log('  RESID ' + r);
