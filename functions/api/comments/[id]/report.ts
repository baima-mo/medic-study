import { err, json } from "../../../../server/http"
import { Env, getAuthState } from "../../../../server/auth"
import { hitRateLimit } from "../../../../server/ratelimit"

// NOTE(控制台拍板 A/方案1): likes 表复用为举报去重存储（target_type='report'，
// PK(user_id,target_type,target_key) 防同账号重复计数）。Task 14 统计口径勿把 report 行计入点赞。
const REPORTS_PER_MIN = 6
const HIDE_THRESHOLD = 3

/** POST /api/comments/[id]/report —— 登录用户举报评论；同账号二次举报 400；≥3 次自动 hidden。 */
export async function onRequestPost({
  request,
  env,
  params,
}: {
  request: Request
  env: Env
  params: { id: string }
}): Promise<Response> {
  const st = await getAuthState(request, env)
  if (st.kind === "anon") return err(401, "unauthorized", "登录后才能举报")
  if (st.kind === "banned") return err(403, "banned", "该账号已被封禁")
  const id = Number(params.id)
  if (!Number.isInteger(id) || id < 1) return err(400, "bad_request", "无效的评论 ID")
  const row = await env.DB.prepare("SELECT id, status FROM comments WHERE id = ?")
    .bind(id)
    .first<{ id: number; status: string }>()
  if (!row) return err(404, "not_found", "评论不存在")
  const ok = await hitRateLimit(env, `report:${st.user.id}`, REPORTS_PER_MIN, 60_000)
  if (!ok) return err(429, "rate_limited", "举报太频繁，稍后再试")
  const dup = await env.DB.prepare(
    "SELECT 1 FROM likes WHERE user_id = ? AND target_type = 'report' AND target_key = ?",
  )
    .bind(st.user.id, String(id))
    .first()
  if (dup) return err(400, "already_reported", "已举报过该评论")
  await env.DB.prepare(
    "INSERT INTO likes (user_id, target_type, target_key, created_at) VALUES (?, 'report', ?, ?)",
  )
    .bind(st.user.id, String(id), Date.now())
    .run()
  const cnt = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM likes WHERE target_type = 'report' AND target_key = ?",
  )
    .bind(String(id))
    .first<{ n: number }>()
  const reports = cnt ? cnt.n : 0
  if (reports >= HIDE_THRESHOLD && row.status === "open") {
    await env.DB.prepare("UPDATE comments SET status = 'hidden' WHERE id = ?").bind(id).run()
  }
  return json({ reports }, 200)
}
