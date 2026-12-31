import { FullSlug } from "./path"

export interface SubjectTerm {
  slug: FullSlug
  title: string
  en?: string
  chapter: string
}

export interface SubjectChapter {
  name: string
  sortKey: number // -1 = 尾桶（未分章/跨章总结/解析失败），否则为章序号或 0（字典序回退按 name 排）
  terms: SubjectTerm[]
}

export interface SubjectFamily {
  subject: string
  domain: string
  chapters: SubjectChapter[]
  totalTerms: number
}

const TAIL_BUCKETS = new Set(["未分章", "跨章总结", "解析失败"])

/** 宽松章序解析：前缀整数→章序号；无数字→0（回退字典序）；三尾桶→-1 */
function chapterSortKey(chapter: string): number {
  if (TAIL_BUCKETS.has(chapter)) return -1
  const m = chapter.match(/^(\d+)/)
  return m ? parseInt(m[1], 10) : 0
}

export function sortChapters(chapters: SubjectChapter[]): SubjectChapter[] {
  return [...chapters].sort((a, b) => {
    const ka = a.sortKey
    const kb = b.sortKey
    // 尾桶(-1)置尾
    if (ka === -1 && kb === -1) return a.name.localeCompare(b.name, "zh")
    if (ka === -1) return 1
    if (kb === -1) return -1
    // 前缀整数(>0)按章号；无数字(0)按字典序，且排在有编号章之后
    if (ka > 0 && kb > 0 && ka !== kb) return ka - kb
    if (ka > 0 && kb === 0) return -1
    if (ka === 0 && kb > 0) return 1
    return a.name.localeCompare(b.name, "zh")
  })
}

/**
 * 从 allFiles 聚合「学科 × chapter × 名词」。
 * 只取路径含 01_笔记/ 且段内含 04_名词 的 md；过滤 status==="draft"。
 * 学科 = 04_名词 段的前一段（…/<领域>/<学科>/04_名词/…）。
 */
export function collectSubjectFamilies(
  allFiles: { slug?: FullSlug; frontmatter?: Record<string, unknown> }[],
): SubjectFamily[] {
  const bySubject = new Map<string, SubjectFamily>()

  for (const f of allFiles) {
    const slug = f.slug
    if (!slug) continue
    const segments = slug.split("/")
    const nounIdx = segments.findIndex((s) => s === "04_名词")
    if (nounIdx < 1) continue
    if (!segments.some((s) => s === "01_笔记")) continue
    const fm = (f.frontmatter ?? {}) as Record<string, unknown>
    if (fm.status === "draft") continue

    const subject = segments[nounIdx - 1]
    const domain = segments[nounIdx - 2] ?? ""
    const chapterRaw = typeof fm.chapter === "string" ? fm.chapter : ""
    const chapter = chapterRaw || "未分章"

    let family = bySubject.get(subject)
    if (!family) {
      family = { subject, domain, chapters: [], totalTerms: 0 }
      bySubject.set(subject, family)
    }

    let ch = family.chapters.find((c) => c.name === chapter)
    if (!ch) {
      ch = { name: chapter, sortKey: chapterSortKey(chapter), terms: [] }
      family.chapters.push(ch)
    }
    const title =
      typeof fm.title === "string" && fm.title ? fm.title : segments[segments.length - 1]
    ch.terms.push({
      slug,
      title,
      en: typeof fm.en === "string" && fm.en ? fm.en : undefined,
      chapter,
    })
    family.totalTerms++
  }

  for (const family of bySubject.values()) {
    family.chapters = sortChapters(family.chapters)
    for (const ch of family.chapters) {
      ch.terms.sort((a, b) => a.title.localeCompare(b.title, "zh"))
    }
  }
  return [...bySubject.values()]
}

/** 归一化 chapter 到桶名：宽松解析后仍是三尾桶之一或空则归「未分章」 */
export function normalizeChapter(chapter: unknown): string {
  if (typeof chapter !== "string" || !chapter) return "未分章"
  return chapter
}

/** 判定某页是否属于某学科名词区，返回其 family 与本页 chapter；不属于则 null */
export function findSubjectFamilyOf(
  slug: FullSlug | undefined,
  families: SubjectFamily[],
): { family: SubjectFamily; chapter: string } | null {
  if (!slug) return null
  const segments = slug.split("/")
  const nounIdx = segments.findIndex((s) => s === "04_名词")
  if (nounIdx < 1) return null
  const subject = segments[nounIdx - 1]
  const family = families.find((f) => f.subject === subject)
  if (!family) return null
  return { family, chapter: "" }
}
