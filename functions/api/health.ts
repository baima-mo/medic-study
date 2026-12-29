import { json } from "../../server/http"

export async function onRequestGet(): Promise<Response> {
  return json({ ok: true })
}
