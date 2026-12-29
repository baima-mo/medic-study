import { Env } from "./auth"

export type LikeTarget = "comment" | "page"

/** 点赞开关：唯一键 (user_id, target_type, target_key) 防重；page 目标同步 page_stats（likes=实时 COUNT，自愈）。 */
export async function toggleLike(
  env: Env,
  userId: number,
  targetType: LikeTarget,
  targetKey: string,
  pagePath: string | null,
): Promise<{ liked: boolean; likes: number }> {
  const existing = await env.DB.prepare(
    "SELECT 1 AS x FROM likes WHERE user_id = ? AND target_type = ? AND target_key = ?",
  )
    .bind(userId, targetType, targetKey)
    .first()
  let liked: boolean
  if (existing) {
    await env.DB.prepare(
      "DELETE FROM likes WHERE user_id = ? AND target_type = ? AND target_key = ?",
    )
      .bind(userId, targetType, targetKey)
      .run()
    liked = false
  } else {
    await env.DB.prepare(
      "INSERT INTO likes (user_id, target_type, target_key, created_at) VALUES (?, ?, ?, ?)",
    )
      .bind(userId, targetType, targetKey, Date.now())
      .run()
    liked = true
  }
  if (pagePath !== null) {
    await env.DB.prepare(
      `INSERT INTO page_stats (page_path, likes)
       VALUES (?, (SELECT COUNT(*) FROM likes WHERE target_type = 'page' AND target_key = ?))
       ON CONFLICT(page_path)
       DO UPDATE SET likes = (SELECT COUNT(*) FROM likes WHERE target_type = 'page' AND target_key = ?)`,
    )
      .bind(pagePath, targetKey, targetKey)
      .run()
  }
  const cnt = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM likes WHERE target_type = ? AND target_key = ?",
  )
    .bind(targetType, targetKey)
    .first<{ n: number }>()
  return { liked, likes: cnt ? cnt.n : 0 }
}
