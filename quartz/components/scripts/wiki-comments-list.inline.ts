// wiki-comments-list: 评论渲染/发评/楼中楼/页面与评论点赞/登录注册登出
// XSS 防线（计划 L304/L219）：全部 createElement + textContent，禁止 innerHTML 赋值
const wl = window as any

function wEl(tag: string, cls?: string, text?: string | null): HTMLElement {
  const el = document.createElement(tag)
  if (cls) el.className = cls
  if (text != null) el.textContent = text
  return el
}

function wInput(cls: string, placeholder: string, type?: string, max?: number): HTMLInputElement {
  const el = document.createElement("input")
  el.className = cls
  el.placeholder = placeholder
  if (type) el.type = type
  if (max) el.maxLength = max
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
    const nick = wInput("wiki-c-nick-in", "昵称（2-16）", "text", 16)
    const pwd = wInput("wiki-c-pwd-in", "密码（8-64）", "password", 64)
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

  // 列表：平铺组树（root 顺序 + 直接子回复缩进）
  const listEl = wEl("div", "wiki-c-list")
  const byParent: Record<number, any[]> = {}
  comments.forEach(function (c) {
    if (c.parent_id != null) {
      ;(byParent[c.parent_id] = byParent[c.parent_id] || []).push(c)
    }
  })
  comments
    .filter(function (c) {
      return c.parent_id == null
    })
    .forEach(function (c) {
      listEl.appendChild(renderComment(c, 0))
      ;(byParent[c.id] || []).forEach(function (child) {
        listEl.appendChild(renderComment(child, 1))
      })
    })
  host.appendChild(listEl)
}

function renderComment(c: any, depth: number): HTMLElement {
  const box = wEl("div", "wiki-comment" + (depth ? " wiki-comment-reply" : ""))
  box.dataset.id = String(c.id)
  const meta = wEl("div", "wiki-c-meta")
  const author = (c.user && c.user.nickname) || "?"
  const badge = (c.user && c.user.role === "admin" ? " 🎓" : "") + (c.is_pinned ? " 📌" : "")
  meta.appendChild(wEl("span", "wiki-c-author", author + badge))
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
