// Only resolve IDs present in the current workspace. Longer keys win when
// two IDs share a prefix, including IDs with dots, colons or hyphens.
export function indexPapers(papers) {
  const byId = new Map(papers.map((p) => [p.id, p]))
  const keys = [...byId.keys()]
    .sort((a, b) => b.length - a.length)
    .map((id) => id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const pattern = keys.length
    ? new RegExp(
        '(?<![A-Za-z0-9_])(' + keys.join('|') + ')(?![A-Za-z0-9_])',
        'g',
      )
    : null
  function split(text) {
    if (!pattern || !text) return [text]
    return text.split(pattern).map((part, i) => (i % 2 ? byId.get(part) : part))
  }
  // Run before KaTeX and only on prose. Never create nested anchors or
  // rewrite fenced code, math, link destinations, or inline expressions.
  function remarkCitations() {
    function visit(node) {
      if (
        !node.children ||
        ['link', 'linkReference', 'definition'].includes(node.type)
      )
        return
      node.children = node.children.flatMap((child) => {
        if (child.type === 'inlineCode' && byId.has(child.value))
          return cite(child.value)
        if (child.type !== 'text') {
          visit(child)
          return child
        }
        return split(child.value)
          .filter(Boolean)
          .map((part) =>
            typeof part === 'string'
              ? { type: 'text', value: part }
              : cite(part.id),
          )
      })
    }
    function cite(id) {
      return {
        type: 'citation',
        data: { hName: 'cite', hChildren: [{ type: 'text', value: id }] },
      }
    }
    return visit
  }
  return { byId, split, remarkCitations }
}
