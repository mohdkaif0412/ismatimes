'use client'

import {
  Button,
  toast,
  useAuth,
  useDocumentInfo,
  useForm,
  useFormFields,
  useFormModified,
  useTranslation,
} from '@payloadcms/ui'
import { useId, useState } from 'react'

import { atLeast } from '../../access/roles'
import { adminLanguage, say } from '../../admin/words'
import {
  ACTION_RULES,
  actionProblem,
  ACTIONS,
  canEditStory,
  isSensitive,
  STAGE_LABELS,
  stageOf,
  type Action,
  type Person,
  type StoryState,
} from '../../workflow/rules'

const NEEDS_NOTE: Partial<Record<Action, string>> = {
  send_back: 'रिपोर्टर को बताएँ कि क्या ठीक करना है (ज़रूरी नहीं)',
  remove: 'हटाने का कारण (ज़रूरी)',
}
/** Stands under the last button for as long as it cannot be pressed. */
const WHY_NOT: Partial<Record<Action, string>> = {
  remove: 'पहले हटाने का कारण लिखें।',
  schedule: 'पहले छपने का दिन और समय चुनें।',
}

const WAIT = 'कृपया रुकें…'

/** The buttons that move a story through the newsroom. The server checks every step again. */
export function WorkflowPanel() {
  const { id } = useDocumentInfo()
  const { user } = useAuth()
  const language = adminLanguage(useTranslation().i18n.language)
  const t = (text: string) => say(text, language)
  const { submit } = useForm()
  const modified = useFormModified()
  const story = useFormFields(([fields]): StoryState & { approvedBy?: unknown } => ({
    workflow: fields.workflow?.value,
    createdBy: fields.createdBy?.value,
    lastEditedBy: fields.lastEditedBy?.value,
    sensitiveKinds: fields.sensitiveKinds?.value,
    approvedBy: fields.approvedBy?.value,
  }))
  const [open, setOpen] = useState<Action | null>(null)
  const [note, setNote] = useState('')
  const [time, setTime] = useState('')
  const [busy, setBusy] = useState<Action | 'save' | null>(null)
  const hint = useId()

  if (!id || !user) return null
  const person = user as unknown as Person
  const actions = ACTIONS.filter((action) => !actionProblem(action, person, story))

  // Editors have the publish button at the top. For everybody else, sending is the main step.
  const main: Action | null = atLeast(user as never, 'editor') ? null : 'submit'

  const sendDraft = () =>
    submit({
      action: `/api/articles/${id}?draft=true&depth=0`,
      method: 'PATCH',
      overrides: { _status: 'draft' },
      skipValidation: true,
      disableSuccessStatus: true,
    })
  async function saveDraft() {
    setBusy('save')
    await sendDraft().finally(() => setBusy(null))
  }

  async function run(action: Action) {
    setBusy(action)
    try {
      if (modified && !(await sendDraft())?.res.ok) return
      const response = await fetch(`/api/articles/${id}/workflow`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          ...(note.trim() && { note: note.trim() }),
          ...(action === 'schedule' && time && { publishAt: new Date(time).toISOString() }),
        }),
      })
      if (response.ok) {
        window.location.reload()
        return
      }
      const body = await response.json().catch(() => null)
      const error = body?.errors?.[0]
      const messages: string[] = error?.data?.errors?.map(
        (item: { message: string }) => item.message,
      )
      for (const message of messages?.length ? messages : [error?.message ?? 'काम नहीं हुआ।']) {
        toast.error(t(message), { duration: 10_000 })
      }
    } catch {
      toast.error(t('इंटरनेट या सर्वर की समस्या है। दोबारा कोशिश करें।'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <section aria-label={t('खबर की स्थिति')} className="workflow-panel">
      <p style={{ margin: 0 }}>
        {t('स्थिति')}:{' '}
        <strong className={`stage stage--${stageOf(story)}`}>
          {t(STAGE_LABELS[stageOf(story)])}
        </strong>
      </p>
      {isSensitive(story) && (
        <p style={{ margin: '4px 0 0' }}>
          {t('संवेदनशील खबर')}: {t(story.approvedBy ? 'मंज़ूरी दर्ज है' : 'दूसरे व्यक्ति की मंज़ूरी बाकी है')}
        </p>
      )}
      {canEditStory(person, story) && stageOf(story) === 'draft' && (
        <Button
          buttonStyle="secondary"
          className="workflow-save"
          disabled={Boolean(busy) || !modified}
          margin={false}
          extraButtonProps={{
            style: { width: '100%', marginTop: 8 },
            'aria-busy': busy === 'save',
          }}
          onClick={() => void saveDraft()}
        >
          {t(busy === 'save' ? WAIT : modified ? 'ड्राफ़्ट सेव करें' : 'ड्राफ़्ट सेव है')}
        </Button>
      )}
      {actions.map((action) => {
        const needsForm = action === 'schedule' || action in NEEDS_NOTE
        const isOpen = open === action
        const cannotSend = (action === 'remove' && !note.trim()) || (action === 'schedule' && !time)
        return (
          <div key={action}>
            <Button
              buttonStyle={
                action === 'remove' ? 'error' : action === main ? 'primary' : 'secondary'
              }
              className={`workflow-${action}`}
              disabled={Boolean(busy)}
              margin={false}
              extraButtonProps={{
                style: { width: '100%', marginTop: 8 },
                ...(needsForm ? { 'aria-expanded': isOpen } : { 'aria-busy': busy === action }),
              }}
              onClick={() => {
                if (!needsForm) return void run(action)
                setNote('')
                setOpen(isOpen ? null : action)
              }}
            >
              {t(busy === action && !needsForm ? WAIT : ACTION_RULES[action].label)}
            </Button>
            {isOpen && (
              <div style={{ padding: '8px 0' }}>
                <label style={{ display: 'block' }}>
                  {t(NEEDS_NOTE[action] ?? 'कब छपे (आपके कंप्यूटर का समय)')}
                  {action === 'schedule' ? (
                    <input
                      type="datetime-local"
                      name="workflow-time"
                      value={time}
                      onChange={(event) => setTime(event.target.value)}
                      style={{ display: 'block', width: '100%', padding: 8, marginTop: 4 }}
                    />
                  ) : (
                    <textarea
                      name="workflow-note"
                      rows={3}
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      style={{ display: 'block', width: '100%', padding: 8, marginTop: 4 }}
                    />
                  )}
                </label>
                <Button
                  className="workflow-confirm"
                  disabled={Boolean(busy) || cannotSend}
                  margin={false}
                  extraButtonProps={{
                    style: { marginTop: 8 },
                    'aria-busy': busy === action,
                    ...(cannotSend && { 'aria-describedby': hint }),
                  }}
                  onClick={() => void run(action)}
                >
                  {t(busy === action ? WAIT : 'पक्का करें')}
                </Button>
                {cannotSend && (
                  <p id={hint} className="it-why">
                    {t(WHY_NOT[action]!)}
                  </p>
                )}
              </div>
            )}
          </div>
        )
      })}
    </section>
  )
}
