---
title: 图 · GSH 抗氧化轴
type: 图
学科: [生物化学, 生理学]
created: 2026-12-11
updated: 2026-12-11
---

# 图 · GSH 抗氧化轴

一条跨科的因果链：糖代谢产 NADPH → 维持 GSH → 保护红细胞。取自第一章 p16、p30 的接口描述，PPP 本体待第五章。

```mermaid
flowchart LR
    G6P["葡萄糖-6-磷酸"] -->|"G6PD<br/>（限速酶）"| PPP["磷酸戊糖途径<br/>氧化阶段"]
    PPP -->|"产生"| NADPH["NADPH"]
    NADPH -->|"供氢给<br/>谷胱甘肽还原酶"| GSH["还原型谷胱甘肽 GSH<br/>Glu-Cys-Gly·有 —SH"]
    GSSG["氧化型 GSSG<br/>—S—S—"] -->|"被还原"| GSH
    GSH -->|"清除"| ROS["H₂O₂ / 脂质过氧化物"]
    ROS -->|"否则攻击"| MEM["红细胞膜<br/>脂质与膜蛋白"]
    MEM -->|"损伤"| HEMO["溶血"]

    G6PD -.->|"缺乏"| NADPH
    NADPH -.->|"不足"| GSH
    GSH -.->|"下降"| HEMO

    style GSH fill:#e8ffe8
    style HEMO fill:#ffe8e8
    style PPP fill:#fff4e8
```

## 读图要点

- **实线是正常通路，虚线是缺乏时的后果**。
- GSH 的肽键由谷氨酸 **γ-羧基** 形成，所以不被普通蛋白酶水解——这是它能当稳定还原剂的结构基础。
- **G6PD 是限速酶**：它一缺，整条链从源头断，所以蚕豆病表现为溶血而不是别的。
- PPP 本体（关键酶、基团转移）等第五章精读后再补，见 [[磷酸戊糖途径]]（stub）。

## 相关

- [[谷胱甘肽]]、[[磷酸戊糖途径]]、[[半胱氨酸]]、[[二硫键]]
- 跨科总览：[[MOC-跨学科线索]]
