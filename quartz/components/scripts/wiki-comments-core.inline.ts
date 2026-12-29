// wiki-comments-core: window.__wikiI 状态 + api() + nav 接线（计划 v3 L153/L217）
// 接口：window.__wikiI = { me, slug, comments, api(path, init) }
const wikiWin = window as any
wikiWin.__wikiI = {
  me: null,
  slug: "",
  comments: true,
  api: async function (path: string, init?: RequestInit): Promise<any> {
    try {
      const res = await fetch("/api" + path, {
        credentials: "same-origin",
        ...init,
        headers: init && init.body ? { "Content-Type": "application/json" } : undefined,
      })
      const data = await res.json().catch(function () {
        return {}
      })
      return { ok: res.ok, status: res.status, data: data }
    } catch (e) {
      return { ok: false, status: 0, data: {} }
    }
  },
  renderList: null,
}

document.addEventListener("nav", async function () {
  const host = document.getElementById("wiki-comments")
  if (!host) return
  wikiWin.__wikiI.slug = host.dataset.slug || ""
  // SPA 防串页：换页即清上一页数据（addCleanup 语义，计划 L279 泄漏红线）
  window.addCleanup(function () {
    wikiWin.__wikiI.commentsData = null
  })
  const meRes = await wikiWin.__wikiI.api("/auth/me")
  wikiWin.__wikiI.me = (meRes.data && (meRes.data.me || meRes.data.user)) || null
  const cRes = await wikiWin.__wikiI.api(
    "/comments?path=" + encodeURIComponent(wikiWin.__wikiI.slug) + "&limit=200",
  )
  wikiWin.__wikiI.commentsData = cRes.ok
    ? cRes.data
    : { me: null, page: { likes: 0, liked_by_me: false }, comments: [] }
  if (typeof wikiWin.__wikiI.renderList === "function") {
    wikiWin.__wikiI.renderList()
  }
})
