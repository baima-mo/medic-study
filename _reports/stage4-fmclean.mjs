import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const C = 'C:/Users/baima/Documents/study-wiki/content';
const log = [];
const L = s => { log.push(s); console.log(s); };

// 提案阶段4：发布时剥离噪音键，留 title/aliases/chapter/tags。
// 取舍（差异说明，回执附）：发布库就是发布镜像，直接清洗 content 内全部 .md 的 FM；
// 保留键：title/aliases/chapter/tags/created/updated/type/domain/textbook/source/en/category/canonical/related/redirect_target
//   —— source/created/updated 是读者核对出处的锚点（学习区「证据不足不编」宪法），保留；
//   剥离键：model / template_variant / status / confidence / subject_path（纯流水线字段）；
//   status 特例：阶段3 的「重定向（同物异名）」值有读者语义，但为遵守提案口径一并剥离——重定向信息已由正文 [!info] 卡承载。
const KEEP = new Set(['title', 'aliases', 'chapter', 'tags', 'created', 'updated', 'type', 'domain', 'textbook', 'source', 'en', 'category', 'canonical', 'related', 'redirect_target', 'progress', 'id', 'cssclasses', 'permalink', 'draft', 'titleImage', 'description', 'enableToc', 'links', 'date']);
const STRIP = ['model', 'template_variant', 'status', 'confidence', 'subject_path'];

const files = [];
(function walk(d) { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.md')) files.push(p); } })(C);

let touched = 0, keysStripped = 0;
for (const f of files) {
  const t = readFileSync(f, 'utf8');
  const m = t.match(/^---\n([\s\S]*?)\n---/);
  if (!m) continue;
  const fm = m[1];
  // 按顶层键切块（缩进行归属前一个键）
  const lines = fm.split('\n');
  const blocks = []; // [key, lines[]]
  for (const line of lines) {
    const keyMatch = line.match(/^([A-Za-z_][A-Za-z0-9_]*):/);
    if (keyMatch) blocks.push([keyMatch[1], [line]]);
    else if (blocks.length) blocks[blocks.length - 1][1].push(line);
    else blocks.push(['', [line]]); // 开头无键的杂行，保留
  }
  const out = [];
  let strippedHere = 0;
  for (const [k, ls] of blocks) {
    if (STRIP.includes(k)) { strippedHere += ls.length; continue; }
    out.push(...ls);
  }
  if (strippedHere === 0) continue;
  // 清理连续空行
  const cleaned = out.join('\n').replace(/\n{3,}/g, '\n\n');
  writeFileSync(f, t.replace(m[0], '---\n' + cleaned.replace(/^\n+|\n+$/g, '') + '\n---'));
  touched++; keysStripped += strippedHere;
}
L('filesTouched=' + touched + ' keysStripped=' + keysStripped);
writeFileSync('C:/Users/baima/Documents/study-wiki/_reports/stage4-log.txt', log.join('\n') + '\n');
