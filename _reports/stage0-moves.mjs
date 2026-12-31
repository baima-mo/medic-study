import { renameSync, mkdirSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';

const W = 'C:/Users/baima/Documents/study-wiki';
const C = W + '/content';
const E = W + '/_excluded';

function mv(a, b) {
  if (!existsSync(a)) { console.log('SKIP(missing) ' + a); return false; }
  if (existsSync(b)) { console.log('SKIP(exists)  ' + b); return false; }
  mkdirSync(b.slice(0, b.lastIndexOf('/')), { recursive: true });
  renameSync(a, b);
  console.log('MV ' + a.slice(W.length + 1) + '  ->  ' + b.slice(W.length + 1));
  return true;
}

const jobs = [
  // 阶段0-1：非读者目录移出发布区
  [C + '/02_模板', E + '/02_模板'],
  [C + '/01_笔记/工具', E + '/01_笔记/工具'],
  [C + '/01_笔记/书籍', E + '/01_笔记/书籍'],
  // 阶段0-2：视频拆解并入对应学科 02_视频笔记（无重名冲突，直移）
  [C + '/01_笔记/医学/生理学/02_视频拆解/甲状旁腺与钙磷调节（视频视觉拆解）.md', C + '/01_笔记/医学/生理学/02_视频笔记/甲状旁腺与钙磷调节（视频视觉拆解）.md'],
  [C + '/01_笔记/医学/生物化学/02_视频拆解/分子生物学基础·基因表达调控与基因工程（视频视觉拆解）.md', C + '/01_笔记/医学/生物化学/02_视频笔记/分子生物学基础·基因表达调控与基因工程（视频视觉拆解）.md'],
  [C + '/01_笔记/医学/生物化学/02_视频拆解/酶的动力学与调节（视频视觉拆解）.md', C + '/01_笔记/医学/生物化学/02_视频笔记/酶的动力学与调节（视频视觉拆解）.md'],
  // 空拆解目录壳移入暂存区
  [C + '/01_笔记/医学/生理学/02_视频拆解', E + '/01_笔记/医学/生理学/02_视频拆解'],
  [C + '/01_笔记/医学/生物化学/02_视频拆解', E + '/01_笔记/医学/生物化学/02_视频拆解'],
  // 阶段1-3：MOC 三页迁到 06_学习树/医学/（MOC.md 期望的位置）
  [C + '/01_笔记/医学/生物化学/04_名词/MOC-生物化学.md', C + '/06_学习树/医学/MOC-生物化学.md'],
  [C + '/01_笔记/医学/生理学/04_名词/MOC-生理学.md', C + '/06_学习树/医学/MOC-生理学.md'],
  [C + '/01_笔记/医学/药剂学/04_名词/MOC-药剂学.md', C + '/06_学习树/医学/MOC-药剂学.md'],
  // 本会话闸探针残件归置（不删除，只移走）
  [W + '/_lab', E + '/_lab-probe'],
];

let n = 0;
for (const [a, b] of jobs) if (mv(a, b)) n++;
console.log('moved_total=' + n);

// 暂存全部变更，git 自动识别 rename
execSync('git add -A', { cwd: W });
const st = execSync('git status --short', { cwd: W, encoding: 'utf8' });
const lines = st.split('\n').filter(Boolean);
const renames = lines.filter(l => l.startsWith('R'));
console.log('status_lines=' + lines.length + ' renames=' + renames.length);
console.log('non-R:');
for (const l of lines.filter(l => !l.startsWith('R'))) console.log('  ' + l);
