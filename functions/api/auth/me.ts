import { err, json } from "../../../server/http"
import { AuthState, Env, getAuthState, meBody } from "../../../server/auth"

export async function onRequestGet({
  request,
  env,
}: {
  request: Request
  env: Env
}): Promise<Response> {
  const st: AuthState = await getAuthState(request, env)
  if (st.kind === "anon") return err(401, "unauthorized", "未登录")
  if (st.kind === "banned") return err(403, "banned", "该账号已被封禁")
  return json(meBody(st.user))
}
