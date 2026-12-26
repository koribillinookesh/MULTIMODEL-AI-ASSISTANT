import React, { useEffect, useRef } from 'react'
import mermaid from 'mermaid'

mermaid.initialize({ startOnLoad: false, theme: 'dark' })

export default function MermaidDiagram({ chart }) {
  const ref = useRef(null)

  useEffect(() => {
    if (!ref.current || !chart) return
    const id = `mmd_${Math.random().toString(36).slice(2, 9)}`
    mermaid
      .render(id, chart)
      .then(({ svg }) => {
        if (ref.current) ref.current.innerHTML = svg
      })
      .catch(() => {
        if (ref.current) ref.current.innerText = chart
      })
  }, [chart])

  return (
    <div
      ref={ref}
      style={{
        background: '#0b1220',
        padding: '12px',
        borderRadius: '8px',
        overflowX: 'auto',
        margin: '10px 0',
      }}
    />
  )
}