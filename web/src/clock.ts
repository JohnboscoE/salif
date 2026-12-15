/** The page events the clock listens to; real ones are window and document. */
export interface Page {
  win: EventTarget
  doc: EventTarget & { visibilityState: DocumentVisibilityState }
}

/**
 * Calls onTick every minute, and with resumed = true whenever the app is shown again
 * (back from another app, restored from the back/forward cache, or focused). Returns a stop function.
 */
export function watchClock(page: Page, onTick: (resumed: boolean) => void, everyMs = 60_000): () => void {
  const resume = () => onTick(true)
  const visible = () => { if (page.doc.visibilityState === 'visible') onTick(true) }
  const id = setInterval(() => onTick(false), everyMs)
  page.doc.addEventListener('visibilitychange', visible)
  page.win.addEventListener('pageshow', resume)
  page.win.addEventListener('focus', resume)
  return () => {
    clearInterval(id)
    page.doc.removeEventListener('visibilitychange', visible)
    page.win.removeEventListener('pageshow', resume)
    page.win.removeEventListener('focus', resume)
  }
}
