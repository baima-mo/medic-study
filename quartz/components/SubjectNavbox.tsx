import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
import { FullSlug, resolveRelative } from "../util/path"
import { collectSubjectFamilies, findSubjectFamilyOf } from "../util/subject"
import style from "./styles/subjectnavbox.scss"
import { JSX } from "preact"

export default (() => {
  const SubjectNavbox: QuartzComponent = ({ allFiles, fileData, displayClass }: QuartzComponentProps) => {
    const families = collectSubjectFamilies(allFiles)
    const hit = findSubjectFamilyOf(fileData.slug as FullSlug | undefined, families)
    if (!hit) return null
    const { family } = hit
    const myChapter =
      fileData.slug && typeof fileData.frontmatter?.chapter === "string"
        ? fileData.frontmatter.chapter
        : "未分章"
    // 本页同学科同章的名词格
    const myTerms =
      family.chapters.find((c) => c.name === myChapter)?.terms ??
      (family.chapters.find((c) => c.name === "未分章")?.terms ?? [])
    const isTail = myChapter === "未分章" || myChapter === "跨章总结"

    const rows: JSX.Element[] = family.chapters.map((ch) => (
      <tr>
        <th scope="row">{ch.name}</th>
        <td>
          {ch.name === myChapter || (isTail && ch.name === "未分章")
            ? ch.terms.map((t, i) => (
                <span key={t.slug}>
                  {i > 0 && " · "}
                  <a href={resolveRelative(fileData.slug!, t.slug)} class="internal">
                    {t.title}
                  </a>
                  {t.en && <small> {t.en}</small>}
                </span>
              ))
            : null}
        </td>
      </tr>
    ))

    return (
      <details class={`subject-navbox navbox-${family.subject} ${displayClass ?? ""}`} open>
        <summary>
          {family.subject} · {family.chapters.length} 章 · {family.totalTerms} 词条
        </summary>
        <table>
          <caption class="sr-only">{family.subject} 名词大家族</caption>
          <tbody>{rows}</tbody>
        </table>
        {myTerms.length === 0 && <p class="navbox-empty">本页未归入任何章节。</p>}
      </details>
    )
  }

  SubjectNavbox.css = style
  return SubjectNavbox
}) satisfies QuartzComponentConstructor
