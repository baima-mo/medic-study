import { readFileSync, writeFileSync } from 'node:fs';
const C = 'C:/Users/baima/Documents/study-wiki/content';
const pairs = [
  ['2026-12-20 刘不言p19 分子生物学基础①卡片', '刘不言p19 分子生物学基础①卡片'],
  ['2026-12-20 刘不言p20 基因诊疗与分子技术卡片', '刘不言p20 基因诊疗与分子技术卡片'],
  ['2026-12-20 刘不言p21 细胞信号转导卡片', '刘不言p21 细胞信号转导卡片'],
  ['2026-12-20 刘不言p22 血液生化与肝胆维生素卡片', '刘不言p22 血液生化与肝胆维生素卡片'],
  ['2026-11-21 生理学-甲状旁腺与钙磷调节', '生理学-甲状旁腺与钙磷调节'],
  ['2026-12-11 生理学绪论（本科教学 P1）', '生理学绪论（本科教学 P1）'],
];
let n = 0;
for (const f of ['06_学习树/医学/MOC-生物化学.md', '06_学习树/医学/MOC-生理学.md', '06_学习树/医学/MOC-药剂学.md', '06_学习树/医学/02_视频索引.md']) {
  let t = readFileSync(C + '/' + f, 'utf8'); const o = t;
  for (const [a, b] of pairs) { if (t.includes(a)) { t = t.split(a).join(b); n++; } }
  if (t !== o) writeFileSync(C + '/' + f, t);
}
console.log('fixed_occurrences=' + n);
