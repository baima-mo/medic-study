import { err, json, readJson } from "../../../server/http"
import { Env, getAuthState } from "../../../server/auth"
import { toggleLike } from "../../../server/likes"

export async function onRequestPost({
  request,
  env,
}: {
  request: Request
  env: Env
}): Promise<Response> {
  const st = await getAuthState(request, env)
  if (st.kind === "anon") return err(401, "unauthorized", "登录后才能点赞")
  if (st.kind === "banned") return err(403, "banned", "该账号已被封禁")
  const body = await readJson<{ path?: string }>(request)
  const path = (body?.path ?? "").trim()
  if (!path) return err(400, "bad_request", "缺少页面路径")
  const result = await toggleLike(env, st.user.id, "page", path, path)
  return json(result, 200)
}
