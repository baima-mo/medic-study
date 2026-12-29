import { err, json } from "../../../../server/http"
import { Env, getAuthState } from "../../../../server/auth"
import { toggleLike } from "../../../../server/likes"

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
  if (st.kind === "anon") return err(401, "unauthorized", "登录后才能点赞")
  if (st.kind === "banned") return err(403, "banned", "该账号已被封禁")
  const id = Number(params.id)
  if (!Number.isInteger(id) || id < 1) return err(400, "bad_request", "无效的评论 ID")
  const row = await env.DB.prepare("SELECT id FROM comments WHERE id = ?").bind(id).first()
  if (!row) return err(404, "not_found", "评论不存在")
  const result = await toggleLike(env, st.user.id, "comment", String(id), null)
  return json(result, 200)
}
