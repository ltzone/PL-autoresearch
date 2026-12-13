import { useState, useContext, useEffect, useRef } from 'react'
import { Language } from './locale.ts'
import { type Connection, connect, CloudError } from './workspace.ts'

export function CloudPanel({
  cloud,
  change,
  saving,
}: {
  cloud?: Connection
  change: (value?: Connection) => void
  saving: boolean
}) {
  const zh = useContext(Language) === 'zh'
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const active = useRef(true)
  useEffect(
    () => () => {
      active.current = false
    },
    [],
  )
  return cloud ? (
    <>
      <p>
        {cloud.alias} · {cloud.model}
      </p>
      <p>
        {zh
          ? '云端工作区仅限持码者访问。请勿分享个人访问码。退出或刷新后需重新登录，未发送的草稿会清除。已提交的任务会继续运行。'
          : 'Keep your code private. Refreshing or signing out clears unsent drafts and requires your code again. Submitted jobs keep running.'}
      </p>
      <div className="end">
        <button disabled={saving} onClick={() => change()}>
          {zh ? '退出登录' : 'Sign out'}
        </button>
      </div>
    </>
  ) : (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        const token = String(new FormData(e.currentTarget).get('invite')).trim()
        setBusy(true)
        setError('')
        try {
          const connection = await connect(token, zh)
          if (active.current) change(connection)
        } catch (e) {
          setError(
            e instanceof CloudError && [401, 403].includes(e.status)
              ? zh
                ? '访问码无效或已停用。'
                : 'Invalid or disabled access code.'
              : zh
                ? '云服务暂时不可用。'
                : 'Cloud unavailable. Try again later.',
          )
          setBusy(false)
        }
      }}
    >
      <label>
        {zh ? '个人访问码' : 'Access code'}
        <input type="password" name="invite" autoComplete="off" autoFocus required />
      </label>
      <p>
        {zh
          ? '本地工作区不会上传。云端工作区会在 Google Cloud 保存已发送的对话、批注、文档、附件、版本和验证结果，供课题组研究与回放。未发送草稿只在当前页面保存。'
          : 'Your local workspace stays on this device. Google Cloud stores sent discussions, comments, documents, attachments, versions and results for research and replay by the study team. Unsent cloud drafts last only until refresh or sign-out.'}
      </p>
      <p>
        {zh
          ? '模型请求会将对应文档、问题及同一讨论的历史或指定验证内容发给课题组的 Sub2API。开启联网后，搜索词可被发送至外部搜索服务。请勿提交机密信息。每个访问码每天最多提交 100 次。'
          : 'The group’s Sub2API receives the selected document, question and same-thread history or the requested verification target. When web search is enabled, queries may reach external search services. Avoid confidential material. Limit of 100 jobs per code per day.'}
      </p>
      <label className="consent">
        <input type="checkbox" required />
        {zh ? '我同意以上数据使用方式' : 'I agree to this use of my data'}
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="end">
        <button disabled={busy} className="primary">
          {busy ? '…' : zh ? '登录' : 'Sign in'}
        </button>
      </div>
    </form>
  )
}
