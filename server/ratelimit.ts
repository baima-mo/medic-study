/** 固定窗口限流（rate_limit 表）：返回 true=放行，false=超频。 */
import type { Env } from "./auth"

export async function hitRateLimit(
  env: Env,
  bucket: string,
  limit: number,
  windowMs: number,
): Promise<boolean> {
  const now = Date.now()
  const row = await env.DB.prepare("SELECT window_start, count FROM rate_limit WHERE bucket = ?")
    .bind(bucket)
    .first<{ window_start: number; count: number }>()
  if (!row || now - row.window_start > windowMs) {
    await env.DB.prepare(
      "INSERT INTO rate_limit (bucket, window_start, count) VALUES (?, ?, 1) ON CONFLICT(bucket) DO UPDATE SET window_start = excluded.window_start, count = 1",
    )
      .bind(bucket, now)
      .run()
    return true
  }
  if (row.count + 1 > limit) return false
  await env.DB.prepare("UPDATE rate_limit SET count = count + 1 WHERE bucket = ?")
    .bind(bucket)
    .run()
  return true
}

/** 登录限流：每 IP 每 15 分钟 10 次（含失败尝试）。 */
export function loginRateGuard(env: Env, ip: string): Promise<boolean> {
  return hitRateLimit(env, `login:${ip}`, 10, 15 * 60 * 1000)
}

/** 注册限流：每 IP 每 15 分钟 5 次。 */
export function registerRateGuard(env: Env, ip: string): Promise<boolean> {
  return hitRateLimit(env, `register:${ip}`, 5, 15 * 60 * 1000)
}

export function clientIp(request: Request): string {
  return request.headers.get("CF-Connecting-IP") ?? "127.0.0.1"
}
