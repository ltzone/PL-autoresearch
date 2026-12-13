import { Citation, useCitations } from './Citations.jsx'
import React, { lazy, memo, Suspense } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import './message.css'

// Keep agent content passive. External resources load only on a user's click.
const components = {
  cite: Citation,
  img: ({ alt }) => alt || null,
  a: ({ href, children }) =>
    /^https?:\/\//i.test(href) ? (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    ) : (
      children
    ),
  table: ({ children }) => (
    <div className="table-scroll">
      <table>{children}</table>
    </div>
  ),
}

const MathMarkdown = lazy(() => import('./MathMarkdown.jsx'))

// A malformed response or a missing math chunk must not close the workspace.
class MessageBoundary extends React.Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <div className="message-source">{this.props.text}</div>
    ) : (
      this.props.children
    )
  }
}

export default memo(function Message({ text }) {
  const { remarkCitations } = useCitations()
  const plugins = [remarkGfm, remarkCitations]
  if (!text) return null
  const hasMath = /\$|\\[([]|(?:\x60{3,}|~{3,})\s*math\b/.test(text)
  const plain = (
    <Markdown remarkPlugins={plugins} components={components}>
      {text}
    </Markdown>
  )
  return (
    <div className="message">
      <MessageBoundary text={text}>
        {hasMath ? (
          <Suspense fallback={plain}>
            <MathMarkdown remarkPlugins={plugins} components={components}>
              {text}
            </MathMarkdown>
          </Suspense>
        ) : (
          plain
        )}
      </MessageBoundary>
    </div>
  )
})
