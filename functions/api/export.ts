// Task 8: admin export API（Bearer ADMIN_TOKEN；只读全量导出，供定时汇总/人工拉取）
import { err, json } from "../../server/http"

interface Env {
  DB: D1Database
  ADMIN_TOKEN?: string
}

export async function onRequestGet({
  request,
  env,
}: {
  request: Request
  env: Env
}): Promise<Response> {
  const auth = request.headers.get("Authorization") ?? ""
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : ""
  if (!env.ADMIN_TOKEN || !token || token !== env.ADMIN_TOKEN) {
    return err(401, "unauthorized", "缺少有效的管理令牌")
  }

  const url = new URL(request.url)
  const sinceRaw = url.searchParams.get("since")
  const path = url.searchParams.get("path")
  let since: number | null = null
  if (sinceRaw !== null && sinceRaw !== "") {
    const t = Number(sinceRaw)
    if (!Number.isFinite(t) || t <= 0) {
      return err(400, "bad_since", "since 需为毫秒时间戳")
    }
    since = t
  }

  const [
    { results: users },
    { results: allComments },
    { results: statsRows },
    { results: voteRows },
    { results: allSubs },
  ] = await Promise.all([
    env.DB.prepare("SELECT id, nickname, role, banned, created_at FROM users ORDER BY id").all(),
    env.DB.prepare(
      "SELECT id, page_path, parent_id, root_id, user_id, body, kind, sel_text, sel_prefix, sel_suffix, para_index, occurrence, status, is_pinned, reports, created_at FROM comments ORDER BY created_at",
    ).all(),
    env.DB.prepare("SELECT page_path, likes FROM page_stats").all(),
    env.DB.prepare("SELECT page_path, choice, created_at FROM votes").all(),
    env.DB.prepare(
      "SELECT id, user_id, title, body_md, status, result_path, created_at, reviewed_at FROM submissions ORDER BY created_at",
    ).all(),
  ])

  let comments = allComments ?? []
  if (since !== null) comments = comments.filter((c: any) => c.created_at >= since)
  if (path) comments = comments.filter((c: any) => c.page_path === path)

  const countByPath = new Map<string, number>()
  for (const c of comments as any[]) {
    const p = String(c.page_path)
    countByPath.set(p, (countByPath.get(p) ?? 0) + 1)
  }
  const likesByPath = new Map<string, number>()
  for (const s of (statsRows ?? []) as any[]) likesByPath.set(String(s.page_path), Number(s.likes))
  const paths = new Set<string>([...countByPath.keys(), ...likesByPath.keys()])
  if (path) for (const p of [...paths]) if (p !== path) paths.delete(p)
  const pageStats = [...paths].sort().map((p) => ({
    page_path: p,
    comments: countByPath.get(p) ?? 0,
    likes: likesByPath.get(p) ?? 0,
  }))

  let votes = voteRows ?? []
  if (since !== null) votes = votes.filter((v: any) => v.created_at >= since)
  if (path) votes = votes.filter((v: any) => v.page_path === path)
  const voteAgg = new Map<string, number>()
  for (const v of votes as any[]) {
    const key = String(v.page_path) + "|" + String(v.choice)
    voteAgg.set(key, (voteAgg.get(key) ?? 0) + 1)
  }
  const votesOut = [...voteAgg.entries()]
    .map(([k, count]) => {
      const i = k.indexOf("|")
      return { page_path: k.slice(0, i), choice: k.slice(i + 1), count }
    })
    .sort((a, b) => a.page_path.localeCompare(b.page_path) || a.choice.localeCompare(b.choice))

  let subs = allSubs ?? []
  if (since !== null) subs = subs.filter((s: any) => s.created_at >= since)

  return json({
    server_time: new Date().toISOString(),
    users: users ?? [],
    comments,
    page_stats: pageStats,
    votes: votesOut,
    submissions: subs,
  })
}
