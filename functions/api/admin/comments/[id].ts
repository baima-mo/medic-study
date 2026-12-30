import { err, json, readJson } from "../../../../server/http"
import { Env, getAuthState } from "../../../../server/auth"

const STATUSES = ["open", "hidden", "adopted"]

/** POST /api/admin/comments/[id] —— 管理员改评论状态/置顶（spec L139）。 */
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
  if (st.kind === "anon") return err(401, "unauthorized", "请先登录")
  if (st.kind === "banned") return err(403, "banned", "该账号已被封禁")
  if (st.user.role !== "admin") return err(403, "forbidden", "仅管理员可用")
  const id = Number(params.id)
  if (!Number.isInteger(id) || id < 1) return err(400, "bad_request", "无效的评论 ID")
  const body = await readJson<{ status?: string; is_pinned?: boolean }>(request)
  if (body?.status !== undefined && !STATUSES.includes(body.status)) {
    return err(400, "bad_request", "status 仅支持 open|hidden|adopted")
  }
  if (body?.status === undefined && body?.is_pinned === undefined) {
    return err(400, "bad_request", "缺少 status 或 is_pinned 字段")
  }
  const row = await env.DB.prepare("SELECT id, status, is_pinned FROM comments WHERE id = ?")
    .bind(id)
    .first<{ id: number; status: string; is_pinned: number }>()
  if (!row) return err(404, "not_found", "评论不存在")
  const status = body?.status !== undefined ? body.status : row.status
  const isPinned = body?.is_pinned !== undefined ? (body.is_pinned ? 1 : 0) : row.is_pinned
  await env.DB.prepare("UPDATE comments SET status = ?, is_pinned = ? WHERE id = ?")
    .bind(status, isPinned, id)
    .run()
  return json({ id, status, is_pinned: isPinned === 1 }, 200)
}
