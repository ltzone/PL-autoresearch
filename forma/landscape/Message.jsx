import React, { memo } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import './message.css'

// Keep agent content passive. External resources load only on a user's click.
const components = {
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

const plugins = [remarkGfm]

export default memo(function Message({ text }) {
  if (!text) return null
  return (
    <div className="message">
      <Markdown remarkPlugins={plugins} components={components}>
        {text}
      </Markdown>
    </div>
  )
})
