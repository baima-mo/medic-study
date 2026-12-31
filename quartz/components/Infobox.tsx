import { QuartzComponentConstructor, QuartzComponentProps } from "./types"
import style from "./styles/infobox.scss"

interface Field {
  label: string
  value: string | string[] | undefined
}

const normalize = (v: unknown): string | string[] | undefined => {
  if (v === undefined || v === null) return undefined
  if (Array.isArray(v)) {
    const arr = v.map(String).filter((s) => s.length > 0)
    return arr.length > 0 ? arr : undefined
  }
  const s = String(v)
  return s.length > 0 ? s : undefined
}

/** 从文件路径解析学科目录段：content/01_笔记/<领域>/<学科>/... → <学科> */
function parseSubject(filePath?: string): string | undefined {
  if (!filePath) return undefined
  const parts = filePath.split("/")
  const i = parts.indexOf("01_笔记")
  if (i !== -1 && parts[i + 2]) return parts[i + 2]
  // 兜底：取 04_名词 等段子目录的上一级
  const j = parts.findIndex((p) => p === "04_名词")
  if (j > 0) return parts[j - 1]
  return undefined
}

function formatModified(fileData: QuartzComponentProps["fileData"]): string | undefined {
  const d = fileData.dates?.modified ?? fileData.modified
  if (!d) return undefined
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

export default (() => {
  const Infobox: QuartzComponent = ({ fileData }: QuartzComponentProps) => {
    const fm = fileData.frontmatter as Record<string, unknown> | undefined
    if (!fm || fm.type !== "名词概念") return null

    const fields: Field[] = [
      { label: "学科", value: normalize(parseSubject(fileData.filePath)) },
      { label: "章节", value: normalize(fm.chapter) },
      { label: "英文名", value: normalize(fm.en) },
      { label: "教材", value: normalize(fm.textbook) },
      { label: "状态", value: normalize(fm.status) },
      { label: "更新", value: normalize(fm.updated) ?? formatModified(fileData) },
    ]

    const rendered = fields.filter((f) => f.value !== undefined)
    if (rendered.length === 0) return null

    return (
      <div class="infobox-wrap">
        <table class="infobox">
          <tbody>
            {rendered.map((f) => {
              const values = Array.isArray(f.value) ? f.value : [f.value as string]
              return (
                <tr>
                  <th scope="row">{f.label}</th>
                  <td>
                    {values.map((v) => (
                      <div class="infobox-value">{v}</div>
                    ))}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    )
  }

  Infobox.css = style

  return Infobox
}) satisfies QuartzComponentConstructor
