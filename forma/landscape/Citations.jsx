import React, {
  createContext,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react'
import { ArrowRight, BookOpen, ExternalLink } from 'lucide-react'
import {
  autoUpdate,
  flip,
  offset,
  shift,
  FloatingPortal,
  FloatingFocusManager,
  safePolygon,
  useDismiss,
  useFloating,
  useFocus,
  useHover,
  useInteractions,
  useRole,
} from '@floating-ui/react'
import { useUI } from './Preferences'
import { indexPapers } from './paperIndex.mjs'
import './citations.css'

const Catalog = createContext(null)
export const useCitations = () => useContext(Catalog)

export function Citations({ papers, open, children }) {
  const index = useMemo(() => indexPapers(papers), [papers])
  const value = useMemo(() => ({ ...index, open }), [index, open])
  return <Catalog.Provider value={value}>{children}</Catalog.Provider>
}

export function Cited({ text }) {
  const { split } = useCitations()
  return split(text).map((part, i) =>
    typeof part === 'string' || !part ? (
      part
    ) : (
      <Citation key={i}>{part.id}</Citation>
    ),
  )
}

export function Citation({ children }) {
  const { byId, open } = useCitations()
  const paper = byId.get(children)
  return paper ? <PaperLink paper={paper} open={open} /> : children
}

function PaperLink({ paper, open }) {
  const { tr } = useUI()
  const [visible, setVisible] = useState(false)
  const pointer = useRef(null)
  const { refs, floatingStyles, context } = useFloating({
    open: visible,
    onOpenChange: (next, event, reason) => {
      // Browsers can emit a synthetic mouseleave immediately after a tap.
      if (reason === 'hover' && pointer.current && pointer.current !== 'mouse')
        return
      setVisible(next)
    },
    placement: 'bottom-start',
    strategy: 'fixed',
    middleware: [offset(7), flip({ padding: 12 }), shift({ padding: 12 })],
    whileElementsMounted: autoUpdate,
  })
  const { getReferenceProps, getFloatingProps } = useInteractions([
    useHover(context, {
      mouseOnly: true,
      delay: { open: 160 },
      handleClose: safePolygon(),
    }),
    useFocus(context, { visibleOnly: false }),
    useDismiss(context, { ancestorScroll: true }),
    useRole(context),
  ])
  const href = '#paper-' + encodeURIComponent(paper.id)
  function go(e) {
    e.preventDefault()
    setVisible(false)
    open(paper)
  }
  return (
    <>
      <a
        href={href}
        className="citation"
        ref={refs.setReference}
        {...getReferenceProps({
          onPointerEnter: (e) => {
            pointer.current = e.pointerType
          },
          onPointerDown: (e) => {
            pointer.current = e.pointerType
          },
          onClick: (e) => {
            if (
              e.detail &&
              (pointer.current === 'touch' || pointer.current === 'pen')
            ) {
              e.preventDefault()
              setVisible(true)
            } else go(e)
          },
        })}
      >
        {paper.id}
      </a>
      {visible && (
        <FloatingPortal>
          <FloatingFocusManager
            context={context}
            modal={false}
            initialFocus={-1}
            returnFocus={false}
          >
            <div
              className="paper-preview"
              ref={refs.setFloating}
              style={floatingStyles}
              {...getFloatingProps({ 'aria-label': paper.title })}
            >
              <div className="paper-key">
                <BookOpen size={14} />
                {paper.id}
                {paper.year && <span>{paper.year}</span>}
              </div>
              <strong>{paper.title}</strong>
              {paper.authors?.length > 0 && (
                <div className="paper-authors">{paper.authors.join(', ')}</div>
              )}
              {paper.citation && (
                <div className="paper-venue">{paper.citation}</div>
              )}
              <div className="paper-actions">
                <a href={href} onClick={go}>
                  {tr('View in Literature')} <ArrowRight size={14} />
                </a>
                {/^https?:\/\//i.test(paper.url) && (
                  <a href={paper.url} target="_blank" rel="noopener noreferrer">
                    {tr('Publication')} <ExternalLink size={13} />
                  </a>
                )}
              </div>
            </div>
          </FloatingFocusManager>
        </FloatingPortal>
      )}
    </>
  )
}
