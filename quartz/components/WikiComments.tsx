import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
import { classNames } from "../util/lang"
// @ts-ignore
import wikiCommentsScript from "./scripts/wiki-comments-all.inline"

export default (() => {
  const WikiComments: QuartzComponent = ({ displayClass, fileData }: QuartzComponentProps) => {
    // frontmatter comments:false → 本页不渲染评论区（对齐旧 Comments.tsx 判定）
    const c = fileData.frontmatter?.comments
    const disabled = typeof c !== "undefined" && (!c || c === "false")
    if (disabled) {
      return <></>
    }
    return (
      <div id="wiki-comments" class={classNames(displayClass)} data-slug={fileData.slug ?? ""}>
        <noscript>评论功能需要启用 JavaScript。</noscript>
      </div>
    )
  }

  WikiComments.afterDOMLoaded = wikiCommentsScript

  return WikiComments
}) satisfies QuartzComponentConstructor
