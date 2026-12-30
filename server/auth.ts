/** 认证工具：PBKDF2(10000)+HMAC pepper 存哈希；HS256 JWT 30d → HttpOnly cookie。 */

export interface Env {
  DB: D1Database
  JWT_SECRET: string
  ADMIN_NICKNAME?: string
}

export interface AuthUser {
  id: number
  nickname: string
  role: string
}

interface JwtPayload {
  uid: number
  nick: string
  role: string
  iat: number
  exp: number
}

const PBKDF2_ITER = 10000
const JWT_TTL_S = 30 * 24 * 3600 // 30 天（秒）

const enc = new TextEncoder()

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(hex.length / 2)
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16)
  return out
}

function toHex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("")
}

function randomHex(nBytes: number): string {
  const b = new Uint8Array(nBytes)
  crypto.getRandomValues(b)
  return toHex(b.buffer)
}

function b64urlEncode(bytes: Uint8Array): string {
  let bin = ""
  bytes.forEach((b) => (bin += String.fromCharCode(b)))
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

function b64urlDecode(s: string): Uint8Array {
  s = s.replace(/-/g, "+").replace(/_/g, "/")
  while (s.length % 4) s += "="
  const bin = atob(s)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function hmacHex(
  keyData: Uint8Array<ArrayBuffer> | string,
  data: Uint8Array<ArrayBuffer>,
): Promise<string> {
  const keyBytes = typeof keyData === "string" ? new Uint8Array(enc.encode(keyData)) : keyData
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  )
  return toHex(await crypto.subtle.sign("HMAC", key, data))
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

async function pbkdf2(password: string, saltHex: string): Promise<ArrayBuffer> {
  const key = await crypto.subtle.importKey(
    "raw",
    new Uint8Array(enc.encode(password)),
    "PBKDF2",
    false,
    ["deriveBits"],
  )
  return crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: hexToBytes(saltHex), iterations: PBKDF2_ITER },
    key,
    256,
  )
}

/** 生成 {hash, salt}：hash = HMAC(JWT_SECRET 作 pepper, PBKDF2(password, salt)) */
export async function hashPassword(
  password: string,
  secret: string,
): Promise<{ hash: string; salt: string }> {
  const salt = randomHex(16)
  const key = await pbkdf2(password, salt)
  return { hash: await hmacHex(secret, new Uint8Array(key)), salt }
}

export async function verifyPassword(
  password: string,
  salt: string,
  expectedHash: string,
  secret: string,
): Promise<boolean> {
  const key = await pbkdf2(password, salt)
  const cand = await hmacHex(secret, new Uint8Array(key))
  return safeEqual(cand, expectedHash)
}

async function signJwt(payload: JwtPayload, secret: string): Promise<string> {
  const header = b64urlEncode(enc.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })))
  const body = b64urlEncode(enc.encode(JSON.stringify(payload)))
  const sig = b64urlEncode(
    hexToBytes(await hmacHex(secret, new Uint8Array(enc.encode(`${header}.${body}`)))),
  )
  return `${header}.${body}.${sig}`
}

async function verifyJwt(token: string, secret: string): Promise<JwtPayload | null> {
  const parts = token.split(".")
  if (parts.length !== 3) return null
  const expected = b64urlEncode(
    hexToBytes(await hmacHex(secret, new Uint8Array(enc.encode(`${parts[0]}.${parts[1]}`)))),
  )
  if (!safeEqual(parts[2], expected)) return null
  try {
    const payload = JSON.parse(new TextDecoder().decode(b64urlDecode(parts[1]))) as JwtPayload
    if (typeof payload.exp !== "number" || payload.exp * 1000 < Date.now()) return null
    return payload
  } catch {
    return null
  }
}

export function sessionCookie(token: string): string {
  return `wiki_session=${token}; Path=/; Max-Age=${JWT_TTL_S}; HttpOnly; Secure; SameSite=Lax`
}

export function clearSessionCookie(): string {
  return `wiki_session=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`
}

export function meBody(user: AuthUser): { user: AuthUser } {
  return { user: { id: user.id, nickname: user.nickname, role: user.role } }
}

export type AuthState = { kind: "ok"; user: AuthUser } | { kind: "banned" } | { kind: "anon" }

/** Cookie → JWT → DB 查人；区分匿名/封禁，写接口用它报 401 vs 403。 */
export async function getAuthState(request: Request, env: Env): Promise<AuthState> {
  const cookie = request.headers.get("cookie") ?? ""
  const m = cookie.match(/(?:^|;\s*)wiki_session=([^;]+)/)
  if (!m) return { kind: "anon" }
  const payload = await verifyJwt(m[1], env.JWT_SECRET)
  if (!payload) {
    return { kind: "anon" }
  }
  const row = await env.DB.prepare("SELECT id, nickname, role, banned FROM users WHERE id = ?")
    .bind(payload.uid)
    .first<{ id: number; nickname: string; role: string; banned: number }>()
  if (!row) return { kind: "anon" }
  if (row.banned) return { kind: "banned" }
  return { kind: "ok", user: { id: row.id, nickname: row.nickname, role: row.role } }
}

/** Cookie → JWT → DB 查人；封禁/失效一律 null。 */
export async function getAuthUser(request: Request, env: Env): Promise<AuthUser | null> {
  const st = await getAuthState(request, env)
  return st.kind === "ok" ? st.user : null
}

export function makeJwt(user: AuthUser, secret: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000)
  return signJwt(
    { uid: user.id, nick: user.nickname, role: user.role, iat: now, exp: now + JWT_TTL_S },
    secret,
  )
}
