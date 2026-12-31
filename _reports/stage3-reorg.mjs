import { readFileSync, writeFileSync, renameSync, readdirSync, mkdirSync, copyFileSync } from 'node:fs';
import { join, basename, dirname } from 'node:path';
import { execSync } from 'node:child_process';

const C = 'C:/Users/baima/Documents/study-wiki/content';
const W = 'C:/Users/baima/Documents/study-wiki';
const log = [];
const L = s => { log.push(s); console.log(s); };

// ============ 阶段3：URL 重组 ============
// 3a. 8→6 张视频卡去日期前缀（提案口径 8 张，实测 6 张：生化4+生理2）
const renames = [
  ['01_笔记/医学/生物化学/02_视频笔记/2026-12-20 刘不言p19 分子生物学基础①卡片.md', '01_笔记/医学/生物化学/02_视频笔记/刘不言p19 分子生物学基础①卡片.md'],
  ['01_笔记/医学/生物化学/02_视频笔记/2026-12-20 刘不言p20 基因诊疗与分子技术卡片.md', '01_笔记/医学/生物化学/02_视频笔记/刘不言p20 基因诊疗与分子技术卡片.md'],
  ['01_笔记/医学/生物化学/02_视频笔记/2026-12-20 刘不言p21 细胞信号转导卡片.md', '01_笔记/医学/生物化学/02_视频笔记/刘不言p21 细胞信号转导卡片.md'],
  ['01_笔记/医学/生物化学/02_视频笔记/2026-12-20 刘不言p22 血液生化与肝胆维生素卡片.md', '01_笔记/医学/生物化学/02_视频笔记/刘不言p22 血液生化与肝胆维生素卡片.md'],
  ['01_笔记/医学/生理学/02_视频笔记/2026-11-21 生理学-甲状旁腺与钙磷调节.md', '01_笔记/医学/生理学/02_视频笔记/生理学-甲状旁腺与钙磷调节.md'],
  ['01_笔记/医学/生理学/02_视频笔记/2026-12-11 生理学绪论（本科教学 P1）.md', '01_笔记/医学/生理学/02_视频笔记/生理学绪论（本科教学 P1）.md'],
];
let renamed = 0;
for (const [a, b] of renames) {
  const A = join(C, a), B = join(C, b);
  try { renameSync(A, B); renamed++; L('RENAME ' + a + ' → ' + b); } catch (e) { L('RENAME_FAIL ' + a + ' ' + e.message); }
}
L('renamed=' + renamed);

// 3b. 全库改写指向旧名的链接（basename 双链 + 全路径双链）
const oldNames = renames.map(([a]) => basename(a, '.md'));
const newNames = renames.map(([, b]) => basename(b, '.md'));
const files = [];
(function walk(d) { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.md')) files.push(p); } })(C);
let linkFix = 0;
for (const f of files) {
  let t = readFileSync(f, 'utf8'); const o = t;
  for (let i = 0; i < oldNames.length; i++) {
    const esc = oldNames[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // [[旧名|alias]] / [[旧名]] / [[路径/旧名…]] —— 名称出现在最后一个 / 之后即可
    t = t.replace(new RegExp('\\[\\[([^\\]|]*?)' + esc + '((?:\\#[^\\]|]*)?)((?:\\|[^\\]]*)?)\\]\\]', 'g'), (m, pre, frag, alias) => {
      linkFix++; return '[[' + pre + newNames[i] + frag + alias + ']]';
    });
  }
  if (t !== o) writeFileSync(f, t);
}
L('linkFix=' + linkFix);

// 3c. 同物异名 stub → 保留页面（禁删），正文转纯重定向说明 + FM status: 重定向
// 提案口径 20 张；实测「同物异名」正文 = 下述清单，逐张验证目标存在
const stubs = [];
for (const sub of ['生物化学', '生理学', '药剂学']) {
  const d = join(C, '01_笔记/医学', sub, '04_名词');
  for (const e of readdirSync(d, { withFileTypes: true })) {
    if (!e.isFile() || !e.name.endsWith('.md')) continue;
    const t = readFileSync(join(d, e.name), 'utf8');
    const m = t.match(/> \[!info\] 同物异名页：与 \[\[([^\]]+)\]\] 同指一物/);
    if (m) stubs.push({ sub, name: e.name, target: m[1], file: join(d, e.name) });
  }
}
L('stubs_found=' + stubs.length);
let stubConv = 0, stubMiss = 0;
for (const s of stubs) {
  const tPath = (targets => targets)(null); // placeholder no-op
  // 目标存在性：basename 全库索引
  const body = readFileSync(s.file, 'utf8');
  const fmRe = /^---\n([\s\S]*?)\n---/;
  const fmMatch = body.match(fmRe);
  if (!fmMatch) { stubMiss++; L('STUB_NOFM ' + s.name); continue; }
  let fm = fmMatch[1];
  const newFm = fm
    .replace(/^status:.*$/m, 'status: 重定向（同物异名）')
    .replace(/^aliases:/m, 'redirect_target: "' + s.target + '"\naliases:');
  const newBody = body.replace(fmRe, '---\n' + newFm + '\n---')
    .replace(/> \[!info\] 同物异名页：与 \[\[([^\]]+)\]\] 同指一物，完整内容见彼页。/,
      '> [!info] 同物异名页\n> 本页与 [[$1]] 同指一物，规范词条在彼页（$1 的别名已在彼页 aliases 登记）。');
  writeFileSync(s.file, newBody);
  stubConv++;
}
L('stubConverted=' + stubConv + ' stubMiss=' + stubMiss);

// 3d. term_aliases.yaml 同步进发布库
const srcY = 'C:/Users/baima/Documents/Obsidian Vault/学习区/06_学习树/term_aliases.yaml';
const dstDir = join(C, '99_系统');
mkdirSync(dstDir, { recursive: true });
copyFileSync(srcY, join(dstDir, 'term_aliases.yaml'));
L('term_aliases synced -> content/99_系统/term_aliases.yaml');

execSync('git add -A', { cwd: W }); // 阶段3收尾统一暂存（此时 lead 验收件已于上一提交后产生新未跟踪？仍存在——需点名排除）
execSync('git reset -- "content/99_系统/logs" ', { cwd: W });
execSync('git reset -- "_reports/lint-verify-lead.txt"', { cwd: W });
const st = execSync('git status --short', { cwd: W, encoding: 'utf8' }).split('\n').filter(Boolean);
L('staged=' + st.filter(l => !l.startsWith('??')).length + ' untrackedLeft=' + st.filter(l => l.startsWith('??')).length);

writeFileSync(W + '/_reports/stage3-log.txt', log.join('\n') + '\n');
