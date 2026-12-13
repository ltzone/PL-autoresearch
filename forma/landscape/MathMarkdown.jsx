import React from 'react'
import Markdown from 'react-markdown'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import { latexDelimiters } from './latex.mjs'
import 'katex/dist/katex.min.css'

const render = [
  [
    rehypeKatex,
    {
      trust: false,
      maxExpand: 500,
      maxSize: 20,
      strict: 'ignore',
      errorColor: 'var(--danger)',
    },
  ],
]

export default function MathMarkdown({ remarkPlugins, ...props }) {
  const syntax = [...remarkPlugins, remarkMath, latexDelimiters]
  return <Markdown {...props} remarkPlugins={syntax} rehypePlugins={render} />
}
