import { clearSessionCookie } from "../../../server/auth"

export async function onRequestPost(): Promise<Response> {
  return new Response(null, { status: 204, headers: { "set-cookie": clearSessionCookie() } })
}
