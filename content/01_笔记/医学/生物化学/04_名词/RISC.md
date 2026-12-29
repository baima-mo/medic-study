---
title: RISC
type: 名词概念
domain: 医学
subject_path: 01_笔记/医学/生物化学/04_名词
chapter: 17 第十七章 RNA的生物合成（教材精读）
textbook: 生物化学与分子生物学 第9版
source: 教材 p381；第二章 p49、p531
model: deepseek-chat
template_variant: 医学
created: 2026-12-20
updated: 2026-12-23
tags:
  - 名词
  - 生物化学
  - 细胞与分子
  - 结构
status: 完整
confidence: 0.8
en: RNA-induced silencing complex
category:
  - 细胞与分子
  - 结构
aliases:
  - RNA诱导沉默复合体
canonical: RISC
sources:
  - 教材
related:
  - siRNA
  - miRNA
  - Argonaute2
  - RNA干扰
---
# RISC

**English:** RNA-induced silencing complex

## 定义（一句话）
> [!info] 定义
> 由小RNA向导链与Argonaute家族蛋白组成的复合体，通过互补配对识别并沉默靶mRNA。

## 机制/本质
- Dicer将dsRNA切成约**22** nt双链，仅一条链被装入RISC，另一条被丢弃。
- 向导链与Argonaute结合，引导复合体与靶mRNA互补配对。
- 配对后Argonaute切割mRNA或阻断其翻译，实现RNA干扰。
- siRNA/miRNA走Ago/RISC通路，piRNA走Piwi/piRC通路，二者为不同复合体。

## 鉴别（医学段）
| 易混概念 | 区别 | 记忆钩 |
|---|---|---|
| [[piRNA]] | piRNA结合Piwi形成piRC，不走Ago/RISC通路。 | Piwi配piRNA |
| [[Dicer]] | Dicer负责切割dsRNA产生小RNA，RISC负责装载小RNA并沉默靶mRNA。 | Dicer切，RISC打 |

> [!warning] 易错混点
> 最常混的是RISC与piRC：RISC的核心是Argonaute家族，piRC的核心是Piwi，二者是表兄弟而非同一复合体。
