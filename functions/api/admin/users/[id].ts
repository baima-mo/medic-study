import { err, json, readJson } from "../../../../server/http"
import { Env, getAuthState } from "../../../../server/auth"

const ROLES = ["user", "teacher", "admin"]

/** POST /api/admin/users/[id] —— 管理员改用户角色/封禁（spec L140）；禁改自己防自锁。 */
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
  if (!Number.isInteger(id) || id < 1) return err(400, "bad_request", "无效的用户 ID")
  if (id === st.user.id) return err(400, "self_modify", "不能修改自己的账号状态")
  const body = await readJson<{ role?: string; banned?: boolean }>(request)
  if (body?.role !== undefined && !ROLES.includes(body.role)) {
    return err(400, "bad_request", "role 仅支持 user|teacher|admin")
  }
  if (body?.role === undefined && body?.banned === undefined) {
    return err(400, "bad_request", "缺少 role 或 banned 字段")
  }
  const row = await env.DB.prepare("SELECT id, nickname, role, banned FROM users WHERE id = ?")
    .bind(id)
    .first<{ id: number; nickname: string; role: string; banned: number }>()
  if (!row) return err(404, "not_found", "用户不存在")
  const role = body?.role !== undefined ? body.role : row.role
  const banned = body?.banned !== undefined ? (body.banned ? 1 : 0) : row.banned
  await env.DB.prepare("UPDATE users SET role = ?, banned = ? WHERE id = ?")
    .bind(role, banned, id)
    .run()
  return json({ id, nickname: row.nickname, role, banned: banned === 1 }, 200)
}
