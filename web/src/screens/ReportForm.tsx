import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ui } from '../../../shared/copy.ts'
import { DEMO_CODE } from '../../../shared/demo.ts'
import { MedIcon } from '../components/MedIcon.tsx'
import { href } from '../route.ts'
import { sendReport, type ReportBody, type SendResult } from '../send.ts'
import type { Snapshot } from '../snapshot.ts'

type FormState = 'in_stock' | 'low' | 'out'
const CHOICES: FormState[] = ['in_stock', 'low', 'out']

interface Props { snapshot: Snapshot; id: string; item: string; practice: boolean; onSent: (items: string[]) => void; loading?: boolean }

export function ReportForm({ snapshot, id, item, practice, onSent, loading = false }: Props) {
  const [states, setStates] = useState<Record<string, FormState>>({})
  const [code, setCode] = useState('')
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState<SendResult | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const doneRef = useRef<HTMLDivElement>(null)
  const done = result?.ok ? result : null
  useEffect(() => { if (done) doneRef.current?.focus() }, [done])
  const f = snapshot.facilities.find((x) => x.id === id)

  const back = (
    <a className="back" href={href.clinic(id, item)}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
      {ui.backToClinic}
    </a>
  )
  if (!f) return <header className="top">{back}<h1>{loading ? ui.loading : ui.unknownClinic}</h1></header>

  const toggle = (itemId: string, s: FormState) =>
    setStates((prev) => {
      const next = { ...prev }
      if (next[itemId] === s) delete next[itemId]
      else next[itemId] = s
      return next
    })

  async function submit(e: FormEvent) {
    e.preventDefault()
    setProblem(null)
    if (!Object.keys(states).length) return setProblem(ui.chooseOne)
    setSending(true)
    const body: ReportBody = { facility_id: id, code, states, practice }
    const r = await sendReport(fetch, body)
    setSending(false)
    if (r.ok) {
      setResult(r)
      setCode('')
      if (!r.practice) onSent(Object.keys(states))
    } else setProblem(r.message) // the choices stay filled in
  }

  return (
    <>
      <header className="top">
        {back}
        <h1>{ui.reportTitle}</h1>
        <p>{f.name}</p>
      </header>
      {practice && <p className="banner" role="note">{ui.practiceBanner} {ui.practiceHint}</p>}

      <form className="report" onSubmit={submit} noValidate>
        <p className="pad note">{ui.formIntro}</p>
        {snapshot.items.map((it) => (
          <fieldset key={it.id} className="choice" disabled={!!done}>
            <legend className="name with-tile"><MedIcon item={it.id} />{it.name}</legend>
            <div className="choices">
              {CHOICES.map((s) => (
                <button key={s} type="button" className={`pick-${s}`} aria-pressed={states[it.id] === s} onClick={() => toggle(it.id, s)}>
                  {ui.formStates[s]}
                </button>
              ))}
            </div>
          </fieldset>
        ))}

        {done ? (
          // The result takes the Send button's place, under the choices that were sent.
          <div className="pad done" role="status" tabIndex={-1} ref={doneRef}>
            <p className="done-title">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" /></svg>
              {done.practice ? ui.sentPracticeTitle : ui.sentTitle}
            </p>
            <p>{done.practice ? ui.sentPractice : ui.sent(done.saved)}</p>
            <a className="button" href={href.clinic(id, item)}>{ui.backToClinic}</a>
          </div>
        ) : (
        <div className="pad send">
          <label htmlFor="code" className="name">{ui.codeLabel}</label>
          <p id="code-hint" className="small">{practice ? ui.practiceHint : ui.codeHint}</p>
          {snapshot.demo && !practice && <p className="small"><b>{ui.demoCode(DEMO_CODE)}</b></p>}
          <input id="code" name="code" value={code} onChange={(e) => setCode(e.target.value)} aria-describedby="code-hint"
            autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={32} required />
          {problem && <p className="problem" role="alert">{problem}</p>}
          <button type="submit" className="button" disabled={sending}>{sending ? ui.sending : ui.send}</button>
        </div>
        )}
      </form>
    </>
  )
}
