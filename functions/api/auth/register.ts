import { err, readJson } from "../../../server/http"
import { Env, hashPassword, makeJwt, meBody, sessionCookie } from "../../../server/auth"
import { clientIp, registerRateGuard } from "../../../server/ratelimit"

const NICK_RE = /^[\p{L}\p{N}_-]{2,16}$/u
const PW_RE = /^\S{8,64}$/

export async function onRequestPost({
  request,
  env,
}: {
  request: Request
  env: Env
}): Promise<Response> {
  if (!(await registerRateGuard(env, clientIp(request)))) {
    return err(429, "rate_limited", "注册过于频繁，请 15 分钟后再试")
  }
  const body = await readJson<{ nickname?: string; password?: string }>(request)
  const nick = (body?.nickname ?? "").trim()
  const password = body?.password ?? ""
  if (!NICK_RE.test(nick) || !PW_RE.test(password)) {
    return err(
      400,
      "bad_request",
      "昵称需 2-16 位（中英文/数字/下划线/连字符）；密码需 8-64 非空白字符",
    )
  }
  const exists = await env.DB.prepare("SELECT id FROM users WHERE nickname = ?").bind(nick).first()
  if (exists) return err(409, "nickname_taken", "该昵称已被占用")
  const { hash, salt } = await hashPassword(password, env.JWT_SECRET)
  const role = env.ADMIN_NICKNAME && nick === env.ADMIN_NICKNAME ? "admin" : "user"
  const result = await env.DB.prepare(
    "INSERT INTO users (nickname, pw_hash, pw_salt, role, banned, created_at) VALUES (?, ?, ?, ?, 0, ?)",
  )
    .bind(nick, hash, salt, role, Date.now())
    .run()
  const id = result.meta.last_row_id as number
  const token = await makeJwt({ id, nickname: nick, role }, env.JWT_SECRET)
  return new Response(JSON.stringify(meBody({ id, nickname: nick, role })), {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "set-cookie": sessionCookie(token),
    },
  })
}
