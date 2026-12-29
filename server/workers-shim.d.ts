// 最小 D1 类型垫片：手写常用面，避免 `/// <reference types="@cloudflare/workers-types" />`
// ——该包重声明 Response/Clipboard/ReadableStream 等 DOM 全局，会污染 quartz 前端
// 脚本的 tsc（clipboard/mermaid/search 三处错即其产物）。此处仅新增接口名，
// 不重声明任何既有全局。
interface D1Meta {
  duration?: number
  changes?: number
  last_row_id?: number
  rows_read?: number
  rows_written?: number
}

interface D1Result<T = unknown> {
  results?: T[]
  success: boolean
  meta: D1Meta
}

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement
  first<T = unknown>(colName?: string): Promise<T | null>
  all<T = unknown>(): Promise<D1Result<T>>
  run<T = unknown>(): Promise<D1Result<T>>
  raw<T = unknown>(): Promise<T[]>
}

interface D1Database {
  prepare(query: string): D1PreparedStatement
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>
  exec(query: string): Promise<unknown>
  withSession(constraint?: string): D1Database
}
