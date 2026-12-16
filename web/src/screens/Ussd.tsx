import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ui } from '../../../shared/copy.ts'
import { href } from '../route.ts'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#']

async function ask(text: string): Promise<string> {
  const res = await fetch('/api/ussd', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ sessionId: 'simulator', serviceCode: 'simulator', text }),
  })
  const reply = await res.text()
  if (!/^(CON|END) /.test(reply)) throw new Error('unexpected reply')
  return reply
}

/** A phone screen and keypad that talk to the same /api/ussd as a real USSD gateway. */
export function Ussd() {
  const [history, setHistory] = useState('')
  const [screen, setScreen] = useState('')
  const [ended, setEnded] = useState(false)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const field = useRef<HTMLInputElement>(null)

  async function go(text: string) {
    setBusy(true)
    try {
      const reply = await ask(text)
      setScreen(reply.slice(4))
      setEnded(reply.startsWith('END'))
      setHistory(text)
    } catch {
      setScreen(ui.ussdOffline)
      setEnded(true)
    }
    setBusy(false)
    setInput('')
  }

  const restart = () => go('')
  useEffect(() => { void go('') }, [])

  function send(e: FormEvent) {
    e.preventDefault()
    if (!input || ended) return
    void go(history === '' ? input : `${history}*${input}`)
  }

  return (
    <>
      <header className="top">
        <a className="back" href={href.about}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>{ui.aboutTitle}</a>
        <h1>{ui.ussdTitle}</h1>
        <p>{ui.ussdIntro}</p>
      </header>
      <p className="banner" role="note">{ui.ussdLabel}</p>
      <div className="phone">
        <pre className="phone-screen" aria-live="polite" aria-busy={busy}>
          {busy || !screen ? <span className="dots" role="img" aria-label={ui.ussdWaiting}><i /><i /><i /></span> : screen}
        </pre>
        <form onSubmit={send} className="phone-form">
          <label htmlFor="ussd-input" className="sr-only">{ui.ussdReply}</label>
          <input id="ussd-input" ref={field} value={input} onChange={(e) => setInput(e.target.value.replace(/[^0-9*#]/g, ''))}
            inputMode="numeric" autoComplete="off" disabled={ended || busy} placeholder={ended ? '' : ui.ussdReply} />
          <div className="keys">
            {KEYS.map((k) => (
              <button key={k} type="button" disabled={ended || busy} onClick={() => { setInput((v) => v + k); field.current?.focus() }}>{k}</button>
            ))}
          </div>
          {ended
            ? <button type="button" className="button" onClick={restart} disabled={busy}>{ui.ussdRestart}</button>
            : <button type="submit" className="button" disabled={busy || !input}>{ui.ussdSend}</button>}
        </form>
      </div>
    </>
  )
}
