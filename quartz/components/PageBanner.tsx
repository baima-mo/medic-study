import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
import style from "./styles/pagebanner.scss"

/**
 * 页顶横幅体系（件6）：
 * - FM `stub: true`          → 黄色「待整理」横幅 (data-state="stub")
 * - FM `verified_until: YYYY-MM-DD` → 未过期绿色「核对至该日」横幅 (data-state="valid")
 *                                     过期红色横幅并追加「已过期，请复核」(data-state="expired")
 * - 两键都缺 → 不渲染 (return null)
 * 日期解析容错：非法日期一律按无键处理，不渲染、不 build fail。
 */

const DateRE = /^\d{4}-\d{2}-\d{2}$/

function parseDate(raw: unknown): Date | null {
  if (typeof raw !== "string") return null
  const s = raw.trim()
  if (!DateRE.test(s)) return null
  const [y, m, d] = s.split("-").map(Number)
  const date = new Date(y, m - 1, d)
  // 校验月/日合法（如 2027-02-31 会滚成 3 月，视为非法）
  if (
    date.getFullYear() !== y ||
    date.getMonth() !== m - 1 ||
    date.getDate() !== d
  ) {
    return null
  }
  return date
}

function formatDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

export default ((opts?: QuartzComponent) => {
  function PageBanner({ fileData }: QuartzComponentProps) {
    const fm = fileData.frontmatter as Record<string, unknown> | undefined

    // stub 横幅
    if (fm?.stub === true) {
      return (
        <div class="page-banner page-banner-stub" data-state="stub">
          <span class="page-banner-icon">📌</span>
          <span class="page-banner-text">本页为待整理状态，内容尚未完整核对。</span>
        </div>
      )
    }

    // verified_until 横幅
    const verifiedUntil = parseDate(fm?.verified_until)
    if (verifiedUntil) {
      const today = new Date()
      const todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate())
      const expired = verifiedUntil.getTime() < todayMid.getTime()
      return (
        <div
          class={`page-banner page-banner-${expired ? "expired" : "valid"}`}
          data-state={expired ? "expired" : "valid"}
        >
          <span class="page-banner-icon">{expired ? "⚠️" : "✅"}</span>
          <span class="page-banner-text">
            内容核对至 {formatDate(verifiedUntil)}
            {expired && "，已过期，请复核"}
          </span>
        </div>
      )
    }

    return null
  }

  PageBanner.css = style

  return PageBanner
}) satisfies QuartzComponentConstructor
