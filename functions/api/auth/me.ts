import { err, json } from "../../../server/http"
import { Env, getAuthUser, meBody } from "../../../server/auth"

export async function onRequestGet({
  request,
  env,
}: {
  request: Request
  env: Env
}): Promise<Response> {
  const user = await getAuthUser(request, env)
  if (!user) return err(401, "unauthorized", "未登录")
  return json(meBody(user))
}
