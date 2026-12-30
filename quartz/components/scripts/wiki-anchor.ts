// wiki-anchor: 划词锚定重放纯函数（Task 6 四级降级，spec=plan-2026-12-30.md L228-230）
// 无 DOM 依赖：blocks = 正文块 textContent 数组（article 内 p/li/h1-h6/blockquote/pre/td 顺序）
// 四级语义（b132 设计）：T1 prefix+text+suffix 连续命中（全空上下文按 occurrence 定位亦视为原样 T1）
//   T2 text 第 occurrence 次出现（前后文变）；T3 text 变但 prefix+suffix 相邻夹逼；T4 失效（整段删/越界）
export interface SelAnchor {
  text: string
  prefix: string
  suffix: string
  paraIndex: number
  occurrence: number
}

export interface LocateResult {
  tier: 1 | 2 | 3 | 4
  blockIndex: number
  start: number
  end: number
}

/** 在 hay 里找 needle 的第 n（1-based）次出现；n 超出实际次数则宽容取最后一次 */
function nthIndexOf(hay: string, needle: string, n: number): number {
  if (!needle) return -1
  let count = 0
  let last = -1
  let from = 0
  for (;;) {
    const i = hay.indexOf(needle, from)
    if (i < 0) break
    count++
    last = i
    if (count === n) return i
    from = i + needle.length
  }
  return count > 0 ? last : -1
}

export function locateSelection(blocks: string[], sel: SelAnchor): LocateResult {
  const p = sel.paraIndex
  const block = p >= 0 && p < blocks.length ? blocks[p] : null
  if (block == null) return { tier: 4, blockIndex: -1, start: -1, end: -1 }

  // T1/T2：按 occurrence 定位原词
  const at = nthIndexOf(block, sel.text, sel.occurrence)
  if (at >= 0) {
    const preOK =
      sel.prefix === "" ||
      (at >= sel.prefix.length && block.startsWith(sel.prefix, at - sel.prefix.length))
    const sufOK = sel.suffix === "" || block.startsWith(sel.suffix, at + sel.text.length)
    const tier: 1 | 2 = preOK && sufOK ? 1 : 2
    return { tier, blockIndex: p, start: at, end: at + sel.text.length }
  }

  // T3：原词没了但 prefix+suffix 仍在且相邻夹逼（夹逼长度 ≤ 原词长 + 20 容差）
  if (sel.prefix && sel.suffix) {
    const idxP = block.indexOf(sel.prefix)
    if (idxP >= 0) {
      const after = idxP + sel.prefix.length
      const idxS = block.indexOf(sel.suffix, after)
      if (idxS >= after && idxS - after <= sel.text.length + 20) {
        return { tier: 3, blockIndex: p, start: after, end: idxS }
      }
    }
  }

  return { tier: 4, blockIndex: -1, start: -1, end: -1 }
}
