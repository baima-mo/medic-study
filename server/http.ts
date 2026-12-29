/** 共享 HTTP 响应与请求体工具（Pages Functions）。 */

/** 请求体上限 8KB，超出直接拒绝。 */
export const MAX_BODY = 8 * 1024;

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

export function err(status: number, code: string, msg?: string): Response {
  return json({ error: { code, message: msg ?? code } }, status);
}

/** 解析 JSON 请求体；超限或非法返回 null。 */
export async function readJson<T>(request: Request): Promise<T | null> {
  const raw = await request.text();
  if (raw.length > MAX_BODY) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}
