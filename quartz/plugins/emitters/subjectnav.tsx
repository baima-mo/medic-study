import { QuartzEmitterPlugin } from "../types"
import { QuartzComponentProps } from "../../components/types"
import HeaderConstructor from "../../components/Header"
import BodyConstructor from "../../components/Body"
import { pageResources, renderPage } from "../../components/renderPage"
import { ProcessedContent, QuartzPluginData, defaultProcessedContent } from "../vfile"
import { FullPageLayout } from "../../cfg"
import { FullSlug, joinSegments, pathToRoot, resolveRelative } from "../../util/path"
import { defaultListPageLayout, sharedPageComponents } from "../../../quartz.layout"
import { collectSubjectFamilies, SubjectFamily, SubjectChapter } from "../../util/subject"
import { write } from "./helpers"
import { BuildCtx } from "../../util/ctx"
import { StaticResources } from "../../util/resources"
import { JSX } from "preact"

// 尾桶置底顺序：跨章总结 → 未分章 → 解析失败
const TAIL_ORDER = ["跨章总结", "未分章", "解析失败"]

function splitChapters(chapters: SubjectChapter[]): {
  main: SubjectChapter[]
  tail: SubjectChapter[]
} {
  const main: SubjectChapter[] = []
  const tailByOrder: SubjectChapter[] = []
  for (const ch of chapters) {
    const idx = TAIL_ORDER.indexOf(ch.name)
    if (idx === -1) main.push(ch)
    else tailByOrder[idx] = ch
  }
  const tail = tailByOrder.filter((c): c is SubjectChapter => !!c)
  return { main, tail }
}

function SubjectNavPageBody({ fileData, allFiles }: QuartzComponentProps) {
  const families = collectSubjectFamilies(allFiles)
  const slug = fileData.slug as FullSlug | undefined
  const fm = fileData.frontmatter ?? {}
  const title = typeof fm.title === "string" ? fm.title : ""
  // 页面 slug：06_学习树/<领域>/<学科>导航，标题「<学科>导航」
  const subject = title.replace(/导航$/, "")
  const family: SubjectFamily | undefined = families.find((f) => f.subject === subject)
  if (!slug || !family) return null

  const { main, tail } = splitChapters(family.chapters)
  const ordered = [...main, ...tail]

  const anchorRow: JSX.Element[] = ordered.map((ch, i) => (
    <a href={"#ch-" + (i + 1)}>
      {ch.name} <sup>{ch.terms.length}</sup>
    </a>
  ))

  const sections: JSX.Element[] = ordered.map((ch, i) => (
    <section data-chapter={ch.name} id={"ch-" + (i + 1)}>
      <h2>
        {ch.name} <small>{ch.terms.length} 词条</small>
      </h2>
      <ul class="subject-nav-terms">
        {ch.terms.map((t) => (
          <li>
            <a href={resolveRelative(slug, t.slug)} class="internal">
              {t.title}
            </a>
            {t.en && <small> {t.en}</small>}
          </li>
        ))}
      </ul>
    </section>
  ))

  return (
    <div class="subject-nav-page">
      <nav class="subject-nav-anchors">{anchorRow}</nav>
      {sections}
    </div>
  )
}

async function* emitSubjectNavPages(
  ctx: BuildCtx,
  allFiles: QuartzPluginData[],
  opts: FullPageLayout,
  resources: StaticResources,
) {
  const cfg = ctx.cfg.configuration
  const families = collectSubjectFamilies(allFiles)
  for (const family of families) {
    const slug = joinSegments("06_学习树", family.domain, `${family.subject}导航`) as FullSlug
    const [tree, file] = defaultProcessedContent({
      slug,
      frontmatter: {
        title: `${family.subject}导航`,
        tags: [],
      },
    }) as ProcessedContent
    const externalResources = pageResources(pathToRoot(slug), resources)
    const componentData: QuartzComponentProps = {
      ctx,
      fileData: file.data,
      externalResources,
      cfg,
      children: [],
      tree,
      allFiles,
    }
    const content = renderPage(cfg, slug, componentData, opts, externalResources)
    yield write({ ctx, content, slug, ext: ".html" })
  }
}

export const SubjectNavPage: QuartzEmitterPlugin = () => {
  const opts: FullPageLayout = {
    ...sharedPageComponents,
    ...defaultListPageLayout,
    pageBody: SubjectNavPageBody,
  }
  const { head: Head, header, beforeBody, pageBody, afterBody, left, right, footer: Footer } = opts
  const Header = HeaderConstructor()
  const Body = BodyConstructor()

  return {
    name: "SubjectNavPage",
    getQuartzComponents() {
      return [
        Head,
        Header,
        Body,
        ...header,
        ...beforeBody,
        pageBody,
        ...afterBody,
        ...left,
        ...right,
        Footer,
      ]
    },
    async *emit(ctx, content, resources) {
      const allFiles = content.map((c) => c[1].data)
      yield* emitSubjectNavPages(ctx, allFiles, opts, resources)
    },
    async *partialEmit(ctx, content, resources, changeEvents) {
      const allFiles = content.map((c) => c[1].data)
      // 任何变更都可能影响聚合，重建全部导航页
      if (changeEvents.length > 0) {
        yield* emitSubjectNavPages(ctx, allFiles, opts, resources)
      }
    },
  }
}
