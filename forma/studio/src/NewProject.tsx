import { useContext, useRef, useState } from 'react'
import { FileText, Upload, X, ArrowRight } from 'lucide-react'
import { Language, useText } from './locale.ts'
import { createProject, extensions, readSpec, type Attachment } from './project.ts'
import type { Branch } from './model.ts'
import './project.css'

export function NewProject({ online, create }: { online: boolean; create: (b: Branch) => void }) {
  const t = useText()
  const zh = useContext(Language) === 'zh'
  const [goal, setGoal] = useState('')
  const [title, setTitle] = useState('')
  const [file, setFile] = useState<Attachment>()
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const picker = useRef<HTMLInputElement>(null)
  async function attach(f: File) {
    setReading(true)
    setFile(undefined)
    setError('')
    try {
      setFile(await readSpec(f))
    } catch (e) {
      setError(
        e instanceof Error && e.message === 'size'
          ? t('Choose a file up to 96 KB.')
          : t('Choose a non-empty UTF-8 file in one of the supported formats.'),
      )
    } finally {
      setReading(false)
    }
  }
  const ready = !!(title.trim() && goal.trim() && !reading && !error)
  return (
    <form
      className={'newProject' + (dragging ? ' dragging' : '')}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        if (reading || !e.dataTransfer.files.length) return
        if (e.dataTransfer.files.length > 1) {
          setError(t('Choose only one specification.'))
          return
        }
        void attach(e.dataTransfer.files[0])
      }}
      onSubmit={(e) => {
        e.preventDefault()
        if (!ready) return
        create(createProject({ title, goal, file }, zh))
      }}
    >
      <label>
        {t('Project name')}
        <input
          name="name"
          maxLength={100}
          required
          autoFocus
          placeholder={t('e.g. Recursive subtyping')}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <label>
        {t('Initial design goal')}
        <textarea
          name="goal"
          rows={4}
          required
          maxLength={5000}
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          placeholder={t(
            'What should the design make possible? Give an example or a property you want to preserve.',
          )}
        />
      </label>
      <div className="attachmentLabel">
        {t('Existing specification')} <span>{t('Optional')}</span>
      </div>
      <input
        ref={picker}
        type="file"
        hidden
        accept={extensions}
        aria-label={t('Existing specification')}
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) void attach(f)
        }}
      />
      {file ? (
        <div className="attachment">
          <FileText />
          <span>{file.name}</span>
          <button
            type="button"
            aria-label={t('Remove file')}
            onClick={() => {
              setFile(undefined)
              setError('')
            }}
          >
            <X />
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="attach"
          disabled={reading}
          onClick={() => picker.current?.click()}
        >
          <Upload /> {t('Choose or drop a file')} <small>MD · TXT · TEX · LEAN &nbsp; ≤ 96 KB</small>
        </button>
      )}
      {error && (
        <div className="fileError" role="alert">
          {error}
          <button type="button" onClick={() => setError('')}>
            {t('Dismiss')}
          </button>
        </div>
      )}
      <p>
        {online
          ? t(
              'The model will use your goal and optional file to draft a project overview and start the discussion. Your original input stays in v1.',
            )
          : t(
              'Local mode saves your goal and file in this browser. Sign in before creating a project for a model-generated overview and first reply.',
            )}
      </p>
      <div className="end">
        <button className="primary" disabled={!ready}>
          {online ? t('Create and start discussion') : t('Create locally')} <ArrowRight />
        </button>
      </div>
    </form>
  )
}
