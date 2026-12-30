// wiki-comments-all: core+list+sel 三合一
// 病根：joinScripts 对三个单元分别包 IIFE 再一次 esbuild minify，跨 IIFE 符号处理不稳定，
// 实测 renderList 函数体被整体丢弃、挂载行右侧被替换为 sel 单元的 showSelButton（bundle 实证）。
// 三单元合并为单文件单作用域，顶层名已核对无冲突（core:wikiWin / list:wl,wEl,errMsg,fmtTime,renderList,renderComment,toggleCommentLike,togglePageLike,reload / sel:ws,SEL_MAX,ANCHOR,sEl,blockAncestor,nodeOffsetIn,extractAnchor,hidePopups,openBubble,showSelButton）。
import { locateSelection } from "./wiki-anchor"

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
  try {
    if (typeof wikiWin.__wikiI.renderList === "function") {
      wikiWin.__wikiI.renderList()
    }
  } catch (e) {
    console.warn("[wiki-interactions] renderList error", e)
  }
})

// wiki-comments-list: 评论渲染/发评/楼中楼/页面与评论点赞/登录注册登出
// XSS 防线（计划 L304/L219）：全部 createElement + textContent，禁止 innerHTML 赋值
const wl = window as any

function wEl(tag: string, cls?: string, text?: string | null): HTMLElement {
  const el = document.createElement(tag)
  if (cls) el.className = cls
  if (text != null) el.textContent = text
  return el
}

function errMsg(r: any, fallback: string): string {
  return (r && r.data && r.data.error && r.data.error.message) || fallback
}

function fmtTime(ms: number): string {
  try {
    return new Date(ms).toLocaleString("zh-CN", { hour12: false })
  } catch (e) {
    return ""
  }
}

function renderList(): void {
  const host = document.getElementById("wiki-comments")
  if (!host) return
  const W = wl.__wikiI
  const d = W.commentsData || { me: null, page: { likes: 0, liked_by_me: false }, comments: [] }
  const me = W.me
  const comments: any[] = d.comments || []
  host.replaceChildren() // SPA 唯一实例：整体重建，防重复挂载

  // 标题行 + 页面点赞
  const head = wEl("div", "wiki-c-head")
  const title = wEl("h3", "wiki-c-title", "评论")
  title.appendChild(wEl("span", "wiki-c-count", String(comments.length)))
  head.appendChild(title)
  const likeBtn = wEl(
    "button",
    "wiki-c-page-like" + (d.page && d.page.liked_by_me ? " is-liked" : ""),
    (d.page && d.page.liked_by_me ? "♥ " : "♡ ") + ((d.page && d.page.likes) || 0),
  ) as HTMLButtonElement
  likeBtn.disabled = !me
  likeBtn.addEventListener("click", function () {
    void togglePageLike()
  })
  head.appendChild(likeBtn)
  host.appendChild(head)

  // 用户区：已登录→昵称+登出；未登录→登录/注册
  const userBox = wEl("div", "wiki-c-user")
  if (me) {
    userBox.appendChild(wEl("span", "wiki-c-nick", "👤 " + (me.nickname || "")))
    const out = wEl("button", "wiki-c-logout", "登出")
    out.addEventListener("click", async function () {
      await W.api("/auth/logout", { method: "POST" })
      W.me = null
      await reload()
    })
    userBox.appendChild(out)
  } else {
    // wInput 已内联：esbuild 分单元 minify 后顶层短名会与 sel 单元的 showSelButton 撞车（St），
    // 后者覆盖前者导致 wInput 调用实际执行 showSelButton 返回 undefined。内联消除顶层符号。
    const nick = document.createElement("input") as HTMLInputElement
    nick.className = "wiki-c-nick-in"
    nick.placeholder = "昵称（2-16）"
    nick.type = "text"
    nick.maxLength = 16
    const pwd = document.createElement("input") as HTMLInputElement
    pwd.className = "wiki-c-pwd-in"
    pwd.placeholder = "密码（8-64）"
    pwd.type = "password"
    pwd.maxLength = 64
    const loginBtn = wEl("button", "wiki-c-login", "登录")
    const regBtn = wEl("button", "wiki-c-register", "注册")
    const msg = wEl("span", "wiki-c-msg", "")
    loginBtn.addEventListener("click", async function () {
      const r = await W.api("/auth/login", {
        method: "POST",
        body: JSON.stringify({ nickname: nick.value.trim(), password: pwd.value }),
      })
      if (r.ok) {
        W.me = (r.data && (r.data.user || r.data.me)) || null
        await reload()
      } else {
        msg.textContent = errMsg(r, "登录失败")
      }
    })
    regBtn.addEventListener("click", async function () {
      const r = await W.api("/auth/register", {
        method: "POST",
        body: JSON.stringify({ nickname: nick.value.trim(), password: pwd.value }),
      })
      if (r.ok) {
        W.me = (r.data && (r.data.user || r.data.me)) || null
        await reload()
      } else {
        msg.textContent = errMsg(r, "注册失败")
      }
    })
    userBox.appendChild(nick)
    userBox.appendChild(pwd)
    userBox.appendChild(loginBtn)
    userBox.appendChild(regBtn)
    userBox.appendChild(msg)
  }
  host.appendChild(userBox)

  // 发评表单（parentId 用于楼中楼回复）
  const form = wEl("div", "wiki-c-form")
  const ta = document.createElement("textarea")
  ta.className = "wiki-c-input"
  ta.maxLength = 500
  ta.placeholder = me ? "写下你的评论（≤500 字）" : "登录后才能评论"
  ta.disabled = !me
  const submit = wEl("button", "wiki-c-submit", "发表评论") as HTMLButtonElement
  submit.disabled = !me
  const fmsg = wEl("span", "wiki-c-msg", "")
  submit.addEventListener("click", async function () {
    const text = ta.value.trim()
    if (!text) {
      fmsg.textContent = "内容不能为空"
      return
    }
    const payload: any = { path: W.slug, body: text, kind: "page" }
    if (form.dataset.parentId) payload.parentId = Number(form.dataset.parentId)
    const r = await W.api("/comments", { method: "POST", body: JSON.stringify(payload) })
    if (r.ok) {
      ta.value = ""
      delete form.dataset.parentId
      ta.placeholder = "写下你的评论（≤500 字）"
      await reload()
    } else {
      fmsg.textContent = errMsg(r, "发表失败")
    }
  })
  form.appendChild(ta)
  form.appendChild(submit)
  form.appendChild(fmsg)
  host.appendChild(form)

  // 锚定重放（Task 6）：kind=selection 评论四级降级定位（spec L228-230）
  const art = document.querySelector("article")
  const blocksTexts: string[] = art
    ? Array.from(art.querySelectorAll("p, li, h1, h2, h3, h4, h5, h6, blockquote, pre, td")).map(
        function (n) {
          return n.textContent || ""
        },
      )
    : []
  const tierMap: Record<number, { tier: number; blockIndex: number; start: number; end: number }> =
    {}
  comments.forEach(function (c) {
    if (c.kind === "selection" && c.sel_text && blocksTexts.length) {
      tierMap[c.id] = locateSelection(blocksTexts, {
        text: c.sel_text,
        prefix: c.sel_prefix || "",
        suffix: c.sel_suffix || "",
        paraIndex: typeof c.para_index === "number" ? c.para_index : -1,
        occurrence: c.occurrence || 1,
      })
    }
  })

  // 列表：平铺组树（root 顺序 + 直接子回复缩进）；tier4 划词评论归「原文已变更」分组
  const listEl = wEl("div", "wiki-c-list")
  const changedEl = wEl("div", "wiki-c-changed")
  let changedN = 0
  const byParent: Record<number, any[]> = {}
  comments.forEach(function (c) {
    if (c.parent_id != null) {
      ;(byParent[c.parent_id] = byParent[c.parent_id] || []).push(c)
    }
  })
  const isDead = function (c: any): boolean {
    return !!(tierMap[c.id] && tierMap[c.id].tier === 4)
  }
  comments
    .filter(function (c) {
      return c.parent_id == null
    })
    .forEach(function (c) {
      const kids = byParent[c.id] || []
      if (isDead(c)) {
        changedN++
        changedEl.appendChild(renderComment(c, 0))
        kids.forEach(function (child) {
          changedEl.appendChild(renderComment(child, 1))
        })
        return
      }
      listEl.appendChild(renderComment(c, 0))
      kids.forEach(function (child) {
        listEl.appendChild(renderComment(child, 1))
      })
    })
  host.appendChild(listEl)
  if (changedN) {
    changedEl.insertBefore(
      wEl("div", "wiki-c-changed-head", "原文已变更 · " + changedN + " 条（原划词位置已被编辑）"),
      changedEl.firstChild,
    )
    host.appendChild(changedEl)
  }
  applySelectionMarks(art, tierMap, comments)
  bindMarkClicks()
}

// wiki-anchor 接线：tier1/2/3 高亮回正文（跨节点 surroundContents 失败则放弃该条，评论本体不丢）
function applySelectionMarks(
  art: Element | null,
  tierMap: Record<number, any>,
  comments: any[],
): void {
  if (!art) return
  art.querySelectorAll("mark.wiki-sel-mark").forEach(function (m) {
    const p = m.parentNode
    if (p) {
      while (m.firstChild) p.insertBefore(m.firstChild, m)
      p.removeChild(m)
      p.normalize()
    }
  })
  const blocks = art.querySelectorAll("p, li, h1, h2, h3, h4, h5, h6, blockquote, pre, td")
  comments.forEach(function (c) {
    const r = tierMap[c.id]
    if (!r || r.tier === 4) return
    const el = blocks[r.blockIndex]
    if (!el || r.start < 0 || r.end <= r.start) return
    wrapMark(el, r.start, r.end, String(c.id))
  })
}

function wrapMark(el: Element, start: number, end: number, cid: string): void {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  let off = 0
  let sNode: Text | null = null
  let sOff = 0
  let eNode: Text | null = null
  let eOff = 0
  let n = walker.nextNode() as Text | null
  while (n) {
    const len = n.data.length
    if (!sNode && off + len > start) {
      sNode = n
      sOff = start - off
    }
    if (off + len >= end) {
      eNode = n
      eOff = end - off
      break
    }
    off += len
    n = walker.nextNode() as Text | null
  }
  if (!sNode || !eNode) return
  try {
    const range = document.createRange()
    range.setStart(sNode, sOff)
    range.setEnd(eNode, eOff)
    const mark = document.createElement("mark")
    mark.className = "wiki-sel-mark"
    mark.dataset.cid = cid
    mark.title = "查看评论"
    range.surroundContents(mark)
  } catch {
    /* 跨元素边界：放弃高亮，评论本体不丢 */
  }
}

// mark 点击 → 滚动到评论 + 闪烁 + 直接展开回复框（spec L228-230「mark 点击→线程气泡+回复」）
function bindMarkClicks(): void {
  const W = wl.__wikiI
  if (W._markBound) return
  W._markBound = true
  document.addEventListener("click", function (e) {
    const t = e.target as HTMLElement | null
    const m = t && t.closest ? (t.closest(".wiki-sel-mark") as HTMLElement | null) : null
    if (!m) return
    const cid = m.dataset.cid
    if (!cid) return
    const li = document.querySelector('.wiki-comment[data-id="' + cid + '"]')
    if (li) {
      li.scrollIntoView({ behavior: "smooth", block: "center" })
      li.classList.add("wiki-c-flash")
      setTimeout(function () {
        li.classList.remove("wiki-c-flash")
      }, 1600)
    }
    const form = document.querySelector(".wiki-c-form") as HTMLElement | null
    const ta = document.querySelector(".wiki-c-input") as HTMLTextAreaElement | null
    if (form && ta) {
      form.dataset.parentId = cid
      const src = (((W.commentsData && W.commentsData.comments) || []) as any[]).find(function (
        x: any,
      ) {
        return String(x.id) === cid
      })
      ta.placeholder = "回复 @" + ((src && src.user && src.user.nickname) || "")
      ta.focus()
    }
  })
}

async function reportComment(id: number): Promise<void> {
  const W = wl.__wikiI
  const r = await W.api("/comments/" + id + "/report", { method: "POST" })
  if (r.ok) await reload()
}

async function adminAction(id: number, payload: Record<string, unknown>): Promise<void> {
  const W = wl.__wikiI
  const r = await W.api("/admin/comments/" + id, { method: "POST", body: JSON.stringify(payload) })
  if (r.ok) await reload()
}

async function banUser(id: number): Promise<void> {
  const W = wl.__wikiI
  await W.api("/admin/users/" + id, { method: "POST", body: JSON.stringify({ banned: true }) })
}

function renderComment(c: any, depth: number): HTMLElement {
  const box = wEl(
    "div",
    "wiki-comment" +
      (depth ? " wiki-comment-reply" : "") +
      (c.status === "hidden" ? " wiki-comment-hidden" : ""),
  )
  box.dataset.id = String(c.id)
  const meta = wEl("div", "wiki-c-meta")
  const author = (c.user && c.user.nickname) || "?"
  const role = (c.user && c.user.role) || ""
  const badge =
    (role === "admin" ? " ⭐" : role === "teacher" ? " 🎓" : "") + (c.is_pinned ? " 📌" : "")
  meta.appendChild(wEl("span", "wiki-c-author", author + badge))
  if (c.status === "adopted") {
    meta.appendChild(wEl("span", "wiki-c-status wiki-c-adopted", "已采纳 ✅"))
  }
  if (c.status === "hidden") {
    meta.appendChild(wEl("span", "wiki-c-status wiki-c-hidden-tag", "已隐藏"))
  }
  meta.appendChild(wEl("time", "wiki-c-time", fmtTime(c.created_at)))
  box.appendChild(meta)
  const bodyEl = wEl("div", "wiki-comment-body", c.body) // XSS：textContent 原样呈现
  box.appendChild(bodyEl)
  const ops = wEl("div", "wiki-c-ops")
  const like = wEl(
    "button",
    "wiki-c-like" + (c.liked_by_me ? " is-liked" : ""),
    (c.liked_by_me ? "♥ " : "♡ ") + (c.likes || 0),
  )
  like.addEventListener("click", function () {
    void toggleCommentLike(c.id)
  })
  ops.appendChild(like)
  const reply = wEl("button", "wiki-c-replybtn", "回复")
  reply.addEventListener("click", function () {
    const form = document.querySelector(".wiki-c-form") as HTMLElement | null
    const ta = document.querySelector(".wiki-c-input") as HTMLTextAreaElement | null
    if (form && ta) {
      form.dataset.parentId = String(c.id)
      ta.placeholder = "回复 @" + ((c.user && c.user.nickname) || "")
      ta.focus()
    }
  })
  ops.appendChild(reply)
  const W = wl.__wikiI
  const meNow = W.me
  if (meNow && (!c.user || c.user.id !== meNow.id)) {
    const rep = wEl("button", "wiki-c-report", "举报")
    rep.addEventListener("click", function () {
      void reportComment(c.id)
    })
    ops.appendChild(rep)
  }
  if (meNow && meNow.role === "admin") {
    const pin = wEl("button", "wiki-c-admin", c.is_pinned ? "取消置顶" : "置顶")
    pin.addEventListener("click", function () {
      void adminAction(c.id, { is_pinned: !c.is_pinned })
    })
    ops.appendChild(pin)
    const hid = wEl("button", "wiki-c-admin", c.status === "hidden" ? "恢复" : "隐藏")
    hid.addEventListener("click", function () {
      void adminAction(c.id, { status: c.status === "hidden" ? "open" : "hidden" })
    })
    ops.appendChild(hid)
    if (c.status !== "adopted") {
      const adopt = wEl("button", "wiki-c-admin", "标为已采纳")
      adopt.addEventListener("click", function () {
        void adminAction(c.id, { status: "adopted" })
      })
      ops.appendChild(adopt)
    }
    if (c.user && typeof c.user.id === "number") {
      const ban = wEl("button", "wiki-c-admin", "封禁用户")
      ban.addEventListener("click", function () {
        void banUser(c.user.id)
      })
      ops.appendChild(ban)
    }
  }
  box.appendChild(ops)
  return box
}

async function toggleCommentLike(id: number): Promise<void> {
  const W = wl.__wikiI
  const r = await W.api("/comments/" + id + "/like", { method: "POST" })
  if (r.ok) await reload()
}

async function togglePageLike(): Promise<void> {
  const W = wl.__wikiI
  const r = await W.api("/pages/like", { method: "POST", body: JSON.stringify({ path: W.slug }) })
  if (r.ok) await reload()
}

async function reload(): Promise<void> {
  const W = wl.__wikiI
  const cRes = await W.api("/comments?path=" + encodeURIComponent(W.slug) + "&limit=200")
  if (cRes.ok) W.commentsData = cRes.data
  renderList()
}

wl.__wikiI.renderList = renderList

// wiki-comments-sel: 划词捕获 + 浮钮 + 气泡提交（计划 v3 L223-226；spec 判据② L218）
// XSS 防线：全部 createElement + textContent；SPA：nav + addCleanup 不泄漏监听
const ws = window as any

const SEL_MAX = 200
const ANCHOR = 20

interface SelAnchor {
  text: string
  prefix: string
  suffix: string
  paraIndex: number
  occurrence: number
}

function sEl(tag: string, cls?: string, text?: string | null): HTMLElement {
  const el = document.createElement(tag)
  if (cls) el.className = cls
  if (text != null) el.textContent = text
  return el
}

function blockAncestor(node: Node): HTMLElement | null {
  let cur: Node | null = node
  const content = document.querySelector(".content")
  while (cur) {
    if (cur instanceof HTMLElement) {
      if (/^(P|LI|H[1-6]|BLOCKQUOTE|PRE|TD)$/.test(cur.tagName)) return cur
      if (content && cur === content) return null
    }
    cur = cur.parentNode
  }
  return null
}

function nodeOffsetIn(para: HTMLElement, node: Node, offset: number): number {
  let total = 0
  const walker = document.createTreeWalker(para, NodeFilter.SHOW_TEXT)
  let n: Node | null
  while ((n = walker.nextNode())) {
    if (n === node) return total + offset
    total += (n.textContent || "").length
  }
  return -1
}

function extractAnchor(sel: Selection): SelAnchor | null {
  if (sel.rangeCount === 0) return null
  const range = sel.getRangeAt(0)
  const raw = range.toString()
  const text = raw.trim()
  if (!text || text.length > SEL_MAX) return null // 过长不触发浮钮；后端另有 sel_too_long 防线
  const host = document.querySelector("article")
  if (!host || !host.contains(range.startContainer)) return null // 只认正文区选区
  const para = blockAncestor(range.startContainer)
  const paraText = para ? para.textContent || "" : ""
  let paraIndex = 0
  if (para && host) {
    const blocks = Array.from(
      host.querySelectorAll("p, li, h1, h2, h3, h4, h5, h6, blockquote, pre, td"),
    )
    paraIndex = Math.max(0, blocks.indexOf(para))
  }
  const lead = raw.length - raw.trimStart().length
  const at =
    para && range.startContainer instanceof Node
      ? nodeOffsetIn(para, range.startContainer, range.startOffset) + lead
      : -1
  const occurrence = at >= 0 ? paraText.slice(0, at).split(text).length : 1
  const prefix = at >= 0 ? paraText.slice(Math.max(0, at - ANCHOR), at) : ""
  const suffix = at >= 0 ? paraText.slice(at + text.length, at + text.length + ANCHOR) : ""
  return { text, prefix, suffix, paraIndex, occurrence: Math.max(1, occurrence) }
}

function hidePopups(): void {
  document.querySelectorAll(".wiki-sel-btn, .wiki-sel-pop").forEach(function (n) {
    n.remove()
  })
}

async function reloadComments(): Promise<void> {
  const W = ws.__wikiI
  const cRes = await W.api("/comments?path=" + encodeURIComponent(W.slug) + "&limit=200")
  if (cRes.ok) W.commentsData = cRes.data
  if (typeof W.renderList === "function") W.renderList()
}

function openBubble(anchor: SelAnchor, x: number, y: number): void {
  hidePopups()
  const W = ws.__wikiI
  const pop = sEl("div", "wiki-sel-pop")
  const quote = sEl("div", "wiki-sel-quote")
  if (anchor.prefix) quote.appendChild(sEl("span", "wiki-sel-q-ctx", anchor.prefix + "…"))
  quote.appendChild(sEl("mark", "wiki-sel-q-text", anchor.text))
  if (anchor.suffix) quote.appendChild(sEl("span", "wiki-sel-q-ctx", "…" + anchor.suffix))
  pop.appendChild(quote)
  const ta = document.createElement("textarea")
  ta.className = "wiki-sel-input"
  ta.maxLength = 500
  ta.placeholder = W.me ? "针对这段划词写评论（≤500 字）" : "登录后才能评论"
  ta.disabled = !W.me
  pop.appendChild(ta)
  const row = sEl("div", "wiki-sel-row")
  const submit = sEl("button", "wiki-sel-submit", "发表划词评论") as HTMLButtonElement
  submit.disabled = !W.me
  const cancel = sEl("button", "wiki-sel-cancel", "取消")
  const msg = sEl("span", "wiki-sel-msg", "")
  submit.addEventListener("click", async function () {
    const body = ta.value.trim()
    if (!body) {
      msg.textContent = "内容不能为空"
      return
    }
    submit.disabled = true
    const r = await W.api("/comments", {
      method: "POST",
      body: JSON.stringify({ path: W.slug, body, kind: "selection", selection: anchor }),
    })
    if (r.ok) {
      hidePopups()
      await reloadComments()
    } else {
      submit.disabled = false
      msg.textContent = (r.data && r.data.error && r.data.error.message) || "发表失败"
    }
  })
  cancel.addEventListener("click", hidePopups)
  row.appendChild(submit)
  row.appendChild(cancel)
  row.appendChild(msg)
  pop.appendChild(row)
  pop.style.left = Math.max(8, Math.min(x, window.innerWidth - 320)) + "px"
  pop.style.top = Math.min(y, window.innerHeight - 200) + "px"
  document.body.appendChild(pop)
  if (W.me) ta.focus()
}

function showSelButton(anchor: SelAnchor): void {
  hidePopups()
  const sel = document.getSelection()
  if (!sel || sel.rangeCount === 0) return
  const rect = sel.getRangeAt(0).getBoundingClientRect()
  if (!rect || (rect.width === 0 && rect.height === 0)) return
  const btn = sEl("button", "wiki-sel-btn", "评论划词")
  btn.addEventListener("click", function (ev) {
    ev.stopPropagation()
    openBubble(anchor, rect.left + window.scrollX, rect.bottom + window.scrollY + 8)
  })
  btn.style.left = Math.max(8, rect.left + window.scrollX) + "px"
  btn.style.top = rect.bottom + window.scrollY + 8 + "px"
  document.body.appendChild(btn)
}

document.addEventListener("nav", function () {
  const host = document.getElementById("wiki-comments")
  if (!host) return
  let pending: SelAnchor | null = null
  const onSel = function (): void {
    const sel = document.getSelection()
    if (!sel || sel.isCollapsed) {
      pending = null
      return
    }
    pending = extractAnchor(sel)
  }
  const onUp = function (e: MouseEvent): void {
    const t = e.target
    if (t instanceof Element && t.closest(".wiki-sel-btn, .wiki-sel-pop")) return // 点浮钮/气泡本身不拆台
    window.setTimeout(function () {
      hidePopups()
      if (pending) showSelButton(pending)
    }, 10)
  }
  const onScroll = hidePopups
  document.addEventListener("selectionchange", onSel)
  document.addEventListener("mouseup", onUp)
  window.addEventListener("scroll", onScroll, { passive: true })
  window.addCleanup(function () {
    document.removeEventListener("selectionchange", onSel)
    document.removeEventListener("mouseup", onUp)
    window.removeEventListener("scroll", onScroll)
    hidePopups()
  })
})
