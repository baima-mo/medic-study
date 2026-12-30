import { err, json, readJson } from "../../../server/http"
import { AuthState, Env, getAuthState, getAuthUser } from "../../../server/auth"
import { hitRateLimit } from "../../../server/ratelimit"

const BODY_MAX = 500
const SEL_MAX = 200
const SEL_ANCHOR_MAX = 20
const COMMENTS_PER_MIN = 6
const LIST_DEFAULT_LIMIT = 200

interface CommentRow {
  id: number
  parent_id: number | null
  root_id: number | null
  body: string
  kind: string
  sel_text: string | null
  sel_prefix: string | null
  sel_suffix: string | null
  para_index: number | null
  occurrence: number | null
  is_pinned: number
  status: string
  reports: number
  created_at: number
  likes: number
  liked: number
  uid: number
  nickname: string
  role: string
}

/** GET /api/comments?path=&limit=200 —— 可选 auth，平铺返回（楼中楼由前端按 parent_id/root_id 组树）。 */
export async function onRequestGet({
  request,
  env,
}: {
  request: Request
  env: Env
}): Promise<Response> {
  const url = new URL(request.url)
  const path = (url.searchParams.get("path") ?? "").trim()
  if (!path) return err(400, "bad_request", "缺少 path 参数")
  const limRaw = Number.parseInt(url.searchParams.get("limit") ?? "", 10)
  const limit =
    Number.isNaN(limRaw) || limRaw < 1 ? LIST_DEFAULT_LIMIT : Math.min(limRaw, LIST_DEFAULT_LIMIT)
  const me = await getAuthUser(request, env)
  const viewerId = me ? me.id : -1
  const viewerIsAdmin = me !== null && me.role === "admin" ? 1 : 0
  const { results } = await env.DB.prepare(
    `SELECT c.id, c.parent_id, c.root_id, c.body, c.kind, c.is_pinned, c.created_at,
            c.sel_text, c.sel_prefix, c.sel_suffix, c.para_index, c.occurrence, c.status,
            u.id AS uid, u.nickname, u.role,
            (SELECT COUNT(*) FROM likes l
              WHERE l.target_type = 'comment' AND l.target_key = CAST(c.id AS TEXT)) AS likes,
            EXISTS(SELECT 1 FROM likes l2
              WHERE l2.target_type = 'comment' AND l2.target_key = CAST(c.id AS TEXT)
                AND l2.user_id = ?) AS liked,
            (SELECT COUNT(*) FROM likes lr
              WHERE lr.target_type = 'report' AND lr.target_key = CAST(c.id AS TEXT)) AS reports
     FROM comments c JOIN users u ON u.id = c.user_id
     WHERE c.page_path = ? AND (c.status IN ('open', 'adopted') OR ? = 1)
     ORDER BY c.is_pinned DESC, c.created_at ASC, c.id ASC
     LIMIT ?`,
  )
    .bind(viewerId, path, viewerIsAdmin, limit)
    .all<CommentRow>()
  const pageStats = await env.DB.prepare(
    `SELECT COUNT(*) AS n,
            COALESCE(SUM(CASE WHEN user_id = ? THEN 1 ELSE 0 END), 0) AS mine
     FROM likes WHERE target_type = 'page' AND target_key = ?`,
  )
    .bind(viewerId, path)
    .first<{ n: number; mine: number }>()
  const comments = (results ?? []).map((r) => ({
    id: r.id,
    parent_id: r.parent_id,
    root_id: r.root_id,
    body: r.body,
    kind: r.kind,
    sel_text: r.sel_text,
    sel_prefix: r.sel_prefix,
    sel_suffix: r.sel_suffix,
    para_index: r.para_index,
    occurrence: r.occurrence,
    is_pinned: r.is_pinned === 1,
    status: r.status,
    created_at: r.created_at,
    likes: r.likes ?? 0,
    liked_by_me: r.liked === 1,
    ...(viewerIsAdmin === 1 ? { reports: r.reports ?? 0 } : {}),
    user: { id: r.uid, nickname: r.nickname, role: r.role },
  }))
  return json({
    me,
    page: {
      likes: pageStats ? pageStats.n : 0,
      liked_by_me: pageStats ? pageStats.mine > 0 : false,
    },
    comments,
  })
}

/** POST /api/comments —— 页面评论 / 楼中楼回复（划词评论归 Task 5）。 */
export async function onRequestPost({
  request,
  env,
}: {
  request: Request
  env: Env
}): Promise<Response> {
  const st: AuthState = await getAuthState(request, env)
  if (st.kind !== "ok") {
    return st.kind === "banned"
      ? err(403, "banned", "该账号已被封禁")
      : err(401, "unauthorized", "请先登录")
  }
  const user = st.user
  const ok = await hitRateLimit(env, `c:${user.id}`, COMMENTS_PER_MIN, 60_000)
  if (!ok) return err(429, "rate_limited", "评论太频繁，稍后再试")
  const body = await readJson<{
    path?: string
    parentId?: number
    body?: string
    kind?: string
    selection?: {
      text?: string
      prefix?: string
      suffix?: string
      paraIndex?: number
      occurrence?: number
    }
  }>(request)
  const pagePath = (body?.path ?? "").trim()
  const text = (body?.body ?? "").trim()
  const kind = body?.kind ?? "page"
  if (!pagePath) return err(400, "bad_request", "缺少页面路径")
  if (!text) return err(400, "bad_request", "评论内容不能为空")
  if (text.length > BODY_MAX) return err(400, "too_long", `评论最多 ${BODY_MAX} 字`)
  if (kind !== "page" && kind !== "selection") {
    return err(400, "kind_not_supported", "仅支持页面或划词评论")
  }

  let selText: string | null = null
  let selPrefix: string | null = null
  let selSuffix: string | null = null
  let paraIndex: number | null = null
  let occurrence: number | null = null
  if (kind === "selection") {
    const sel = body?.selection
    if (!sel || typeof sel !== "object") {
      return err(400, "missing_selection", "缺少划词选区")
    }
    const sText = (sel.text ?? "").trim()
    if (!sText) return err(400, "missing_selection", "缺少划词选区")
    if (sText.length > SEL_MAX) return err(400, "sel_too_long", `选区最多 ${SEL_MAX} 字`)
    if (body?.parentId != null) return err(400, "bad_request", "划词评论不支持楼中楼")
    selText = sText
    selPrefix = (sel.prefix ?? "").slice(0, SEL_ANCHOR_MAX) || null
    selSuffix = (sel.suffix ?? "").slice(0, SEL_ANCHOR_MAX) || null
    const rawPara: unknown = sel.paraIndex
    const rawOcc: unknown = sel.occurrence
    paraIndex =
      typeof rawPara === "number" && Number.isInteger(rawPara) && rawPara >= 0 ? rawPara : 0
    occurrence = typeof rawOcc === "number" && Number.isInteger(rawOcc) && rawOcc >= 1 ? rawOcc : 1
  }

  const parentId = body?.parentId ?? null
  let rootId: number | null = null
  if (parentId !== null) {
    if (!Number.isInteger(parentId) || parentId <= 0) {
      return err(400, "bad_request", "parentId 不合法")
    }
    const parent = await env.DB.prepare("SELECT id, page_path, root_id FROM comments WHERE id = ?")
      .bind(parentId)
      .first<{ id: number; page_path: string; root_id: number | null }>()
    if (!parent) return err(404, "parent_not_found", "回复的评论不存在")
    if (parent.page_path !== pagePath) return err(400, "bad_request", "不能跨页回复")
    rootId = parent.root_id ?? parent.id
  }

  const createdAt = Date.now()
  const ins = await env.DB.prepare(
    `INSERT INTO comments (page_path, parent_id, root_id, user_id, body, kind, sel_text, sel_prefix, sel_suffix, para_index, occurrence, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)`,
  )
    .bind(
      pagePath,
      parentId,
      rootId,
      user.id,
      text,
      kind,
      selText,
      selPrefix,
      selSuffix,
      paraIndex,
      occurrence,
      createdAt,
    )
    .run()
  const id = ins.meta?.last_row_id ?? 0
  return json(
    {
      id,
      page_path: pagePath,
      parent_id: parentId,
      root_id: rootId,
      body: text,
      kind,
      sel_text: selText,
      sel_prefix: selPrefix,
      sel_suffix: selSuffix,
      para_index: paraIndex,
      occurrence,
      created_at: createdAt,
      user: { id: user.id, nickname: user.nickname, role: user.role },
    },
    201,
  )
}
