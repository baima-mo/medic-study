// wiki-comments-sel: 划词捕获+提交占位 —— 实际逻辑 Task 5 填充（计划 v3 L223-226）
// 本文件仅接线脚本链与 addCleanup 模式，保证 SPA 跳转不泄漏监听
document.addEventListener("nav", function () {
  const host = document.getElementById("wiki-comments")
  if (!host) return
  const onSel = function (): void {
    /* Task 5: 选区浮钮「评论划词」+ 气泡提交（sel_text/before/after/occurrence） */
  }
  document.addEventListener("selectionchange", onSel)
  window.addCleanup(function () {
    document.removeEventListener("selectionchange", onSel)
  })
})
