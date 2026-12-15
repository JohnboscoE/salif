import { ui } from '../../../shared/copy.ts'
import { href } from '../route.ts'

export function About({ item }: { item: string }) {
  return (
    <>
      <header className="top">
        <a className="back" href={href.find(item)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>{ui.allClinics}</a>
        <h1>{ui.aboutTitle}</h1>
      </header>
      <div className="pad prose">
        {ui.aboutBody.map((p) => <p key={p}>{p}</p>)}
        <p><a href={href.ussd}>{ui.ussdLink}</a></p>
        <p className="small">{ui.credit} <a href="https://grid3.org">{ui.creditLink}</a>.</p>
      </div>
    </>
  )
}
