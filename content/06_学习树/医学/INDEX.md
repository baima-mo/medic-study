---
title: "名词库 · 数据库索引"
type: MOC
created: 2026-12-11
updated: 2026-12-20
---

# 名词库 · 数据库索引

> 名词卡 666 张（生物化学 482 / 生理学 129 / 药剂学 55）+ 跨学科概念卡 4 张，现居 `01_笔记/医学/<学科>/04_名词/`。Dataview 实时查询，新增自动纳入。

## 全部名词卡

```dataview
TABLE 学科 AS 学科, 状态, confidence AS 可信度
FROM "01_笔记/医学"
WHERE type = "名词"
SORT 学科 ASC, file.name ASC
```

## 跨学科概念卡

```dataview
LIST
FROM "06_学习树/医学/跨学科概念"
```

## 汇总入口

- [[学习区/06_学习树/医学/MOC|医学 · 总导航]] · [[MOC-跨学科线索|跨学科线索]]
- 学科 MOC：[[MOC-生物化学|MOC · 生物化学]] · [[MOC-生理学|MOC · 生理学]] · [[MOC-药剂学|MOC · 药剂学]]
- 字段约定见 [[学习区/06_学习树/医学/README]]
