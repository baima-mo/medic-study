import { err, readJson } from "../../../server/http"
import { Env, makeJwt, meBody, sessionCookie, verifyPassword } from "../../../server/auth"
import { clientIp, loginRateGuard } from "../../../server/ratelimit"

export async function onRequestPost({
  request,
  env,
}: {
  request: Request
  env: Env
}): Promise<Response> {
  if (!(await loginRateGuard(env, clientIp(request)))) {
    return err(429, "rate_limited", "尝试过于频繁，请 15 分钟后再试")
  }
  const body = await readJson<{ nickname?: string; password?: string }>(request)
  const nick = (body?.nickname ?? "").trim()
  const password = body?.password ?? ""
  if (!nick || !password) return err(400, "bad_request", "缺少昵称或密码")
  const row = await env.DB.prepare(
    "SELECT id, nickname, role, banned, pw_hash, pw_salt FROM users WHERE nickname = ?",
  )
    .bind(nick)
    .first<{
      id: number
      nickname: string
      role: string
      banned: number
      pw_hash: string
      pw_salt: string
    }>()
  if (!row) return err(401, "bad_credentials", "昵称或密码错误")
  if (row.banned) return err(403, "banned", "该账号已被封禁")
  if (!(await verifyPassword(password, row.pw_salt, row.pw_hash, env.JWT_SECRET))) {
    return err(401, "bad_credentials", "昵称或密码错误")
  }
  const user = { id: row.id, nickname: row.nickname, role: row.role }
  const token = await makeJwt(user, env.JWT_SECRET)
  return new Response(JSON.stringify(meBody(user)), {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "set-cookie": sessionCookie(token),
    },
  })
}
