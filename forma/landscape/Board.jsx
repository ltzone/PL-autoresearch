import React from 'react'
export default function Board({ b, close }) {
  return (
    <main>
      <h1>{b.landscape.name}</h1>
      <p>
        {b.ideas.length} ideas · {b.papers.length} papers
      </p>
      <button onClick={close}>Disconnect</button>
    </main>
  )
}
