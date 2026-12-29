/// <reference types="@cloudflare/workers-types" />
/** D1 查询薄封装：全站统一走 q()，参数必须绑定，禁止字符串拼接 SQL。 */

export async function q<T>(
  db: D1Database,
  sql: string,
  ...params: unknown[]
): Promise<T[]> {
  const { results } = await db.prepare(sql).bind(...params).all<T>();
  return results ?? [];
}

/** 只取第一行（或 null）。 */
export async function qOne<T>(
  db: D1Database,
  sql: string,
  ...params: unknown[]
): Promise<T | null> {
  const rows = await q<T>(db, sql, ...params);
  return rows.length > 0 ? rows[0] : null;
}
