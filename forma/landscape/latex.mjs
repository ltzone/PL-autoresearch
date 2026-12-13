// Extend remark-math at the Markdown tokenizer so code spans, fenced blocks,
// and ordinary backslash escapes retain their original meaning.
export function latexDelimiters() {
  const slash = 92
  const pairs = new Map([
    [40, 41],
    [91, 93],
  ]) // \( … \) and \[ … \]
  const extensions = this.data('micromarkExtensions')
  extensions.push({ text: { [slash]: { name: 'latexDelimiter', tokenize } } })

  function tokenize(effects, ok, nok) {
    let close
    return start
    function start(code) {
      effects.enter('mathText')
      effects.enter('mathTextSequence')
      effects.consume(code)
      return open
    }
    function open(code) {
      close = pairs.get(code)
      if (!close) return nok(code)
      effects.consume(code)
      effects.exit('mathTextSequence')
      return content
    }
    // Micromark represents CR, LF and CRLF with codes -3 through -5.
    function content(code) {
      if (code === null) return nok(code)
      if (code === slash) {
        effects.enter('mathTextSequence')
        effects.consume(code)
        return command
      }
      if (code < -2) {
        effects.enter('lineEnding')
        effects.consume(code)
        effects.exit('lineEnding')
        return content
      }
      effects.enter('mathTextData')
      return data(code)
    }
    function data(code) {
      if (code === null || code === slash || code < -2) {
        effects.exit('mathTextData')
        return content(code)
      }
      effects.consume(code)
      return data
    }
    function command(code) {
      const token = effects.exit('mathTextSequence')
      if (code === close) {
        effects.enter('mathTextSequence')
        effects.consume(code)
        effects.exit('mathTextSequence')
        effects.exit('mathText')
        return ok
      }
      token.type = 'mathTextData'
      if (code === slash) {
        effects.enter('mathTextData')
        effects.consume(code)
        effects.exit('mathTextData')
        return content
      }
      return content(code)
    }
  }

  // One-line double-dollar math also needs display layout.
  return (tree, file) => {
    function visit(node) {
      if (node.type === 'inlineMath') {
        const start = node.position.start.offset
        const delimiter = file.value.slice(start, start + 2)
        if (delimiter === '$$' || delimiter === '\\[')
          node.data.hProperties.className = ['language-math', 'math-display']
      }
      node.children?.forEach(visit)
    }
    visit(tree)
  }
}
